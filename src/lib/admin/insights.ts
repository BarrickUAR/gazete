// Yönetim paneli özet verileri (pano, üyeler). Yalnız sunucuda, editör+ sayfalarda çağrılır (service_role).
// Tablo henüz yoksa (şema güncellenmedi) ilgili sayılar 0 döner, sayfa bozulmaz.
import type { Locale } from "@/i18n/config";
import { serviceClient } from "../supabase/clients";
import type { PostType } from "../types";

/* eslint-disable @typescript-eslint/no-explicit-any */

const TZ = "Europe/Istanbul";
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

async function count(table: string, f?: (q: any) => any) {
  let q: any = serviceClient().from(table).select("*", { count: "exact", head: true });
  if (f) q = f(q);
  const { count: n, error } = await q;
  return error ? 0 : (n ?? 0);
}

export type Kpis = Awaited<ReturnType<typeof siteKpis>>;

export async function siteKpis() {
  const [members, members7, members30, prev30, active, trialing, comments, comments24, hidden, likes, likes7, newsletter, messages7] = await Promise.all([
    count("profiles"),
    count("profiles", (q) => q.gte("created_at", ago(7))),
    count("profiles", (q) => q.gte("created_at", ago(30))),
    count("profiles", (q) => q.gte("created_at", ago(60)).lt("created_at", ago(30))),
    count("subscriptions", (q) => q.eq("status", "active")),
    count("subscriptions", (q) => q.eq("status", "trialing")),
    count("comments", (q) => q.eq("status", "visible")),
    count("comments", (q) => q.gte("created_at", ago(1))),
    count("comments", (q) => q.eq("status", "hidden")),
    count("post_likes"),
    count("post_likes", (q) => q.gte("created_at", ago(7))),
    count("newsletter"),
    count("contact_messages", (q) => q.gte("created_at", ago(7))),
  ]);
  return { members, members7, members30, prev30, active, trialing, comments, comments24, hidden, likes, likes7, newsletter, messages7 };
}

/** Son N günün günlük sayıları (İstanbul saatine göre), en eskiden en yeniye. */
export async function daily(table: "profiles" | "comments" | "post_likes" | "posts", days = 30) {
  const col = table === "posts" ? "published_at" : "created_at";
  let q: any = serviceClient().from(table).select(col).gte(col, ago(days)).order(col, { ascending: true }).limit(10000);
  if (table === "posts") q = q.in("status", ["published", "scheduled"]).lte("published_at", new Date().toISOString());
  const { data, error } = await q;
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) buckets.set(dayKey(new Date(Date.now() - i * 864e5)), 0);
  if (!error)
    for (const r of (data ?? []) as Record<string, string>[]) {
      const k = dayKey(new Date(r[col]));
      if (buckets.has(k)) buckets.set(k, (buckets.get(k) ?? 0) + 1);
    }
  return [...buckets].map(([day, n]) => ({ day, n }));
}

export type TopPost = { id: string; type: PostType; title: string; slug: string; locale: Locale; likes: number; comments: number };

export async function topPosts(by: "likes" | "comments", limit = 5): Promise<TopPost[]> {
  const { data, error } = await serviceClient()
    .from("post_stats")
    .select("likes,comments,post:posts(id,type,post_translations(locale,title,slug))")
    .gt(by, 0)
    .order(by, { ascending: false })
    .limit(limit);
  if (error) return [];
  return ((data ?? []) as any[])
    .filter((r) => r.post)
    .map((r) => {
      const tx = r.post.post_translations.find((t: any) => t.locale === "tr") ?? r.post.post_translations[0] ?? { title: "(başlıksız)", slug: "", locale: "tr" };
      return { id: r.post.id, type: r.post.type, title: tx.title, slug: tx.slug, locale: tx.locale, likes: r.likes, comments: r.comments };
    });
}

export type RecentComment = { id: number; body: string; status: string; created_at: string; user_id: string; name: string; post_id: string; post_title: string };

export async function recentComments(limit = 6, f?: { userId?: string; postId?: string }): Promise<RecentComment[]> {
  const db = serviceClient();
  let q: any = db.from("comments").select("id,body,status,created_at,user_id,post_id,post:posts(post_translations(locale,title))").order("created_at", { ascending: false }).limit(limit);
  if (f?.userId) q = q.eq("user_id", f.userId);
  if (f?.postId) q = q.eq("post_id", f.postId);
  const { data, error } = await q;
  if (error || !data?.length) return [];
  const ids = [...new Set((data as any[]).map((r) => r.user_id))];
  const { data: profs } = await db.from("profiles").select("id,display_name,email").in("id", ids);
  const who = new Map((profs ?? []).map((p) => [p.id, p.display_name || p.email.split("@")[0]]));
  return (data as any[]).map((r) => ({
    id: r.id,
    body: r.body,
    status: r.status,
    created_at: r.created_at,
    user_id: r.user_id,
    name: who.get(r.user_id) ?? "Okur",
    post_id: r.post_id,
    post_title: (r.post?.post_translations ?? []).find((t: any) => t.locale === "tr")?.title ?? r.post?.post_translations?.[0]?.title ?? "—",
  }));
}

export async function recentAudit(limit = 8, f?: { actor?: string; entityId?: string }) {
  const db = serviceClient();
  let q: any = db.from("audit_log").select("id,actor,action,entity,entity_id,meta,at").order("id", { ascending: false }).limit(limit);
  if (f?.actor) q = q.eq("actor", f.actor);
  if (f?.entityId) q = q.eq("entity_id", f.entityId);
  const { data } = await q;
  const rows = (data ?? []) as { id: number; actor: string | null; action: string; entity: string; entity_id: string | null; meta: Record<string, unknown>; at: string }[];
  const ids = [...new Set(rows.map((r) => r.actor).filter(Boolean))] as string[];
  const { data: profs } = ids.length ? await db.from("profiles").select("id,display_name,email").in("id", ids) : { data: [] };
  const who = new Map((profs ?? []).map((p) => [p.id, p.display_name || p.email.split("@")[0]]));
  return rows.map((r) => ({ ...r, actorName: r.actor ? (who.get(r.actor) ?? "—") : "Sistem" }));
}

/** Yazı id'lerine göre beğeni/yorum sayaçları (yazı listesi sütunları). */
export async function statsFor(ids: string[]) {
  const out = new Map<string, { likes: number; comments: number }>();
  if (!ids.length) return out;
  const { data, error } = await serviceClient().from("post_stats").select("post_id,likes,comments").in("post_id", ids);
  if (!error) for (const r of data ?? []) out.set(r.post_id, { likes: r.likes, comments: r.comments });
  return out;
}

/** Şu andan N gün önce (ISO). Sunucu bileşenlerinde zaman hesabı burada yapılır. */
export const isoDaysAgo = (days: number) => ago(days);
/** Bir tarihten bu yana geçen tam gün. */
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 864e5));
