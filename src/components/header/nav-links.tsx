"use client";
// Ana menü bağlantıları: fareyle gezilen bağlantının altına çizgi kayarak gelir; fare ayrılınca etkin sayfaya döner.
import { LayoutGroup, motion } from "motion/react";
import { useId, useState } from "react";
import { A } from "@/components/a";

export type NavLink = { key: string; label: string; href: string };

export function NavLinks({ items, active, label, foreign = false }: { items: NavLink[]; active?: string; label: string; foreign?: boolean }) {
  const [hover, setHover] = useState<string | null>(null);
  const group = useId();
  const mark = hover ?? active;
  return (
    <nav aria-label={label} className="hidden xl:block">
      <LayoutGroup id={group}>
        <ul
          onMouseLeave={() => setHover(null)}
          className={`flex items-center whitespace-nowrap ${foreign ? "font-ui text-[13.5px]" : "font-label text-[13px] font-medium uppercase tracking-[0.1em]"}`}
        >
          {items.map((n) => {
            const on = active === n.key;
            return (
              <li key={n.key} className="relative">
                <A
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  onMouseEnter={() => setHover(n.key)}
                  onFocus={() => setHover(n.key)}
                  onBlur={() => setHover(null)}
                  className={`relative block px-2.5 py-2 2xl:px-3 transition-colors duration-150 ${
                    foreign ? (on || hover === n.key ? "text-white" : "text-white/70") : on || hover === n.key ? "text-fg" : "text-fg-2"
                  }`}
                >
                  {n.label}
                  {mark === n.key && (
                    <motion.span
                      layoutId="nav-mark"
                      aria-hidden
                      transition={{ type: "spring", stiffness: 520, damping: 40, mass: 0.6 }}
                      className={`absolute inset-x-2.5 -bottom-px 2xl:inset-x-3 h-[2px] ${hover && hover !== active ? (foreign ? "bg-white/70" : "bg-fg-3") : "bg-accent"}`}
                    />
                  )}
                </A>
              </li>
            );
          })}
        </ul>
      </LayoutGroup>
    </nav>
  );
}
