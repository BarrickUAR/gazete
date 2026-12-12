// Bildirimler: tüm bildirimler (güne göre), süzgeç, okundu işaretleme ve kişisel bildirim ayarları.
import type { Metadata } from "next";
import { PageHead } from "@/components/admin/ui";
import { NotificationCenter } from "@/components/notifications/center";
import { requireStaff } from "@/lib/admin/auth";
import type { Perm } from "@/lib/admin/perms";
import type { NotifyKind } from "@/lib/notify-kinds";

export const metadata: Metadata = { title: "Bildirimler" };
export const dynamic = "force-dynamic";

// Hangi bildirim türü hangi yetkiyle anlamlı (yetkisi olmayana o tür hiç gelmez; ayarlarda da gösterilmez).
const NEED: Partial<Record<NotifyKind, Perm>> = {
  "post.review": "posts.publish",
  "post.returned": "posts.write",
  "post.published": "posts.write",
  "post.scheduled": "posts.write",
  "comment.new": "comments.moderate",
  "post.like": "members.view",
  "member.new": "members.view",
  "message.new": "messages.view",
  "sub.new": "subscribers.view",
};
const PANEL: NotifyKind[] = ["post.review", "post.returned", "post.published", "post.scheduled", "comment.new", "post.like", "member.new", "message.new", "sub.new", "team.access", "comment.reply"];

export default async function Page() {
  const { user, perms } = await requireStaff("author", "/yonetim/bildirimler");
  const kinds = PANEL.filter((k) => !NEED[k] || perms.includes(NEED[k]!));
  const off = Array.isArray(user.user_metadata?.notif_off) ? (user.user_metadata.notif_off as string[]) : [];
  return (
    <>
      <PageHead title="Bildirimler" sub="Size gelen her şey burada: onay bekleyen yazılar, yorumlar, mesajlar ve abonelik hareketleri. Yeni bildirim gelince sağ altta da görünür." />
      <NotificationCenter kinds={kinds} initialOff={off} />
    </>
  );
}
