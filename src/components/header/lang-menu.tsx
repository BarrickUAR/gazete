"use client";
// Dil seçici: küre ikonu + kısa kod; açılınca her dil kendi adıyla (Türkçe / English / العربية) listelenir.
// Sayfanın o dilde karşılığı yoksa bağlantı o dilin anasayfasına gider ve bu altta belirtilir.
import { motion } from "motion/react";
import { localeMeta, locales, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import type { Alternates } from "@/lib/site";
import { Icon, Ico, itemV, labelClass, Popover, triggerClass } from "./popover";

export function LangMenu({ lang, alternates, foreign = false }: { lang: Locale; alternates: Alternates; foreign?: boolean }) {
  const d = getDict(lang);
  return (
    <Popover
      label={d.common.language}
      buttonLabel={`${d.common.language}: ${localeMeta[lang].label}`}
      buttonClass={(open) => triggerClass(foreign, open)}
      button={(open) => (
        <>
          <Icon d={Ico.globe} className="h-4 w-4 opacity-80" />
          <span className={`hidden sm:inline ${labelClass(foreign)}`}>{localeMeta[lang].short}</span>
          <Icon d={Ico.chev} className={`hidden h-3.5 w-3.5 opacity-60 transition-transform duration-150 sm:block ${open ? "rotate-180" : ""}`} />
        </>
      )}
      panelClass={`w-[232px] ${foreign ? "t-foreign" : ""}`}
    >
      {(close) => (
        <>
        <p className="border-b border-line px-4 pb-2.5 pt-3 font-label text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{d.common.language}</p>
        <ul role="none" className="py-1.5">
          {locales.map((l) => {
            const cur = l === lang;
            const has = Boolean(alternates[l]);
            return (
              <motion.li key={l} role="none" variants={itemV}>
                <a
                  role="menuitemradio"
                  aria-checked={cur}
                  href={alternates[l] ?? href(l)}
                  hrefLang={localeMeta[l].hreflang}
                  onClick={close}
                  className={`group flex items-center gap-3 px-4 py-2.5 outline-none transition-colors duration-100 hover:bg-bg-3 focus-visible:bg-bg-3 ${cur ? "text-head" : "text-fg-2"}`}
                >
                  <span className={`grid h-7 w-9 shrink-0 place-items-center border font-mono text-[11px] font-semibold tracking-[0.06em] transition-colors duration-150 ${cur ? "border-accent bg-accent text-accent-fg" : "border-line-2 text-muted group-hover:border-fg-3 group-hover:text-fg"}`} dir="ltr">
                    {localeMeta[l].short}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span lang={l} dir={localeMeta[l].dir} className={`block font-ui text-[14.5px] ${cur ? "font-semibold" : "font-medium"}`}>{localeMeta[l].label}</span>
                    {!has && !cur && <span className="block font-ui text-[11.5px] text-muted">{getDict(l).nav.home}</span>}
                  </span>
                  {cur && <Icon d={Ico.check} className="h-4 w-4 text-accent" />}
                </a>
              </motion.li>
            );
          })}
        </ul>
        </>
      )}
    </Popover>
  );
}
