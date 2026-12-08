"use client";
// Açık/koyu tema düğmesi. Seçim localStorage'da ("cc-theme") tutulur; hiç seçilmemişse cihaz ayarı izlenir.
// İlk boyamadan önce temayı <head> içindeki THEME_SCRIPT uygular (ISR sayfalarında yanıp sönme olmasın).
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { THEME_KEY } from "@/lib/theme";


type Theme = "light" | "dark";
const noop = () => () => {};
const read = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

const L: Record<Locale, { light: string; dark: string }> = {
  tr: { light: "Açık temaya geç", dark: "Koyu temaya geç" },
  en: { light: "Switch to light theme", dark: "Switch to dark theme" },
  ar: { light: "التبديل إلى الوضع الفاتح", dark: "التبديل إلى الوضع الداكن" },
};

type DocVT = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };

/**
 * Temayı uygular. Düğmeyle değişince View Transitions ile geçer: tarayıcı eski/yeni görünümün
 * anlık görüntüsünü alır, yeni tema düğmeden yayılan bir daireyle açılır (GPU'da; öğe öğe renk
 * geçişi yok → kasma yok). Destek yoksa ya da hareket azaltılmışsa anında değişir.
 */
function apply(t: Theme, persist: boolean, from?: HTMLElement) {
  const root = document.documentElement;
  const doc = document as DocVT;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!from || still || !doc.startViewTransition) {
    root.dataset.theme = t;
  } else {
    const r = from.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    // Ad yalnız tıklanan düğmeye ve yalnız geçiş süresince verilir (sayfada iki tema düğmesi olabilir; ad benzersiz olmalı).
    from.style.setProperty("view-transition-name", "theme-toggle");
    const vt = doc.startViewTransition(() => {
      root.dataset.theme = t;
    });
    vt.finished.finally(() => from.style.removeProperty("view-transition-name")).catch(() => {});
    vt.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {});
  }
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* gizli pencere */
    }
  }
}

/** Simge katmanı: görünürken düz, gizliyken çeyrek tur dönmüş + küçülmüş + saydam. Tek, yumuşak ease-out eğrisi. */
function Glyph({ show, anim, children }: { show: boolean; anim: boolean; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`absolute h-[17px] w-[17px] ${anim ? "transition-[opacity,rotate,scale] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" : ""} ${
        show ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"
      }`}
    >
      {children}
    </svg>
  );
}

export function ThemeToggle({ lang, foreign = false }: { lang: Locale; foreign?: boolean }) {
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  const ready = useSyncExternalStore(noop, () => true, () => false);

  // Kullanıcı seçim yapmadıysa cihazın tema değişikliğini izle.
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: light)");
    const on = () => {
      try {
        if (localStorage.getItem(THEME_KEY)) return;
      } catch {}
      apply(mq.matches ? "light" : "dark", false);
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const [anim, setAnim] = useState(false);
  const isLight = ready && theme === "light";
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={(e) => {
        setAnim(true);
        apply(next, true, e.currentTarget);
      }}
      aria-label={L[lang][next]}
      title={L[lang][next]}
      className={`relative grid h-9 w-9 place-items-center overflow-hidden border transition-colors duration-150 ${
        foreign ? "border-white/25 text-white hover:border-white/60" : "border-line-2 text-fg hover:border-fg-3"
      }`}
    >
      {/* İki simge üst üste durur; yalnız görünürlük/dönüş değişir (DOM'dan çıkıp girmez → sıçrama yok).
          Geçiş yalnız tıklamadan sonra açılır: sayfa ilk açılırken simge kendiliğinden dönmez. */}
      <Glyph show={!isLight} anim={anim}>
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </Glyph>
      <Glyph show={isLight} anim={anim}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </Glyph>
    </button>
  );
}
