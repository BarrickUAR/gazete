// İletişim: haber ihbarı, basın/röportaj ve genel mesajlar (mesajlar panelde Mesajlar'a düşer, ekibe bildirim gider).
import type { Metadata } from "next";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { ContactForm } from "@/components/forms";
import { Shell } from "@/components/shell";
import { Breadcrumbs, Container } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { LEGAL_SLUG, LEGAL_TITLE } from "@/lib/legal";
import { pageMeta } from "@/lib/seo";
import { langFrom, staticAlternates } from "@/lib/site";
import { A } from "@/components/a";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]/iletisim">): Promise<Metadata> {
  const lang = await langFrom(params);
  const d = getDict(lang);
  return pageMeta(lang, { title: d.footer.contact, description: d.about.contactText, alternates: staticAlternates("contact") });
}

export default async function Contact({ params }: PageProps<"/[lang]/iletisim">) {
  const lang = await langFrom(params);
  const d = getDict(lang);
  const settings = await getSettings();
  const email = settings.imprint[lang]?.map((r) => r.value).find((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && !v.endsWith("@alanadi.com"));
  const social = [
    settings.social.x && { label: "X", to: settings.social.x },
    settings.social.instagram && { label: "Instagram", to: settings.social.instagram },
    settings.social.youtube && { label: "YouTube", to: settings.social.youtube },
  ].filter(Boolean) as { label: string; to: string }[];
  return (
    <Shell lang={lang} alternates={staticAlternates("contact")} active="contact">
      <Container className="pb-24 pt-10">
        <Breadcrumbs items={[{ label: d.common.home, to: href(lang) }, { label: d.footer.contact }]} />
        <div className="mt-8 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h1 className="font-display text-[30px] leading-[1.15] text-head sm:text-[40px]">{d.footer.contact}</h1>
            <p className="mt-4 max-w-[36ch] text-[16.5px] leading-[1.6] text-fg-3">{d.about.contactText}</p>
            <dl className="mt-8 space-y-5 border-t border-line-2 pt-6 font-ui text-[15px]">
              {email && (
                <div>
                  <dt className="font-label text-[11.5px] font-semibold uppercase tracking-[0.12em] text-muted">{d.contact.email}</dt>
                  <dd className="mt-1">
                    <A href={`mailto:${email}`} className="text-head underline decoration-line-2 underline-offset-4 hover:decoration-fg">
                      {email}
                    </A>
                  </dd>
                </div>
              )}
              {social.length > 0 && (
                <div>
                  <dt className="font-label text-[11.5px] font-semibold uppercase tracking-[0.12em] text-muted">{d.footer.social}</dt>
                  <dd className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {social.map((s) => (
                      <a key={s.label} href={s.to} target="_blank" rel="noopener me" className="text-head underline decoration-line-2 underline-offset-4 hover:decoration-fg">
                        {s.label}
                      </a>
                    ))}
                  </dd>
                </div>
              )}
              <div>
                <dt className="font-label text-[11.5px] font-semibold uppercase tracking-[0.12em] text-muted">{d.nav.imprint}</dt>
                <dd className="mt-1">
                  <A href={href(lang, "imprint")} className="text-head underline decoration-line-2 underline-offset-4 hover:decoration-fg">
                    {d.imprint.title}
                  </A>
                </dd>
              </div>
            </dl>
            <p className="mt-8 text-[13.5px] leading-[1.55] text-muted">
              <A href={href(lang, "legal", LEGAL_SLUG.kvkk[lang])} className="underline decoration-line-2 underline-offset-4 hover:text-fg">
                {LEGAL_TITLE.kvkk[lang]}
              </A>
            </p>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <ContactForm lang={lang} />
          </div>
        </div>
      </Container>
    </Shell>
  );
}
