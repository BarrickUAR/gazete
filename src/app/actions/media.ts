"use server";
// Görsel / PDF yükleme — iki adım:
//  1) startUpload: sunucu yetkiyi ve dosya türünü doğrular, imzalı bir yükleme adresi verir. Tarayıcı ORİJİNAL dosyayı
//     doğrudan depolamaya yükler (Vercel'in 4,5 MB istek sınırına takılmaz, sunucudan iki kez geçmez).
//  2) finishUpload: sunucu dosyayı depodan okur, içeriğini (ilk baytlar) doğrular; görseli sharp ile WebP + küçük boylara
//     çevirip herkese açık "media" kovasına yazar. Orijinal, özel "originals" kovasında bozulmadan saklanır.
// PDF'ler özel "reports" kovasına gider (bkz. lib/report-pdf.ts), işlenmez.
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { assertStaff, audit } from "@/lib/admin/auth";
import { processImage } from "@/lib/image-pipeline";
import { variantFileName } from "@/lib/media-url";
import { PRIVATE_BUCKET, PRIVATE_PREFIX } from "@/lib/report-pdf";
import { CONTENT_TAG, serviceClient } from "@/lib/supabase/clients";

const MAX_IMAGE = 25 * 1024 * 1024; // orijinal fotoğraf (telefon/fotoğraf makinesi)
const MAX_PDF = 40 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "application/pdf": "pdf" };
const BUCKET = "media";
const ORIGINALS = "originals";

/** Dosya içeriğinin gerçekten beyan edilen türde olduğunu ilk baytlardan doğrular. */
function sniff(b: Uint8Array, type: string) {
  const h = (...xs: number[]) => xs.every((x, i) => b[i] === x);
  if (type === "image/jpeg") return h(0xff, 0xd8, 0xff);
  if (type === "image/png") return h(0x89, 0x50, 0x4e, 0x47);
  if (type === "image/webp") return h(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45;
  if (type === "image/avif") return b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;
  if (type === "application/pdf") return h(0x25, 0x50, 0x44, 0x46);
  return false;
}

async function ensureBucket(name: string, isPublic: boolean, limit: number, types: string[]) {
  const db = serviceClient();
  const { data, error } = await db.storage.getBucket(name);
  if (error) await db.storage.createBucket(name, { public: isPublic, fileSizeLimit: limit, allowedMimeTypes: types });
  // Eski kurulumlarda kova 8 MB sınırla açılmıştı: sınır düşükse yükselt (gizlilik ayarı değiştirilmez).
  else if (data && (data.file_size_limit ?? 0) > 0 && (data.file_size_limit ?? 0) < limit)
    await db.storage.updateBucket(name, { public: data.public, fileSizeLimit: limit, allowedMimeTypes: data.allowed_mime_types ?? types });
}

const Start = z.object({ type: z.enum(Object.keys(TYPES) as [string, ...string[]]), size: z.number().int().positive() });
export type StartResult = { ok: true; id: string; bucket: string; path: string; token: string } | { ok: false; error: string };

export async function startUpload(input: { type: string; size: number }): Promise<StartResult> {
  try {
    await assertStaff("media.upload");
  } catch {
    return { ok: false, error: "Yetkiniz yok." };
  }
  const p = Start.safeParse(input);
  if (!p.success) return { ok: false, error: "Yalnızca JPG, PNG, WebP, AVIF ya da PDF yüklenebilir." };
  const isPdf = p.data.type === "application/pdf";
  const max = isPdf ? MAX_PDF : MAX_IMAGE;
  if (p.data.size > max) return { ok: false, error: `Dosya ${max / 1024 / 1024} MB'tan büyük olamaz.` };

  const bucket = isPdf ? PRIVATE_BUCKET : ORIGINALS;
  await ensureBucket(bucket, false, max, isPdf ? ["application/pdf"] : Object.keys(TYPES).filter((t) => t !== "application/pdf"));
  const d = new Date();
  const id = crypto.randomUUID();
  const path = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${id}.${TYPES[p.data.type]}`;
  const { data, error } = await serviceClient().storage.from(bucket).createSignedUploadUrl(path);
  if (error || !data) return { ok: false, error: "Yükleme başlatılamadı. Tekrar deneyin." };
  return { ok: true, id, bucket, path, token: data.token };
}

const Finish = z.object({
  id: z.string().uuid(),
  path: z.string().regex(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|avif|pdf)$/),
  alt: z.string().trim().max(300).default(""),
  caption: z.string().trim().max(400).default(""),
  credit: z.string().trim().max(200).default(""),
});

export type UploadResult =
  | { ok: true; media: { id: string; url: string; alt: string; width: number | null; height: number | null }; note: string | null }
  | { ok: false; error: string };

export async function finishUpload(fd: FormData): Promise<UploadResult> {
  let user;
  try {
    ({ user } = await assertStaff("media.upload"));
  } catch {
    return { ok: false, error: "Yetkiniz yok." };
  }
  const p = Finish.safeParse(Object.fromEntries(fd));
  // Yol, startUpload'ın verdiği kimlikle eşleşmeli (başka bir dosyayı "bitirmek" mümkün olmasın).
  if (!p.success || !p.data.path.includes(`/${p.data.id}.`)) return { ok: false, error: "Geçersiz yükleme." };
  const { id, path, alt, caption, credit } = p.data;
  const ext = path.split(".").pop()!;
  const type = Object.keys(TYPES).find((t) => TYPES[t] === ext)!;
  const isPdf = ext === "pdf";
  const src = isPdf ? PRIVATE_BUCKET : ORIGINALS;
  const db = serviceClient();

  const { data: blob, error: dErr } = await db.storage.from(src).download(path);
  if (dErr || !blob) return { ok: false, error: "Dosya depoda bulunamadı. Tekrar yükleyin." };
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const drop = () => db.storage.from(src).remove([path]);
  if (bytes.length > (isPdf ? MAX_PDF : MAX_IMAGE) || !sniff(bytes, type)) {
    await drop();
    return { ok: false, error: "Dosya içeriği türüyle uyuşmuyor." };
  }

  let url: string;
  let width: number | null = null;
  let height: number | null = null;
  let note: string | null = null;
  const written: string[] = [];
  if (isPdf) {
    url = `${PRIVATE_PREFIX}${path}`;
  } else {
    let out;
    try {
      out = await processImage(bytes);
    } catch {
      await drop();
      return { ok: false, error: "Görsel işlenemedi. Dosya bozuk ya da çok büyük (en fazla 60 megapiksel) olabilir." };
    }
    await ensureBucket(BUCKET, true, MAX_IMAGE, ["image/webp", "image/jpeg", "image/png", "image/avif"]);
    const stem = path.replace(/\.[^.]+$/, "");
    const name = variantFileName(stem, out.variants.map((v) => v.width!));
    const files = [{ key: name, r: out.main }, ...out.variants.map((v) => ({ key: name.replace(/\.webp$/, `-w${v.width}.webp`), r: v }))];
    const res = await Promise.all(files.map((f) => db.storage.from(BUCKET).upload(f.key, f.r.bytes, { contentType: f.r.type, cacheControl: "31536000", upsert: false })));
    written.push(...files.map((f) => f.key));
    if (res.some((r) => r.error)) {
      await db.storage.from(BUCKET).remove(written);
      return { ok: false, error: "Yükleme tamamlanamadı. Tekrar deneyin." };
    }
    url = db.storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
    width = out.width;
    height = out.height;
    const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
    note = `${kb(bytes.length)} → ${kb(out.main.bytes.length)} WebP, ${width}×${height}${out.variants.length ? ` + ${out.variants.length} küçük boy` : ""}. Orijinal saklandı.`;
  }

  const { error: mErr } = await db.from("media").insert({ id, url, alt, caption: caption || null, credit: credit || null, width, height, created_by: user.id });
  if (mErr) {
    if (written.length) await db.storage.from(BUCKET).remove(written);
    return { ok: false, error: mErr.message };
  }
  await audit(user.id, "media.upload", "media", id, { original: `${src}/${path}`, size: bytes.length, files: written.length });
  revalidatePath("/yonetim/medya");
  return { ok: true, media: { id, url, alt, width, height }, note };
}

const Edit = z.object({ id: z.string().max(64), alt: z.string().trim().max(300), caption: z.string().trim().max(400), credit: z.string().trim().max(200) });

export async function updateMedia(fd: FormData): Promise<{ ok: boolean; error?: string }> {
  let user;
  try {
    ({ user } = await assertStaff("media.upload"));
  } catch {
    return { ok: false, error: "Yetkiniz yok." };
  }
  const p = Edit.safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: "Geçersiz veri" };
  const { error } = await serviceClient().from("media").update({ alt: p.data.alt, caption: p.data.caption || null, credit: p.data.credit || null }).eq("id", p.data.id);
  if (error) return { ok: false, error: error.message };
  await audit(user.id, "media.update", "media", p.data.id);
  revalidatePath("/yonetim/medya");
  updateTag(CONTENT_TAG);
  revalidatePath("/[lang]", "layout");
  return { ok: true };
}
