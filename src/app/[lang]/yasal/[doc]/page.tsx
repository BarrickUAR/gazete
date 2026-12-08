// Yasal metinler: KVKK aydınlatma metni, gizlilik ve çerez politikası, kullanım koşulları. Metin panelden düzenlenir.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { LegalText } from "@/components/legal-text";
import { Shell } from "@/components/shell";
import { Breadcrumbs, Container } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { DEFAULT_LEGAL, LEGAL_DOCS, LEGAL_SLUG, LEGAL_TITLE, legalDocBySlug, type LegalDoc } from "@/lib/legal";
import { pageMeta } from "@/lib/seo";
import { langFrom } from "@/lib/site";
import { A } from "@/components/a";

export const revalidate = 3600;

export function generateStaticParams({ params }: { params: { lang: string } }) {
  return LEGAL_DOCS.map((d) => ({ doc: LEGAL_SLUG[d][params.lang as Locale] ?? LEGAL_SLUG[d].tr }));
}

const alts = (doc: LegalDoc) => Object.fromEntries(locales.map((l) => [l, href(l, "legal", LEGAL_SLUG[doc][l])]));

export async function generateMetadata({ params }: PageProps<"/[lang]/yasal/[doc]">): Promise<Metadata> {
  const lang = await langFrom(params);
  const doc = legalDocBySlug(lang, (await params).doc);
  if (!doc) return { title: getDict(lang).notFound.title };
  return pageMeta(lang, { title: LEGAL_TITLE[doc][lang], alternates: alts(doc) });
}

export default async function Legal({ params }: PageProps<"/[lang]/yasal/[doc]">) {
  const lang = await langFrom(params);
  const doc = legalDocBySlug(lang, (await params).doc);
  if (!doc) notFound();
  const d = getDict(lang);
  const settings = await getSettings();
  const text = settings.legal?.[doc]?.[lang]?.trim() || DEFAULT_LEGAL[doc][lang];
  return (
    <Shell lang={lang} alternates={alts(doc)}>
      <Container className="pb-24 pt-10">
        <Breadcrumbs items={[{ label: d.common.home, to: href(lang) }, { label: LEGAL_TITLE[doc][lang] }]} />
        <div className="mt-8 grid gap-12 lg:grid-cols-12">
          <article className="lg:col-span-8">
            <h1 className="font-display text-[30px] leading-[1.15] text-head sm:text-[40px]">{LEGAL_TITLE[doc][lang]}</h1>
            <div className="mt-8 max-w-[70ch] border-t border-line-2 pt-8">
              <LegalText text={text} />
            </div>
          </article>
          <aside className="lg:col-span-3 lg:col-start-10">
            <nav aria-label={d.footer.legal} className="border-t border-line-2 pt-5 lg:sticky lg:top-40">
              <p className="font-label text-[11.5px] font-semibold uppercase tracking-[0.12em] text-muted">{d.footer.legal}</p>
              <ul className="mt-3 space-y-1">
                {LEGAL_DOCS.map((x) => (
                  <li key={x}>
                    <A
                      href={href(lang, "legal", LEGAL_SLUG[x][lang])}
                      aria-current={x === doc ? "page" : undefined}
                      className={`block border-s-2 py-1.5 ps-3 font-ui text-[14.5px] transition-colors duration-150 ${x === doc ? "border-accent font-medium text-head" : "border-transparent text-fg-3 hover:text-head"}`}
                    >
                      {LEGAL_TITLE[x][lang]}
                    </A>
                  </li>
                ))}
                <li>
                  <A href={href(lang, "contact")} className="block border-s-2 border-transparent py-1.5 ps-3 font-ui text-[14.5px] text-fg-3 transition-colors duration-150 hover:text-head">
                    {d.footer.contact}
                  </A>
                </li>
              </ul>
            </nav>
          </aside>
        </div>
      </Container>
    </Shell>
  );
}
