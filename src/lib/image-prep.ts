"use client";
import { VARIANT_WIDTHS } from "./media-url";
// Yükleme öncesi görsel hazırlığı (tarayıcıda). Sunucu (Workers) tarafında görsel işleme yok; bu yüzden:
//  - en uzun kenar MAX_EDGE px'e küçültülür,
//  - WebP'ye çevrilir (JPEG/PNG'ye göre genelde %30-70 daha küçük),
//  - genişlik/yükseklik ölçülür (sayfada yer ayırma → CLS olmaz).
// Sonuç orijinalden büyükse ya da tarayıcı WebP üretemiyorsa orijinal dosya korunur. GIF/AVIF/PDF'ye dokunulmaz.
const MAX_EDGE = 2000;
const QUALITY = 0.82;

async function toWebp(c: HTMLCanvasElement): Promise<Blob | null> {
  const b = await new Promise<Blob | null>((res) => c.toBlob(res, "image/webp", QUALITY));
  return b && b.type === "image/webp" ? b : null;
}

export type Prepared = { file: File; width: number | null; height: number | null; note: string | null; variants: { width: number; file: File }[] };

export async function prepareImage(file: File): Promise<Prepared> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { file, ...(await measure(file)), note: null, variants: [] };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { file, width: bmp.width, height: bmp.height, note: null, variants: [] };
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await toWebp(canvas);
    if (!blob || (blob.size >= file.size && scale === 1)) {
      bmp.close();
      return { file, width: w, height: h, note: null, variants: [] };
    }
    const base = file.name.replace(/\.[^.]+$/, "");
    const out = new File([blob], base + ".webp", { type: "image/webp" });
    // Kartlar ve mobil için küçük kopyalar: sayfa ekrana uygun olanı indirir (srcset).
    const variants: Prepared["variants"] = [];
    for (const vw of VARIANT_WIDTHS) {
      if (vw >= w * 0.85) continue;
      const vh = Math.round((h * vw) / w);
      const c = document.createElement("canvas");
      c.width = vw;
      c.height = vh;
      const cx = c.getContext("2d");
      if (!cx) continue;
      cx.imageSmoothingQuality = "high";
      cx.drawImage(bmp, 0, 0, vw, vh);
      const vb = await toWebp(c);
      if (vb) variants.push({ width: vw, file: new File([vb], `${base}-w${vw}.webp`, { type: "image/webp" }) });
    }
    bmp.close();
    const kb = (n: number) => `${Math.round(n / 1024)} KB`;
    const extra = variants.length ? ` (+${variants.length} küçük boy)` : "";
    return { file: out, width: w, height: h, note: `${kb(file.size)} → ${kb(out.size)}${scale < 1 ? `, ${w}×${h}` : ""}${extra}`, variants };
  } catch {
    return { file, ...(await measure(file)), note: null, variants: [] };
  }
}

function measure(file: File): Promise<{ width: number | null; height: number | null }> {
  if (!file.type.startsWith("image/")) return Promise.resolve({ width: null, height: null });
  return new Promise((res) => {
    const img = new window.Image();
    img.onload = () => {
      res({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => res({ width: null, height: null });
    img.src = URL.createObjectURL(file);
  });
}
