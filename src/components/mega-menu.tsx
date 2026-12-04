"use client";
// Tam ekran menü kabuğu. İçerik sunucuda hazırlanır (children) ama yalnız menü açılınca DOM'a girer:
// böylece görseller her sayfa yüklemesinde indirilmez. Odak menü içinde tutulur, Esc kapatır, sayfa kaydırması kilitlenir.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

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
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const open = () => setMounted(true);
  const close = useCallback(() => {
    setShown(false);
    window.setTimeout(() => {
      setMounted(false);
      trigger.current?.focus();
    }, 160);
  }, []);

  // Açılış: önce DOM'a gir, sonra bir sonraki karede görünür ol (geçiş için).
  useEffect(() => {
    if (!mounted) return;
    const t = window.setTimeout(() => setShown(true), 16);
    closeBtn.current?.focus();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      window.clearTimeout(t);
      root.style.overflow = prev;
    };
  }, [mounted]);

  // Esc + odak tuzağı
  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const f = [
        ...panel.current.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])',
        ),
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
  }, [mounted, close]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-expanded={mounted}
        className={`flex h-9 items-center gap-2.5 border px-2.5 transition-colors duration-150 ${
          foreign
            ? "border-white/25 text-white hover:border-white/60"
            : "border-line-2 text-fg hover:border-fg-3"
        }`}
      >
        <svg
          viewBox="0 0 20 20"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden
        >
          <path d="M3 6h14M3 10h14M3 14h9" />
        </svg>
        <span
          className={`hidden sm:inline ${foreign ? "font-ui text-[13px] font-medium" : "font-label text-[12px] font-semibold uppercase tracking-[0.1em]"}`}
        >
          {label}
        </span>
      </button>

      {mounted &&
        createPortal(
          <div
            className={`fixed inset-0 z-[100] ${foreign ? "t-foreign" : "t-default"}`}
            role="presentation"
          >
            <div
              aria-hidden
              onClick={close}
              className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ease-out ${shown ? "opacity-100" : "opacity-0"}`}
            />
            <div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-label={label}
              onClick={(e) => {
                // Menüdeki bir bağlantıya tıklanınca kapan (aynı sayfaya giden çapa bağlantıları dahil)
                if ((e.target as HTMLElement).closest("a[href]")) close();
              }}
              className={`absolute inset-0 overflow-y-auto overscroll-contain bg-bg font-body text-fg transition-[opacity,transform] duration-200 ease-out sm:inset-3 sm:border sm:border-line-2 ${
                shown ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
              }`}
            >
              <div className="sticky top-0 z-10 border-b border-line bg-bg">
                <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-3 lg:px-8">
                  {top}
                  <button
                    ref={closeBtn}
                    type="button"
                    onClick={close}
                    aria-label={closeLabel}
                    className="grid h-10 w-10 shrink-0 place-items-center border border-line-2 text-fg transition-colors duration-150 hover:border-fg"
                  >
                    <svg
                      viewBox="0 0 20 20"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      aria-hidden
                    >
                      <path d="M5 5l10 10M15 5 5 15" />
                    </svg>
                  </button>
                </div>
              </div>
              {children}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
