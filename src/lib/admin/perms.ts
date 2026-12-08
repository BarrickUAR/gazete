// Ayrıntılı yetki modeli (sunucu ve istemci ortak; gizli bilgi yok).
//
// Temel rol (admin/editor/author) veritabanı kurallarının (RLS) tavanıdır ve JWT app_metadata.role'de durur.
// Kişiye özel izinler app_metadata.perms'te tutulur (yalnız sunucu/service_role yazar). İzin yoksa rolün
// varsayılanları geçerlidir. Bir izin, rolün tavanını aşamaz (ör. yazar rolündeki biri yayınlayamaz).
// Görünen unvan (ör. "Baş editör", "Moderatör") app_metadata.title'da; yalnız etiket, yetki vermez.
import type { Role } from "../types";

export type StaffRole = Exclude<Role, "subscriber">;

export const PERMS = [
  // İçerik
  { key: "posts.write", group: "Yazılar", label: "Yazı yazma", help: "Yeni yazı açar, kendi taslaklarını düzenler ve onaya gönderir." },
  { key: "posts.edit_all", group: "Yazılar", label: "Herkesin yazısını düzenleme", help: "Başka yazarların taslaklarını ve yayındaki yazıları düzeltir." },
  { key: "posts.publish", group: "Yazılar", label: "Yayınlama ve zamanlama", help: "Yazıyı yayına alır, ileri tarihe zamanlar, yayından kaldırır, arşivler, geri gönderir." },
  { key: "posts.delete", group: "Yazılar", label: "Yazı silme", help: "Yazıyı kalıcı olarak siler." },
  { key: "media.upload", group: "Yazılar", label: "Görsel ve dosya yükleme", help: "Medya kütüphanesine görsel ve PDF yükler." },
  { key: "taxonomy.manage", group: "Yazılar", label: "Kategori ve etiketler", help: "Kategori ve etiket ekler, düzenler, siler." },
  { key: "social.manage", group: "Yazılar", label: "Sosyal medya paylaşımları", help: "Instagram ve X paylaşım kuyruğunu yönetir." },
  // Okurlar
  { key: "comments.moderate", group: "Okurlar", label: "Yorum denetimi", help: "Yorumları gizler, yeniden yayına alır, siler." },
  { key: "members.view", group: "Okurlar", label: "Üyeleri görme", help: "Üye listesini ve üye ayrıntılarını görür." },
  { key: "members.moderate", group: "Okurlar", label: "Üye yaptırımı", help: "Bir üyenin tüm yorumlarını gizler, hesabını askıya alır." },
  { key: "subscribers.view", group: "Okurlar", label: "Aboneleri görme", help: "Abonelik listesini ve bülten listesini (CSV) görür." },
  { key: "subscribers.grant", group: "Okurlar", label: "Ücretsiz erişim tanımlama", help: "Basın, akademisyen gibi kişilere süreli ücretsiz abonelik verir." },
  { key: "messages.view", group: "Okurlar", label: "Mesaj ve ihbarlar", help: "İletişim formu ve ihbar mesajlarını okur, siler." },
  // Yönetim
  { key: "audit.view", group: "Yönetim", label: "İşlem kayıtlarını görme", help: "Panelde kimin ne yaptığını gösteren kayıtları görür." },
  { key: "settings.manage", group: "Yönetim", label: "Site ayarları", help: "Fiyat, künye, biyografi ve sosyal hesap bağlantılarını değiştirir." },
  { key: "users.manage", group: "Yönetim", label: "Ekip ve yetkiler", help: "Ekibe kişi davet eder, rol ve yetki verir. Yalnız yönetici." },
] as const;

export type Perm = (typeof PERMS)[number]["key"];
export const PERM_KEYS = PERMS.map((p) => p.key) as Perm[];
export const PERM_GROUPS = ["Yazılar", "Okurlar", "Yönetim"] as const;

/** Rolün aşamayacağı tavan (veritabanı kurallarıyla tutarlı). */
const CEILING: Record<StaffRole, Perm[]> = {
  admin: PERM_KEYS,
  editor: PERM_KEYS.filter((k) => k !== "users.manage"),
  // Yazar rolü veritabanında yalnız kendi yazısını görür ve yayınlayamaz; okur tarafı izinleri sunucu üzerinden çalışır.
  author: PERM_KEYS.filter((k) => !["posts.edit_all", "posts.publish", "posts.delete", "users.manage", "settings.manage"].includes(k)),
};

/** Hazır görev şablonları, en yetkiliden en yetkisize (panelde her yerde bu sırayla gösterilir). */
export const PRESETS = [
  {
    id: "admin",
    role: "admin",
    title: "Yönetici",
    help: "Her şeye erişir: ekip, yetkiler, ayarlar.",
    perms: PERM_KEYS,
  },
  {
    id: "chief",
    role: "editor",
    title: "Baş editör",
    help: "Tüm içerik ve okur işleri; site ayarları ve ekip hariç.",
    perms: PERM_KEYS.filter((k) => !["users.manage", "settings.manage"].includes(k)),
  },
  {
    id: "editor",
    role: "editor",
    title: "Editör",
    help: "Yazıları düzenler, yayınlar, zamanlar; yorumları denetler. Abone ve üye işlemlerine karışmaz.",
    perms: ["posts.write", "posts.edit_all", "posts.publish", "media.upload", "taxonomy.manage", "social.manage", "comments.moderate", "messages.view"] as Perm[],
  },
  {
    id: "moderator",
    role: "author",
    title: "Moderatör",
    help: "Yazı yazmaz; yorumları ve üyeleri denetler, mesajları okur.",
    perms: ["comments.moderate", "members.view", "members.moderate", "messages.view"] as Perm[],
  },
  {
    id: "author",
    role: "author",
    title: "Yazar / muhabir",
    help: "Kendi yazısını yazar ve onaya gönderir; yayınlayamaz.",
    perms: ["posts.write", "media.upload"] as Perm[],
  },
] as const satisfies readonly { id: string; role: StaffRole; title: string; help: string; perms: readonly Perm[] }[];

export type PresetId = (typeof PRESETS)[number]["id"];

/** Rolün varsayılan izinleri (kişiye özel izin tanımlanmamışsa). */
export const ROLE_DEFAULT: Record<StaffRole, readonly Perm[]> = {
  admin: PRESETS.find((p) => p.id === "admin")!.perms,
  editor: PRESETS.find((p) => p.id === "chief")!.perms,
  author: PRESETS.find((p) => p.id === "author")!.perms,
};

export const isPerm = (v: unknown): v is Perm => typeof v === "string" && (PERM_KEYS as string[]).includes(v);

/** Rol tavanına göre kırpılmış izin listesi. */
export function clampPerms(role: Role, perms: readonly unknown[]): Perm[] {
  if (role === "subscriber") return [];
  const cap = new Set(CEILING[role]);
  return [...new Set(perms.filter(isPerm))].filter((p) => cap.has(p));
}

/** Kullanıcının geçerli izinleri (app_metadata'dan). Yönetici her zaman tam yetkilidir. */
export function permsOf(role: Role, meta: Record<string, unknown> | undefined): Perm[] {
  if (role === "subscriber") return [];
  if (role === "admin") return [...PERM_KEYS];
  const raw = meta?.perms;
  return clampPerms(role, Array.isArray(raw) ? raw : ROLE_DEFAULT[role]);
}

export const allowedFor = (role: Role, p: Perm) => role !== "subscriber" && CEILING[role].includes(p);

/** Kayıtlı izinlerle en iyi eşleşen şablon (yoksa "özel"). */
export function presetOf(role: Role, perms: readonly Perm[]): PresetId | "custom" {
  const s = [...perms].sort().join();
  const hit = PRESETS.find((p) => p.role === role && [...p.perms].sort().join() === s);
  return hit?.id ?? "custom";
}

export const presetById = (id: string) => PRESETS.find((p) => p.id === id);

/** Özel izin seti için gereken en düşük temel rol (yazar yetmiyorsa editör). "Ekip ve yetkiler" yalnız yönetici şablonuyla verilir. */
export function roleFor(perms: readonly Perm[]): "author" | "editor" {
  return perms.every((p) => CEILING.author.includes(p)) ? "author" : "editor";
}

/** Sıralama için yetki ağırlığı: yönetici en üstte, sonra izin sayısı, eşitlikte temel rol. */
export function rankOf(role: Role, perms: readonly Perm[]): number {
  if (role === "admin") return 1000;
  if (role === "subscriber") return -1;
  return perms.length * 10 + (role === "editor" ? 1 : 0);
}
