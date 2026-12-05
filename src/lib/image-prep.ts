"use client";
// Yükleme öncesi görsel hazırlığı (tarayıcıda). Sunucu (Workers) tarafında görsel işleme yok; bu yüzden:
//  - en uzun kenar MAX_EDGE px'e küçültülür,
//  - WebP'ye çevrilir (JPEG/PNG'ye göre genelde %30-70 daha küçük),
//  - genişlik/yükseklik ölçülür (sayfada yer ayırma → CLS olmaz).
// Sonuç orijinalden büyükse ya da tarayıcı WebP üretemiyorsa orijinal dosya korunur. GIF/AVIF/PDF'ye dokunulmaz.
const MAX_EDGE = 2000;
const QUALITY = 0.82;

export type Prepared = { file: File; width: number | null; height: number | null; note: string | null };

export async function prepareImage(file: File): Promise<Prepared> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { file, ...(await measure(file)), note: null };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { file, width: bmp.width, height: bmp.height, note: null };
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", QUALITY));
    if (!blob || blob.type !== "image/webp" || (blob.size >= file.size && scale === 1)) return { file, width: w, height: h, note: null };
    const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
    const out = new File([blob], name, { type: "image/webp" });
    const kb = (n: number) => `${Math.round(n / 1024)} KB`;
    return { file: out, width: w, height: h, note: `${kb(file.size)} → ${kb(out.size)}${scale < 1 ? `, ${w}×${h}` : ""}` };
  } catch {
    return { file, ...(await measure(file)), note: null };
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
