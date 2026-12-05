import type { ReactNode } from "react";
import { Wordmark } from "@/brand/logo";
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href, type RouteKey } from "@/i18n/routes";
import type { Alternates } from "@/lib/site";
import type { Theme } from "@/lib/types";
import { AccountMenu } from "./account-menu";
import { Footer } from "./footer";
import { MegaMenu } from "./mega-menu";
import { MegaMenuContent } from "./mega-menu-content";
import { HeaderFrame } from "./header/header-frame";
import { LangMenu } from "./header/lang-menu";
import { NavLinks, type NavLink } from "./header/nav-links";
import { ThemeToggle } from "./header/theme-toggle";
import { LangSwitch, navItems } from "./nav";
import { A } from "@/components/a";

function Menu({ lang, alternates, active, foreign = false }: { lang: Locale; alternates: Alternates; active?: RouteKey; foreign?: boolean }) {
  const d = getDict(lang);
  const top = (
    <div className="flex min-w-0 items-center gap-5">
      {foreign ? (
        <span className="bg-crimson px-3 pb-1.5 pt-2 font-display text-[20px] leading-none text-white">{d.siteName}</span>
      ) : (
        <Wordmark />
      )}
      <LangSwitch lang={lang} alternates={alternates} className="hidden sm:flex" />
    </div>
  );
  return (
    <MegaMenu label={d.mega.open} closeLabel={d.mega.close} foreign={foreign} top={top}>
      <MegaMenuContent lang={lang} alternates={alternates} active={active} />
      <div className="mx-auto max-w-[1320px] px-5 pb-8 sm:hidden">
        <LangSwitch lang={lang} alternates={alternates} className="-ms-2" />
      </div>
    </MegaMenu>
  );
}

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

function links(lang: Locale): NavLink[] {
  return navItems(lang).map((n) => ({ key: n.key, label: n.label, href: href(lang, n.key) }));
}

/* T2 — koyu, Bodoni italik yazı markası */
function DefaultHeader({ lang, alternates, active }: { lang: Locale; alternates: Alternates; active?: RouteKey }) {
  const d = getDict(lang);
  return (
    <HeaderFrame>
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-3 transition-[padding] duration-200 ease-out group-data-[scrolled]/hdr:py-2 lg:px-8">
        <A href={href(lang)} className="group/logo flex shrink-0 items-baseline gap-3" aria-label={`${d.siteName} · ${d.nav.home}`}>
          <Wordmark className="transition-opacity duration-150 group-hover/logo:opacity-85" />
        </A>
        <NavLinks items={links(lang)} active={active} label={d.common.menu} />
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <SearchLink lang={lang} />
          <ThemeToggle lang={lang} />
          <LangMenu lang={lang} alternates={alternates} />
          <AccountMenu lang={lang} />
          <Menu lang={lang} alternates={alternates} active={active} />
        </div>
      </div>
    </HeaderFrame>
  );
}

/* T8 — lacivert üst çubuk, kırmızı logo kutusu */
function ForeignHeader({ lang, alternates, active }: { lang: Locale; alternates: Alternates; active?: RouteKey }) {
  const d = getDict(lang);
  return (
    <HeaderFrame foreign>
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-3.5 transition-[padding] duration-200 ease-out group-data-[scrolled]/hdr:py-2 lg:px-8">
        <A href={href(lang)} className="flex shrink-0 items-center gap-3 whitespace-nowrap" aria-label={`${d.siteName} · ${d.nav.home}`}>
          <span className="bg-crimson px-3 pb-1.5 pt-2 font-display text-[22px] leading-none text-white">{d.siteName}</span>
          <span className="hidden font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-white/60 sm:inline xl:hidden 2xl:inline">{d.foreign.title}</span>
        </A>
        <NavLinks items={links(lang)} active={active} label={d.common.menu} foreign />
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <SearchLink lang={lang} foreign />
          <ThemeToggle lang={lang} foreign />
          <LangMenu lang={lang} alternates={alternates} foreign />
          <AccountMenu lang={lang} foreign />
          <Menu lang={lang} alternates={alternates} active={active} foreign />
        </div>
      </div>
    </HeaderFrame>
  );
}

export function Shell({
  lang,
  theme = "default",
  alternates,
  active,
  children,
}: {
  lang: Locale;
  theme?: Theme;
  alternates: Alternates;
  active?: RouteKey;
  children: ReactNode;
}) {
  const d = getDict(lang);
  return (
    <div className={`${theme === "foreign" ? "t-foreign" : "t-default"} flex min-h-screen flex-col bg-bg font-body text-fg`}>
      <A href="#icerik" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:bg-invert focus:px-4 focus:py-2 focus:text-invert-fg">
        {d.common.skip}
      </A>
      {theme === "foreign" ? <ForeignHeader lang={lang} alternates={alternates} active={active} /> : <DefaultHeader lang={lang} alternates={alternates} active={active} />}
      <main id="icerik" className="flex-1">
        {children}
      </main>
      <Footer lang={lang} theme={theme} />
    </div>
  );
}
