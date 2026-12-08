// Sitenin üst başlığı (genel site ve lacivert Diplomasi ve Dış Politika). Sunucu ve istemci ikisinden de çizilebilir:
// sayfalar Shell üzerinden, yükleme iskeleti (SiteSkeletonFrame) doğrudan kullanır → iskelette başlık birebir aynıdır,
// sayfa gelince hiçbir şey kaymaz. Tam ekran menü (içeriği sunucuda hazırlanır) dışarıdan `menu` ile verilir.
import type { ReactNode } from "react";
import { Wordmark } from "@/brand/logo";
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import type { Alternates } from "@/lib/site";
import { A } from "@/components/a";
import { AccountMenu } from "../account-menu";
import { HeaderFrame } from "./header-frame";
import { LangMenu } from "./lang-menu";
import type { MenuItem, MenuLink } from "@/lib/menu";
import { NavLinks } from "./nav-links";
import { TopBar } from "./top-bar";
import { ThemeToggle } from "./theme-toggle";

function SearchLink({ lang, foreign }: { lang: Locale; foreign?: boolean }) {
  const d = getDict(lang);
  return (
    <A
      href={href(lang, "archive")}
      aria-label={d.menu.archive}
      title={d.menu.archive}
      className={`hidden h-9 w-9 place-items-center border transition-colors duration-150 md:grid ${foreign ? "border-white/25 text-white hover:border-white/60" : "border-line-2 text-fg hover:border-fg-3"}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
        <path d="M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z" />
      </svg>
    </A>
  );
}

const ALL: Record<Locale, string> = { tr: "Bölümün tamamı", en: "Whole section", ar: "القسم كاملًا" };

/** Menü satırının sağındaki ikincil bağlantılar (içerik türleri). */
function extraLinks(lang: Locale): MenuLink[] {
  const d = getDict(lang);
  return [
    { key: "columns", label: d.nav.columns, href: href(lang, "columns") },
    { key: "reports", label: d.nav.reports, href: href(lang, "reports") },
  ];
}

type HeaderProps = { lang: Locale; alternates: Alternates; active?: string; items: MenuItem[]; menu: ReactNode };

/* Genel site: üst şerit (tarih · piyasalar · hava) + yapışkan başlık (logo ve araçlar / bölüm menüsü) */
export function DefaultHeader({ lang, alternates, active, items, menu }: HeaderProps) {
  const d = getDict(lang);
  return (
    <>
      <TopBar lang={lang} />
      <HeaderFrame>
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-3 transition-[padding] duration-200 ease-out group-data-[scrolled]/hdr:py-2 lg:px-8">
          <A href={href(lang)} className="group/logo flex shrink-0 items-baseline gap-3" aria-label={`${d.siteName} · ${d.nav.home}`}>
            <Wordmark className="transition-opacity duration-150 group-hover/logo:opacity-85" />
          </A>
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <SearchLink lang={lang} />
            <ThemeToggle lang={lang} />
            <LangMenu lang={lang} alternates={alternates} />
            <AccountMenu lang={lang} />
            {menu}
          </div>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-[1320px] items-center px-5 lg:px-8">
            <NavLinks items={items} extra={extraLinks(lang)} active={active} label={d.common.menu} allLabel={ALL[lang]} />
          </div>
        </div>
      </HeaderFrame>
    </>
  );
}

/* Diplomasi ve Dış Politika (T8): lacivert başlık, kırmızı logo kutusu */
export function ForeignHeader({ lang, alternates, active, items, menu }: HeaderProps) {
  const d = getDict(lang);
  return (
    <>
      <TopBar lang={lang} foreign />
      <HeaderFrame foreign>
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-3 transition-[padding] duration-200 ease-out group-data-[scrolled]/hdr:py-2 lg:px-8">
          <A href={href(lang)} className="flex shrink-0 items-center gap-3 whitespace-nowrap" aria-label={`${d.siteName} · ${d.nav.home}`}>
            <span className="bg-crimson px-3 pb-1.5 pt-2 font-brand text-[22px] font-semibold italic leading-none text-white">{d.siteName}</span>
            <span className="hidden font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-white/60 md:inline">{d.foreign.title}</span>
          </A>
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <SearchLink lang={lang} foreign />
            <ThemeToggle lang={lang} foreign />
            <LangMenu lang={lang} alternates={alternates} foreign />
            <AccountMenu lang={lang} foreign />
            {menu}
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-[1320px] items-center px-5 lg:px-8">
            <NavLinks items={items} extra={extraLinks(lang)} active={active} label={d.common.menu} allLabel={ALL[lang]} foreign />
          </div>
        </div>
      </HeaderFrame>
    </>
  );
}
