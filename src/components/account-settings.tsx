"use client";
// Hesabım → Hesap ayarları: görünen ad, şifre değiştirme, giriş yöntemleri, tüm cihazlardan çıkış, hesabı silme.
import { useState } from "react";
import { deleteAccount, updateDisplayName } from "@/app/actions/account";
import { AvatarField } from "./avatar-field";
import { FieldError, useValidator } from "./form-kit";
import type { Locale } from "@/i18n/config";
import { getAuthDict } from "@/i18n/auth-dict";
import { href } from "@/i18n/routes";
import { browserClient } from "@/lib/supabase/browser";

const field = "w-full border border-line-2 bg-bg px-4 py-2.5 font-ui text-[15px] text-fg focus:border-fg focus:outline-none";
const lbl = "mb-1.5 block font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-muted";
const btn = "border border-line-2 px-4 py-2.5 font-label text-[12px] font-semibold uppercase tracking-[0.1em] text-fg-2 hover:border-fg hover:text-fg disabled:opacity-50";
const solid = "bg-invert px-4 py-2.5 font-label text-[12px] font-semibold uppercase tracking-[0.1em] text-invert-fg hover:opacity-90 disabled:opacity-50";

type Msg = { ok: boolean; text: string } | null;
function Note({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p role={msg.ok ? "status" : "alert"} className={`font-ui text-[14px] ${msg.ok ? "text-fg-2" : "text-accent"}`}>
      {msg.text}
    </p>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 border-b border-line py-6 md:grid-cols-[14rem_1fr]">
      <div>
        <p className="font-label text-[12px] font-semibold uppercase tracking-[0.12em] text-fg">{title}</p>
        {hint && <p className="mt-1.5 font-ui text-[13px] leading-[1.5] text-muted">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function AccountSettings({ lang, name, avatar, providers, isStaff }: { lang: Locale; name: string; avatar: string | null; providers: string[]; isStaff: boolean }) {
  const a = getAuthDict(lang);
  const hasPassword = providers.includes("email");

  const [nameMsg, setNameMsg] = useState<Msg>(null);
  const [pwMsg, setPwMsg] = useState<Msg>(null);
  const [delMsg, setDelMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");
  const [p1, setP1] = useState("");
  const vName = useValidator(lang);
  const vPw = useValidator(lang);
  const weak = (x: string) => x.length < 8 || !/\p{L}/u.test(x) || !/\d/.test(x);

  return (
    <section id="ayarlar" className="mt-16 scroll-mt-24">
      <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-accent">■ {a.settings}</p>
      <div className="mt-4 border-t-2 border-fg">
        <Row title={a.profile}>
          <AvatarField lang={lang} name={name} initial={avatar} />
          <form
            {...vName.form}
            className="flex max-w-xl flex-wrap items-start gap-3"
            onSubmit={vName.guard(async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy("name");
              const r = await updateDisplayName(String(new FormData(e.currentTarget).get("name")));
              setBusy(null);
              setNameMsg(r.ok ? { ok: true, text: a.saved } : { ok: false, text: a.errGeneric });
            })}
          >
            <div className="min-w-0 flex-1">
              <label>
                <span className={lbl}>{a.displayName}</span>
                <input name="name" defaultValue={name} required minLength={2} maxLength={120} autoComplete="name" className={field} {...vName.a11y("name")} />
              </label>
              <FieldError v={vName} name="name" />
            </div>
            <button className={`${solid} mt-[26px]`} disabled={busy === "name"} aria-busy={busy === "name" || undefined}>
              {busy === "name" ? "…" : a.save}
            </button>
            <div className="w-full">
              <Note msg={nameMsg} />
            </div>
          </form>
        </Row>

        <Row title={a.methods}>
          <ul className="space-y-2 font-ui text-[15px]">
            {[
              ["email", a.methodEmail],
              ["google", a.methodGoogle],
            ]
              .filter(([p]) => providers.includes(p))
              .map(([p, label]) => (
                <li key={p} className="flex items-center justify-between border border-line px-4 py-2.5">
                  <span>{label}</span>
                  <span className="font-label text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{a.connected}</span>
                </li>
              ))}
          </ul>
        </Row>

        {hasPassword && (
          <Row title={a.changePw} hint={a.pwRule}>
            <form
              {...vPw.form}
              className="grid max-w-xl gap-3 sm:grid-cols-2"
              onSubmit={vPw.guard(async (e) => {
                e.preventDefault();
                if (busy) return;
                const f = new FormData(e.currentTarget);
                const p1 = String(f.get("p1"));
                if (p1.length < 8 || !/\p{L}/u.test(p1) || !/\d/.test(p1)) return setPwMsg({ ok: false, text: a.errWeak });
                if (p1 !== String(f.get("p2"))) return setPwMsg({ ok: false, text: a.errMismatch });
                setBusy("pw");
                const { error } = await browserClient()!.auth.updateUser({ password: p1 });
                setBusy(null);
                if (error) return setPwMsg({ ok: false, text: error.status === 429 ? a.errRate : error.code === "reauthentication_needed" ? a.errLink : a.errGeneric });
                (e.target as HTMLFormElement).reset();
                setP1("");
                vPw.clear();
                setPwMsg({ ok: true, text: a.pwSaved });
              })}
            >
              <div>
                <label>
                  <span className={lbl}>{a.newPw}</span>
                  <input
                    name="p1"
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    onChange={(e) => {
                      setP1(e.target.value);
                      e.target.setCustomValidity(e.target.value && weak(e.target.value) ? a.errWeak : "");
                    }}
                    className={field}
                    {...vPw.a11y("p1")}
                  />
                </label>
                <FieldError v={vPw} name="p1" />
              </div>
              <div>
                <label>
                  <span className={lbl}>{a.newPw2}</span>
                  <input
                    name="p2"
                    type="password"
                    required
                    maxLength={128}
                    autoComplete="new-password"
                    onChange={(e) => e.target.setCustomValidity(e.target.value && e.target.value !== p1 ? a.errMismatch : "")}
                    className={field}
                    {...vPw.a11y("p2")}
                  />
                </label>
                <FieldError v={vPw} name="p2" />
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button className={solid} disabled={busy === "pw"} aria-busy={busy === "pw" || undefined}>
                  {busy === "pw" ? "…" : a.savePw}
                </button>
                <Note msg={pwMsg} />
              </div>
            </form>
          </Row>
        )}

        <Row title={a.security} hint={a.signOutAllHint}>
          <button
            type="button"
            className={btn}
            disabled={busy === "out"}
            onClick={async () => {
              setBusy("out");
              await browserClient()?.auth.signOut({ scope: "global" });
              window.location.assign(href(lang));
            }}
          >
            {a.signOutAll}
          </button>
        </Row>

        <Row title={a.danger}>
          {isStaff ? (
            <p className="font-ui text-[14px] text-fg-3">{a.staffNoDelete}</p>
          ) : (
            <form
              className="max-w-xl space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy("del");
                const r = await deleteAccount(confirm);
                if (!r.ok) {
                  setBusy(null);
                  return setDelMsg({ ok: false, text: r.error === "confirm" ? a.dangerConfirm : a.errGeneric });
                }
                await browserClient()?.auth.signOut({ scope: "local" });
                window.location.assign(href(lang));
              }}
            >
              <p className="font-ui text-[14px] leading-[1.6] text-fg-3">{a.dangerText}</p>
              <label className="block">
                <span className={lbl}>{a.dangerConfirm}</span>
                <input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" spellCheck={false} maxLength={20} className={`${field} max-w-[14rem]`} />
              </label>
              <button
                disabled={busy === "del" || confirm.trim().toLocaleUpperCase(lang === "tr" ? "tr" : "en") !== a.dangerWord}
                className="border border-accent px-4 py-2.5 font-label text-[12px] font-semibold uppercase tracking-[0.1em] text-accent hover:bg-accent hover:text-accent-fg disabled:opacity-40"
              >
                {a.deleteBtn}
              </button>
              <Note msg={delMsg} />
            </form>
          )}
        </Row>
      </div>
    </section>
  );
}
