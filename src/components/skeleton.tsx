// İskelet (skeleton) yükleme parçaları. Sayfa verisi gelene kadar GERÇEK düzenin hatlarını gösterir:
// aynı ızgara, aynı oranlar, aynı boşluklar → içerik gelince hiçbir şey kaymaz. Parıltı ve gecikmeli beliriş globals.css'te (.sk, .sk-in).
import type { CSSProperties, ReactNode } from "react";

/** Tek blok. w/h Tailwind sınıflarıyla verilir; inv = koyu yüzey üstünde. */
export function Bone({ className = "", style, inv = false }: { className?: string; style?: CSSProperties; inv?: boolean }) {
  return <span aria-hidden style={style} className={`sk ${inv ? "sk-inv" : ""} ${className}`} />;
}

/** Metin satırları (son satır kısa). size: satır yüksekliği sınıfı. */
export function BoneLines({ n = 3, last = "62%", size = "h-3.5", gap = "space-y-2.5", inv = false }: { n?: number; last?: string; size?: string; gap?: string; inv?: boolean }) {
  return (
    <span aria-hidden className={`block ${gap}`}>
      {Array.from({ length: n }, (_, i) => (
        <Bone key={i} inv={inv} className={size} style={{ width: i === n - 1 ? last : `${100 - ((i * 7) % 12)}%` }} />
      ))}
    </span>
  );
}

/** İskeletin dış sarmalı: ekran okuyucuya "yükleniyor" der, görsel kısım gizli; 120 ms gecikmeyle belirir. */
export function SkeletonRoot({ label = "Yükleniyor…", className = "", children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`sk-in ${className}`} aria-busy="true">
      <span role="status" className="sr-only">
        {label}
      </span>
      <div aria-hidden>{children}</div>
    </div>
  );
}
