// Hava durumu: Norveç Meteoroloji Enstitüsü (api.met.no, ticari kullanım serbest, kaynak gösterilir).
// Şehir listesi sabittir (lib/cities.ts) → istek yalnız bilinen koordinatlara gider. Şehir başına 30 dk önbellek.
// Yanıt: şu anki sıcaklık + durum, bugün ve sonraki 3 günün en düşük/en yüksek değerleri.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { CITIES, cityById, DEFAULT_CITY } from "@/lib/cities";
import { SITE_URL } from "@/lib/site";

const TTL = 1800;
const TZ_OFFSET_H = 3; // Türkiye: UTC+3, yaz saati yok

export type WeatherDay = { date: string; min: number; max: number; sym: string };
export type WeatherPayload = { city: string; now: { t: number; sym: string; wind: number | null; hum: number | null }; days: WeatherDay[] };

const Q = z.object({ il: z.enum(CITIES.map((c) => c.id) as [string, ...string[]]).default(DEFAULT_CITY) });

type Entry = {
  time: string;
  data: {
    instant: { details: { air_temperature?: number; wind_speed?: number; relative_humidity?: number } };
    next_1_hours?: { summary?: { symbol_code?: string } };
    next_6_hours?: { summary?: { symbol_code?: string } };
    next_12_hours?: { summary?: { symbol_code?: string } };
  };
};

const sym = (e: Entry) => e.data.next_1_hours?.summary?.symbol_code ?? e.data.next_6_hours?.summary?.symbol_code ?? e.data.next_12_hours?.summary?.symbol_code ?? "";
const local = (iso: string) => new Date(Date.parse(iso) + TZ_OFFSET_H * 3600_000);

export async function GET(req: NextRequest) {
  const p = Q.safeParse({ il: req.nextUrl.searchParams.get("il") ?? undefined });
  if (!p.success) return NextResponse.json({ error: "Geçersiz şehir" }, { status: 400 });
  const city = cityById(p.data.il)!;

  let series: Entry[] = [];
  try {
    const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${city.lat}&lon=${city.lon}`, {
      // met.no kuralı: uygulamayı ve iletişim adresini tanımlayan User-Agent zorunlu.
      headers: { "user-agent": `CetinerCetinNews/1.0 (+${SITE_URL})`, accept: "application/json" },
      next: { revalidate: TTL },
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) series = ((await r.json())?.properties?.timeseries ?? []) as Entry[];
  } catch {
    /* aşağıda 503 */
  }
  const first = series.find((e) => typeof e.data?.instant?.details?.air_temperature === "number");
  if (!first) return NextResponse.json({ error: "Hava durumu alınamadı" }, { status: 503, headers: { "Cache-Control": "no-store" } });

  // Günlere böl (yerel saat): min/max tüm saatlik değerlerden, simge öğlene en yakın tahminden.
  const byDay = new Map<string, { min: number; max: number; sym: string; noonGap: number }>();
  for (const e of series) {
    const t = e.data.instant.details.air_temperature;
    if (typeof t !== "number") continue;
    const d = local(e.time);
    const key = d.toISOString().slice(0, 10);
    const gap = Math.abs(d.getUTCHours() - 13);
    const s = sym(e);
    const cur = byDay.get(key);
    if (!cur) byDay.set(key, { min: t, max: t, sym: s, noonGap: s ? gap : 99 });
    else {
      cur.min = Math.min(cur.min, t);
      cur.max = Math.max(cur.max, t);
      if (s && gap < cur.noonGap) Object.assign(cur, { sym: s, noonGap: gap });
    }
  }
  const days: WeatherDay[] = [...byDay.entries()].slice(0, 4).map(([date, v]) => ({ date, min: Math.round(v.min), max: Math.round(v.max), sym: v.sym }));

  const det = first.data.instant.details;
  const body: WeatherPayload = {
    city: city.id,
    now: { t: Math.round(det.air_temperature!), sym: sym(first), wind: det.wind_speed ?? null, hum: det.relative_humidity ?? null },
    days,
  };
  return NextResponse.json(body, { headers: { "Cache-Control": `public, max-age=600, s-maxage=${TTL}, stale-while-revalidate=3600` } });
}
