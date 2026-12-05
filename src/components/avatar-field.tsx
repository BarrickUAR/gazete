"use client";
// Profil fotoğrafı: tarayıcıda ortadan kare kırpılır, 256 px WebP'ye küçültülür, sonra sunucuya gönderilir.
// Sunucu içerik imzasını ve boyutu ayrıca doğrular (updateAvatar); buradaki küçültme yalnız hız ve kota için.
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { removeAvatar, updateAvatar } from "@/app/actions/engage";
import type { Locale } from "@/i18n/config";
import { initials } from "@/lib/initials";

const T = {
  tr: { title: "Profil fotoğrafı", hint: "Yorumlarınızda adınızın yanında görünür. JPG, PNG ya da WebP.", pick: "Fotoğraf seç", change: "Değiştir", remove: "Kaldır", busy: "Yükleniyor…", saved: "Fotoğraf güncellendi.", removed: "Fotoğraf kaldırıldı.", bad: "Bu dosya açılamadı. JPG, PNG ya da WebP deneyin.", big: "Dosya çok büyük (en fazla 15 MB).", err: "Yüklenemedi. Biraz sonra tekrar deneyin.", rate: "Çok sık değiştirdiniz. Biraz sonra tekrar deneyin." },
  en: { title: "Profile photo", hint: "Shown next to your name on comments. JPG, PNG or WebP.", pick: "Choose photo", change: "Change", remove: "Remove", busy: "Uploading…", saved: "Photo updated.", removed: "Photo removed.", bad: "Couldn't open this file. Try JPG, PNG or WebP.", big: "File is too large (max 15 MB).", err: "Upload failed. Please try again later.", rate: "Too many changes. Please try again later." },
  ar: { title: "صورة الملف الشخصي", hint: "تظهر بجانب اسمك في التعليقات. JPG أو PNG أو WebP.", pick: "اختر صورة", change: "تغيير", remove: "إزالة", busy: "جارٍ الرفع…", saved: "تم تحديث الصورة.", removed: "تمت إزالة الصورة.", bad: "تعذّر فتح الملف. جرّب JPG أو PNG أو WebP.", big: "الملف كبير جدًا (الحد 15 ميغابايت).", err: "تعذّر الرفع. حاول لاحقًا.", rate: "تغييرات كثيرة. حاول لاحقًا." },
} as const;

const SIZE = 256;
const MAX_INPUT = 15 * 1024 * 1024;

/** Ortadan kare kırp + 256 px'e indir. WebP desteklenmiyorsa (eski Safari) JPEG. */
async function squash(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.86));
  if (blob && blob.type === "image/webp") return blob;
  const jpg = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.88));
  if (!jpg) throw new Error("encode");
  return jpg;
}

/** Başlıktaki hesap menüsü yeni fotoğrafı hemen göstersin. */
function announce(url: string | null) {
  window.dispatchEvent(new CustomEvent("cc-avatar", { detail: url }));
}

export function AvatarField({ lang, name, initial }: { lang: Locale; name: string; initial: string | null }) {
  const t = T[lang];
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_INPUT) return setMsg({ ok: false, text: t.big });
    setBusy(true);
    setMsg(null);
    try {
      const blob = await squash(file);
      const fd = new FormData();
      fd.set("file", new File([blob], blob.type === "image/webp" ? "avatar.webp" : "avatar.jpg", { type: blob.type }));
      const r = await updateAvatar(fd);
      if (r.ok) {
        setUrl(r.url);
        announce(r.url);
        setMsg({ ok: true, text: t.saved });
      } else setMsg({ ok: false, text: r.error === "rate" ? t.rate : r.error === "invalid" ? t.bad : t.err });
    } catch {
      setMsg({ ok: false, text: t.bad });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function onRemove() {
    setBusy(true);
    setMsg(null);
    const r = await removeAvatar();
    setBusy(false);
    if (r.ok) {
      setUrl(null);
      announce(null);
      setMsg({ ok: true, text: t.removed });
    } else setMsg({ ok: false, text: t.err });
  }

  return (
    <div className="mb-6 flex flex-wrap items-center gap-5 border-b border-line pb-6">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={url ? t.change : t.pick}
        className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full ring-1 ring-line-2 transition-shadow duration-150 hover:ring-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={url ?? "none"} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }} className="absolute inset-0">
            {url ? (
              <img src={url} alt="" width={80} height={80} className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center bg-bg-2 font-ui text-[26px] font-semibold text-fg-2">{initials(name || "?", lang)}</span>
            )}
          </motion.span>
        </AnimatePresence>
        <span className={`absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center font-ui text-[10.5px] font-semibold text-white transition-opacity duration-150 ${busy ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
          {busy ? "…" : url ? t.change : t.pick}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p className="font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{t.title}</p>
        <p className="mt-1 max-w-[46ch] font-ui text-[13.5px] leading-[1.5] text-muted">{t.hint}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="border border-line-2 px-4 py-2 font-label text-[12px] font-semibold uppercase tracking-[0.1em] text-fg-2 hover:border-fg hover:text-fg disabled:opacity-50"
          >
            {busy ? t.busy : url ? t.change : t.pick}
          </button>
          {url && !busy && (
            <button type="button" onClick={onRemove} className="px-3 py-2 font-ui text-[13px] text-muted hover:text-accent">
              {t.remove}
            </button>
          )}
        </div>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`mt-2 font-ui text-[13.5px] ${msg.ok ? "text-fg-2" : "text-accent"}`}>
            {msg.text}
          </p>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}
