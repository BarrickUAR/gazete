"use client";
// Başlıktaki açılır menülerin ortak kabuğu (dil, hesap): dışarı tıklayınca/Esc ile kapanır, ok tuşlarıyla gezilir,
// Motion ile yumuşak açılır (180ms ease-out giriş, 120ms ease-in çıkış; "azaltılmış hareket" ayarında anlık).
import { AnimatePresence, motion, type Variants } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

const panelV: Variants = {
  hidden: { opacity: 0, y: -6, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1], staggerChildren: 0.025, delayChildren: 0.04 } },
  exit: { opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.12, ease: "easeIn" } },
};
export const itemV: Variants = {
  hidden: { opacity: 0, y: -3 },
  show: { opacity: 1, y: 0, transition: { duration: 0.16, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.08 } },
};

/**
 * Açılır menü: düğme + animasyonlu panel. Dışarı tıklayınca/Esc ile kapanır, ok tuşlarıyla gezilir.
 * children kapatma işlevini alır (bağlantıya tıklayınca menüyü kapatmak için).
 */
export function Popover({
  label,
  buttonLabel,
  buttonClass,
  button,
  panelClass = "",
  children,
}: {
  label: string;
  buttonLabel: string;
  buttonClass: (open: boolean) => string;
  button: (open: boolean) => ReactNode;
  panelClass?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const focusFirst = useRef(false);

  const focusAt = useCallback((i: number) => {
    const els = [...(panel.current?.querySelectorAll<HTMLElement>("[role=menuitem],[role=menuitemradio]") ?? [])];
    if (els.length) els[(i + els.length) % els.length].focus();
  }, []);
  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) btn.current?.focus();
  }, []);

  const dismiss = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    if (focusFirst.current) {
      focusFirst.current = false;
      requestAnimationFrame(() => focusAt(0));
    }
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, focusAt]);

  function onPanelKey(e: React.KeyboardEvent) {
    const els = [...(panel.current?.querySelectorAll<HTMLElement>("[role=menuitem],[role=menuitemradio]") ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 };
    if (e.key in moves) {
      e.preventDefault();
      focusAt(moves[e.key]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") setOpen(false);
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={btn}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={buttonLabel}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || ((e.key === "Enter" || e.key === " ") && !open)) {
            e.preventDefault();
            focusFirst.current = true;
            setOpen(true);
          } else if (e.key === "Escape" && open) close();
        }}
        className={buttonClass(open)}
      >
        {button(open)}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            id={id}
            role="menu"
            aria-label={label}
            onKeyDown={onPanelKey}
            variants={panelV}
            initial="hidden"
            animate="show"
            exit="exit"
            className={`absolute end-0 top-[calc(100%+10px)] z-40 max-w-[calc(100vw-24px)] origin-top-right border border-line-2 bg-bg text-fg shadow-[0_18px_40px_-12px_rgba(0,0,0,0.35)] rtl:origin-top-left ${panelClass}`}
          >
            {children(dismiss)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* lucide çizgisinde (1.5px) küçük ikonlar */
export const Ico = {
  user: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  card: "M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20",
  search: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z",
  panel: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM9 3v18",
  out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  chev: "m6 9 6 6 6-6",
  globe: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z",
  check: "M20 6 9 17l-5-5",
  arrow: "M5 12h14M13 6l6 6-6 6",
};
export function Icon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Başlık düğmelerinin ortak görünümü (T2: ince çerçeve, büyük harf etiket · T8: lacivert üstünde beyaz). */
export function triggerClass(foreign: boolean, open: boolean) {
  return `flex h-9 items-center gap-2 border px-2.5 transition-colors duration-150 ${
    foreign
      ? `text-white ${open ? "border-white/70 bg-white/10" : "border-white/25 hover:border-white/60"}`
      : `text-fg ${open ? "border-fg-3 bg-bg-3" : "border-line-2 hover:border-fg-3"}`
  }`;
}
export const labelClass = (foreign: boolean) =>
  foreign ? "font-ui text-[13px] font-medium" : "font-label text-[12px] font-semibold uppercase tracking-[0.1em]";
