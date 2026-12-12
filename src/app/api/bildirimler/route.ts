// Oturumdaki kullanıcının bildirimleri. Panel (zil + Bildirimler sayfası) ve site (hesap menüsü) aynı uç noktayı kullanır.
//   GET  ?limit=20&before=<id>&filter=unread|all  → { unread, items, more }
//   POST { action: "read", ids } | { action: "read_all" } | { action: "unread", ids } | { action: "prefs", off: [...] }
// Kimlik yalnız oturum çerezinden okunur; tüm sorgular recipient = oturumdaki kullanıcı ile sınırlıdır.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { currentUser, roleOf } from "@/lib/access";
import { isNotifyKind, type NotificationDTO } from "@/lib/notify-kinds";
import { hasServiceRole, serviceClient } from "@/lib/supabase/clients";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return json({ error: "auth" }, 401);
  if (!hasServiceRole()) return json({ unread: 0, items: [], more: false });
  const sp = req.nextUrl.searchParams;
  const limit = Math.min(50, Math.max(1, Number(sp.get("limit")) || 20));
  const before = Number(sp.get("before")) || null;
  const onlyUnread = sp.get("filter") === "unread";
  const db = serviceClient();

  let q = db.from("notifications").select("id,kind,title,body,href,actor,created_at,read_at").eq("recipient", user.id);
  if (onlyUnread) q = q.is("read_at", null);
  if (before) q = q.lt("id", before);
  const [list, count] = await Promise.all([
    q.order("id", { ascending: false }).limit(limit + 1),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("recipient", user.id).is("read_at", null),
  ]);
  // Tablo henüz kurulmadıysa (şema uygulanmadı) panel bozulmasın: boş döner.
  if (list.error) return json({ unread: 0, items: [], more: false, setup: list.error.code === "42P01" || /notifications/.test(list.error.message) });

  const rows = list.data ?? [];
  const more = rows.length > limit;
  const page = rows.slice(0, limit);
  const actorIds = [...new Set(page.map((r) => r.actor).filter(Boolean))] as string[];
  const actors = new Map<string, { name: string; avatar: string | null }>();
  if (actorIds.length) {
    const { data } = await db.from("profiles").select("id,display_name,email,avatar_url").in("id", actorIds);
    for (const p of data ?? []) actors.set(p.id, { name: p.display_name || String(p.email ?? "").split("@")[0], avatar: p.avatar_url ?? null });
  }
  const items: NotificationDTO[] = page.map((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    href: r.href,
    created_at: r.created_at,
    read_at: r.read_at,
    actor: r.actor ? (actors.get(r.actor) ?? null) : null,
  }));
  return json({ unread: count.count ?? 0, items, more });
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("read"), ids: z.array(z.number().int().positive()).min(1).max(200) }),
  z.object({ action: z.literal("unread"), ids: z.array(z.number().int().positive()).min(1).max(200) }),
  z.object({ action: z.literal("read_all") }),
  z.object({ action: z.literal("test") }),
  z.object({ action: z.literal("prefs"), off: z.array(z.string().max(40)).max(40) }),
]);

export async function POST(req: NextRequest) {
  // Yalnız aynı kökenden (CSRF): tarayıcı Origin başlığını gönderir.
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return json({ error: "origin" }, 403);
  const user = await currentUser();
  if (!user) return json({ error: "auth" }, 401);
  if (!hasServiceRole()) return json({ error: "unavailable" }, 503);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const db = serviceClient();
  const b = parsed.data;
  const now = new Date().toISOString();

  if (b.action === "prefs") {
    const off = [...new Set(b.off.filter(isNotifyKind))];
    const { error } = await db.auth.admin.updateUserById(user.id, { user_metadata: { ...(user.user_metadata ?? {}), notif_off: off } });
    return error ? json({ error: "server" }, 500) : json({ ok: true, off });
  }
  if (b.action === "test") {
    // Yalnız ekip: kendine bir deneme bildirimi (zil, kenar çubuğu sayacı ve sağ alt bildirimi denemek için).
    if (roleOf(user) === "subscriber") return json({ error: "forbidden" }, 403);
    const { count: recent } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("recipient", user.id).eq("kind", "system").gte("created_at", new Date(Date.now() - 60_000).toISOString());
    if ((recent ?? 0) >= 3) return json({ error: "rate" }, 429);
    const { error } = await db.from("notifications").insert({ recipient: user.id, kind: "system", title: "Deneme bildirimi", body: "Bildirimler çalışıyor. Yeni yorum, beğeni, üye, mesaj ve abonelikler burada görünür.", href: "/yonetim/bildirimler" });
    if (error) return json({ error: "server" }, 500);
    const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("recipient", user.id).is("read_at", null);
    return json({ ok: true, unread: count ?? 0 });
  }
  const base = db.from("notifications").update({ read_at: b.action === "unread" ? null : now }).eq("recipient", user.id);
  const { error } = b.action === "read_all" ? await base.is("read_at", null) : await base.in("id", b.ids);
  if (error) return json({ error: "server" }, 500);
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("recipient", user.id).is("read_at", null);
  return json({ ok: true, unread: count ?? 0 });
}
