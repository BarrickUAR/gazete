import type { Locale } from "@/i18n/config";

/** Ad-soyaddan iki harflik baş harf (avatar yedeği). */
export function initials(name: string, lang: Locale) {
  const parts = name.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  const s = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return s.toLocaleUpperCase(lang === "tr" ? "tr-TR" : lang);
}
