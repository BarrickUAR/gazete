// Ekip ve yetkiler: ekip listesi (unvan, rol, yetki sayısı, son giriş), davet (görev şablonuyla),
// görev × yetki tablosu. Kişinin yetkisini değiştirmek için satırdan üye ayrıntısına gidilir.
import Link from "next/link";
import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { inviteUser } from "@/app/actions/admin";
import { btn, Card, EmptyRow, Flash, fmtAdminDate, input, label, PageHead, PersonAvatar, td, th } from "@/components/admin/ui";
import { SubmitButton, VForm } from "@/components/form-kit";
import { requireStaff, ROLE_LABEL } from "@/lib/admin/auth";
import { PERM_GROUPS, PERM_KEYS, PERMS, permsOf, presetOf, PRESETS, rankOf } from "@/lib/admin/perms";
import { serviceClient } from "@/lib/supabase/clients";
import type { Role } from "@/lib/types";

export const metadata: Metadata = { title: "Ekip ve yetkiler" };
export const dynamic = "force-dynamic";

export default async function Users({ searchParams }: PageProps<"/yonetim/kullanicilar">) {
  const { user } = await requireStaff("users.manage", "/yonetim/kullanicilar");
  const sp = await searchParams;
  const db = serviceClient();
  const { data } = await db.from("profiles").select("id,email,display_name,role,avatar_url,created_at").neq("role", "subscriber").order("created_at", { ascending: true }).limit(200);
  const team = await Promise.all(
    (data ?? []).map(async (r) => {
      const { data: au } = await db.auth.admin.getUserById(r.id);
      const meta = au.user?.app_metadata;
      const perms = permsOf(r.role as Role, meta);
      const preset = presetOf(r.role as Role, perms);
      const title = typeof meta?.title === "string" && meta.title ? meta.title : (PRESETS.find((p) => p.id === preset)?.title ?? "Özel yetkili");
      return { ...r, perms, title, last: au.user?.last_sign_in_at ?? null, invited: !au.user?.last_sign_in_at };
    }),
  );
  // En yetkiliden en yetkisize; eşitlikte ada göre.
  team.sort((a, b) => rankOf(b.role as Role, b.perms) - rankOf(a.role as Role, a.perms) || (a.display_name || a.email).localeCompare(b.display_name || b.email, "tr"));

  return (
    <>
      <PageHead title="Ekip ve yetkiler" sub="Panele kimlerin girebileceği ve ne yapabileceği. Bir kişinin yetkisini değiştirmek için adına tıklayın." />
      <Flash sp={sp} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <div className="overflow-x-auto rounded-xl border border-line bg-bg-2">
            <table className="w-full min-w-[540px]">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>Kişi</th>
                  <th className={th}>Görev</th>
                  <th className={th}>Yetki</th>
                  <th className={`${th} text-end`}>Son giriş</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {team.map((r) => {
                  const name = r.display_name || r.email.split("@")[0];
                  return (
                    <tr key={r.id} className="hover:bg-bg">
                      <td className={td}>
                        <Link href={`/yonetim/uyeler/${r.id}`} className="group flex items-center gap-3">
                          <PersonAvatar name={name} src={r.avatar_url} size={40} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold group-hover:text-accent">
                              {name} {r.id === user.id && <span className="font-normal text-muted">(siz)</span>}
                            </span>
                            <span className="block truncate text-[14px] text-muted">{r.email}</span>
                          </span>
                        </Link>
                      </td>
                      <td className={td}>
                        <span className="block font-medium">{r.title}</span>
                        {r.title !== ROLE_LABEL[r.role as Role] && <span className="text-[14px] text-muted">{ROLE_LABEL[r.role as Role]} yetkisi</span>}
                      </td>
                      <td className={td}>
                        <span className="tnum">{r.role === "admin" ? "Tümü" : `${r.perms.length} / ${PERM_KEYS.length}`}</span>
                      </td>
                      <td className={`${td} text-end text-[14px] text-fg-3 tnum`}>
                        {r.invited ? <span className="rounded-md bg-[#fff4d6] px-2 py-0.5 text-[#7a5200]">Davet bekliyor</span> : fmtAdminDate(r.last)}
                      </td>
                    </tr>
                  );
                })}
                {team.length === 0 && <EmptyRow cols={4}>Ekipte kimse yok.</EmptyRow>}
              </tbody>
            </table>
          </div>

        </div>

        <aside className="space-y-4">
          <Card title="Ekibe kişi ekle">
            <VForm action={inviteUser} className="space-y-4">
              <label className="block">
                <span className={label}>E-posta</span>
                <input name="email" type="email" required maxLength={200} autoComplete="off" spellCheck={false} className={input} placeholder="ornek@eposta.com" />
              </label>
              <label className="block">
                <span className={label}>Ad soyad (isteğe bağlı)</span>
                <input name="name" maxLength={80} className={input} />
              </label>
              <label className="block">
                <span className={label}>Görev</span>
                <select name="preset" defaultValue="editor" className={input}>
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              </label>
              <SubmitButton className={`${btn.primary} w-full`} pendingText="Gönderiliyor…">Davet gönder</SubmitButton>
              <p className="text-[14px] leading-[1.5] text-muted">Kişiye bir e-posta gider; bağlantıya tıklayıp girer. Yetkilerini sonra adına tıklayarak tek tek ayarlayabilirsiniz.</p>
            </VForm>
          </Card>
          <Card title="Bilmeniz gerekenler">
            <ul className="list-disc space-y-2 ps-5 text-[15px] leading-[1.55] text-fg-2">
              <li>Yetki değişikliği <b>hemen</b> geçerli olur.</li>
              <li>Yazar ve muhabirler yazıyı <b>onaya gönderir</b>; yayına almak için “Yayınlama” yetkisi gerekir.</li>
              <li>Ekip ve yetkileri yalnız <b>Yönetici</b> değiştirebilir.</li>
              <li>
                Her işlem <Link href="/yonetim/kayitlar" className="text-accent underline">İşlem kayıtları</Link>nda kimin yaptığıyla görünür.
              </li>
            </ul>
          </Card>
        </aside>
      </div>
      <div className="mt-6">
        <Card title="Görevler neler yapabilir?" flush>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>Yetki</th>
                  {PRESETS.map((p) => (
                    <th key={p.id} className={`${th} text-center`}>{p.title}</th>
                  ))}
                </tr>
              </thead>
              {PERM_GROUPS.map((g) => (
                <tbody key={g} className="divide-y divide-line border-b border-line">
                  <tr>
                    <td colSpan={PRESETS.length + 1} className="bg-bg px-4 py-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{g}</td>
                  </tr>
                  {PERMS.filter((p) => p.group === g).map((p) => (
                    <tr key={p.key}>
                      <td className={td}>
                        <span className="block font-medium">{p.label}</span>
                        <span className="block text-[13.5px] leading-[1.4] text-muted">{p.help}</span>
                      </td>
                      {PRESETS.map((pr) => {
                        const on = (pr.perms as readonly string[]).includes(p.key);
                        return (
                          <td key={pr.id} className={`${td} text-center`}>
                            {on ? <Check aria-label="Var" className="mx-auto h-5 w-5 text-[#17663a]" strokeWidth={2.25} /> : <Minus aria-label="Yok" className="mx-auto h-4 w-4 text-line-2" />}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
