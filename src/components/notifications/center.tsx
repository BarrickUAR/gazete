"use client";
// Bildirim merkezi (panel sayfası): güne göre gruplu liste + süzgeç + ayarlar (tür bazında aç/kapat, masaüstü bildirimi).
import { Bell, BellOff, CheckCheck, Monitor } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NOTIFY_KINDS, type NotificationDTO, type NotifyKind } from "@/lib/notify-kinds";
import { dayLabel, KindIcon, NotificationRow } from "./parts";
import { loadMoreNotifications, markAllRead, markRead, savePrefs, sendTestNotification, useNotifications } from "./store";
import { DESKTOP_KEY } from "./toaster";

const card = "rounded-xl border border-line bg-bg-2";

export function NotificationCenter({ kinds, initialOff }: { kinds: NotifyKind[]; initialOff: string[] }) {
  const { unread, items, more, loaded, setup } = useNotifications();
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [kind, setKind] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const router = useRouter();

  const shown = useMemo(() => items.filter((n) => (tab === "unread" ? !n.read_at : true) && (!kind || n.kind === kind)), [items, tab, kind]);
  const groups = useMemo(() => {
    const out: { day: string; list: NotificationDTO[] }[] = [];
    for (const n of shown) {
      const d = dayLabel(n.created_at);
      const g = out.at(-1);
      if (g && g.day === d) g.list.push(n);
      else out.push({ day: d, list: [n] });
    }
    return out;
  }, [shown]);

  const open = (n: NotificationDTO) => {
    markRead([n.id]);
    if (n.href) router.push(n.href);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Süzgeç" className="inline-flex rounded-lg border border-line-2 bg-bg-2 p-0.5">
              {(["all", "unread"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`inline-flex h-10 items-center rounded-md px-4 text-[15px] font-medium ${tab === t ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}
                >
                  {t === "all" ? "Tümü" : `Okunmamış${unread ? ` (${unread})` : ""}`}
                </button>
              ))}
            </div>
            <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tür" className="h-11 rounded-lg border border-line-2 bg-bg-2 px-3 text-[15px]">
              <option value="">Bütün türler</option>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {NOTIFY_KINDS[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={testing}
            onClick={async () => {
              setTesting(true);
              await sendTestNotification();
              setTesting(false);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-2 px-4 text-[15px] font-medium text-fg-2 hover:border-fg-3 disabled:opacity-40"
          >
            <Bell aria-hidden className="h-[18px] w-[18px]" />
            {testing ? "Gönderiliyor…" : "Deneme bildirimi"}
          </button>
          <button
            type="button"
            onClick={() => markAllRead()}
            disabled={!unread}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-2 px-4 text-[15px] font-medium text-fg-2 hover:border-fg-3 disabled:opacity-40"
          >
            <CheckCheck aria-hidden className="h-[18px] w-[18px]" />
            Tümünü okundu say
          </button>
          </div>
        </div>

        <div className={`${card} overflow-hidden`}>
          {!loaded && (
            <ul aria-hidden className="divide-y divide-line">
              {Array.from({ length: 5 }, (_, i) => (
                <li key={i} className="flex gap-3 px-5 py-4">
                  <span className="h-10 w-10 animate-pulse rounded-full bg-bg-3 motion-reduce:animate-none" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-4 w-2/3 animate-pulse rounded bg-bg-3 motion-reduce:animate-none" />
                    <span className="block h-3 w-1/3 animate-pulse rounded bg-bg-3 motion-reduce:animate-none" />
                  </span>
                </li>
              ))}
            </ul>
          )}
          {loaded && setup && (
            <p className="px-6 py-10 text-center text-[16px] text-fg-3">
              Bildirimler için veritabanının güncellenmesi gerekiyor: Supabase → SQL Editor’de <code>supabase/schema.sql</code> dosyasını yeniden çalıştırın.
            </p>
          )}
          {loaded && !setup && shown.length === 0 && (
            <div className="px-6 py-14 text-center">
              <Bell aria-hidden className="mx-auto h-10 w-10 text-line-2" />
              <p className="mt-3 text-[17px] font-semibold">{tab === "unread" || kind ? "Bu süzgeçte bildirim yok" : "Henüz bildirim yok"}</p>
              <p className="mx-auto mt-1 max-w-[46ch] text-[15px] text-muted">Yorum, beğeni, yeni üye, mesaj, abonelik ya da onay bekleyen yazı olunca burada, menüdeki sayaçta ve ekranın sağ altında görünür. Kendi yaptığınız işlemler size bildirilmez.</p>
            </div>
          )}
          {groups.map((g) => (
            <section key={g.day} aria-label={g.day}>
              <h2 className="border-y border-line bg-bg px-5 py-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted first:border-t-0">{g.day}</h2>
              <div className="divide-y divide-line">
                {g.list.map((n) => (
                  <NotificationRow key={n.id} n={n} onOpen={open} onToggle={(x) => markRead([x.id], !x.read_at)} />
                ))}
              </div>
            </section>
          ))}
        </div>
        {more && (
          <div className="mt-4 text-center">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await loadMoreNotifications();
                setBusy(false);
              }}
              className="inline-flex min-h-10 items-center rounded-lg border border-line-2 bg-bg-2 px-5 text-[15px] font-medium text-fg-2 hover:border-fg-3"
            >
              {busy ? "Yükleniyor…" : "Daha eski bildirimler"}
            </button>
          </div>
        )}
      </div>

      <aside id="ayarlar" className="scroll-mt-6 space-y-4">
        <Prefs kinds={kinds} initialOff={initialOff} />
        <DesktopToggle />
      </aside>
    </div>
  );
}

function Prefs({ kinds, initialOff }: { kinds: NotifyKind[]; initialOff: string[] }) {
  const [off, setOff] = useState(initialOff);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const toggle = async (k: NotifyKind) => {
    const next = off.includes(k) ? off.filter((x) => x !== k) : [...off, k];
    setOff(next);
    setState("saving");
    const r = await savePrefs(next);
    setState(r ? "saved" : "error");
    if (!r) setOff(off);
  };
  return (
    <div className={`${card} p-5`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[17px] font-semibold">Hangi bildirimleri alayım?</p>
        <span aria-live="polite" className="text-[13.5px] text-muted">
          {state === "saving" ? "Kaydediliyor…" : state === "saved" ? "Kaydedildi" : state === "error" ? "Kaydedilemedi" : ""}
        </span>
      </div>
      <p className="mt-1 text-[14.5px] text-muted">Yalnız görevinizle ilgili türler listelenir. Kapattığınız tür size hiç gönderilmez.</p>
      <ul className="mt-4 space-y-1">
        {kinds.map((k) => {
          const on = !off.includes(k);
          return (
            <li key={k}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-bg-3">
                <KindIcon kind={k} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{NOTIFY_KINDS[k].label}</span>
                  <span className="block text-[13.5px] leading-[1.4] text-muted">{NOTIFY_KINDS[k].help}</span>
                </span>
                <input type="checkbox" checked={on} onChange={() => toggle(k)} className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--accent)]" aria-label={`${NOTIFY_KINDS[k].label}: ${on ? "açık" : "kapalı"}`} />
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DesktopToggle() {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [on, setOn] = useState(false);
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- tarayıcı izni yalnız istemcide okunabilir */
    if (!("Notification" in window)) return setPerm("unsupported");
    setPerm(Notification.permission);
    setOn(localStorage.getItem(DESKTOP_KEY) === "1" && Notification.permission === "granted");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  const enable = async () => {
    const p = perm === "granted" ? "granted" : await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") {
      localStorage.setItem(DESKTOP_KEY, "1");
      setOn(true);
      new Notification("Masaüstü bildirimleri açık", { body: "Panel başka bir sekmedeyken yeni bildirimler burada da görünecek.", icon: "/icon.svg" });
    }
  };
  const disable = () => {
    localStorage.removeItem(DESKTOP_KEY);
    setOn(false);
  };
  return (
    <div className={`${card} p-5`}>
      <p className="flex items-center gap-2 text-[17px] font-semibold">
        <Monitor aria-hidden className="h-[18px] w-[18px] text-fg-3" />
        Masaüstü bildirimi
      </p>
      <p className="mt-1 text-[14.5px] text-muted">Panel açıkken başka bir sekmede ya da programdaysanız, bilgisayarınızın köşesinde de bildirim çıkar. Bu bilgisayar için geçerlidir.</p>
      <div className="mt-4">
        {perm === "unsupported" ? (
          <p className="text-[14.5px] text-fg-3">Bu tarayıcı masaüstü bildirimlerini desteklemiyor.</p>
        ) : perm === "denied" ? (
          <p className="flex items-start gap-2 text-[14.5px] text-[#a42828]">
            <BellOff aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            Tarayıcıda engellenmiş. Adres çubuğundaki kilit simgesinden “Bildirimler”e izin verin.
          </p>
        ) : on ? (
          <button type="button" onClick={disable} className="inline-flex min-h-10 items-center rounded-lg border border-line-2 px-4 text-[15px] font-medium text-fg-2 hover:border-fg-3">
            Açık · kapat
          </button>
        ) : (
          <button type="button" onClick={enable} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-4 text-[15px] font-semibold text-white hover:opacity-90">
            <Bell aria-hidden className="h-[18px] w-[18px]" />
            Masaüstü bildirimlerini aç
          </button>
        )}
      </div>
    </div>
  );
}
