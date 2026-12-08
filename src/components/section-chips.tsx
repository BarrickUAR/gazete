// Bölüm içi gezinme: üst bölüm ("Tümü") + alt başlıklar. Diplomasi ve Dış Politika vitrininde ve alt bölüm sayfalarında.
import type { Locale } from "@/i18n/config";
import { categoryHref } from "@/lib/menu";
import type { Category } from "@/lib/types";
import { A } from "@/components/a";

const ALL: Record<Locale, string> = { tr: "Tümü", en: "All", ar: "الكل" };

export function SectionChips({ lang, parent, all, current, className = "", foreign = false }: { lang: Locale; parent: Category; all: Category[]; current?: string; className?: string; foreign?: boolean }) {
  const kids = all.filter((c) => c.parent === parent.id).sort((a, b) => a.sort - b.sort);
  if (!kids.length) return null;
  const chip = (on: boolean) =>
    `inline-flex h-9 items-center whitespace-nowrap border px-3.5 font-ui text-[13.5px] transition-colors duration-150 ${
      foreign
        ? on
          ? "border-white bg-white text-navy"
          : "border-white/25 text-white/85 hover:border-white/70 hover:text-white"
        : on
          ? "border-head bg-head text-bg"
          : "border-line-2 text-fg-2 hover:border-fg-3 hover:text-head"
    }`;
  return (
    <nav aria-label={parent.name[lang] || parent.name.tr} className={className}>
      <ul className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0">
        <li>
          <A href={categoryHref(lang, parent)} aria-current={current === parent.id ? "page" : undefined} className={chip(current === parent.id)}>
            {ALL[lang]}
          </A>
        </li>
        {kids.map((c) => (
          <li key={c.id}>
            <A href={categoryHref(lang, c)} aria-current={current === c.id ? "page" : undefined} className={chip(current === c.id)}>
              {c.name[lang] || c.name.tr}
            </A>
          </li>
        ))}
      </ul>
    </nav>
  );
}
