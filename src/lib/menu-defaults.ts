// Varsayılan bölüm yapısı (müşteri kararı): ana bölüm "Diplomasi ve Dış Politika" + alt başlıkları,
// ardından Siyaset, Ekonomi, Güncel Politika. "Haberler" sabit rota olarak menünün sonuna eklenir (lib/menu.ts).
// Veritabanı şeması (supabase/schema.sql) aynı kayıtları ekler; panelden ad/sıra/alt bölüm değiştirilebilir.
// Bu dosya istemci paketine de girer (yükleme iskeletindeki menü) → hafif tutulur, seed verisini içe aktarmaz.
import type { Locale } from "@/i18n/config";
import type { Category } from "./types";

type L = Record<Locale, string>;
const cat = (id: string, theme: Category["theme"], sort: number, slug: L, name: L, parent: string | null = null, inMenu = false): Category => ({
  id,
  theme,
  sort,
  slug,
  name,
  parent,
  inMenu,
});
const s = (tr: string, en: string): L => ({ tr, en, ar: en });

export const FOREIGN_ROOT = "c-dis";

export const DEFAULT_CATEGORIES: Category[] = [
  cat(FOREIGN_ROOT, "foreign", 1, s("diplomasi-ve-dis-politika", "diplomacy"), { tr: "Diplomasi ve Dış Politika", en: "Diplomacy & Foreign Policy", ar: "الدبلوماسية والسياسة الخارجية" }, null, true),
  cat("c-siyaset", "default", 2, s("siyaset", "politics"), { tr: "Siyaset", en: "Politics", ar: "السياسة" }, null, true),
  cat("c-ekonomi", "default", 3, s("ekonomi", "economy"), { tr: "Ekonomi", en: "Economy", ar: "الاقتصاد" }, null, true),
  cat("c-guncel-politika", "default", 4, s("guncel-politika", "current-affairs"), { tr: "Güncel Politika", en: "Current Affairs", ar: "الشؤون الجارية" }, null, true),
  cat("c-guvenlik", "default", 20, s("guvenlik", "security"), { tr: "Güvenlik", en: "Security", ar: "الأمن" }),
  cat("c-deprem", "default", 21, s("deprem", "earthquake"), { tr: "Deprem", en: "Earthquake", ar: "الزلزال" }),
  // Diplomasi ve Dış Politika alt başlıkları
  cat("c-orta-dogu", "foreign", 11, s("orta-dogu", "middle-east"), { tr: "Orta Doğu", en: "Middle East", ar: "الشرق الأوسط" }, FOREIGN_ROOT),
  cat("c-avrupa-nato", "foreign", 12, s("avrupa-ve-nato", "europe-nato"), { tr: "Avrupa ve NATO", en: "Europe & NATO", ar: "أوروبا والناتو" }, FOREIGN_ROOT),
  cat("c-abd", "foreign", 13, s("abd-ve-amerika", "us-americas"), { tr: "ABD ve Amerika", en: "US & Americas", ar: "الولايات المتحدة والأمريكتان" }, FOREIGN_ROOT),
  cat("c-rusya-ukrayna", "foreign", 14, s("rusya-ve-ukrayna", "russia-ukraine"), { tr: "Rusya ve Ukrayna", en: "Russia & Ukraine", ar: "روسيا وأوكرانيا" }, FOREIGN_ROOT),
  cat("c-kafkasya", "foreign", 15, s("kafkasya-ve-orta-asya", "caucasus-central-asia"), { tr: "Kafkasya ve Orta Asya", en: "Caucasus & Central Asia", ar: "القوقاز وآسيا الوسطى" }, FOREIGN_ROOT),
  cat("c-asya-pasifik", "foreign", 16, s("asya-pasifik", "asia-pacific"), { tr: "Asya-Pasifik", en: "Asia-Pacific", ar: "آسيا والمحيط الهادئ" }, FOREIGN_ROOT),
  cat("c-afrika", "foreign", 17, s("afrika", "africa"), { tr: "Afrika", en: "Africa", ar: "أفريقيا" }, FOREIGN_ROOT),
];
