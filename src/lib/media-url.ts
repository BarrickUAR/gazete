// Görsel boy varyantları. Yüklenen her görsel sunucuda (sharp) WebP'ye çevrilir, yanında küçük kopyaları da depolanır;
// hangi genişliklerin var olduğu dosya adında yazılıdır: ".../<id>_v480-960.webp" → "<id>_v480-960-w480.webp" vb.
// Böylece şema değişikliği gerekmez, eski (varyantsız) görseller olduğu gibi çalışır.
import optimized from "../../public/img/optimized.json";
export const VARIANT_WIDTHS = [480, 960, 1440] as const;
/** Ana görselin en uzun kenarı (px). Daha büyükler bu boya küçültülür; orijinal ayrıca saklanır. */
export const MAIN_MAX_EDGE = 2000;

/** Ana genişliği w olan görsel için üretilecek küçük boylar (ana boydan belirgin şekilde dar olanlar). */
export function variantPlan(w: number): number[] {
  return VARIANT_WIDTHS.filter((v) => v < w * 0.9);
}

/** Varyant listesini dosya adına işler: "<kök>_v480-960.webp" (varyant yoksa "<kök>.webp"). */
export function variantFileName(stem: string, widths: number[]) {
  return widths.length ? `${stem}_v${widths.join("-")}.webp` : `${stem}.webp`;
}

const RE = /_v(\d+(?:-\d+)*)\.webp(\?.*)?$/;

/** URL'de kayıtlı varyant genişlikleri (küçükten büyüğe). Varyantsız görselde boş dizi. */
export function variantWidths(url: string): number[] {
  const m = RE.exec(url);
  return m ? m[1].split("-").map(Number).filter((n) => n > 0).sort((a, b) => a - b) : [];
}

export function variantUrl(url: string, w: number) {
  return url.replace(/\.webp(\?.*)?$/, `-w${w}.webp$1`);
}

/** <img srcset> değeri; varyant yoksa undefined. mainWidth bilinmiyorsa ana dosya 2000w sayılır. */
export function srcSetOf(url: string, mainWidth?: number | null): string | undefined {
  const ws = variantWidths(url);
  if (!ws.length) return undefined;
  const main = mainWidth ?? 2000;
  return [...ws.filter((w) => w < main).map((w) => `${variantUrl(url, w)} ${w}w`), `${url} ${main}w`].join(", ");
}

/** Küçük önizleme (panel ızgaraları, kartlar): en küçük varyant, yoksa asıl dosya. */
export function thumbUrl(url: string): string {
  const ws = variantWidths(url);
  return ws.length ? variantUrl(url, ws[0]) : url;
}

const OPT = optimized as Record<string, { url: string; width: number; height: number }>;

/**
 * Eski yerel adresleri (/img/<ad>.jpg) scripts/optimize-images.mjs'in ürettiği WebP sürümüne çevirir.
 * Veritabanındaki kayıt değiştirilmeden okuma anında uygulanır; WebP yoksa adres olduğu gibi kalır.
 */
export function upgradeLocal<T extends { url: string; width?: number | null; height?: number | null }>(m: T): T {
  const k = /^\/img\/([\w-]+)\.(?:jpe?g|png)$/.exec(m.url)?.[1];
  const o = k ? OPT[k] : undefined;
  return o ? { ...m, url: o.url, width: o.width, height: o.height } : m;
}
export const upgradeLocalUrl = (url: string) => upgradeLocal({ url }).url;
