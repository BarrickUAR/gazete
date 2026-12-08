import type { ReactNode } from "react";
import { Wordmark } from "@/brand/logo";
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import type { Alternates } from "@/lib/site";
import type { Theme } from "@/lib/types";
import { Footer } from "./footer";
import { MegaMenu } from "./mega-menu";
import { MegaMenuContent } from "./mega-menu-content";
import { DefaultHeader, ForeignHeader } from "./header/site-header";
import { LangSwitch } from "./nav";
import { getCategories, getSettings } from "@/lib/data";
import { buildMenu, type MenuItem } from "@/lib/menu";
import { A } from "@/components/a";

function Menu({ lang, alternates, active, items, foreign = false }: { lang: Locale; alternates: Alternates; active?: string; items: MenuItem[]; foreign?: boolean }) {
  const d = getDict(lang);
  const top = (
    <div className="flex min-w-0 items-center gap-5">
      {foreign ? (
        <span className="bg-crimson px-3 pb-1.5 pt-2 font-brand text-[20px] font-semibold italic leading-none text-white">{d.siteName}</span>
      ) : (
        <Wordmark />
      )}
      <LangSwitch lang={lang} alternates={alternates} className="hidden sm:flex" />
    </div>
  );
  return (
    <MegaMenu label={d.mega.open} closeLabel={d.mega.close} foreign={foreign} top={top}>
      <MegaMenuContent lang={lang} alternates={alternates} active={active} items={items} />
      <div className="mx-auto max-w-[1320px] px-5 pb-8 sm:hidden">
        <LangSwitch lang={lang} alternates={alternates} className="-ms-2" />
      </div>
    </MegaMenu>
  );
}

export async function Shell({
  lang,
  theme = "default",
  alternates,
  active,
  children,
}: {
  lang: Locale;
  theme?: Theme;
  alternates: Alternates;
  /** Etkin menü öğesi: rota anahtarı ("news", "foreign"…) ya da "cat:<kategori-id>" */
  active?: string;
  children: ReactNode;
}) {
  const d = getDict(lang);
  const [cats, settings] = await Promise.all([getCategories().catch(() => []), getSettings().catch(() => null)]);
  const items = buildMenu(lang, cats);
  return (
    <div className={`${theme === "foreign" ? "t-foreign" : "t-default"} flex min-h-screen flex-col bg-bg font-body text-fg`}>
      <A href="#icerik" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:bg-invert focus:px-4 focus:py-2 focus:text-invert-fg">
        {d.common.skip}
      </A>
      {theme === "foreign" ? (
        <ForeignHeader lang={lang} alternates={alternates} active={active} items={items} menu={<Menu lang={lang} alternates={alternates} active={active} items={items} foreign />} />
      ) : (
        <DefaultHeader lang={lang} alternates={alternates} active={active} items={items} menu={<Menu lang={lang} alternates={alternates} active={active} items={items} />} />
      )}
      <main id="icerik" className="flex-1">
        {children}
      </main>
      <Footer lang={lang} theme={theme} items={items} social={settings?.social} />
    </div>
  );
}
