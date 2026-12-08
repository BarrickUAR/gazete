"use client";
// Yeni bildirim uyarısı: sayfa açıkken bildirim gelirse sağ altta kısa bir kutu (7 sn, üzerine gelince durur).
// Kullanıcı izin verdiyse ve sekme arka plandaysa işletim sistemi (masaüstü) bildirimi de gösterilir.
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NotificationDTO } from "@/lib/notify-kinds";
import { KindIcon } from "./parts";
import { markRead, onNewNotifications } from "./store";

export const DESKTOP_KEY = "cc-notif-desktop";

export function NotificationToaster() {
  const [list, setList] = useState<NotificationDTO[]>([]);
  const router = useRouter();
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const drop = (id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setList((l) => l.filter((x) => x.id !== id));
  };
  const arm = (id: number) => timers.current.set(id, setTimeout(() => drop(id), 7000));

  useEffect(
    () =>
      onNewNotifications((fresh) => {
        const top = fresh.slice(0, 3);
        setList((l) => [...top, ...l].slice(0, 3));
        top.forEach((n) => arm(n.id));
        // Masaüstü bildirimi (yalnız sekme arka plandayken; aksi hâlde sayfadaki kutu yeter)
        try {
          if (document.visibilityState === "hidden" && localStorage.getItem(DESKTOP_KEY) === "1" && "Notification" in window && Notification.permission === "granted") {
            for (const n of top) {
              const d = new Notification(n.title, { body: n.body ?? undefined, tag: `cc-${n.id}`, icon: "/icon.svg" });
              d.onclick = () => {
                window.focus();
                markRead([n.id]);
                if (n.href) router.push(n.href);
                d.close();
              };
            }
          }
        } catch {}
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- abonelik bir kez kurulur
    [],
  );

  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-5 end-5 z-[60] flex w-[380px] max-w-[calc(100vw-40px)] flex-col gap-2">
      <AnimatePresence initial={false}>
        {list.map((n) => (
          <motion.div
            key={n.id}
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: "easeOut" } }}
            exit={{ opacity: 0, x: 24, transition: { duration: 0.15, ease: "easeIn" } }}
            onMouseEnter={() => clearTimeout(timers.current.get(n.id))}
            onMouseLeave={() => arm(n.id)}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-bg-2 p-3.5 shadow-[0_10px_28px_rgba(15,23,42,0.16)]"
          >
            <KindIcon kind={n.kind} size={36} />
            <button
              type="button"
              className="min-w-0 flex-1 text-start"
              onClick={() => {
                markRead([n.id]);
                drop(n.id);
                if (n.href) router.push(n.href);
              }}
            >
              <span className="block text-[12.5px] font-semibold uppercase tracking-[0.06em] text-accent">Yeni bildirim</span>
              <span className="mt-0.5 block text-[15px] font-semibold leading-[1.35] text-fg">{n.title}</span>
              {n.body && <span className="mt-0.5 line-clamp-2 block text-[13.5px] text-muted">{n.body}</span>}
            </button>
            <button type="button" onClick={() => drop(n.id)} aria-label="Kapat" className="rounded-md p-1 text-muted hover:bg-bg-3 hover:text-fg">
              <X aria-hidden className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
