"use server";
// Yönetim aksiyonları: kullanıcı/rol, davet, ayarlar, mesajlar, ücretsiz erişim. Hepsi sunucuda yetki + zod doğrulamalı.
// Rol yalnızca burada (service_role) app_metadata'ya yazılır; istemci rol değiştiremez.
import { revalidatePath, updateTag } from "next/cache";
import { forgetStaffCache, notifyUsers } from "@/lib/notify";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertStaff, audit, ROLE_LABEL } from "@/lib/admin/auth";
import { clampPerms, PERM_KEYS, presetById, roleFor, type Perm } from "@/lib/admin/perms";
import { SITE_URL } from "@/lib/site";
import { DEFAULT_LEGAL, LEGAL_DOCS, type LegalDoc } from "@/lib/legal";
import { CONTENT_TAG, serviceClient } from "@/lib/supabase/clients";

type AppRole = "admin" | "editor" | "author" | "subscriber";
const back = (path: string, m: string, ok = true) => {
  const clean = path.replace(/([?&])(ok|hata)=[^&]*/g, "$1").replace(/[?&]+$/, "").replace(/\?&+/, "?");
  return redirect(`${clean}${clean.includes("?") ? "&" : "?"}${ok ? "ok" : "hata"}=${encodeURIComponent(m)}`);
};

async function guard(need: Perm, path: string) {
  try {
    return await assertStaff(need);
  } catch {
    back(path, "Bu işlem için yetkiniz yok.", false);
    throw new Error("unreachable");
  }
}

/** Rol + kişiye özel izin + unvan yazar (yalnız service_role). Okur rolünde izin ve unvan silinir. */
async function applyAccess(userId: string, role: AppRole, perms: Perm[] | null = null, title: string | null = null) {
  const db = serviceClient();
  const { data, error } = await db.auth.admin.getUserById(userId);
  if (error || !data.user) throw new Error("Kullanıcı bulunamadı");
  const meta: Record<string, unknown> = { ...data.user.app_metadata, role };
  if (role === "subscriber" || role === "admin") {
    delete meta.perms;
    if (role === "subscriber") delete meta.title;
    else meta.title = title || null;
  } else {
    if (perms) meta.perms = clampPerms(role, perms);
    else delete meta.perms;
    meta.title = title || null;
  }
  const { error: e2 } = await db.auth.admin.updateUserById(userId, { app_metadata: meta });
  if (e2) throw e2;
  await db.from("profiles").update({ role }).eq("id", userId);
}

/** Formdan gelen dönüş yolu: yalnız /yonetim altı (açık yönlendirme yok). */
const backTo = (fd: FormData, fallback: string) => {
  const v = String(fd.get("back") ?? "");
  return /^\/yonetim(?:\/[\w\-/]*)?(?:\?[\w=&%.+\-]*)?$/.test(v) ? v : fallback;
};

const Access = z.object({
  userId: z.string().uuid(),
  preset: z.string().max(20),
  title: z.string().trim().max(40).default(""),
});

/**
 * Ekip üyesinin yetkisini ayarlar: şablon (rol) + isteğe bağlı tek tek izinler + görünen unvan.
 * "Okur" şablonu ekipten çıkarır. Yalnız "Ekip ve yetkiler" izni olan (yönetici) yapabilir.
 */
export async function setUserAccess(fd: FormData) {
  const P = backTo(fd, "/yonetim/kullanicilar");
  const { user } = await guard("users.manage", P);
  const p = Access.safeParse({ userId: fd.get("userId"), preset: fd.get("preset"), title: fd.get("title") ?? "" });
  if (!p.success) return back(P, "Geçersiz veri.", false);
  const { userId, preset, title } = p.data;
  let role: AppRole;
  let perms: Perm[] | null = null;
  if (preset === "subscriber") role = "subscriber";
  else if (preset === "custom") {
    perms = fd.getAll("perm").filter((x): x is Perm => typeof x === "string" && (PERM_KEYS as string[]).includes(x) && x !== "users.manage");
    if (!perms.length) return back(P, "En az bir yetki işaretleyin ya da 'Okur' seçerek ekipten çıkarın.", false);
    role = roleFor(perms);
  } else {
    const pr = presetById(preset);
    if (!pr) return back(P, "Geçersiz şablon.", false);
    role = pr.role;
    perms = [...pr.perms];
  }
  if (userId === user.id && role !== "admin") return back(P, "Kendi yönetici yetkinizi kaldıramazsınız.", false);
  const label = title || (preset !== "custom" && preset !== "subscriber" ? presetById(preset)?.title : "") || "";
  try {
    await applyAccess(userId, role, perms, role === "subscriber" ? null : label);
  } catch (e) {
    return back(P, (e as Error).message, false);
  }
  await audit(user.id, "user.role", "profiles", userId, { role, preset, perms: role === "admin" ? "all" : (perms ?? []), title: label || null });
  forgetStaffCache();
  if (role !== "subscriber")
    await notifyUsers([userId], { kind: "team.access", actor: user.id, title: `Göreviniz güncellendi: ${label || ROLE_LABEL[role]}`, body: "Yetkileriniz hemen geçerli oldu. Menüde yalnız yetkili olduğunuz bölümler görünür.", href: "/yonetim", entity: "profiles", entityId: userId });
  back(P, role === "subscriber" ? "Kişi ekipten çıkarıldı; artık panele giremez." : "Yetkiler güncellendi. Değişiklik hemen geçerli.");
}

export async function inviteUser(fd: FormData) {
  const P = "/yonetim/kullanicilar";
  const { user } = await guard("users.manage", P);
  const p = z.object({ email: z.string().trim().toLowerCase().email().max(200), preset: z.string().max(20), name: z.string().trim().max(80).default("") }).safeParse(Object.fromEntries(fd));
  const pr = p.success ? presetById(p.data.preset) : undefined;
  if (!p.success || !pr) return back(P, "Geçerli bir e-posta ve görev seçin.", false);
  const db = serviceClient();
  const { data, error } = await db.auth.admin.inviteUserByEmail(p.data.email, {
    redirectTo: `${SITE_URL}/api/auth/callback?next=/yonetim`,
    data: { display_name: p.data.name || null, locale: "tr" },
  });
  if (error || !data.user) return back(P, error?.message.includes("already") ? "Bu e-postayla zaten bir hesap var; Üyeler ekranından kişiyi açıp görev verin." : `Davet gönderilemedi: ${error?.message}`, false);
  await db.from("profiles").upsert({ id: data.user.id, email: p.data.email, display_name: p.data.name || null, role: pr.role }, { onConflict: "id" });
  await applyAccess(data.user.id, pr.role, [...pr.perms], pr.title);
  await audit(user.id, "user.invite", "profiles", data.user.id, { email: p.data.email, role: pr.role, preset: pr.id });
  forgetStaffCache();
  await notifyUsers([data.user.id], { kind: "team.access", actor: user.id, title: `Ekibe hoş geldiniz: ${pr.title}`, body: "Soldaki menüden yetkili olduğunuz bölümlere ulaşabilirsiniz.", href: "/yonetim", entity: "profiles", entityId: data.user.id });
  back(P, `${p.data.email} adresine davet gönderildi.`);
}

/** Ücretsiz erişim (basın, akademisyen, kurum): sağlayıcısız, süreli abonelik kaydı. */
export async function grantAccess(fd: FormData) {
  const P = backTo(fd, "/yonetim/aboneler");
  const { user } = await guard("subscribers.grant", P);
  const p = z.object({ email: z.string().trim().toLowerCase().email(), months: z.coerce.number().int().min(1).max(36) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return back(P, "E-posta ve süre (1–36 ay) girin.", false);
  const db = serviceClient();
  const { data: prof } = await db.from("profiles").select("id").eq("email", p.data.email).maybeSingle();
  if (!prof) return back(P, "Bu e-postayla kayıtlı okur yok. Önce sitede hesap açması gerekir.", false);
  const end = new Date();
  end.setMonth(end.getMonth() + p.data.months);
  const { error } = await db.from("subscriptions").insert({ user_id: prof.id, provider: "manual", plan: "monthly", status: "active", current_period_end: end.toISOString(), cancel_at_period_end: true });
  if (error) return back(P, error.message, false);
  await audit(user.id, "subscription.grant", "subscriptions", prof.id, { months: p.data.months });
  await notifyUsers([prof.id as string], { kind: "sub.status", actor: user.id, title: "Size ücretsiz erişim tanımlandı", body: `${p.data.months} ay boyunca tüm içerik açık.`, href: "/hesabim", entity: "subscriptions" });
  back(P, `${p.data.email} için ${p.data.months} ay ücretsiz erişim tanımlandı.`);
}

export async function deleteMessage(fd: FormData) {
  const P = "/yonetim/mesajlar";
  const { user } = await guard("messages.view", P);
  const id = z.coerce.number().int().positive().safeParse(fd.get("id"));
  if (!id.success) return back(P, "Geçersiz kayıt.", false);
  await serviceClient().from("contact_messages").delete().eq("id", id.data);
  await audit(user.id, "message.delete", "contact_messages", String(id.data));
  back(P, "Mesaj silindi.");
}

/* ───────── Üye yönetimi ───────── */
const UserId = z.object({ userId: z.string().uuid() });

/** Hesabı askıya al / aç: askıdaki kullanıcı giriş yapamaz, oturumu yenilenemez (Supabase ban). Yalnız yönetici. */
export async function setUserBan(fd: FormData) {
  const p = UserId.extend({ ban: z.enum(["1", "0"]) }).safeParse(Object.fromEntries(fd));
  const P = p.success ? `/yonetim/uyeler/${p.data.userId}` : "/yonetim/uyeler";
  const { user, perms } = await guard("members.moderate", P);
  if (!p.success) return back(P, "Geçersiz istek.", false);
  if (p.data.userId === user.id) return back(P, "Kendi hesabınızı askıya alamazsınız.", false);
  const db = serviceClient();
  const { data: target } = await db.from("profiles").select("role").eq("id", p.data.userId).maybeSingle();
  if (!target) return back(P, "Üye bulunamadı.", false);
  if (target.role === "admin") return back(P, "Yönetici hesabı askıya alınamaz; önce rolünü değiştirin.", false);
  if (target.role !== "subscriber" && !perms.includes("users.manage")) return back(P, "Ekip üyelerini yalnız yönetici askıya alabilir.", false);
  const { error } = await db.auth.admin.updateUserById(p.data.userId, { ban_duration: p.data.ban === "1" ? "876000h" : "none" });
  if (error) return back(P, "İşlem yapılamadı: " + error.message, false);
  await audit(user.id, p.data.ban === "1" ? "user.ban" : "user.unban", "profiles", p.data.userId);
  back(P, p.data.ban === "1" ? "Hesap askıya alındı. Kullanıcı artık giriş yapamaz." : "Askı kaldırıldı.");
}

/** Okurun tüm görünür yorumlarını gizler (spam / taciz durumunda tek tık). */
export async function hideUserComments(fd: FormData) {
  const p = UserId.safeParse(Object.fromEntries(fd));
  const P = p.success ? `/yonetim/uyeler/${p.data.userId}` : "/yonetim/uyeler";
  const { user } = await guard("members.moderate", P);
  if (!p.success) return back(P, "Geçersiz istek.", false);
  const { data, error } = await serviceClient().from("comments").update({ status: "hidden" }).eq("user_id", p.data.userId).eq("status", "visible").select("id");
  if (error) return back(P, "Yorumlar gizlenemedi.", false);
  await audit(user.id, "comment.hide_all", "profiles", p.data.userId, { count: data?.length ?? 0 });
  back(P, `${data?.length ?? 0} yorum gizlendi.`);
}

/* ───────── Yorum moderasyonu ───────── */
const Moderate = z.object({ id: z.coerce.number().int().positive(), op: z.enum(["hide", "show", "delete"]), durum: z.enum(["visible", "hidden", "all"]).optional() });
export async function moderateComment(fd: FormData) {
  const base = "/yonetim/yorumlar";
  const p = Moderate.safeParse({ id: fd.get("id"), op: fd.get("op"), durum: fd.get("durum") || undefined });
  const P = backTo(fd, "") || (p.success && p.data.durum ? `${base}?durum=${p.data.durum}` : base);
  const { user } = await guard("comments.moderate", base);
  if (!p.success) return back(P, "Geçersiz istek.", false);
  const db = serviceClient();
  const { data: c } = await db.from("comments").select("id,post_id,status").eq("id", p.data.id).maybeSingle();
  if (!c) return back(P, "Yorum bulunamadı.", false);
  const { error } =
    p.data.op === "delete"
      ? await db.from("comments").delete().eq("id", p.data.id)
      : await db.from("comments").update({ status: p.data.op === "hide" ? "hidden" : "visible" }).eq("id", p.data.id);
  if (error) return back(P, "İşlem yapılamadı.", false);
  await audit(user.id, `comment.${p.data.op}`, "comments", String(p.data.id), { post_id: c.post_id });
  back(P, p.data.op === "delete" ? "Yorum silindi." : p.data.op === "hide" ? "Yorum gizlendi." : "Yorum yeniden yayında.");
}

/* ───────── Ayarlar ───────── */
const lines = (s: string) =>
  s
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
const pairs = (s: string, sep: string) =>
  lines(s)
    .map((l) => {
      const i = l.indexOf(sep);
      return i < 0 ? null : { a: l.slice(0, i).trim(), b: l.slice(i + sep.length).trim() };
    })
    .filter((x): x is { a: string; b: string } => !!x && !!x.a && !!x.b);
const httpUrl = z.union([z.literal(""), z.string().trim().url().max(300).refine((u) => /^https:\/\//.test(u), "https ile başlamalı")]);
const LOCS = ["tr", "en", "ar"] as const;

export async function saveSettings(fd: FormData) {
  const P = "/yonetim/ayarlar";
  const { user } = await guard("settings.manage", P);
  const section = String(fd.get("section") ?? "");
  const db = serviceClient();
  let key: string;
  let value: unknown;

  if (section === "price") {
    const p = z
      .object({ monthly: z.coerce.number().min(0).max(100000), yearly: z.coerce.number().min(0).max(1000000), currency: z.enum(["TRY", "USD", "EUR"]), trialDays: z.coerce.number().int().min(0).max(365) })
      .safeParse(Object.fromEntries(fd));
    if (!p.success) return back(P, "Fiyat alanlarını kontrol edin.", false);
    key = "price";
    value = p.data;
  } else if (section === "social") {
    const p = z.object({ x: httpUrl, instagram: httpUrl, youtube: httpUrl }).safeParse(Object.fromEntries(fd));
    if (!p.success) return back(P, "Sosyal bağlantılar https:// ile başlamalı.", false);
    key = "social";
    value = Object.fromEntries(Object.entries(p.data).filter(([, v]) => v));
  } else if (section === "imprint") {
    const v: Record<string, { label: string; value: string }[]> = {};
    for (const l of LOCS) v[l] = pairs(String(fd.get(l) ?? "").slice(0, 8000), ":").slice(0, 40).map((x) => ({ label: x.a.slice(0, 80), value: x.b.slice(0, 400) }));
    if (!v.tr.length) return back(P, "Türkçe künye boş olamaz.", false);
    key = "imprint";
    value = v;
  } else if (section === "about") {
    const v: Record<string, { bio: string[]; career: { period: string; text: string }[] }> = {};
    for (const l of LOCS) {
      const bio = String(fd.get(`${l}_bio`) ?? "")
        .slice(0, 12000)
        .split(/\r?\n\s*\r?\n/)
        .map((x) => x.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 20);
      const career = pairs(String(fd.get(`${l}_career`) ?? "").slice(0, 6000), "|")
        .slice(0, 40)
        .map((x) => ({ period: x.a.slice(0, 40), text: x.b.slice(0, 300) }));
      v[l] = { bio, career };
    }
    if (!v.tr.bio.length) return back(P, "Türkçe biyografi boş olamaz.", false);
    key = "about";
    value = v;
  } else if (section.startsWith("legal-") && LEGAL_DOCS.includes(section.slice(6) as LegalDoc)) {
    // Yasal metin: yalnız ilgili belge güncellenir, diğerleri korunur. Boş bırakılan dil şablona döner.
    const doc = section.slice(6) as LegalDoc;
    const { data: cur } = await db.from("site_settings").select("value").eq("key", "legal").maybeSingle();
    const legal = { ...DEFAULT_LEGAL, ...((cur?.value as typeof DEFAULT_LEGAL | null) ?? {}) };
    const next: Record<string, string> = {};
    for (const l of LOCS) next[l] = String(fd.get(l) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 40000) || DEFAULT_LEGAL[doc][l];
    key = "legal";
    value = { ...legal, [doc]: next };
  } else return back(P, "Bilinmeyen bölüm.", false);

  const { error } = await db.from("site_settings").upsert({ key, value }, { onConflict: "key" });
  if (error) return back(P, error.message, false);
  await audit(user.id, "settings.save", "site_settings", key);
  updateTag(CONTENT_TAG);
  revalidatePath("/[lang]", "layout");
  back(P, "Ayarlar kaydedildi; site birkaç saniye içinde güncellenir.");
}
