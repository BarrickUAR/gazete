import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, IBM_Plex_Sans_Arabic, Roboto, Roboto_Condensed, Roboto_Mono } from "next/font/google";
import { isLocale, localeMeta, locales, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { SITE_URL } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import "../globals.css";

// Okuma fontu Roboto (Al Jazeera ile aynı aile: ekranda göz yormayan, geniş harf aralıklı, net bir grotesk).
// Bodoni yalnız "Çetiner Çetin" yazı markasında kullanılır. Arapça glifler IBM Plex Sans Arabic'ten gelir (yalnız /ar'da iner).
const roboto = Roboto({ subsets: ["latin", "latin-ext"], weight: ["300", "400", "500", "700"], style: ["normal", "italic"], variable: "--f-roboto", display: "swap" });
const rcond = Roboto_Condensed({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--f-rcond", display: "swap" });
const rmono = Roboto_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--f-rmono", display: "swap", preload: false });
const bod = Bodoni_Moda({ subsets: ["latin", "latin-ext"], style: ["italic"], weight: ["600"], variable: "--f-bod", display: "swap" });
const plexar = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--f-plexar", display: "swap", preload: false });

const fontVars = [roboto, rcond, rmono, bod, plexar].map((f) => f.variable).join(" ");

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang: raw } = await params;
  const lang: Locale = isLocale(raw) ? raw : "tr";
  const d = getDict(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${d.siteName} · ${d.tagline}`, template: `%s · ${d.siteName}` },
    description: d.tagline,
    applicationName: d.siteName,
    authors: [{ name: "Çetiner Çetin" }],
    // Haber sitesi: Google Discover/Haberler büyük görsel ve tam özet kullanabilsin.
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    formatDetection: { telephone: false, address: false, email: false },
    openGraph: { siteName: d.siteName, locale: localeMeta[lang].ogLocale, type: "website" },
    twitter: { card: "summary_large_image" },
    icons: { icon: "/icon.svg" },
    alternates: { types: { "application/rss+xml": `${SITE_URL}${lang === "tr" ? "" : `/${lang}`}/rss.xml` } },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0c0c0b" },
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang: raw } = await params;
  // Geçersiz dil öneki: düzen Türkçe çizilir, alt sayfa notFound() ile 404 döner.
  const lang: Locale = isLocale(raw) ? raw : "tr";
  return (
    // data-theme ilk boyamadan önce THEME_SCRIPT ile atanır; sunucu HTML'inde yoktur (suppressHydrationWarning).
    <html lang={lang} dir={localeMeta[lang].dir} className={fontVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
