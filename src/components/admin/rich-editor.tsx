"use client";
// Tiptap zengin metin düzenleyici. Çıktı: ProseMirror JSON (sitede RichText ile güvenli çizilir).
// Büyük, etiketli araç çubuğu (yaşça büyük ve teknik olmayan kullanıcı için), bağlantı kutusu (tarayıcı
// penceresi değil), Markdown tarzı kısayollar (## başlık, **kalın**, > alıntı, - liste) ve kelime sayacı.
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  CircleHelp,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import type { RichDoc } from "@/lib/types";

function Btn({ on, active, Icon, title, text, disabled }: { on: () => void; active?: boolean; Icon: LucideIcon; title: string; text?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      className={`inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[14.5px] font-medium transition-colors duration-150 disabled:opacity-35 ${
        active ? "bg-fg text-bg" : "text-fg-2 hover:bg-bg-3 hover:text-fg"
      }`}
    >
      <Icon aria-hidden className="h-[18px] w-[18px]" strokeWidth={2} />
      {text && <span className="hidden 2xl:inline">{text}</span>}
    </button>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-6 w-px bg-line-2" />;

const HELP: [string, string][] = [
  ["## + boşluk", "Ara başlık"],
  ["### + boşluk", "Alt başlık"],
  ["**metin**", "Kalın"],
  ["*metin*", "İtalik"],
  ["> + boşluk", "Alıntı"],
  ["- + boşluk", "Madde listesi"],
  ["1. + boşluk", "Numaralı liste"],
  ["---", "Ayırıcı çizgi"],
  ["Ctrl + B / I / U", "Kalın / italik / altı çizili"],
  ["Ctrl + K", "Bağlantı ekle"],
  ["Ctrl + Z / Y", "Geri al / yinele"],
  ["Shift + Enter", "Aynı paragrafta alt satır"],
  ["Ctrl + S", "Kaydet"],
];

function LinkBar({ ed, onClose }: { ed: Editor; onClose: () => void }) {
  const [url, setUrl] = useState<string>((ed.getAttributes("link").href as string | undefined) ?? "https://");
  const [err, setErr] = useState<string | null>(null);
  const apply = () => {
    const v = url.trim();
    if (!v || v === "https://") {
      ed.chain().focus().extendMarkRange("link").unsetLink().run();
      return onClose();
    }
    if (!/^(https?:\/\/[^\s.]+\.[^\s]+|\/[^\s]*|mailto:[^\s@]+@[^\s@]+)$/.test(v)) return setErr("Adres https:// ile başlamalı (ör. https://www.haberturk.com/...).");
    if (ed.state.selection.empty && !ed.isActive("link")) ed.chain().focus().insertContent({ type: "text", text: v, marks: [{ type: "link", attrs: { href: v } }] }).run();
    else ed.chain().focus().extendMarkRange("link").setLink({ href: v }).run();
    onClose();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-[#f0f6ff] px-3 py-2.5">
      <label htmlFor="rich-link" className="text-[14.5px] font-medium text-fg-2">
        Bağlantı adresi
      </label>
      <input
        id="rich-link"
        autoFocus
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setErr(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
          if (e.key === "Escape") onClose();
        }}
        dir="ltr"
        inputMode="url"
        className="min-w-0 flex-1 rounded-lg border border-line-2 bg-bg-2 px-3 py-2 text-[15px] focus:border-accent focus:outline-none"
        aria-invalid={!!err}
        aria-describedby={err ? "rich-link-err" : undefined}
      />
      <button type="button" onClick={apply} className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-[15px] font-medium text-white">
        Uygula
      </button>
      {ed.isActive("link") && (
        <button
          type="button"
          onClick={() => {
            ed.chain().focus().extendMarkRange("link").unsetLink().run();
            onClose();
          }}
          className="inline-flex h-10 items-center rounded-lg border border-line-2 bg-bg-2 px-3.5 text-[15px]"
        >
          Kaldır
        </button>
      )}
      <button type="button" onClick={onClose} className="inline-flex h-10 items-center rounded-lg px-3 text-[15px] text-fg-3 hover:text-fg">
        Vazgeç
      </button>
      {err && (
        <p id="rich-link-err" className="basis-full text-[14px] text-[#a42828]">
          {err}
        </p>
      )}
    </div>
  );
}

function Toolbar({ ed, onImage, onLink }: { ed: Editor; onImage?: () => void; onLink: () => void }) {
  const st = useEditorState({
    editor: ed,
    selector: ({ editor: e }) => ({
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const block = st.h2 ? "h2" : st.h3 ? "h3" : "p";
  return (
    <div role="toolbar" aria-label="Biçimlendirme" className="flex flex-wrap items-center gap-0.5 border-b border-line bg-bg px-2 py-1.5">
      <label className="sr-only" htmlFor="blocktype">
        Paragraf türü
      </label>
      <select
        id="blocktype"
        value={block}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") ed.chain().focus().setParagraph().run();
          else ed.chain().focus().setHeading({ level: v === "h2" ? 2 : 3 }).run();
        }}
        className="h-10 rounded-lg border border-line-2 bg-bg-2 px-2.5 text-[15px] font-medium text-fg-2 focus:border-accent focus:outline-none"
      >
        <option value="p">Normal metin</option>
        <option value="h2">Ara başlık</option>
        <option value="h3">Alt başlık</option>
      </select>
      <Sep />
      <Btn title="Kalın (Ctrl+B)" Icon={Bold} on={() => ed.chain().focus().toggleBold().run()} active={st.bold} />
      <Btn title="İtalik (Ctrl+I)" Icon={Italic} on={() => ed.chain().focus().toggleItalic().run()} active={st.italic} />
      <Btn title="Altı çizili (Ctrl+U)" Icon={Underline} on={() => ed.chain().focus().toggleUnderline().run()} active={st.underline} />
      <Btn title="Üstü çizili" Icon={Strikethrough} on={() => ed.chain().focus().toggleStrike().run()} active={st.strike} />
      <Sep />
      <Btn title="Madde listesi" text="Liste" Icon={List} on={() => ed.chain().focus().toggleBulletList().run()} active={st.bullet} />
      <Btn title="Numaralı liste" Icon={ListOrdered} on={() => ed.chain().focus().toggleOrderedList().run()} active={st.ordered} />
      <Btn title="Alıntı" text="Alıntı" Icon={Quote} on={() => ed.chain().focus().toggleBlockquote().run()} active={st.quote} />
      <Btn title="Ayırıcı çizgi" Icon={Minus} on={() => ed.chain().focus().setHorizontalRule().run()} />
      <Sep />
      <Btn title="Bağlantı (Ctrl+K)" text="Bağlantı" Icon={Link2} on={onLink} active={st.link} />
      {onImage && <Btn title="Görsel ekle" text="Görsel" Icon={ImagePlus} on={onImage} />}
      <Btn title="Biçimi temizle" Icon={RemoveFormatting} on={() => ed.chain().focus().unsetAllMarks().clearNodes().run()} />
      <Sep />
      <Btn title="Geri al (Ctrl+Z)" Icon={Undo2} on={() => ed.chain().focus().undo().run()} disabled={!st.undo} />
      <Btn title="Yinele (Ctrl+Y)" Icon={Redo2} on={() => ed.chain().focus().redo().run()} disabled={!st.redo} />
    </div>
  );
}

function Stats({ ed }: { ed: Editor }) {
  const { words, chars } = useEditorState({
    editor: ed,
    selector: ({ editor: e }) => {
      const t = e.getText({ blockSeparator: " " }).trim();
      return { words: t ? t.split(/\s+/).length : 0, chars: t.length };
    },
  });
  return (
    <span className="tnum">
      {words.toLocaleString("tr-TR")} kelime · {chars.toLocaleString("tr-TR")} karakter · ~{Math.max(1, Math.round(words / 200))} dk okuma
    </span>
  );
}

export function RichEditor({
  value,
  onChange,
  placeholder,
  dir = "ltr",
  onPickImage,
  minHeight = 360,
}: {
  value: RichDoc | null | undefined;
  onChange: (d: RichDoc) => void;
  placeholder?: string;
  dir?: "ltr" | "rtl";
  /** Görsel seçici açar; seçilen görseli editöre ekler. */
  onPickImage?: (insert: (src: string, alt: string, title?: string) => void) => void;
  minHeight?: number;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const ed = useEditor({
    immediatelyRender: false,
    extensions: [
      // Sitedeki RichText kod bloğu çizmez → kapalı. Bağlantı ayrı yapılandırılır.
      StarterKit.configure({ heading: { levels: [2, 3] }, link: false, codeBlock: false, code: false }),
      Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"], HTMLAttributes: { rel: "noopener noreferrer nofollow" } }),
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: placeholder ?? "Yazmaya başlayın… (## ile ara başlık, > ile alıntı)" }),
    ],
    content: value?.content?.length ? value : undefined,
    editorProps: {
      attributes: { class: "prose-news px-5 py-4 sm:px-7 sm:py-6", dir, "aria-label": "Metin", spellcheck: "true" },
      handleKeyDown: (_v, e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          setLinkOpen(true);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getJSON() as RichDoc),
  });
  if (!ed) return <div style={{ minHeight: minHeight + 56 }} className="rounded-xl border border-line-2 bg-bg-2" />;
  return (
    <div
      className="rich rounded-xl border border-line-2 bg-bg-2 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15"
      style={{ ["--rich-min" as string]: `${minHeight}px` }}
    >
      <div className="sticky top-0 z-10 overflow-hidden rounded-t-xl">
        <Toolbar
          ed={ed}
          onLink={() => setLinkOpen((v) => !v)}
          onImage={onPickImage ? () => onPickImage((src, alt, title) => ed.chain().focus().setImage({ src, alt, title }).run()) : undefined}
        />
        {linkOpen && <LinkBar ed={ed} onClose={() => setLinkOpen(false)} />}
      </div>
      <EditorContent editor={ed} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-line bg-bg px-4 py-2 text-[14px] text-muted">
        <Stats ed={ed} />
        <button type="button" onClick={() => setHelp((v) => !v)} aria-expanded={help} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-fg-3 hover:text-fg">
          <CircleHelp aria-hidden className="h-4 w-4" /> Kısayollar
        </button>
        {help && (
          <dl className="grid basis-full grid-cols-1 gap-x-8 gap-y-1.5 border-t border-line pt-3 pb-1 sm:grid-cols-2">
            {HELP.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3">
                <dt>
                  <kbd className="rounded border border-line-2 bg-bg-2 px-1.5 py-0.5 font-mono text-[13px] text-fg-2">{k}</kbd>
                </dt>
                <dd className="text-fg-3">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
