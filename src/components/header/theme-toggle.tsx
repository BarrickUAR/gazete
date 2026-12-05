"use client";
// Açık/koyu tema düğmesi. Seçim localStorage'da ("cc-theme") tutulur; hiç seçilmemişse cihaz ayarı izlenir.
// İlk boyamadan önce temayı <head> içindeki THEME_SCRIPT uygular (ISR sayfalarında yanıp sönme olmasın).
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useSyncExternalStore } from "react";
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

function apply(t: Theme, persist: boolean) {
  const root = document.documentElement;
  // Renk geçişi yalnız düğmeyle değiştirince ve kısa süre: sayfa yüklenirken animasyon olmaz.
  root.classList.add("theme-anim");
  root.dataset.theme = t;
  window.setTimeout(() => root.classList.remove("theme-anim"), 260);
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* gizli pencere */
    }
  }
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

  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => apply(next, true)}
      aria-label={L[lang][next]}
      title={L[lang][next]}
      className={`relative grid h-9 w-9 place-items-center overflow-hidden border transition-colors duration-150 ${
        foreign ? "border-white/25 text-white hover:border-white/60" : "border-line-2 text-fg hover:border-fg-3"
      }`}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.svg
          key={ready ? theme : "ssr"}
          viewBox="0 0 24 24"
          className="h-[17px] w-[17px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          initial={{ y: 14, rotate: -40, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          exit={{ y: -14, rotate: 40, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {theme === "dark" || !ready ? (
            // ay (koyu temadayken)
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          ) : (
            // güneş (açık temadayken)
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </>
          )}
        </motion.svg>
      </AnimatePresence>
    </button>
  );
}
