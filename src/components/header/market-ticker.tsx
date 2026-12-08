"use client";
// Kayan piyasa şeridi: döviz, altın, BIST 100, Brent, Bitcoin. Veri /api/piyasa'dan (sunucuda 2 dk önbellekli),
// sekme açıkken 2 dakikada bir tazelenir. Fareyle üzerine gelince ya da klavyeyle odaklanınca durur;
// "hareketi azalt" ayarında kaymaz, yatay kaydırılabilir liste olur. Rakamlar her dilde soldan sağa okunur.
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import { localeMeta } from "@/i18n/config";
import { MARKETS, MARKET_ORDER, type MarketPayload, type MarketQuote } from "@/lib/markets";

const REFRESH = 120_000;
const T: Record<Locale, { label: string; updated: string; unavailable: string }> = {
  tr: { label: "Piyasalar", updated: "Güncelleme", unavailable: "Piyasa verisi şu an alınamıyor" },
  en: { label: "Markets", updated: "Updated", unavailable: "Market data is unavailable right now" },
  ar: { label: "الأسواق", updated: "آخر تحديث", unavailable: "بيانات الأسواق غير متاحة حاليًا" },
};

function Quote({ q, lang, nf }: { q: MarketQuote; lang: Locale; nf: (n: number, d: number) => string }) {
  const def = MARKETS[q.id];
  const dir = q.change == null || Math.abs(q.change) < 0.005 ? 0 : q.change > 0 ? 1 : -1;
  return (
    <li className="flex shrink-0 items-center gap-2 border-e border-line px-4 py-1.5 font-ui text-[12.5px] leading-none">
      <span className="font-ui text-[12px] font-medium text-muted">{def.label[lang]}</span>
      <span className="font-medium tabular-nums text-fg">
        {def.prefix}
        {nf(q.value, def.digits)}
      </span>
      {q.change != null && (
        <span className={`flex items-center gap-0.5 tabular-nums ${dir > 0 ? "text-up" : dir < 0 ? "text-down" : "text-muted"}`}>
          <svg viewBox="0 0 10 10" className={`h-2 w-2 ${dir < 0 ? "rotate-180" : ""} ${dir === 0 ? "hidden" : ""}`} aria-hidden>
            <path d="M5 1.5 9 8H1Z" fill="currentColor" />
          </svg>
          <span className="sr-only">{dir > 0 ? "+" : dir < 0 ? "−" : ""}</span>%{nf(Math.abs(q.change), 2)}
        </span>
      )}
    </li>
  );
}

export function MarketTicker({ lang }: { lang: Locale }) {
  const [data, setData] = useState<MarketPayload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const r = await fetch("/api/piyasa");
        const j = (await r.json()) as MarketPayload;
        if (!alive) return;
        if (j.items?.length) {
          setData(j);
          setFailed(false);
        } else setFailed(true);
      } catch {
        if (alive) setFailed(true);
      }
    };
    load();
    const t = setInterval(load, REFRESH);
    const vis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", vis);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  const fmt = new Intl.NumberFormat(localeMeta[lang].hreflang === "ar" ? "ar-u-nu-latn" : localeMeta[lang].hreflang);
  const nf = (n: number, d: number) => new Intl.NumberFormat(fmt.resolvedOptions().locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const items = data ? MARKET_ORDER.map((id) => data.items.find((q) => q.id === id)).filter((q): q is MarketQuote => !!q) : [];
  const at = data ? new Date(data.at).toLocaleTimeString(fmt.resolvedOptions().locale, { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <section aria-label={T[lang].label} className="ticker relative min-w-0 flex-1 overflow-hidden" dir="ltr">
      {!data ? (
        failed ? (
          <p className="px-4 py-1.5 font-ui text-[12px] text-muted">{T[lang].unavailable}</p>
        ) : (
          // İlk yüklemede aynı yükseklikte iskelet → şerit yerine oturunca sayfa kaymaz
          <ul aria-hidden className="flex">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex shrink-0 items-center gap-2 border-e border-line px-4 py-[7px]">
                <span className="sk h-2.5 w-12" />
                <span className="sk h-2.5 w-14" />
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          <p className="sr-only">
            {T[lang].updated}: {at}
          </p>
          {/* Liste iki kez çizilir; parça kendi genişliğinin yarısı kadar kayar → kesintisiz döngü. İkinci kopya ekran okuyucudan gizli. */}
          <div className="ticker-track" style={{ ["--ticker-dur" as string]: `${Math.max(30, items.length * 6)}s` }}>
            <ul className="flex">
              {items.map((q) => (
                <Quote key={q.id} q={q} lang={lang} nf={nf} />
              ))}
            </ul>
            <ul className="ticker-copy flex" aria-hidden>
              {items.map((q) => (
                <Quote key={q.id} q={q} lang={lang} nf={nf} />
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
