// Dil başına RSS 2.0 akışı: /rss.xml (TR), /en/rss.xml, /ar/rss.xml. Kilitli yazılarda yalnız özet yayımlanır.
import { notFound } from "next/navigation";
import { isLocale, localeMeta, locales } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { listPosts } from "@/lib/data";
import { xml, xmlHeaders } from "@/lib/feeds";
import { abs, postHref } from "@/lib/site";

export const revalidate = 300;
export const dynamicParams = false;
export const generateStaticParams = () => locales.map((lang) => ({ lang }));

export async function GET(_: Request, ctx: RouteContext<"/[lang]/rss.xml">) {
  const { lang } = await ctx.params;
  if (!isLocale(lang)) notFound();
  const d = getDict(lang);
  const posts = await listPosts(lang, { limit: 50 });
  const self = abs(`${lang === "tr" ? "" : `/${lang}`}/rss.xml`);
  const items = posts
    .map((p) => {
      const url = abs(postHref(lang, p));
      const img = p.cover ? `<enclosure url="${xml(abs(p.cover.url))}" type="image/${/\.png$/i.test(p.cover.url) ? "png" : /\.webp$/i.test(p.cover.url) ? "webp" : "jpeg"}" length="0"/>` : "";
      return `<item>
<title>${xml(p.t.title)}</title>
<link>${xml(url)}</link>
<guid isPermaLink="false">${xml(p.id)}</guid>
<pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>
<dc:creator>${xml(p.author.name)}</dc:creator>
<category>${xml(p.category.name[lang])}</category>
<description>${xml(p.t.dek)}</description>${img}
</item>`;
    })
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${xml(d.siteName)}</title>
<link>${xml(abs(href(lang)))}</link>
<description>${xml(d.tagline)}</description>
<language>${localeMeta[lang].hreflang.toLowerCase()}</language>
<atom:link href="${xml(self)}" rel="self" type="application/rss+xml"/>
<lastBuildDate>${new Date(posts[0]?.publishedAt ?? Date.now()).toUTCString()}</lastBuildDate>
<image><url>${xml(abs("/icon.svg"))}</url><title>${xml(d.siteName)}</title><link>${xml(abs(href(lang)))}</link></image>
${items}
</channel>
</rss>`;
  return new Response(body, { headers: xmlHeaders("application/rss+xml") });
}
