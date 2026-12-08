"use client";
// Sitede (okur) bildirim zili: oturum açıkken hesap menüsünün yanında. Yorumuna yanıt, abonelik durumu vb.
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { href } from "@/i18n/routes";
import { Icon, itemV, Popover, triggerClass } from "../header/popover";
import { KindIcon, timeAgo } from "./parts";
import { markAllRead, markRead, useNotifications } from "./store";

export const SITE_T = {
  tr: { title: "Bildirimler", empty: "Henüz bildiriminiz yok.", emptySub: "Yorumunuza yanıt gelince ya da aboneliğinizle ilgili bir gelişme olunca burada görürsünüz.", all: "Tümünü okundu say", see: "Tüm bildirimler", unread: "okunmamış" },
  en: { title: "Notifications", empty: "No notifications yet.", emptySub: "Replies to your comments and subscription updates will appear here.", all: "Mark all as read", see: "All notifications", unread: "unread" },
  ar: { title: "الإشعارات", empty: "لا توجد إشعارات بعد.", emptySub: "ستظهر هنا الردود على تعليقاتك وتحديثات اشتراكك.", all: "تحديد الكل كمقروء", see: "كل الإشعارات", unread: "غير مقروء" },
} as const;

const BELL = "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0";

export function SiteBell({ lang, foreign = false }: { lang: Locale; foreign?: boolean }) {
  const t = SITE_T[lang];
  const { unread, items, loaded } = useNotifications();
  const router = useRouter();
  const list = items.slice(0, 8);
  return (
    <Popover
      label={t.title}
      buttonLabel={unread ? `${t.title}: ${unread} ${t.unread}` : t.title}
      buttonClass={(open) => `${triggerClass(foreign, open)} relative px-2`}
      button={() => (
        <>
          <Icon d={BELL} className="h-[18px] w-[18px]" />
          {unread > 0 && (
            <span className="absolute -end-0.5 -top-0.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 font-ui text-[10.5px] font-semibold leading-none text-accent-fg tnum">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </>
      )}
      panelClass={`w-[360px] whitespace-normal ${foreign ? "t-foreign" : ""}`}
    >
      {(close) => (
        <>
          <motion.div variants={itemV} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="font-ui text-[15px] font-semibold text-head">{t.title}</p>
            {unread > 0 && (
              <button type="button" role="menuitem" onClick={() => markAllRead()} className="font-ui text-[12.5px] text-muted underline-offset-4 hover:text-fg hover:underline">
                {t.all}
              </button>
            )}
          </motion.div>
          <div className="max-h-[60vh] overflow-y-auto overflow-x-hidden">
            {loaded && list.length === 0 && (
              <div className="px-5 py-8 text-center font-ui">
                <p className="text-[14.5px] font-semibold text-fg">{t.empty}</p>
                <p className="mt-1 text-[13px] text-muted">{t.emptySub}</p>
              </div>
            )}
            <ul className="divide-y divide-line" role="none">
              {list.map((n) => (
                <motion.li key={n.id} variants={itemV} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      markRead([n.id]);
                      close();
                      if (n.href) router.push(n.href);
                    }}
                    className={`relative flex w-full gap-3 px-4 py-3 text-start font-ui outline-none transition-colors duration-100 hover:bg-bg-3 focus-visible:bg-bg-3 ${n.read_at ? "" : "bg-accent/[0.05]"}`}
                  >
                    {!n.read_at && <span aria-hidden className="absolute inset-y-0 start-0 w-[3px] bg-accent" />}
                    <KindIcon kind={n.kind} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[14px] leading-[1.35] ${n.read_at ? "text-fg-2" : "font-semibold text-fg"}`}>{n.title}</span>
                      {n.body && <span className="mt-0.5 line-clamp-2 block text-[12.5px] text-muted">{n.body}</span>}
                      <span className="mt-1 block text-[11.5px] text-muted tnum">{timeAgo(n.created_at)}</span>
                    </span>
                  </button>
                </motion.li>
              ))}
            </ul>
          </div>
          <motion.div variants={itemV} className="border-t border-line">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                router.push(`${href(lang, "account")}#bildirimler`);
              }}
              className="block w-full px-4 py-2.5 text-center font-ui text-[13.5px] font-semibold text-accent hover:bg-bg-3"
            >
              {t.see}
            </button>
          </motion.div>
        </>
      )}
    </Popover>
  );
}
