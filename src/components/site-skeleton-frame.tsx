"use client";
// Sitede yükleme iskeletinin çerçevesi: GERÇEK başlık (aynı bileşen) + iskelet içerik + gerçek altbilgi.
// loading.tsx dosyaları parametre almadığı için dil ve etkin menü öğesi adres çubuğundan okunur.
// Başlık çalışır durumdadır (tema, dil, hesap, menü düğmesi) → yükleme sırasında da gezinilebilir.
import { useParams, usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { activeFromPath, buildMenu } from "@/lib/menu";
import { staticAlternates } from "@/lib/site";
import { Footer } from "./footer";
import { DefaultHeader, ForeignHeader } from "./header/site-header";
import { MegaMenu } from "./mega-menu";
import { BoneLines, SkeletonRoot } from "./skeleton";
import { Wordmark } from "@/brand/logo";

const LOADING: Record<Locale, string> = { tr: "Sayfa yükleniyor…", en: "Loading page…", ar: "جارٍ تحميل الصفحة…" };

export function SiteSkeletonFrame({ theme = "default", children }: { theme?: "default" | "foreign"; children: ReactNode }) {
  const params = useParams<{ lang?: string }>();
  const path = usePathname() ?? "/";
  const lang: Locale = params?.lang && isLocale(params.lang) ? params.lang : "tr";
  const d = getDict(lang);
  // Menü varsayılan bölüm yapısıyla çizilir (iskelet veritabanına gitmez; gerçek sayfa gelince aynı menü oturur).
  const items = buildMenu(lang, []);
  const active =
    activeFromPath(items, path) ?? (["columns", "reports"] as const).find((k) => path === href(lang, k) || path.startsWith(href(lang, k) + "/"));
  const alternates = staticAlternates();
  const foreign = theme === "foreign";
  const menu = (
    <MegaMenu label={d.mega.open} closeLabel={d.mega.close} foreign={foreign} top={<Wordmark />}>
      <div className="mx-auto max-w-[1320px] px-5 py-10 lg:px-8">
        <BoneLines n={4} size="h-5" gap="space-y-4" />
      </div>
    </MegaMenu>
  );
  return (
    <div className={`${foreign ? "t-foreign" : "t-default"} flex min-h-screen flex-col bg-bg font-body text-fg`}>
      {foreign ? <ForeignHeader lang={lang} alternates={alternates} active={active} items={items} menu={menu} /> : <DefaultHeader lang={lang} alternates={alternates} active={active} items={items} menu={menu} />}
      <main id="icerik" className="flex-1">
        <SkeletonRoot label={LOADING[lang]}>{children}</SkeletonRoot>
      </main>
      <Footer lang={lang} theme={theme} items={items} />
    </div>
  );
}
