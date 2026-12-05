"use client";
// Footer'ın hareketli parçaları: görselin üstüne iliştirilmiş not kâğıdı ve alttaki dev yazı markası.
// İkisi de görünür alana girince BİR KEZ oynar; "azaltılmış hareket" ayarında doğrudan son hâlinde görünür.
import { motion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Raptiye/ataşla tutturulmuş, hafif eğik not kâğıdı: yukarıdan düşer, yerine oturur. */
export function PinnedNote({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        initial={{ opacity: 0, y: -36, rotate: -11 }}
        whileInView={{ opacity: 1, y: 0, rotate: -3.5 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ type: "spring", stiffness: 140, damping: 16, mass: 0.9 }}
        style={{ transformOrigin: "50% 0%" }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

/** Alt banttaki dev yazı markası: kelimeler sırayla aşağıdan yükselir (Arapçada harf bağı bozulmasın diye kelime bazında). */
export function GiantWordmark({ text, className = "" }: { text: string; className?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.p aria-hidden className={className} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.5 }} transition={{ staggerChildren: 0.12 }}>
        {text.split(" ").map((w, i) => (
          <span key={i} className="me-[0.22em] inline-block overflow-hidden pb-[0.1em] align-bottom last:me-0">
            <motion.span className="inline-block" variants={{ hidden: { y: "105%" }, show: { y: "0%", transition: { duration: 0.9, ease: EASE } } }}>
              {w}
            </motion.span>
          </span>
        ))}
      </motion.p>
    </MotionConfig>
  );
}
