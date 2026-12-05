// Yönetim paneli için sade, bağımlılıksız grafikler (sunucu bileşeni; JS gerektirmez).
import Link from "next/link";
import type { ReactNode } from "react";

const fmtDay = (d: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const nf = new Intl.NumberFormat("tr-TR");

/** Günlük çubuk grafik: her çubuk bir gün; üzerine gelince tarih + sayı. */
export function DailyBars({ title, data, unit, href }: { title: string; data: { day: string; n: number }[]; unit: string; href?: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((a, d) => a + d.n, 0);
  const last7 = data.slice(-7).reduce((a, d) => a + d.n, 0);
  const prev7 = data.slice(-14, -7).reduce((a, d) => a + d.n, 0);
  const head = (
    <div className="flex items-baseline justify-between gap-3">
      <p className="text-[13px] font-medium text-fg-2">{title}</p>
      <p className="text-[12px] text-muted">son {data.length} gün</p>
    </div>
  );
  return (
    <figure className="rounded-lg border border-line bg-bg-2 p-4">
      {href ? (
        <Link href={href} className="block hover:text-accent">
          {head}
        </Link>
      ) : (
        head
      )}
      <p className="mt-1 flex items-baseline gap-2">
        <span className="text-[24px] font-semibold tnum">{nf.format(total)}</span>
        <span className="text-[12.5px] text-muted">{unit}</span>
        <Delta now={last7} before={prev7} label="son 7 gün" />
      </p>
      <div className="mt-3 flex h-20 items-end gap-[3px]" role="img" aria-label={`${title}: son ${data.length} günde ${total} ${unit}`}>
        {data.map((d) => (
          <span key={d.day} title={`${fmtDay(d.day)}: ${d.n}`} className="group relative flex h-full flex-1 items-end">
            <span className={`w-full rounded-[2px] ${d.n ? "bg-accent/80 group-hover:bg-accent" : "bg-line"}`} style={{ height: d.n ? `${Math.max(6, (d.n / max) * 100)}%` : "3px" }} />
          </span>
        ))}
      </div>
      <figcaption className="mt-1.5 flex justify-between text-[11.5px] text-muted tnum">
        <span>{data[0] && fmtDay(data[0].day)}</span>
        <span>{data.at(-1) && fmtDay(data.at(-1)!.day)}</span>
      </figcaption>
    </figure>
  );
}

/** Önceki döneme göre değişim (yalnız metin; renk yönü belirtir). */
export function Delta({ now, before, label }: { now: number; before: number; label?: string }) {
  if (!now && !before) return null;
  const diff = now - before;
  const pct = before ? Math.round((diff / before) * 100) : null;
  const tone = diff > 0 ? "text-[#17663a]" : diff < 0 ? "text-[#a42828]" : "text-muted";
  return (
    <span className={`text-[12px] tnum ${tone}`} title={label ? `${label}: ${now} (önceki: ${before})` : undefined}>
      {diff > 0 ? "▲" : diff < 0 ? "▼" : "="} {pct === null ? `+${now}` : `${pct > 0 ? "+" : ""}${pct}%`}
    </span>
  );
}

/** Sayı kartı. */
export function Kpi({ label, value, sub, href, children }: { label: string; value: number | string; sub?: ReactNode; href?: string; children?: ReactNode }) {
  const body = (
    <>
      <p className="text-[12.5px] text-muted">{label}</p>
      <p className="mt-1 text-[26px] font-semibold leading-none tnum">{typeof value === "number" ? nf.format(value) : value}</p>
      {sub && <p className="mt-2 text-[12.5px] text-fg-3">{sub}</p>}
      {children}
    </>
  );
  const cls = "block rounded-lg border border-line bg-bg-2 p-4";
  return href ? (
    <Link href={href} className={`${cls} transition-colors duration-150 hover:border-fg-3`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Yatay oran çubuğu (ör. abonelik dağılımı). */
export function Split({ parts }: { parts: { label: string; n: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.n, 0);
  if (!total) return <p className="text-[13px] text-muted">Henüz veri yok.</p>;
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-line">
        {parts.map((p) => (p.n ? <span key={p.label} title={`${p.label}: ${p.n}`} style={{ width: `${(p.n / total) * 100}%`, background: p.color }} /> : null))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-fg-3">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            {p.label} <span className="text-fg tnum">{nf.format(p.n)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
