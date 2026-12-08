"use client";
// Üst şeritte hava durumu: seçili şehrin anlık sıcaklığı; tıklanınca 4 günlük özet ve şehir seçimi.
// Seçim tarayıcıda saklanır (cc-city). Veri /api/hava'dan (MET Norway, sunucuda 30 dk önbellekli).
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Droplets, MapPin, Moon, Sun, Wind, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { WeatherPayload } from "@/app/api/hava/route";
import { localeMeta, type Locale } from "@/i18n/config";
import { CITIES, cityById, DEFAULT_CITY } from "@/lib/cities";
import { Icon, Ico, itemV, Popover } from "./popover";

const KEY = "cc-city";
const noop = () => () => {};
const T: Record<Locale, { title: string; city: string; wind: string; hum: string; today: string; source: string; err: string }> = {
  tr: { title: "Hava durumu", city: "Şehir seçin", wind: "Rüzgâr", hum: "Nem", today: "Bugün", source: "Kaynak: MET Norway", err: "Hava durumu şu an alınamıyor." },
  en: { title: "Weather", city: "Choose a city", wind: "Wind", hum: "Humidity", today: "Today", source: "Source: MET Norway", err: "Weather is unavailable right now." },
  ar: { title: "حالة الطقس", city: "اختر مدينة", wind: "الرياح", hum: "الرطوبة", today: "اليوم", source: "المصدر: MET Norway", err: "حالة الطقس غير متاحة حاليًا." },
};

type Kind = "clear" | "fair" | "cloudy" | "fog" | "drizzle" | "rain" | "sleet" | "snow" | "thunder";
const DESC: Record<Kind, Record<Locale, string>> = {
  clear: { tr: "Açık", en: "Clear", ar: "صافٍ" },
  fair: { tr: "Parçalı bulutlu", en: "Partly cloudy", ar: "غائم جزئيًا" },
  cloudy: { tr: "Bulutlu", en: "Cloudy", ar: "غائم" },
  fog: { tr: "Sisli", en: "Fog", ar: "ضباب" },
  drizzle: { tr: "Hafif yağmurlu", en: "Light rain", ar: "أمطار خفيفة" },
  rain: { tr: "Yağmurlu", en: "Rain", ar: "أمطار" },
  sleet: { tr: "Karla karışık yağmur", en: "Sleet", ar: "مطر مختلط بالثلج" },
  snow: { tr: "Karlı", en: "Snow", ar: "ثلج" },
  thunder: { tr: "Gök gürültülü sağanak", en: "Thunderstorms", ar: "عواصف رعدية" },
};

function kindOf(sym: string): Kind {
  const s = sym.replace(/_(day|night|polartwilight)$/, "");
  if (s.includes("thunder")) return "thunder";
  if (s.includes("sleet")) return "sleet";
  if (s.includes("snow")) return "snow";
  if (s.startsWith("light") && s.includes("rain")) return "drizzle";
  if (s.includes("rain")) return "rain";
  if (s === "fog") return "fog";
  if (s === "cloudy") return "cloudy";
  if (s === "fair" || s === "partlycloudy") return "fair";
  return "clear";
}

function iconOf(sym: string): LucideIcon {
  const night = sym.endsWith("_night");
  const k = kindOf(sym);
  return { clear: night ? Moon : Sun, fair: night ? CloudMoon : CloudSun, cloudy: Cloud, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain, sleet: CloudSnow, snow: CloudSnow, thunder: CloudLightning }[k];
}

// Seçili şehir: localStorage + aynı sekmedeki diğer bileşenlere haber (storage olayı yalnız diğer sekmelere gider)
const listeners = new Set<() => void>();
const readCity = () => {
  try {
    return cityById(localStorage.getItem(KEY))?.id ?? DEFAULT_CITY;
  } catch {
    return DEFAULT_CITY;
  }
};
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function saveCity(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {}
  listeners.forEach((l) => l());
}

export function Weather({ lang, foreign = false }: { lang: Locale; foreign?: boolean }) {
  const t = T[lang];
  const cityId = useSyncExternalStore(subscribe, readCity, () => DEFAULT_CITY);
  // Sunucu HTML'i kayıtlı şehri bilemez: hidrasyona kadar şehir adı yerine yer tutucu (yanlış şehir görünüp değişmesin).
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const city = cityById(cityId)!;
  const [data, setData] = useState<WeatherPayload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/hava?il=${encodeURIComponent(cityId)}`);
        if (!r.ok) throw new Error();
        const j = (await r.json()) as WeatherPayload;
        if (alive) {
          setData(j);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    load();
    const iv = setInterval(() => document.visibilityState === "visible" && load(), 30 * 60_000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [cityId, hydrated]);

  const loc = localeMeta[lang].hreflang === "ar" ? "ar-u-nu-latn" : localeMeta[lang].hreflang;
  const shown = data?.city === cityId ? data : null;
  const NowIcon = shown ? iconOf(shown.now.sym) : Sun;
  const day = (iso: string, i: number) => (i === 0 ? t.today : new Date(iso + "T12:00:00Z").toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" }));

  return (
    <Popover
      label={t.title}
      buttonLabel={shown ? `${t.title}: ${city.name[lang]} ${shown.now.t}°, ${DESC[kindOf(shown.now.sym)][lang]}` : `${t.title}: ${city.name[lang]}`}
      buttonClass={(open) =>
        `flex h-8 items-center gap-1.5 px-2 font-ui text-[12.5px] transition-colors duration-150 ${
          foreign ? `text-white/85 hover:text-white ${open ? "bg-white/10" : ""}` : `text-fg-2 hover:text-fg ${open ? "bg-bg" : ""}`
        }`
      }
      button={() => (
        <>
          <NowIcon className="h-4 w-4 opacity-85" strokeWidth={1.5} aria-hidden />
          {hydrated ? <span className="whitespace-nowrap">{city.name[lang]}</span> : <span className="sk inline-block h-2.5 w-14" />}
          <span className="min-w-[2.2ch] font-medium tabular-nums text-fg" dir="ltr">
            {shown ? `${shown.now.t}°` : failed ? "—" : <span className="sk inline-block h-2.5 w-6 align-middle" />}
          </span>
        </>
      )}
      panelClass={`w-[300px] ${foreign ? "t-foreign" : ""}`}
    >
      {(close) => (
        <div>
          <div className="border-b border-line px-4 pb-3 pt-3.5">
            <p className="font-label text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{t.title}</p>
            {shown ? (
              <div className="mt-2.5 flex items-center gap-3">
                <NowIcon className="h-9 w-9 text-accent" strokeWidth={1.25} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-ui text-[15px] font-semibold text-head">{city.name[lang]}</p>
                  <p className="font-ui text-[13px] text-fg-3">{DESC[kindOf(shown.now.sym)][lang]}</p>
                </div>
                <p className="font-ui text-[32px] font-light leading-none tabular-nums text-head" dir="ltr">
                  {shown.now.t}°
                </p>
              </div>
            ) : (
              <p className="mt-2 font-ui text-[13.5px] text-fg-3">{failed ? t.err : "…"}</p>
            )}
            {shown && (
              <p className="mt-2.5 flex gap-4 font-ui text-[12.5px] text-muted">
                {shown.now.wind != null && (
                  <span className="flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                    {t.wind} <span dir="ltr">{Math.round(shown.now.wind * 3.6)} km/sa</span>
                  </span>
                )}
                {shown.now.hum != null && (
                  <span className="flex items-center gap-1">
                    <Droplets className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                    {t.hum} %{Math.round(shown.now.hum)}
                  </span>
                )}
              </p>
            )}
          </div>
          {shown && shown.days.length > 1 && (
            <ol className="grid grid-cols-4 border-b border-line">
              {shown.days.map((d, i) => {
                const I = iconOf(d.sym);
                return (
                  <li key={d.date} className="flex flex-col items-center gap-1.5 border-e border-line py-3 last:border-e-0">
                    <span className="font-label text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{day(d.date, i)}</span>
                    <I className="h-5 w-5 text-fg-2" strokeWidth={1.5} aria-label={DESC[kindOf(d.sym)][lang]} />
                    <span className="font-ui text-[12.5px] tabular-nums" dir="ltr">
                      <span className="font-semibold text-head">{d.max}°</span> <span className="text-muted">{d.min}°</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="flex items-center gap-1.5 px-4 pb-1 pt-3 font-label text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
            {t.city}
          </p>
          <ul role="none" className="max-h-[220px] overflow-y-auto overscroll-contain px-1.5 pb-2">
            {CITIES.map((c) => {
              const cur = c.id === cityId;
              return (
                <motion.li key={c.id} role="none" variants={itemV}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={cur}
                    onClick={() => {
                      saveCity(c.id);
                      close();
                    }}
                    className={`flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-start font-ui text-[14px] outline-none transition-colors duration-100 hover:bg-bg-3 focus-visible:bg-bg-3 ${cur ? "font-semibold text-head" : "text-fg-2"}`}
                  >
                    {c.name[lang]}
                    {cur && <Icon d={Ico.check} className="h-4 w-4 text-accent" />}
                  </button>
                </motion.li>
              );
            })}
          </ul>
          <p className="border-t border-line px-4 py-2 font-ui text-[11.5px] text-muted">{t.source}</p>
        </div>
      )}
    </Popover>
  );
}
