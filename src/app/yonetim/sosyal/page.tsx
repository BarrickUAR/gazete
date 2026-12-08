// Sosyal paylaşım günlüğü: yayınlanan her yazı X ve Instagram kuyruğuna girer. Editör+.
import Link from "next/link";
import type { Metadata } from "next";
import { updateSocialPost } from "@/app/actions/social";
import { btn, Card, EmptyRow, Flash, fmtAdminDate, input, PageHead, td, th } from "@/components/admin/ui";
import { requireStaff } from "@/lib/admin/auth";
import { serviceClient } from "@/lib/supabase/clients";
import { VForm } from "@/components/form-kit";

export const metadata: Metadata = { title: "Sosyal paylaşım" };
export const dynamic = "force-dynamic";

const STATUS = { queued: "Kuyrukta", sent: "Gönderildi", failed: "Başarısız", skipped: "Atlandı" } as const;
const TONE: Record<keyof typeof STATUS, string> = {
  queued: "bg-[#e6efff] text-[#1f4fa0]",
  sent: "bg-[#e3f5ea] text-[#17663a]",
  failed: "bg-[#fdf2f2] text-[#a42828]",
  skipped: "bg-bg-3 text-muted",
};
const NET = { x: "X", instagram: "Instagram" } as const;
const SIZE = 50;
const X_LIMIT = 500; // X ücretsiz katman: aylık yazma sınırı (bilgi amaçlı)

type Row = {
  id: number;
  network: keyof typeof NET;
  status: keyof typeof STATUS;
  message: string;
  error: string | null;
  attempts: number;
  external_id: string | null;
  created_at: string;
  sent_at: string | null;
  post: { id: string; type: string; post_translations: { locale: string; title: string }[] } | null;
};

export default async function Social({ searchParams }: PageProps<"/yonetim/sosyal">) {
  await requireStaff("social.manage", "/yonetim/sosyal");
  const sp = await searchParams;
  const st = typeof sp.durum === "string" && sp.durum in STATUS ? (sp.durum as keyof typeof STATUS) : null;
  const net = typeof sp.ag === "string" && sp.ag in NET ? (sp.ag as keyof typeof NET) : null;
  const page = Math.max(1, Number(sp.sayfa) || 1);
  const db = serviceClient();

  let q = db
    .from("social_posts")
    .select("id,network,status,message,error,attempts,external_id,created_at,sent_at,post:posts(id,type,post_translations(locale,title))", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * SIZE, page * SIZE - 1);
  if (st) q = q.eq("status", st);
  if (net) q = q.eq("network", net);

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const counts = async (s: keyof typeof STATUS) => (await db.from("social_posts").select("id", { count: "exact", head: true }).eq("status", s)).count ?? 0;
  const [{ data, count }, queued, failed, xMonth] = await Promise.all([
    q,
    counts("queued"),
    counts("failed"),
    db.from("social_posts").select("id", { count: "exact", head: true }).eq("network", "x").eq("status", "sent").gte("sent_at", monthStart.toISOString()),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / SIZE));
  const configured = { x: Boolean(process.env.X_ACCESS_TOKEN), instagram: Boolean(process.env.META_ACCESS_TOKEN) };
  const qs = (o: Record<string, string | number | null>) => {
    const u = new URLSearchParams();
    const merged = { durum: st, ag: net, sayfa: page, ...o };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "sayfa" && v === 1)) u.set(k, String(v));
    const s = u.toString();
    return `/yonetim/sosyal${s ? `?${s}` : ""}`;
  };
  const here = qs({});
  const title = (r: Row) => r.post?.post_translations.find((t) => t.locale === "tr")?.title ?? r.post?.post_translations[0]?.title ?? "(silinmiş yazı)";

  return (
    <>
      <PageHead title="Sosyal paylaşım" sub="Yayına giren her yazı X ve Instagram kuyruğuna eklenir. Başarısız olanları yeniden deneyebilir, metni düzenleyebilir ya da atlayabilirsiniz." />
      <Flash sp={sp} />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Kuyrukta", queued],
          ["Başarısız", failed],
          [`X bu ay (sınır ~${X_LIMIT})`, xMonth.count ?? 0],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-lg border border-line bg-bg-2 px-4 py-3">
            <p className="text-[13.5px] text-muted">{k}</p>
            <p className="mt-1 text-[22px] font-semibold tnum">{v}</p>
          </div>
        ))}
        <div className="rounded-lg border border-line bg-bg-2 px-4 py-3 text-[14px]">
          <p className="text-[13.5px] text-muted">Bağlantılar</p>
          <p className="mt-1">X: {configured.x ? "bağlı" : <span className="text-[#a42828]">anahtar yok</span>}</p>
          <p>Instagram: {configured.instagram ? "bağlı" : <span className="text-[#a42828]">anahtar yok</span>}</p>
        </div>
      </div>
      {(!configured.x || !configured.instagram) && (
        <p className="mb-6 rounded-md border border-[#f0d9a0] bg-[#fffaeb] px-4 py-3 text-[14.5px] text-[#7a5200]">
          Paylaşım işçisi için X geliştirici uygulaması ve Meta (Instagram Business) anahtarları henüz tanımlı değil. Anahtarlar eklenene kadar paylaşımlar kuyrukta bekler; hiçbir şey kaybolmaz.
        </p>
      )}

      <nav className="mb-3 flex flex-wrap items-center gap-1 text-[14.5px]" aria-label="Süzgeç">
        <Link href={qs({ durum: null, sayfa: 1 })} className={`rounded px-3 py-1.5 ${!st ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}>
          Tümü
        </Link>
        {(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((k) => (
          <Link key={k} href={qs({ durum: k, sayfa: 1 })} className={`rounded px-3 py-1.5 ${st === k ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}>
            {STATUS[k]}
          </Link>
        ))}
        <span className="mx-2 h-4 w-px bg-line-2" />
        {(Object.keys(NET) as (keyof typeof NET)[]).map((k) => (
          <Link key={k} href={qs({ ag: net === k ? null : k, sayfa: 1 })} className={`rounded px-3 py-1.5 ${net === k ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}>
            {NET[k]}
          </Link>
        ))}
      </nav>

      <Card>
        <div className="-m-4 overflow-x-auto">
          <table className="w-full text-[15px]">
            <thead className="border-b border-line">
              <tr>
                <th className={th}>Yazı</th>
                <th className={th}>Ağ</th>
                <th className={th}>Durum</th>
                <th className={th}>Zaman</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 && <EmptyRow cols={5}>Bu süzgeçte paylaşım yok.</EmptyRow>}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={`${td} max-w-[28rem]`}>
                    {r.post ? (
                      <Link href={`/yonetim/yazilar/${r.post.id}`} className="font-medium hover:text-accent">
                        {title(r)}
                      </Link>
                    ) : (
                      <span className="text-muted">{title(r)}</span>
                    )}
                    {r.message && <p className="mt-1 line-clamp-2 text-[14px] text-fg-3">“{r.message}”</p>}
                    {r.error && <p className="mt-1 text-[13.5px] text-[#a42828]">Hata: {r.error}</p>}
                  </td>
                  <td className={td}>{NET[r.network]}</td>
                  <td className={td}>
                    <span className={`inline-block rounded px-1.5 py-0.5 text-[13px] font-medium ${TONE[r.status]}`}>{STATUS[r.status]}</span>
                    {r.attempts > 0 && <p className="mt-1 text-[13px] text-muted tnum">{r.attempts} deneme</p>}
                  </td>
                  <td className={`${td} whitespace-nowrap text-[14px] text-fg-3 tnum`}>
                    {fmtAdminDate(r.sent_at ?? r.created_at)}
                  </td>
                  <td className={`${td} w-[1%]`}>
                    {r.status !== "sent" && (
                      <details className="relative">
                        <summary className={`${btn.secondary} cursor-pointer list-none py-1.5`}>İşlem</summary>
                        <div className="absolute end-0 z-10 mt-2 w-[min(420px,88vw)] space-y-3 rounded-lg border border-line bg-bg-2 p-4 shadow-sm">
                          <VForm action={updateSocialPost} className="space-y-2">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="intent" value="message" />
                            <input type="hidden" name="back" value={here} />
                            <label className="block">
                              <span className="mb-1 block text-[13.5px] font-medium text-fg-3">Paylaşım metni (boşsa başlık + bağlantı)</span>
                              <textarea name="message" defaultValue={r.message} rows={4} maxLength={r.network === "x" ? 280 : 2000} className={input} />
                            </label>
                            <button className={btn.secondary}>Metni kaydet</button>
                          </VForm>
                          <div className="flex gap-2 border-t border-line pt-3">
                            {(r.status === "failed" || r.status === "skipped") && (
                              <VForm action={updateSocialPost} summary={false}>
                                <input type="hidden" name="id" value={r.id} />
                                <input type="hidden" name="intent" value="retry" />
                                <input type="hidden" name="back" value={here} />
                                <button className={btn.primary}>Yeniden dene</button>
                              </VForm>
                            )}
                            {r.status !== "skipped" && (
                              <VForm action={updateSocialPost} summary={false}>
                                <input type="hidden" name="id" value={r.id} />
                                <input type="hidden" name="intent" value="skip" />
                                <input type="hidden" name="back" value={here} />
                                <button className={btn.secondary}>Paylaşma</button>
                              </VForm>
                            )}
                          </div>
                        </div>
                      </details>
                    )}
                    {r.status === "sent" && r.external_id && <span className="font-mono text-[13px] text-muted">{r.external_id}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-[14.5px]" aria-label="Sayfalar">
          <span className="text-muted tnum">
            {total} kayıt · sayfa {page}/{pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={qs({ sayfa: page - 1 })} className={btn.secondary}>
                Önceki
              </Link>
            )}
            {page < pages && (
              <Link href={qs({ sayfa: page + 1 })} className={btn.secondary}>
                Sonraki
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
