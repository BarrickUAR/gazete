// İşlem kayıtları (audit log): panelde ve sistemde yapılan her değişiklik. Editör+ (RLS: audit_editor).
// Sayfalama anahtar tabanlı (id < önceki sayfanın son id'si): büyük tablolarda OFFSET taramasına göre hızlı.
import Link from "next/link";
import type { Metadata } from "next";
import { Card, EmptyRow, fmtAdminDate, input, PageHead, td, th, btn } from "@/components/admin/ui";
import { requireStaff } from "@/lib/admin/auth";
import { serviceClient } from "@/lib/supabase/clients";

export const metadata: Metadata = { title: "İşlem kayıtları" };
export const dynamic = "force-dynamic";

const SIZE = 50;
const GROUPS = {
  post: "Yazılar",
  media: "Medya",
  category: "Kategoriler",
  tag: "Etiketler",
  social: "Sosyal",
  user: "Kullanıcılar",
  subscription: "Abonelik",
  account: "Hesaplar",
  settings: "Ayarlar",
  message: "Mesajlar",
} as const;

const ACTION: Record<string, string> = {
  "post.save": "Yazıyı kaydetti",
  "post.review": "Onaya gönderdi",
  "post.publish": "Yayınladı",
  "post.schedule": "Zamanladı",
  "post.return": "Yazara geri gönderdi",
  "post.archive": "Arşivledi",
  "post.unpublish": "Yayından kaldırdı",
  "post.delete": "Yazıyı sildi",
  "post.restore": "Sürümü geri yükledi",
  "post.auto_publish": "Zamanı gelince yayınlandı",
  "media.upload": "Dosya yükledi",
  "media.update": "Medya bilgisini düzenledi",
  "category.create": "Kategori ekledi",
  "category.update": "Kategoriyi düzenledi",
  "category.delete": "Kategoriyi sildi",
  "category.move_posts": "Kategorideki yazıları taşıdı",
  "tag.create": "Etiket ekledi",
  "tag.update": "Etiketi düzenledi",
  "tag.delete": "Etiketi sildi",
  "tag.merge": "Etiketleri birleştirdi",
  "social.retry": "Paylaşımı yeniden kuyruğa aldı",
  "social.skip": "Paylaşımı atladı",
  "social.message": "Paylaşım metnini düzenledi",
  "user.role": "Rol değiştirdi",
  "user.invite": "Davet gönderdi",
  "subscription.grant": "Ücretsiz erişim tanımladı",
  "subscription.cancel": "Aboneliğini iptal etti",
  "account.delete": "Hesabını sildi",
  "settings.save": "Site ayarlarını kaydetti",
  "message.delete": "Mesaj sildi",
};

type Row = { id: number; actor: string | null; action: string; entity: string; entity_id: string | null; meta: Record<string, unknown>; at: string };

function entityLink(r: Row) {
  if (!r.entity_id) return null;
  if (r.entity === "posts" && !r.action.endsWith("delete")) return `/yonetim/yazilar/${r.entity_id}`;
  if (r.entity === "social_posts") return "/yonetim/sosyal";
  if (r.entity === "categories" || r.entity === "tags") return "/yonetim/kategoriler";
  if (r.entity === "media") return "/yonetim/medya";
  return null;
}

export default async function AuditLog({ searchParams }: PageProps<"/yonetim/kayitlar">) {
  await requireStaff("editor", "/yonetim/kayitlar");
  const sp = await searchParams;
  const group = typeof sp.grup === "string" && sp.grup in GROUPS ? (sp.grup as keyof typeof GROUPS) : null;
  const actor = typeof sp.kisi === "string" && /^[0-9a-f-]{36}$/.test(sp.kisi) ? sp.kisi : null;
  const target = typeof sp.kayit === "string" ? sp.kayit.trim().slice(0, 80) : "";
  const before = Number(sp.once) > 0 ? Number(sp.once) : null;
  const db = serviceClient();

  let q = db.from("audit_log").select("id,actor,action,entity,entity_id,meta,at").order("id", { ascending: false }).limit(SIZE + 1);
  if (group) q = q.like("action", `${group}.%`);
  if (actor) q = q.eq("actor", actor);
  if (target) q = q.eq("entity_id", target);
  if (before) q = q.lt("id", before);
  const { data } = await q;
  const all = (data ?? []) as Row[];
  const rows = all.slice(0, SIZE);
  const more = all.length > SIZE;

  // Kişi adları tek sorguda
  const ids = [...new Set(rows.map((r) => r.actor).filter(Boolean))] as string[];
  const people = new Map<string, string>();
  if (ids.length) {
    const { data: profs } = await db.from("profiles").select("id,email,display_name").in("id", ids);
    for (const p of profs ?? []) people.set(p.id, p.display_name || p.email);
  }
  const qs = (o: Record<string, string | number | null>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ grup: group, kisi: actor, kayit: target || null, ...o })) if (v) u.set(k, String(v));
    const s = u.toString();
    return `/yonetim/kayitlar${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHead title="İşlem kayıtları" sub="Kim, ne zaman, neyi değiştirdi. Kayıtlar silinemez ve düzenlenemez." />

      <div className="mb-3 flex flex-wrap items-center gap-1 text-[13.5px]">
        <Link href={qs({ grup: null, once: null })} className={`rounded px-3 py-1.5 ${!group ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}>
          Tümü
        </Link>
        {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => (
          <Link key={g} href={qs({ grup: g, once: null })} className={`rounded px-3 py-1.5 ${group === g ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}>
            {GROUPS[g]}
          </Link>
        ))}
      </div>
      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        {group && <input type="hidden" name="grup" value={group} />}
        {actor && <input type="hidden" name="kisi" value={actor} />}
        <input name="kayit" defaultValue={target} placeholder="Kayıt kimliği (ör. yazı id)" aria-label="Kayıt kimliği" className={`${input} w-72`} />
        <button className={btn.secondary}>Süz</button>
        {(actor || target) && (
          <Link href={qs({ kisi: null, kayit: null, once: null })} className="text-[13px] text-accent">
            Süzgeci temizle
          </Link>
        )}
      </form>

      <Card>
        <div className="-m-4 overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead className="border-b border-line">
              <tr>
                <th className={th}>Zaman</th>
                <th className={th}>Kişi</th>
                <th className={th}>İşlem</th>
                <th className={th}>Ayrıntı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 && <EmptyRow cols={4}>Kayıt yok.</EmptyRow>}
              {rows.map((r) => {
                const link = entityLink(r);
                const metaText = Object.entries(r.meta ?? {})
                  .filter(([, v]) => v !== null && v !== undefined && v !== "")
                  .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
                  .join(" · ");
                return (
                  <tr key={r.id}>
                    <td className={`${td} whitespace-nowrap text-[13px] text-fg-3 tnum`}>{fmtAdminDate(r.at)}</td>
                    <td className={td}>
                      {r.actor ? (
                        <Link href={qs({ kisi: r.actor, once: null })} className="hover:text-accent">
                          {people.get(r.actor) ?? "Silinmiş kullanıcı"}
                        </Link>
                      ) : (
                        <span className="text-muted">Sistem</span>
                      )}
                    </td>
                    <td className={td}>
                      {ACTION[r.action] ?? r.action}
                      {link && (
                        <Link href={link} className="ms-2 text-[12.5px] text-accent">
                          aç
                        </Link>
                      )}
                    </td>
                    <td className={`${td} max-w-[26rem] break-words font-mono text-[12px] text-muted`}>
                      {r.entity_id && (
                        <Link href={qs({ kayit: r.entity_id, once: null })} className="hover:text-fg">
                          {r.entity}/{r.entity_id.slice(0, 12)}
                        </Link>
                      )}
                      {metaText && <span className="block">{metaText}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <nav className="mt-4 flex justify-end gap-2 text-[13.5px]" aria-label="Sayfalar">
        {before && (
          <Link href={qs({ once: null })} className={btn.secondary}>
            En yeniye dön
          </Link>
        )}
        {more && (
          <Link href={qs({ once: rows[rows.length - 1].id })} className={btn.secondary}>
            Daha eski kayıtlar
          </Link>
        )}
      </nav>
    </>
  );
}
