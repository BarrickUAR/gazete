import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { getCategories, getCategoryBySlug, listPosts } from "@/lib/data";
import { pageMeta } from "@/lib/seo";
import { langFrom } from "@/lib/site";
import type { Category } from "@/lib/types";
import { LIST_LIMIT, ListPage } from "@/themes/list-page";
import { SectionChips } from "@/components/section-chips";
import { categoryHref, menuKeyFor } from "@/lib/menu";

export const revalidate = 300;

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  // Dış politika ana bölümü kendi vitrin sayfasındadır; alt bölümleri burada listelenir.
  return (await getCategories()).filter((c) => c.theme === "default" || c.parent).map((c) => ({ slug: c.slug[params.lang as Locale] }));
}

const alts = (c: Category) => Object.fromEntries(locales.map((l) => [l, href(l, "category", c.slug[l])]));

export async function generateMetadata({ params }: PageProps<"/[lang]/kategori/[slug]">): Promise<Metadata> {
  const lang = await langFrom(params);
  const c = await getCategoryBySlug(lang, (await params).slug);
  if (!c) return { title: getDict(lang).notFound.title };
  return pageMeta(lang, { title: c.name[lang], alternates: alts(c) });
}

export default async function Page({ params }: PageProps<"/[lang]/kategori/[slug]">) {
  const lang = await langFrom(params);
  const c = await getCategoryBySlug(lang, (await params).slug);
  if (!c) notFound();
  if (c.theme === "foreign" && !c.parent) permanentRedirect(href(lang, "foreign"));
  const d = getDict(lang);
  const all = await getCategories();
  const parent = c.parent ? (all.find((x) => x.id === c.parent) ?? null) : null;
  // Alt bölümü olan ana bölümde (ör. Siyaset'e alt başlık eklenirse) alt bölümlerin yazıları da listelenir.
  const kids = all.filter((x) => x.parent === c.id);
  const posts = kids.length
    ? (await Promise.all([c, ...kids].map((x) => listPosts(lang, { categoryId: x.id, limit: LIST_LIMIT }))))
        .flat()
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
        .slice(0, LIST_LIMIT)
    : await listPosts(lang, { categoryId: c.id, limit: LIST_LIMIT });
  const section = parent ?? c;
  return (
    <ListPage
      lang={lang}
      title={c.name[lang] || c.name.tr}
      kicker={parent ? parent.name[lang] || parent.name.tr : d.archive.category}
      active={menuKeyFor(c, all)}
      theme={section.theme}
      crumbs={parent ? [{ label: parent.name[lang] || parent.name.tr, to: categoryHref(lang, parent) }] : []}
      extra={<SectionChips lang={lang} parent={section} all={all} current={c.id} className="mt-8" />}
      alternates={alts(c)}
      posts={posts}
      archiveQuery={{ cat: c.slug[lang] }}
      selfPath={href(lang, "category", c.slug[lang])}
    />
  );
}
