// Yorum moderasyonu: durum süzgeci, metinde arama, yazıya / üyeye göre daraltma, sayfalama. Gizle / yayına al / sil.
import Link from "next/link";
import type { Metadata } from "next";
import { z } from "zod";
import { moderateComment } from "@/app/actions/admin";
import { btn, Flash, fmtAdminDate, input, PageHead, PersonAvatar } from "@/components/admin/ui";
import { SubmitButton, VForm } from "@/components/form-kit";
import { href } from "@/i18n/routes";
import { requireStaff } from "@/lib/admin/auth";
import { isoDaysAgo } from "@/lib/admin/insights";
import { typeRoute } from "@/lib/site";
import { serviceClient } from "@/lib/supabase/clients";
import type { PostType } from "@/lib/types";

export const metadata: Metadata = { title: "Yorumlar" };
export const dynamic = "force-dynamic";

const SIZE = 40;
const FILTERS = { all: "Tümü", visible: "Yayında", hidden: "Gizlenen" } as const;
type Filter = keyof typeof FILTERS;
const Q = z.object({
  durum: z.enum(["all", "visible", "hidden"]).catch("all"),
  q: z.string().trim().max(100).catch(""),
  yazi: z.string().trim().max(64).regex(/^[\w-]+$/).optional().catch(undefined),
  uye: z.string().uuid().optional().catch(undefined),
  s: z.coerce.number().int().min(1).max(5000).catch(1),
});
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

type Row = {
  id: number;
  parent_id: number | null;
  user_id: string;
  body: string;
  status: "visible" | "hidden";
  created_at: string;
  post: { id: string; type: PostType; post_translations: { locale: string; slug: string; title: string }[] } | null;
};

export default async function Comments({ searchParams }: PageProps<"/yonetim/yorumlar">) {
  await requireStaff("comments.moderate", "/yonetim/yorumlar");
  const sp = await searchParams;
  const q = Q.parse({ durum: one(sp.durum) ?? "all", q: one(sp.q) ?? "", yazi: one(sp.yazi) || undefined, uye: one(sp.uye) || undefined, s: one(sp.s) ?? 1 });
  const f: Filter = q.durum;
  const db = serviceClient();

  let query = db
    .from("comments")
    .select("id,parent_id,user_id,body,status,created_at,post:posts(id,type,post_translations(locale,slug,title))", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((q.s - 1) * SIZE, q.s * SIZE - 1);
  if (f !== "all") query = query.eq("status", f);
  if (q.yazi) query = query.eq("post_id", q.yazi);
  if (q.uye) query = query.eq("user_id", q.uye);
  if (q.q) {
    const term = q.q.replace(/[%_\\]/g, (c) => `\\${c}`);
    query = query.ilike("body", `%${term}%`);
  }
  const [{ data, error, count }, { count: total }, { count: hidden }, { count: day }] = await Promise.all([
    query,
    db.from("comments").select("id", { count: "exact", head: true }),
    db.from("comments").select("id", { count: "exact", head: true }).eq("status", "hidden"),
    db.from("comments").select("id", { count: "exact", head: true }).gte("created_at", isoDaysAgo(1)),
  ]);

  if (error) {
    return (
      <>
        <PageHead title="Yorumlar" />
        <p className="rounded-lg border border-line bg-bg-2 px-5 py-6 text-[15px] text-fg-2">
          Yorum tabloları veritabanında henüz yok. <code className="rounded bg-bg-3 px-1">supabase/schema.sql</code> dosyasını Supabase SQL Editor&apos;de yeniden çalıştırın.
        </p>
      </>
    );
  }

  const rows = (data ?? []) as unknown as Row[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / SIZE));
  const ids = [...new Set(rows.map((r) => r.user_id).concat(q.uye ? [q.uye] : []))];
  const { data: profs } = ids.length ? await db.from("profiles").select("id,display_name,email,role,avatar_url").in("id", ids) : { data: [] };
  const who = new Map((profs ?? []).map((p) => [p.id, p]));

  const link = (o: Partial<{ durum: string; q: string; yazi: string; uye: string; s: number }>) => {
    const p = new URLSearchParams();
    const m = { durum: f === "all" ? undefined : f, q: q.q, yazi: q.yazi, uye: q.uye, s: undefined as number | undefined, ...o };
    for (const [k, v] of Object.entries(m)) if (v && v !== "all") p.set(k, String(v));
    const s = p.toString();
    return `/yonetim/yorumlar${s ? `?${s}` : ""}`;
  };
  const self = link({ s: q.s > 1 ? q.s : undefined });

  const postInfo = (r: Row) => {
    const tx = r.post?.post_translations.find((t) => t.locale === "tr") ?? r.post?.post_translations[0];
    if (!r.post || !tx) return null;
    const lang = (["tr", "en", "ar"].includes(tx.locale) ? tx.locale : "tr") as "tr" | "en" | "ar";
    return { id: r.post.id, title: tx.title, url: `${href(lang, typeRoute[r.post.type], tx.slug)}#yorumlar` };
  };
  const scopedPost = q.yazi ? rows.map(postInfo).find(Boolean) : null;
  const scopedUser = q.uye ? who.get(q.uye) : null;

  return (
    <>
      <PageHead title="Yorumlar" sub={`Toplam ${total ?? 0} · son 24 saat ${day ?? 0} · gizlenen ${hidden ?? 0}. Gizlenen yorum sitede görünmez; silinen yorum yanıtlarıyla birlikte kalıcı olarak gider.`} />
      <Flash sp={sp} />
      <nav className="mb-3 flex flex-wrap gap-1 text-[14.5px]" aria-label="Durum filtresi">
        {(Object.keys(FILTERS) as Filter[]).map((k) => (
          <Link key={k} href={link({ durum: k, s: undefined })} className={`rounded px-3 py-1.5 ${f === k ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}>
            {FILTERS[k]}
          </Link>
        ))}
      </nav>
      <form className="mb-3 flex flex-wrap gap-2" role="search" action="/yonetim/yorumlar">
        {f !== "all" && <input type="hidden" name="durum" value={f} />}
        {q.yazi && <input type="hidden" name="yazi" value={q.yazi} />}
        {q.uye && <input type="hidden" name="uye" value={q.uye} />}
        <label className="sr-only" htmlFor="cq">Yorum metninde ara</label>
        <input id="cq" name="q" type="search" maxLength={100} defaultValue={q.q} placeholder="Yorum metninde ara…" className={`${input} max-w-sm`} />
        <button className={btn.secondary}>Ara</button>
      </form>
      {(q.yazi || q.uye || q.q) && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-[14px] text-fg-3">
          Süzgeç:
          {q.yazi && (
            <span className="rounded bg-bg-3 px-2 py-0.5">
              Yazı: {scopedPost?.title ?? q.yazi}{" "}
              <Link href={link({ yazi: "" })} className="ms-1 text-muted hover:text-fg" aria-label="Yazı süzgecini kaldır">×</Link>
            </span>
          )}
          {q.uye && (
            <span className="rounded bg-bg-3 px-2 py-0.5">
              Üye: {scopedUser?.display_name || scopedUser?.email || q.uye}{" "}
              <Link href={link({ uye: "" })} className="ms-1 text-muted hover:text-fg" aria-label="Üye süzgecini kaldır">×</Link>
            </span>
          )}
          {q.q && (
            <span className="rounded bg-bg-3 px-2 py-0.5">
              “{q.q}” <Link href={link({ q: "" })} className="ms-1 text-muted hover:text-fg" aria-label="Aramayı kaldır">×</Link>
            </span>
          )}
          <span className="text-muted">· {count ?? 0} sonuç</span>
        </p>
      )}
      <ul className="space-y-3">
        {rows.map((r) => {
          const p = who.get(r.user_id);
          const name = p?.display_name || p?.email?.split("@")[0] || "Okur";
          const l = postInfo(r);
          return (
            <li key={r.id} className={`rounded-lg border border-line bg-bg-2 p-4 ${r.status === "hidden" ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <PersonAvatar name={name} src={p?.avatar_url} size={34} />
                  <div className="min-w-0">
                    <p className="font-medium">
                      <Link href={`/yonetim/uyeler/${r.user_id}`} className="hover:text-accent">{name}</Link>
                      {p && p.role !== "subscriber" && <span className="ms-2 rounded bg-bg-3 px-1.5 py-0.5 text-[13px] font-normal text-fg-3">Ekip</span>}
                      {r.parent_id && <span className="ms-2 rounded bg-bg-3 px-1.5 py-0.5 text-[13px] font-normal text-fg-3">Yanıt</span>}
                      {r.status === "hidden" && <span className="ms-2 rounded border border-[#e7b4b4] px-1.5 py-0.5 text-[13px] font-normal text-[#a42828]">Gizli</span>}
                    </p>
                    <p className="text-[14px] text-muted">
                      <span className="tnum">{fmtAdminDate(r.created_at)}</span>
                      {l && (
                        <>
                          {" · "}
                          <Link href={link({ yazi: l.id, s: undefined })} className="text-fg-2 hover:text-accent">{l.title}</Link>{" "}
                          <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-fg" aria-label={`${l.title}: sitede aç`}>↗</a>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <VForm action={moderateComment} summary={false}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="op" value={r.status === "hidden" ? "show" : "hide"} />
                    <input type="hidden" name="back" value={self} />
                    <SubmitButton className={`${btn.secondary} py-1.5`} pendingText="…">{r.status === "hidden" ? "Yayına al" : "Gizle"}</SubmitButton>
                  </VForm>
                  <VForm action={moderateComment} summary={false} confirm="Yorum (ve varsa yanıtları) kalıcı olarak silinsin mi?">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="op" value="delete" />
                    <input type="hidden" name="back" value={self} />
                    <SubmitButton className={`${btn.danger} py-1.5`} pendingText="…">Sil</SubmitButton>
                  </VForm>
                </div>
              </div>
              <p dir="auto" className="mt-3 whitespace-pre-wrap break-words text-[15.5px] leading-[1.6] text-fg-2">{r.body}</p>
            </li>
          );
        })}
      </ul>
      {rows.length === 0 && <p className="rounded-lg border border-line bg-bg-2 py-12 text-center text-[15px] text-muted">Yorum yok.</p>}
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
