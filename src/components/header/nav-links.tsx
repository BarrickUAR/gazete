"use client";
// Ana menü satırı. Masaüstünde: fareyle gezilen bağlantının altına çizgi kayarak gelir (fare ayrılınca etkin sayfaya döner);
// alt bölümü olan öğede (Diplomasi ve Dış Politika) fare/odak ile açılır liste. Mobilde yatay kaydırılan bölüm şeridi.
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useId, useRef, useState } from "react";
import { A } from "@/components/a";
import type { MenuItem, MenuLink } from "@/lib/menu";

export type { MenuItem as NavLink };

function Dropdown({ item, foreign, allLabel, onClose }: { item: MenuItem; foreign: boolean; allLabel: string; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: [0.2, 0.8, 0.2, 1] } }}
      exit={{ opacity: 0, y: -3, transition: { duration: 0.1, ease: "easeIn" } }}
      className={`absolute start-0 top-full z-40 w-[280px] border border-line-2 bg-bg pb-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.35)] ${foreign ? "t-foreign" : ""}`}
    >
      <ul className="pt-1.5 font-ui text-[14.5px] font-normal normal-case tracking-normal">
        {item.children!.map((c: MenuLink) => (
          <li key={c.key}>
            <A href={c.href} onClick={onClose} className="block px-4 py-2 text-fg-2 transition-colors duration-100 hover:bg-bg-3 hover:text-head focus-visible:bg-bg-3 focus-visible:outline-none">
              {c.label}
            </A>
          </li>
        ))}
      </ul>
      <A
        href={item.href}
        onClick={onClose}
        className="mx-4 mt-1.5 flex items-center justify-between border-t border-line pt-2.5 pb-1 font-label text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent hover:text-head"
      >
        {allLabel}
        <span aria-hidden className="rtl:-scale-x-100">→</span>
      </A>
    </motion.div>
  );
}

export function NavLinks({
  items,
  extra = [],
  active,
  label,
  allLabel,
  foreign = false,
}: {
  items: MenuItem[];
  extra?: MenuLink[];
  active?: string;
  label: string;
  allLabel: string;
  foreign?: boolean;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const group = useId();
  const mark = hover ?? active;
  // Açılır listeyi kapatmadan önce kısa gecikme: fare bağlantıdan listeye inerken kapanmasın.
  const openNow = (k: string | null) => {
    clearTimeout(timer.current);
    setOpen(k);
  };
  const closeSoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(null), 140);
  };
  const tone = (on: boolean) => (foreign ? (on ? "text-white" : "text-white/75 hover:text-white") : on ? "text-head" : "text-fg-2 hover:text-head");

  return (
    <nav aria-label={label} className="-mx-2.5 min-w-0 flex-1">
      <LayoutGroup id={group}>
        <ul
          onMouseLeave={() => setHover(null)}
          className={`no-scrollbar flex items-center overflow-x-auto whitespace-nowrap lg:overflow-visible ${foreign ? "font-ui text-[14px] font-medium" : "font-label text-[13.5px] font-semibold uppercase tracking-[0.06em]"}`}
        >
          {items.map((n) => {
            const on = active === n.key;
            const kids = !!n.children?.length;
            return (
              <li
                key={n.key}
                className="relative"
                onMouseEnter={() => kids && openNow(n.key)}
                onMouseLeave={() => kids && closeSoon()}
                onFocus={() => kids && openNow(n.key)}
                onBlur={(e) => kids && !e.currentTarget.contains(e.relatedTarget as Node) && closeSoon()}
                onKeyDown={(e) => e.key === "Escape" && setOpen(null)}
              >
                <A
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  aria-haspopup={kids || undefined}
                  aria-expanded={kids ? open === n.key : undefined}
                  onMouseEnter={() => setHover(n.key)}
                  onFocus={() => setHover(n.key)}
                  onBlur={() => setHover(null)}
                  className={`relative flex items-center gap-1 px-2.5 py-3 transition-colors duration-150 2xl:px-3 ${tone(on || hover === n.key)}`}
                >
                  {n.label}
                  {kids && (
                    <svg viewBox="0 0 24 24" aria-hidden className={`hidden h-3.5 w-3.5 opacity-60 transition-transform duration-150 lg:block ${open === n.key ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  )}
                  {mark === n.key && (
                    <motion.span
                      layoutId="nav-mark"
                      aria-hidden
                      transition={{ type: "spring", stiffness: 520, damping: 40, mass: 0.6 }}
                      className={`absolute inset-x-2.5 bottom-0 h-[2px] 2xl:inset-x-3 ${hover && hover !== active ? (foreign ? "bg-white/70" : "bg-fg-3") : foreign ? "bg-crimson" : "bg-accent"}`}
                    />
                  )}
                </A>
                <div className="hidden lg:block">
                  <AnimatePresence>{kids && open === n.key && <Dropdown item={n} foreign={foreign} allLabel={allLabel} onClose={() => setOpen(null)} />}</AnimatePresence>
                </div>
              </li>
            );
          })}
          {extra.length > 0 && (
            <>
              <li aria-hidden className={`mx-2 hidden h-4 w-px shrink-0 md:block ${foreign ? "bg-white/20" : "bg-line-2"}`} />
              {extra.map((n) => {
                const on = active === n.key;
                return (
                  <li key={n.key} className="hidden md:block">
                    <A
                      href={n.href}
                      aria-current={on ? "page" : undefined}
                      onMouseEnter={() => setHover(n.key)}
                      className={`relative block px-2.5 py-3 font-ui text-[13.5px] font-normal normal-case tracking-normal transition-colors duration-150 ${tone(on || hover === n.key)}`}
                    >
                      {n.label}
                      {mark === n.key && (
                        <motion.span layoutId="nav-mark" aria-hidden transition={{ type: "spring", stiffness: 520, damping: 40, mass: 0.6 }} className={`absolute inset-x-2.5 bottom-0 h-[2px] ${hover && hover !== active ? (foreign ? "bg-white/70" : "bg-fg-3") : foreign ? "bg-crimson" : "bg-accent"}`} />
                      )}
                    </A>
                  </li>
                );
              })}
            </>
          )}
        </ul>
      </LayoutGroup>
    </nav>
  );
}
