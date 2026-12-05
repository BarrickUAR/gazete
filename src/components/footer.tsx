// Site altbilgisi. Esin: Storey Architecture footer'ı (footer.design) — koyu zemin, küçük başlıklı bağlantı grupları,
// sağda büyük fotoğraf + üstüne iliştirilmiş not kâğıdı, altta dev yazı markası. Renkler/tipografi sitenin kimliğinden.
// Tema ne olursa olsun koyu kalır (gazete künyesi hissi): T2'de mürekkep siyahı, T8'de lacivert.
import { Monogram } from "@/brand/logo";
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import type { Theme } from "@/lib/types";
import { NewsletterForm } from "./forms";
import { GiantWordmark, PinnedNote } from "./footer-motion";
import { A } from "@/components/a";

const T: Record<Locale, { index: string; company: string; account: string; contact: string; contactText: string; note: string; photo: string }> = {
  tr: { index: "Site dizini", company: "Kurumsal", account: "Hesap", contact: "İletişim", contactText: "Haber ihbarı, basın ve röportaj talepleri", note: "Bir not", photo: "Fotoğraf" },
  en: { index: "Site index", company: "Publication", account: "Account", contact: "Contact", contactText: "News tips, press and interview requests", note: "A note", photo: "Photo" },
  ar: { index: "فهرس الموقع", company: "عن الموقع", account: "الحساب", contact: "تواصل", contactText: "معلومات صحفية وطلبات المقابلات", note: "ملاحظة", photo: "صورة" },
};

// Wikimedia Commons, CC BY-SA 4.0 (public/img/credits.json → desk-lamp)
const PHOTO = {
  src: "/img/desk-lamp.jpg",
  credit: "Bhullargraphic · CC BY-SA 4.0",
  source: "https://commons.wikimedia.org/wiki/File:Vintage_Imperial_Typewriter_The_Good_Companion_Close_Up.jpg",
};

function Col({ title, items }: { title: string; items: { label: string; to: string }[] }) {
  return (
    <div>
      <p className="font-ui text-[15px] font-medium text-white">{title}</p>
      <ul className="mt-3 space-y-1.5 font-ui text-[13.5px]">
        {items.map((i) => (
          <li key={i.to}>
            <A href={i.to} className="group inline-flex items-center gap-1.5 text-white/60 transition-colors duration-150 hover:text-white">
              <span className="h-px w-0 bg-current transition-[width] duration-200 ease-out group-hover:w-3" aria-hidden />
              {i.label}
            </A>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer({ lang, theme }: { lang: Locale; theme: Theme }) {
  const d = getDict(lang);
  const t = T[lang];
  const year = new Date().getFullYear();
  const foreign = theme === "foreign";
  const rss = `${lang === "tr" ? "" : `/${lang}`}/rss.xml`;

  return (
    <footer className={`relative overflow-hidden text-white/70 ${foreign ? "bg-[#0b1a30]" : "bg-[#0a0a09]"}`}>
      <div className="mx-auto grid max-w-[1320px] lg:grid-cols-12">
        {/* Sol: kimlik + bağlantı grupları */}
        <div className="flex flex-col justify-between gap-12 px-5 pb-12 pt-16 lg:col-span-6 lg:px-8 lg:pb-14 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-3 text-white">
              <Monogram size={34} />
              <span className="font-display text-[26px] italic leading-none">{d.siteName}</span>
            </span>
            <p className="mt-4 max-w-[38ch] font-ui text-[14px] leading-[1.6] text-white/55">{d.tagline}</p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
            <Col
              title={t.index}
              items={[
                { label: d.nav.news, to: href(lang, "news") },
                { label: d.nav.columns, to: href(lang, "columns") },
                { label: d.nav.reports, to: href(lang, "reports") },
                { label: d.nav.foreign, to: href(lang, "foreign") },
                { label: d.nav.archive, to: href(lang, "archive") },
              ]}
            />
            <Col
              title={t.company}
              items={[
                { label: d.nav.about, to: href(lang, "about") },
                { label: d.nav.imprint, to: href(lang, "imprint") },
                { label: d.footer.rss, to: rss },
              ]}
            />
            <Col
              title={t.account}
              items={[
                { label: d.nav.subscribe, to: href(lang, "subscribe") },
                { label: d.nav.login, to: href(lang, "login") },
                { label: d.nav.account, to: href(lang, "account") },
              ]}
            />
          </div>

          <div>
            <p className="font-ui text-[15px] font-medium text-white">{t.contact}</p>
            <A href={`${href(lang, "about")}#iletisim`} className="group mt-2 inline-flex items-center gap-2 font-ui text-[13.5px] text-white/60 transition-colors duration-150 hover:text-white">
              {t.contactText}
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </A>
          </div>
        </div>

        {/* Sağ: fotoğraf + iliştirilmiş not (bülten) */}
        <div className="relative min-h-[460px] lg:col-span-6 lg:min-h-[560px]">
          <img src={PHOTO.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover grayscale-[35%]" />
          <div aria-hidden className={`absolute inset-0 ${foreign ? "bg-[#0b1a30]/35" : "bg-black/30"}`} />
          <A href={PHOTO.source} rel="noopener license" target="_blank" className="absolute bottom-2 end-3 font-mono text-[10px] tracking-[0.04em] text-white/60 hover:text-white">
            {t.photo}: {PHOTO.credit}
          </A>

          <PinnedNote className="absolute start-5 top-10 w-[min(330px,calc(100%-40px))] sm:start-10 lg:-start-10 lg:top-16">
            <div className="relative bg-[#f6f2ea] p-5 pt-7 text-[#1b1d22] shadow-[0_24px_40px_-18px_rgba(0,0,0,0.6)]">
              {/* ataş */}
              <svg viewBox="0 0 24 48" className="absolute -top-5 start-8 h-12 w-6 text-[#3a3d44]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                <path d="M8 30V9a4 4 0 0 1 8 0v26a6 6 0 0 1-12 0V14" />
              </svg>
              <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#1b1d22]/30 pb-2.5">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#1b1d22]/60">{t.note}</p>
                <p className="font-display text-[15px] italic">{d.siteName}</p>
              </div>
              <p className="mt-4 font-display text-[26px] italic leading-[1.05]">{d.home.newsletter}</p>
              <p className="mt-2 font-ui text-[13.5px] leading-[1.5] text-[#1b1d22]/75">{d.home.newsletterText}</p>
              {/* Not kâğıdı her temada açık renk: form da açık temayla çizilir */}
              <div className="t-paper mt-4">
                <NewsletterForm lang={lang} />
              </div>
            </div>
          </PinnedNote>
        </div>
      </div>

      {/* Alt bant: dev yazı markası */}
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
          <GiantWordmark
            text={d.siteName}
            className="select-none pt-6 font-display text-[clamp(56px,13.5vw,196px)] italic leading-[0.9] tracking-[-0.03em] text-white/[0.92]"
          />
          <div className="flex flex-col justify-between gap-2 border-t border-white/10 py-5 font-mono text-[11px] uppercase tracking-[0.12em] text-white/45 sm:flex-row">
            <span>© {year} {d.siteName}. {d.footer.rights}</span>
            <span>powered by DevPixel</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
