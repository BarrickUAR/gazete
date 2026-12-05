"use client";
// Herkese açık formlar: bülten ve iletişim. İstemci doğrulaması form-kit ile (sitenin dilinde, alan altında);
// asıl doğrulama sunucuda (zod). Sunucu reddederse yazılanlar silinmez.
import { useId, useState } from "react";
import { sendContact, subscribeNewsletter, type FormState } from "@/app/actions/public";
import type { Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dict";
import { Counter, FieldError, useServerForm, useValidator } from "./form-kit";

const field = "w-full border border-line-2 bg-bg px-4 py-3 font-ui text-[15px] text-fg placeholder:text-muted focus:border-fg focus:outline-none";
const btn = "bg-invert px-5 py-3 font-label text-[13px] font-semibold uppercase tracking-[0.1em] text-invert-fg transition-opacity duration-150 hover:opacity-90 disabled:opacity-50";
const lbl = "mb-1.5 block font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-muted";

export function Honeypot() {
  return (
    <div aria-hidden className="absolute -start-[9999px] h-px w-px overflow-hidden">
      <label>
        Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function formError(lang: Locale, st: FormState, generic: string) {
  if (!st || st.ok) return null;
  if (st.error === "unavailable") return lang === "tr" ? "Bu özellik henüz etkin değil." : lang === "en" ? "This feature is not enabled yet." : "هذه الميزة غير مفعّلة بعد.";
  if (st.error === "rate") return lang === "tr" ? "Çok fazla deneme. Biraz sonra tekrar deneyin." : lang === "en" ? "Too many attempts. Please try again later." : "محاولات كثيرة. حاول لاحقًا.";
  if (st.error === "invalid") return lang === "tr" ? "İşaretli alanları kontrol edin." : lang === "en" ? "Please check the highlighted fields." : "يرجى التحقق من الحقول المحددة.";
  return generic;
}

export const Req = () => <span aria-hidden className="text-accent"> *</span>;

export function NewsletterForm({ lang }: { lang: Locale }) {
  const d = getDict(lang).newsletter;
  const v = useValidator(lang);
  const { st, pending, onSubmit } = useServerForm(subscribeNewsletter, v);
  const id = useId();
  if (st?.ok) return <p role="status" className="border border-line-2 px-4 py-3 font-ui text-[15px] text-fg">{d.ok}</p>;
  const err = formError(lang, st, d.error);
  return (
    <form {...v.form} onSubmit={onSubmit} className="relative">
      <Honeypot />
      <input type="hidden" name="locale" value={lang} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor={id}>{d.placeholder}</label>
          <input id={id} name="email" type="email" required maxLength={200} autoComplete="email" inputMode="email" spellCheck={false} placeholder={d.placeholder} className={field} {...v.a11y("email")} />
          <FieldError v={v} name="email" />
        </div>
        <button className={`${btn} shrink-0`} disabled={pending} aria-busy={pending || undefined}>
          {pending ? "…" : d.button}
        </button>
      </div>
      {err && st?.error !== "invalid" && <p role="alert" className="mt-2 font-ui text-[13px] text-accent">{err}</p>}
    </form>
  );
}

export function ContactForm({ lang }: { lang: Locale }) {
  const d = getDict(lang).contact;
  const v = useValidator(lang);
  const { st, pending, onSubmit } = useServerForm(sendContact, v);
  const [msg, setMsg] = useState("");
  if (st?.ok) return <p role="status" className="border border-line-2 px-5 py-4 font-ui text-[15px] text-fg">{d.sent}</p>;
  const err = formError(lang, st, d.error);
  return (
    <form {...v.form} onSubmit={onSubmit} className="relative grid gap-4 sm:grid-cols-2">
      <Honeypot />
      <label className="sm:col-span-2">
        <span className={lbl}>{d.kind}</span>
        <select name="kind" defaultValue="ihbar" required className={field}>
          {Object.entries(d.kinds).map(([k, val]) => (
            <option key={k} value={k}>{val}</option>
          ))}
        </select>
      </label>
      <div>
        <label>
          <span className={lbl}>{d.name}<Req /></span>
          <input name="name" required minLength={2} maxLength={120} autoComplete="name" className={field} {...v.a11y("name")} />
        </label>
        <FieldError v={v} name="name" />
      </div>
      <div>
        <label>
          <span className={lbl}>{d.email}<Req /></span>
          <input name="email" type="email" required maxLength={200} autoComplete="email" inputMode="email" spellCheck={false} className={field} {...v.a11y("email")} />
        </label>
        <FieldError v={v} name="email" />
      </div>
      <div className="sm:col-span-2">
        <label>
          <span className={`${lbl} flex items-baseline justify-between`}>
            <span>{d.message}<Req /></span>
            <Counter value={msg} max={5000} />
          </span>
          <textarea name="message" required minLength={10} maxLength={5000} rows={6} value={msg} onChange={(e) => setMsg(e.target.value)} className={field} {...v.a11y("message")} />
        </label>
        <FieldError v={v} name="message" />
      </div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button className={btn} disabled={pending} aria-busy={pending || undefined}>{pending ? "…" : d.send}</button>
        {err && <p role="alert" className="font-ui text-[13px] text-accent">{err}</p>}
      </div>
    </form>
  );
}
