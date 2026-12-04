"use client";
// Başlıktaki hesap alanı. Sayfalar önbellekten (ISR) herkese aynı HTML olarak gelir; oturum, ad ve abonelik
// durumu tarayıcıda okunur. Son bilinen durum sessionStorage'da tutulur ki sayfa geçişlerinde "Abone ol" yanıp sönmesin.
// Erişim kararı burada VERİLMEZ (kilit sunucuda); bu yalnızca gösterim.
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { subscriptionGrants, type SubscriptionRow } from "@/lib/access-rules";
import { browserClient } from "@/lib/supabase/browser";

type Sub = { status: SubscriptionRow["status"]; plan: "monthly" | "yearly"; trial_end: string | null; current_period_end: string | null; cancel_at_period_end: boolean };
type Info = { id: string; name: string; email: string; role: string; sub: Sub | null };
type State = Info | "out" | undefined; // undefined = henüz bilinmiyor

/* ───────── Paylaşılan durum (tüm başlık örnekleri aynı veriyi görür) ───────── */
const KEY = "cc-account-v1";
let state: State;
let loaded = false;
const listeners = new Set<() => void>();
function read(): State {
  if (!loaded) {
    loaded = true;
    try {
      const raw = sessionStorage.getItem(KEY);
      state = raw ? (JSON.parse(raw) as State) : undefined;
    } catch {
      state = undefined;
    }
  }
  return state;
}
function write(v: State) {
  state = v;
  loaded = true;
  try {
    if (v === undefined) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* gizli pencere vb.: yalnız bellekte kalır */
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

let inflight: Promise<void> | null = null;
let lastAt = 0;
function refresh(force = false) {
  const sb = browserClient();
  if (!sb) return write("out");
  // Aynı sayfada birden çok bileşen (başlık, mobil menü) bağlanır; kısa sürede tekrar sorgulama.
  if (!force && Date.now() - lastAt < 30_000) return;
  lastAt = Date.now();
  inflight ??= (async () => {
    try {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      if (!u) return write("out");
      const prev = read();
      const meta = u.user_metadata ?? {};
      const base: Info = {
        id: u.id,
        email: u.email ?? "",
        name: String(meta.display_name ?? meta.full_name ?? "").trim() || (u.email ?? "").split("@")[0],
        role: String(u.app_metadata?.role ?? "subscriber"),
        sub: prev && prev !== "out" && prev.id === u.id ? prev.sub : null,
      };
      write(base);
      // getSession yalnız yerel jetonu okur; hesap silinmiş/engellenmişse getUser sunucuda reddeder.
      const [{ data: fresh, error: uErr }, { data: s }] = await Promise.all([
        sb.auth.getUser(),
        sb
          .from("subscriptions")
          .select("status,plan,trial_end,current_period_end,cancel_at_period_end")
          .eq("user_id", u.id)
          .neq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (uErr || !fresh.user) {
        await sb.auth.signOut({ scope: "local" });
        return write("out");
      }
      const fm = fresh.user.user_metadata ?? {};
      write({
        ...base,
        name: String(fm.display_name ?? fm.full_name ?? "").trim() || base.name,
        role: String(fresh.user.app_metadata?.role ?? "subscriber"),
        sub: (s as Sub | null) ?? null,
      });
    } finally {
      inflight = null;
    }
  })();
}

function useAccount() {
  const s = useSyncExternalStore(subscribe, read, () => undefined);
  useEffect(() => {
    refresh();
    const sb = browserClient();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((e) => {
      if (e === "SIGNED_OUT") write("out");
      else if (e === "SIGNED_IN" || e === "USER_UPDATED") refresh(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return s;
}

/* ───────── Gösterim yardımcıları ───────── */
const DAY = 86_400_000;
function initials(name: string, lang: Locale) {
  const parts = name.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  const s = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return s.toLocaleUpperCase(lang === "tr" ? "tr-TR" : lang);
}
function fmtDay(lang: Locale, iso: string) {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(iso));
}

type Tone = "ok" | "trial" | "warn" | "none" | "staff";
function status(info: Info, lang: Locale): { tone: Tone; label: string; detail?: string; subscribed: boolean } {
  const m = getDict(lang).menu;
  const staff = m.roles[info.role];
  const s = info.sub;
  const now = Date.now();
  const granted = subscriptionGrants(s);
  if (staff) return { tone: "staff", label: staff, subscribed: true };
  if (!s || !granted) return { tone: "none", label: m.notSubscribed, subscribed: false };
  const end = s.current_period_end ?? s.trial_end;
  if (s.status === "past_due") return { tone: "warn", label: m.pastDue, subscribed: true };
  if (s.status === "trialing") {
    const left = s.trial_end ? Math.max(0, Math.ceil((new Date(s.trial_end).getTime() - now) / DAY)) : null;
    return { tone: "trial", label: m.trial, detail: left !== null ? m.daysLeft(left) : undefined, subscribed: true };
  }
  if (s.status === "canceled" || s.cancel_at_period_end) return { tone: "warn", label: m.endsSoon, detail: end ? `${m.until}: ${fmtDay(lang, end)}` : undefined, subscribed: true };
  return { tone: "ok", label: m.subscriber, detail: s.plan === "yearly" ? m.yearly : m.monthly, subscribed: true };
}
const TONE: Record<Tone, string> = {
  ok: "bg-accent text-accent-fg",
  trial: "border border-accent text-accent",
  warn: "border border-line-2 text-fg",
  none: "border border-line-2 text-muted",
  staff: "bg-invert text-invert-fg",
};

/* ───────── İkonlar (lucide çizgisi, 1.5px) ───────── */
const I = {
  user: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  card: "M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20",
  search: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z",
  panel: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM9 3v18",
  out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  chev: "m6 9 6 6 6-6",
};
function Icon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Avatar({ info, lang, size = 28 }: { info: Info; lang: Locale; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      className="grid shrink-0 place-items-center rounded-full bg-accent font-ui font-semibold leading-none text-accent-fg"
    >
      {initials(info.name, lang)}
    </span>
  );
}

function useSignOut(lang: Locale) {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async () => {
    setBusy(true);
    await browserClient()?.auth.signOut();
    write("out");
    const onAccount = window.location.pathname.includes(href(lang, "account"));
    if (onAccount) window.location.assign(href(lang));
    else window.location.reload(); // kilitli içerik varsa kapansın
  }, [lang]);
  return { busy, run };
}

type Item = { key: string; label: string; to?: string; icon: string; onSelect?: () => void; danger?: boolean };
function items(info: Info, lang: Locale, signOut: () => void, subscribed: boolean): Item[] {
  const m = getDict(lang).menu;
  const out: Item[] = [
    { key: "account", label: m.account, to: href(lang, "account"), icon: I.user },
    { key: "sub", label: m.subscription, to: subscribed ? `${href(lang, "account")}#abonelik` : href(lang, "subscribe"), icon: I.card },
    { key: "archive", label: m.archive, to: href(lang, "archive"), icon: I.search },
  ];
  if (m.roles[info.role]) out.push({ key: "admin", label: m.admin, to: "/yonetim", icon: I.panel });
  out.push({ key: "logout", label: m.logout, icon: I.out, onSelect: signOut, danger: true });
  return out;
}

/* ───────── Başlık: oturum kapalı ───────── */
function SignedOut({ lang, foreign, hidden }: { lang: Locale; foreign: boolean; hidden: boolean }) {
  const d = getDict(lang);
  return (
    <div className={`hidden items-center gap-1 transition-opacity duration-150 sm:flex ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`} aria-hidden={hidden || undefined}>
      <a
        href={href(lang, "login")}
        tabIndex={hidden ? -1 : undefined}
        className={`px-2.5 py-1.5 ${foreign ? "font-ui text-[13px] text-white/75 hover:text-white" : "font-label text-[12px] font-semibold uppercase tracking-[0.1em] text-fg-2 hover:text-fg"} transition-colors duration-150`}
      >
        {d.menu.loginShort}
      </a>
      <a
        href={href(lang, "subscribe")}
        tabIndex={hidden ? -1 : undefined}
        className={
          foreign
            ? "bg-crimson px-3.5 py-2 font-ui text-[12.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#a81f26]"
            : "border border-line-2 px-3.5 py-1.5 font-label text-[12px] font-semibold uppercase tracking-[0.1em] transition-colors duration-150 hover:border-invert hover:bg-invert hover:text-invert-fg"
        }
      >
        {d.nav.subscribe}
      </a>
    </div>
  );
}

/* ───────── Başlık: açılır menü ───────── */
function Dropdown({ info, lang, foreign }: { info: Info; lang: Locale; foreign: boolean }) {
  const m = getDict(lang).menu;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const menuId = useId();
  const { busy, run } = useSignOut(lang);
  const st = status(info, lang);
  const list = items(info, lang, run, st.subscribed);
  const first = info.name.split(/\s+/)[0];

  const focusItem = (i: number) => {
    const els = listRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]");
    if (!els?.length) return;
    els[(i + els.length) % els.length].focus();
  };
  const focusFirst = useRef(false);
  useEffect(() => {
    if (open && focusFirst.current) {
      focusFirst.current = false;
      focusItem(0);
    }
  }, [open]);
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onMenuKey(e: React.KeyboardEvent) {
    const els = [...(listRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 };
    if (e.key in moves) {
      e.preventDefault();
      focusItem(moves[e.key]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") setOpen(false);
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${m.open}: ${info.name}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || ((e.key === "Enter" || e.key === " ") && !open)) {
            e.preventDefault();
            focusFirst.current = true;
            setOpen(true);
          } else if (e.key === "Escape" && open) close();
        }}
        className={`flex items-center gap-2 border py-1 ps-1 pe-2 transition-colors duration-150 ${
          foreign ? "border-white/25 text-white hover:border-white/60" : "border-line-2 text-fg hover:border-fg-3"
        } ${open ? (foreign ? "border-white/60" : "border-fg-3") : ""}`}
      >
        <Avatar info={info} lang={lang} size={26} />
        <span className={`hidden max-w-[11ch] truncate sm:block ${foreign ? "font-ui text-[13px] font-medium" : "font-label text-[12.5px] font-semibold uppercase tracking-[0.08em]"}`}>{first}</span>
        <Icon d={I.chev} className={`h-3.5 w-3.5 opacity-70 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>

      <div
        id={menuId}
        role="menu"
        aria-label={m.open}
        onKeyDown={onMenuKey}
        className={`${foreign ? "t-foreign" : ""} absolute end-0 top-[calc(100%+8px)] z-40 w-[300px] max-w-[calc(100vw-24px)] origin-top border border-line-2 bg-bg text-fg shadow-[0_12px_32px_rgba(0,0,0,0.28)] ${
          // Açılışta görünürlük anında değişir (odak hemen verilebilsin); kapanışta solma bitince gizlenir.
          open
            ? "visible translate-y-0 opacity-100 transition-[opacity,transform] duration-150 ease-out"
            : "invisible -translate-y-1 opacity-0 transition-[opacity,transform,visibility] duration-100 ease-in"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-line p-4">
          <Avatar info={info} lang={lang} size={40} />
          <div className="min-w-0">
            <p className="truncate font-ui text-[15px] font-semibold text-head">{info.name}</p>
            <p className="truncate font-ui text-[12.5px] text-muted" dir="ltr">{info.email}</p>
          </div>
        </div>
        <div className="border-b border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 font-ui text-[12.5px]">
            <span className={`px-2 py-0.5 font-semibold ${TONE[st.tone]}`}>{st.label}</span>
            {st.detail && <span className="text-fg-3">{st.detail}</span>}
          </div>
          {!st.subscribed && (
            <a
              href={href(lang, "subscribe")}
              role="menuitem"
              tabIndex={open ? 0 : -1}
              className="mt-3 block bg-accent px-3.5 py-2.5 text-accent-fg transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="block font-ui text-[14px] font-semibold">{m.trialCta}</span>
              <span className="block font-ui text-[12px] opacity-85">{m.trialCtaSub}</span>
            </a>
          )}
        </div>
        <ul ref={listRef} className="py-1.5 font-ui text-[14px]" role="none">
          {list.map((it, i) => {
            const cls = `flex w-full items-center gap-3 px-4 py-2.5 text-start outline-none transition-colors duration-100 hover:bg-bg-3 focus-visible:bg-bg-3 ${
              it.danger ? "text-fg-2" : "text-fg"
            }`;
            const sep = it.key === "logout" && i > 0;
            return (
              <li key={it.key} role="none" className={sep ? "mt-1.5 border-t border-line pt-1.5" : ""}>
                {it.to ? (
                  <a href={it.to} role="menuitem" tabIndex={open ? 0 : -1} className={cls} onClick={() => setOpen(false)}>
                    <Icon d={it.icon} className={`h-4 w-4 ${it.key === "logout" ? "rtl:-scale-x-100" : ""}`} />
                    {it.label}
                  </a>
                ) : (
                  <button type="button" role="menuitem" tabIndex={open ? 0 : -1} disabled={busy} onClick={it.onSelect} className={`${cls} disabled:opacity-60`}>
                    <Icon d={it.icon} className={`h-4 w-4 ${it.key === "logout" ? "rtl:-scale-x-100" : ""}`} />
                    {busy && it.key === "logout" ? m.signingOut : it.label}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Masaüstü/tablet başlığı için hesap alanı. */
export function AccountMenu({ lang, foreign = false }: { lang: Locale; foreign?: boolean }) {
  const s = useAccount();
  if (s && s !== "out") return <Dropdown info={s} lang={lang} foreign={foreign} />;
  return <SignedOut lang={lang} foreign={foreign} hidden={s === undefined} />;
}

/** Mobil menü içindeki hesap bölümü. */
export function AccountPanel({ lang }: { lang: Locale }) {
  const s = useAccount();
  const d = getDict(lang);
  const { busy, run } = useSignOut(lang);
  if (s === undefined) return <div className="h-[92px]" aria-hidden />;
  if (s === "out")
    return (
      <div className="grid grid-cols-2 gap-2 font-label text-[12.5px] font-semibold uppercase tracking-[0.1em]">
        <a href={href(lang, "login")} className="border border-line-2 px-3 py-2.5 text-center hover:border-fg">
          {d.auth.login}
        </a>
        <a href={href(lang, "subscribe")} className="bg-accent px-3 py-2.5 text-center text-accent-fg hover:opacity-90">
          {d.nav.subscribe}
        </a>
      </div>
    );
  const st = status(s, lang);
  const list = items(s, lang, run, st.subscribed).filter((i) => i.key !== "archive");
  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar info={s} lang={lang} size={36} />
        <div className="min-w-0 font-ui">
          <p className="truncate text-[14.5px] font-semibold">{s.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className={`px-1.5 py-px font-semibold ${TONE[st.tone]}`}>{st.label}</span>
            {st.detail && <span className="text-muted">{st.detail}</span>}
          </p>
        </div>
      </div>
      <ul className="mt-3 font-ui text-[14px]">
        {list.map((it) => (
          <li key={it.key}>
            {it.to ? (
              <a href={it.to} className="flex items-center gap-3 border-b border-line py-2.5">
                <Icon d={it.icon} className={`h-4 w-4 ${it.key === "logout" ? "rtl:-scale-x-100" : ""}`} />
                {it.label}
              </a>
            ) : (
              <button type="button" onClick={it.onSelect} disabled={busy} className="flex w-full items-center gap-3 py-2.5 text-start text-fg-2 disabled:opacity-60">
                <Icon d={it.icon} className={`h-4 w-4 ${it.key === "logout" ? "rtl:-scale-x-100" : ""}`} />
                {busy ? d.menu.signingOut : it.label}
              </button>
            )}
          </li>
        ))}
      </ul>
      {!st.subscribed && (
        <a href={href(lang, "subscribe")} className="mt-3 block bg-accent px-3.5 py-2.5 font-ui text-accent-fg">
          <span className="block text-[14px] font-semibold">{d.menu.trialCta}</span>
          <span className="block text-[12px] opacity-85">{d.menu.trialCtaSub}</span>
        </a>
      )}
    </div>
  );
}

/** Aboneye ve ekibe gösterilmeyen içerik (ör. menüdeki abonelik çağrısı). Durum bilinene kadar görünür. */
export function HideForSubscribers({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  const s = useAccount();
  if (s && s !== "out" && status(s, lang).subscribed) return null;
  return <>{children}</>;
}
