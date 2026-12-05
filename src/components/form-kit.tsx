"use client";
// Ortak form altyapısı: tarayıcının (kendi dilindeki) baloncuk uyarıları yerine alanın altında, sitenin dilinde
// doğrulama mesajı; ilk hatalı alana odak; gönderim sürerken çift tıklama engeli.
// Bu yalnız kullanıcı kolaylığıdır: asıl doğrulama her zaman sunucuda (zod) yapılır.
import { useCallback, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { Locale } from "@/i18n/config";

type Ctl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isCtl = (el: EventTarget | null): el is Ctl => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;

const M = {
  tr: {
    required: "Bu alan zorunlu.",
    check: "Devam etmek için onaylayın.",
    choose: "Bir seçim yapın.",
    email: "Geçerli bir e-posta adresi girin (ör. ad@alanadi.com).",
    url: "Geçerli bir adres girin (https:// ile başlamalı).",
    short: (n: number, c: number) => `En az ${n} karakter olmalı (şu an ${c}).`,
    long: (n: number) => `En fazla ${n} karakter olabilir.`,
    min: (n: string) => `En az ${n} olmalı.`,
    max: (n: string) => `En fazla ${n} olabilir.`,
    step: "Geçersiz değer.",
    number: "Bir sayı girin.",
    pattern: "Biçim geçersiz.",
    server: "Bu alanı kontrol edin.",
    summary: (n: number) => (n === 1 ? "1 alanı düzeltin:" : `${n} alanı düzeltin:`),
  },
  en: {
    required: "This field is required.",
    check: "Please tick this box to continue.",
    choose: "Please choose an option.",
    email: "Enter a valid email address (e.g. name@domain.com).",
    url: "Enter a valid address (starting with https://).",
    short: (n: number, c: number) => `Must be at least ${n} characters (currently ${c}).`,
    long: (n: number) => `Must be at most ${n} characters.`,
    min: (n: string) => `Must be at least ${n}.`,
    max: (n: string) => `Must be at most ${n}.`,
    step: "Invalid value.",
    number: "Enter a number.",
    pattern: "Invalid format.",
    server: "Please check this field.",
    summary: (n: number) => (n === 1 ? "Fix 1 field:" : `Fix ${n} fields:`),
  },
  ar: {
    required: "هذا الحقل مطلوب.",
    check: "يرجى التأشير للمتابعة.",
    choose: "يرجى اختيار خيار.",
    email: "أدخل بريدًا إلكترونيًا صالحًا (مثل name@domain.com).",
    url: "أدخل عنوانًا صالحًا (يبدأ بـ https://).",
    short: (n: number, c: number) => `يجب ألا يقل عن ${n} حرفًا (حاليًا ${c}).`,
    long: (n: number) => `يجب ألا يزيد عن ${n} حرفًا.`,
    min: (n: string) => `يجب ألا يقل عن ${n}.`,
    max: (n: string) => `يجب ألا يزيد عن ${n}.`,
    step: "قيمة غير صالحة.",
    number: "أدخل رقمًا.",
    pattern: "صيغة غير صالحة.",
    server: "يرجى التحقق من هذا الحقل.",
    summary: (n: number) => `صحّح ${n} حقول:`,
  },
} as const;

/** Tek alanın mesajı (geçerliyse null). Yalnız boşluktan oluşan değer "boş" sayılır; uzunluk kırpılmış değere göre. */
export function messageFor(el: Ctl, lang: Locale): string | null {
  const m = M[lang];
  if (el.disabled || el.type === "hidden" || el.type === "submit" || el.type === "button") return null;
  const isText = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ["text", "email", "url", "search", "tel", "password", ""].includes(el.type));
  const raw = el.value;
  const val = isText && el.type !== "password" ? raw.trim() : raw;
  if (el.required) {
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      if (el.type === "checkbox" && !el.checked) return m.check;
      if (el.type === "radio" && el.form && !el.form.querySelector(`input[type="radio"][name="${CSS.escape(el.name)}"]:checked`)) return m.choose;
    } else if (el instanceof HTMLSelectElement && !el.value) return m.choose;
    else if (el instanceof HTMLInputElement && el.type === "file" && !el.files?.length) return m.choose;
    else if (!val) return m.required;
  }
  if (!val) return null;
  if (isText) {
    const min = Number(el.getAttribute("minlength") ?? 0);
    const max = Number(el.getAttribute("maxlength") ?? 0);
    if (min && val.length < min) return m.short(min, val.length);
    if (max && val.length > max) return m.long(max);
  }
  const v = el.validity;
  if (v.typeMismatch) return el.type === "url" ? m.url : el.type === "email" ? m.email : m.pattern;
  // Tarayıcının e-posta kuralı "a@b" kabul eder; alan adı uzantısını da iste.
  if (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) return m.email;
  if (el.type === "url" && !/^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(val)) return m.url;
  if (v.patternMismatch) return el.dataset.msg ?? m.pattern;
  if (v.badInput) return m.number;
  if (v.rangeUnderflow) return m.min(el.getAttribute("min") ?? "");
  if (v.rangeOverflow) return m.max(el.getAttribute("max") ?? "");
  if (v.stepMismatch) return m.step;
  if (v.customError) return el.validationMessage;
  return null;
}

function controls(form: HTMLFormElement) {
  return Array.from(form.elements).filter(isCtl);
}

export type Validator = ReturnType<typeof useValidator>;

/**
 * Bir forma bağlanır: `<form {...v.form} onSubmit={v.guard(handler)}>`. Alan: `<input name="x" {...v.a11y("x")} />` + `<FieldError v={v} name="x" />`.
 * Hata ilk gönderimde ya da alandan çıkınca gösterilir; yazarken düzelince anında kalkar.
 */
export function useValidator(lang: Locale) {
  const prefix = useId();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const touched = useRef(new Set<string>());

  const set = useCallback((name: string, msg: string | null) => {
    setErrors((e) => {
      if ((e[name] ?? null) === msg) return e;
      const n = { ...e };
      if (msg) n[name] = msg;
      else delete n[name];
      return n;
    });
  }, []);

  const check = useCallback(
    (form: HTMLFormElement) => {
      const next: Record<string, string> = {};
      let first: Ctl | null = null;
      for (const el of controls(form)) {
        if (!el.name || next[el.name]) continue;
        const msg = messageFor(el, lang);
        if (msg) {
          next[el.name] = msg;
          first ??= el;
        }
        touched.current.add(el.name);
      }
      setErrors(next);
      if (first) {
        first.focus({ preventScroll: true });
        first.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      return !first;
    },
    [lang],
  );

  const guard = useCallback(
    <E extends FormEvent<HTMLFormElement>>(handler?: (e: E) => unknown) =>
      (e: E) => {
        if (!check(e.currentTarget)) {
          e.preventDefault();
          return;
        }
        return handler?.(e);
      },
    [check],
  );

  const form = {
    noValidate: true,
    onBlur: (e: React.FocusEvent<HTMLFormElement>) => {
      const el = e.target;
      if (!isCtl(el) || !el.name) return;
      // Boş alandan sadece geçip gitmek hata göstermez; bir şey yazıldıysa ya da daha önce gönderildiyse gösterir.
      if (!el.value && !touched.current.has(el.name)) return;
      touched.current.add(el.name);
      set(el.name, messageFor(el, lang));
    },
    onInput: (e: React.FormEvent<HTMLFormElement>) => {
      const el = e.target;
      if (!isCtl(el) || !el.name || !touched.current.has(el.name)) return;
      set(el.name, messageFor(el, lang));
    },
    onChange: (e: React.FormEvent<HTMLFormElement>) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio" || el.type === "file") && el.name) set(el.name, messageFor(el, lang));
      if (el instanceof HTMLSelectElement && el.name && touched.current.has(el.name)) set(el.name, messageFor(el, lang));
    },
  };

  return {
    errors,
    form,
    guard,
    check,
    /** Sunucunun reddettiği alanları işaretler (zod yolu = alan adı). */
    serverFields: useCallback(
      (fields: string[] | undefined) => {
        if (!fields?.length) return;
        setErrors((e) => {
          const n = { ...e };
          for (const f of fields) n[f] ??= M[lang].server;
          return n;
        });
      },
      [lang],
    ),
    clear: useCallback(() => setErrors({}), []),
    id: (name: string) => `${prefix}-${name}-err`,
    a11y: (name: string) => (errors[name] ? { "aria-invalid": true as const, "aria-describedby": `${prefix}-${name}-err` } : {}),
  };
}

export function FieldError({ v, name, className = "" }: { v: Validator; name: string; className?: string }) {
  const msg = v.errors[name];
  if (!msg) return null;
  return (
    <p id={v.id(name)} role="alert" className={`mt-1.5 font-ui text-[13px] leading-[1.4] text-accent ${className}`}>
      {msg}
    </p>
  );
}

/** Karakter sayacı: sınıra yaklaşınca görünür. */
export function Counter({ value, max, className = "" }: { value: string; max: number; className?: string }) {
  const n = value.trim().length;
  if (n < max * 0.8) return null;
  return <span className={`font-ui text-[12px] tabular-nums ${n > max ? "text-accent" : "text-muted"} ${className}`}>{n}/{max}</span>;
}

/* ───────── Yönetim (sunucu bileşeni) formları için sarmalayıcı ───────── */

function Pending({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  // Gönderim sürerken tüm alanlar/düğmeler kilitli: çift gönderim olmaz. FormData gönderim anında alınmış olur.
  return (
    <fieldset disabled={pending} aria-busy={pending || undefined} className="contents">
      {children}
    </fieldset>
  );
}

/**
 * Sunucu aksiyonlu yönetim formları: istemci doğrulaması (Türkçe özet + alan çerçevesi), isteğe bağlı onay sorusu,
 * gönderim sırasında kilit. Alanların kendisi sunucu bileşeninden gelir.
 */
export function VForm({
  action,
  children,
  className,
  id,
  confirm,
  lang = "tr",
  summary = true,
}: {
  action: (fd: FormData) => void | Promise<void>;
  children: ReactNode;
  className?: string;
  id?: string;
  confirm?: string;
  lang?: Locale;
  summary?: boolean;
}) {
  const [list, setList] = useState<{ label: string; msg: string; el: Ctl }[]>([]);
  const label = (el: Ctl) => {
    const l = el.labels?.[0]?.querySelector("[data-label]")?.textContent ?? el.labels?.[0]?.textContent ?? el.getAttribute("aria-label") ?? el.name;
    return l.replace(/\s+/g, " ").trim().slice(0, 60);
  };
  const scan = (form: HTMLFormElement) => {
    const out: { label: string; msg: string; el: Ctl }[] = [];
    const seen = new Set<string>();
    for (const el of controls(form)) {
      const msg = messageFor(el, lang);
      if (msg) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
      if (msg && !seen.has(el.name)) {
        seen.add(el.name);
        out.push({ label: label(el), msg, el });
      }
    }
    return out;
  };
  return (
    <form
      id={id}
      action={action}
      noValidate
      className={className}
      onSubmit={(e) => {
        const bad = scan(e.currentTarget);
        setList(bad);
        if (bad.length) {
          e.preventDefault();
          bad[0].el.focus();
          return;
        }
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      onInput={(e) => {
        const el = e.target;
        if (isCtl(el) && el.getAttribute("aria-invalid") === "true") {
          if (!messageFor(el, lang)) {
            el.removeAttribute("aria-invalid");
            setList((l) => l.filter((x) => x.el !== el));
          }
        }
      }}
    >
      {summary && list.length > 0 && (
        <div role="alert" className="mb-3 rounded-md border border-[#e7b4b4] bg-[#fdf2f2] px-3.5 py-2.5 text-[13.5px] text-[#a42828]">
          <p className="font-medium">{M[lang].summary(list.length)}</p>
          <ul className="mt-1 list-disc ps-5">
            {list.map((x) => (
              <li key={x.el.name}>
                <button type="button" className="underline-offset-2 hover:underline" onClick={() => x.el.focus()}>
                  {x.label ? `${x.label}: ` : ""}
                  {x.msg}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Pending>{children}</Pending>
    </form>
  );
}

/** Gönder düğmesi: gönderim sürerken "…" ve kilit. Bir <form> içinde kullanılır. */
export function SubmitButton({ children, pendingText, className, name, value }: { children: ReactNode; pendingText?: ReactNode; className?: string; name?: string; value?: string }) {
  const { pending, data } = useFormStatus();
  // Aynı formda birden çok düğme varsa yalnız basılanın metni değişir.
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-busy={mine || undefined} className={className}>
      {mine ? (pendingText ?? children) : children}
    </button>
  );
}

/**
 * Sunucu aksiyonunu formun kendi sıfırlamasına bırakmadan çalıştırır: sunucu reddederse yazılanlar kaybolmaz,
 * reddedilen alanlar işaretlenir. `action(prev, fd)` imzası (useActionState ile aynı).
 */
export function useServerForm<S extends { ok: boolean; fields?: string[] } | null>(action: (prev: S, fd: FormData) => Promise<S>, v: Validator) {
  const [st, setSt] = useState<S | null>(null);
  const [pending, start] = useTransition();
  const onSubmit = v.guard((e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await action(null as S, fd);
      setSt(r);
      if (r && !r.ok) v.serverFields(r.fields);
    });
  });
  return { st, pending, onSubmit };
}
