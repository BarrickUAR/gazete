// Saf erişim kuralı: sunucu (kilit kontrolü) ve tarayıcı (hesap menüsündeki durum) aynı kuralı kullanır.
export const GRACE_DAYS = 7;

export type SubscriptionRow = {
  id: string;
  user_id: string;
  provider: "iyzico" | "paytr" | "manual";
  plan: "monthly" | "yearly";
  status: "pending" | "trialing" | "active" | "past_due" | "canceled" | "expired";
  trial_end: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  provider_ref: string | null;
  created_at: string;
};

export function subscriptionGrants(s: Pick<SubscriptionRow, "status" | "current_period_end" | "trial_end"> | null, now = Date.now()) {
  if (!s) return false;
  const end = s.current_period_end ?? s.trial_end;
  const endMs = end ? new Date(end).getTime() : 0;
  if (s.status === "trialing" || s.status === "active") return !end || endMs > now;
  if (s.status === "past_due") return endMs + GRACE_DAYS * 86400_000 > now;
  // İptal edilmiş ama dönemi bitmemiş abonelik dönem sonuna kadar erişir.
  if (s.status === "canceled") return endMs > now;
  return false;
}
