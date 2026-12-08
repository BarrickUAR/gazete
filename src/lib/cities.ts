// Hava durumu için şehirler (il merkezi koordinatları, yaklaşık). İstemci ve sunucu ortak kullanır.
import type { Locale } from "@/i18n/config";

export type City = { id: string; lat: number; lon: number; name: Record<Locale, string> };

const c = (id: string, lat: number, lon: number, tr: string, en: string, ar: string): City => ({ id, lat, lon, name: { tr, en, ar } });

export const CITIES: City[] = [
  c("istanbul", 41.01, 28.98, "İstanbul", "Istanbul", "إسطنبول"),
  c("ankara", 39.93, 32.86, "Ankara", "Ankara", "أنقرة"),
  c("izmir", 38.42, 27.14, "İzmir", "Izmir", "إزمير"),
  c("bursa", 40.19, 29.06, "Bursa", "Bursa", "بورصة"),
  c("antalya", 36.9, 30.7, "Antalya", "Antalya", "أنطاليا"),
  c("adana", 37.0, 35.32, "Adana", "Adana", "أضنة"),
  c("konya", 37.87, 32.48, "Konya", "Konya", "قونية"),
  c("gaziantep", 37.07, 37.38, "Gaziantep", "Gaziantep", "غازي عنتاب"),
  c("sanliurfa", 37.16, 38.79, "Şanlıurfa", "Sanliurfa", "شانلي أورفا"),
  c("diyarbakir", 37.91, 40.24, "Diyarbakır", "Diyarbakir", "ديار بكر"),
  c("mersin", 36.8, 34.63, "Mersin", "Mersin", "مرسين"),
  c("kayseri", 38.73, 35.49, "Kayseri", "Kayseri", "قيصري"),
  c("eskisehir", 39.78, 30.52, "Eskişehir", "Eskisehir", "إسكي شهير"),
  c("samsun", 41.29, 36.33, "Samsun", "Samsun", "سامسون"),
  c("trabzon", 41.0, 39.72, "Trabzon", "Trabzon", "طرابزون"),
  c("erzurum", 39.9, 41.27, "Erzurum", "Erzurum", "أرضروم"),
  c("van", 38.49, 43.38, "Van", "Van", "وان"),
  c("malatya", 38.35, 38.31, "Malatya", "Malatya", "ملاطية"),
  c("hatay", 36.2, 36.16, "Hatay", "Hatay", "هاتاي"),
  c("kahramanmaras", 37.58, 36.94, "Kahramanmaraş", "Kahramanmaras", "قهرمان مرعش"),
  c("denizli", 37.78, 29.09, "Denizli", "Denizli", "دنيزلي"),
  c("kocaeli", 40.77, 29.92, "Kocaeli", "Kocaeli", "كوجالي"),
  c("sakarya", 40.78, 30.4, "Sakarya", "Sakarya", "صقاريا"),
  c("tekirdag", 40.98, 27.51, "Tekirdağ", "Tekirdag", "تكيرداغ"),
  c("edirne", 41.68, 26.56, "Edirne", "Edirne", "أدرنة"),
  c("canakkale", 40.15, 26.41, "Çanakkale", "Canakkale", "جناق قلعة"),
  c("balikesir", 39.65, 27.88, "Balıkesir", "Balikesir", "باليكسير"),
  c("manisa", 38.61, 27.43, "Manisa", "Manisa", "مانيسا"),
  c("aydin", 37.85, 27.85, "Aydın", "Aydin", "أيدين"),
  c("mugla", 37.22, 28.36, "Muğla", "Mugla", "موغلا"),
  c("sivas", 39.75, 37.02, "Sivas", "Sivas", "سيواس"),
  c("elazig", 38.67, 39.22, "Elazığ", "Elazig", "إلازيغ"),
  c("mardin", 37.31, 40.74, "Mardin", "Mardin", "ماردين"),
  c("rize", 41.02, 40.52, "Rize", "Rize", "ريزة"),
];

export const DEFAULT_CITY = "istanbul";
export const cityById = (id: string | null | undefined) => CITIES.find((x) => x.id === id);
