// Okur etkileşimi kuralları (yalnız sunucu): yorum/beğeni aksiyonları ve /api/etkilesim aynı kuralı kullanır.
import { latestSubscription, roleOf, subscriptionGrants } from "./access";

/** Askıya alınmış hesap: Supabase yasağı yalnız oturum yenilemeyi engeller; açık erişim belirteci ~1 saat daha geçerli kalır. */
export const isBanned = (u: { banned_until?: string | null }) => !!u.banned_until && new Date(u.banned_until).getTime() > Date.now();

/** Abonelere özel yazıya yalnız erişimi olan (abone ya da ekip) yorum yazabilir; beğeni tüm üyelere açık. */
export async function canReadPremium(user: { id: string; app_metadata?: Record<string, unknown> }) {
  return roleOf(user) !== "subscriber" || subscriptionGrants(await latestSubscription(user.id));
}
