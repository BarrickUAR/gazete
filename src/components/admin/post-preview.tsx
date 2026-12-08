"use client";
// Canlı yazı önizlemesi: kaydetmeden, yazarken sitedeki görünüm (tema, yazı tipleri, açık/koyu, cihaz genişliği),
// okur/abone gözüyle kilitli bölüm, Google sonuç ve sosyal paylaşım kartı. Sitenin RichText'i ile çizilir.
import { Lock, Monitor, Moon, Smartphone, Sun, Tablet } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { RichText } from "@/components/rich-text";
import { localeMeta, type Locale } from "@/i18n/config";
import { plainText, readMinutes } from "@/lib/data/localize";
import type { PostType, RichDoc } from "@/lib/types";
import { SITE_HOST } from "./preview-consts";

export type PreviewTx = { title: string; dek: string; kicker: string; place: string; slug: string; body: RichDoc; premium: RichDoc | null; seoTitle: string; seoDesc: string };
export type PreviewProps = {
  lang: Locale;
  type: PostType;
  tx: PreviewTx;
  isPremium: boolean;
  category: { name: string; theme: string } | null;
  cover: { url: string; alt: string; caption?: string | null; credit?: string | null } | null;
  tags: string[];
  author: string;
  date: string | null;
};
export type Device = "desktop" | "tablet" | "phone";
export type PvTheme = "light" | "dark";

const TYPE: Record<Locale, Record<PostType, string>> = {
  tr: { haber: "Haber", kose: "Köşe yazısı", rapor: "Rapor" },
  en: { haber: "News", kose: "Column", rapor: "Report" },
  ar: { haber: "خبر", kose: "مقال", rapor: "تقرير" },
};
const PREMIUM: Record<Locale, string> = { tr: "Abonelere özel", en: "Subscribers only", ar: "للمشتركين" };
const MIN: Record<Locale, string> = { tr: "dk okuma", en: "min read", ar: "دقائق" };
const ROUTE: Record<PostType, string> = { haber: "haber", kose: "kose-yazisi", rapor: "rapor" };

// Bilgisayar: sitedeki yazı sayfasının ana sütunu (1320px kapsayıcıda 8/12 sütun ≈ 820px; yan sütun önizlemede yok).
const W: Record<Device, number> = { desktop: 820, tablet: 768, phone: 390 };

function Seg<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { v: T; text: string; Icon?: typeof Sun }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line-2 bg-bg-2 p-0.5">
      {items.map(({ v, text, Icon }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[14.5px] font-medium transition-colors duration-150 ${value === v ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}
        >
          {Icon && <Icon aria-hidden className="h-4 w-4" />}
          {text}
        </button>
      ))}
    </div>
  );
}

export function PreviewControls({
  device,
  setDevice,
  theme,
  setTheme,
  reader,
  setReader,
  showReader,
}: {
  device: Device;
  setDevice: (d: Device) => void;
  theme: PvTheme;
  setTheme: (t: PvTheme) => void;
  reader: "sub" | "guest";
  setReader: (r: "sub" | "guest") => void;
  showReader: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Seg
        label="Cihaz"
        value={device}
        onChange={setDevice}
        items={[
          { v: "desktop", text: "Bilgisayar", Icon: Monitor },
          { v: "tablet", text: "Tablet", Icon: Tablet },
          { v: "phone", text: "Telefon", Icon: Smartphone },
        ]}
      />
      <Seg
        label="Tema"
        value={theme}
        onChange={setTheme}
        items={[
          { v: "light", text: "Açık", Icon: Sun },
          { v: "dark", text: "Koyu", Icon: Moon },
        ]}
      />
      {showReader && (
        <Seg
          label="Kimin gözüyle"
          value={reader}
          onChange={setReader}
          items={[
            { v: "sub", text: "Abone" },
            { v: "guest", text: "Okur", Icon: Lock },
          ]}
        />
      )}
    </div>
  );
}

const fmtDate = (iso: string | null, lang: Locale) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(iso ? new Date(iso) : new Date());

/** Sitedeki yazı sayfasının sadeleştirilmiş, birebir tipografili kopyası. */
export function ArticlePreview({ p, device, theme, reader }: { p: PreviewProps; device: Device; theme: PvTheme; reader: "sub" | "guest" }) {
  const foreign = p.category?.theme === "foreign";
  const dir = localeMeta[p.lang].dir;
  const narrow = device === "phone";
  const words = readMinutes(plainText(p.tx.body), plainText(p.tx.premium));
  const place = p.tx.place || p.tx.kicker || p.category?.name || "";
  const empty = !p.tx.title && !plainText(p.tx.body);
  // Önizleme her zaman cihazın gerçek genişliğinde çizilir; alan dar kalırsa (yan yana görünüm) orantılı küçültülür.
  // Böylece "Bilgisayar" seçiliyken dar sütunda da sayfanın gerçek dizgisi görünür, satırlar yapay biçimde kırılmaz.
  const boxRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState<number | null>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAvail(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const w = W[device];
  // Metin okunaklı kalsın diye en fazla %80'e küçültülür; alan daha darsa sayfa dar bir tarayıcıdaki gibi yeniden dizilir.
  const MIN_ZOOM = 0.8;
  const drawW = avail && avail < w * MIN_ZOOM ? Math.max(W.phone, Math.floor(avail / MIN_ZOOM)) : w;
  const zoom = avail && avail < drawW ? avail / drawW : 1;
  return (
    <div ref={boxRef} className="w-full">
      {zoom < 1 && (
        <p className="mb-2 text-end text-[13px] text-muted tnum">
          {device === "desktop" ? "Bilgisayar" : device === "tablet" ? "Tablet" : "Telefon"} görünümü · %{Math.round(zoom * 100)} küçültülmüş
        </p>
      )}
      <div className="mx-auto overflow-hidden rounded-xl border border-line-2 shadow-sm" style={{ width: drawW, zoom }}>
      <div className="flex items-center gap-2 border-b border-line bg-bg-3 px-3 py-2 text-[13px] text-muted">
        <span aria-hidden className="flex gap-1">
          <i className="h-2.5 w-2.5 rounded-full bg-line-2" />
          <i className="h-2.5 w-2.5 rounded-full bg-line-2" />
          <i className="h-2.5 w-2.5 rounded-full bg-line-2" />
        </span>
        <span className="min-w-0 truncate" dir="ltr">
          {SITE_HOST}
          {p.lang === "tr" ? "" : `/${p.lang}`}/{ROUTE[p.type]}/{p.tx.slug || "…"}
        </span>
      </div>
      <div className={foreign ? "t-foreign" : "t-default"} data-pv={theme}>
        <article dir={dir} lang={p.lang} className="bg-bg font-body text-fg">
          {p.cover && (
            <figure>
              <img src={p.cover.url} alt={p.cover.alt} className={`w-full object-cover ${narrow ? "h-[220px]" : "h-[340px]"} ${!foreign && p.type !== "haber" ? "grayscale" : ""}`} />
              {(p.cover.caption || p.cover.credit) && (
                <figcaption className="flex justify-between gap-4 px-5 pt-2 font-mono text-[11px] text-muted">
                  <span>{p.cover.caption}</span>
                  <span className="shrink-0">{p.cover.credit}</span>
                </figcaption>
              )}
            </figure>
          )}
          <div className={narrow ? "px-5 pb-10 pt-6" : "px-10 pb-14 pt-9"}>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.12em]">
              <span className="text-accent">■ {TYPE[p.lang][p.type]}</span>
              {place && (
                <>
                  <span className="mx-3 text-line-2">/</span>
                  <span className="text-muted">{place}</span>
                </>
              )}
              {p.isPremium && <span className="ms-3 border border-accent px-1.5 py-px text-[10px] text-accent">{PREMIUM[p.lang]}</span>}
            </p>
            <h1
              className={`balance mt-4 font-display text-head ${foreign ? "font-normal" : "font-medium italic"} ${narrow ? "text-[34px] leading-[1.05]" : device === "tablet" ? "text-[36px] leading-[1.02]" : "text-[44px] leading-[1.0]"} tracking-[-0.02em]`}
            >
              {p.tx.title || <span className="text-muted">Başlık burada görünecek</span>}
            </h1>
            {p.tx.dek && <p className={`pretty mt-5 max-w-[62ch] leading-[1.6] text-fg-2 ${narrow ? "text-[17px]" : "text-[19px]"}`}>{p.tx.dek}</p>}
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-line py-4 font-ui text-[14px]">
              <span className="font-medium text-fg">{p.author}</span>
              <span className="text-muted">{fmtDate(p.date, p.lang)}</span>
              <span className="text-muted">
                {words} {MIN[p.lang]}
              </span>
            </div>
            <div className="mt-8 max-w-[68ch]">
              {empty ? (
                <p className="font-ui text-[16px] text-muted">Metni yazdıkça burada sitedeki haliyle görünecek.</p>
              ) : (
                <RichText doc={p.tx.body} className={p.type === "kose" ? "dropcap" : ""} />
              )}
              {p.isPremium &&
                (reader === "sub" ? (
                  <>
                    <div className="my-8 flex items-center gap-3 font-ui text-[13px] text-muted" aria-hidden>
                      <span className="h-px flex-1 bg-line-2" />
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5" /> Bundan sonrası yalnız abonelere görünür
                      </span>
                      <span className="h-px flex-1 bg-line-2" />
                    </div>
                    {plainText(p.tx.premium) ? (
                      <RichText doc={p.tx.premium} />
                    ) : (
                      <p className="font-ui text-[16px] text-muted">Abonelere özel bölüm henüz boş.</p>
                    )}
                  </>
                ) : (
                  <div className="mt-8 border border-line-2 bg-bg-2 p-6 font-ui">
                    <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-accent">
                      <Lock className="h-4 w-4" /> {PREMIUM[p.lang]}
                    </p>
                    <p className="mt-3 text-[18px] text-fg">Yazının devamı abonelere açık.</p>
                    <p className="mt-1 text-[15px] text-muted">Abone olmayan okur burada abonelik kutusunu görür.</p>
                  </div>
                ))}
              {p.tags.length > 0 && (
                <ul className="mt-10 flex flex-wrap gap-2 font-ui text-[13px]">
                  {p.tags.map((t) => (
                    <li key={t} className="border border-line-2 px-2.5 py-1 text-fg-3">
                      #{t}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </article>
      </div>
      </div>
    </div>
  );
}

function Box({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return (
    <div>
      <p className="mb-2 text-[14.5px] font-semibold text-fg-2">{title}</p>
      {children}
      {note && <p className="mt-1.5 text-[13.5px] text-muted">{note}</p>}
    </div>
  );
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/** Google arama sonucu ve sosyal medya kartı önizlemesi. */
export function SearchSocialPreview({ p }: { p: PreviewProps }) {
  const title = (p.tx.seoTitle || p.tx.title || "Başlık").trim();
  const desc = (p.tx.seoDesc || p.tx.dek || "Özet burada görünür.").trim();
  const path = `${p.lang === "tr" ? "" : `› ${p.lang} `}› ${ROUTE[p.type]} › ${p.tx.slug || "…"}`;
  return (
    <div className="grid gap-6">
      <Box title="Google’da böyle görünür" note={title.length > 60 ? "Başlık uzun; Google sonunu kesebilir (60 karakter önerilir)." : undefined}>
        <div className="rounded-xl border border-line bg-white p-4 font-[arial,sans-serif]" dir={localeMeta[p.lang].dir}>
          <p className="flex items-center gap-2 text-[14px] text-[#202124]">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#f1f3f4] text-[12px] font-bold text-[#1f5fbf]">ÇÇ</span>
            <span>
              <span className="block leading-tight">Çetiner Çetin</span>
              <span className="block text-[12px] leading-tight text-[#4d5156]" dir="ltr">
                {SITE_HOST} {path}
              </span>
            </span>
          </p>
          <p className="mt-2 text-[20px] leading-[1.3] text-[#1a0dab]">{cut(title, 62)}</p>
          <p className="mt-1 text-[14px] leading-[1.58] text-[#4d5156]">{cut(desc, 158)}</p>
        </div>
      </Box>
      <Box title="WhatsApp, X ve Facebook’ta paylaşınca">
        <div className="overflow-hidden rounded-xl border border-line bg-white" dir={localeMeta[p.lang].dir}>
          {p.cover ? (
            <img src={p.cover.url} alt="" className="aspect-[1.91/1] w-full object-cover" />
          ) : (
            <div className="grid aspect-[1.91/1] place-items-center bg-[#0f2440] px-6 text-center text-[20px] font-semibold leading-tight text-white">{cut(title, 90)}</div>
          )}
          <div className="border-t border-line px-4 py-3">
            <p className="text-[12.5px] uppercase text-[#65676b]" dir="ltr">
              {SITE_HOST}
            </p>
            <p className="mt-0.5 text-[16px] font-semibold leading-snug text-[#050505]">{cut(title, 88)}</p>
            <p className="mt-0.5 text-[14px] leading-snug text-[#65676b]">{cut(desc, 110)}</p>
          </div>
        </div>
        {!p.cover && <p className="mt-1.5 text-[13.5px] text-[#7a5200]">Kapak görseli seçerseniz paylaşımlarda görsel çıkar.</p>}
      </Box>
    </div>
  );
}
