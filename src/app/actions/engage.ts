"use server";
// Okur etkileşimi: beğeni (hesap başına bir), yorum/yanıt, yorum silme, profil fotoğrafı.
// Kimlik her zaman sunucuda oturumdan okunur (istemciden gelen kullanıcı kimliğine güvenilmez); yazma service_role ile,
// girdiler zod ile doğrulanır, kullanıcı başına hız sınırı uygulanır. Haber sayfaları statik kalır (ISR): canlı sayılar
// /api/etkilesim/[id] üzerinden okunur, burada önbellek boşaltılmaz.
import { z } from "zod";
import { currentUser, roleOf } from "@/lib/access";
import { hasServiceRole, serviceClient } from "@/lib/supabase/clients";

type Fail = { ok: false; error: "auth" | "unconfirmed" | "invalid" | "rate" | "unavailable" | "server" | "notfound" };

/* ── Hız sınırı (süreç belleği; tek sunucu örneği için yeterli, kötüye kullanımı yavaşlatır) ── */
const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 10_000) hits.clear();
  return arr.length > max;
}

const PostId = z.string().trim().min(1).max(64);

async function reader() {
  if (!hasServiceRole()) return { fail: { ok: false, error: "unavailable" } as Fail };
  const user = await currentUser();
  if (!user) return { fail: { ok: false, error: "auth" } as Fail };
  if (!user.email_confirmed_at && !user.confirmed_at) return { fail: { ok: false, error: "unconfirmed" } as Fail };
  return { user };
}

async function postIsPublic(postId: string) {
  const { data } = await serviceClient().from("posts").select("id,status,published_at").eq("id", postId).maybeSingle();
  // Zamanlanmış yazı, yayın anı geldiyse (cron durumunu çevirmeden önce de) herkese açıktır.
  return !!data && ["published", "scheduled"].includes(data.status) && !!data.published_at && new Date(data.published_at) <= new Date();
}

/* ───────── Beğeni ───────── */
export async function toggleLike(postIdRaw: string): Promise<{ ok: true; liked: boolean; likes: number } | Fail> {
  const postId = PostId.safeParse(postIdRaw);
  if (!postId.success) return { ok: false, error: "invalid" };
  const r = await reader();
  if ("fail" in r) return r.fail!;
  if (limited(`like:${r.user.id}`, 30, 60_000)) return { ok: false, error: "rate" };
  if (!(await postIsPublic(postId.data))) return { ok: false, error: "notfound" };

  const db = serviceClient();
  const { data: had } = await db.from("post_likes").select("post_id").eq("post_id", postId.data).eq("user_id", r.user.id).maybeSingle();
  const { error } = had
    ? await db.from("post_likes").delete().eq("post_id", postId.data).eq("user_id", r.user.id)
    : await db.from("post_likes").upsert({ post_id: postId.data, user_id: r.user.id }, { onConflict: "post_id,user_id", ignoreDuplicates: true });
  if (error) return { ok: false, error: "server" };
  const { data: st } = await db.from("post_stats").select("likes").eq("post_id", postId.data).maybeSingle();
  return { ok: true, liked: !had, likes: st?.likes ?? 0 };
}

/* ───────── Yorum ───────── */
const CommentIn = z.object({
  postId: PostId,
  body: z
    .string()
    .trim()
    .min(2)
    .max(2000)
    .transform((s) => s.replace(/\n{3,}/g, "\n\n")),
  parentId: z.coerce.number().int().positive().optional(),
});

export type CommentDTO = {
  id: number;
  parentId: number | null;
  body: string;
  createdAt: string;
  mine: boolean;
  author: { name: string; avatar: string | null; badge: "staff" | null };
};

export async function addComment(input: { postId: string; body: string; parentId?: number }): Promise<{ ok: true; comment: CommentDTO } | Fail> {
  const parsed = CommentIn.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const r = await reader();
  if ("fail" in r) return r.fail!;
  const uid = r.user.id;
  if (limited(`c-burst:${uid}`, 1, 10_000) || limited(`c-hour:${uid}`, 30, 3_600_000)) return { ok: false, error: "rate" };
  const { postId, body } = parsed.data;
  if (!(await postIsPublic(postId))) return { ok: false, error: "notfound" };

  const db = serviceClient();
  // Yanıtlar tek seviye: yanıta yanıt verilirse ana yoruma bağlanır.
  let parentId: number | null = null;
  if (parsed.data.parentId) {
    const { data: p } = await db.from("comments").select("id,post_id,parent_id,status").eq("id", parsed.data.parentId).maybeSingle();
    if (!p || p.post_id !== postId || p.status !== "visible") return { ok: false, error: "notfound" };
    parentId = p.parent_id ?? p.id;
  }

  const { data, error } = await db
    .from("comments")
    .insert({ post_id: postId, user_id: uid, parent_id: parentId, body })
    .select("id,parent_id,body,created_at")
    .single();
  if (error || !data) return { ok: false, error: "server" };

  const meta = r.user.user_metadata ?? {};
  const { data: prof } = await db.from("profiles").select("display_name,avatar_url").eq("id", uid).maybeSingle();
  return {
    ok: true,
    comment: {
      id: data.id,
      parentId: data.parent_id,
      body: data.body,
      createdAt: data.created_at,
      mine: true,
      author: {
        name: prof?.display_name || String(meta.display_name ?? meta.full_name ?? "").trim() || (r.user.email ?? "").split("@")[0],
        avatar: prof?.avatar_url ?? null,
        badge: roleOf(r.user) !== "subscriber" ? "staff" : null,
      },
    },
  };
}

/** Kendi yorumunu siler (yanıtları da gider). Editör/admin her yorumu siler. */
export async function deleteComment(idRaw: number): Promise<{ ok: true } | Fail> {
  const id = z.coerce.number().int().positive().safeParse(idRaw);
  if (!id.success) return { ok: false, error: "invalid" };
  if (!hasServiceRole()) return { ok: false, error: "unavailable" };
  const user = await currentUser();
  if (!user) return { ok: false, error: "auth" };
  const db = serviceClient();
  const { data: c } = await db.from("comments").select("id,user_id,post_id").eq("id", id.data).maybeSingle();
  if (!c) return { ok: false, error: "notfound" };
  const editor = ["admin", "editor"].includes(roleOf(user));
  if (c.user_id !== user.id && !editor) return { ok: false, error: "auth" };
  const { error } = await db.from("comments").delete().eq("id", id.data);
  if (error) return { ok: false, error: "server" };
  if (c.user_id !== user.id) await db.from("audit_log").insert({ actor: user.id, action: "comment.delete", entity: "comments", entity_id: String(id.data), meta: { post_id: c.post_id } });
  return { ok: true };
}

/* ───────── Profil fotoğrafı ───────── */
const AVATAR_BUCKET = "avatars";
const AVATAR_MAX = 600 * 1024; // tarayıcıda 256 px WebP'ye küçültülür; bu sınır yalnız güvenlik için

function avatarPath(url: string | null | undefined, base: string) {
  const prefix = `${base}/storage/v1/object/public/${AVATAR_BUCKET}/`;
  return url?.startsWith(prefix) ? url.slice(prefix.length) : null;
}

export async function updateAvatar(fd: FormData): Promise<{ ok: true; url: string } | Fail> {
  if (!hasServiceRole()) return { ok: false, error: "unavailable" };
  const user = await currentUser();
  if (!user) return { ok: false, error: "auth" };
  if (limited(`avatar:${user.id}`, 6, 3_600_000)) return { ok: false, error: "rate" };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > AVATAR_MAX) return { ok: false, error: "invalid" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  // İçerik imzası: WebP (RIFF....WEBP), JPEG (FF D8 FF) ya da PNG (89 50 4E 47). Uzantıya/MIME'a güvenilmez.
  const webp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!webp && !jpeg && !png) return { ok: false, error: "invalid" };
  const [ext, type] = webp ? ["webp", "image/webp"] : jpeg ? ["jpg", "image/jpeg"] : ["png", "image/png"];

  const db = serviceClient();
  const { error: bErr } = await db.storage.getBucket(AVATAR_BUCKET);
  if (bErr) await db.storage.createBucket(AVATAR_BUCKET, { public: true, fileSizeLimit: AVATAR_MAX, allowedMimeTypes: ["image/webp", "image/jpeg", "image/png"] });

  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db.storage.from(AVATAR_BUCKET).upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: false });
  if (error) return { ok: false, error: "server" };
  const url = db.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;

  const { data: prof } = await db.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle();
  await db.from("profiles").update({ avatar_url: url }).eq("id", user.id);
  await db.auth.admin.updateUserById(user.id, { user_metadata: { ...(user.user_metadata ?? {}), avatar_url: url } });
  // Eski fotoğraf yalnız bizim kovamızdaysa silinir (Google profil fotoğrafına dokunulmaz).
  const old = avatarPath(prof?.avatar_url, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  if (old && old.startsWith(`${user.id}/`)) await db.storage.from(AVATAR_BUCKET).remove([old]);
  return { ok: true, url };
}

export async function removeAvatar(): Promise<{ ok: true } | Fail> {
  if (!hasServiceRole()) return { ok: false, error: "unavailable" };
  const user = await currentUser();
  if (!user) return { ok: false, error: "auth" };
  const db = serviceClient();
  const { data: prof } = await db.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle();
  await db.from("profiles").update({ avatar_url: null }).eq("id", user.id);
  const meta = { ...(user.user_metadata ?? {}) };
  delete meta.avatar_url;
  delete meta.picture;
  await db.auth.admin.updateUserById(user.id, { user_metadata: { ...meta, avatar_url: null } });
  const old = avatarPath(prof?.avatar_url, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  if (old && old.startsWith(`${user.id}/`)) await db.storage.from(AVATAR_BUCKET).remove([old]);
  return { ok: true };
}
