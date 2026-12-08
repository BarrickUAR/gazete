// Üst menü: veritabanındaki "menüde göster" işaretli ana bölümler (+ alt bölümleri) ve sonda sabit "Haberler".
// Saf fonksiyon: sunucu (Shell) gerçek kategorilerle, yükleme iskeleti varsayılanlarla çağırır.
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { href } from "@/i18n/routes";
import { DEFAULT_CATEGORIES } from "./menu-defaults";
import type { Category } from "./types";

export type MenuLink = { key: string; label: string; href: string };
export type MenuItem = MenuLink & { children?: MenuLink[] };

const bySort = (a: Category, b: Category) => a.sort - b.sort;
const name = (c: Category, lang: Locale) => c.name[lang] || c.name.tr;

/** Kategorinin bağlantısı: Dış politika ana bölümü kendi vitrin sayfasına, diğerleri kategori sayfasına gider. */
export function categoryHref(lang: Locale, c: Category) {
  return c.theme === "foreign" && !c.parent ? href(lang, "foreign") : href(lang, "category", c.slug[lang] || c.slug.tr);
}

/** Menüde hangi öğenin "etkin" görüneceği: kategori ya da (alt bölümse) üst bölümü. */
export function menuKeyFor(c: Category, all: Category[]): string {
  const top = c.parent ? (all.find((x) => x.id === c.parent) ?? c) : c;
  return top.theme === "foreign" && !top.parent ? "foreign" : `cat:${top.id}`;
}

export function buildMenu(lang: Locale, categories: Category[]): MenuItem[] {
  // Şema henüz güncellenmediyse (menü işareti yok) varsayılan yapı gösterilir.
  const src = categories.some((c) => c.inMenu) ? categories : DEFAULT_CATEGORIES;
  const tops = src.filter((c) => !c.parent && c.inMenu).sort(bySort);
  const items: MenuItem[] = tops.map((c) => {
    const children = src
      .filter((x) => x.parent === c.id)
      .sort(bySort)
      .map((x) => ({ key: `cat:${x.id}`, label: name(x, lang), href: categoryHref(lang, x) }));
    return { key: menuKeyFor(c, src), label: name(c, lang), href: categoryHref(lang, c), children: children.length ? children : undefined };
  });
  items.push({ key: "news", label: getDict(lang).nav.news, href: href(lang, "news") });
  return items;
}

/** Bir yoldan (pathname) etkin menü anahtarını bulur — istemci tarafı iskelet için. */
export function activeFromPath(items: MenuItem[], path: string): string | undefined {
  const hit = (h: string) => path === h || path.startsWith(h + "/");
  for (const it of items) {
    if (hit(it.href)) return it.key;
    if (it.children?.some((c) => hit(c.href))) return it.key;
  }
  return undefined;
}
