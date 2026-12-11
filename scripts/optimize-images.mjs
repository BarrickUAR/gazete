// public/img içindeki JPG/PNG fotoğrafları WebP'ye çevirir ve küçük boylarını üretir (sharp).
// Kullanım: node scripts/optimize-images.mjs  → public/img/<ad>_v480-960-1440.webp (+ -w480/-w960/-w1440)
// ve boyut bilgisini public/img/optimized.json'a yazar (tohum veri + veritabanı güncellemesi bunu okur).
// Kural src/lib/media-url.ts ile aynıdır (VARIANT_WIDTHS, MAIN_MAX_EDGE). Orijinal JPG'ler silinmez.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const DIR = path.resolve("public/img");
const VARIANT_WIDTHS = [480, 960, 1440];
const MAIN_MAX_EDGE = 2000;
const WEBP = { quality: 80, effort: 6, smartSubsample: true };

const out = {};
for (const f of fs.readdirSync(DIR).sort()) {
  if (!/\.(jpe?g|png)$/i.test(f)) continue;
  const base = f.replace(/\.[^.]+$/, "");
  // eski çıktılar
  for (const old of fs.readdirSync(DIR)) if (old.startsWith(`${base}_v`) || old === `${base}.webp`) fs.rmSync(path.join(DIR, old));

  const src = fs.readFileSync(path.join(DIR, f));
  const img = sharp(src).rotate(); // EXIF yönü
  const meta = await img.metadata();
  const w0 = meta.autoOrient?.width ?? meta.width;
  const h0 = meta.autoOrient?.height ?? meta.height;
  const scale = Math.min(1, MAIN_MAX_EDGE / Math.max(w0, h0));
  const w = Math.round(w0 * scale);
  const h = Math.round(h0 * scale);
  const widths = VARIANT_WIDTHS.filter((v) => v < w * 0.9);
  const name = widths.length ? `${base}_v${widths.join("-")}.webp` : `${base}.webp`;

  const main = await sharp(src).rotate().resize({ width: w, withoutEnlargement: true }).webp(WEBP).toBuffer();
  fs.writeFileSync(path.join(DIR, name), main);
  let total = main.length;
  for (const v of widths) {
    const b = await sharp(src).rotate().resize({ width: v }).webp(WEBP).toBuffer();
    fs.writeFileSync(path.join(DIR, name.replace(/\.webp$/, `-w${v}.webp`)), b);
    total += b.length;
  }
  out[base] = { url: `/img/${name}`, width: w, height: h };
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  console.log(`${f.padEnd(22)} ${kb(src.length).padStart(8)} → ana ${kb(main.length).padStart(7)}  (${widths.length} küçük boy, toplam ${kb(total)})`);
}
fs.writeFileSync(path.join(DIR, "optimized.json"), JSON.stringify(out, null, 2) + "\n");
