// Bildirim türleri: panelde ve sitede aynı katalog. Ayarlar ekranı (hangi bildirimleri almak istiyorum) buradan çizilir.
export const NOTIFY_KINDS = {
  "post.review": { label: "Onay bekleyen yazı", help: "Bir yazar yazısını onaya gönderdiğinde (yayınlama yetkisi olanlara).", area: "panel", tone: "warn" },
  "post.returned": { label: "Yazım geri gönderildi", help: "Editör yazınızı düzeltme notuyla geri gönderdiğinde.", area: "panel", tone: "warn" },
  "post.published": { label: "Yazım yayınlandı", help: "Yazdığınız yazı yayına alındığında ya da zamanlanmış yazınız yayına girdiğinde.", area: "panel", tone: "ok" },
  "post.scheduled": { label: "Yazım zamanlandı", help: "Yazdığınız yazı ileri bir tarihe zamanlandığında.", area: "panel", tone: "info" },
  "comment.new": { label: "Yeni yorum", help: "Sitede bir yazıya yorum yapıldığında (yorum yönetimi yetkisi olanlara).", area: "panel", tone: "info" },
  "post.like": { label: "Beğeni", help: "Bir okur yazıyı beğendiğinde (aynı okur aynı yazı için günde bir kez).", area: "panel", tone: "info" },
  "member.new": { label: "Yeni üye", help: "Sitede yeni bir okur hesabı açıldığında (e-posta doğrulandıktan ya da Google ile ilk girişten sonra).", area: "panel", tone: "ok" },
  "message.new": { label: "Yeni mesaj / ihbar", help: "İletişim formundan mesaj ya da haber ihbarı geldiğinde.", area: "panel", tone: "info" },
  "sub.new": { label: "Abonelik hareketleri", help: "Yeni abone, deneme başlangıcı, iptal ve ödeme sorunu.", area: "panel", tone: "ok" },
  "team.access": { label: "Yetkilerim değişti", help: "Göreviniz ya da yetkileriniz değiştiğinde.", area: "panel", tone: "info" },
  "system": { label: "Sistem", help: "Deneme bildirimi ve sistem duyuruları.", area: "panel", tone: "info" },
  "comment.reply": { label: "Yorumuma yanıt", help: "Birisi sitede yorumunuza yanıt verdiğinde.", area: "site", tone: "info" },
  "sub.status": { label: "Aboneliğim", help: "Aboneliğiniz başladığında, deneme bitmek üzereyken, ödeme alınamadığında ya da iptal olduğunda.", area: "site", tone: "info" },
} as const;

export type NotifyKind = keyof typeof NOTIFY_KINDS;
export const isNotifyKind = (k: unknown): k is NotifyKind => typeof k === "string" && k in NOTIFY_KINDS;

/** API'nin döndürdüğü bildirim satırı (panel ve site istemcileri ortak kullanır). */
export type NotificationDTO = {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  created_at: string;
  read_at: string | null;
  actor: { name: string; avatar: string | null } | null;
};
