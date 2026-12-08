"use server";
// Kategori ve etiket yönetimi (editör+). Sunucuda yetki + zod; değişiklikten sonra site önbelleği tazelenir.
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertStaff, audit } from "@/lib/admin/auth";
import { slugify } from "@/lib/slug";
import { CONTENT_TAG, serviceClient } from "@/lib/supabase/clients";

const P = "/yonetim/kategoriler";
const back = (m: string, ok = true, anchor = "") => redirect(`${P}?${ok ? "ok" : "hata"}=${encodeURIComponent(m)}${anchor}`);
const LOCALES = ["tr", "en", "ar"] as const;

async function guard() {
  try {
    return await assertStaff("taxonomy.manage");
  } catch {
    back("Bu işlem için editör yetkisi gerekir.", false);
    throw new Error("unreachable");
  }
}

function refreshSite() {
  updateTag(CONTENT_TAG);
  revalidatePath("/[lang]", "layout");
  revalidatePath(P);
}

const Id = z.string().trim().max(64).regex(/^[\w-]*$/);
const Name = z.string().trim().max(80);
const Slug = z.string().trim().max(80);

const CategoryInput = z.object({
  id: Id.default(""),
  theme: z.enum(["default", "foreign"]),
  sort: z.coerce.number().int().min(0).max(9999).default(100),
  parent: Id.default(""),
  in_menu: z.literal("on").optional(),
  name_tr: Name.min(1, "Türkçe ad zorunlu"),
  name_en: Name.default(""),
  name_ar: Name.default(""),
  slug_tr: Slug.default(""),
  slug_en: Slug.default(""),
  slug_ar: Slug.default(""),
});

export async function saveCategory(fd: FormData) {
  const { user } = await guard();
  const p = CategoryInput.safeParse(Object.fromEntries(fd));
  if (!p.success) return back(p.error.issues[0]?.message ?? "Geçersiz veri.", false, "#kategoriler");
  const c = p.data;
  const db = serviceClient();
  const isNew = !c.id;
  const id = c.id || `c-${slugify(c.name_tr, 40) || crypto.randomUUID().slice(0, 8)}`;

  const rows = LOCALES.map((l) => {
    const name = (c[`name_${l}`] || c.name_tr).trim();
    // EN/AR adı yoksa TR adına düşülür; slug her dilde Latin/okunur kalır (AR için EN/TR slug'ı).
    const slugSrc = c[`slug_${l}`] || (l === "ar" ? c.slug_en || c.name_en || c.name_tr : c[`name_${l}`] || c.name_tr);
    return { category_id: id, locale: l, name, slug: slugify(slugSrc, 60) };
  });
  if (rows.some((r) => !r.slug)) return back("Kısa ad (slug) üretilemedi; elle yazın.", false, "#kategoriler");

  // Alt bölüm: tek kademe; tasarım üst bölümden gelir, üst menüde ayrıca gösterilmez (üst bölümün açılır listesinde çıkar).
  let theme = c.theme;
  const parent = c.parent && c.parent !== id ? c.parent : null;
  if (parent) {
    const { data: p } = await db.from("categories").select("id,theme,parent_id").eq("id", parent).maybeSingle();
    if (!p || p.parent_id) return back("Üst bölüm geçersiz (alt bölümün altına bölüm eklenemez).", false, "#kategoriler");
    const { count: kids } = await db.from("categories").select("id", { count: "exact", head: true }).eq("parent_id", id);
    if (kids) return back("Alt bölümü olan bir bölüm başka bölümün altına taşınamaz.", false, "#kategoriler");
    theme = p.theme;
  }
  const { error: e1 } = await db
    .from("categories")
    .upsert({ id, theme, sort: c.sort, parent_id: parent, in_menu: !parent && c.in_menu === "on" }, { onConflict: "id" });
  if (e1) return back(e1.code === "PGRST204" || e1.code === "42703" ? "Veritabanı şeması eski: supabase/schema.sql dosyasını SQL Editor'de bir kez çalıştırın." : e1.message, false, "#kategoriler");
  // Alt bölümlerin tasarımı üst bölümle aynı kalsın.
  if (!parent) await db.from("categories").update({ theme }).eq("parent_id", id);
  const { error: e2 } = await db.from("category_translations").upsert(rows, { onConflict: "category_id,locale" });
  if (e2) return back(e2.code === "23505" ? "Bu kısa ad başka bir kategoride kullanılıyor." : e2.message, false, "#kategoriler");

  await audit(user.id, isNew ? "category.create" : "category.update", "categories", id, { theme, parent });
  refreshSite();
  back(isNew ? "Kategori eklendi." : "Kategori güncellendi.", true, "#kategoriler");
}

export async function deleteCategory(fd: FormData) {
  const { user } = await guard();
  const id = Id.safeParse(fd.get("id"));
  if (!id.success || !id.data) return back("Geçersiz kategori.", false, "#kategoriler");
  const db = serviceClient();
  const { count } = await db.from("posts").select("id", { count: "exact", head: true }).eq("category_id", id.data);
  if (count) return back(`Bu kategoride ${count} yazı var. Önce yazıları başka kategoriye taşıyın.`, false, "#kategoriler");
  const { error } = await db.from("categories").delete().eq("id", id.data);
  if (error) return back(error.message, false, "#kategoriler");
  await audit(user.id, "category.delete", "categories", id.data);
  refreshSite();
  back("Kategori silindi.", true, "#kategoriler");
}

/** Bir kategorideki tüm yazıları başka kategoriye taşır (silmeden önce). */
export async function moveCategoryPosts(fd: FormData) {
  const { user } = await guard();
  const p = z.object({ from: Id.min(1), to: Id.min(1) }).safeParse(Object.fromEntries(fd));
  if (!p.success || p.data.from === p.data.to) return back("Hedef kategori seçin.", false, "#kategoriler");
  const { error, count } = await serviceClient().from("posts").update({ category_id: p.data.to }, { count: "exact" }).eq("category_id", p.data.from);
  if (error) return back(error.message, false, "#kategoriler");
  await audit(user.id, "category.move_posts", "categories", p.data.from, { to: p.data.to, count });
  refreshSite();
  back(`${count ?? 0} yazı taşındı.`, true, "#kategoriler");
}

const TagInput = z.object({
  id: Id.default(""),
  slug: Slug.default(""),
  name_tr: Name.min(1, "Türkçe ad zorunlu"),
  name_en: Name.default(""),
  name_ar: Name.default(""),
});

export async function saveTag(fd: FormData) {
  const { user } = await guard();
  const p = TagInput.safeParse(Object.fromEntries(fd));
  if (!p.success) return back(p.error.issues[0]?.message ?? "Geçersiz veri.", false, "#etiketler");
  const t = p.data;
  const slug = slugify(t.slug || t.name_tr, 60);
  if (!slug) return back("Kısa ad üretilemedi.", false, "#etiketler");
  const name = { tr: t.name_tr, en: t.name_en || t.name_tr, ar: t.name_ar || t.name_en || t.name_tr };
  const db = serviceClient();
  const { data, error } = t.id
    ? await db.from("tags").update({ slug, name }).eq("id", t.id).select("id").single()
    : await db.from("tags").insert({ slug, name }).select("id").single();
  if (error) return back(error.code === "23505" ? "Bu kısa adla bir etiket zaten var." : error.message, false, "#etiketler");
  await audit(user.id, t.id ? "tag.update" : "tag.create", "tags", data.id, { slug });
  refreshSite();
  back(t.id ? "Etiket güncellendi." : "Etiket eklendi.", true, "#etiketler");
}

export async function deleteTag(fd: FormData) {
  const { user } = await guard();
  const id = Id.safeParse(fd.get("id"));
  if (!id.success || !id.data) return back("Geçersiz etiket.", false, "#etiketler");
  const { error } = await serviceClient().from("tags").delete().eq("id", id.data);
  if (error) return back(error.message, false, "#etiketler");
  await audit(user.id, "tag.delete", "tags", id.data);
  refreshSite();
  back("Etiket silindi (yazılardaki bağlantısı kaldırıldı).", true, "#etiketler");
}

/** İki etiketi birleştirir: kaynaktaki yazılar hedefe bağlanır, kaynak silinir. */
export async function mergeTags(fd: FormData) {
  const { user } = await guard();
  const p = z.object({ from: Id.min(1), to: Id.min(1) }).safeParse(Object.fromEntries(fd));
  if (!p.success || p.data.from === p.data.to) return back("Birleştirilecek hedef etiketi seçin.", false, "#etiketler");
  const db = serviceClient();
  const { data: links, error } = await db.from("post_tags").select("post_id").eq("tag_id", p.data.from).range(0, 9999);
  if (error) return back(error.message, false, "#etiketler");
  if (links?.length) {
    const { error: e2 } = await db.from("post_tags").upsert(
      links.map((l) => ({ post_id: l.post_id, tag_id: p.data.to })),
      { onConflict: "post_id,tag_id", ignoreDuplicates: true },
    );
    if (e2) return back(e2.message, false, "#etiketler");
  }
  await db.from("tags").delete().eq("id", p.data.from);
  await audit(user.id, "tag.merge", "tags", p.data.from, { into: p.data.to, posts: links?.length ?? 0 });
  refreshSite();
  back(`Etiketler birleştirildi (${links?.length ?? 0} yazı).`, true, "#etiketler");
}
