// Alt sitemap'ler:
//  /sitemaps/sayfalar.xml  → sabit sayfalar, kategoriler, etiketler (her dil + hreflang)
//  /sitemaps/haberler.xml  → Google News sitemap (son 48 saat)
//  /sitemaps/YYYY-MM.xml   → o ay yayımlanan tüm yazılar (her dil + hreflang + kapak görseli)
import { locales } from "@/i18n/config";
import { LEGAL_DOCS, LEGAL_SLUG } from "@/lib/legal";
import { getDict } from "@/i18n/dict";
import { getCategories, getTags, listPosts, repo } from "@/lib/data";
import { monthKey, postUrl, staticUrls, urlEntry, xml, xmlHeaders } from "@/lib/feeds";
import { abs, postHref } from "@/lib/site";
import { href } from "@/i18n/routes";
import type { RouteKey } from "@/i18n/routes";

export const revalidate = 300;
export const generateStaticParams = () => [{ name: "sayfalar.xml" }, { name: "haberler.xml" }];

const NS = `xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"`;
const wrap = (inner: string, extraNs = "") => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${NS}${extraNs}>\n${inner}\n</urlset>`;
const notFound = () => new Response("Not found", { status: 404 });

export async function GET(_: Request, ctx: RouteContext<"/sitemaps/[name]">) {
  const { name } = await ctx.params;

  if (name === "sayfalar.xml") {
    const keys: (RouteKey | undefined)[] = [undefined, "news", "columns", "reports", "foreign", "archive", "about", "imprint", "subscribe", "contact"];
    const [cats, tags] = await Promise.all([getCategories(), getTags()]);
    const parts = keys.map((k) => urlEntry(staticUrls(k)));
    for (const c of cats) parts.push(urlEntry(Object.fromEntries(locales.map((l) => [l, abs(href(l, "category", c.slug[l]))]))));
    for (const t of tags) parts.push(urlEntry(staticUrls("tag", t.slug)));
    for (const doc of LEGAL_DOCS) parts.push(urlEntry(Object.fromEntries(locales.map((l) => [l, abs(href(l, "legal", LEGAL_SLUG[doc][l]))]))));
    return new Response(wrap(parts.join("\n")), { headers: xmlHeaders() });
  }

  if (name === "haberler.xml") {
    const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
    const parts: string[] = [];
    for (const lang of locales) {
      const posts = await listPosts(lang, { from: since, limit: 1000 });
      const pubName = getDict(lang).siteName;
      for (const p of posts)
        parts.push(
          `<url><loc>${xml(abs(postHref(lang, p)))}</loc><news:news><news:publication><news:name>${xml(pubName)}</news:name><news:language>${lang}</news:language></news:publication><news:publication_date>${p.publishedAt}</news:publication_date><news:title>${xml(p.t.title)}</news:title></news:news></url>`,
        );
    }
    return new Response(wrap(parts.join("\n"), ` xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"`), { headers: xmlHeaders() });
  }

  const m = /^(\d{4})-(\d{2})\.xml$/.exec(name);
  if (!m) return notFound();
  const key = `${m[1]}-${m[2]}`;
  const posts = (await repo().allPublished()).filter((p) => monthKey(p.publishedAt) === key);
  if (!posts.length) return notFound();
  const parts = posts.map((p) => {
    const urls = Object.fromEntries(locales.map((l) => [l, postUrl(l, p)]).filter(([, u]) => u));
    return urlEntry(urls, { lastmod: p.updatedAt > p.publishedAt ? p.updatedAt : p.publishedAt });
  });
  return new Response(wrap(parts.join("\n")), { headers: xmlHeaders() });
}
