"use client";
// Yazı düzenleyici: TR/EN/AR sekmeleri, Tiptap gövde (herkese açık giriş + kilitli devam), yan panelde
// tür/kategori/etiket/kapak/kilit/zamanlama ve yetkiye göre iş akışı düğmeleri. Ctrl+S kaydeder; taslak otomatik kaydedilir.
// Görünüm: "Yaz" (form), "Yan yana" (form + canlı önizleme), "Önizleme" (sitedeki hali, cihaz/tema/okur seçimli).
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { savePost } from "@/app/actions/posts";
import { localeMeta, locales, type Locale } from "@/i18n/config";
import { slugify } from "@/lib/slug";
import type { PostStatus, PostType, RichDoc } from "@/lib/types";
import { Columns2, Eye, PenLine, Save } from "lucide-react";
import { MediaPicker, type MediaItem } from "./media-picker";
import { ArticlePreview, PreviewControls, SearchSocialPreview, type Device, type PreviewProps, type PvTheme } from "./post-preview";
import { RichEditor } from "./rich-editor";
import { btn, fmtAdminDate, input, label, StatusBadge, TYPE_LABEL } from "./ui";

type Tx = { slug: string; title: string; dek: string; kicker: string; place: string; body: RichDoc; premium: RichDoc | null; seoTitle: string; seoDesc: string };
export type EditorInit = {
  id?: string;
  type: PostType;
  status: PostStatus;
  categoryId: string;
  tagIds: string[];
  cover: MediaItem | null;
  isPremium: boolean;
  sourceUrl: string;
  reportPdf: string;
  publishAt: string | null;
  publishedAt: string | null;
  reviewNote: string | null;
  updatedAt?: string;
  tx: Partial<Record<Locale, Tx>>;
};
type Ref = { categories: { id: string; name: string; theme: string }[]; tags: { id: string; slug: string; name: Record<Locale, string> }[]; authors?: { id: string; name: string }[] };
type View = "write" | "split" | "preview";
const VIEW_KEY = "cc-editor-view";
type Rev = { id: number; created_at: string; snapshot: Record<string, unknown> };

const EMPTY: RichDoc = { type: "doc", content: [] };
const blankTx = (): Tx => ({ slug: "", title: "", dek: "", kicker: "", place: "", body: EMPTY, premium: null, seoTitle: "", seoDesc: "" });
const LOC_NAME: Record<Locale, string> = { tr: "Türkçe", en: "İngilizce", ar: "Arapça" };

/** datetime-local (İstanbul saati) ↔ ISO */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return p.replace(" ", "T");
};
const fromLocalInput = (v: string) => (v ? new Date(`${v}:00+03:00`).toISOString() : null);

/** Gövdedeki düz metin uzunluğu (kabaca). */
const textLen = (d: RichDoc | null | undefined): number => {
  let n = 0;
  const walk = (x: { text?: string; content?: unknown[] }) => {
    if (x.text) n += x.text.trim().length;
    for (const c of (x.content ?? []) as { text?: string; content?: unknown[] }[]) walk(c);
  };
  if (d) walk(d);
  return n;
};

type Check = { ok: boolean; text: string; hard: boolean };
/** Yayın kontrol listesi. "hard" maddeler yayın/zamanlama/onaya gönderimi durdurur; diğerleri yalnız uyarı. */
function checklist(cur: EditorInit, schedule: string): Check[] {
  const tr = cur.tx.tr;
  const title = tr?.title.trim() ?? "";
  const dek = tr?.dek.trim() ?? "";
  const seoT = (tr?.seoTitle || title).trim();
  const seoD = (tr?.seoDesc || dek).trim();
  const when = fromLocalInput(schedule);
  return [
    { hard: true, ok: title.length >= 5, text: "Türkçe başlık (en az 5 karakter)" },
    { hard: true, ok: dek.length >= 20, text: "Türkçe özet (en az 20 karakter; arama ve paylaşım önizlemesinde görünür)" },
    { hard: true, ok: textLen(tr?.body) >= 80, text: "Gövde metni (en az birkaç cümle)" },
    { hard: true, ok: !!cur.categoryId, text: "Kategori seçili" },
    { hard: false, ok: !!cur.cover, text: "Kapak görseli (Google Discover ve sosyal paylaşım için)" },
    { hard: false, ok: !cur.cover || !!cur.cover.alt?.trim(), text: "Kapak görselinde alternatif metin" },
    { hard: false, ok: cur.tagIds.length > 0, text: "En az bir etiket" },
    { hard: false, ok: seoT.length > 0 && seoT.length <= 70, text: `Arama başlığı 70 karakteri aşmasın (${seoT.length})` },
    { hard: false, ok: seoD.length >= 50 && seoD.length <= 160, text: `Arama açıklaması 50–160 karakter (${seoD.length})` },
    { hard: false, ok: !cur.isPremium || textLen(tr?.premium) > 0, text: "Kilitli yazıda abonelere özel bölüm dolu" },
    { hard: false, ok: !when || new Date(when) > new Date(), text: "Zamanlama ileri bir tarih" },
  ];
}

export function PostEditor({
  init,
  refs,
  library,
  caps,
  revisions,
  justCreated = false,
}: {
  init: EditorInit;
  refs: Ref;
  library: MediaItem[];
  /** Kişinin yetkileri: yayınlama/zamanlama ve silme. */
  caps: { publish: boolean; remove: boolean };
  revisions: Rev[];
  justCreated?: boolean;
}) {
  const isEditor = caps.publish;
  const router = useRouter();
  const [s, setS] = useState(init);
  const [tab, setTab] = useState<Locale>("tr");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(justCreated ? { ok: true, text: "Kaydedildi." } : null);
  const [picker, setPicker] = useState<null | ((m: MediaItem) => void)>(null);
  const [schedule, setSchedule] = useState(toLocalInput(init.publishAt));
  const [note, setNote] = useState("");
  const [showSeo, setShowSeo] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [view, setViewState] = useState<View>("split");
  const [follow, setFollow] = useState(true);
  const formRef = useRef<HTMLDivElement>(null);
  const pvScroll = useRef<HTMLDivElement>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [pvTheme, setPvTheme] = useState<PvTheme>("light");
  const [reader, setReader] = useState<"sub" | "guest">("sub");
  const setView = (v: View) => {
    setViewState(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };
  // Son kullanılan görünüm hatırlanır (ilk boyamadan sonra; sunucu çıktısıyla uyum için).
  useEffect(() => {
    try {
      const v = localStorage.getItem(VIEW_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı tercihi yalnız istemcide okunabilir
      if (v === "split" || v === "preview" || v === "write") setViewState(v);
    } catch {}
  }, []);
  // Yan yana görünümde önizleme, sayfada yazılan yeri izler: form ne kadar kaydırıldıysa önizleme de o oranda kayar.
  useEffect(() => {
    if (view !== "split" || !follow) return;
    let raf = 0;
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const f = formRef.current;
        const pv = pvScroll.current;
        if (!f || !pv) return;
        const r = f.getBoundingClientRect();
        const range = r.height - window.innerHeight * 0.6;
        const ratio = range > 0 ? Math.min(1, Math.max(0, -r.top / range)) : 0;
        pv.scrollTop = ratio * (pv.scrollHeight - pv.clientHeight);
      });
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", sync);
    };
  }, [view, follow]);
  const stateRef = useRef(s);
  useEffect(() => {
    stateRef.current = s;
  }, [s]);

  const set = <K extends keyof EditorInit>(k: K, v: EditorInit[K]) => {
    setS((x) => ({ ...x, [k]: v }));
    setDirty(true);
  };
  const tx = s.tx[tab] ?? blankTx();
  const setTx = (patch: Partial<Tx>) => {
    setS((x) => ({ ...x, tx: { ...x.tx, [tab]: { ...(x.tx[tab] ?? blankTx()), ...patch } } }));
    setDirty(true);
  };

  const run = useCallback(
    async (intent: string, opts: { silent?: boolean } = {}) => {
      const cur = stateRef.current;
      // Yayın öncesi zorunlu kontroller (sunucu da doğrular; burada hızlı geri bildirim).
      if (!opts.silent && ["publish", "schedule", "review"].includes(intent)) {
        const missing = checklist(cur, schedule).filter((c) => c.hard && !c.ok);
        if (intent === "schedule") {
          const when = fromLocalInput(schedule);
          if (!when || new Date(when) <= new Date()) missing.push({ hard: true, ok: false, text: "Zamanlama için ileri bir tarih ve saat seçin" });
        }
        if (missing.length) {
          setMsg({ ok: false, text: `Eksik: ${missing.map((m) => m.text.replace(/ \(.*\)$/, "")).join(" · ")}` });
          return;
        }
      }
      if (!opts.silent && intent === "save" && !cur.tx.tr?.title.trim() && !Object.values(cur.tx).some((t) => t?.title.trim())) {
        setMsg({ ok: false, text: "Kaydetmek için en az bir dilde başlık yazın." });
        return;
      }
      const translations: Record<string, unknown> = {};
      for (const l of locales) {
        const t = cur.tx[l];
        if (t && t.title.trim()) translations[l] = { ...t, premium: cur.isPremium ? t.premium : null };
      }
      const payload = {
        id: cur.id,
        type: cur.type,
        categoryId: cur.categoryId,
        tagIds: cur.tagIds,
        coverId: cur.cover?.id ?? null,
        isPremium: cur.isPremium,
        sourceUrl: cur.sourceUrl,
        reportPdf: cur.reportPdf,
        publishAt: intent === "schedule" ? fromLocalInput(schedule) : null,
        note,
        translations,
      };
      if (!opts.silent) setBusy(intent);
      const r = await savePost(JSON.stringify(payload), intent);
      setBusy(null);
      if (!r.ok) {
        if (!opts.silent) setMsg({ ok: false, text: r.error });
        return;
      }
      setDirty(false);
      setMsg({ ok: true, text: opts.silent ? `Otomatik kaydedildi · ${new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}` : r.message });
      if (intent === "delete") return router.push("/yonetim/yazilar");
      if (!cur.id) return router.replace(`/yonetim/yazilar/${r.id}?k=1`);
      setS((x) => ({ ...x, status: r.status, reviewNote: intent === "return" ? note : intent === "save" ? x.reviewNote : null }));
      if (intent === "return") setNote("");
    },
    [schedule, note, router],
  );

  // Ctrl/Cmd+S
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        run("save");
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [run]);

  // Otomatik kayıt: yalnız mevcut taslak/onay bekleyen yazılarda, 45 sn'de bir
  useEffect(() => {
    if (!s.id || !dirty || !["draft", "review"].includes(s.status)) return;
    const t = setTimeout(() => run("save", { silent: true }), 45_000);
    return () => clearTimeout(t);
  }, [s, dirty, run]);

  // Kaydedilmemiş değişiklik uyarısı
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  // Yeni kayıttan sonra "Kaydedildi" mesajı
  useEffect(() => {
    if (justCreated) window.history.replaceState(null, "", window.location.pathname);
  }, [justCreated]);

  function restore(r: Rev) {
    if (!window.confirm(`${fmtAdminDate(r.created_at)} sürümü yüklensin mi? Kaydedene kadar hiçbir şey değişmez.`)) return;
    const sn = r.snapshot as Record<string, unknown> & { translations?: Record<string, Partial<Tx>> };
    const t: Partial<Record<Locale, Tx>> = {};
    for (const l of locales) if (sn.translations?.[l]) t[l] = { ...blankTx(), ...(sn.translations[l] as Partial<Tx>) } as Tx;
    setS((x) => ({
      ...x,
      type: (sn.type as PostType) ?? x.type,
      categoryId: (sn.categoryId as string) ?? x.categoryId,
      tagIds: (sn.tagIds as string[]) ?? x.tagIds,
      isPremium: Boolean(sn.isPremium),
      sourceUrl: (sn.sourceUrl as string) ?? "",
      reportPdf: (sn.reportPdf as string) ?? "",
      tx: t,
    }));
    setEditorKey((k) => k + 1);
    setDirty(true);
  }

  const pickImage = (insert: (src: string, alt: string, title?: string) => void) =>
    setPicker(() => (m: MediaItem) => insert(m.url, m.alt, [m.caption, m.credit].filter(Boolean).join(" · ") || undefined));
  const dir = localeMeta[tab].dir;
  const previewHref = s.id ? (tab === "tr" ? `/onizleme/${s.id}` : `/${tab}/preview/${s.id}`) : null;
  const live = s.status === "published" || s.status === "scheduled";
  const checks = checklist(s, schedule);
  const done = checks.filter((c) => c.ok).length;

  const cat = refs.categories.find((c) => c.id === s.categoryId) ?? null;
  const pv: PreviewProps = {
    lang: tab,
    type: s.type,
    tx: { title: tx.title, dek: tx.dek, kicker: tx.kicker, place: tx.place, slug: tx.slug || slugify(tx.title), body: tx.body, premium: tx.premium, seoTitle: tx.seoTitle, seoDesc: tx.seoDesc },
    isPremium: s.isPremium,
    category: cat ? { name: cat.name, theme: cat.theme } : null,
    cover: s.cover,
    tags: refs.tags.filter((t) => s.tagIds.includes(t.id)).map((t) => t.name[tab] || t.name.tr),
    author: refs.authors?.[0]?.name ?? "Yazar",
    date: s.publishedAt ?? (s.status === "scheduled" ? s.publishAt : null),
  };
  const box = "rounded-xl border border-line bg-bg-2 p-5";
  const cardTitle = "mb-3 text-[16px] font-semibold";

  const viewBtn = (v: View, text: string, Icon: typeof Eye, hide = "") => (
    <button
      type="button"
      role="radio"
      aria-checked={view === v}
      onClick={() => setView(v)}
      className={`inline-flex h-10 items-center gap-2 rounded-md px-3.5 text-[15px] font-medium transition-colors duration-150 ${hide} ${view === v ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}
    >
      <Icon aria-hidden className="h-[18px] w-[18px]" />
      {text}
    </button>
  );

  /* ── Üst çubuk: dil, görünüm, kaydet ───────────────────────── */
  const topBar = (
    <div className="sticky top-0 z-20 -mx-4 mb-5 border-b border-line bg-bg/95 px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="Dil" className="inline-flex rounded-lg border border-line-2 bg-bg-2 p-0.5">
            {locales.map((l) => {
              const has = Boolean(s.tx[l]?.title);
              return (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={tab === l}
                  onClick={() => setTab(l)}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-[15px] font-medium ${tab === l ? "bg-fg text-bg" : "text-fg-3 hover:text-fg"}`}
                >
                  {LOC_NAME[l]}
                  {has && <span aria-label="çevirisi var" className={tab === l ? "text-bg" : "text-[#17663a]"}>✓</span>}
                </button>
              );
            })}
          </div>
          <div role="radiogroup" aria-label="Görünüm" className="inline-flex rounded-lg border border-line-2 bg-bg-2 p-0.5">
            {viewBtn("write", "Yaz", PenLine)}
            {viewBtn("split", "Yaz + önizle", Columns2, "hidden xl:inline-flex")}
            {viewBtn("preview", "Önizleme", Eye)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={s.status} />
          <span className="text-[14px] text-muted" aria-live="polite">
            {busy ? "İşleniyor…" : dirty ? "Kaydedilmemiş değişiklik var" : msg?.ok ? msg.text : ""}
          </span>
          <button type="button" onClick={() => run("save")} disabled={!!busy} className={btn.secondary} aria-keyshortcuts="Control+S">
            <Save aria-hidden className="h-[18px] w-[18px]" />
            {busy === "save" ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      </div>
      {msg && !msg.ok && (
        <p role="alert" className="mt-3 rounded-lg border border-[#e7b4b4] bg-[#fdf2f2] px-4 py-2.5 text-[15px] text-[#a42828]">
          {msg.text}
        </p>
      )}
    </div>
  );

  /* ── Yazı formu ────────────────────────────────────────────── */
  const form = (
    <div ref={formRef} className="min-w-0 space-y-5">
      {s.reviewNote && s.status === "draft" && (
        <p className="rounded-xl border border-[#f0c36d] bg-[#fff8e6] px-5 py-4 text-[16px] text-[#6b4a00]">
          <b>Editör notu:</b> {s.reviewNote}
        </p>
      )}
      {tab !== "tr" && !s.tx[tab]?.title && (
        <p className="rounded-xl border border-line bg-bg-2 px-5 py-4 text-[15.5px] text-fg-3">
          Bu dilde çeviri yok. Başlık yazarsanız yazı {LOC_NAME[tab]} sitede de yayımlanır; boş bırakırsanız o dilde görünmez.
        </p>
      )}

      <div dir={dir} lang={tab} className={`space-y-5 ${box} sm:p-6`}>
        <label className="block">
          <span className={label}>Başlık</span>
          <textarea
            value={tx.title}
            onChange={(e) => setTx({ title: e.target.value.replace(/\n/g, " ") })}
            maxLength={240}
            rows={2}
            className={`${input} resize-none py-3 text-[26px] font-semibold leading-[1.25]`}
            placeholder="Yazının başlığı"
          />
          <span className="mt-1 block text-end text-[13.5px] text-muted tnum">{tx.title.length}/240</span>
        </label>
        <label className="block">
          <span className={label}>Özet (spot)</span>
          <span className="-mt-1 mb-1.5 block text-[14px] text-muted">Başlığın altında, listelerde, paylaşımlarda ve Google’da görünür. 1–2 cümle.</span>
          <textarea value={tx.dek} onChange={(e) => setTx({ dek: e.target.value })} maxLength={600} rows={3} className={`${input} text-[17px] leading-[1.55]`} />
          <span className="mt-1 block text-end text-[13.5px] text-muted tnum">{tx.dek.length}/600</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className={label}>Üst başlık (isteğe bağlı)</span>
            <input value={tx.kicker} onChange={(e) => setTx({ kicker: e.target.value })} maxLength={80} className={input} placeholder="ör. Seçim 2023" />
          </label>
          <label>
            <span className={label}>Yer (isteğe bağlı)</span>
            <input value={tx.place} onChange={(e) => setTx({ place: e.target.value })} maxLength={80} className={input} placeholder="ör. Antakya" />
          </label>
        </div>
        <div>
          <span className={label}>{s.isPremium ? "Metin · herkese açık giriş" : "Metin"}</span>
          {s.isPremium && <span className="-mt-1 mb-2 block text-[14px] text-muted">Abone olmayanlar yalnız bu kısmı görür. Devamını aşağıdaki kilitli bölüme yazın.</span>}
          <RichEditor key={`b-${tab}-${editorKey}`} value={tx.body} onChange={(d) => setTx({ body: d })} dir={dir} onPickImage={pickImage} minHeight={s.isPremium ? 220 : 420} />
        </div>
        {s.isPremium && (
          <div>
            <span className={label}>Metin · abonelere özel devam</span>
            <RichEditor
              key={`p-${tab}-${editorKey}`}
              value={tx.premium}
              onChange={(d) => setTx({ premium: d })}
              dir={dir}
              onPickImage={pickImage}
              minHeight={360}
              placeholder="Yazının abonelere özel devamı…"
            />
          </div>
        )}
        <details open={showSeo} onToggle={(e) => setShowSeo((e.target as HTMLDetailsElement).open)} className="rounded-lg border border-line px-4 py-3">
          <summary className="cursor-pointer text-[15.5px] font-medium text-accent">Google ve paylaşım ayarları (isteğe bağlı)</summary>
          <div className="mt-4 grid gap-4">
            <label>
              <span className={label}>Kısa adres (URL)</span>
              <input
                value={tx.slug}
                onChange={(e) => setTx({ slug: e.target.value })}
                onBlur={(e) => setTx({ slug: slugify(e.target.value) })}
                placeholder={slugify(tx.title) || "başlıktan otomatik oluşur"}
                maxLength={160}
                dir="ltr"
                className={`${input} font-mono text-[15px]`}
              />
              <span className="mt-1 block text-[13.5px] text-muted">Boş bırakırsanız başlıktan otomatik oluşur.</span>
            </label>
            <label>
              <span className={label}>Google başlığı (boşsa yazı başlığı kullanılır)</span>
              <input value={tx.seoTitle} onChange={(e) => setTx({ seoTitle: e.target.value })} maxLength={120} className={input} />
              <span className={`mt-1 block text-end text-[13.5px] tnum ${tx.seoTitle.length > 60 ? "text-[#7a5200]" : "text-muted"}`}>{tx.seoTitle.length}/60 önerilir</span>
            </label>
            <label>
              <span className={label}>Google açıklaması (boşsa özet kullanılır)</span>
              <textarea value={tx.seoDesc} onChange={(e) => setTx({ seoDesc: e.target.value })} maxLength={300} rows={2} className={input} />
              <span className={`mt-1 block text-end text-[13.5px] tnum ${tx.seoDesc.length > 155 ? "text-[#7a5200]" : "text-muted"}`}>{tx.seoDesc.length}/155 önerilir</span>
            </label>
          </div>
        </details>
      </div>
    </div>
  );

  /* ── Yan panel: yayın, kontrol listesi, ayarlar ───────────── */
  const aside = (
    <aside className="space-y-5">
      <div className={`${box} space-y-3`}>
        <p className={cardTitle}>Yayın</p>
        <p className="text-[14.5px] text-fg-3">
          Durum: <StatusBadge status={s.status} />
          {s.status === "scheduled" && <span className="ms-1 tnum"> · {fmtAdminDate(s.publishAt)}</span>}
          {s.status === "published" && s.publishedAt && <span className="ms-1 tnum"> · {fmtAdminDate(s.publishedAt)}</span>}
        </p>
        {!isEditor && s.status === "draft" && (
          <button type="button" onClick={() => run("review")} disabled={!!busy} className={`${btn.primary} w-full`}>
            Onaya gönder
          </button>
        )}
        {!isEditor && s.status === "review" && <p className="rounded-lg bg-bg-3 px-3.5 py-2.5 text-[14.5px] text-fg-2">Yazı editör onayını bekliyor.</p>}
        {isEditor && (
          <>
            <button type="button" onClick={() => run("publish")} disabled={!!busy} className={`${btn.primary} w-full`}>
              {busy === "publish" ? "Yayınlanıyor…" : s.status === "published" ? "Değişiklikleri yayınla" : "Şimdi yayınla"}
            </button>
            <div className="rounded-lg border border-line p-3">
              <label htmlFor="pub-at" className="mb-1.5 block text-[14.5px] font-medium text-fg-2">
                İleri bir tarihte yayınla
              </label>
              <input id="pub-at" type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} className={input} />
              <button type="button" onClick={() => run("schedule")} disabled={!!busy || !schedule} className={`${btn.secondary} mt-2 w-full`}>
                Zamanla
              </button>
              <p className="mt-1.5 text-[13px] text-muted">Türkiye saati.</p>
            </div>
            {s.status === "review" && (
              <div className="space-y-2 border-t border-line pt-3">
                <label htmlFor="ret-note" className="block text-[14.5px] font-medium text-fg-2">
                  Yazara not
                </label>
                <textarea id="ret-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Neyin düzeltilmesi gerektiğini yazın" className={input} maxLength={1000} />
                <button type="button" onClick={() => run("return")} disabled={!!busy || !note.trim()} className={`${btn.secondary} w-full`}>
                  Düzeltme için geri gönder
                </button>
              </div>
            )}
            {s.id && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                {live && (
                  <button type="button" onClick={() => window.confirm("Yazı yayından kaldırılsın mı? Sitede görünmez olur, taslağa döner.") && run("unpublish")} disabled={!!busy} className={btn.secondary}>
                    Yayından kaldır
                  </button>
                )}
                {s.status !== "archived" && (
                  <button type="button" onClick={() => run("archive")} disabled={!!busy} className={btn.secondary}>
                    Arşivle
                  </button>
                )}
              </div>
            )}
          </>
        )}
        {s.id && caps.remove && (
          <button type="button" onClick={() => window.confirm("Yazı kalıcı olarak silinsin mi? Bu işlem geri alınamaz.") && run("delete")} disabled={!!busy} className={`${btn.danger} w-full`}>
            Yazıyı sil
          </button>
        )}
        {previewHref && !dirty && (
          <a href={previewHref} target="_blank" rel="noopener" className="block text-center text-[14.5px] text-accent underline-offset-2 hover:underline">
            Kayıtlı halini sitede aç ↗
          </a>
        )}
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-[14.5px] ${msg.ok ? "text-[#17663a]" : "text-[#a42828]"}`}>
            {msg.text}
          </p>
        )}
      </div>

      <details className={box} open={checks.some((c) => c.hard && !c.ok)}>
        <summary className="flex cursor-pointer list-none items-center justify-between text-[16px] font-semibold">
          Yayın kontrol listesi
          <span className={`text-[14.5px] font-medium tnum ${done === checks.length ? "text-[#17663a]" : "text-muted"}`}>
            {done}/{checks.length}
          </span>
        </summary>
        <div className="mt-3 h-1.5 rounded-full bg-line">
          <div className="h-1.5 rounded-full bg-accent transition-[width] duration-200" style={{ width: `${(done / checks.length) * 100}%` }} />
        </div>
        <ul className="mt-3 space-y-2 text-[14.5px]">
          {checks.map((c) => (
            <li key={c.text} className={`flex gap-2.5 ${c.ok ? "text-fg-3" : c.hard ? "text-[#a42828]" : "text-[#7a5200]"}`}>
              <span aria-hidden className="w-4 shrink-0 text-center font-semibold">{c.ok ? "✓" : c.hard ? "✕" : "!"}</span>
              <span>
                {c.text}
                {!c.ok && c.hard && <span className="sr-only"> (zorunlu)</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13.5px] text-muted">✕ yayın için zorunlu · ! önerilir</p>
      </details>

      <div className={`${box} space-y-4`}>
        <p className={cardTitle}>Yazı türü ve kategori</p>
        <label className="block">
          <span className={label}>Tür</span>
          <select value={s.type} onChange={(e) => set("type", e.target.value as PostType)} className={input}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={label}>Kategori</span>
          <select value={s.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={input}>
            {refs.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.theme === "foreign" ? " (Dış Haberler tasarımı)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3">
          <input type="checkbox" checked={s.isPremium} onChange={(e) => set("isPremium", e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" />
          <span>
            <span className="block text-[15.5px] font-medium">Abonelere özel (kilitli)</span>
            <span className="block text-[14px] text-muted">Girişi herkes okur, devamını yalnız aboneler. Köşe yazısı ve raporlarda varsayılan.</span>
          </span>
        </label>
      </div>

      <div className={`${box} space-y-3`}>
        <p className={cardTitle}>Kapak görseli</p>
        {s.cover ? (
          <div>
            <img src={s.cover.url} alt={s.cover.alt} className="aspect-[16/10] w-full rounded-lg object-cover" />
            <p className="mt-2 text-[14px] text-fg-3">{s.cover.alt || <span className="text-[#7a5200]">Görsel açıklaması (alt metin) yok</span>}</p>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-line-2 px-4 py-6 text-center text-[14.5px] text-muted">Kapak görseli seçilmedi.</p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={() => setPicker(() => (m: MediaItem) => set("cover", m))} className={`${btn.secondary} flex-1`}>
            {s.cover ? "Değiştir" : "Görsel seç / yükle"}
          </button>
          {s.cover && (
            <button type="button" onClick={() => set("cover", null)} className={btn.secondary}>
              Kaldır
            </button>
          )}
        </div>
      </div>

      <div className={box}>
        <p className={cardTitle}>Etiketler</p>
        {refs.tags.length === 0 ? (
          <p className="text-[14.5px] text-muted">Henüz etiket yok. Kategoriler ekranından eklenebilir.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {refs.tags.map((t) => {
              const on = s.tagIds.includes(t.id);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => set("tagIds", on ? s.tagIds.filter((x) => x !== t.id) : [...s.tagIds, t.id])}
                    className={`rounded-full border px-3.5 py-1.5 text-[14.5px] transition-colors duration-150 ${on ? "border-fg bg-fg text-bg" : "border-line-2 text-fg-2 hover:border-fg-3"}`}
                  >
                    {on && "✓ "}
                    {t.name.tr}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={`${box} space-y-4`}>
        <p className={cardTitle}>Kaynak ve dosya</p>
        <label className="block">
          <span className={label}>İlk yayımlandığı yer (isteğe bağlı)</span>
          <input value={s.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} type="url" placeholder="https://www.haberturk.com/…" className={input} />
        </label>
        {s.type === "rapor" && (
          <div>
            <span className={label}>Rapor PDF’i</span>
            {s.reportPdf ? (
              <p className="truncate text-[14.5px]">
                {s.id && !dirty ? (
                  <a href={`/api/rapor/${encodeURIComponent(s.id)}/pdf`} target="_blank" rel="noopener" className="text-accent">{s.reportPdf.split("/").pop()}</a>
                ) : (
                  <span>{s.reportPdf.split("/").pop()}</span>
                )}
              </p>
            ) : (
              <p className="text-[14.5px] text-muted">PDF yüklenmedi.</p>
            )}
            <input
              type="file"
              accept="application/pdf"
              className="mt-2 block w-full text-[14.5px] file:me-3 file:rounded-lg file:border file:border-line-2 file:bg-bg-2 file:px-3.5 file:py-2 file:text-[14.5px]"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 40 * 1024 * 1024) return setMsg({ ok: false, text: "PDF 40 MB'tan büyük olamaz." });
                setMsg({ ok: true, text: "PDF yükleniyor…" });
                const { uploadFile } = await import("@/lib/upload-client");
                const r = await uploadFile(f, { alt: f.name });
                e.target.value = "";
                if (r.ok) setMsg({ ok: true, text: "PDF yüklendi. Kaydetmeyi unutmayın." });
                if (r.ok) set("reportPdf", r.media.url);
                else setMsg({ ok: false, text: r.error });
              }}
            />
          </div>
        )}
      </div>

      {revisions.length > 0 && (
        <details className={box}>
          <summary className="cursor-pointer text-[16px] font-semibold">Önceki sürümler ({revisions.length})</summary>
          <ul className="mt-3 divide-y divide-line text-[14.5px]">
            {revisions.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-fg-3 tnum">{fmtAdminDate(r.created_at)}</span>
                <button type="button" onClick={() => restore(r)} className="rounded-md px-2 py-1 font-medium text-accent hover:bg-accent/10">
                  Geri yükle
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </aside>
  );

  const previewHead = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PreviewControls device={device} setDevice={setDevice} theme={pvTheme} setTheme={setPvTheme} reader={reader} setReader={setReader} showReader={s.isPremium} />
      <span className="text-[14px] text-muted">Yazdıkça güncellenir, kaydetmeniz gerekmez.</span>
    </div>
  );
  const previewPane = (
    <div className="space-y-5">
      {previewHead}
      <ArticlePreview p={pv} device={device} theme={pvTheme} reader={reader} />
    </div>
  );

  return (
    <>
      {topBar}
      {view === "write" && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          {form}
          {aside}
        </div>
      )}
      {view === "split" && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="min-w-0 space-y-6">
            {form}
            {aside}
          </div>
          {/* Dar ekranda yan yana sığmaz: önizleme "Önizleme" sekmesinde ya da aşağıdaki düğmeyle açılır. */}
          <div className="hidden min-w-0 xl:block">
            <section aria-label="Canlı önizleme" className="sticky top-[92px] flex max-h-[calc(100vh-108px)] flex-col overflow-hidden rounded-xl border border-line bg-bg-2">
              <div className="space-y-3 border-b border-line px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-[15.5px] font-semibold">
                    <Eye aria-hidden className="h-[18px] w-[18px] text-accent" />
                    Canlı önizleme
                    <span className="font-normal text-muted">· okurun göreceği hâli</span>
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 text-[14px] text-fg-3">
                    <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                    Yazdığım yeri takip et
                  </label>
                </div>
                <PreviewControls device={device} setDevice={setDevice} theme={pvTheme} setTheme={setPvTheme} reader={reader} setReader={setReader} showReader={s.isPremium} />
              </div>
              <div ref={pvScroll} className="min-h-0 flex-1 overflow-y-auto bg-bg-3/60 p-3">
                <ArticlePreview p={pv} device={device} theme={pvTheme} reader={reader} />
              </div>
            </section>
          </div>
          <button
            type="button"
            onClick={() => setView("preview")}
            className={`${btn.primary} fixed bottom-5 end-5 z-30 shadow-lg xl:hidden`}
          >
            <Eye aria-hidden className="h-[18px] w-[18px]" />
            Önizle
          </button>
        </div>
      )}
      {view === "preview" && (
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]">
          {previewPane}
          <div className={box}>
            <SearchSocialPreview p={pv} />
          </div>
        </div>
      )}

      <MediaPicker open={!!picker} onClose={() => setPicker(null)} onPick={(m) => picker?.(m)} library={library} />
    </>
  );
}
