// Beğeniler: hangi okur hangi yazıyı ne zaman beğendi. Yazıya / üyeye göre daraltma, sayfalama.
// Üye bilgisi gösterdiği için "Üyeleri görme" yetkisi gerekir.
import Link from "next/link";
import type { Metadata } from "next";
import { z } from "zod";
import { btn, fmtAdminDate, PageHead, PersonAvatar } from "@/components/admin/ui";
import { href } from "@/i18n/routes";
import { requireStaff } from "@/lib/admin/auth";
import { isoDaysAgo } from "@/lib/admin/insights";
import { typeRoute } from "@/lib/site";
import { serviceClient } from "@/lib/supabase/clients";
import type { PostType } from "@/lib/types";

export const metadata: Metadata = { title: "Beğeniler" };
export const dynamic = "force-dynamic";

const SIZE = 50;
const Q = z.object({
  yazi: z.string().trim().max(64).regex(/^[\w-]+$/).optional().catch(undefined),
  uye: z.string().uuid().optional().catch(undefined),
  s: z.coerce.number().int().min(1).max(5000).catch(1),
});
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

type Row = {
  post_id: string;
  user_id: string;
  created_at: string;
  post: { id: string; type: PostType; post_translations: { locale: string; slug: string; title: string }[] } | null;
};

export default async function Likes({ searchParams }: PageProps<"/yonetim/begeniler">) {
  await requireStaff("members.view", "/yonetim/begeniler");
  const sp = await searchParams;
  const q = Q.parse({ yazi: one(sp.yazi) || undefined, uye: one(sp.uye) || undefined, s: one(sp.s) ?? 1 });
  const db = serviceClient();

  let query = db
    .from("post_likes")
    .select("post_id,user_id,created_at,post:posts(id,type,post_translations(locale,slug,title))", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((q.s - 1) * SIZE, q.s * SIZE - 1);
  if (q.yazi) query = query.eq("post_id", q.yazi);
  if (q.uye) query = query.eq("user_id", q.uye);
  const [{ data, error, count }, { count: total }, { count: day }] = await Promise.all([
    query,
    db.from("post_likes").select("post_id", { count: "exact", head: true }),
    db.from("post_likes").select("post_id", { count: "exact", head: true }).gte("created_at", isoDaysAgo(1)),
  ]);

  if (error) {
    return (
      <>
        <PageHead title="Beğeniler" />
        <p className="rounded-lg border border-line bg-bg-2 px-5 py-6 text-[15px] text-fg-2">
          Beğeni tablosu veritabanında henüz yok. <code className="rounded bg-bg-3 px-1">supabase/schema.sql</code> dosyasını Supabase SQL Editor&apos;de yeniden çalıştırın.
        </p>
      </>
    );
  }

  const rows = (data ?? []) as unknown as Row[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / SIZE));
  const ids = [...new Set(rows.map((r) => r.user_id).concat(q.uye ? [q.uye] : []))];
  const { data: profs } = ids.length ? await db.from("profiles").select("id,display_name,email,role,avatar_url").in("id", ids) : { data: [] };
  const who = new Map((profs ?? []).map((p) => [p.id, p]));

  const link = (o: Partial<{ yazi: string; uye: string; s: number }>) => {
    const p = new URLSearchParams();
    const m = { yazi: q.yazi, uye: q.uye, s: undefined as number | undefined, ...o };
    for (const [k, v] of Object.entries(m)) if (v) p.set(k, String(v));
    const s = p.toString();
    return `/yonetim/begeniler${s ? `?${s}` : ""}`;
  };
  const postInfo = (r: Row) => {
    const tx = r.post?.post_translations.find((t) => t.locale === "tr") ?? r.post?.post_translations[0];
    if (!r.post || !tx) return null;
    const lang = (["tr", "en", "ar"].includes(tx.locale) ? tx.locale : "tr") as "tr" | "en" | "ar";
    return { id: r.post.id, title: tx.title, url: href(lang, typeRoute[r.post.type], tx.slug) };
  };
  // Süzgeçteki yazının başlığı: sonuç boşsa da gösterilebilsin diye ayrıca okunur.
  let scopedTitle: string | null = q.yazi ? (rows.map(postInfo).find(Boolean)?.title ?? null) : null;
  if (q.yazi && !scopedTitle) {
    const { data: tx } = await db.from("post_translations").select("locale,title").eq("post_id", q.yazi);
    scopedTitle = (tx ?? []).find((t) => t.locale === "tr")?.title ?? tx?.[0]?.title ?? null;
  }
  const scopedUser = q.uye ? who.get(q.uye) : null;

  return (
    <>
      <PageHead title="Beğeniler" sub={`Toplam ${total ?? 0} beğeni · son 24 saat ${day ?? 0}. Okur adına tıklayınca üye ayrıntısı açılır.`} />
      {(q.yazi || q.uye) && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-[14px] text-fg-3">
          Süzgeç:
          {q.yazi && (
            <span className="rounded bg-bg-3 px-2 py-0.5">
              Yazı: {scopedTitle ?? q.yazi}{" "}
              <Link href={link({ yazi: "" })} className="ms-1 text-muted hover:text-fg" aria-label="Yazı süzgecini kaldır">×</Link>
            </span>
          )}
          {q.uye && (
            <span className="rounded bg-bg-3 px-2 py-0.5">
              Üye: {scopedUser?.display_name || scopedUser?.email || q.uye}{" "}
              <Link href={link({ uye: "" })} className="ms-1 text-muted hover:text-fg" aria-label="Üye süzgecini kaldır">×</Link>
            </span>
          )}
          <span className="text-muted">· {count ?? 0} beğeni</span>
          {q.yazi && (
            <Link href={`/yonetim/yorumlar?yazi=${q.yazi}`} className="ms-2 text-accent hover:underline">Bu yazının yorumları</Link>
          )}
        </p>
      )}
      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-line bg-bg-2">
          <table className="w-full min-w-[640px] text-[14.5px]">
            <thead>
              <tr className="border-b border-line text-start text-[13px] text-muted">
                <th className="px-4 py-2.5 text-start font-medium">Okur</th>
                <th className="px-4 py-2.5 text-start font-medium">Yazı</th>
                <th className="px-4 py-2.5 text-end font-medium">Tarih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const p = who.get(r.user_id);
                const name = p?.display_name || p?.email?.split("@")[0] || "Okur";
                const l = postInfo(r);
                return (
                  <tr key={`${r.post_id}:${r.user_id}`}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <PersonAvatar name={name} src={p?.avatar_url} size={28} />
                        <div className="min-w-0">
                          <Link href={`/yonetim/uyeler/${r.user_id}`} className="font-medium hover:text-accent">{name}</Link>
                          {p && p.role !== "subscriber" && <span className="ms-2 rounded bg-bg-3 px-1.5 py-0.5 text-[12.5px] text-fg-3">Ekip</span>}
                          {p?.email && <p className="truncate text-[13px] text-muted">{p.email}</p>}
                        </div>
                        {!q.uye && (
                          <Link href={link({ uye: r.user_id, s: undefined })} className="ms-auto shrink-0 text-[13px] text-muted hover:text-fg" title="Bu okurun tüm beğenileri">
                            tümü
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      {l ? (
                        <>
                          <Link href={link({ yazi: l.id, s: undefined })} className="text-fg-2 hover:text-accent">{l.title}</Link>{" "}
                          <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-fg" aria-label={`${l.title}: sitede aç`}>↗</a>
                        </>
                      ) : (
                        <span className="text-muted">{r.post_id}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-end text-[13.5px] text-muted tnum">{fmtAdminDate(r.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-lg border border-line bg-bg-2 py-12 text-center text-[15px] text-muted">Beğeni yok.</p>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-[15px]">
          {q.s > 1 ? <Link href={link({ s: q.s - 1 })} className={btn.secondary}>Önceki</Link> : <span />}
          <span className="text-muted tnum">{q.s} / {pages}</span>
          {q.s < pages ? <Link href={link({ s: q.s + 1 })} className={btn.secondary}>Sonraki</Link> : <span />}
        </div>
      )}
    </>
  );
}
