// Ortak gezinme parçaları (başlık ve tam ekran menü).
import { localeMeta, locales, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href, type RouteKey } from "@/i18n/routes";
import type { Alternates } from "@/lib/site";

export type NavItem = { key: RouteKey; label: string };

export function navItems(lang: Locale): NavItem[] {
  const d = getDict(lang).nav;
  return [
    { key: "news", label: d.news },
    { key: "columns", label: d.columns },
    { key: "reports", label: d.reports },
    { key: "foreign", label: d.foreign },
    { key: "archive", label: d.archive },
    { key: "about", label: d.about },
  ];
}

export function LangSwitch({ lang, alternates, className = "" }: { lang: Locale; alternates: Alternates; className?: string }) {
  const d = getDict(lang);
  return (
    <ul aria-label={d.common.language} className={`flex items-center gap-0.5 font-label text-[12px] font-semibold uppercase tracking-[0.1em] ${className}`}>
      {locales.map((l) => {
        const to = alternates[l] ?? href(l);
        const cur = l === lang;
        return (
          <li key={l}>
            <a
              href={to}
              hrefLang={localeMeta[l].hreflang}
              lang={l}
              aria-current={cur ? "true" : undefined}
              title={alternates[l] ? localeMeta[l].label : `${localeMeta[l].label} · ${getDict(l).nav.home}`}
              className={`block px-2 py-1 transition-colors duration-150 ${cur ? "text-fg" : "text-muted hover:text-fg"}`}
            >
              {localeMeta[l].short}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
