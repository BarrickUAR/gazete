"use client";
// Kategori adları (TR/EN/AR) + URL kısa adları. Sitedeki adres yazdıkça önizlenir.
// Önizleme sunucudaki kuralla aynıdır (actions/taxonomy.ts → saveCategory):
//  - EN/AR adı boşsa Türkçe ad kullanılır,
//  - kısa ad boşsa addan üretilir; Arapçada Latin harfli kalsın diye EN (yoksa TR) addan üretilir.
import { useState } from "react";
import { slugify } from "@/lib/slug";
import { input, label } from "./ui";

type L = "tr" | "en" | "ar";
const LANGS: { l: L; name: string; base: string }[] = [
  { l: "tr", name: "Türkçe", base: "/kategori/" },
  { l: "en", name: "İngilizce", base: "/en/category/" },
  { l: "ar", name: "Arapça", base: "/ar/category/" },
];

export function CategoryNames({ names, slugs }: { names: Partial<Record<L, string>>; slugs: Partial<Record<L, string>> }) {
  const [n, setN] = useState<Record<L, string>>({ tr: names.tr ?? "", en: names.en ?? "", ar: names.ar ?? "" });
  const [s, setS] = useState<Record<L, string>>({ tr: slugs.tr ?? "", en: slugs.en ?? "", ar: slugs.ar ?? "" });
  const shownName = (l: L) => (n[l] || n.tr).trim();
  const autoSlug = (l: L) => slugify(l === "ar" ? s.en || n.en || n.tr : n[l] || n.tr, 60);
  const shownSlug = (l: L) => (s[l].trim() ? slugify(s[l], 60) : autoSlug(l));

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {LANGS.map(({ l, name, base }) => (
        <fieldset key={l} className="min-w-0 rounded-lg border border-line p-3.5">
          <legend className="px-1 text-[13px] font-semibold text-fg-2">
            {name} <span className="font-normal text-muted">{l === "tr" ? "· zorunlu" : "· boşsa Türkçe kullanılır"}</span>
          </legend>
          <label className="block">
            <span className={label}>Ad</span>
            <input
              name={`name_${l}`}
              value={n[l]}
              onChange={(e) => setN((x) => ({ ...x, [l]: e.target.value }))}
              required={l === "tr"}
              maxLength={80}
              dir={l === "ar" ? "rtl" : undefined}
              placeholder={l === "tr" ? "" : n.tr}
              className={input}
            />
          </label>
          <label className="mt-3 block">
            <span className={label}>Kısa ad (adres)</span>
            <input
              name={`slug_${l}`}
              value={s[l]}
              onChange={(e) => setS((x) => ({ ...x, [l]: e.target.value }))}
              maxLength={80}
              placeholder={autoSlug(l) || "addan üretilir"}
              dir="ltr"
              className={`${input} font-mono text-[14px]`}
            />
          </label>
          <p className="mt-2 text-[12.5px] text-muted">
            <span className="block truncate" dir="auto" title={shownName(l)}>
              Menüde: <span className="text-fg-2">{shownName(l) || "—"}</span>
            </span>
            <span dir="ltr" className="block truncate font-mono" title={`${base}${shownSlug(l)}`}>
              {base}
              <span className="text-fg-2">{shownSlug(l) || "…"}</span>
            </span>
          </p>
        </fieldset>
      ))}
    </div>
  );
}
