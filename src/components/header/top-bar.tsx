"use client";
// Başlığın üstündeki ince şerit: tarih · kayan piyasa şeridi · hava durumu. Yapışkan değildir (kaydırınca gider),
// yüksekliği sabittir (veri gelmeden de) → sayfa kaymaz.
import { useSyncExternalStore } from "react";
import { localeMeta, type Locale } from "@/i18n/config";
import { MarketTicker } from "./market-ticker";
import { Weather } from "./weather";

const noop = () => () => {};

function Today({ lang }: { lang: Locale }) {
  // Tarih tarayıcıda çizilir (ISR önbelleğindeki sayfada gün dönümünde eski tarih kalmasın).
  const now = useSyncExternalStore(noop, () => Math.floor(Date.now() / 60_000), () => 0);
  if (!now) return <span className="sk inline-block h-2.5 w-36" />;
  const loc = localeMeta[lang].hreflang === "ar" ? "ar-u-nu-latn" : localeMeta[lang].hreflang;
  return (
    <time dateTime={new Date(now * 60_000).toISOString().slice(0, 10)} className="whitespace-nowrap">
      {new Date(now * 60_000).toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "Europe/Istanbul" })}
    </time>
  );
}

export function TopBar({ lang, foreign = false }: { lang: Locale; foreign?: boolean }) {
  return (
    <div className={`border-b text-[12.5px] ${foreign ? "t-topbar-foreign border-white/10 bg-[#0a1a30] text-white" : "border-line bg-bg-3 text-fg-2"}`}>
      <div className="mx-auto flex h-9 max-w-[1320px] items-center gap-3 px-5 lg:px-8">
        <p className="hidden shrink-0 pe-1 font-ui lg:block">
          <Today lang={lang} />
        </p>
        <span aria-hidden className={`hidden h-4 w-px shrink-0 lg:block ${foreign ? "bg-white/15" : "bg-line-2"}`} />
        <MarketTicker lang={lang} />
        <span aria-hidden className={`h-4 w-px shrink-0 ${foreign ? "bg-white/15" : "bg-line-2"}`} />
        <div className="shrink-0">
          <Weather lang={lang} foreign={foreign} />
        </div>
      </div>
    </div>
  );
}
