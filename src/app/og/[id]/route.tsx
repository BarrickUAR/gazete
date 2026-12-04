// Paylaşım kartı (Open Graph / X / Instagram). /og/<yazı id>?lang=tr  ·  /og/site?lang=en
// ?f=ig → 1080×1350 (Instagram dikey kart). Tema: Dış Haberler (foreign) → T8 lacivert-krem; diğerleri T2 koyu.
import type React from "react";
import { ImageResponse } from "next/og";
import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { repo } from "@/lib/data";
import { localize } from "@/lib/data/localize";

const Id = z.string().min(1).max(80).regex(/^[\w-]+$/);
const TYPE: Record<Locale, Record<string, string>> = {
  tr: { haber: "Haber", kose: "Köşe Yazısı", rapor: "Rapor" },
  en: { haber: "News", kose: "Column", rapor: "Report" },
  ar: { haber: "خبر", kose: "مقال", rapor: "تقرير" },
};

/**
 * Google Fonts'tan TTF. Latin yazılarda yalnız gereken karakterlerin alt kümesi (`text=`) indirilir.
 * Arapçada tam dosya gerekir: alt kümede bağlamsal harf biçimleri (GSUB) eksik kalınca satori çöküyor.
 * Başarısızsa null → varsayılan font.
 */
async function font(family: string, weight: number, text: string | null): Promise<ArrayBuffer | null> {
  try {
    const subset = text ? `&text=${encodeURIComponent(text)}` : "";
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}${subset}`)).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const r = await fetch(src);
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request, ctx: RouteContext<"/og/[id]">) {
  const { id: raw } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const q = sp.get("lang") ?? "tr";
  const lang: Locale = isLocale(q) ? q : "tr";
  const ig = sp.get("f") === "ig";
  const d = getDict(lang);
  const rtl = lang === "ar";

  let kicker = d.tagline;
  let title = d.siteName;
  let meta = "";
  let foreign = false;
  if (raw !== "site") {
    const id = Id.safeParse(raw);
    const post = id.success ? await repo().byId(id.data) : null;
    const lp = post ? localize(post, lang) ?? localize(post, "tr") : null;
    if (!lp) return new Response("Not found", { status: 404 });
    foreign = lp.category.theme === "foreign";
    kicker = `${TYPE[lang][lp.type]} · ${lp.category.name[lang]}`;
    title = lp.t.title;
    meta = new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : lang === "ar" ? "ar" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(lp.publishedAt));
  }

  const W = 1200;
  const H = ig ? 1500 : 630;
  const size = ig ? { width: 1080, height: 1350 } : { width: W, height: H };
  const scale = ig ? 1080 / 1200 : 1;
  const c = foreign
    ? { bg: "#13284a", fg: "#f7f4ee", muted: "#b9c3d4", accent: "#c4262e", rule: "#2b4470" }
    : { bg: "#0c0c0b", fg: "#f3f1ea", muted: "#a19e95", accent: "#e2402f", rule: "#2a2925" };

  const allText = `${kicker}${title}${meta}${d.siteName}${d.tagline}ÇetinerÇetin0123456789·`;
  // Not: Noto Naskh/Sans Arabic, satori'nin desteklemediği GSUB (lookupType 5/format 3) kullanıyor → Arapçada Plex Arabic.
  const headFamily = rtl ? "IBM Plex Sans Arabic" : foreign ? "Libre Caslon Text" : "Bodoni Moda";
  const uiFamily = rtl ? "IBM Plex Sans Arabic" : "IBM Plex Sans";
  const [head, ui] = await Promise.all([font(headFamily, 700, rtl ? null : allText), font(uiFamily, 600, rtl ? null : allText)]);
  const fonts = [
    ...(head ? [{ name: "Head", data: head, weight: 700 as const, style: "normal" as const }] : []),
    ...(ui ? [{ name: "UI", data: ui, weight: 600 as const, style: "normal" as const }] : []),
  ];

  const tlen = title.length;
  const tsize = (ig ? (tlen > 90 ? 78 : tlen > 55 ? 92 : 108) : tlen > 100 ? 52 : tlen > 60 ? 62 : 74);

  // satori metni her zaman soldan sağa dizer; Arapçada kelimeler ayrı kutulara bölünüp row-reverse ile sağdan dizilir.
  // (satori Arapça kelimeyi şekillendirmeden ölçtüğü için kutular zaten geniş; ek boşluk küçük tutulur.)
  const row = rtl ? ("row-reverse" as const) : ("row" as const);
  const T = ({ text, gap, style }: { text: string; gap: number; style: React.CSSProperties }) =>
    rtl ? (
      <div style={{ display: "flex", flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "flex-start", ...style }}>
        {text.split(/\s+/).filter(Boolean).map((w, i) => (
          <div key={i} style={{ display: "flex", flexGrow: 0, flexShrink: 0, marginLeft: gap }}>
            {w}
          </div>
        ))}
      </div>
    ) : (
      <div style={{ display: "flex", ...style }}>{text}</div>
    );

  const render = (withFonts: boolean) => new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: c.bg,
          color: c.fg,
          padding: `${64 * scale}px ${72 * scale}px`,
          fontFamily: "UI",
        }}
      >
        <div style={{ display: "flex", flexDirection: row, alignItems: "center", justifyContent: "space-between", borderBottom: `2px solid ${c.rule}`, paddingBottom: 24 * scale }}>
          <div style={{ display: "flex", flexDirection: row, alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 64 * scale, height: 64 * scale, background: c.accent, color: "#fff", fontFamily: "Head", fontSize: 30 * scale }}>ÇÇ</div>
            <div style={{ display: "flex", fontFamily: "Head", fontSize: 34 * scale, letterSpacing: rtl ? 0 : -0.5 }}>Çetiner Çetin</div>
          </div>
          {meta && <T text={meta} gap={3 * scale} style={{ fontSize: 24 * scale, color: c.muted }} />}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: rtl ? "flex-end" : "flex-start", gap: 28 * scale }}>
          <T text={kicker} gap={3 * scale} style={{ fontSize: 24 * scale, color: c.accent, textTransform: rtl ? "none" : "uppercase", letterSpacing: rtl ? 0 : 2.5 }} />
          <T text={title} gap={tsize * scale * 0.06} style={{ fontFamily: "Head", fontSize: tsize * scale, lineHeight: rtl ? 1.45 : 1.08, letterSpacing: rtl ? 0 : -1 }} />
        </div>
        <div style={{ display: "flex", flexDirection: row, justifyContent: "space-between", alignItems: "center", fontSize: 22 * scale, color: c.muted }}>
          <T text={d.tagline} gap={3 * scale} style={{}} />
          <div style={{ display: "flex", width: 120 * scale, height: 6 * scale, background: c.accent }} />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: withFonts && fonts.length ? fonts : undefined,
    },
  );

  const headers = { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" };
  try {
    return new Response(await render(true).arrayBuffer(), { headers });
  } catch (e) {
    console.error("og: font ile çizilemedi", raw, lang, e instanceof Error ? e.message : e);
    // Font ayrıştırılamazsa kart varsayılan fontla yine üretilir (kırık yanıt yerine).
    return new Response(await render(false).arrayBuffer(), { headers });
  }
}
