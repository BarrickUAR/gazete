"use client";
// "Haber ipucu" çağrısı. Esin: Sapphicindex CTA'sı (cta.gallery) — kesik çizgili kâğıt kart, daktilo harfli büyük başlık,
// alt çizgili form alanları, kenarda makas. Renkler sitenin kimliğinden (kâğıt + kırmızı vurgu); makas kart görünür olunca
// kesik çizgi boyunca bir kez ilerler. Gönderim: sendTip → contact_messages (kind=ihbar).
import { motion, MotionConfig } from "motion/react";
import { FieldError, useServerForm, useValidator } from "./form-kit";
import { Honeypot } from "./forms";
import { sendTip } from "@/app/actions/public";
import type { Locale } from "@/i18n/config";

const T: Record<Locale, { kicker: string; title: string; sub: string; what: string; where: string; why: string; name: string; email: string; send: string; sending: string; ok: string; err: string; rate: string; privacy: string }> = {
  tr: {
    kicker: "Haber ipucu",
    title: "Bilmemiz gereken bir gelişme mi var?",
    sub: "Gördüğünüzü, duyduğunuzu yazın. Her ipucu okunur; doğrulanabilenler habere dönüşür.",
    what: "ne oldu? (kısa başlık)",
    where: "nerede? (ülke, şehir, kurum)",
    why: "neden önemli? ayrıntılar, belgeler, bağlantılar",
    name: "adınız (isteğe bağlı)",
    email: "e-postanız (yalnız size dönmek için)",
    send: "İpucunu gönder",
    sending: "Gönderiliyor…",
    ok: "İpucunuz ulaştı. Teşekkürler — gerekirse e-postayla döneceğiz.",
    err: "Gönderilemedi. Alanları kontrol edip tekrar deneyin.",
    rate: "Çok fazla deneme. Biraz sonra tekrar deneyin.",
    privacy: "Bilgileriniz yalnızca bu ipucunu değerlendirmek için kullanılır, üçüncü kişilerle paylaşılmaz.",
  },
  en: {
    kicker: "News tip",
    title: "Know something we should know about?",
    sub: "Tell us what you saw or heard. Every tip is read; the ones we can verify become stories.",
    what: "what happened? (short headline)",
    where: "where? (country, city, institution)",
    why: "why does it matter? details, documents, links",
    name: "your name (optional)",
    email: "your email (only to get back to you)",
    send: "Send the tip",
    sending: "Sending…",
    ok: "Your tip reached us. Thank you — we'll email you if needed.",
    err: "Could not send. Check the fields and try again.",
    rate: "Too many attempts. Please try again later.",
    privacy: "Your details are used only to assess this tip and are never shared with third parties.",
  },
  ar: {
    kicker: "معلومة صحفية",
    title: "هل لديك تطوّر يجب أن نعرفه؟",
    sub: "اكتب ما رأيته أو سمعته. نقرأ كل معلومة، وما يمكن التحقق منه يتحوّل إلى خبر.",
    what: "ماذا حدث؟ (عنوان قصير)",
    where: "أين؟ (البلد، المدينة، المؤسسة)",
    why: "لماذا هو مهم؟ تفاصيل، وثائق، روابط",
    name: "اسمك (اختياري)",
    email: "بريدك الإلكتروني (للرد عليك فقط)",
    send: "أرسل المعلومة",
    sending: "جارٍ الإرسال…",
    ok: "وصلتنا معلومتك. شكرًا لك — سنراسلك عند الحاجة.",
    err: "تعذّر الإرسال. تحقق من الحقول وحاول مجددًا.",
    rate: "محاولات كثيرة. حاول لاحقًا.",
    privacy: "تُستخدم بياناتك لتقييم هذه المعلومة فقط ولا تُشارك مع أي طرف ثالث.",
  },
};

const line =
  "w-full border-0 border-b border-line-2 bg-transparent px-0 py-2 font-mono text-[13px] text-fg placeholder:text-muted/90 focus:border-fg focus:outline-none focus:ring-0 shadow-none aria-[invalid=true]:border-accent";
const ferr = "!mt-1 font-mono text-[12px]";

function Scissors({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12" />
    </svg>
  );
}

export function TipCta({ lang }: { lang: Locale }) {
  const t = T[lang];
  const v = useValidator(lang);
  const { st, pending, onSubmit } = useServerForm(sendTip, v);
  const rtl = lang === "ar";

  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby="ipucu" className="mx-auto max-w-[1320px] px-5 py-20 lg:px-8">
        {/* Kesik çizgili çerçeve + çizgi boyunca ilerleyen makas */}
        <div className="relative border-[1.5px] border-dashed border-line-2 p-3 sm:p-5">
          <motion.span
            aria-hidden
            className="absolute -top-[15px] start-6 grid h-7 w-7 place-items-center bg-bg text-fg"
            initial={{ x: 0 }}
            whileInView={{ x: rtl ? -140 : 140 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1.4, ease: [0.45, 0, 0.2, 1], delay: 0.2 }}
          >
            <Scissors className={`h-6 w-6 ${rtl ? "" : "-scale-x-100"}`} />
          </motion.span>

          <motion.div
            className="t-paper grid gap-10 bg-[color-mix(in_srgb,var(--accent)_9%,#fffdf8)] p-6 text-fg sm:p-10 lg:grid-cols-12 lg:gap-0 lg:p-12"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex flex-col justify-between gap-8 lg:col-span-6 lg:pe-12">
              <div>
                <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-accent">■ {t.kicker}</p>
                <h2 id="ipucu" className="mt-5 max-w-[16ch] font-mono text-[30px] font-semibold uppercase leading-[1.08] tracking-[-0.01em] text-head sm:text-[40px] lg:text-[46px]">
                  {t.title}
                </h2>
                <p className="mt-5 max-w-[46ch] font-mono text-[13px] leading-[1.65] text-fg-2">{t.sub}</p>
              </div>
              <p className="max-w-[48ch] font-ui text-[12px] leading-[1.55] text-muted">{t.privacy}</p>
            </div>

            <div className="border-dashed border-line-2 lg:col-span-6 lg:border-s lg:ps-12">
              {st?.ok ? (
                <motion.p
                  role="status"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex h-full items-center border border-line-2 bg-bg p-6 font-mono text-[14px] leading-[1.6] text-fg"
                >
                  ✓ {t.ok}
                </motion.p>
              ) : (
                <form {...v.form} onSubmit={onSubmit} className="relative grid gap-5">
                  <Honeypot />
                  <div>
                    <label>
                      <span className="sr-only">{t.what}</span>
                      <input name="what" required minLength={5} maxLength={200} placeholder={t.what} className={line} {...v.a11y("what")} />
                    </label>
                    <FieldError v={v} name="what" className={ferr} />
                  </div>
                  <label>
                    <span className="sr-only">{t.where}</span>
                    <input name="where" maxLength={120} placeholder={t.where} className={line} {...v.a11y("where")} />
                  </label>
                  <div>
                    <label>
                      <span className="sr-only">{t.why}</span>
                      <textarea name="why" required minLength={10} maxLength={3000} rows={3} placeholder={t.why} className={`${line} resize-y`} {...v.a11y("why")} />
                    </label>
                    <FieldError v={v} name="why" className={ferr} />
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label>
                      <span className="sr-only">{t.name}</span>
                      <input name="name" maxLength={120} autoComplete="name" placeholder={t.name} className={line} />
                    </label>
                    <div>
                      <label>
                        <span className="sr-only">{t.email}</span>
                        <input name="email" type="email" required maxLength={200} autoComplete="email" inputMode="email" spellCheck={false} placeholder={t.email} className={line} {...v.a11y("email")} />
                      </label>
                      <FieldError v={v} name="email" className={ferr} />
                    </div>
                  </div>
                  <button
                    disabled={pending}
                    aria-busy={pending || undefined}
                    className="group mt-2 flex items-center justify-center gap-2 bg-invert px-5 py-3 font-mono text-[13px] font-semibold uppercase tracking-[0.12em] text-invert-fg transition-opacity duration-150 hover:opacity-90 disabled:opacity-60"
                  >
                    {pending ? t.sending : t.send}
                    {!pending && (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    )}
                  </button>
                  {st && !st.ok && (
                    <p role="alert" className="font-mono text-[12.5px] text-accent">
                      {st.error === "rate" ? t.rate : st.error === "invalid" ? t.err : st.error === "unavailable" ? (lang === "tr" ? "Bu özellik henüz etkin değil." : lang === "en" ? "This feature is not enabled yet." : "هذه الميزة غير مفعّلة بعد.") : t.err}
                    </p>
                  )}
                </form>
              )}
            </div>
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}
