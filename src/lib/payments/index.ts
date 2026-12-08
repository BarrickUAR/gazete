import { serviceClient } from "../supabase/clients";
import { iyzico } from "./iyzico";
import { nameOf, notifyPerm, notifyUsers } from "@/lib/notify";
import { paytr } from "./paytr";
import type { PaymentProvider, ProviderUpdate } from "./types";

const providers: Record<string, PaymentProvider> = { iyzico, paytr };

export function getProvider(id: string | undefined | null): PaymentProvider | null {
  return id && providers[id] ? providers[id] : null;
}

/** Ortamda seçili ve yapılandırılmış sağlayıcı (PAYMENT_PROVIDER=iyzico|paytr). */
export function activeProvider(): PaymentProvider | null {
  const p = getProvider(process.env.PAYMENT_PROVIDER ?? "iyzico");
  return p?.configured() ? p : null;
}

/** Güncellemeyi idempotent uygular: aynı eventKey ikinci kez gelirse yok sayılır. */
export async function applyUpdate(provider: PaymentProvider["id"], u: ProviderUpdate, opts: { subscriptionId?: string } = {}) {
  const db = serviceClient();
  const { error: dup } = await db.from("payment_events").insert({ provider, event_key: u.eventKey, payload: u.raw as object });
  if (dup) {
    if (dup.code === "23505") return { duplicate: true };
    throw dup;
  }
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (u.status) patch.status = u.status;
  if (u.trialEnd !== undefined) patch.trial_end = u.trialEnd;
  if (u.currentPeriodEnd !== undefined) patch.current_period_end = u.currentPeriodEnd;
  patch.provider_ref = u.providerRef;
  // Önceki durum: yalnız gerçek bir değişiklik olduğunda bildirim gider (aynı durumun tekrar bildirimi sessiz).
  const sel = db.from("subscriptions").select("id,user_id,status,trial_end");
  const { data: before } = opts.subscriptionId ? await sel.eq("id", opts.subscriptionId).maybeSingle() : await sel.eq("provider", provider).eq("provider_ref", u.providerRef).maybeSingle();
  const q = db.from("subscriptions").update(patch);
  const { error } = opts.subscriptionId ? await q.eq("id", opts.subscriptionId) : await q.eq("provider", provider).eq("provider_ref", u.providerRef);
  if (error) throw error;
  if (before && u.status && u.status !== before.status) await subscriptionNotices(before.user_id as string, before.id as string, u.status, u.trialEnd ?? (before.trial_end as string | null));
  return { duplicate: false };
}

const fmtDay = (iso: string | null | undefined) => (iso ? new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(iso)) : "");

/** Abonelik durumu değişince: okura (hesabım) ve abone yetkisi olan ekibe. */
export async function subscriptionNotices(userId: string, subId: string, status: string, trialEnd?: string | null) {
  const reader: Record<string, { title: string; body: string } | undefined> = {
    trialing: { title: "Ücretsiz deneme başladı", body: `Tüm içerik açık. Deneme ${fmtDay(trialEnd)} tarihinde biter; istediğiniz zaman iptal edebilirsiniz.` },
    active: { title: "Aboneliğiniz etkin", body: "Köşe yazıları ve raporların tamamı açık. Teşekkürler." },
    past_due: { title: "Ödeme alınamadı", body: "Kartınızdan ödeme çekilemedi. Erişiminiz birkaç gün sürer; kart bilgilerinizi güncelleyin." },
    canceled: { title: "Aboneliğiniz iptal edildi", body: "Dönem sonuna kadar erişiminiz sürer. Dilediğiniz zaman yeniden abone olabilirsiniz." },
  };
  const r = reader[status];
  if (r) await notifyUsers([userId], { kind: "sub.status", ...r, href: "/hesabim", entity: "subscriptions", entityId: subId });
  const staffTitle: Record<string, string> = { trialing: "Yeni deneme aboneliği", active: "Yeni / yenilenen abonelik", past_due: "Abone ödemesi alınamadı", canceled: "Abonelik iptal edildi" };
  if (staffTitle[status]) {
    const who = await nameOf(userId);
    await notifyPerm("subscribers.view", { kind: "sub.new", actor: null, title: `${staffTitle[status]}: ${who}`, href: `/yonetim/uyeler/${userId}`, entity: "subscriptions", entityId: subId });
  }
}

export type { Billing, Plan } from "./types";
