"use client";
// Bildirim deposu (tarayıcı). Sayfadaki tüm bileşenler (zil, menü rozeti, açılır liste, uyarılar, bildirim sayfası)
// aynı veriyi paylaşır; sunucu tek bir yoklamayla sorgulanır:
//  - sekme görünürken 30 sn'de bir, sekmeye dönülünce hemen,
//  - başka sekmede okundu işaretlenirse BroadcastChannel ile anında eşitlenir.
// Yeni gelen bildirimler "new" olayıyla duyurulur (uyarı kutusu + isteğe bağlı masaüstü bildirimi).
import { useEffect, useSyncExternalStore } from "react";
import type { NotificationDTO } from "@/lib/notify-kinds";

type State = { unread: number; items: NotificationDTO[]; more: boolean; loaded: boolean; setup: boolean; error: boolean };
const EMPTY: State = { unread: 0, items: [], more: false, loaded: false, setup: false, error: false };
let state: State = EMPTY;
const listeners = new Set<() => void>();
const newListeners = new Set<(n: NotificationDTO[]) => void>();
let seen = new Set<number>();
let first = true;
let users = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let chan: BroadcastChannel | null = null;
const POLL = 30_000;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  updateTitle();
}

let baseTitle: string | null = null;
function updateTitle() {
  if (typeof document === "undefined") return;
  const t = document.title.replace(/^\(\d+\+?\) /, "");
  baseTitle = t;
  document.title = state.unread ? `(${state.unread > 99 ? "99+" : state.unread}) ${baseTitle}` : baseTitle;
}

let inflight: Promise<void> | null = null;
export function refreshNotifications() {
  inflight ??= (async () => {
    try {
      const r = await fetch("/api/bildirimler?limit=20", { cache: "no-store", credentials: "same-origin" });
      if (r.status === 401) return set({ ...EMPTY, loaded: true });
      if (!r.ok) return set({ error: true, loaded: true });
      const d = (await r.json()) as { unread: number; items: NotificationDTO[]; more: boolean; setup?: boolean };
      const fresh = d.items.filter((n) => !seen.has(n.id) && !n.read_at);
      d.items.forEach((n) => seen.add(n.id));
      // İlk yüklemede eski okunmamışlar için uyarı çıkmaz; yalnız sayfa açıkken gelenler.
      if (!first && fresh.length) newListeners.forEach((l) => l(fresh));
      first = false;
      // Daha önce "daha fazla" ile yüklenmiş eski kayıtlar korunur.
      const ids = new Set(d.items.map((n) => n.id));
      const older = state.items.filter((n) => !ids.has(n.id) && n.id < (d.items.at(-1)?.id ?? 0));
      set({ unread: d.unread, items: [...d.items, ...older], more: older.length ? state.more : d.more, loaded: true, setup: !!d.setup, error: false });
    } catch {
      set({ error: true, loaded: true });
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export async function loadMoreNotifications() {
  const last = state.items.at(-1);
  if (!last) return;
  const r = await fetch(`/api/bildirimler?limit=20&before=${last.id}`, { cache: "no-store" });
  if (!r.ok) return;
  const d = (await r.json()) as { items: NotificationDTO[]; more: boolean };
  d.items.forEach((n) => seen.add(n.id));
  set({ items: [...state.items, ...d.items.filter((n) => !state.items.some((x) => x.id === n.id))], more: d.more });
}

async function post(body: object) {
  const r = await fetch("/api/bildirimler", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return null;
  return (await r.json()) as { unread?: number; off?: string[] };
}

/** Okundu (iyimser: arayüz hemen güncellenir, sunucu arkadan). */
export async function markRead(ids: number[], read = true) {
  const target = ids.filter((id) => state.items.find((n) => n.id === id && !!n.read_at !== read));
  if (!target.length) return;
  const at = read ? new Date().toISOString() : null;
  set({ items: state.items.map((n) => (target.includes(n.id) ? { ...n, read_at: at } : n)), unread: Math.max(0, state.unread + (read ? -target.length : target.length)) });
  const d = await post({ action: read ? "read" : "unread", ids: target });
  if (d?.unread !== undefined) set({ unread: d.unread });
  chan?.postMessage("sync");
}

export async function markAllRead() {
  const at = new Date().toISOString();
  set({ items: state.items.map((n) => (n.read_at ? n : { ...n, read_at: at })), unread: 0 });
  await post({ action: "read_all" });
  chan?.postMessage("sync");
}

/** Kendine deneme bildirimi gönderir ve listeyi tazeler (zil, kenar çubuğu sayacı, sağ alt uyarı). */
export async function sendTestNotification() {
  const d = await post({ action: "test" });
  if (!d) return false;
  await refreshNotifications();
  chan?.postMessage("sync");
  return true;
}

export async function savePrefs(off: string[]) {
  const d = await post({ action: "prefs", off });
  return d?.off ?? null;
}

export function onNewNotifications(cb: (n: NotificationDTO[]) => void) {
  newListeners.add(cb);
  return () => {
    newListeners.delete(cb);
  };
}

const onVisible = () => {
  if (document.visibilityState === "visible") refreshNotifications();
};

function start() {
  refreshNotifications();
  timer = setInterval(() => {
    if (document.visibilityState === "visible") refreshNotifications();
  }, POLL);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  try {
    chan = new BroadcastChannel("cc-notifications");
    chan.onmessage = () => refreshNotifications();
  } catch {}
}
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", onVisible);
  window.removeEventListener("focus", onVisible);
  chan?.close();
  chan = null;
  state = EMPTY;
  seen = new Set();
  first = true;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** enabled=false iken (ör. oturum yok) sunucuya hiç gidilmez. */
export function useNotifications(enabled = true) {
  const s = useSyncExternalStore(subscribe, () => state, () => EMPTY);
  useEffect(() => {
    if (!enabled) return;
    if (users++ === 0) start();
    return () => {
      if (--users === 0) stop();
    };
  }, [enabled]);
  return s;
}
