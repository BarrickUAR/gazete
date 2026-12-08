"use client";
// Giriş, kayıt, şifremi unuttum, yeni şifre formları. Kimlik doğrulama tarayıcıda Supabase Auth ile yapılır
// (PKCE; dönüş /api/auth/callback). Rol ASLA istemciden gelmez: app_metadata yalnız sunucuda yazılır.
import { useEffect, useId, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getAuthDict } from "@/i18n/auth-dict";
import { getDict } from "@/i18n/dict";
import { href, withQuery } from "@/i18n/routes";
import { browserClient } from "@/lib/supabase/browser";
import { A } from "@/components/a";
import { FieldError, useValidator, type Validator } from "./form-kit";
import { Req } from "./forms";

const field = "w-full border border-line-2 bg-bg px-4 py-3 font-ui text-[15px] text-fg placeholder:text-muted focus:border-fg focus:outline-none";
const btn = "w-full bg-invert px-5 py-3.5 font-label text-[13px] font-semibold uppercase tracking-[0.1em] text-invert-fg transition-opacity duration-150 hover:opacity-90 disabled:opacity-50";
const ghost = "w-full border border-line-2 px-5 py-3 font-ui text-[14px] text-fg-2 transition-colors duration-150 hover:border-fg hover:text-fg disabled:opacity-50";
const lbl = "mb-1.5 block font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-muted";
const link = "font-semibold text-fg underline underline-offset-4 hover:text-accent";

/** Google sağlayıcısı Supabase panelinde açılınca NEXT_PUBLIC_AUTH_GOOGLE=1 yapılır; yoksa düğme hiç görünmez. */
export const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1";

/** Yalnızca site içi göreli yollar (açık yönlendirme yok). */
export function safeNext(v: string | null | undefined, fallback: string) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}

function callbackUrl(next: string) {
  return `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(next)}`;
}

type Msg = { ok: boolean; text: string } | null;

function errorText(lang: Locale, e: { code?: string; status?: number } | null) {
  const a = getAuthDict(lang);
  const code = e?.code ?? "";
  if (code === "invalid_credentials") return a.errInvalid;
  if (code === "email_not_confirmed") return a.errUnconfirmed;
  if (code === "user_already_exists" || code === "email_exists") return a.errExists;
  if (code === "weak_password") return a.errWeak;
  if (code === "email_address_invalid" || code === "validation_failed") return a.errEmail;
  if (code.includes("rate_limit") || e?.status === 429) return a.errRate;
  if (code === "email_address_not_authorized" || code === "unexpected_failure" || (e?.status ?? 0) >= 500) return a.errMail;
  return a.errGeneric;
}

function Note({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p role={msg.ok ? "status" : "alert"} className={`border px-4 py-3 font-ui text-[14px] leading-[1.5] ${msg.ok ? "border-line-2 text-fg-2" : "border-accent text-accent"}`}>
      {msg.text}
    </p>
  );
}

function Unavailable({ lang }: { lang: Locale }) {
  return <p className="border border-line-2 p-5 font-ui text-[15px] text-fg-3">{getDict(lang).auth.unavailable}</p>;
}

/** Şifre alanı: göster/gizle düğmesiyle. */
function PasswordInput({ lang, v, name, autoComplete, label, onChange, minLength = 8, rule }: { lang: Locale; v: Validator; name: string; autoComplete: string; label: string; onChange?: (v: string) => void; minLength?: number; rule?: (v: string) => string | null }) {
  const a = getAuthDict(lang);
  const [show, setShow] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={lbl}>
        {label}
        <Req />
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          required
          minLength={minLength}
          maxLength={128}
          autoComplete={autoComplete}
          onChange={(e) => {
            // Ek kural (güçlü şifre, eşleşme): tarayıcının özel geçerlilik mesajı olarak işlenir.
            e.target.setCustomValidity((e.target.value && rule?.(e.target.value)) || "");
            onChange?.(e.target.value);
          }}
          className={`${field} pe-20`}
          {...v.a11y(name)}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          aria-controls={id}
          className="absolute inset-y-0 end-0 px-4 font-label text-[11px] font-semibold uppercase tracking-[0.1em] text-muted hover:text-fg"
        >
          {show ? a.hide : a.show}
        </button>
      </div>
      <FieldError v={v} name={name} />
    </div>
  );
}

/** 0-3 arası basit güç puanı (uzunluk + karakter çeşitliliği). */
function strength(pw: string) {
  if (pw.length < 8) return 0;
  let s = 0;
  if (pw.length >= 12) s++;
  if (/\p{L}/u.test(pw) && /\d/.test(pw)) s++;
  if (/[^\p{L}\d]/u.test(pw) || (/\p{Lu}/u.test(pw) && /\p{Ll}/u.test(pw))) s++;
  return s;
}
const validPw = (pw: string) => pw.length >= 8 && /\p{L}/u.test(pw) && /\d/.test(pw);

function Strength({ lang, pw }: { lang: Locale; pw: string }) {
  const a = getAuthDict(lang);
  const s = strength(pw);
  const tone = s >= 3 ? "bg-fg" : s === 2 ? "bg-fg-3" : "bg-accent";
  return (
    <div className="mt-2" aria-live="polite">
      <div className="grid grid-cols-4 gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1 ${pw && i <= s ? tone : "bg-line-2"}`} />
        ))}
      </div>
      <p className="mt-1.5 font-ui text-[12.5px] text-muted">{pw ? a.strength[s] : a.pwRule}</p>
    </div>
  );
}

function GoogleButton({ lang, next, disabled, onError }: { lang: Locale; next: string; disabled?: boolean; onError: (m: Msg) => void }) {
  const a = getAuthDict(lang);
  const [busy, setBusy] = useState(false);
  if (!GOOGLE_ENABLED) return null;
  return (
    <>
      <button
        type="button"
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          const { error } = await browserClient()!.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: callbackUrl(next), queryParams: { prompt: "select_account" } },
          });
          // Başarılıysa tarayıcı Google'a yönlenir; buraya yalnız hata durumunda düşülür.
          if (error) {
            setBusy(false);
            onError({ ok: false, text: a.errOauth });
          }
        }}
        className="flex w-full items-center justify-center gap-3 border border-line-2 bg-bg px-5 py-3 font-ui text-[15px] font-medium text-fg transition-colors duration-150 hover:border-fg disabled:opacity-50"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {a.google}
      </button>
      <div className="flex items-center gap-4 py-1 font-label text-[11px] font-semibold uppercase tracking-[0.14em] text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line-2" />
        {a.or}
        <span className="h-px flex-1 bg-line-2" />
      </div>
    </>
  );
}

/** Geri sayımlı "yeniden gönder" düğmesi (e-posta kotasını korur). */
function ResendButton({ lang, email }: { lang: Locale; email: string }) {
  const a = getAuthDict(lang);
  const [left, setLeft] = useState(60);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={left > 0}
        onClick={async () => {
          const { error } = await browserClient()!.auth.resend({ type: "signup", email, options: { emailRedirectTo: callbackUrl(href(lang, "account")) } });
          setMsg(error ? { ok: false, text: errorText(lang, error) } : { ok: true, text: a.resent });
          setLeft(60);
        }}
        className={ghost}
      >
        {left > 0 ? a.resendIn(left) : a.resend}
      </button>
      <Note msg={msg} />
    </div>
  );
}

const CALLBACK_ERRORS: Record<string, "errLink" | "errOauth"> = { link: "errLink", oauth: "errOauth", "1": "errLink" };

export function LoginForm({ lang, next, error }: { lang: Locale; next?: string; error?: string }) {
  const d = getDict(lang).auth;
  const a = getAuthDict(lang);
  const sb = browserClient();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(error ? { ok: false, text: a[CALLBACK_ERRORS[error] ?? "errLink"] } : null);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const v = useValidator(lang);
  const to = safeNext(next, href(lang, "account"));

  if (!sb) return <Unavailable lang={lang} />;

  async function onPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    setBusy(true);
    setMsg(null);
    setUnconfirmed(null);
    const { error } = await sb!.auth.signInWithPassword({ email, password: String(f.get("password")) });
    if (error) {
      setBusy(false);
      if (error.code === "email_not_confirmed") setUnconfirmed(email);
      return setMsg({ ok: false, text: errorText(lang, error) });
    }
    // Tam sayfa yükleme: sunucu bileşenleri yeni oturum çerezini görsün.
    window.location.assign(to);
  }

  async function onMagic(e: React.MouseEvent<HTMLButtonElement>) {
    const input = e.currentTarget.form!.querySelector<HTMLInputElement>("input[name=email]")!;
    // Bağlantı için yalnız e-posta gerekir: şifre alanı burada denetlenmez.
    const pw = e.currentTarget.form!.querySelector<HTMLInputElement>("input[name=password]");
    pw?.removeAttribute("required");
    const ok = v.check(e.currentTarget.form!);
    pw?.setAttribute("required", "");
    if (!ok) return;
    setBusy(true);
    setMsg(null);
    const { error } = await sb!.auth.signInWithOtp({ email: input.value.trim(), options: { emailRedirectTo: callbackUrl(to), shouldCreateUser: false } });
    setBusy(false);
    // Hesap yoksa da aynı mesaj: e-posta adresinin kayıtlı olup olmadığı dışarı sızmasın.
    setMsg(error?.status === 429 ? { ok: false, text: a.errRate } : { ok: true, text: d.magicSent });
  }

  return (
    <div className="space-y-4">
      <GoogleButton lang={lang} next={to} disabled={busy} onError={setMsg} />
      <form {...v.form} onSubmit={v.guard(onPassword)} className="space-y-4">
        <div>
          <label className="block">
            <span className={lbl}>{d.email}<Req /></span>
            <input name="email" type="email" required autoComplete="email" inputMode="email" spellCheck={false} maxLength={254} className={field} {...v.a11y("email")} />
          </label>
          <FieldError v={v} name="email" />
        </div>
        <PasswordInput lang={lang} v={v} name="password" autoComplete="current-password" label={d.password} minLength={6} />
        <div className="flex justify-end">
          <A href={withQuery(href(lang, "forgot"), { next })} className="font-ui text-[13.5px] text-fg-3 underline underline-offset-4 hover:text-fg">
            {a.forgot}
          </A>
        </div>
        <button className={btn} disabled={busy} aria-busy={busy || undefined}>
          {busy ? "…" : d.login}
        </button>
        <Note msg={msg} />
        {unconfirmed && <ResendButton lang={lang} email={unconfirmed} />}
        <div className="border-t border-line pt-4">
          <button type="button" onClick={onMagic} disabled={busy} className={ghost}>
            {d.magic}
          </button>
          <p className="mt-2 font-ui text-[12.5px] text-muted">{a.magicHint}</p>
        </div>
        <p className="pt-2 font-ui text-[14px] text-fg-3">
          {d.noAccount}{" "}
          <A href={withQuery(href(lang, "register"), { next })} className={link}>
            {d.register}
          </A>
        </p>
      </form>
    </div>
  );
}

export function RegisterForm({ lang, next }: { lang: Locale; next?: string }) {
  const d = getDict(lang).auth;
  const a = getAuthDict(lang);
  const sb = browserClient();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [pw, setPw] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const v = useValidator(lang);
  const to = safeNext(next, href(lang, "subscribe"));

  if (!sb) return <Unavailable lang={lang} />;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    if (!validPw(password)) return setMsg({ ok: false, text: a.errWeak });
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const { data, error } = await sb!.auth.signUp({
      email,
      password,
      // display_name/locale kullanıcı verisidir; rol ASLA buradan gelmez (app_metadata yalnız sunucuda).
      options: { data: { display_name: String(f.get("name")).trim().slice(0, 120), locale: lang }, emailRedirectTo: callbackUrl(to) },
    });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: errorText(lang, error) });
    // E-posta doğrulaması açıkken kayıtlı adres için Supabase hata vermez; kimliği boş kullanıcı döner.
    if (data.user?.identities?.length === 0) return setMsg({ ok: false, text: a.errExists });
    if (data.session) return window.location.assign(to);
    setSentTo(email);
  }

  if (sentTo)
    return (
      <div className="space-y-5 border border-line-2 p-6">
        <p className="font-display text-[26px] leading-[1.1] text-head">{a.checkInbox}</p>
        <p className="font-ui text-[15px] leading-[1.6] text-fg-2">{a.checkInboxText(sentTo)}</p>
        <ResendButton lang={lang} email={sentTo} />
        <A href={withQuery(href(lang, "login"), { next })} className={`${link} inline-block font-ui text-[14px]`}>
          {a.backToLogin}
        </A>
      </div>
    );

  return (
    <div className="space-y-4">
      <GoogleButton lang={lang} next={to} disabled={busy} onError={setMsg} />
      <form {...v.form} onSubmit={v.guard(onSubmit)} className="space-y-4">
        <div>
          <label className="block">
            <span className={lbl}>{d.name}<Req /></span>
            <input name="name" required minLength={2} maxLength={120} autoComplete="name" className={field} {...v.a11y("name")} />
          </label>
          <FieldError v={v} name="name" />
        </div>
        <div>
          <label className="block">
            <span className={lbl}>{d.email}<Req /></span>
            <input name="email" type="email" required autoComplete="email" inputMode="email" spellCheck={false} maxLength={254} className={field} {...v.a11y("email")} />
          </label>
          <FieldError v={v} name="email" />
        </div>
        <div>
          <PasswordInput lang={lang} v={v} name="password" autoComplete="new-password" label={d.password} onChange={setPw} rule={(x) => (validPw(x) ? null : a.errWeak)} />
          <Strength lang={lang} pw={pw} />
        </div>
        <div>
          <label className="flex items-start gap-3 font-ui text-[13.5px] leading-[1.5] text-fg-3">
            <input type="checkbox" name="terms" required className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]" {...v.a11y("terms")} />
            <span>{a.acceptTerms}</span>
          </label>
          <FieldError v={v} name="terms" />
        </div>
        <button className={btn} disabled={busy} aria-busy={busy || undefined}>
          {busy ? "…" : d.register}
        </button>
        <Note msg={msg} />
        <p className="font-ui text-[12.5px] leading-[1.5] text-muted">{a.terms}</p>
        <p className="pt-1 font-ui text-[14px] text-fg-3">
          {d.haveAccount}{" "}
          <A href={withQuery(href(lang, "login"), { next })} className={link}>
            {d.login}
          </A>
        </p>
      </form>
    </div>
  );
}

export function ForgotForm({ lang, next }: { lang: Locale; next?: string }) {
  const d = getDict(lang).auth;
  const a = getAuthDict(lang);
  const sb = browserClient();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const v = useValidator(lang);
  if (!sb) return <Unavailable lang={lang} />;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setBusy(true);
    const after = withQuery(href(lang, "newPassword"), { next: safeNext(next, "") || undefined });
    const { error } = await sb!.auth.resetPasswordForEmail(email, { redirectTo: callbackUrl(after) });
    setBusy(false);
    // Hesap olsun olmasın aynı yanıt (kayıtlı e-posta tespiti engellenir); yalnız hız sınırı ayrıca söylenir.
    setMsg(error?.status === 429 ? { ok: false, text: a.errRate } : { ok: true, text: a.forgotSent });
  }

  return (
    <form {...v.form} onSubmit={v.guard(onSubmit)} className="space-y-4">
      <div>
        <label className="block">
          <span className={lbl}>{d.email}<Req /></span>
          <input name="email" type="email" required autoComplete="email" inputMode="email" spellCheck={false} maxLength={254} className={field} {...v.a11y("email")} />
        </label>
        <FieldError v={v} name="email" />
      </div>
      <button className={btn} disabled={busy || msg?.ok}>
        {a.forgotSend}
      </button>
      <Note msg={msg} />
      <A href={withQuery(href(lang, "login"), { next })} className={`${link} inline-block font-ui text-[14px]`}>
        {a.backToLogin}
      </A>
    </form>
  );
}

export function NewPasswordForm({ lang, next }: { lang: Locale; next?: string }) {
  const a = getAuthDict(lang);
  const sb = browserClient();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [pw, setPw] = useState("");
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const v = useValidator(lang);

  useEffect(() => {
    sb?.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)));
  }, [sb]);

  if (!sb) return <Unavailable lang={lang} />;
  if (hasSession === null) return <div className="h-48" aria-busy />;
  if (!hasSession)
    return (
      <div className="space-y-4 border border-line-2 p-6">
        <p className="font-ui text-[15px] leading-[1.6] text-fg-2">{a.noSession}</p>
        <A href={href(lang, "forgot")} className={`${btn} inline-block text-center`}>
          {a.requestAgain}
        </A>
      </div>
    );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const p1 = String(f.get("password"));
    if (!validPw(p1)) return setMsg({ ok: false, text: a.errWeak });
    if (p1 !== String(f.get("password2"))) return setMsg({ ok: false, text: a.errMismatch });
    setBusy(true);
    setMsg(null);
    const { error } = await sb!.auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: errorText(lang, error) });
    window.location.assign(withQuery(safeNext(next, href(lang, "account")), { sifre: "ok" }));
  }

  return (
    <form {...v.form} onSubmit={v.guard(onSubmit)} className="space-y-4">
      <div>
        <PasswordInput lang={lang} v={v} name="password" autoComplete="new-password" label={a.newPw} onChange={setPw} rule={(x) => (validPw(x) ? null : a.errWeak)} />
        <Strength lang={lang} pw={pw} />
      </div>
      <PasswordInput lang={lang} v={v} name="password2" autoComplete="new-password" label={a.newPw2} rule={(x) => (x === pw ? null : a.errMismatch)} />
      <button className={btn} disabled={busy} aria-busy={busy || undefined}>
        {busy ? "…" : a.savePw}
      </button>
      <Note msg={msg} />
    </form>
  );
}

export function LogoutButton({ lang, className }: { lang: Locale; className?: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        await browserClient()?.auth.signOut();
        window.location.assign(href(lang));
      }}
      className={className ?? "border border-line-2 px-4 py-2.5 font-label text-[12px] font-semibold uppercase tracking-[0.1em] text-fg-2 hover:border-fg hover:text-fg"}
    >
      {getDict(lang).nav.logout}
    </button>
  );
}
