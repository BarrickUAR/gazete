// Kategoriler (tema: T2 / T8 Dış Haberler) ve etiketler. Editör+.
import type { Metadata } from "next";
import { deleteCategory, deleteTag, mergeTags, moveCategoryPosts, saveCategory, saveTag } from "@/app/actions/taxonomy";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { btn, Card, Flash, input, label, PageHead, td, th } from "@/components/admin/ui";
import { requireStaff } from "@/lib/admin/auth";
import { serviceClient } from "@/lib/supabase/clients";
import { VForm } from "@/components/form-kit";

export const metadata: Metadata = { title: "Kategoriler ve etiketler" };
export const dynamic = "force-dynamic";

type Cat = { id: string; theme: "default" | "foreign"; sort: number; category_translations: { locale: string; slug: string; name: string }[] };
type Tag = { id: string; slug: string; name: Record<string, string> };

/** Kullanım sayıları: önce tek sorguluk RPC; şema henüz güncellenmediyse satırlardan sayılır. */
async function usage() {
  const db = serviceClient();
  const [c, t] = await Promise.all([db.rpc("category_usage"), db.rpc("tag_usage")]);
  const cat = new Map<string, number>();
  const tag = new Map<string, number>();
  if (!c.error && !t.error) {
    for (const r of (c.data ?? []) as { category_id: string; n: number }[]) cat.set(r.category_id, Number(r.n));
    for (const r of (t.data ?? []) as { tag_id: string; n: number }[]) tag.set(r.tag_id, Number(r.n));
    return { cat, tag };
  }
  const [cp, tp] = await Promise.all([db.from("posts").select("category_id").range(0, 9999), db.from("post_tags").select("tag_id").range(0, 49999)]);
  for (const r of cp.data ?? []) cat.set(r.category_id, (cat.get(r.category_id) ?? 0) + 1);
  for (const r of tp.data ?? []) tag.set(r.tag_id, (tag.get(r.tag_id) ?? 0) + 1);
  return { cat, tag };
}

const tx = (c: Cat, l: string) => c.category_translations.find((t) => t.locale === l);

function CategoryFields({ c }: { c?: Cat }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {(["tr", "en", "ar"] as const).map((l) => (
        <div key={l} className="space-y-2">
          <label className="block">
            <span className={label}>Ad ({l.toUpperCase()}){l === "tr" ? " *" : ""}</span>
            <input name={`name_${l}`} defaultValue={c ? tx(c, l)?.name : ""} required={l === "tr"} maxLength={80} dir={l === "ar" ? "rtl" : undefined} className={input} />
          </label>
          <label className="block">
            <span className={label}>Kısa ad / URL ({l.toUpperCase()})</span>
            <input name={`slug_${l}`} defaultValue={c ? tx(c, l)?.slug : ""} maxLength={80} placeholder="boş bırakılırsa addan üretilir" className={`${input} font-mono text-[13px]`} />
          </label>
        </div>
      ))}
      <label className="block">
        <span className={label}>Tasarım</span>
        <select name="theme" defaultValue={c?.theme ?? "default"} className={input}>
          <option value="default">Genel (T2, koyu)</option>
          <option value="foreign">Dış Haberler (T8, lacivert-krem)</option>
        </select>
      </label>
      <label className="block">
        <span className={label}>Sıra (menüde küçük önce)</span>
        <input name="sort" type="number" min={0} max={9999} defaultValue={c?.sort ?? 100} className={input} />
      </label>
    </div>
  );
}

function TagFields({ t }: { t?: Tag }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {(["tr", "en", "ar"] as const).map((l) => (
        <label key={l} className="block">
          <span className={label}>Ad ({l.toUpperCase()}){l === "tr" ? " *" : ""}</span>
          <input name={`name_${l}`} defaultValue={t?.name[l] ?? ""} required={l === "tr"} maxLength={80} dir={l === "ar" ? "rtl" : undefined} className={input} />
        </label>
      ))}
      <label className="block">
        <span className={label}>Kısa ad / URL</span>
        <input name="slug" defaultValue={t?.slug ?? ""} maxLength={80} placeholder="otomatik" className={`${input} font-mono text-[13px]`} />
      </label>
    </div>
  );
}

export default async function Taxonomy({ searchParams }: PageProps<"/yonetim/kategoriler">) {
  await requireStaff("editor", "/yonetim/kategoriler");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const db = serviceClient();
  const [{ data: cats }, { data: tags }, use] = await Promise.all([
    db.from("categories").select("id,theme,sort,category_translations(locale,slug,name)").order("sort"),
    db.from("tags").select("id,slug,name").order("slug").range(0, 1999),
    usage(),
  ]);
  const categories = (cats ?? []) as Cat[];
  const allTags = (tags ?? []) as Tag[];
  const needle = q.toLocaleLowerCase("tr");
  const shownTags = needle ? allTags.filter((t) => `${t.slug} ${Object.values(t.name).join(" ")}`.toLocaleLowerCase("tr").includes(needle)) : allTags;

  return (
    <>
      <PageHead title="Kategoriler ve etiketler" sub="Menüdeki bölümler, Dış Haberler tasarımı ve yazı etiketleri. Değişiklikler sitede hemen görünür." />
      <Flash sp={sp} />

      <section id="kategoriler" className="scroll-mt-6">
        <Card title={`Kategoriler (${categories.length})`}>
          <div className="-mx-4 -mt-4 overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>Ad</th>
                  <th className={th}>EN / AR</th>
                  <th className={th}>Tasarım</th>
                  <th className={`${th} text-end`}>Sıra</th>
                  <th className={`${th} text-end`}>Yazı</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {categories.map((c) => {
                  const n = use.cat.get(c.id) ?? 0;
                  return (
                    <tr key={c.id}>
                      <td className={td}>
                        <p className="font-medium">{tx(c, "tr")?.name ?? c.id}</p>
                        <p className="font-mono text-[12px] text-muted">/kategori/{tx(c, "tr")?.slug}</p>
                      </td>
                      <td className={`${td} text-fg-3`}>
                        {tx(c, "en")?.name ?? "—"} · <span dir="rtl">{tx(c, "ar")?.name ?? "—"}</span>
                      </td>
                      <td className={td}>
                        <span className={`inline-block rounded px-1.5 py-0.5 text-[12px] font-medium ${c.theme === "foreign" ? "bg-[#e6efff] text-[#1f4fa0]" : "bg-bg-3 text-fg-3"}`}>
                          {c.theme === "foreign" ? "Dış Haberler (T8)" : "Genel (T2)"}
                        </span>
                      </td>
                      <td className={`${td} text-end tnum`}>{c.sort}</td>
                      <td className={`${td} text-end tnum`}>{n}</td>
                      <td className={`${td} w-[1%]`}>
                        <details className="group relative">
                          <summary className={`${btn.secondary} cursor-pointer list-none py-1.5`}>Düzenle</summary>
                          <div className="absolute end-0 z-10 mt-2 w-[min(760px,88vw)] space-y-4 rounded-lg border border-line bg-bg-2 p-4 shadow-sm">
                            <VForm action={saveCategory} className="space-y-3">
                              <input type="hidden" name="id" value={c.id} />
                              <CategoryFields c={c} />
                              <button className={btn.primary}>Kaydet</button>
                            </VForm>
                            <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
                              {n > 0 ? (
                                <VForm action={moveCategoryPosts} className="flex flex-wrap items-end gap-2">
                                  <input type="hidden" name="from" value={c.id} />
                                  <label>
                                    <span className={label}>{n} yazıyı taşı →</span>
                                    <select name="to" required className={input} defaultValue="">
                                      <option value="" disabled>
                                        Kategori seçin
                                      </option>
                                      {categories
                                        .filter((x) => x.id !== c.id)
                                        .map((x) => (
                                          <option key={x.id} value={x.id}>
                                            {tx(x, "tr")?.name ?? x.id}
                                          </option>
                                        ))}
                                    </select>
                                  </label>
                                  <ConfirmButton message={`${n} yazı taşınacak. Emin misiniz?`} className={btn.secondary}>
                                    Taşı
                                  </ConfirmButton>
                                </VForm>
                              ) : (
                                <VForm action={deleteCategory} summary={false}>
                                  <input type="hidden" name="id" value={c.id} />
                                  <ConfirmButton message="Kategori kalıcı olarak silinecek. Emin misiniz?" className={btn.danger}>
                                    Kategoriyi sil
                                  </ConfirmButton>
                                </VForm>
                              )}
                              {n > 0 && <p className="text-[12.5px] text-muted">İçinde yazı olan kategori silinemez; önce yazıları taşıyın.</p>}
                            </div>
                          </div>
                        </details>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <details className="mt-4 rounded-md border border-dashed border-line-2 p-3">
            <summary className="cursor-pointer text-[14px] font-medium text-accent">+ Yeni kategori</summary>
            <VForm action={saveCategory} className="mt-4 space-y-3">
              <CategoryFields />
              <button className={btn.primary}>Kategori ekle</button>
            </VForm>
          </details>
        </Card>
      </section>

      <section id="etiketler" className="mt-8 scroll-mt-6">
        <Card
          title={`Etiketler (${allTags.length})`}
          aside={
            <form className="flex gap-2" role="search">
              <input name="q" type="search" maxLength={60} defaultValue={q} placeholder="Etiket ara" aria-label="Etiket ara" className={`${input} w-48 py-1.5`} />
            </form>
          }
        >
          <details className="mb-4 rounded-md border border-dashed border-line-2 p-3" open={allTags.length === 0}>
            <summary className="cursor-pointer text-[14px] font-medium text-accent">+ Yeni etiket</summary>
            <VForm action={saveTag} className="mt-4 space-y-3">
              <TagFields />
              <button className={btn.primary}>Etiket ekle</button>
            </VForm>
          </details>
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead className="border-y border-line">
                <tr>
                  <th className={th}>Etiket</th>
                  <th className={th}>EN / AR</th>
                  <th className={`${th} text-end`}>Yazı</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shownTags.map((t) => {
                  const n = use.tag.get(t.id) ?? 0;
                  return (
                    <tr key={t.id}>
                      <td className={td}>
                        <p className="font-medium">{t.name.tr ?? t.slug}</p>
                        <p className="font-mono text-[12px] text-muted">#{t.slug}</p>
                      </td>
                      <td className={`${td} text-fg-3`}>
                        {t.name.en ?? "—"} · <span dir="rtl">{t.name.ar ?? "—"}</span>
                      </td>
                      <td className={`${td} text-end tnum`}>{n}</td>
                      <td className={`${td} w-[1%]`}>
                        <details className="relative">
                          <summary className={`${btn.secondary} cursor-pointer list-none py-1.5`}>Düzenle</summary>
                          <div className="absolute end-0 z-10 mt-2 w-[min(720px,88vw)] space-y-4 rounded-lg border border-line bg-bg-2 p-4 shadow-sm">
                            <VForm action={saveTag} className="space-y-3">
                              <input type="hidden" name="id" value={t.id} />
                              <TagFields t={t} />
                              <button className={btn.primary}>Kaydet</button>
                            </VForm>
                            <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
                              <VForm action={mergeTags} className="flex flex-wrap items-end gap-2">
                                <input type="hidden" name="from" value={t.id} />
                                <label>
                                  <span className={label}>Şununla birleştir</span>
                                  <select name="to" required defaultValue="" className={input}>
                                    <option value="" disabled>
                                      Etiket seçin
                                    </option>
                                    {allTags
                                      .filter((x) => x.id !== t.id)
                                      .map((x) => (
                                        <option key={x.id} value={x.id}>
                                          {x.name.tr ?? x.slug}
                                        </option>
                                      ))}
                                  </select>
                                </label>
                                <ConfirmButton message={`“${t.name.tr ?? t.slug}” seçilen etikete katılacak ve silinecek. Emin misiniz?`} className={btn.secondary}>
                                  Birleştir
                                </ConfirmButton>
                              </VForm>
                              <VForm action={deleteTag} summary={false}>
                                <input type="hidden" name="id" value={t.id} />
                                <ConfirmButton message={n ? `Etiket ${n} yazıdan kaldırılıp silinecek. Emin misiniz?` : "Etiket silinecek. Emin misiniz?"} className={btn.danger}>
                                  Sil
                                </ConfirmButton>
                              </VForm>
                            </div>
                          </div>
                        </details>
                      </td>
                    </tr>
                  );
                })}
                {shownTags.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-[14px] text-muted">
                      {q ? "Aramayla eşleşen etiket yok." : "Henüz etiket yok."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </>
  );
}
