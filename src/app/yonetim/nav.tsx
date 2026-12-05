"use client";
// Yönetim menüsü: gruplu, next/link ile (sayfalar arası tam yükleme yok).
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "./layout";

export function AdminNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const active = (h: string) => (h === "/yonetim" ? path === h : path === h || (path.startsWith(h + "/") && !items.some((i) => i.href !== h && path.startsWith(i.href) && i.href.length > h.length)));
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <nav aria-label="Yönetim" className="overflow-x-auto px-2 pb-2 lg:max-h-[calc(100vh-170px)] lg:overflow-y-auto lg:pb-0">
      <div className="flex gap-1 lg:block lg:space-y-4">
        {groups.map((g) => (
          <div key={g} className="contents lg:block">
            <p className="hidden px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted lg:block">{g}</p>
            <ul className="contents lg:flex lg:flex-col lg:gap-0.5">
              {items
                .filter((i) => i.group === g)
                .map((i) => (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      aria-current={active(i.href) ? "page" : undefined}
                      className={`block whitespace-nowrap rounded-md px-3 py-1.5 text-[14px] transition-colors duration-150 ${active(i.href) ? "bg-bg-3 font-medium text-fg" : "text-fg-3 hover:bg-bg-3 hover:text-fg"}`}
                    >
                      {i.label}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
