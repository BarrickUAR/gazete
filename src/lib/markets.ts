// Piyasa şeridi (döviz, altın, borsa) — tanımlar istemci ve sunucuda ortak.
import type { Locale } from "@/i18n/config";

export type MarketId = "usd" | "eur" | "gbp" | "gram" | "ceyrek" | "bist" | "brent" | "ons" | "btc";
export type MarketQuote = { id: MarketId; value: number; change: number | null };
export type MarketPayload = { at: string; items: MarketQuote[] };

type Def = { label: Record<Locale, string>; digits: number; prefix?: string };
const same = (s: string) => ({ tr: s, en: s, ar: s });

/** Şeritteki sıra = bu nesnenin sırası. */
export const MARKETS: Record<MarketId, Def> = {
  usd: { label: { tr: "Dolar", en: "USD/TRY", ar: "الدولار" }, digits: 4 },
  eur: { label: { tr: "Euro", en: "EUR/TRY", ar: "اليورو" }, digits: 4 },
  gbp: { label: { tr: "Sterlin", en: "GBP/TRY", ar: "الإسترليني" }, digits: 4 },
  gram: { label: { tr: "Gram Altın", en: "Gold (g)", ar: "غرام الذهب" }, digits: 2 },
  ceyrek: { label: { tr: "Çeyrek Altın", en: "Quarter gold", ar: "ربع ليرة ذهب" }, digits: 2 },
  bist: { label: same("BIST 100"), digits: 2 },
  ons: { label: { tr: "Ons Altın", en: "Gold (oz)", ar: "أونصة الذهب" }, digits: 2, prefix: "$" },
  brent: { label: { tr: "Brent Petrol", en: "Brent", ar: "خام برنت" }, digits: 2, prefix: "$" },
  btc: { label: same("Bitcoin"), digits: 0, prefix: "$" },
};
export const MARKET_ORDER = Object.keys(MARKETS) as MarketId[];
