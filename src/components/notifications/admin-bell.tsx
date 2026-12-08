"use client";
// Panel zili: kenar çubuğunun üstünde, okunmamış sayısıyla. Tıklayınca son bildirimler açılır.
import { Bell, CheckCheck, Settings } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NotificationDTO } from "@/lib/notify-kinds";
import { NotificationRow } from "./parts";
import { markAllRead, markRead, useNotifications } from "./store";

export function CountBadge({ n, className = "" }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={`inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-accent px-1.5 text-[12px] font-semibold leading-none text-white tnum ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function AdminBell() {
  const { unread, items, loaded, setup } = useNotifications();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", click);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const openItem = (n: NotificationDTO) => {
    markRead([n.id]);
    setOpen(false);
    if (n.href) router.push(n.href);
  };
  const shown = (tab === "unread" ? items.filter((n) => !n.read_at) : items).slice(0, 12);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Bildirimler, ${unread} okunmamış` : "Bildirimler"}
        className={`relative inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors duration-150 ${open ? "border-fg-3 bg-bg-3 text-fg" : "border-line-2 text-fg-2 hover:border-fg-3 hover:text-fg"}`}
      >
        <Bell aria-hidden className="h-[19px] w-[19px]" strokeWidth={1.9} />
        <CountBadge n={unread} className="absolute -end-2 -top-2 ring-2 ring-bg-2" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Bildirimler"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: "easeOut" } }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12, ease: "easeIn" } }}
            className="absolute end-0 top-[calc(100%+10px)] z-50 w-[420px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-line bg-bg-2 shadow-[0_12px_32px_rgba(15,23,42,0.14)] lg:end-auto lg:start-0"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p className="text-[16px] font-semibold">Bildirimler</p>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => markAllRead()} disabled={!unread} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13.5px] text-fg-3 hover:bg-bg-3 hover:text-fg disabled:opacity-40">
                  <CheckCheck aria-hidden className="h-4 w-4" />
                  Tümünü okundu say
                </button>
                <Link href="/yonetim/bildirimler#ayarlar" onClick={() => setOpen(false)} aria-label="Bildirim ayarları" className="rounded-md p-1.5 text-fg-3 hover:bg-bg-3 hover:text-fg">
                  <Settings aria-hidden className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div role="tablist" aria-label="Süzgeç" className="flex gap-1 border-b border-line px-3 py-2">
              {(["all", "unread"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1.5 text-[14px] font-medium ${tab === t ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}
                >
                  {t === "all" ? "Tümü" : `Okunmamış${unread ? ` (${unread})` : ""}`}
                </button>
              ))}
            </div>
            <div className="max-h-[62vh] divide-y divide-line overflow-y-auto">
              {!loaded && <p className="px-4 py-8 text-center text-[14.5px] text-muted">Yükleniyor…</p>}
              {loaded && setup && <p className="px-4 py-8 text-center text-[14.5px] text-muted">Bildirimler için veritabanı güncellemesi gerekiyor (schema.sql).</p>}
              {loaded && !setup && shown.length === 0 && (
                <div className="px-6 py-10 text-center">
                  <Bell aria-hidden className="mx-auto h-8 w-8 text-line-2" />
                  <p className="mt-3 text-[15px] font-medium">{tab === "unread" ? "Okunmamış bildirim yok" : "Henüz bildirim yok"}</p>
                  <p className="mt-1 text-[14px] text-muted">Onay bekleyen yazı, yeni yorum ya da mesaj gelince burada görünür.</p>
                </div>
              )}
              {shown.map((n) => (
                <NotificationRow key={n.id} n={n} compact onOpen={openItem} />
              ))}
            </div>
            <Link href="/yonetim/bildirimler" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-[14.5px] font-medium text-accent hover:bg-bg-3">
              Tüm bildirimleri gör
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
