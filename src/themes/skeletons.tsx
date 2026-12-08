// Sitenin yükleme iskeletleri. Her biri ilgili sayfanın GERÇEK ızgarasını, oranlarını ve boşluklarını izler
// (Container, 12 sütun, görsel oranları, satır yükseklikleri) → içerik geldiğinde göz aynı yere bakmaya devam eder.
import { Bone, BoneLines } from "@/components/skeleton";
import { SiteSkeletonFrame } from "@/components/site-skeleton-frame";
import { Container } from "@/components/ui";

/* ───────── ortak parçalar ───────── */

const Crumbs = () => (
  <span className="flex items-center gap-2">
    <Bone className="h-2.5 w-16" />
    <span className="text-line-2">/</span>
    <Bone className="h-2.5 w-24" />
  </span>
);

/** Liste sayfalarının büyük başlık bloğu (ListPage / ArchiveFrame ile aynı). */
function PageHeader({ kicker = true }: { kicker?: boolean }) {
  return (
    <header className="mt-8 grid gap-6 border-b border-line-2 pb-10 lg:grid-cols-12">
      <div className="lg:col-span-8">
        {kicker && <Bone className="h-3 w-28" />}
        <Bone className="mt-5 h-[44px] w-[min(520px,85%)] sm:h-[68px]" />
      </div>
      <div className="self-end lg:col-span-4">
        <BoneLines n={3} size="h-3.5" last="70%" />
      </div>
    </header>
  );
}

/** PostCard: görsel + etiket + başlık + özet. */
function CardSkel({ ratio = "aspect-[16/10]", big = false }: { ratio?: string; big?: boolean }) {
  return (
    <div>
      <Bone className={`${ratio} w-full`} />
      <div className="mt-4">
        <Bone className="h-2.5 w-36" />
        <Bone className={`mt-3.5 w-[94%] ${big ? "h-9 sm:h-11" : "h-6"}`} />
        <Bone className={`mt-2 w-[68%] ${big ? "h-9 sm:h-11" : "h-6"}`} />
        <div className="mt-4">
          <BoneLines n={2} size="h-3" last="55%" />
        </div>
      </div>
    </div>
  );
}

/** PostRow: numara · (etiket, başlık, özet, tarih) · küçük görsel. */
function RowSkel() {
  return (
    <li className="grid grid-cols-[1fr_96px] gap-x-5 border-b border-line py-5 sm:grid-cols-[3rem_1fr_160px] sm:gap-x-6">
      <Bone className="hidden h-2.5 w-5 sm:block" />
      <div className="min-w-0">
        <Bone className="h-2.5 w-32" />
        <Bone className="mt-3 h-6 w-[88%] sm:h-7" />
        <Bone className="mt-2 h-3 w-[72%]" />
        <Bone className="mt-3.5 h-2.5 w-28" />
      </div>
      <Bone className="aspect-[4/3] w-full" />
    </li>
  );
}

/** SectionTitle: üst çizgi + kicker + büyük italik başlık + "tümü" bağlantısı. */
function SectionHead() {
  return (
    <div className="flex items-end justify-between gap-6 border-t border-line-2 pt-5">
      <div>
        <Bone className="h-2.5 w-24" />
        <Bone className="mt-4 h-10 w-[min(340px,70vw)] sm:h-12" />
      </div>
      <Bone className="hidden h-2.5 w-20 sm:block" />
    </div>
  );
}

/* ───────── anasayfa ───────── */

export function HomeSkeleton() {
  return (
    <SiteSkeletonFrame>
      {/* Manşet: tam genişlik fotoğraf + başlık bloğu */}
      <Bone className="h-[52vh] min-h-[340px] w-full" />
      <Container className="grid gap-8 pb-16 pt-10 lg:grid-cols-12 lg:pt-12">
        <div className="lg:col-span-8">
          <Bone className="h-3 w-64" />
          <Bone className="mt-6 h-[44px] w-[96%] sm:h-[64px] lg:h-[80px]" />
          <Bone className="mt-3 h-[44px] w-[72%] sm:h-[64px] lg:h-[80px]" />
        </div>
        <div className="flex flex-col justify-end gap-6 lg:col-span-4 lg:border-s lg:border-line-2 lg:ps-8">
          <BoneLines n={4} size="h-4" gap="space-y-3" last="58%" />
          <div className="flex items-center gap-5">
            <Bone className="h-11 w-36" />
            <Bone className="h-2.5 w-14" />
          </div>
        </div>
      </Container>
      {/* Son dakika şeridi */}
      <div className="border-y border-line bg-bg-3">
        <Container className="flex items-center gap-5 py-3">
          <Bone className="h-5 w-24 bg-bg-2" />
          <Bone className="h-3.5 w-[min(640px,60%)] bg-bg-2" />
        </Container>
      </div>
      {/* Muhabir defteri */}
      <Container className="py-20">
        <SectionHead />
        <ol className="mt-10 border-t border-line">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="grid grid-cols-[2.5rem_1fr] items-center gap-x-4 gap-y-2 border-b border-line py-5 sm:grid-cols-[3rem_14rem_1fr_8rem] sm:gap-x-6">
              <Bone className="h-2.5 w-5" />
              <Bone className="h-7 w-32 sm:h-8" />
              <Bone className="col-start-2 h-4 w-[85%] sm:col-start-auto" />
              <Bone className="col-start-2 h-2.5 w-20 sm:col-start-auto sm:ms-auto" />
            </li>
          ))}
        </ol>
      </Container>
      {/* Köşe yazıları */}
      <section className="border-t border-line bg-bg-2">
        <Container className="py-20">
          <SectionHead />
          <div className="mt-10 grid gap-12 lg:grid-cols-2">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="grid grid-cols-5 gap-5 border-b border-line pb-9">
                <Bone className="col-span-2 aspect-[4/5] w-full" />
                <div className="col-span-3">
                  <Bone className="h-2.5 w-24" />
                  <Bone className="mt-4 h-7 w-[92%]" />
                  <Bone className="mt-2 h-7 w-[64%]" />
                  <div className="mt-5">
                    <BoneLines n={3} size="h-3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </SiteSkeletonFrame>
  );
}

/* ───────── liste sayfaları (haberler, köşe yazıları, raporlar, kategori, etiket) ───────── */

export function ListSkeleton() {
  return (
    <SiteSkeletonFrame>
      <Container className="pb-24 pt-10">
        <Crumbs />
        <PageHeader />
        <div className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <CardSkel big />
          </div>
          <div className="lg:col-span-5">
            <CardSkel ratio="aspect-[4/3]" />
          </div>
        </div>
        <ol className="mt-14 border-t border-line-2">
          {Array.from({ length: 5 }, (_, i) => (
            <RowSkel key={i} />
          ))}
        </ol>
      </Container>
    </SiteSkeletonFrame>
  );
}

/* ───────── yazı detayı (haber, köşe yazısı, rapor) ───────── */

export function ArticleSkeleton() {
  return (
    <SiteSkeletonFrame>
      <Bone className="h-[46vh] min-h-[300px] w-full" />
      <Container className="grid gap-x-12 gap-y-10 pb-20 pt-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Crumbs />
          <Bone className="mt-8 h-3 w-48" />
          <Bone className="mt-6 h-[40px] w-[96%] sm:h-[56px] lg:h-[66px]" />
          <Bone className="mt-3 h-[40px] w-[70%] sm:h-[56px] lg:h-[66px]" />
          <div className="mt-7 max-w-[62ch]">
            <BoneLines n={2} size="h-[18px]" gap="space-y-3" last="78%" />
          </div>
          {/* Künye satırı: yazar + tarih · paylaşım */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-5 border-y border-line py-5">
            <div className="flex items-center gap-3">
              <Bone className="h-11 w-11 rounded-full" />
              <span>
                <Bone className="h-3.5 w-32" />
                <Bone className="mt-2 h-2.5 w-44" />
              </span>
            </div>
            <div className="flex gap-2">
              {Array.from({ length: 4 }, (_, i) => (
                <Bone key={i} className="h-9 w-9" />
              ))}
            </div>
          </div>
          {/* Metin: okuma genişliğinde paragraflar */}
          <div className="mt-10 max-w-[68ch] space-y-8">
            <BoneLines n={5} size="h-4" gap="space-y-3.5" last="82%" />
            <BoneLines n={4} size="h-4" gap="space-y-3.5" last="46%" />
            <Bone className="h-7 w-[50%]" />
            <BoneLines n={5} size="h-4" gap="space-y-3.5" last="64%" />
          </div>
        </div>
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="space-y-10">
            <div className="grid grid-cols-[64px_1fr] items-center gap-4 border-t border-line-2 pt-5">
              <Bone className="h-16 w-16" />
              <span>
                <Bone className="h-5 w-36" />
                <Bone className="mt-2.5 h-2.5 w-48" />
              </span>
            </div>
            <div className="border-t border-line-2 pt-5">
              <Bone className="h-2.5 w-28" />
              <ol className="mt-2">
                {Array.from({ length: 5 }, (_, i) => (
                  <li key={i} className="grid grid-cols-[1.75rem_1fr] gap-2 border-b border-line py-3.5">
                    <Bone className="h-2.5 w-4" />
                    <span>
                      <Bone className="h-3.5 w-[95%]" />
                      <Bone className="mt-1.5 h-3.5 w-[60%]" />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </aside>
      </Container>
    </SiteSkeletonFrame>
  );
}

/* ───────── Dış Haberler (T8, lacivert) ───────── */

export function ForeignSkeleton() {
  return (
    <SiteSkeletonFrame theme="foreign">
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-[1240px] gap-10 px-5 pb-16 pt-10 lg:grid-cols-12 lg:px-8 lg:pb-20 lg:pt-12">
          <div className="flex flex-col lg:col-span-7">
            <Bone inv className="h-10 w-64 sm:h-12" />
            <span className="mb-4 mt-10 block h-[7px] w-[26px] bg-crimson/60" />
            <Bone inv className="h-3 w-40" />
            <Bone inv className="mt-6 h-[42px] w-[94%] sm:h-[58px]" />
            <Bone inv className="mt-3 h-[42px] w-[66%] sm:h-[58px]" />
            <div className="mt-6 max-w-[48ch]">
              <BoneLines inv n={3} size="h-4" gap="space-y-3" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="border border-white/20 p-2.5">
              <Bone inv className="aspect-[4/5] w-full" />
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1240px] px-5 py-16 lg:px-8 lg:py-20">
        <div className="flex items-end justify-between border-b-2 border-navy pb-4">
          <Bone className="h-10 w-56" />
          <Bone className="h-3 w-20" />
        </div>
        <ol className="grid md:grid-cols-2 md:gap-x-14">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="grid grid-cols-[2.75rem_1fr] gap-x-3 border-b border-line py-6">
              <Bone className="h-7 w-7" />
              <span>
                <Bone className="h-2.5 w-28" />
                <Bone className="mt-3 h-6 w-[92%]" />
                <Bone className="mt-2 h-3 w-[70%]" />
              </span>
            </li>
          ))}
        </ol>
      </section>
    </SiteSkeletonFrame>
  );
}

/* ───────── arşiv (arama + liste + yıl/ay) ───────── */

export function ArchiveSkeleton() {
  return (
    <SiteSkeletonFrame>
      <Container className="pb-24 pt-10">
        <Crumbs />
        <PageHeader kicker={false} />
        <div className="mt-10 grid gap-12 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_9rem_10rem_auto]">
              <Bone className="h-[46px] sm:col-span-2 xl:col-span-1" />
              <Bone className="h-[46px]" />
              <Bone className="h-[46px]" />
              <Bone className="h-[46px] w-full xl:w-28" />
            </div>
            <Bone className="mt-8 h-3 w-40" />
            <ol className="mt-4 border-t border-line-2">
              {Array.from({ length: 6 }, (_, i) => (
                <RowSkel key={i} />
              ))}
            </ol>
          </div>
          <aside className="lg:col-span-4">
            <Bone className="h-2.5 w-24" />
            <ul className="mt-4 border-t border-line-2">
              {Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="border-b border-line py-4">
                  <div className="flex items-center justify-between">
                    <Bone className="h-6 w-16" />
                    <Bone className="h-2.5 w-10" />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Array.from({ length: 6 }, (_, j) => (
                      <Bone key={j} className="h-7 w-11" />
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </Container>
    </SiteSkeletonFrame>
  );
}

/* ───────── hesabım ───────── */

export function AccountSkeleton() {
  return (
    <SiteSkeletonFrame>
      <Container className="pb-24 pt-10">
        <Crumbs />
        <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-b border-line-2 pb-8">
          <div>
            <Bone className="h-3 w-24" />
            <Bone className="mt-5 h-[44px] w-[min(380px,80vw)] sm:h-[60px]" />
            <Bone className="mt-4 h-3 w-52" />
          </div>
          <div className="flex gap-3">
            <Bone className="h-11 w-36" />
            <Bone className="h-11 w-24" />
          </div>
        </div>
        <section className="mt-10 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Bone className="h-2.5 w-32" />
            <dl className="mt-4 border-t-2 border-line-2">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="grid grid-cols-[12rem_1fr] gap-4 border-b border-line py-4">
                  <Bone className="h-2.5 w-24" />
                  <Bone className="h-4 w-[60%]" />
                </div>
              ))}
            </dl>
          </div>
          <aside className="lg:col-span-4 lg:col-start-9">
            <Bone className="h-2.5 w-36" />
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="mt-4 border-t border-line pt-4">
                <Bone className="h-5 w-[80%]" />
                <div className="mt-3">
                  <BoneLines n={2} size="h-3" />
                </div>
              </div>
            ))}
          </aside>
        </section>
      </Container>
    </SiteSkeletonFrame>
  );
}

/* ───────── genel sayfa (künye, kimdir, abonelik, giriş vb.) ───────── */

export function PageSkeleton() {
  return (
    <SiteSkeletonFrame>
      <Container className="pb-24 pt-10">
        <Crumbs />
        <PageHeader />
        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          <div className="max-w-[68ch] space-y-8 lg:col-span-8">
            <BoneLines n={5} size="h-4" gap="space-y-3.5" last="74%" />
            <BoneLines n={4} size="h-4" gap="space-y-3.5" last="52%" />
            <BoneLines n={5} size="h-4" gap="space-y-3.5" last="66%" />
          </div>
          <aside className="hidden space-y-4 lg:col-span-4 lg:block">
            <Bone className="aspect-[4/5] w-full" />
            <BoneLines n={3} size="h-3" />
          </aside>
        </div>
      </Container>
    </SiteSkeletonFrame>
  );
}
