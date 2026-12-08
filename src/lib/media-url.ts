// Görsel boy varyantları. Panelden yüklenen her WebP görselin yanında küçük kopyaları da depolanır;
// hangi genişliklerin var olduğu dosya adında yazılıdır: ".../<id>_v480-960.webp" → "<id>_v480-960-w480.webp" vb.
// Böylece şema değişikliği gerekmez, eski (varyantsız) görseller olduğu gibi çalışır.
export const VARIANT_WIDTHS = [480, 960] as const;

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
