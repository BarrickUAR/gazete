"use server";
// Abonelik iptali / sürdürme. Kullanıcı yalnızca kendi aboneliğini değiştirebilir (oturumdan, sunucu tarafında).
import { revalidatePath } from "next/cache";
import { subscriptionNotices } from "@/lib/payments";
import { z } from "zod";
import { currentUser, latestSubscription, roleOf } from "@/lib/access";
import { getProvider } from "@/lib/payments";
import { serviceClient } from "@/lib/supabase/clients";

export type AccountState = { ok: boolean; error?: string } | null;

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState imzası
export async function cancelSubscription(_prev: AccountState): Promise<AccountState> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "auth" };
  const sub = await latestSubscription(user.id);
  if (!sub || !["trialing", "active", "past_due"].includes(sub.status)) return { ok: false, error: "none" };
  try {
    await getProvider(sub.provider)?.cancel(sub);
  } catch (e) {
    console.error("cancel", e);
    return { ok: false, error: "provider" };
  }
  // Erişim dönem (veya deneme) sonuna kadar sürer; sonra kilitlenir.
  const { error } = await serviceClient()
    .from("subscriptions")
    .update({ status: "canceled", cancel_at_period_end: true, updated_at: new Date().toISOString() })
    .eq("id", sub.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: "server" };
  await serviceClient().from("audit_log").insert({ actor: user.id, action: "subscription.cancel", entity: "subscriptions", entity_id: sub.id });
  await subscriptionNotices(user.id, sub.id, "canceled");
  revalidatePath("/[lang]/hesabim", "page");
  return { ok: true };
}

const Name = z.string().trim().min(2).max(120);

/** Görünen adı günceller (auth user_metadata + profiles). Yalnız oturumdaki kullanıcının kendisi. */
export async function updateDisplayName(name: string): Promise<{ ok: boolean; error?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "auth" };
  const p = Name.safeParse(name);
  if (!p.success) return { ok: false, error: "invalid" };
  const db = serviceClient();
  const { error } = await db.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, display_name: p.data } });
  if (error) return { ok: false, error: "server" };
  await db.from("profiles").update({ display_name: p.data }).eq("id", user.id);
  revalidatePath("/[lang]/hesabim", "page");
  return { ok: true };
}

const CONFIRM_WORDS = ["SİL", "DELETE"];

/**
 * Hesabı kalıcı siler (KVKK: silme hakkı). Etkin abonelik önce sağlayıcıda iptal edilir; iptal başarısızsa
 * hesap silinmez (kart çekimi sürmesin). Personel hesapları buradan silinemez.
 */
export async function deleteAccount(confirm: string): Promise<{ ok: boolean; error?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "auth" };
  if (typeof confirm !== "string" || !CONFIRM_WORDS.includes(confirm.trim().toLocaleUpperCase("tr"))) return { ok: false, error: "confirm" };
  if (roleOf(user) !== "subscriber") return { ok: false, error: "staff" };
  const sub = await latestSubscription(user.id);
  if (sub && ["trialing", "active", "past_due"].includes(sub.status) && !sub.cancel_at_period_end) {
    try {
      await getProvider(sub.provider)?.cancel(sub);
    } catch (e) {
      console.error("delete-cancel", e);
      return { ok: false, error: "provider" };
    }
  }
  const db = serviceClient();
  // Denetim kaydı kişisel veri içermez (yalnız kullanıcı kimliği); hesap silinince profil/abonelik kayıtları cascade ile gider.
  await db.from("audit_log").insert({ actor: user.id, action: "account.delete", entity: "users", entity_id: user.id });
  await db.from("newsletter").delete().eq("email", user.email ?? "");
  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) return { ok: false, error: "server" };
  // Profil fotoğrafları depoda ayrı durur (cascade ile gitmez): kullanıcının klasörü de silinir.
  const { data: files } = await db.storage.from("avatars").list(user.id, { limit: 100 });
  if (files?.length) await db.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));
  return { ok: true };
}
