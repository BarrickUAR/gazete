// RSS, sitemap ve llms.txt için ortak yardımcılar.
import { locales, localeMeta, type Locale } from "@/i18n/config";
import { href, type RouteKey } from "@/i18n/routes";
import { abs, typeRoute } from "./site";
import type { PostType } from "./types";

export const xml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export const xmlHeaders = (type = "application/xml") => ({
  "Content-Type": `${type}; charset=utf-8`,
  "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600",
});

export type Published = { id: string; type: PostType; updatedAt: string; publishedAt: string; slugs: Partial<Record<Locale, string>>; theme: string };

export const postUrl = (lang: Locale, p: Pick<Published, "type" | "slugs">) => {
  const slug = p.slugs[lang];
  return slug ? abs(href(lang, typeRoute[p.type], slug)) : null;
};

/** <url> girdisi + hreflang alternatifleri (x-default = Türkçe, yoksa ilk dil). */
export function urlEntry(urls: Partial<Record<Locale, string>>, o: { lastmod?: string; extra?: string } = {}) {
  const avail = locales.filter((l) => urls[l]);
  const xdef = urls.tr ?? urls[avail[0]];
  const links =
    avail.length > 1
      ? avail.map((l) => `<xhtml:link rel="alternate" hreflang="${localeMeta[l].hreflang}" href="${xml(urls[l]!)}"/>`).join("") +
        (xdef ? `<xhtml:link rel="alternate" hreflang="x-default" href="${xml(xdef)}"/>` : "")
      : "";
  return avail
    .map((l) => `<url><loc>${xml(urls[l]!)}</loc>${o.lastmod ? `<lastmod>${o.lastmod}</lastmod>` : ""}${links}${o.extra ?? ""}</url>`)
    .join("\n");
}

export const staticUrls = (key?: RouteKey, ...rest: (string | number)[]) =>
  Object.fromEntries(locales.map((l) => [l, abs(href(l, key, ...rest))])) as Record<Locale, string>;

export const monthKey = (iso: string) => iso.slice(0, 7); // YYYY-MM (UTC)
