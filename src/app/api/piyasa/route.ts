// Piyasa şeridi verisi: döviz + altın (Türkiye piyasası) Truncgil'den; BIST 100, Brent, ons altın ve Bitcoin Yahoo
// Finance'ten. Kaynaklar 2 dakikada bir tazelenir (Next veri önbelleği) → kaç okur olursa olsun dışarıya dakikada
// en fazla birkaç istek gider. Bir kaynak düşerse diğerinin verisiyle devam edilir; hiç veri yoksa 503.
import { NextResponse } from "next/server";
import { MARKET_ORDER, type MarketId, type MarketPayload, type MarketQuote } from "@/lib/markets";

const TTL = 120;
const ok = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
const pct = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 100 ? n : null);

async function getJson(url: string, ua = "Mozilla/5.0 (compatible; CetinerCetinNews/1.0)") {
  try {
    const r = await fetch(url, { headers: { "user-agent": ua, accept: "application/json" }, next: { revalidate: TTL }, signal: AbortSignal.timeout(6000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Truncgil: TL bazlı döviz ve altın. Change alanı günlük yüzde değişimdir. */
async function truncgil(): Promise<Partial<Record<MarketId, MarketQuote>>> {
  const j = await getJson("https://finans.truncgil.com/v4/today.json");
  if (!j || typeof j !== "object") return {};
  const out: Partial<Record<MarketId, MarketQuote>> = {};
  const map: [MarketId, string][] = [["usd", "USD"], ["eur", "EUR"], ["gbp", "GBP"], ["gram", "GRA"], ["ceyrek", "CEYREKALTIN"]];
  for (const [id, key] of map) {
    const x = j[key];
    const v = x?.Selling ?? x?.Buying;
    if (ok(v)) out[id] = { id, value: v, change: pct(x?.Change) };
  }
  return out;
}

/** Yahoo Finance grafik uç noktası: son fiyat ve bir önceki kapanışa göre değişim. */
async function yahoo(id: MarketId, symbol: string): Promise<MarketQuote | null> {
  const j = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`);
  const m = j?.chart?.result?.[0]?.meta;
  if (!ok(m?.regularMarketPrice)) return null;
  const prev = m.chartPreviousClose ?? m.previousClose;
  return { id, value: m.regularMarketPrice, change: ok(prev) ? pct(((m.regularMarketPrice - prev) / prev) * 100) : null };
}

export async function GET() {
  const [tg, bist, brent, ons, btc] = await Promise.all([
    truncgil(),
    yahoo("bist", "XU100.IS"),
    yahoo("brent", "BZ=F"),
    yahoo("ons", "GC=F"),
    yahoo("btc", "BTC-USD"),
  ]);
  const all: Partial<Record<MarketId, MarketQuote>> = { ...tg };
  for (const q of [bist, brent, ons, btc]) if (q) all[q.id] = q;

  // Truncgil yanıt vermezse kurlar Yahoo'dan; gram altın ons ve dolardan hesaplanır (1 ons = 31,1035 g).
  if (!all.usd || !all.eur || !all.gbp) {
    const [usd, eur, gbp] = await Promise.all([yahoo("usd", "USDTRY=X"), yahoo("eur", "EURTRY=X"), yahoo("gbp", "GBPTRY=X")]);
    all.usd ??= usd ?? undefined;
    all.eur ??= eur ?? undefined;
    all.gbp ??= gbp ?? undefined;
  }
  if (!all.gram && all.ons && all.usd) all.gram = { id: "gram", value: (all.ons.value * all.usd.value) / 31.1035, change: all.ons.change };

  const items = MARKET_ORDER.map((id) => all[id]).filter((q): q is MarketQuote => !!q);
  const body: MarketPayload = { at: new Date().toISOString(), items };
  return NextResponse.json(body, {
    status: items.length ? 200 : 503,
    headers: { "Cache-Control": items.length ? `public, max-age=60, s-maxage=${TTL}, stale-while-revalidate=600` : "no-store" },
  });
}
