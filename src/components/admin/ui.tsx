// Yönetim paneli küçük bileşenleri (sunucu ve istemci ortak).
import type { ReactNode } from "react";
import type { PostStatus, PostType } from "@/lib/types";

export const STATUS_LABEL: Record<PostStatus, string> = { draft: "Taslak", review: "Onay bekliyor", scheduled: "Zamanlandı", published: "Yayında", archived: "Arşivlendi" };
export const TYPE_LABEL: Record<PostType, string> = { haber: "Haber", kose: "Köşe yazısı", rapor: "Rapor" };

const tone: Record<PostStatus, string> = {
  draft: "bg-bg-3 text-fg-3",
  review: "bg-[#fff4d6] text-[#7a5200]",
  scheduled: "bg-[#e6efff] text-[#1f4fa0]",
  published: "bg-[#e3f5ea] text-[#17663a]",
  archived: "bg-bg-3 text-muted",
};

export function StatusBadge({ status }: { status: PostStatus }) {
  return <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-medium ${tone[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-[80ch]">
        <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.015em] sm:text-[30px]">{title}</h1>
        {sub && <p className="mt-1.5 text-[16px] leading-[1.5] text-fg-3">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, className = "", aside, flush = false }: { title?: string; children: ReactNode; className?: string; aside?: ReactNode; flush?: boolean }) {
  return (
    <section className={`rounded-xl border border-line bg-bg-2 shadow-[0_1px_2px_rgb(16_24_40/0.04)] ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          {aside}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

const btnBase = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-[15px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50";
export const btn = {
  primary: `${btnBase} bg-accent text-accent-fg hover:bg-[#184f9f]`,
  secondary: `${btnBase} border border-line-2 bg-bg-2 text-fg-2 hover:border-fg-3 hover:bg-bg`,
  danger: `${btnBase} border border-[#e7b4b4] bg-bg-2 text-[#a42828] hover:bg-[#fdf2f2]`,
};

export const input =
  "w-full rounded-lg border border-line-2 bg-bg-2 px-3.5 py-2.5 text-[16px] text-fg placeholder:text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15";
export const label = "mb-1.5 block text-[14.5px] font-medium text-fg-2";

export function fmtAdminDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(new Date(iso));
}

export function EmptyRow({ cols, children }: { cols: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-12 text-center text-[16px] text-muted">
        {children}
      </td>
    </tr>
  );
}

/** Sunucu aksiyonu yönlendirmesinden gelen ?ok= / ?hata= mesajı. */
export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 300);
  const ok = one(sp.ok);
  const err = one(sp.hata);
  if (!ok && !err) return null;
  return (
    <p role={err ? "alert" : "status"} className={`mb-6 rounded-lg border px-4 py-3.5 text-[16px] ${err ? "border-[#e7b4b4] bg-[#fdf2f2] text-[#a42828]" : "border-[#b5dcc3] bg-[#eef8f1] text-[#17663a]"}`}>
      {err ?? ok}
    </p>
  );
}

export const th = "whitespace-nowrap px-4 py-3 text-start text-[13px] font-semibold uppercase tracking-[0.05em] text-muted";
export const td = "px-4 py-3.5 align-top text-[15.5px]";

/** Kişi avatarı: fotoğraf yoksa baş harfler. */
export function PersonAvatar({ name, src, size = 32 }: { name: string; src?: string | null; size?: number }) {
  const ini = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i, a) => (i === 0 || i === a.length - 1 ? p[0] : ""))
    .join("")
    .slice(0, 2)
    .toLocaleUpperCase("tr-TR");
  if (src && src.startsWith("https://"))
    return <img src={src} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" />;
  return (
    <span aria-hidden style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} className="grid shrink-0 place-items-center rounded-full bg-bg-3 font-semibold text-fg-3">
      {ini || "?"}
    </span>
  );
}

export const SUB_LABEL: Record<string, string> = { trialing: "Denemede", active: "Aktif", past_due: "Ödeme gecikti", canceled: "İptal edildi", expired: "Süresi doldu", pending: "Başlatılmadı" };
export const SUB_TONE: Record<string, string> = {
  trialing: "bg-[#e6efff] text-[#1f4fa0]",
  active: "bg-[#e3f5ea] text-[#17663a]",
  past_due: "bg-[#fff4d6] text-[#7a5200]",
  canceled: "bg-bg-3 text-fg-3",
  expired: "bg-bg-3 text-muted",
  pending: "bg-bg-3 text-muted",
};
export function SubBadge({ status }: { status: string | null | undefined }) {
  if (!status) return <span className="text-[14px] text-muted">—</span>;
  return <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-medium ${SUB_TONE[status] ?? "bg-bg-3 text-fg-3"}`}>{SUB_LABEL[status] ?? status}</span>;
}
