// Kategoriler (bölümler, alt bölümler, üst menü; tema: T2 genel / T8 Diplomasi) ve etiketler. Editör+.
import type { Metadata } from "next";
import { deleteCategory, deleteTag, mergeTags, moveCategoryPosts, saveCategory, saveTag } from "@/app/actions/taxonomy";
import { CategoryNames } from "@/components/admin/category-names";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { EditDialog } from "@/components/admin/edit-dialog";
import { btn, Card, Flash, input, label, PageHead, td, th } from "@/components/admin/ui";
import { requireStaff } from "@/lib/admin/auth";
import { serviceClient } from "@/lib/supabase/clients";
import { VForm } from "@/components/form-kit";

export const metadata: Metadata = { title: "Kategoriler ve etiketler" };
export const dynamic = "force-dynamic";

type Cat = { id: string; theme: "default" | "foreign"; sort: number; parent_id?: string | null; in_menu?: boolean; category_translations: { locale: string; slug: string; name: string }[] };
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

const sec = "text-[13px] font-semibold uppercase tracking-[0.06em] text-muted";
const radioCard = "flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 transition-colors duration-150 hover:border-fg-3 has-[:checked]:border-accent has-[:checked]:bg-accent/5";

/** Kategori formu: adlar/adresler, yerleşim (üst bölüm, menü, sıra), tasarım. Yeni ve düzenleme aynı alanları kullanır. */
function CategoryFields({ c, all }: { c?: Cat; all: Cat[] }) {
  // Yalnız tek kademe: üst bölüm adayı = kendisi olmayan, başka bölümün altında olmayan kategoriler.
  const parents = all.filter((x) => x.id !== c?.id && !x.parent_id);
  const kids = c ? all.filter((x) => x.parent_id === c.id) : [];
  const isChild = !!c?.parent_id;
  const parent = isChild ? all.find((x) => x.id === c!.parent_id) : null;
  const pick = (k: "name" | "slug") => Object.fromEntries((["tr", "en", "ar"] as const).map((l) => [l, c ? tx(c, l)?.[k] : ""]));
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className={sec}>Ad ve adres</h3>
        <CategoryNames names={pick("name")} slugs={pick("slug")} />
      </section>

      <section className="space-y-3">
        <h3 className={sec}>Yerleşim</h3>
        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
          <label className="block">
            <span className={label}>Üst bölüm</span>
            <select name="parent" defaultValue={c?.parent_id ?? ""} disabled={kids.length > 0} className={input}>
              <option value="">— Yok (ana bölüm)</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {tx(p, "tr")?.name ?? p.id}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[13px] text-muted">
              {kids.length > 0 ? "Alt bölümü olan bir bölüm başka bölümün altına taşınamaz." : "Alt bölüm, üst bölümün açılır menüsünde ve sayfasında listelenir."}
            </span>
          </label>
          <label className="block">
            <span className={label}>Sıra</span>
            <input name="sort" type="number" min={0} max={9999} defaultValue={c?.sort ?? 100} className={`${input} tnum`} />
            <span className="mt-1 block text-[13px] text-muted">Küçük sayı önce gelir.</span>
          </label>
        </div>
        <label className={`${radioCard} ${isChild ? "opacity-60" : ""}`}>
          <input type="checkbox" name="in_menu" defaultChecked={c?.in_menu ?? false} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
          <span>
            <span className="block text-[15px] font-medium">Üst menüde göster</span>
            <span className="block text-[13.5px] text-muted">
              {isChild ? `Alt bölümler üst menüde ayrı görünmez; “${tx(parent!, "tr")?.name ?? ""}” açılır menüsünde çıkar.` : "Sitenin üst menüsünde bölüm olarak görünür. Menünün sonunda her zaman Haberler gelir."}
            </span>
          </span>
        </label>
        {kids.length > 0 && (
          <div className="rounded-lg border border-line p-3">
            <p className="text-[13.5px] text-muted">Alt bölümler ({kids.length})</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {kids.map((k) => (
                <li key={k.id} className="rounded bg-bg-3 px-2 py-0.5 text-[13.5px] text-fg-2">
                  {tx(k, "tr")?.name ?? k.id}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h3 className={sec}>Tasarım</h3>
        {isChild && <p className="text-[13.5px] text-muted">Alt bölüm, üst bölümün tasarımını kullanır; burada seçilen değer kaydedilirken üst bölümle eşitlenir.</p>}
        <div className={`grid gap-3 sm:grid-cols-2 ${isChild ? "opacity-60" : ""}`}>
          <label className={radioCard}>
            <input type="radio" name="theme" value="default" defaultChecked={(c?.theme ?? "default") === "default"} className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Genel</span>
              <span className="block text-[13.5px] text-muted">Sitenin ana görünümü (koyu / açık tema).</span>
              <span aria-hidden className="mt-2 flex h-5 overflow-hidden rounded border border-line">
                <span className="w-1/2 bg-[#0c0c0b]" />
                <span className="w-1/4 bg-[#ece7df]" />
                <span className="w-1/4 bg-[#d23a2f]" />
              </span>
            </span>
          </label>
          <label className={radioCard}>
            <input type="radio" name="theme" value="foreign" defaultChecked={c?.theme === "foreign"} className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Diplomasi ve Dış Politika</span>
              <span className="block text-[13.5px] text-muted">Lacivert-krem dergi görünümü.</span>
              <span aria-hidden className="mt-2 flex h-5 overflow-hidden rounded border border-line">
                <span className="w-1/2 bg-[#0f2440]" />
                <span className="w-1/4 bg-[#f7f4ee]" />
                <span className="w-1/4 bg-[#c4262e]" />
              </span>
            </span>
          </label>
        </div>
      </section>
    </div>
  );
}

/** Sitedeki adres: kök Diplomasi bölümü kendi sayfasında, diğerleri kategori sayfasında. */
const siteHref = (c: Cat) => (c.theme === "foreign" && !c.parent_id ? "/diplomasi-ve-dis-politika" : `/kategori/${tx(c, "tr")?.slug ?? ""}`);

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
        <input name="slug" defaultValue={t?.slug ?? ""} maxLength={80} placeholder="otomatik" className={`${input} font-mono text-[14px]`} />
      </label>
    </div>
  );
}

export default async function Taxonomy({ searchParams }: PageProps<"/yonetim/kategoriler">) {
  await requireStaff("taxonomy.manage", "/yonetim/kategoriler");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const db = serviceClient();
  const [{ data: cats }, { data: tags }, use] = await Promise.all([
    db.from("categories").select("*,category_translations(locale,slug,name)").order("sort"),
    db.from("tags").select("id,slug,name").order("slug").range(0, 1999),
    usage(),
  ]);
  // Ana bölümler sırayla, her birinin alt bölümleri hemen altında.
  const flat = (cats ?? []) as Cat[];
  const categories = flat.filter((c) => !c.parent_id || !flat.some((p) => p.id === c.parent_id)).flatMap((c) => [c, ...flat.filter((x) => x.parent_id === c.id)]);
  const allTags = (tags ?? []) as Tag[];
  const needle = q.toLocaleLowerCase("tr");
  const shownTags = needle ? allTags.filter((t) => `${t.slug} ${Object.values(t.name).join(" ")}`.toLocaleLowerCase("tr").includes(needle)) : allTags;

  return (
    <>
      <PageHead title="Kategoriler ve etiketler" sub="Üst menüdeki bölümler, alt bölümler ve yazı etiketleri. Menü sırası: Sıra alanı (küçük önce); sonda her zaman Haberler gelir. Değişiklikler sitede hemen görünür." />
      <Flash sp={sp} />

      <section id="kategoriler" className="scroll-mt-6">
        <Card title={`Kategoriler (${categories.length})`}>
          <div className="-mx-4 -mt-4 overflow-x-auto">
            <table className="w-full text-[15px]">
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
                        <p className={`flex flex-wrap items-center gap-2 font-medium ${c.parent_id ? "ps-5" : ""}`}>
                          {c.parent_id && <span aria-hidden className="-ms-5 text-muted">↳</span>}
                          {tx(c, "tr")?.name ?? c.id}
                          {c.in_menu && !c.parent_id && <span className="rounded bg-[#e7f6ec] px-1.5 py-0.5 text-[12px] font-medium text-[#1d6b3a]">Menüde</span>}
                        </p>
                        <p className={`font-mono text-[13px] text-muted ${c.parent_id ? "ps-5" : ""}`}>/kategori/{tx(c, "tr")?.slug}</p>
                      </td>
                      <td className={`${td} text-fg-3`}>
                        {tx(c, "en")?.name ?? "—"} · <span dir="rtl">{tx(c, "ar")?.name ?? "—"}</span>
                      </td>
                      <td className={td}>
                        <span className={`inline-block rounded px-1.5 py-0.5 text-[13px] font-medium ${c.theme === "foreign" ? "bg-[#e6efff] text-[#1f4fa0]" : "bg-bg-3 text-fg-3"}`}>
                          {c.theme === "foreign" ? "Diplomasi (T8)" : "Genel (T2)"}
                        </span>
                      </td>
                      <td className={`${td} text-end tnum`}>{c.sort}</td>
                      <td className={`${td} text-end tnum`}>{n}</td>
                      <td className={`${td} w-[1%]`}>
                        <EditDialog
                          trigger="Düzenle"
                          title={<>Kategoriyi düzenle: {tx(c, "tr")?.name ?? c.id}</>}
                          subtitle={
                            <>
                              <span className={`rounded px-1.5 py-0.5 text-[12.5px] font-medium ${c.theme === "foreign" ? "bg-[#e6efff] text-[#1f4fa0]" : "bg-bg-3 text-fg-3"}`}>{c.theme === "foreign" ? "Diplomasi" : "Genel"}</span>
                              {c.parent_id ? <span>Alt bölüm · {tx(flat.find((p) => p.id === c.parent_id) ?? c, "tr")?.name}</span> : <span>Ana bölüm</span>}
                              {c.in_menu && !c.parent_id && <span className="rounded bg-[#e7f6ec] px-1.5 py-0.5 text-[12.5px] font-medium text-[#1d6b3a]">Menüde</span>}
                              <span className="tnum">· {n} yazı</span>
                            </>
                          }
                          formId={`cat-${c.id}`}
                          footerStart={
                            <a href={siteHref(c)} target="_blank" rel="noopener noreferrer" className="hover:text-fg">
                              Sitede aç ↗
                            </a>
                          }
                        >
                          <VForm action={saveCategory} id={`cat-${c.id}`}>
                            <input type="hidden" name="id" value={c.id} />
                            <CategoryFields c={c} all={flat} />
                          </VForm>
                          <section className="mt-8 space-y-3 rounded-lg border border-[#e7b4b4] p-4">
                            <h3 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#a42828]">Kategoriyi kaldır</h3>
                            {n > 0 ? (
                              <>
                                <p className="text-[14px] text-fg-3">İçinde {n} yazı olduğu için silinemez. Önce yazıları başka bir kategoriye taşıyın; sonra silebilirsiniz.</p>
                                <VForm action={moveCategoryPosts} className="flex flex-wrap items-end gap-2">
                                  <input type="hidden" name="from" value={c.id} />
                                  <label className="min-w-[220px] flex-1">
                                    <span className={label}>{n} yazıyı şuraya taşı</span>
                                    <select name="to" required className={input} defaultValue="">
                                      <option value="" disabled>
                                        Kategori seçin
                                      </option>
                                      {categories
                                        .filter((x) => x.id !== c.id)
                                        .map((x) => (
                                          <option key={x.id} value={x.id}>
                                            {x.parent_id ? "↳ " : ""}
                                            {tx(x, "tr")?.name ?? x.id}
                                          </option>
                                        ))}
                                    </select>
                                  </label>
                                  <ConfirmButton message={`${n} yazı taşınacak. Emin misiniz?`} className={btn.secondary}>
                                    Yazıları taşı
                                  </ConfirmButton>
                                </VForm>
                              </>
                            ) : (
                              <VForm action={deleteCategory} summary={false} className="flex flex-wrap items-center justify-between gap-3">
                                <input type="hidden" name="id" value={c.id} />
                                <p className="text-[14px] text-fg-3">Bu kategoride yazı yok. Silinirse geri alınamaz{flat.some((x) => x.parent_id === c.id) ? "; alt bölümleri ana bölüme dönüşür" : ""}.</p>
                                <ConfirmButton message="Kategori kalıcı olarak silinecek. Emin misiniz?" className={btn.danger}>
                                  Kategoriyi sil
                                </ConfirmButton>
                              </VForm>
                            )}
                          </section>
                        </EditDialog>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4">
            <EditDialog trigger="+ Yeni kategori" triggerClass={btn.secondary} title="Yeni kategori" subtitle="Ana bölüm ya da bir bölümün alt bölümü olabilir." formId="cat-new" submitLabel="Kategori ekle">
              <VForm action={saveCategory} id="cat-new">
                <CategoryFields all={flat} />
              </VForm>
            </EditDialog>
          </div>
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
            <summary className="cursor-pointer text-[15px] font-medium text-accent">+ Yeni etiket</summary>
            <VForm action={saveTag} className="mt-4 space-y-3">
              <TagFields />
              <button className={btn.primary}>Etiket ekle</button>
            </VForm>
          </details>
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full text-[15px]">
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
                        <p className="font-mono text-[13px] text-muted">#{t.slug}</p>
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
                    <td colSpan={4} className="px-4 py-10 text-center text-[15px] text-muted">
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
