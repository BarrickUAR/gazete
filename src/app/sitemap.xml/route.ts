// Sitemap dizini: sabit sayfalar + Google News (son 48 saat) + aylık yazı sitemap'leri (arşiv dahil).
import { repo } from "@/lib/data";
import { monthKey, xml, xmlHeaders } from "@/lib/feeds";
import { abs } from "@/lib/site";

export const revalidate = 300;

export async function GET() {
  const all = await repo().allPublished();
  const months = new Map<string, string>();
  for (const p of all) {
    const k = monthKey(p.publishedAt);
    const last = p.updatedAt > p.publishedAt ? p.updatedAt : p.publishedAt;
    if (!months.has(k) || months.get(k)! < last) months.set(k, last);
  }
  const newest = all[0]?.updatedAt;
  const entries = [
    { loc: abs("/sitemaps/sayfalar.xml"), lastmod: newest },
    { loc: abs("/sitemaps/haberler.xml"), lastmod: newest },
    ...[...months.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([k, last]) => ({ loc: abs(`/sitemaps/${k}.xml`), lastmod: last })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `<sitemap><loc>${xml(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}</sitemap>`).join("\n")}
</sitemapindex>`;
  return new Response(body, { headers: xmlHeaders() });
}
