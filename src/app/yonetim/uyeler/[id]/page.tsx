// Üye detayı: hesap bilgisi (giriş yöntemi, son giriş, doğrulama, askı), abonelik geçmişi, yorumları, beğeni sayısı,
// hakkındaki işlem kayıtları. Aksiyonlar: rol (yönetici), askıya alma (yönetici), ücretsiz erişim (yönetici),
// yorumları gizleme/silme (editör). Kart bilgisi hiçbir yerde gösterilmez (bizde tutulmaz).
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { grantAccess, hideUserComments, moderateComment, setUserBan, setUserRole } from "@/app/actions/admin";
import { Kpi } from "@/components/admin/charts";
import { btn, Card, EmptyRow, Flash, fmtAdminDate, input, label, PageHead, PersonAvatar, SUB_LABEL, SubBadge, td, th } from "@/components/admin/ui";
import { SubmitButton, VForm } from "@/components/form-kit";
import { ACTION } from "@/lib/admin/audit-labels";
import { can, requireStaff, ROLE_LABEL } from "@/lib/admin/auth";
import { daysSince, recentAudit, recentComments } from "@/lib/admin/insights";
import { serviceClient } from "@/lib/supabase/clients";
import type { Role } from "@/lib/types";

export const metadata: Metadata = { title: "Üye" };
export const dynamic = "force-dynamic";

const ROLES: Role[] = ["admin", "editor", "author", "subscriber"];
const PROV: Record<string, string> = { iyzico: "iyzico", paytr: "PayTR", manual: "Ücretsiz erişim" };
const METHOD: Record<string, string> = { email: "E-posta + şifre / bağlantı", google: "Google" };

function Fact({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9.5rem_1fr] gap-3 py-2 text-[13.5px]">
      <dt className="text-muted">{k}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function Member({ params, searchParams }: PageProps<"/yonetim/uyeler/[id]">) {
  const { id } = await params;
  const { user: me, role } = await requireStaff("editor", `/yonetim/uyeler/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sp = await searchParams;
  const db = serviceClient();
  const admin = can(role, "admin");
  const self = `/yonetim/uyeler/${id}`;

  const [{ data: prof }, { data: authData }] = await Promise.all([
    db.from("profiles").select("id,email,display_name,role,avatar_url,locale,created_at").eq("id", id).maybeSingle(),
    db.auth.admin.getUserById(id),
  ]);
  if (!prof) notFound();
  const au = authData?.user ?? null;
  const name = prof.display_name || prof.email.split("@")[0];
  const bannedUntil = (au as { banned_until?: string | null } | null)?.banned_until ?? null;
  const banned = !!bannedUntil && new Date(bannedUntil) > new Date();
  const providers = [...new Set((au?.identities ?? []).map((i) => i.provider))];

  const [{ data: subs }, comments, likes, commentTotal, hiddenTotal, about, by] = await Promise.all([
    db.from("subscriptions").select("id,provider,plan,status,trial_end,current_period_end,cancel_at_period_end,created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
    recentComments(30, { userId: id }),
    db.from("post_likes").select("post_id", { count: "exact", head: true }).eq("user_id", id).then((r) => (r.error ? 0 : (r.count ?? 0))),
    db.from("comments").select("id", { count: "exact", head: true }).eq("user_id", id).then((r) => (r.error ? 0 : (r.count ?? 0))),
    db.from("comments").select("id", { count: "exact", head: true }).eq("user_id", id).eq("status", "hidden").then((r) => (r.error ? 0 : (r.count ?? 0))),
    recentAudit(15, { entityId: id }),
    prof.role !== "subscriber" ? recentAudit(15, { actor: id }) : Promise.resolve([]),
  ]);
  const current = (subs ?? []).find((s) => s.status !== "pending");

  return (
    <>
      <p className="mb-3 text-[13px]">
        <Link href="/yonetim/uyeler" className="text-muted hover:text-fg">← Üyeler</Link>
      </p>
      <PageHead
        title={name}
        sub={`${prof.email} · ${ROLE_LABEL[prof.role as Role] ?? prof.role}${banned ? " · askıda" : ""}`}
        actions={<a href={`mailto:${prof.email}`} className={btn.secondary}>E-posta gönder</a>}
      />
      <Flash sp={sp} />
      {banned && (
        <p className="mb-5 rounded-md border border-[#e7b4b4] bg-[#fdf2f2] px-4 py-3 text-[14px] text-[#a42828]">
          Bu hesap askıda: kullanıcı giriş yapamıyor ve yorum yazamıyor.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Yorum" value={commentTotal} sub={hiddenTotal ? `${hiddenTotal} gizli` : "hepsi görünür"} />
            <Kpi label="Beğeni" value={likes} sub="beğendiği yazı" />
            <Kpi label="Abonelik" value={current ? (SUB_LABEL[current.status] ?? current.status) : "Yok"} sub={current ? (current.plan === "yearly" ? "Yıllık plan" : "Aylık plan") : "hiç abone olmadı"} />
            <Kpi label="Üyelik" value={daysSince(prof.created_at)} sub="gündür üye" />
          </div>

          <Card title="Hesap">
            <dl className="divide-y divide-line px-4 py-1">
              <Fact k="Ad">{prof.display_name || <span className="text-muted">—</span>}</Fact>
              <Fact k="E-posta">
                {prof.email}{" "}
                {au?.email_confirmed_at ? <span className="ms-1 rounded bg-[#e3f5ea] px-1.5 py-0.5 text-[11.5px] text-[#17663a]">doğrulandı</span> : <span className="ms-1 rounded bg-[#fff4d6] px-1.5 py-0.5 text-[11.5px] text-[#7a5200]">doğrulanmadı</span>}
              </Fact>
              <Fact k="Giriş yöntemi">{providers.length ? providers.map((p) => METHOD[p] ?? p).join(", ") : "—"}</Fact>
              <Fact k="Kayıt">{fmtAdminDate(prof.created_at)}</Fact>
              <Fact k="Son giriş">{fmtAdminDate(au?.last_sign_in_at)}</Fact>
              <Fact k="Site dili">{prof.locale?.toUpperCase()}</Fact>
              <Fact k="Kullanıcı kimliği">
                <code className="text-[12px] text-fg-3">{prof.id}</code>
              </Fact>
            </dl>
          </Card>

          <Card title="Abonelik geçmişi">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-[13.5px]">
                <thead className="border-b border-line">
                  <tr>
                    <th className={th}>Durum</th>
                    <th className={th}>Plan</th>
                    <th className={th}>Deneme bitişi</th>
                    <th className={th}>Dönem sonu</th>
                    <th className={th}>Başlangıç</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(subs ?? []).map((s) => (
                    <tr key={s.id}>
                      <td className={td}>
                        <SubBadge status={s.status} />
                        {s.cancel_at_period_end && s.status !== "canceled" && s.provider !== "manual" && <p className="mt-1 text-[12px] text-muted">Dönem sonunda bitecek</p>}
                      </td>
                      <td className={td}>
                        {s.plan === "yearly" ? "Yıllık" : "Aylık"}
                        <p className="text-[12px] text-muted">{PROV[s.provider] ?? s.provider}</p>
                      </td>
                      <td className={`${td} tnum`}>{fmtAdminDate(s.trial_end)}</td>
                      <td className={`${td} tnum`}>{fmtAdminDate(s.current_period_end)}</td>
                      <td className={`${td} text-fg-3 tnum`}>{fmtAdminDate(s.created_at)}</td>
                    </tr>
                  ))}
                  {(subs ?? []).length === 0 && <EmptyRow cols={5}>Abonelik kaydı yok.</EmptyRow>}
                </tbody>
              </table>
            </div>
          </Card>

          <Card
            title={`Yorumları (${commentTotal})`}
            aside={commentTotal > 0 ? <Link href={`/yonetim/yorumlar?uye=${id}`} className="text-[13px] text-accent">Moderasyonda aç</Link> : undefined}
          >
            {comments.length === 0 ? (
              <p className="px-4 py-6 text-center text-[14px] text-muted">Yorum yok.</p>
            ) : (
              <ul className="divide-y divide-line">
                {comments.map((c) => (
                  <li key={c.id} className={`px-4 py-3 ${c.status === "hidden" ? "opacity-70" : ""}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="text-[12.5px] text-muted">
                        <Link href={`/yonetim/yorumlar?yazi=${c.post_id}`} className="font-medium text-fg-2 hover:text-accent">{c.post_title}</Link>
                        {" · "}
                        <span className="tnum">{fmtAdminDate(c.created_at)}</span>
                        {c.status === "hidden" && <span className="ms-2 rounded border border-[#e7b4b4] px-1 text-[11.5px] text-[#a42828]">Gizli</span>}
                      </p>
                      <div className="flex gap-2">
                        <VForm action={moderateComment} summary={false}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="op" value={c.status === "hidden" ? "show" : "hide"} />
                          <input type="hidden" name="back" value={self} />
                          <SubmitButton className={`${btn.secondary} px-2.5 py-1 text-[13px]`} pendingText="…">{c.status === "hidden" ? "Yayına al" : "Gizle"}</SubmitButton>
                        </VForm>
                        <VForm action={moderateComment} summary={false} confirm="Yorum (ve yanıtları) kalıcı olarak silinsin mi?">
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="op" value="delete" />
                          <input type="hidden" name="back" value={self} />
                          <SubmitButton className={`${btn.danger} px-2.5 py-1 text-[13px]`} pendingText="…">Sil</SubmitButton>
                        </VForm>
                      </div>
                    </div>
                    <p dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-[14px] leading-[1.55] text-fg-2">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Hakkındaki işlemler">
            <ul className="divide-y divide-line text-[13.5px]">
              {about.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 px-4 py-2">
                  <span>
                    <span className="font-medium">{a.actorName}</span> <span className="text-fg-3">{ACTION[a.action] ?? a.action}</span>
                  </span>
                  <span className="shrink-0 text-[12px] text-muted tnum">{fmtAdminDate(a.at)}</span>
                </li>
              ))}
              {about.length === 0 && <li className="px-4 py-6 text-center text-muted">Kayıt yok.</li>}
            </ul>
          </Card>

          {by.length > 0 && (
            <Card title="Panelde yaptıkları" aside={<Link href="/yonetim/kayitlar" className="text-[13px] text-accent">Tüm kayıtlar</Link>}>
              <ul className="divide-y divide-line text-[13.5px]">
                {by.map((a) => (
                  <li key={a.id} className="flex items-baseline justify-between gap-3 px-4 py-2">
                    <span className="text-fg-3">{ACTION[a.action] ?? a.action}</span>
                    <span className="shrink-0 text-[12px] text-muted tnum">{fmtAdminDate(a.at)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg border border-line bg-bg-2 p-4">
            <PersonAvatar name={name} src={prof.avatar_url} size={52} />
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              <p className="truncate text-[12.5px] text-muted">{prof.email}</p>
            </div>
          </div>

          {admin && (
            <Card title="Rol">
              {prof.id === me.id ? (
                <p className="text-[13.5px] text-muted">Kendi rolünüzü buradan değiştiremezsiniz.</p>
              ) : (
                <VForm action={setUserRole} className="space-y-3">
                  <input type="hidden" name="userId" value={prof.id} />
                  <input type="hidden" name="back" value={self} />
                  <label className="block">
                    <span className={label} data-label>Rol</span>
                    <select name="role" defaultValue={prof.role} required className={input}>
                      {ROLES.map((x) => (
                        <option key={x} value={x}>{ROLE_LABEL[x]}</option>
                      ))}
                    </select>
                  </label>
                  <SubmitButton className={`${btn.secondary} w-full`} pendingText="Kaydediliyor…">Rolü kaydet</SubmitButton>
                </VForm>
              )}
            </Card>
          )}

          {admin && (
            <Card title="Ücretsiz erişim">
              <VForm action={grantAccess} className="space-y-3">
                <input type="hidden" name="email" value={prof.email} />
                <input type="hidden" name="back" value={self} />
                <label className="block">
                  <span className={label} data-label>Süre (ay)</span>
                  <input name="months" type="number" min={1} max={36} step={1} defaultValue={3} required className={input} />
                </label>
                <SubmitButton className={`${btn.secondary} w-full`} pendingText="Tanımlanıyor…">Erişim tanımla</SubmitButton>
              </VForm>
            </Card>
          )}

          <Card title="Moderasyon">
            <div className="space-y-3">
              <VForm action={hideUserComments} confirm={`${name} adlı üyenin tüm görünür yorumları gizlensin mi?`} summary={false}>
                <input type="hidden" name="userId" value={prof.id} />
                <SubmitButton className={`${btn.secondary} w-full`} pendingText="Gizleniyor…">Tüm yorumlarını gizle</SubmitButton>
              </VForm>
              {admin && prof.id !== me.id && prof.role !== "admin" && (
                <VForm
                  action={setUserBan}
                  summary={false}
                  confirm={banned ? "Askı kaldırılsın mı? Kullanıcı yeniden giriş yapabilecek." : `${name} askıya alınsın mı? Giriş yapamaz, oturumu yenilenemez.`}
                >
                  <input type="hidden" name="userId" value={prof.id} />
                  <input type="hidden" name="ban" value={banned ? "0" : "1"} />
                  <SubmitButton className={`${banned ? btn.secondary : btn.danger} w-full`} pendingText="…">
                    {banned ? "Askıyı kaldır" : "Hesabı askıya al"}
                  </SubmitButton>
                </VForm>
              )}
              <p className="text-[12.5px] leading-[1.5] text-muted">Gizlenen yorumlar sitede görünmez ama silinmez; tek tek yeniden yayına alınabilir.</p>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
