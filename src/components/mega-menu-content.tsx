// Tam ekran menünün içeriği (sunucu). Gazete ön sayfası düzeni: solda bölümler + arama, ortada "Gündem" bento'su,
// sağda Kimdir ve Arşiv, altta abonelik çağrısı ve takip bağlantıları. Veri ISR önbelleğinden gelir.
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href, type RouteKey } from "@/i18n/routes";
import { getArchive, getSettings, listPosts } from "@/lib/data";
import { fmtDate, postHref, type Alternates } from "@/lib/site";
import type { LocalizedPost } from "@/lib/types";
import { AccountPanel, HideForSubscribers } from "./account-menu";
import type { MenuItem } from "@/lib/menu";
import { Cover } from "./ui";
import { A } from "@/components/a";

const label = "font-mono text-[11px] uppercase tracking-[0.14em] text-muted";
const arrow = <span aria-hidden className="inline-block transition-transform duration-150 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5">→</span>;

function Head({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between border-b border-line pb-2.5">
      <p className={label}>{children}</p>
      {aside}
    </div>
  );
}

function Kicker({ lang, post }: { lang: Locale; post: LocalizedPost }) {
  const d = getDict(lang);
  return (
    <p className="flex flex-wrap items-center gap-2 font-label text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
      <span>{post.t.kicker || post.category.name[lang] || d.type[post.type]}</span>
      {post.isPremium && <span className="border border-accent px-1 py-px text-[9.5px] leading-[1.4]">{d.common.premium}</span>}
    </p>
  );
}

export async function MegaMenuContent({ lang, active, items }: { lang: Locale; alternates: Alternates; active?: string; items: MenuItem[] }) {
  const d = getDict(lang);
  const m = d.mega;
  const [latest, columns, reports, world, archive, settings] = await Promise.all([
    listPosts(lang, { limit: 12 }),
    listPosts(lang, { type: "kose", limit: 2 }),
    listPosts(lang, { type: "rapor", limit: 2 }),
    listPosts(lang, { theme: "foreign", limit: 3 }),
    getArchive(lang),
    getSettings(),
  ]);

  const lead = latest.find((p) => p.cover && p.category.theme !== "foreign") ?? latest[0];
  const used = new Set(lead ? [lead.id] : []);
  const pick = (xs: LocalizedPost[]) => {
    const x = xs.find((p) => !used.has(p.id));
    if (x) used.add(x.id);
    return x;
  };
  const column = pick(columns);
  const report = pick(reports);
  const foreign = pick(world);

  // Gündemdeki konular: son yazılarda en sık geçen etiketler
  const freq = new Map<string, { n: number; slug: string; name: string }>();
  for (const p of latest) for (const t of p.tags) freq.set(t.id, { n: (freq.get(t.id)?.n ?? 0) + 1, slug: t.slug, name: t.name[lang] ?? t.name.tr });
  const topics = [...freq.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  const years = [...new Set(archive.map((b) => b.year))].sort((a, b) => b - a).slice(0, 6);
  const author = (column ?? lead)?.author;

  // Bölümler (üst menüyle aynı, alt başlıklarıyla) + içerik türleri ve kurumsal sayfalar
  const pages: RouteKey[] = ["columns", "reports", "archive", "about", "imprint"];
  const sections: MenuItem[] = [...items, ...pages.map((k) => ({ key: k, label: d.nav[k as keyof typeof d.nav], href: href(lang, k) }))];
  const social = [
    settings.social.x && { label: "X", to: settings.social.x },
    settings.social.instagram && { label: "Instagram", to: settings.social.instagram },
    settings.social.youtube && { label: "YouTube", to: settings.social.youtube },
  ].filter(Boolean) as { label: string; to: string }[];

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 lg:px-8 lg:pt-8">
      <div className="grid gap-x-6 gap-y-10 lg:grid-cols-12">
        {/* Bölümler + arama */}
        <nav aria-label={m.sections} className="lg:col-span-3">
          <Head>
            {m.sections} · {String(sections.length).padStart(2, "0")}
          </Head>
          <ol>
            {sections.map((s, i) => (
              <li key={s.key}>
                <A
                  href={s.href}
                  aria-current={active === s.key ? "page" : undefined}
                  className={`group flex items-baseline gap-4 py-2.5 transition-colors duration-150 hover:text-accent ${s.children?.length ? "" : "border-b border-line"}`}
                >
                  <span className="w-6 shrink-0 font-mono text-[11px] text-muted">{String(i + 1).padStart(2, "0")}</span>
                  <span className={`font-display text-[19px] leading-[1.2] lg:text-[20px] ${active === s.key ? "text-accent" : ""}`}>{s.label}</span>
                </A>
                {s.children?.length ? (
                  <ul className="flex flex-wrap gap-1.5 border-b border-line pb-3 ps-10">
                    {s.children.map((c) => (
                      <li key={c.key}>
                        <A href={c.href} className="inline-block border border-line px-2 py-1 font-ui text-[12.5px] text-fg-2 transition-colors duration-150 hover:border-fg-3 hover:text-head">
                          {c.label}
                        </A>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
          <form action={href(lang, "archive")} method="get" role="search" className="mt-5 flex border border-line-2 focus-within:border-fg">
            <label className="sr-only" htmlFor="mega-q">
              {m.search}
            </label>
            <input id="mega-q" name="q" type="search" placeholder={m.search} className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 font-ui text-[14.5px] text-fg placeholder:text-muted focus:outline-none" />
            <button className="border-s border-line-2 px-4 font-label text-[12px] font-semibold uppercase tracking-[0.1em] hover:bg-invert hover:text-invert-fg">{m.searchBtn}</button>
          </form>
          <div className="mt-6 border-t border-line pt-5 lg:hidden">
            <AccountPanel lang={lang} />
          </div>
        </nav>

        {/* Gündem bento */}
        <section aria-label={m.agenda} className="lg:col-span-6">
          <Head
            aside={
              <A href={href(lang, "news")} className="group font-label text-[11.5px] font-semibold uppercase tracking-[0.1em] text-fg-2 hover:text-fg">
                {m.all} {arrow}
              </A>
            }
          >
            {m.agenda}
          </Head>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {lead && (
              <A href={postHref(lang, lead)} className="group col-span-2 flex flex-col border border-line bg-bg-2 sm:row-span-2">
                <div className="aspect-[16/10] overflow-hidden bg-bg-3">
                  <Cover media={lead.cover} className="h-full w-full" sizes="(min-width:1024px) 320px, 90vw" />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <Kicker lang={lang} post={lead} />
                  <h3 className="mt-2 font-display text-[22px] leading-[1.15] text-head decoration-accent decoration-2 underline-offset-4 group-hover:underline">{lead.t.title}</h3>
                  <p className="mt-auto pt-3 font-ui text-[12px] text-muted">
                    {fmtDate(lang, lead.publishedAt, "short")} · {lead.readMin} {d.common.minRead}
                  </p>
                </div>
              </A>
            )}
            {column && (
              <A href={postHref(lang, column)} className="group col-span-2 flex gap-3.5 border border-line bg-bg-2 p-4">
                <img src={column.author.avatar} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-full object-cover grayscale" />
                <div className="min-w-0">
                  <p className={label}>{m.latestColumn}</p>
                  <h3 className="mt-1.5 line-clamp-3 font-display text-[18px] leading-[1.2] text-head decoration-accent underline-offset-4 group-hover:underline">{column.t.title}</h3>
                </div>
              </A>
            )}
            {report && (
              <A href={postHref(lang, report)} className="group flex flex-col border border-line bg-bg-3 p-4">
                <p className={label}>{m.latestReport}</p>
                <h3 className="mt-2 line-clamp-4 font-display text-[16px] leading-[1.2] text-head group-hover:underline">{report.t.title}</h3>
                <span className="mt-auto pt-3 font-label text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
                  {d.typePlural.rapor} {arrow}
                </span>
              </A>
            )}
            {foreign && (
              <A href={postHref(lang, foreign)} className="group flex flex-col bg-[#0f2440] p-4 text-white">
                <p className="font-[family-name:var(--f-fsc),var(--f-plexar),sans-serif] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ff6b72]">{d.foreign.title}</p>
                <h3 className="mt-2 line-clamp-4 font-[family-name:var(--f-lcd),var(--f-naskh),serif] text-[17px] leading-[1.2] group-hover:underline">{foreign.t.title}</h3>
                <span className="mt-auto pt-3 font-[family-name:var(--f-ws),var(--f-plexar),sans-serif] text-[11.5px] text-white/60">{fmtDate(lang, foreign.publishedAt, "short")}</span>
              </A>
            )}
            {topics.length > 0 && (
              <div className="col-span-2 border border-line p-4 sm:col-span-4">
                <p className={label}>{m.topics}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5 font-ui text-[13px]">
                  {topics.map((t) => (
                    <li key={t.slug}>
                      <A href={href(lang, "tag", t.slug)} className="block border border-line-2 px-2.5 py-1 text-fg-2 transition-colors duration-150 hover:border-invert hover:bg-invert hover:text-invert-fg">
                        {t.name}
                      </A>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Kimdir + Arşiv */}
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-1 lg:content-start">
          {author && (
            <A href={href(lang, "about")} className="group flex flex-col border border-line bg-bg-2">
              <div className="aspect-[16/10] overflow-hidden bg-bg-3">
                <img src={author.avatar} alt={author.name} loading="lazy" className="h-full w-full object-cover object-top grayscale" />
              </div>
              <div className="p-4">
                <p className={label}>{m.about}</p>
                <p className="mt-1.5 font-display text-[22px] leading-tight text-head">{author.name}</p>
                <p className="mt-1 font-ui text-[13px] text-fg-3">{author.role[lang]}</p>
                <span className="mt-3 inline-block font-label text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                  {d.nav.about} {arrow}
                </span>
              </div>
            </A>
          )}
          <div className="border border-line p-4">
            <p className={label}>{m.archive}</p>
            <ul className="mt-3 grid grid-cols-3 gap-1.5 font-mono text-[13px]">
              {years.map((y) => (
                <li key={y}>
                  <A href={href(lang, "archive", y)} className="block border border-line-2 py-1.5 text-center transition-colors duration-150 hover:border-invert hover:bg-invert hover:text-invert-fg">
                    {y}
                  </A>
                </li>
              ))}
            </ul>
            <A href={href(lang, "archive")} className="group mt-3 inline-block font-label text-[11.5px] font-semibold uppercase tracking-[0.1em] text-fg-2 hover:text-fg">
              {m.archiveAll} {arrow}
            </A>
          </div>
        </div>
      </div>

      {/* Alt bant */}
      <div className="mt-10 flex flex-col gap-3 lg:flex-row">
        <HideForSubscribers lang={lang}>
          <div className="flex flex-col justify-between gap-6 bg-accent p-6 text-accent-fg sm:flex-row sm:items-end lg:flex-[2] lg:p-8">
            <div className="max-w-[46ch]">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-80">{m.ctaKicker}</p>
              <p className="mt-3 font-display text-[30px] italic leading-[1.05] lg:text-[38px]">{m.ctaTitle}</p>
              <p className="mt-3 font-ui text-[14.5px] leading-[1.55] opacity-90">{m.ctaText}</p>
            </div>
            <A
              href={href(lang, "subscribe")}
              className="group shrink-0 self-start bg-bg px-5 py-3 font-label text-[12.5px] font-semibold uppercase tracking-[0.1em] text-fg transition-opacity duration-150 hover:opacity-90 sm:self-end"
            >
              {m.ctaBtn} {arrow}
            </A>
          </div>
        </HideForSubscribers>
        <div className="border border-line p-6 lg:flex-1">
          <p className={label}>{m.follow}</p>
          <ul className="mt-3 font-ui text-[15px]">
            {social.map((s) => (
              <li key={s.label}>
                <A href={s.to} target="_blank" rel="noopener noreferrer me" className="group flex items-center justify-between border-b border-line py-2 hover:text-accent">
                  {s.label} <span aria-hidden>↗</span>
                </A>
              </li>
            ))}
            <li>
              <A href={`${lang === "tr" ? "" : `/${lang}`}/rss.xml`} className="group flex items-center justify-between border-b border-line py-2 hover:text-accent">
                {m.rss} <span aria-hidden>↗</span>
              </A>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
