"use client";
// Yapışkan başlık çerçevesi: sayfa kaydırılınca daralır (group-data-[scrolled]) ve altına ince gölge alır.
// Hareket ayarı "azaltılmış" ise Motion animasyonları atlanır (MotionConfig reducedMotion="user").
import { MotionConfig } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";

export function HeaderFrame({ foreign = false, children }: { foreign?: boolean; children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <header
        data-scrolled={scrolled || undefined}
        className={`group/hdr sticky top-0 z-30 transition-shadow duration-200 ${
          foreign
            ? "bg-navy text-white [--fg:#fff] [--muted:rgb(255_255_255/0.6)] [--line-2:rgb(255_255_255/0.25)] [--line:rgb(255_255_255/0.15)]"
            : "border-b border-line bg-bg text-fg"
        } ${scrolled ? "shadow-[0_8px_24px_-16px_rgba(0,0,0,0.5)]" : ""}`}
      >
        {children}
      </header>
    </MotionConfig>
  );
}
