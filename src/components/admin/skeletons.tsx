// Yönetim paneli yükleme iskeletleri. Kenar çubuğu layout'ta kaldığı için yalnız içerik alanı çizilir;
// her iskelet ilgili sayfanın gerçek bileşenlerini (PageHead, Card, tablo, ızgara) aynı ölçülerle taklit eder.
import type { ReactNode } from "react";
import { Bone, BoneLines, SkeletonRoot } from "@/components/skeleton";

const card = "rounded-xl border border-line bg-bg-2 shadow-[0_1px_2px_rgb(16_24_40/0.04)]";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ───────── ortak parçalar ───────── */

function Root({ label = "Sayfa yükleniyor…", children }: { label?: string; children: ReactNode }) {
  return <SkeletonRoot label={label}>{children}</SkeletonRoot>;
}

/** PageHead: 28-30px başlık + açıklama + sağda aksiyon düğmeleri. */
function Head({ actions = 1, sub = true }: { actions?: number; sub?: boolean }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-1">
        <Bone className="h-8 w-[min(260px,70%)] rounded-md" />
        {sub && <Bone className="mt-3 h-4 w-[min(520px,90%)] rounded-md" />}
      </div>
      {actions > 0 && (
        <div className="flex gap-2">
          {range(actions).map((i) => (
            <Bone key={i} className={`h-10 rounded-lg ${i === actions - 1 ? "w-32" : "w-24"}`} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Card: başlık şeridi + gövde. */
function CardSkel({ title = true, children, className = "", flush = false }: { title?: boolean; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={`${card} ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <Bone className="h-[18px] w-40 rounded-md" />
          <Bone className="h-3 w-14 rounded-md" />
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

/** Sayı kutucukları (pano, aboneler, sosyal). */
function Stats({ n, cls }: { n: number; cls: string }) {
  return (
    <div className={`grid gap-3 ${cls}`}>
      {range(n).map((i) => (
        <div key={i} className={`${card} p-4`}>
          <Bone className="h-3 w-24 rounded-md" />
          <Bone className="mt-3.5 h-8 w-16 rounded-md" />
          <Bone className="mt-2.5 h-2.5 w-20 rounded-md" />
        </div>
      ))}
    </div>
  );
}

/** Filtre satırı: arama + seçim kutuları. */
function Filters({ selects = 2 }: { selects?: number }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Bone className="h-10 w-[min(320px,100%)] rounded-lg" />
      {range(selects).map((i) => (
        <Bone key={i} className="h-10 w-36 rounded-lg" />
      ))}
      <Bone className="h-10 w-20 rounded-lg" />
    </div>
  );
}

type Col = { w: string; kind?: "text" | "two" | "pill" | "avatar" | "num"; hide?: string };

const cellCls = (c: Col, i: number) => `${c.hide ?? ""} ${i === 0 ? "min-w-0 flex-1" : "shrink-0"}`;

/** Tablo: başlık satırı + gövde satırları. Sütunlar gerçek tabloya göre verilir. */
function Table({ cols, rows = 9 }: { cols: Col[]; rows?: number }) {
  return (
    <div className={`overflow-hidden ${card}`}>
      <div className="flex items-center gap-6 border-b border-line bg-bg-3/60 px-4 py-3">
        {cols.map((c, i) => (
          <span key={i} className={cellCls(c, i)} style={i === 0 ? undefined : { width: c.w }}>
            <Bone className={`h-2.5 rounded ${i === 0 ? "w-16" : "w-[70%]"} ${c.kind === "num" ? "ms-auto" : ""}`} />
          </span>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {range(rows).map((r) => (
          <li key={r} className="flex items-center gap-6 px-4 py-3.5">
            {cols.map((c, i) => {
              const vary = ["92%", "74%", "85%", "63%", "80%"][(r + i) % 5];
              const inner =
                c.kind === "avatar" ? (
                  <span className="flex items-center gap-3">
                    <Bone className="h-8 w-8 shrink-0 rounded-full" />
                    <span className="min-w-0 flex-1">
                      <Bone className="h-3.5 rounded" style={{ width: vary }} />
                      <Bone className="mt-1.5 h-2.5 w-[55%] rounded" />
                    </span>
                  </span>
                ) : c.kind === "two" ? (
                  <>
                    <Bone className="h-4 rounded" style={{ width: vary }} />
                    <Bone className="mt-1.5 h-2.5 w-[40%] rounded" />
                  </>
                ) : c.kind === "pill" ? (
                  <Bone className="h-6 w-[78%] rounded-md" />
                ) : c.kind === "num" ? (
                  <Bone className="ms-auto h-3 w-[60%] rounded" />
                ) : (
                  <Bone className="h-3 rounded" style={{ width: vary }} />
                );
              return (
                <span key={i} className={cellCls(c, i)} style={i === 0 ? undefined : { width: c.w }}>
                  {inner}
                </span>
              );
            })}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Kart listesi (yorumlar, mesajlar). */
function Entries({ n = 5 }: { n?: number }) {
  return (
    <ul className="space-y-3">
      {range(n).map((i) => (
        <li key={i} className="rounded-lg border border-line bg-bg-2 p-4">
          <div className="flex items-center gap-3">
            <Bone className="h-8 w-8 shrink-0 rounded-full" />
            <span className="min-w-0 flex-1">
              <Bone className="h-3.5 w-40 rounded" />
              <Bone className="mt-1.5 h-2.5 w-56 max-w-full rounded" />
            </span>
            <Bone className="hidden h-6 w-20 rounded-md sm:block" />
          </div>
          <div className="mt-4">
            <BoneLines n={i % 2 ? 2 : 3} size="h-3.5" gap="space-y-2" last={i % 2 ? "48%" : "66%"} />
          </div>
          <div className="mt-4 flex gap-2">
            <Bone className="h-9 w-24 rounded-lg" />
            <Bone className="h-9 w-20 rounded-lg" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Form alanları (etiket + giriş kutusu). */
function Fields({ n = 3, cols = "" }: { n?: number; cols?: string }) {
  return (
    <div className={`grid gap-4 ${cols}`}>
      {range(n).map((i) => (
        <div key={i}>
          <Bone className="h-3 w-24 rounded" />
          <Bone className="mt-2 h-[46px] w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

/* ───────── sayfalar ───────── */

/** Genel (yedek) panel iskeleti. */
export function AdminPageSkeleton() {
  return (
    <Root>
      <Head />
      <Stats n={4} cls="grid-cols-2 lg:grid-cols-4" />
      <div className="mt-6">
        <Table cols={[{ w: "", kind: "two" }, { w: "7rem", kind: "pill", hide: "hidden sm:block" }, { w: "8rem", kind: "num", hide: "hidden md:block" }]} />
      </div>
    </Root>
  );
}

/** Pano: sayı kutuları + grafik + onay/zamanlama kartları + liderlik tabloları. */
export function DashboardSkeleton() {
  return (
    <Root label="Pano yükleniyor…">
      <Head actions={2} />
      <Stats n={6} cls="grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6" />
      <CardSkel className="mt-6">
        <div className="flex h-[220px] items-end gap-[3%]">
          {[38, 52, 44, 70, 58, 82, 64, 90, 72, 60, 78, 95, 68, 84].map((h, i) => (
            <Bone key={i} className="flex-1 rounded-t" style={{ height: `${h}%` }} />
          ))}
        </div>
        <div className="mt-3 flex justify-between">
          {range(5).map((i) => (
            <Bone key={i} className="h-2.5 w-10 rounded" />
          ))}
        </div>
      </CardSkel>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {range(2).map((k) => (
          <CardSkel key={k} flush>
            <ul className="divide-y divide-line">
              {range(4).map((i) => (
                <li key={i} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="min-w-0 flex-1">
                    <Bone className="h-4 w-[80%] rounded" />
                    <Bone className="mt-1.5 h-2.5 w-36 rounded" />
                  </span>
                  <Bone className="h-6 w-20 rounded-md" />
                </li>
              ))}
            </ul>
          </CardSkel>
        ))}
      </div>
      <div className="mt-6 grid gap-3 lg:grid-cols-3">
        {range(3).map((k) => (
          <CardSkel key={k}>
            <ul className="space-y-3">
              {range(5).map((i) => (
                <li key={i} className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-x-3">
                  <Bone className="h-2.5 w-3 rounded" />
                  <Bone className="h-3.5 rounded" style={{ width: ["90%", "72%", "84%", "66%", "78%"][i] }} />
                  <Bone className="h-2.5 w-6 rounded" />
                </li>
              ))}
            </ul>
          </CardSkel>
        ))}
      </div>
    </Root>
  );
}

/** Yazılar: filtreler + 7 sütunlu tablo + sayfalama. */
export function PostsSkeleton() {
  return (
    <Root label="Yazılar yükleniyor…">
      <Head />
      <Filters selects={3} />
      <Table
        rows={10}
        cols={[
          { w: "", kind: "two" },
          { w: "5.5rem", hide: "hidden md:block" },
          { w: "8rem", hide: "hidden lg:block" },
          { w: "4.5rem", hide: "hidden xl:block" },
          { w: "6.5rem", kind: "pill" },
          { w: "5rem", kind: "num", hide: "hidden xl:block" },
          { w: "8rem", kind: "num", hide: "hidden sm:block" },
        ]}
      />
      <div className="mt-4 flex items-center justify-between">
        <Bone className="h-3 w-32 rounded" />
        <div className="flex gap-2">
          <Bone className="h-10 w-24 rounded-lg" />
          <Bone className="h-10 w-24 rounded-lg" />
        </div>
      </div>
    </Root>
  );
}

/** Yazı düzenleyici: araç çubuğu + yaz/önizle bölünmüş görünüm. */
export function EditorSkeleton() {
  return (
    <Root label="Düzenleyici yükleniyor…">
      <div className="sticky top-0 z-10 mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-bg-2 px-4 py-3">
        <Bone className="h-9 w-9 rounded-lg" />
        <Bone className="h-9 w-[min(260px,40%)] rounded-lg" />
        <Bone className="hidden h-9 w-44 rounded-lg md:block" />
        <span className="flex-1" />
        <Bone className="hidden h-10 w-24 rounded-lg sm:block" />
        <Bone className="h-10 w-32 rounded-lg" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-5">
          <div className="flex gap-2">
            {range(3).map((i) => (
              <Bone key={i} className="h-9 w-16 rounded-lg" />
            ))}
          </div>
          <section className={`${card} space-y-5 p-5`}>
            <div>
              <Bone className="h-3 w-16 rounded" />
              <Bone className="mt-2 h-14 w-full rounded-lg" />
            </div>
            <div>
              <Bone className="h-3 w-20 rounded" />
              <Bone className="mt-2 h-20 w-full rounded-lg" />
            </div>
            <div className="overflow-hidden rounded-lg border border-line">
              <div className="flex flex-wrap gap-1.5 border-b border-line bg-bg-3/60 p-2">
                {range(11).map((i) => (
                  <Bone key={i} className="h-8 w-8 rounded-md" />
                ))}
              </div>
              <div className="space-y-6 p-4">
                <BoneLines n={4} size="h-3.5" last="72%" />
                <BoneLines n={3} size="h-3.5" last="45%" />
                <BoneLines n={4} size="h-3.5" last="60%" />
              </div>
            </div>
          </section>
          <CardSkel>
            <Fields n={4} cols="sm:grid-cols-2" />
          </CardSkel>
        </div>
        {/* Canlı önizleme sütunu */}
        <section className={`hidden overflow-hidden xl:block ${card}`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <Bone className="h-3.5 w-28 rounded" />
            <div className="flex gap-1.5">
              {range(3).map((i) => (
                <Bone key={i} className="h-8 w-8 rounded-md" />
              ))}
            </div>
          </div>
          <div className="bg-bg p-6">
            <Bone className="aspect-[16/9] w-full rounded-none" />
            <Bone className="mt-6 h-2.5 w-32 rounded" />
            <Bone className="mt-4 h-9 w-[92%] rounded" />
            <Bone className="mt-2 h-9 w-[60%] rounded" />
            <div className="mt-5">
              <BoneLines n={2} size="h-4" last="70%" />
            </div>
            <div className="mt-7 space-y-6">
              <BoneLines n={5} size="h-3.5" last="80%" />
              <BoneLines n={4} size="h-3.5" last="52%" />
            </div>
          </div>
        </section>
      </div>
    </Root>
  );
}

/** Görseller: yükleme alanı + 4/3 küçük resim ızgarası + yan panel. */
export function MediaSkeleton() {
  return (
    <Root label="Görseller yükleniyor…">
      <Head />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <Filters selects={1} />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {range(12).map((i) => (
              <li key={i} className="overflow-hidden rounded-lg border border-line bg-bg-2">
                <Bone className="aspect-[4/3] w-full rounded-none" />
                <div className="p-2.5">
                  <Bone className="h-3 w-[80%] rounded" />
                  <Bone className="mt-1.5 h-2.5 w-[50%] rounded" />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <CardSkel>
          <Bone className="h-40 w-full rounded-lg" />
          <div className="mt-4">
            <Fields n={2} />
          </div>
        </CardSkel>
      </div>
    </Root>
  );
}

/** Ekip ve yetkiler: ekip tablosu + yan kartlar (kişi ekle, bilgiler) + görev matrisi. */
export function TeamSkeleton() {
  return (
    <Root label="Ekip yükleniyor…">
      <Head actions={0} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <Table rows={6} cols={[{ w: "", kind: "avatar" }, { w: "7rem", kind: "pill" }, { w: "8rem", hide: "hidden md:block" }, { w: "6rem", kind: "num", hide: "hidden sm:block" }]} />
          <CardSkel flush>
            <div className="grid grid-cols-6 gap-px bg-line">
              {range(36).map((i) => (
                <span key={i} className="bg-bg-2 px-3 py-3">
                  <Bone className={`h-3 rounded ${i % 6 === 0 ? "w-[85%]" : "mx-auto w-4"}`} />
                </span>
              ))}
            </div>
          </CardSkel>
        </div>
        <div className="space-y-4">
          <CardSkel>
            <Fields n={3} />
            <Bone className="mt-5 h-10 w-full rounded-lg" />
          </CardSkel>
          <CardSkel>
            <BoneLines n={4} size="h-3" gap="space-y-3" last="60%" />
          </CardSkel>
        </div>
      </div>
    </Root>
  );
}

/** Üyeler: arama + kişi tablosu. */
export function MembersSkeleton() {
  return (
    <Root label="Üyeler yükleniyor…">
      <Head actions={0} />
      <Filters selects={1} />
      <Table rows={10} cols={[{ w: "", kind: "avatar" }, { w: "7rem", kind: "pill" }, { w: "8rem", hide: "hidden md:block" }, { w: "7rem", kind: "num", hide: "hidden sm:block" }]} />
    </Root>
  );
}

/** Aboneler: 4 sayı + tablo + "ücretsiz erişim" yan kartı. */
export function SubscribersSkeleton() {
  return (
    <Root label="Aboneler yükleniyor…">
      <Head actions={0} />
      <div className="mb-6">
        <Stats n={4} cls="grid-cols-2 sm:grid-cols-4" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Table rows={8} cols={[{ w: "", kind: "avatar" }, { w: "6.5rem", kind: "pill" }, { w: "6rem", hide: "hidden md:block" }, { w: "7rem", kind: "num", hide: "hidden sm:block" }]} />
        <CardSkel>
          <Fields n={2} />
          <Bone className="mt-5 h-10 w-full rounded-lg" />
        </CardSkel>
      </div>
    </Root>
  );
}

/** Yorumlar: filtre sekmeleri + yorum kartları. */
export function CommentsSkeleton() {
  return (
    <Root label="Yorumlar yükleniyor…">
      <Head actions={0} />
      <div className="mb-4 flex flex-wrap gap-2">
        {range(4).map((i) => (
          <Bone key={i} className="h-9 w-24 rounded-lg" />
        ))}
      </div>
      <Entries n={5} />
    </Root>
  );
}

/** Mesajlar: mesaj kartları + bülten yan kartı. */
export function MessagesSkeleton() {
  return (
    <Root label="Mesajlar yükleniyor…">
      <Head actions={0} />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Entries n={4} />
        <CardSkel>
          <ul className="space-y-3">
            {range(7).map((i) => (
              <li key={i} className="flex justify-between gap-2">
                <Bone className="h-3 rounded" style={{ width: ["62%", "48%", "70%", "55%", "66%", "44%", "58%"][i] }} />
                <Bone className="h-2.5 w-14 rounded" />
              </li>
            ))}
          </ul>
        </CardSkel>
      </div>
    </Root>
  );
}

/** Site ayarları: art arda form kartları. */
export function SettingsSkeleton() {
  return (
    <Root label="Ayarlar yükleniyor…">
      <Head actions={0} />
      <div className="grid max-w-[980px] gap-6">
        <CardSkel>
          <Fields n={4} cols="sm:grid-cols-4" />
        </CardSkel>
        <CardSkel>
          <Fields n={3} cols="sm:grid-cols-3" />
          <Bone className="mt-4 h-28 w-full rounded-lg" />
        </CardSkel>
        <CardSkel>
          <Fields n={3} cols="lg:grid-cols-3" />
        </CardSkel>
        <div className="flex justify-end">
          <Bone className="h-10 w-32 rounded-lg" />
        </div>
      </div>
    </Root>
  );
}

/** İşlem kayıtları / bildirim dökümü gibi tek tablolu sayfalar. */
export function LogSkeleton() {
  return (
    <Root label="Kayıtlar yükleniyor…">
      <Head actions={0} />
      <Filters selects={2} />
      <Table rows={12} cols={[{ w: "", kind: "avatar" }, { w: "8rem", kind: "pill", hide: "hidden sm:block" }, { w: "12rem", hide: "hidden lg:block" }, { w: "8rem", kind: "num" }]} />
    </Root>
  );
}

/** Sosyal paylaşım: hesap kutuları + paylaşım günlüğü. */
export function SocialSkeleton() {
  return (
    <Root label="Sosyal paylaşım yükleniyor…">
      <Head actions={0} />
      <div className="mb-6">
        <Stats n={4} cls="sm:grid-cols-2 xl:grid-cols-4" />
      </div>
      <Table rows={8} cols={[{ w: "", kind: "two" }, { w: "5rem", kind: "pill" }, { w: "6.5rem", kind: "pill" }, { w: "8rem", kind: "num", hide: "hidden sm:block" }]} />
    </Root>
  );
}

/** Kategoriler ve etiketler: iki tablolu kart. */
export function TaxonomySkeleton() {
  return (
    <Root label="Kategoriler yükleniyor…">
      <Head actions={0} />
      <div className="space-y-6">
        <Table rows={6} cols={[{ w: "", kind: "two" }, { w: "6rem", kind: "pill", hide: "hidden sm:block" }, { w: "5rem", kind: "num" }, { w: "6rem", kind: "num", hide: "hidden md:block" }]} />
        <Table rows={6} cols={[{ w: "", kind: "two" }, { w: "5rem", kind: "num" }, { w: "6rem", kind: "num", hide: "hidden md:block" }]} />
      </div>
    </Root>
  );
}

/** Bildirim merkezi: filtre sekmeleri + gün gruplu satırlar. */
export function NotificationsSkeleton() {
  return (
    <Root label="Bildirimler yükleniyor…">
      <Head actions={1} />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <div className="mb-4 flex gap-2">
            {range(3).map((i) => (
              <Bone key={i} className="h-9 w-24 rounded-lg" />
            ))}
          </div>
          {range(2).map((g) => (
            <div key={g} className="mb-6">
              <Bone className="mb-3 h-3 w-20 rounded" />
              <ul className={`divide-y divide-line overflow-hidden ${card}`}>
                {range(g ? 3 : 4).map((i) => (
                  <li key={i} className="flex gap-3.5 px-4 py-3.5">
                    <Bone className="h-9 w-9 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <Bone className="h-3.5 rounded" style={{ width: ["72%", "58%", "80%", "64%"][i] }} />
                      <Bone className="mt-2 h-3 w-[45%] rounded" />
                    </span>
                    <Bone className="h-2.5 w-12 rounded" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <CardSkel>
          <ul className="space-y-3.5">
            {range(6).map((i) => (
              <li key={i} className="flex items-center justify-between gap-3">
                <Bone className="h-3 w-[60%] rounded" />
                <Bone className="h-5 w-9 rounded-full" />
              </li>
            ))}
          </ul>
        </CardSkel>
      </div>
    </Root>
  );
}
