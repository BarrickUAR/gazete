"use client";
// Tam ekran menü. Başlıktan aşağı doğru perde gibi açılır (clip-path), içerik kademeli belirir; kapanırken yukarı toplanır.
// İçerik sunucuda hazırlanır (children) ama yalnız menü açıkken DOM'a girer: görseller her sayfa yüklemesinde indirilmez.
// Odak menü içinde tutulur, Esc kapatır, sayfa kaydırması kilitlenir. "Azaltılmış hareket" ayarında animasyonsuz açılır.
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const EASE_OUT = [0.22, 1, 0.36, 1] as const; // yumuşak açılış
const EASE_IN = [0.64, 0, 0.78, 0] as const; // hızlı toplanma
const noop = () => () => {};

export function MegaMenu({
  label,
  closeLabel,
  foreign = false,
  top,
  children,
}: {
  label: string;
  closeLabel: string;
  foreign?: boolean;
  top: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const client = useSyncExternalStore(noop, () => true, () => false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  // Kaydırma kilidi + açılışta kapat düğmesine odak
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    const gap = window.innerWidth - root.clientWidth; // kaydırma çubuğu kaybolunca sayfa kaymasın
    root.style.overflow = "hidden";
    if (gap) root.style.paddingInlineEnd = `${gap}px`;
    const t = window.setTimeout(() => closeBtn.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      root.style.overflow = prev;
      root.style.paddingInlineEnd = "";
    };
  }, [open]);

  // Esc + odak tuzağı
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const f = [
        ...panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])'),
      ].filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={label}
        aria-expanded={open}
        className={`group flex h-9 items-center gap-2.5 border px-2.5 transition-colors duration-150 ${
          foreign ? "border-white/25 text-white hover:border-white/60" : "border-line-2 text-fg hover:border-fg-3"
        }`}
      >
        {/* Üç çizgi: üzerine gelince alttaki kısa çizgi uzar */}
        <span aria-hidden className="relative block h-3 w-4">
          <span className="absolute start-0 top-0 h-[1.5px] w-4 bg-current" />
          <span className="absolute start-0 top-[5px] h-[1.5px] w-4 bg-current" />
          <span className="absolute start-0 top-[10px] h-[1.5px] w-2.5 bg-current transition-[width] duration-200 ease-out group-hover:w-4" />
        </span>
        <span className={`hidden sm:inline ${foreign ? "font-ui text-[13px] font-medium" : "font-label text-[12px] font-semibold uppercase tracking-[0.1em]"}`}>{label}</span>
      </button>

      {client &&
        createPortal(
          <MotionConfig reducedMotion="user">
            <AnimatePresence onExitComplete={() => trigger.current?.focus()}>
              {open && (
                <div key="mega" className={`fixed inset-0 z-[100] ${foreign ? "t-foreign" : "t-default"}`} role="presentation">
                  <motion.div
                    aria-hidden
                    onClick={close}
                    className="absolute inset-0 bg-black/55"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.3, ease: "easeOut" } }}
                    exit={{ opacity: 0, transition: { duration: 0.25, ease: "easeIn", delay: 0.1 } }}
                  />
                  <motion.div
                    ref={panel}
                    role="dialog"
                    aria-modal="true"
                    aria-label={label}
                    onClick={(e) => {
                      // Menüdeki bir bağlantıya tıklanınca kapan (aynı sayfaya giden çapa bağlantıları dahil)
                      if ((e.target as HTMLElement).closest("a[href]")) close();
                    }}
                    className="absolute inset-0 overflow-y-auto overscroll-contain bg-bg font-body text-fg sm:inset-x-3 sm:bottom-3 sm:top-0 sm:border sm:border-t-0 sm:border-line-2"
                    initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
                    animate={{ clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.55, ease: EASE_OUT } }}
                    exit={{ clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.4, ease: EASE_IN, delay: 0.05 } }}
                  >
                    <motion.div
                      className="sticky top-0 z-10 border-b border-line bg-bg"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE_OUT, delay: 0.12 } }}
                      exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    >
                      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-3 lg:px-8">
                        {top}
                        <button
                          ref={closeBtn}
                          type="button"
                          onClick={close}
                          aria-label={closeLabel}
                          className="group grid h-10 w-10 shrink-0 place-items-center border border-line-2 text-fg transition-colors duration-150 hover:border-fg"
                        >
                          <svg viewBox="0 0 20 20" className="h-4 w-4 transition-transform duration-300 ease-out group-hover:rotate-90" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                            <path d="M5 5l10 10M15 5 5 15" />
                          </svg>
                        </button>
                      </div>
                    </motion.div>
                    <motion.div
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT, delay: 0.2 } }}
                      exit={{ opacity: 0, y: -8, transition: { duration: 0.18, ease: "easeIn" } }}
                    >
                      {children}
                    </motion.div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </MotionConfig>,
          document.body,
        )}
    </>
  );
}
