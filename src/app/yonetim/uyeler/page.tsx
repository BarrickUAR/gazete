// Üyeler: sitede hesap açan herkes (okur + ekip). Arama, rol/abonelik süzgeci, sayfalama; satırdan üye detayına geçilir.
import Link from "next/link";
import type { Metadata } from "next";
import { z } from "zod";
import { btn, EmptyRow, Flash, fmtAdminDate, input, PageHead, PersonAvatar, SubBadge, td, th } from "@/components/admin/ui";
import { requireStaff, ROLE_LABEL } from "@/lib/admin/auth";
import { serviceClient } from "@/lib/supabase/clients";
import type { Role } from "@/lib/types";

export const metadata: Metadata = { title: "Üyeler" };
export const dynamic = "force-dynamic";

const SIZE = 50;
const Q = z.object({
  q: z.string().trim().max(100).catch(""),
  tur: z.enum(["okur", "ekip", "abone", "abone-degil"]).optional().catch(undefined),
  s: z.coerce.number().int().min(1).max(10_000).catch(1),
});
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const FILTERS = { "": "Tümü", okur: "Okurlar", ekip: "Ekip", abone: "Abone / denemede", "abone-degil": "Abone olmayan" } as const;

export default async function Members({ searchParams }: PageProps<"/yonetim/uyeler">) {
  await requireStaff("members.view", "/yonetim/uyeler");
  const sp = await searchParams;
  const q = Q.parse({ q: one(sp.q) ?? "", tur: one(sp.tur) || undefined, s: one(sp.s) ?? 1 });
  const db = serviceClient();

  // Abone süzgeci: aktif/deneme aboneliği olan kullanıcı kimlikleri.
  let subIds: string[] | null = null;
  if (q.tur === "abone" || q.tur === "abone-degil") {
    const { data } = await db.from("subscriptions").select("user_id").in("status", ["active", "trialing", "past_due"]).limit(10000);
    subIds = [...new Set((data ?? []).map((r) => r.user_id))];
  }

  let query = db.from("profiles").select("id,email,display_name,role,avatar_url,created_at", { count: "exact" });
  if (q.q) {
    // PostgREST "or" sözdizimini bozabilecek karakterler aramadan çıkarılır.
    const term = q.q.replace(/[,()*%\\]/g, " ").trim();
    if (term) query = query.or(`email.ilike.%${term}%,display_name.ilike.%${term}%`);
  }
  if (q.tur === "okur") query = query.eq("role", "subscriber");
  if (q.tur === "ekip") query = query.neq("role", "subscriber");
  if (q.tur === "abone") query = query.in("id", subIds!.length ? subIds! : ["00000000-0000-0000-0000-000000000000"]);
  if (q.tur === "abone-degil" && subIds!.length) query = query.not("id", "in", `(${subIds!.join(",")})`);
  const { data, count } = await query.order("created_at", { ascending: false }).range((q.s - 1) * SIZE, q.s * SIZE - 1);
  const rows = data ?? [];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / SIZE));

  const ids = rows.map((r) => r.id);
  const [{ data: subs }, comments] = await Promise.all([
    ids.length ? db.from("subscriptions").select("user_id,status,created_at").in("user_id", ids).neq("status", "pending").order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    ids.length ? db.from("comments").select("user_id").in("user_id", ids).limit(20000) : Promise.resolve({ data: [], error: null }),
  ]);
  const subOf = new Map<string, string>();
  for (const s of subs ?? []) if (!subOf.has(s.user_id)) subOf.set(s.user_id, s.status);
  const cCount = new Map<string, number>();
  for (const c of (comments.data ?? []) as { user_id: string }[]) cCount.set(c.user_id, (cCount.get(c.user_id) ?? 0) + 1);

  const link = (o: Partial<{ q: string; tur: string; s: number }>) => {
    const p = new URLSearchParams();
    const m = { q: q.q, tur: q.tur, s: undefined as number | undefined, ...o };
    for (const [k, v] of Object.entries(m)) if (v) p.set(k, String(v));
    const s = p.toString();
    return `/yonetim/uyeler${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHead title="Üyeler" sub={`${total} kişi. Okurların hesabı, aboneliği, yorumları ve işlem geçmişi.`} />
      <Flash sp={sp} />
      <nav className="mb-3 flex flex-wrap gap-1 text-[14.5px]" aria-label="Üye süzgeci">
        {Object.entries(FILTERS).map(([k, v]) => (
          <Link key={k} href={link({ tur: k, s: undefined })} className={`rounded px-3 py-1.5 ${(q.tur ?? "") === k ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}>
            {v}
          </Link>
        ))}
      </nav>
      <form className="mb-4 flex flex-wrap gap-2" role="search" action="/yonetim/uyeler">
        {q.tur && <input type="hidden" name="tur" value={q.tur} />}
        <label className="sr-only" htmlFor="uq">Ad ya da e-posta</label>
        <input id="uq" name="q" type="search" defaultValue={q.q} maxLength={100} placeholder="Ad ya da e-postada ara…" className={`${input} max-w-sm`} />
        <button className={btn.secondary}>Ara</button>
        {q.q && <Link href={link({ q: "" })} className="self-center text-[14px] text-muted hover:text-fg">Temizle</Link>}
      </form>
      <div className="overflow-x-auto rounded-lg border border-line bg-bg-2">
        <table className="w-full min-w-[780px] text-[15px]">
          <thead className="border-b border-line">
            <tr>
              <th className={th}>Kişi</th>
              <th className={th}>Rol</th>
              <th className={th}>Abonelik</th>
              <th className={`${th} text-end`}>Yorum</th>
              <th className={`${th} text-end`}>Kayıt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => {
              const name = r.display_name || r.email.split("@")[0];
              return (
                <tr key={r.id} className="hover:bg-bg">
                  <td className={td}>
                    <Link href={`/yonetim/uyeler/${r.id}`} className="group flex items-center gap-3">
                      <PersonAvatar name={name} src={r.avatar_url} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium group-hover:text-accent">{name}</span>
                        <span className="block truncate text-[13.5px] text-muted">{r.email}</span>
                      </span>
                    </Link>
                  </td>
                  <td className={`${td} text-[14px]`}>{ROLE_LABEL[r.role as Role] ?? r.role}</td>
                  <td className={td}>
                    <SubBadge status={subOf.get(r.id)} />
                  </td>
                  <td className={`${td} text-end tnum`}>{cCount.get(r.id) ?? 0}</td>
                  <td className={`${td} text-end text-[14px] text-fg-3 tnum`}>{fmtAdminDate(r.created_at)}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <EmptyRow cols={5}>Eşleşen üye yok.</EmptyRow>}
          </tbody>
        </table>
      </div>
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
