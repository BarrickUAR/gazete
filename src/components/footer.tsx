// Site altbilgisi — fatihaltayli.com.tr düzeninde sade, kurumsal bir künye: üstte kimlik + sosyal hesaplar,
// ortada bağlantı sütunları (Bölümler · İçerik · Kurumsal · Yasal), altta telif satırı ve yasal kısayollar.
// Tema ne olursa olsun koyu kalır: genel sitede mürekkep siyahı, Diplomasi ve Dış Politika'da lacivert.
// İstemciden de çizilebilir (yükleme iskeleti) → veri çekmez; menü ve sosyal bağlantılar dışarıdan verilir.
import { Monogram } from "@/brand/logo";
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { LEGAL_DOCS, LEGAL_SLUG, LEGAL_TITLE } from "@/lib/legal";
import type { MenuItem } from "@/lib/menu";
import type { SiteSettings, Theme } from "@/lib/types";
import { NewsletterForm } from "./forms";
import { A } from "@/components/a";

type Link = { label: string; to: string; external?: boolean };

function Col({ title, items }: { title: string; items: Link[] }) {
  return (
    <div>
      <p className="font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-white">{title}</p>
      <ul className="mt-4 space-y-2.5 font-ui text-[14px]">
        {items.map((i) => (
          <li key={i.to}>
            {i.external ? (
              <a href={i.to} target="_blank" rel="noopener me" className="text-white/60 transition-colors duration-150 hover:text-white">
                {i.label}
              </a>
            ) : (
              <A href={i.to} className="text-white/60 transition-colors duration-150 hover:text-white">
                {i.label}
              </A>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const SOCIAL_ICON: Record<"x" | "instagram" | "youtube", string> = {
  x: "M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.2h1.7L7.4 4.72H5.57L16.67 19.2Z",
  instagram:
    "M12 2.2c3.2 0 3.58.01 4.84.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.26.07 1.64.07 4.84s-.01 3.58-.07 4.84c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.26.06-1.64.07-4.84.07s-3.58-.01-4.84-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.21 15.58 2.2 15.2 2.2 12s.01-3.58.07-4.84c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.21 8.8 2.2 12 2.2Zm0 4.86a4.94 4.94 0 1 0 0 9.88 4.94 4.94 0 0 0 0-9.88Zm0 8.15a3.21 3.21 0 1 1 0-6.42 3.21 3.21 0 0 1 0 6.42Zm6.29-8.35a1.15 1.15 0 1 1-2.3 0 1.15 1.15 0 0 1 2.3 0Z",
  youtube:
    "M23.5 6.2a3 3 0 0 0-2.1-2.12C19.5 3.56 12 3.56 12 3.56s-7.5 0-9.4.52A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.12c1.9.52 9.4.52 9.4.52s7.5 0 9.4-.52a3 3 0 0 0 2.1-2.12A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.57V8.43L15.82 12 9.6 15.57Z",
};
const SOCIAL_NAME = { x: "X (Twitter)", instagram: "Instagram", youtube: "YouTube" } as const;

export function Footer({ lang, theme, items = [], social = {} }: { lang: Locale; theme: Theme; items?: MenuItem[]; social?: SiteSettings["social"] }) {
  const d = getDict(lang);
  const f = d.footer;
  const year = new Date().getFullYear();
  const foreign = theme === "foreign";
  const rss = `${lang === "tr" ? "" : `/${lang}`}/rss.xml`;
  const socials = (Object.keys(SOCIAL_ICON) as (keyof typeof SOCIAL_ICON)[]).filter((k) => social[k]);
  const legal: Link[] = LEGAL_DOCS.map((doc) => ({ label: LEGAL_TITLE[doc][lang], to: href(lang, "legal", LEGAL_SLUG[doc][lang]) }));

  return (
    <footer className={`text-white/70 ${foreign ? "bg-[#0b1a30]" : "bg-[#0d0d0c]"}`}>
      <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
        {/* Kimlik · sosyal hesaplar · bülten */}
        <div className="grid gap-10 border-b border-white/10 py-12 lg:grid-cols-12 lg:py-14">
          <div className="lg:col-span-5">
            <A href={href(lang)} className="inline-flex items-center gap-3 text-white" aria-label={`${d.siteName} · ${d.nav.home}`}>
              <Monogram size={34} />
              <span className="font-brand text-[26px] font-semibold italic leading-none">{d.siteName}</span>
            </A>
            <p className="mt-4 max-w-[40ch] font-ui text-[14.5px] leading-[1.6] text-white/55">{d.tagline}</p>
            {socials.length > 0 && (
              <ul className="mt-6 flex gap-2" aria-label={f.social}>
                {socials.map((k) => (
                  <li key={k}>
                    <a
                      href={social[k]}
                      target="_blank"
                      rel="noopener me"
                      aria-label={SOCIAL_NAME[k]}
                      title={SOCIAL_NAME[k]}
                      className="grid h-10 w-10 place-items-center border border-white/15 text-white/75 transition-colors duration-150 hover:border-white/50 hover:text-white"
                    >
                      <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="currentColor" aria-hidden>
                        <path d={SOCIAL_ICON[k]} />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="lg:col-span-5 lg:col-start-8">
            <p className="font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-white">{d.home.newsletter}</p>
            <p className="mt-2 max-w-[44ch] font-ui text-[14px] leading-[1.55] text-white/55">{d.home.newsletterText}</p>
            {/* Form açık zeminli "kâğıt" temasıyla çizilir (koyu altbilgide okunaklı alanlar) */}
            <div className="t-paper mt-4 max-w-[460px] bg-[#f6f2ea] p-3">
              <NewsletterForm lang={lang} />
            </div>
          </div>
        </div>

        {/* Bağlantı sütunları */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 py-12 sm:grid-cols-3 lg:grid-cols-5">
          <Col
            title={f.sections}
            items={items.map((i) => ({ label: i.label, to: i.href }))}
          />
          <Col
            title={f.content}
            items={[
              { label: d.nav.news, to: href(lang, "news") },
              { label: d.nav.columns, to: href(lang, "columns") },
              { label: d.nav.reports, to: href(lang, "reports") },
              { label: d.nav.archive, to: href(lang, "archive") },
              { label: f.rss, to: rss },
            ]}
          />
          <Col
            title={f.company}
            items={[
              { label: d.nav.about, to: href(lang, "about") },
              { label: d.nav.imprint, to: href(lang, "imprint") },
              { label: f.contact, to: href(lang, "contact") },
            ]}
          />
          <Col title={f.legal} items={legal} />
          <Col
            title={f.account}
            items={[
              { label: d.nav.subscribe, to: href(lang, "subscribe") },
              { label: d.nav.login, to: href(lang, "login") },
              { label: d.nav.account, to: href(lang, "account") },
            ]}
          />
        </div>

        {/* Telif · yasal kısayollar · altyapı */}
        <div className="flex flex-col gap-4 border-t border-white/10 py-6 font-ui text-[13px] lg:flex-row lg:items-center lg:justify-between">
          <p className="text-white/45">
            © {year} {d.siteName}. {f.rights}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-white/55">
            {legal.map((l) => (
              <li key={l.to}>
                <A href={l.to} className="transition-colors duration-150 hover:text-white">
                  {l.label}
                </A>
              </li>
            ))}
          </ul>
          <a
            href="https://devpixel.com.tr"
            target="_blank"
            rel="noopener"
            dir="ltr"
            className="group inline-flex items-center gap-2.5 self-start text-white/55 transition-colors duration-150 hover:text-white/85 lg:self-auto"
          >
            <img src="/img/devpixel-logo.webp" alt="DevPixel" width={256} height={95} loading="lazy" className="h-[18px] w-auto opacity-90 transition-opacity duration-150 group-hover:opacity-100" />
            <span>Powered by DevPixel</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
