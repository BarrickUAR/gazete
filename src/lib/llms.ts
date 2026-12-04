// llms.txt / llms-full.txt (GEO): yapay zekâ arama motorları için sitenin özeti ve son yazılar.
// Yalnız herkese açık metin yer alır; kilitli gövde (post_bodies_premium) asla eklenmez.
import { locales, localeMeta } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href, type RouteKey } from "@/i18n/routes";
import { getSettings, listPosts } from "@/lib/data";
import { plainText } from "@/lib/data/localize";
import { AUTHOR_SAMEAS } from "@/lib/seo";
import { abs, postHref, SITE_URL } from "@/lib/site";

const sections = ["news", "columns", "reports", "foreign", "archive", "about", "imprint", "subscribe"] as const satisfies readonly RouteKey[];
const TYPE = { haber: "haber", kose: "köşe yazısı", rapor: "rapor" } as const;

export async function buildLlms(full: boolean) {
  const tr = getDict("tr");
  const settings = await getSettings();
  const out: string[] = [];
  out.push(`# ${tr.siteName}`, "");
  out.push(`> ${tr.tagline}. Gazeteci Çetiner Çetin'in haber, köşe yazısı ve raporlarını yayımlayan bağımsız haber sitesi. Diller: Türkçe (kök), İngilizce (/en), Arapça (/ar).`, "");
  out.push(
    "Haberler herkese açıktır. Köşe yazıları ve raporların devamı abonelere özeldir; bu dosyada yalnız herkese açık özet ve giriş bölümleri yer alır.",
    "Alıntı yaparken yazının bağlantısını ve yayım tarihini belirtin.",
    "",
  );
  out.push("## Bölümler", "");
  for (const k of sections) out.push(`- [${tr.nav[k]}](${abs(href("tr", k))})`);
  out.push(`- [RSS](${SITE_URL}/rss.xml) · [Sitemap](${SITE_URL}/sitemap.xml)`, "");
  out.push("## Yazar", "", `- [Kimdir](${abs(href("tr", "about"))})`, ...AUTHOR_SAMEAS.map((u) => `- ${u}`));
  const social = Object.values(settings.social).filter(Boolean);
  for (const s of social) out.push(`- ${s}`);
  out.push("");

  for (const lang of locales) {
    const posts = await listPosts(lang, { limit: full ? 100 : 25 });
    if (!posts.length) continue;
    out.push(`## ${full ? "Yazılar" : "Son yazılar"} (${localeMeta[lang].label})`, "");
    for (const p of posts) {
      const url = abs(postHref(lang, p));
      const date = p.publishedAt.slice(0, 10);
      const tag = `${TYPE[p.type]}${p.isPremium ? ", abone" : ""}`;
      if (!full) {
        out.push(`- [${p.t.title}](${url}) (${date}, ${tag}): ${p.t.dek}`);
        continue;
      }
      out.push(`### ${p.t.title}`, "", `- URL: ${url}`, `- Tarih: ${date}`, `- Tür: ${tag}`, `- Kategori: ${p.category.name[lang]}`, `- Yazar: ${p.author.name}`);
      if (p.sourceUrl) out.push(`- İlk yayım: ${p.sourceUrl}`);
      out.push("", p.t.dek, "");
      const body = plainText(p.t.body).trim();
      if (body) out.push(body, "");
    }
    out.push("");
  }
  return out.join("\n");
}

export const textHeaders = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600" };
