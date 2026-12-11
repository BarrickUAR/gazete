// Sunucu tarafı görsel işleme (sharp). Yüklenen orijinal bozulmadan özel "originals" kovasında saklanır;
// sitede gösterilen kopyalar buradan üretilir:
//  - EXIF yönü uygulanır (telefon fotoğrafları yan dönmez), renk profili sRGB'ye doğru çevrilir (renk kaymaz),
//  - konum/kamera gibi EXIF meta verisi silinir (gizlilik),
//  - en uzun kenar MAIN_MAX_EDGE'e indirilir (büyütme yapılmaz), WebP'ye çevrilir,
//  - kartlar/mobil için küçük boylar üretilir (srcset; bkz. lib/media-url.ts).
// Animasyonlu GIF dokunulmadan kopyalanır.
import sharp from "sharp";
import { MAIN_MAX_EDGE, variantPlan } from "./media-url";

export type Rendition = { width: number | null; bytes: Uint8Array; type: string; ext: string };
export type Processed = { width: number; height: number; main: Rendition; variants: Rendition[] };

/** Fotoğraf: kalite 80 (gözle fark edilmez, JPEG'e göre ~%40-70 küçük). Saydam PNG/grafik: kalite 90, kenarlar keskin kalır. */
function webpOpts(alpha: boolean) {
  return alpha ? { quality: 90, alphaQuality: 100, effort: 5 } : { quality: 80, effort: 5, smartSubsample: true };
}

// Bellek/işlem koruması: 60 MP üstü (ör. 10000×6000) reddedilir.
const LIMIT = { limitInputPixels: 60_000_000, failOn: "error" as const };

export async function processImage(input: Uint8Array): Promise<Processed> {
  const meta = await sharp(input, LIMIT).metadata();
  if (!meta.width || !meta.height) throw new Error("Görsel okunamadı.");
  // EXIF 5-8 (90°/270°) dönüşlerinde en/boy yer değiştirir.
  const rotated = (meta.orientation ?? 1) >= 5;
  const w0 = rotated ? meta.height : meta.width;
  const h0 = rotated ? meta.width : meta.height;
  const scale = Math.min(1, MAIN_MAX_EDGE / Math.max(w0, h0));
  const width = Math.round(w0 * scale);
  const height = Math.round(h0 * scale);
  const alpha = Boolean(meta.hasAlpha);
  const opts = webpOpts(alpha);

  const render = (w: number) =>
    sharp(input, LIMIT)
      .rotate()
      .resize({ width: w, withoutEnlargement: true })
      .toColorspace("srgb")
      .webp(opts)
      .toBuffer();

  const [main, ...rest] = await Promise.all([render(width), ...variantPlan(width).map((v) => render(v))]);
  const widths = variantPlan(width);
  return {
    width,
    height,
    main: { width, bytes: new Uint8Array(main), type: "image/webp", ext: "webp" },
    variants: rest.map((b, i) => ({ width: widths[i], bytes: new Uint8Array(b), type: "image/webp", ext: "webp" })),
  };
}

/** Animasyonlu GIF mi? (sharp sayfa sayısı > 1) */
export async function isAnimated(input: Uint8Array) {
  const m = await sharp(input, { ...LIMIT, animated: true }).metadata();
  return (m.pages ?? 1) > 1;
}
