"use client";
// Hesabım → Bildirimler: okurun bildirim listesi ve hangi bildirimleri almak istediği.
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { NOTIFY_KINDS, type NotifyKind } from "@/lib/notify-kinds";
import { KindIcon, timeAgo } from "./parts";
import { SITE_T } from "./site-bell";
import { loadMoreNotifications, markAllRead, markRead, savePrefs, useNotifications } from "./store";

const KINDS: NotifyKind[] = ["comment.reply", "sub.status"];
const T = {
  tr: { prefs: "Bildirim tercihleri", more: "Daha eski", saved: "Kaydedildi", labels: { "comment.reply": "Yorumuma yanıt gelince", "sub.status": "Aboneliğimle ilgili gelişmeler" } },
  en: { prefs: "Notification preferences", more: "Older", saved: "Saved", labels: { "comment.reply": "When someone replies to my comment", "sub.status": "Subscription updates" } },
  ar: { prefs: "تفضيلات الإشعارات", more: "الأقدم", saved: "تم الحفظ", labels: { "comment.reply": "عند الرد على تعليقي", "sub.status": "تحديثات الاشتراك" } },
} as const;

export function ReaderNotifications({ lang, initialOff }: { lang: Locale; initialOff: string[] }) {
  const t = { ...SITE_T[lang], ...T[lang] };
  const { unread, items, more, loaded } = useNotifications();
  const router = useRouter();
  const [off, setOff] = useState(initialOff);
  const [saved, setSaved] = useState(false);
  const toggle = async (k: NotifyKind) => {
    const next = off.includes(k) ? off.filter((x) => x !== k) : [...off, k];
    setOff(next);
    setSaved(false);
    if (await savePrefs(next)) setSaved(true);
    else setOff(off);
  };
  return (
    <section id="bildirimler" className="mt-14 grid scroll-mt-24 gap-10 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <div className="flex items-end justify-between gap-4 border-b-2 border-fg pb-3">
          <p className="font-label text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">
            {t.title}
            {unread > 0 && <span className="ms-2 text-muted">· {unread} {t.unread}</span>}
          </p>
          {unread > 0 && (
            <button type="button" onClick={() => markAllRead()} className="font-ui text-[13.5px] text-fg-3 underline-offset-4 hover:text-fg hover:underline">
              {t.all}
            </button>
          )}
        </div>
        {loaded && items.length === 0 && (
          <div className="border-b border-line py-8">
            <p className="text-[16px] text-fg">{t.empty}</p>
            <p className="mt-1 font-ui text-[14px] text-muted">{t.emptySub}</p>
          </div>
        )}
        <ul className="divide-y divide-line border-b border-line">
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  markRead([n.id]);
                  if (n.href) router.push(n.href);
                }}
                className={`relative flex w-full gap-4 py-4 ps-4 pe-2 text-start font-ui transition-colors duration-100 hover:bg-bg-3 ${n.read_at ? "" : "bg-accent/[0.05]"}`}
              >
                {!n.read_at && <span aria-hidden className="absolute inset-y-0 start-0 w-[3px] bg-accent" />}
                <KindIcon kind={n.kind} size={38} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15.5px] leading-[1.35] ${n.read_at ? "text-fg-2" : "font-semibold text-fg"}`}>{n.title}</span>
                  {n.body && <span className="mt-0.5 block text-[14px] text-muted">{n.body}</span>}
                  <span className="mt-1 block text-[12.5px] text-muted tnum">{timeAgo(n.created_at)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {more && (
          <button type="button" onClick={() => loadMoreNotifications()} className="mt-4 border border-line-2 px-4 py-2 font-label text-[12px] font-semibold uppercase tracking-[0.1em] hover:border-fg">
            {t.more}
          </button>
        )}
      </div>
      <aside className="lg:col-span-4 lg:col-start-9">
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <p className="font-label text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t.prefs}</p>
          <span aria-live="polite" className="font-ui text-[12.5px] text-muted">{saved ? t.saved : ""}</span>
        </div>
        <ul className="mt-2">
          {KINDS.map((k) => (
            <li key={k} className="border-b border-line">
              <label className="flex cursor-pointer items-start gap-3 py-3.5 font-ui">
                <input type="checkbox" checked={!off.includes(k)} onChange={() => toggle(k)} className="mt-1 h-[18px] w-[18px] shrink-0 accent-[var(--accent)]" />
                <span>
                  <span className="block text-[15px] text-fg">{t.labels[k as keyof typeof t.labels]}</span>
                  {lang === "tr" && <span className="mt-0.5 block text-[13px] text-muted">{NOTIFY_KINDS[k].help}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </aside>
    </section>
  );
}
