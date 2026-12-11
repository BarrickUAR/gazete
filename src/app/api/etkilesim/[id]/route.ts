// Haber sayfasının canlı etkileşim verisi: beğeni sayısı, "ben beğendim mi", görünür yorumlar (yazar adı + fotoğrafı).
// Haber sayfası statik (ISR) kalır; bu uç her istekte taze okunur ve önbelleğe alınmaz.
// Yalnız herkese açık alanlar döner (e-posta, kullanıcı kimliği dönmez; "mine" bayrağı oturumdan hesaplanır).
import { NextResponse } from "next/server";
import { currentUser, roleOf } from "@/lib/access";
import { permsOf } from "@/lib/admin/perms";
import { canReadPremium, isBanned } from "@/lib/engage-rules";
import { publicName } from "@/lib/public-name";
import { hasServiceRole, serviceClient } from "@/lib/supabase/clients";

export const dynamic = "force-dynamic";

const MAX = 300;

export async function GET(_req: Request, ctx: RouteContext<"/api/etkilesim/[id]">) {
  const { id } = await ctx.params;
  const headers = { "Cache-Control": "private, no-store" };
  if (!hasServiceRole() || !id || id.length > 64) return NextResponse.json({ enabled: false }, { headers });

  const db = serviceClient();
  // En yeni MAX yorum (azalan sırada çekilip eskiden yeniye çevrilir; aksi hâlde MAX'ı aşan yazıda yeni yorumlar görünmezdi).
  const [user, stats, comments, post] = await Promise.all([
    currentUser(),
    db.from("post_stats").select("likes,comments").eq("post_id", id).maybeSingle(),
    db.from("comments").select("id,parent_id,user_id,body,created_at").eq("post_id", id).eq("status", "visible").order("created_at", { ascending: false }).limit(MAX),
    db.from("posts").select("is_premium").eq("id", id).maybeSingle(),
  ]);
  // Tablolar henüz yoksa (şema uygulanmadı) özellik kapalı görünür, sayfa bozulmaz.
  if (stats.error || comments.error) return NextResponse.json({ enabled: false }, { headers });

  // Ana yorumu gizlenen/silinen yanıtlar gösterilmez (bağlamsız kalırlar; sayıya da girmezler).
  const all = (comments.data ?? []).reverse();
  const roots = new Set(all.filter((r) => !r.parent_id).map((r) => r.id));
  const rows = all.filter((r) => !r.parent_id || roots.has(r.parent_id));
  const ids = [...new Set(rows.map((r) => r.user_id).concat(user ? [user.id] : []))];
  const [{ data: profs }, liked] = await Promise.all([
    ids.length ? db.from("profiles").select("id,email,display_name,avatar_url,role").in("id", ids) : Promise.resolve({ data: [] as { id: string; email: string; display_name: string | null; avatar_url: string | null; role: string }[] }),
    user ? db.from("post_likes").select("post_id").eq("post_id", id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const byId = new Map((profs ?? []).map((p) => [p.id, p]));
  // E-posta yalnız burada, adın e-postadan türetilip türetilmediğini anlamak için okunur; yanıta girmez.
  const nameOf = (uid: string) => publicName(byId.get(uid)?.display_name, byId.get(uid)?.email);

  const me = user
    ? {
        // Kendi adı kendine tam gösterilir (yazma alanının yanındaki baş harfler için).
        name: byId.get(user.id)?.display_name?.trim() || String(user.user_metadata?.display_name ?? user.user_metadata?.full_name ?? "").trim() || (user.email ?? "").split("@")[0],
        anonymous: !nameOf(user.id),
        avatar: byId.get(user.id)?.avatar_url ?? null,
        confirmed: Boolean(user.email_confirmed_at || user.confirmed_at),
        banned: isBanned(user),
        canComment: !post.data?.is_premium || (await canReadPremium(user)),
        editor: permsOf(roleOf(user), user.app_metadata).includes("comments.moderate"),
      }
    : null;

  return NextResponse.json(
    {
      enabled: true,
      likes: stats.data?.likes ?? 0,
      liked: Boolean(liked.data),
      me,
      comments: rows.map((r) => ({
        id: r.id,
        parentId: r.parent_id,
        body: r.body,
        createdAt: r.created_at,
        mine: !!user && r.user_id === user.id,
        author: {
          name: nameOf(r.user_id),
          avatar: byId.get(r.user_id)?.avatar_url ?? null,
          badge: ["admin", "editor", "author"].includes(byId.get(r.user_id)?.role ?? "") ? "staff" : null,
        },
      })),
    },
    { headers },
  );
}
