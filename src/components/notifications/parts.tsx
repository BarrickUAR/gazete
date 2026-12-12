"use client";
// Bildirim satırı, türe göre ikon ve "ne zaman" metni. Panel ve site aynı parçaları kullanır.
import {
  Bell,
  CalendarClock,
  CircleCheck,
  CreditCard,
  FileClock,
  Heart,
  Mail,
  MessageSquare,
  Reply,
  ShieldCheck,
  Undo2,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import type { NotificationDTO } from "@/lib/notify-kinds";

const ICON: Record<string, { Icon: LucideIcon; cls: string }> = {
  "post.review": { Icon: FileClock, cls: "bg-[#fff4d6] text-[#7a5200]" },
  "post.returned": { Icon: Undo2, cls: "bg-[#fdecec] text-[#a42828]" },
  "post.published": { Icon: CircleCheck, cls: "bg-[#e6f4ea] text-[#17663a]" },
  "post.scheduled": { Icon: CalendarClock, cls: "bg-[#e8f0fb] text-[#1d4f91]" },
  "comment.new": { Icon: MessageSquare, cls: "bg-[#e8f0fb] text-[#1d4f91]" },
  "comment.reply": { Icon: Reply, cls: "bg-[#e8f0fb] text-[#1d4f91]" },
  "post.like": { Icon: Heart, cls: "bg-[#fdecec] text-[#a42828]" },
  "member.new": { Icon: UserPlus, cls: "bg-[#e6f4ea] text-[#17663a]" },
  "system": { Icon: Bell, cls: "bg-[#eef0f3] text-[#3d4652]" },
  "message.new": { Icon: Mail, cls: "bg-[#f1ebfa] text-[#5b3a8c]" },
  "sub.new": { Icon: CreditCard, cls: "bg-[#e6f4ea] text-[#17663a]" },
  "sub.status": { Icon: CreditCard, cls: "bg-[#e6f4ea] text-[#17663a]" },
  "team.access": { Icon: ShieldCheck, cls: "bg-[#eef0f3] text-[#3d4652]" },
};

export function KindIcon({ kind, size = 36 }: { kind: string; size?: number }) {
  const { Icon, cls } = ICON[kind] ?? { Icon: Bell, cls: "bg-[#eef0f3] text-[#3d4652]" };
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full ${cls}`} style={{ width: size, height: size }}>
      <Icon className="h-[45%] w-[45%]" strokeWidth={2} />
    </span>
  );
}

const TZ = "Europe/Istanbul";
/** "az önce", "12 dk önce", "3 sa önce", "dün 14:05", "4 Ara 09:30", "4 Ara 2025". */
export function timeAgo(iso: string, now = Date.now()) {
  const t = new Date(iso).getTime();
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "az önce";
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  const day = (d: number) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d));
  const hm = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(t));
  if (day(t) === day(now)) return `${Math.floor(s / 3600)} sa önce`;
  if (day(t) === day(now - 86_400_000)) return `dün ${hm}`;
  const sameYear = new Date(t).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", ...(sameYear ? { hour: "2-digit", minute: "2-digit" } : { year: "numeric" }), timeZone: TZ }).format(new Date(t));
}

/** Gün başlığı: Bugün / Dün / 4 Aralık 2025. */
export function dayLabel(iso: string, now = Date.now()) {
  const f = (d: number | string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d));
  if (f(iso) === f(now)) return "Bugün";
  if (f(iso) === f(now - 86_400_000)) return "Dün";
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: TZ }).format(new Date(iso));
}

/**
 * Tek bildirim. Okunmamışsa solda vurgu çizgisi + kalın başlık. Tıklayınca okundu sayılır ve ilgili sayfaya gider.
 * compact: açılır listede daha sıkı satır.
 */
export function NotificationRow({
  n,
  onOpen,
  onToggle,
  compact = false,
}: {
  n: NotificationDTO;
  onOpen: (n: NotificationDTO) => void;
  onToggle?: (n: NotificationDTO) => void;
  compact?: boolean;
}) {
  const unread = !n.read_at;
  return (
    <div className={`group relative flex gap-3 ${compact ? "px-4 py-3" : "px-5 py-4"} transition-colors duration-150 hover:bg-bg-3 ${unread ? "bg-accent/[0.04]" : ""}`}>
      {unread && <span aria-hidden className="absolute inset-y-0 start-0 w-[3px] bg-accent" />}
      <KindIcon kind={n.kind} size={compact ? 34 : 40} />
      <button type="button" onClick={() => onOpen(n)} className="min-w-0 flex-1 text-start">
        <span className={`block leading-[1.35] ${compact ? "text-[14.5px]" : "text-[16px]"} ${unread ? "font-semibold text-fg" : "text-fg-2"}`}>{n.title}</span>
        {n.body && <span className={`mt-0.5 block text-muted ${compact ? "line-clamp-2 text-[13.5px]" : "text-[14.5px]"}`}>{n.body}</span>}
        <span className="mt-1 block text-[12.5px] text-muted tnum">
          {timeAgo(n.created_at)}
          {unread && <span className="sr-only"> · okunmadı</span>}
        </span>
      </button>
      {onToggle && (
        <button
          type="button"
          onClick={() => onToggle(n)}
          className="self-start rounded-md px-2 py-1 text-[13px] text-muted opacity-100 hover:bg-bg-2 hover:text-fg sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        >
          {unread ? "Okundu say" : "Okunmadı yap"}
        </button>
      )}
    </div>
  );
}
