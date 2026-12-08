// Bildirim üretimi (YALNIZ SUNUCU). Bir olay olduğunda ilgili kişilere notifications satırı yazılır.
// Kurallar:
//  - İşi yapan kişiye (actor) kendi eylemi bildirilmez.
//  - Kişi o türü kapattıysa (user_metadata.notif_off) yazılmaz.
//  - Bildirim hiçbir zaman asıl işlemi bozmaz: hata yalnız günlüğe yazılır (tablo henüz kurulmadıysa da).
import type { Perm } from "@/lib/admin/perms";
import { permsOf } from "@/lib/admin/perms";
import { hasServiceRole, serviceClient } from "@/lib/supabase/clients";
import type { Role } from "@/lib/types";
import type { NotifyKind } from "./notify-kinds";

export type Notice = { kind: NotifyKind; title: string; body?: string | null; href?: string | null; actor?: string | null; entity?: string; entityId?: string | number };

type StaffRow = { id: string; perms: Perm[]; off: string[] };
let staffCache: { at: number; rows: StaffRow[] } | null = null;
const STAFF_TTL = 60_000;

const offOf = (meta: Record<string, unknown> | undefined) => (Array.isArray(meta?.notif_off) ? (meta!.notif_off as unknown[]).filter((x): x is string => typeof x === "string") : []);

/** Ekip üyeleri ve yetkileri (ekip küçük; 1 dk bellekte tutulur, her yorumda yeniden sorgulanmaz). */
async function staff(): Promise<StaffRow[]> {
  if (staffCache && Date.now() - staffCache.at < STAFF_TTL) return staffCache.rows;
  const db = serviceClient();
  const { data } = await db.from("profiles").select("id,role").in("role", ["admin", "editor", "author"]).limit(500);
  const rows = await Promise.all(
    (data ?? []).map(async (p) => {
      const { data: au } = await db.auth.admin.getUserById(p.id);
      const meta = au.user?.app_metadata;
      const banned = au.user?.banned_until && new Date(au.user.banned_until) > new Date();
      return banned ? null : { id: p.id as string, perms: permsOf(p.role as Role, meta), off: offOf(au.user?.user_metadata) };
    }),
  );
  staffCache = { at: Date.now(), rows: rows.filter((r): r is StaffRow => r !== null) };
  return staffCache.rows;
}

/** Yetki değişince (setUserAccess) önbellek hemen boşaltılır. */
export function forgetStaffCache() {
  staffCache = null;
}

async function insert(recipients: string[], n: Notice) {
  if (!recipients.length) return;
  const rows = [...new Set(recipients)].map((recipient) => ({
    recipient,
    kind: n.kind,
    title: n.title.slice(0, 240),
    body: n.body ? n.body.slice(0, 400) : null,
    href: n.href ?? null,
    actor: n.actor ?? null,
    entity: n.entity ?? null,
    entity_id: n.entityId != null ? String(n.entityId) : null,
  }));
  const { error } = await serviceClient().from("notifications").insert(rows);
  if (error) console.error("notify", n.kind, error.message);
}

/** Belirli bir yetkiye sahip tüm ekip üyelerine. */
export async function notifyPerm(perm: Perm, n: Notice) {
  if (!hasServiceRole()) return;
  try {
    const to = (await staff()).filter((s) => s.perms.includes(perm) && s.id !== n.actor && !s.off.includes(n.kind)).map((s) => s.id);
    await insert(to, n);
  } catch (e) {
    console.error("notifyPerm", e);
  }
}

/** Belirli kişilere (yazının sahibi, yanıtlanan yorumun sahibi, abone…). */
export async function notifyUsers(ids: (string | null | undefined)[], n: Notice) {
  if (!hasServiceRole()) return;
  try {
    const db = serviceClient();
    const uniq = [...new Set(ids.filter((x): x is string => !!x && x !== n.actor))];
    const to: string[] = [];
    for (const id of uniq) {
      const { data } = await db.auth.admin.getUserById(id);
      if (data.user && !offOf(data.user.user_metadata).includes(n.kind)) to.push(id);
    }
    await insert(to, n);
  } catch (e) {
    console.error("notifyUsers", e);
  }
}

/** Yazının Türkçe (yoksa ilk) başlığı ve sahibi; bildirim metinleri için. */
export async function postInfo(id: string): Promise<{ title: string; createdBy: string | null; type: string; slug: string | null; lang: string }> {
  const { data } = await serviceClient().from("posts").select("type,created_by,post_translations(locale,title,slug)").eq("id", id).maybeSingle();
  const txs = (data?.post_translations ?? []) as { locale: string; title: string; slug: string }[];
  const t = txs.find((x) => x.locale === "tr") ?? txs[0];
  return { title: t?.title || "Adsız yazı", createdBy: (data?.created_by as string | null) ?? null, type: (data?.type as string) ?? "haber", slug: t?.slug ?? null, lang: t?.locale ?? "tr" };
}

/** Bildirimi tetikleyen kişinin görünen adı. */
export async function nameOf(id: string | null | undefined): Promise<string> {
  if (!id) return "Sistem";
  const { data } = await serviceClient().from("profiles").select("display_name,email").eq("id", id).maybeSingle();
  return (data?.display_name as string) || String(data?.email ?? "").split("@")[0] || "Bir kullanıcı";
}

/** 90 günden eski, okunmuş bildirimleri temizler (cron). */
export async function pruneNotifications() {
  if (!hasServiceRole()) return;
  const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString();
  await serviceClient().from("notifications").delete().lt("created_at", cutoff).not("read_at", "is", null);
}
