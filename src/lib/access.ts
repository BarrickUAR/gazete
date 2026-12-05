// Abonelik / erişim kuralı (yalnız sunucu).
// Erişim: personel (admin/editor/author) her zaman; abone → status trialing|active ve süresi dolmamış;
// past_due → dönem bitişinden sonra 7 gün ödemesiz süre.
import { redirect } from "next/navigation";
import { hasServiceRole, hasSupabase, serviceClient, sessionClient } from "./supabase/clients";
import { sessionCookieState } from "./supabase/session-cookie";
import type { Role } from "./types";

export { GRACE_DAYS, subscriptionGrants, type SubscriptionRow } from "./access-rules";
import { subscriptionGrants, type SubscriptionRow } from "./access-rules";

export async function currentUser() {
  if (!hasSupabase()) return null;
  const sb = await sessionClient();
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

/**
 * Korumalı SAYFALAR için (sunucu bileşeni): erişim belirteci süresi dolmuşsa önce çerez yazabilen
 * /api/auth/yenile üzerinden yenilenir, sonra aynı sayfaya dönülür. Route handler/aksiyonlarda gerekmez.
 */
export async function ensureFreshSession(path: string) {
  if (hasSupabase() && (await sessionCookieState()) === "expired") redirect(`/api/auth/yenile?next=${encodeURIComponent(path)}`);
}

export function roleOf(user: { app_metadata?: Record<string, unknown> } | null): Role {
  const r = user?.app_metadata?.role;
  return r === "admin" || r === "editor" || r === "author" ? r : "subscriber";
}

export async function latestSubscription(userId: string): Promise<SubscriptionRow | null> {
  if (!hasServiceRole()) return null;
  const { data } = await serviceClient()
    .from("subscriptions")
    .select("id,user_id,provider,plan,status,trial_end,current_period_end,cancel_at_period_end,provider_ref,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as SubscriptionRow) ?? null;
}

export async function hasAccess(): Promise<{ ok: boolean; reason: "anon" | "no-sub" | "ok" | "unavailable" }> {
  if (!hasSupabase() || !hasServiceRole()) return { ok: false, reason: "unavailable" };
  const user = await currentUser();
  if (!user) return { ok: false, reason: "anon" };
  if (roleOf(user) !== "subscriber") return { ok: true, reason: "ok" };
  const sub = await latestSubscription(user.id);
  return subscriptionGrants(sub) ? { ok: true, reason: "ok" } : { ok: false, reason: "no-sub" };
}
