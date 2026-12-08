import Link from "next/link";
import type { Metadata } from "next";
import { DailyBars, Delta, Kpi, Split } from "@/components/admin/charts";
import { btn, Card, EmptyRow, fmtAdminDate, PageHead, StatusBadge, TYPE_LABEL, Flash } from "@/components/admin/ui";
import { href } from "@/i18n/routes";
import { ACTION } from "@/lib/admin/audit-labels";
import { requireStaff } from "@/lib/admin/auth";
import { adminPosts, statusCounts, trTitle, type AdminPostRow } from "@/lib/admin/data";
import { daily, recentAudit, recentComments, siteKpis, topPosts, type TopPost } from "@/lib/admin/insights";
import { typeRoute } from "@/lib/site";
import { serviceClient } from "@/lib/supabase/clients";

export const metadata: Metadata = { title: "Pano" };
export const dynamic = "force-dynamic";

function Table({ rows, when }: { rows: AdminPostRow[]; when: (r: AdminPostRow) => string | null }) {
  return (
    <table className="w-full text-[15px]">
      <tbody>
        {rows.length === 0 && <EmptyRow cols={3}>Kayıt yok.</EmptyRow>}
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-line last:border-0">
            <td className="py-2.5 pe-3">
              <Link href={`/yonetim/yazilar/${r.id}`} className="font-medium hover:text-accent">{trTitle(r)}</Link>
              <span className="ms-2 text-[13px] text-muted">{TYPE_LABEL[r.type]}</span>
              {r.review_note && r.status === "draft" && <p className="mt-0.5 text-[13.5px] text-[#a42828]">Not: {r.review_note}</p>}
            </td>
            <td className="w-32 py-2.5 pe-3">
              <StatusBadge status={r.status} />
            </td>
            <td className="w-40 py-2.5 text-end text-[13.5px] text-muted tnum">{fmtAdminDate(when(r))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TopList({ rows, metric }: { rows: TopPost[]; metric: "likes" | "comments" }) {
  if (!rows.length) return <p className="py-6 text-center text-[15px] text-muted">Henüz {metric === "likes" ? "beğeni" : "yorum"} yok.</p>;
  const max = Math.max(...rows.map((r) => r[metric]));
  return (
    <ol className="space-y-2.5 text-[15px]">
      {rows.map((r, i) => (
        <li key={r.id} className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-x-3">
          <span className="text-[13px] text-muted tnum">{i + 1}</span>
          <span className="min-w-0">
            <Link href={`/yonetim/yazilar/${r.id}`} className="block truncate font-medium hover:text-accent">{r.title}</Link>
            <span className="mt-1 block h-1 rounded-full bg-line">
              <span className="block h-1 rounded-full bg-accent/70" style={{ width: `${(r[metric] / max) * 100}%` }} />
            </span>
          </span>
          <span className="text-end text-[13.5px] text-fg-3 tnum">
            {r[metric]} {metric === "likes" ? "beğeni" : "yorum"}
            <a href={href(r.locale, typeRoute[r.type], r.slug)} target="_blank" rel="noopener noreferrer" className="ms-2 text-muted hover:text-fg" aria-label={`${r.title}: sitede aç`}>
              ↗
            </a>
          </span>
        </li>
      ))}
    </ol>
  );
}

export default async function Dashboard({ searchParams }: PageProps<"/yonetim">) {
  const sp = await searchParams;
  const { user, perms } = await requireStaff("author");
  const editor = perms.includes("posts.publish");
  const writer = perms.includes("posts.write");
  const mayPulse = perms.includes("members.view") || perms.includes("subscribers.view");
  const maySocial = perms.includes("social.manage");
  const mayAudit = perms.includes("audit.view");
  const [counts, review, scheduled, mine, recent, social] = await Promise.all([
    statusCounts(),
    editor ? adminPosts({ status: "review", size: 10, count: false }) : Promise.resolve({ rows: [], total: 0 }),
    adminPosts({ status: "scheduled", size: 10, count: false, order: "publish_at" }),
    editor ? Promise.resolve({ rows: [], total: 0 }) : adminPosts({ createdBy: user.id, size: 10, count: false }),
    adminPosts({ status: "published", size: 6, count: false, order: "published_at" }),
    maySocial
      ? serviceClient().from("social_posts").select("id,post_id,network,error,attempts,created_at").eq("status", "failed").order("created_at", { ascending: false }).limit(5).then((r) => r.data ?? [])
      : Promise.resolve([]),
  ]);
  const myDrafts = mine.rows.filter((r) => r.status === "draft" || r.status === "review");

  // Site nabzı yalnız okur verisini görme yetkisi olanlara.
  const pulse = mayPulse
    ? await Promise.all([siteKpis(), daily("profiles"), daily("comments"), daily("post_likes"), daily("posts"), topPosts("likes"), topPosts("comments"), recentComments(6), recentAudit(8)])
    : null;

  const tiles: [string, number, string][] = [
    ["Taslak", counts.draft, "/yonetim/yazilar?durum=draft"],
    ["Onay bekliyor", counts.review, "/yonetim/yazilar?durum=review"],
    ["Zamanlandı", counts.scheduled, "/yonetim/yazilar?durum=scheduled"],
    ["Yayında", counts.published, "/yonetim/yazilar?durum=published"],
  ];

  return (
    <>
      <PageHead title="Pano" sub={editor ? "Yayın akışı, okur etkileşimi ve abonelikler tek bakışta." : writer ? "Taslaklarınız ve onay durumları." : "Okur etkileşimi ve yorumlar tek bakışta."} actions={writer ? <Link href="/yonetim/yazilar/yeni" className={btn.primary}>Yeni yazı</Link> : undefined} />
      <Flash sp={sp} />

      {pulse && (
        <>
          <h2 className="mb-3 text-[14px] font-semibold uppercase tracking-[0.08em] text-muted">Site nabzı</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
            <Kpi label="Üyeler" value={pulse[0].members} href="/yonetim/uyeler" sub={<>son 7 gün +{pulse[0].members7} · 30 gün <Delta now={pulse[0].members30} before={pulse[0].prev30} label="önceki 30 güne göre" /></>} />
            <Kpi label="Aktif abone" value={pulse[0].active} href={perms.includes("subscribers.view") ? "/yonetim/aboneler?durum=active" : undefined} sub={`${pulse[0].trialing} okur denemede`} />
            <Kpi label="Yorumlar" value={pulse[0].comments} href="/yonetim/yorumlar" sub={`son 24 saat ${pulse[0].comments24} · gizli ${pulse[0].hidden}`} />
            <Kpi label="Beğeniler" value={pulse[0].likes} sub={`son 7 gün +${pulse[0].likes7}`} />
            <Kpi label="Bülten" value={pulse[0].newsletter} href="/yonetim/mesajlar" sub="Pazartesi Notları abonesi" />
            <Kpi label="Mesaj / ihbar" value={pulse[0].messages7} href="/yonetim/mesajlar" sub="son 7 gün" />
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
            <DailyBars title="Yeni üyeler" unit="üye" data={pulse[1]} href="/yonetim/uyeler" />
            <DailyBars title="Yorumlar" unit="yorum" data={pulse[2]} href="/yonetim/yorumlar" />
            <DailyBars title="Beğeniler" unit="beğeni" data={pulse[3]} />
            <DailyBars title="Yayınlar" unit="yazı" data={pulse[4]} href="/yonetim/yazilar?durum=published" />
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            <Card title="Abonelik dağılımı" aside={<Link href="/yonetim/aboneler" className="text-[14px] text-accent">Aboneler</Link>}>
              <Split
                parts={[
                  { label: "Aktif", n: pulse[0].active, color: "#2f8a52" },
                  { label: "Denemede", n: pulse[0].trialing, color: "#3a6fc4" },
                  { label: "Abone olmayan üye", n: Math.max(0, pulse[0].members - pulse[0].active - pulse[0].trialing), color: "var(--line-2)" },
                ]}
              />
            </Card>
            <Card title="En çok beğenilenler">
              <TopList rows={pulse[5]} metric="likes" />
            </Card>
            <Card title="En çok yorumlananlar">
              <TopList rows={pulse[6]} metric="comments" />
            </Card>
          </div>
          {writer && <h2 className="mb-3 mt-8 text-[14px] font-semibold uppercase tracking-[0.08em] text-muted">Yayın akışı</h2>}
        </>
      )}

      {writer && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([l, n, h]) => (
          <Kpi key={l} label={l} value={n} href={h} />
        ))}
      </div>}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {editor && (
          <Card title="Onay bekleyenler" aside={<Link href="/yonetim/yazilar?durum=review" className="text-[14px] text-accent">Tümü</Link>}>
            <Table rows={review.rows} when={(r) => r.updated_at} />
          </Card>
        )}
        {writer && (
          <Card title="Zamanlanmış yayınlar">
            <Table rows={scheduled.rows} when={(r) => r.publish_at} />
          </Card>
        )}
        {!editor && writer && (
          <Card title="Taslaklarım">
            <Table rows={myDrafts} when={(r) => r.updated_at} />
          </Card>
        )}
        {writer && (
          <Card title="Son yayınlar">
            <Table rows={recent.rows} when={(r) => r.published_at} />
          </Card>
        )}
        {pulse && (
          <Card title="Son yorumlar" aside={<Link href="/yonetim/yorumlar" className="text-[14px] text-accent">Moderasyon</Link>}>
            {pulse[7].length === 0 ? (
              <p className="py-6 text-center text-[15px] text-muted">Henüz yorum yok.</p>
            ) : (
              <ul className="divide-y divide-line text-[15px]">
                {pulse[7].map((c) => (
                  <li key={c.id} className="py-2.5">
                    <p className="text-[13.5px] text-muted">
                      <Link href={`/yonetim/uyeler/${c.user_id}`} className="font-medium text-fg hover:text-accent">{c.name}</Link>
                      {" · "}
                      <Link href={`/yonetim/yorumlar?yazi=${c.post_id}`} className="hover:text-fg">{c.post_title}</Link>
                      {" · "}
                      <span className="tnum">{fmtAdminDate(c.created_at)}</span>
                      {c.status === "hidden" && <span className="ms-2 rounded border border-[#e7b4b4] px-1 text-[12.5px] text-[#a42828]">Gizli</span>}
                    </p>
                    <p dir="auto" className="mt-0.5 line-clamp-2 text-fg-2">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {maySocial && (
          <Card title="Sosyal paylaşım hataları" aside={<Link href="/yonetim/sosyal?durum=failed" className="text-[14px] text-accent">Tümü</Link>}>
            {social.length === 0 ? (
              <p className="py-6 text-center text-[15px] text-muted">Hata yok.</p>
            ) : (
              <ul className="divide-y divide-line text-[15px]">
                {social.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <Link href={`/yonetim/yazilar/${s.post_id}`} className="font-medium hover:text-accent">{s.network === "x" ? "X" : "Instagram"}</Link>
                    <span className="ms-2 text-[13.5px] text-muted">{s.attempts} deneme · {fmtAdminDate(s.created_at)}</span>
                    <p className="mt-0.5 truncate text-[13.5px] text-[#a42828]">{s.error}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {pulse && mayAudit && (
          <Card title="Son işlemler" aside={<Link href="/yonetim/kayitlar" className="text-[14px] text-accent">Tüm kayıtlar</Link>}>
            {pulse[8].length === 0 ? (
              <p className="py-6 text-center text-[15px] text-muted">Kayıt yok.</p>
            ) : (
              <ul className="divide-y divide-line text-[14.5px]">
                {pulse[8].map((a) => (
                  <li key={a.id} className="flex items-baseline justify-between gap-3 py-2">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{a.actorName}</span> <span className="text-fg-3">{ACTION[a.action] ?? a.action}</span>
                    </span>
                    <span className="shrink-0 text-[13px] text-muted tnum">{fmtAdminDate(a.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
