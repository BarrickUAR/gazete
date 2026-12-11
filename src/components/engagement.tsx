"use client";
// Haber sayfası okur etkileşimi: beğeni (hesap başına bir) + yorumlar (tek seviye yanıt).
// Sayfa statik (ISR) gelir; canlı sayılar ve yorumlar /api/etkilesim/[id] üzerinden tarayıcıda okunur.
// Yazma işlemleri sunucu aksiyonlarında doğrulanır (oturum, e-posta onayı, zod, hız sınırı); burada yalnız gösterim.
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { addComment, deleteComment, toggleLike, type CommentDTO } from "@/app/actions/engage";
import type { Locale } from "@/i18n/config";
import { href, withQuery } from "@/i18n/routes";
import { initials } from "@/lib/initials";
import { A } from "@/components/a";

type Me = { name: string; anonymous: boolean; avatar: string | null; confirmed: boolean; editor: boolean; banned: boolean; canComment: boolean };
type Data = { enabled: true; likes: number; liked: boolean; me: Me | null; comments: CommentDTO[] };
type ErrCode = "auth" | "unconfirmed" | "banned" | "premium" | "invalid" | "rate" | "unavailable" | "server" | "notfound";

const T = {
  tr: {
    like: "Beğen", liked: "Beğendin", likes: (n: string) => `${n} beğeni`,
    title: "Yorumlar", count: (n: string) => `${n} yorum`, none: "Henüz yorum yok. İlk yorumu siz yazın.",
    placeholder: "Yorumunuzu yazın…", replyPh: (n: string) => `${n} adlı okura yanıt…`, send: "Gönder", sending: "Gönderiliyor…",
    reply: "Yanıtla", cancel: "Vazgeç", del: "Sil", delAsk: "Silinsin mi?", yes: "Evet, sil", staff: "Ekip",
    signIn: "Yorum yazmak ve beğenmek için giriş yapın.", signInBtn: "Giriş yap", signUp: "Hesap oluştur",
    unconfirmed: "Yorum yazabilmek için e-posta adresinizi doğrulayın.",
    banned: "Hesabınız askıya alındığı için yorum yapamaz ve beğenemezsiniz.",
    premium: "Bu yazı abonelere özel. Yorum yazmak için abone olun.", premiumBtn: "Abone ol",
    reader: "Okur", anon: "Yorumlarınızda adınız yerine “Okur” görünür.", setName: "Adınızı ekleyin",
    rules: "Saygılı, konuya bağlı yorumlar yayında kalır; hakaret ve kişisel veri içerenler kaldırılır.",
    err: { auth: "Oturumunuz kapanmış. Tekrar giriş yapın.", unconfirmed: "Önce e-posta adresinizi doğrulayın.", banned: "Hesabınız askıya alındı.", premium: "Bu yazıya yorum yazmak için abone olun.", invalid: "Yorum 2–2000 karakter olmalı.", rate: "Çok hızlı gidiyorsunuz. Biraz bekleyip tekrar deneyin.", unavailable: "Yorumlar şu an kapalı.", server: "Bir sorun oluştu. Tekrar deneyin.", notfound: "Bu içerik artık yorumlara açık değil." },
    now: "az önce", chars: (n: number) => `${n}/2000`,
  },
  en: {
    like: "Like", liked: "Liked", likes: (n: string) => `${n} likes`,
    title: "Comments", count: (n: string) => `${n} comments`, none: "No comments yet. Be the first.",
    placeholder: "Write a comment…", replyPh: (n: string) => `Reply to ${n}…`, send: "Post", sending: "Posting…",
    reply: "Reply", cancel: "Cancel", del: "Delete", delAsk: "Delete it?", yes: "Yes, delete", staff: "Staff",
    signIn: "Sign in to comment and like.", signInBtn: "Sign in", signUp: "Create account",
    unconfirmed: "Confirm your email address to comment.",
    banned: "Your account is suspended, so you can't comment or like.",
    premium: "This story is for subscribers. Subscribe to join the discussion.", premiumBtn: "Subscribe",
    reader: "Reader", anon: "Your comments show “Reader” instead of your name.", setName: "Add your name",
    rules: "Respectful, on-topic comments stay up; insults and personal data are removed.",
    err: { auth: "Your session has ended. Please sign in again.", unconfirmed: "Please confirm your email first.", banned: "Your account is suspended.", premium: "Subscribe to comment on this story.", invalid: "Comments must be 2–2000 characters.", rate: "You're going too fast. Please wait a moment.", unavailable: "Comments are closed right now.", server: "Something went wrong. Please try again.", notfound: "This item is no longer open for comments." },
    now: "just now", chars: (n: number) => `${n}/2000`,
  },
  ar: {
    like: "إعجاب", liked: "أعجبك", likes: (n: string) => `${n} إعجاب`,
    title: "التعليقات", count: (n: string) => `${n} تعليق`, none: "لا توجد تعليقات بعد. كن أول من يعلّق.",
    placeholder: "اكتب تعليقك…", replyPh: (n: string) => `رد على ${n}…`, send: "نشر", sending: "جارٍ النشر…",
    reply: "رد", cancel: "إلغاء", del: "حذف", delAsk: "حذف التعليق؟", yes: "نعم، احذف", staff: "الفريق",
    signIn: "سجّل الدخول للتعليق والإعجاب.", signInBtn: "تسجيل الدخول", signUp: "إنشاء حساب",
    unconfirmed: "أكّد بريدك الإلكتروني لتتمكن من التعليق.",
    banned: "حسابك موقوف، لذا لا يمكنك التعليق أو الإعجاب.",
    premium: "هذه المادة للمشتركين. اشترك للمشاركة في النقاش.", premiumBtn: "اشترك",
    reader: "قارئ", anon: "تظهر تعليقاتك باسم «قارئ» بدل اسمك.", setName: "أضف اسمك",
    rules: "تبقى التعليقات المحترمة وذات الصلة؛ وتُحذف الإهانات والبيانات الشخصية.",
    err: { auth: "انتهت جلستك. سجّل الدخول مجددًا.", unconfirmed: "يرجى تأكيد بريدك الإلكتروني أولًا.", banned: "حسابك موقوف.", premium: "اشترك للتعليق على هذه المادة.", invalid: "يجب أن يكون التعليق بين 2 و2000 حرف.", rate: "أنت سريع جدًا. انتظر قليلًا.", unavailable: "التعليقات مغلقة حاليًا.", server: "حدث خطأ. حاول مجددًا.", notfound: "لم يعد هذا المحتوى متاحًا للتعليق." },
    now: "الآن", chars: (n: number) => `${n}/2000`,
  },
} as const;

const intl = (lang: Locale) => (lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "tr-TR");
const num = (lang: Locale, n: number) => new Intl.NumberFormat(intl(lang)).format(n);

function ago(lang: Locale, iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return T[lang].now;
  const rtf = new Intl.RelativeTimeFormat(intl(lang), { numeric: "auto" });
  const steps: [number, Intl.RelativeTimeFormatUnit][] = [[60, "minute"], [24, "hour"], [7, "day"], [4.35, "week"], [12, "month"], [Infinity, "year"]];
  let v = s / 60;
  for (const [div, unit] of steps) {
    if (Math.abs(v) < div) return rtf.format(-Math.floor(v), unit);
    v /= div;
  }
  return "";
}

function Avatar({ name, src, lang, size = 36 }: { name: string; src: string | null; lang: Locale; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken)
    return (
      <img src={src} alt="" width={size} height={size} loading="lazy" onError={() => setBroken(true)} style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" />
    );
  return (
    <span aria-hidden style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} className="grid shrink-0 place-items-center rounded-full bg-bg-2 font-ui font-semibold leading-none text-fg-2 ring-1 ring-line-2">
      {initials(name, lang)}
    </span>
  );
}

/* ───────── Beğeni düğmesi ───────── */
function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden className="overflow-visible">
      <motion.path
        d="M12 20.5s-7.5-4.6-9.3-9.5C1.4 7.3 3.7 4 7.1 4c2 0 3.6 1.1 4.9 2.9C13.3 5.1 14.9 4 16.9 4c3.4 0 5.7 3.3 4.4 7-1.8 4.9-9.3 9.5-9.3 9.5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        initial={false}
        animate={{ fillOpacity: filled ? 1 : 0 }}
        transition={{ duration: 0.18 }}
      />
    </svg>
  );
}

function LikeButton({ lang, liked, likes, onToggle, disabled }: { lang: Locale; liked: boolean; likes: number; onToggle: () => void; disabled?: boolean }) {
  const t = T[lang];
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      onClick={() => {
        if (!liked) setBurst((b) => b + 1);
        onToggle();
      }}
      disabled={disabled}
      aria-pressed={liked}
      aria-label={`${liked ? t.liked : t.like} · ${t.likes(num(lang, likes))}`}
      className={`group relative inline-flex items-center gap-2.5 rounded-full border px-4 py-2 font-ui text-[14px] font-semibold transition-colors duration-150 disabled:opacity-60 ${
        liked ? "border-accent bg-accent/10 text-accent" : "border-line-2 text-fg hover:border-fg"
      }`}
    >
      <span className="relative grid place-items-center">
        <motion.span key={burst} initial={burst ? { scale: 0.6 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 14 }} className="grid">
          <Heart filled={liked} />
        </motion.span>
        <AnimatePresence>
          {burst > 0 && liked && (
            <motion.span
              key={`ring-${burst}`}
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-accent"
              initial={{ scale: 0.4, opacity: 0.8 }}
              animate={{ scale: 2.1, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          )}
        </AnimatePresence>
      </span>
      <span>{liked ? t.liked : t.like}</span>
      <span className="relative inline-flex h-[1.2em] min-w-[1.5ch] overflow-hidden tabular-nums text-muted group-aria-pressed:text-accent">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={likes} initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-100%", opacity: 0 }} transition={{ duration: 0.18, ease: "easeOut" }}>
            {num(lang, likes)}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}

/* ───────── Yorum yazma alanı ───────── */
function Composer({ lang, me, placeholder, autoFocus, onSubmit, onCancel }: { lang: Locale; me: Me; placeholder: string; autoFocus?: boolean; onSubmit: (body: string) => Promise<ErrCode | null>; onCancel?: () => void }) {
  const t = T[lang];
  const id = useId();
  const [body, setBody] = useState("");
  const [err, setErr] = useState<ErrCode | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null);
  const len = body.trim().length;

  const submit = () => {
    if (len < 2 || len > 2000 || pending) return;
    start(async () => {
      const e = await onSubmit(body);
      setErr(e);
      if (!e) {
        setBody("");
        if (ref.current) ref.current.style.height = "";
      }
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid grid-cols-[auto_1fr] gap-3"
    >
      <Avatar name={me.name} src={me.avatar} lang={lang} />
      <div>
        <label htmlFor={id} className="sr-only">
          {placeholder}
        </label>
        <textarea
          id={id}
          ref={ref}
          value={body}
          autoFocus={autoFocus}
          onChange={(e) => {
            setBody(e.target.value);
            // içerik kadar uzar (en fazla ~12 satır)
            const el = e.currentTarget;
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            if (e.key === "Escape" && onCancel) onCancel();
          }}
          maxLength={2000}
          rows={2}
          placeholder={placeholder}
          className="block min-h-[72px] w-full resize-none rounded-lg border border-line-2 bg-bg px-3.5 py-3 font-ui text-[15px] leading-[1.55] text-fg placeholder:text-muted focus:border-fg focus:outline-none"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className={`font-ui text-[12.5px] ${err ? "text-accent" : "text-muted"}`}>
            {err ? t.err[err] : len > 1600 ? t.chars(len) : ""}
          </p>
          <div className="flex items-center gap-2">
            {onCancel && (
              <button type="button" onClick={onCancel} className="rounded-md px-3 py-2 font-ui text-[13px] text-muted hover:text-fg">
                {t.cancel}
              </button>
            )}
            <button
              type="submit"
              disabled={pending || len < 2}
              className="rounded-md bg-invert px-4 py-2 font-ui text-[13px] font-semibold text-invert-fg transition-opacity duration-150 hover:opacity-90 disabled:opacity-40"
            >
              {pending ? t.sending : t.send}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

/* ───────── Tek yorum ───────── */
function Comment({
  lang,
  c,
  canDelete,
  onReply,
  onDelete,
}: {
  lang: Locale;
  c: CommentDTO;
  canDelete: boolean;
  onReply?: () => void;
  onDelete: () => Promise<ErrCode | null>;
}) {
  const t = T[lang];
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ErrCode | null>(null);
  const name = c.author.name || t.reader;
  return (
    <div className="grid grid-cols-[auto_1fr] gap-3">
      <Avatar name={name} src={c.author.avatar} lang={lang} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-ui text-[13.5px]">
          <span className="font-semibold text-head">{name}</span>
          {c.author.badge === "staff" && <span className="rounded border border-accent px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-[0.06em] text-accent">{t.staff}</span>}
          <time dateTime={c.createdAt} title={new Date(c.createdAt).toLocaleString(intl(lang))} className="text-[12.5px] text-muted">
            {ago(lang, c.createdAt)}
          </time>
        </p>
        <p dir="auto" className="mt-1.5 whitespace-pre-line break-words font-ui text-[15px] leading-[1.6] text-fg-2">
          {c.body}
        </p>
        <div className="mt-1.5 flex items-center gap-1 font-ui text-[12.5px]">
          {onReply && (
            <button type="button" onClick={onReply} className="-ms-2 rounded px-2 py-1 font-semibold text-muted hover:text-fg">
              {t.reply}
            </button>
          )}
          {canDelete &&
            (ask ? (
              <span className="flex items-center gap-1">
                <span className="px-1 text-muted">{t.delAsk}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const e = await onDelete();
                    setBusy(false);
                    setAsk(false);
                    setErr(e);
                  }}
                  className="rounded px-2 py-1 font-semibold text-accent hover:underline disabled:opacity-50"
                >
                  {t.yes}
                </button>
                <button type="button" onClick={() => setAsk(false)} className="rounded px-2 py-1 text-muted hover:text-fg">
                  {t.cancel}
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setAsk(true)} className={`${onReply ? "" : "-ms-2"} rounded px-2 py-1 text-muted hover:text-accent`}>
                {t.del}
              </button>
            ))}
          {err && (
            <span role="alert" className="px-1 text-accent">
              {t.err[err]}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

const itemMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: "easeOut" } },
  exit: { opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.18, ease: "easeIn" } },
} as const;

/* ───────── Ana bileşen ───────── */
export function Engagement({ lang, postId }: { lang: Locale; postId: string }) {
  const t = T[lang];
  const path = usePathname();
  const [data, setData] = useState<Data | null>(null);
  const [off, setOff] = useState(false);
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [likeErr, setLikeErr] = useState<ErrCode | null>(null);
  const liking = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await fetch(`/api/etkilesim/${encodeURIComponent(postId)}`, { cache: "no-store" });
        const j = await r.json();
        if (!alive) return;
        if (j?.enabled) setData(j as Data);
        else setOff(true);
      } catch {
        if (alive) setOff(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [postId]);

  const login = withQuery(href(lang, "login"), { next: path ? `${path}#yorumlar` : undefined });
  const signup = withQuery(href(lang, "register"), { next: path ? `${path}#yorumlar` : undefined });

  const like = useCallback(async () => {
    if (!data || liking.current) return;
    if (!data.me) {
      setLikeErr("auth");
      return;
    }
    liking.current = true;
    setLikeErr(null);
    const prev = { liked: data.liked, likes: data.likes };
    // İyimser güncelleme: anında göster, sunucu yanıtıyla eşitle.
    setData((d) => (d ? { ...d, liked: !prev.liked, likes: Math.max(0, prev.likes + (prev.liked ? -1 : 1)) } : d));
    const r = await toggleLike(postId);
    liking.current = false;
    if (r.ok) setData((d) => (d ? { ...d, liked: r.liked, likes: r.likes } : d));
    else {
      setData((d) => (d ? { ...d, ...prev } : d));
      setLikeErr(r.error);
    }
  }, [data, postId]);

  const post = useCallback(
    async (body: string, parentId?: number): Promise<ErrCode | null> => {
      const r = await addComment({ postId, body, parentId });
      if (!r.ok) return r.error;
      setData((d) => (d ? { ...d, comments: [...d.comments, r.comment] } : d));
      setReplyTo(null);
      return null;
    },
    [postId],
  );

  const remove = useCallback(async (id: number): Promise<ErrCode | null> => {
    const r = await deleteComment(id);
    if (!r.ok) return r.error;
    setData((d) => (d ? { ...d, comments: d.comments.filter((c) => c.id !== id && c.parentId !== id) } : d));
    return null;
  }, []);

  if (off) return null;

  const comments = data?.comments ?? [];
  const roots = comments.filter((c) => !c.parentId).reverse(); // en yeni üstte
  const replies = (id: number) => comments.filter((c) => c.parentId === id); // eskiden yeniye
  const me = data?.me ?? null;
  const canDelete = (c: CommentDTO) => !me?.banned && (c.mine || !!me?.editor);
  const canWrite = !!me && me.confirmed && !me.banned && me.canComment;

  return (
    <MotionConfig reducedMotion="user">
      <section id="yorumlar" aria-labelledby="yorumlar-baslik" className="scroll-mt-28 border-t border-line-2 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="yorumlar-baslik" className="font-display text-[30px] italic leading-none text-head">
            {t.title}
            {data && comments.length > 0 && <span className="ms-3 align-middle font-ui text-[13px] not-italic text-muted tabular-nums">{t.count(num(lang, comments.length))}</span>}
          </h2>
          {data ? (
            <LikeButton lang={lang} liked={data.liked} likes={data.likes} onToggle={like} />
          ) : (
            <span aria-hidden className="h-[38px] w-[132px] animate-pulse rounded-full bg-bg-2" />
          )}
        </div>
        {likeErr && (
          <p role="status" className="mt-3 text-end font-ui text-[13px] text-accent">
            {likeErr === "auth" && !me ? t.signIn : t.err[likeErr]}
          </p>
        )}

        <div className="mt-7">
          {!data ? (
            <div aria-hidden className="space-y-3">
              <div className="h-[72px] animate-pulse rounded-lg bg-bg-2" />
            </div>
          ) : !me ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line-2 px-5 py-4">
              <p className="font-ui text-[14.5px] text-fg-2">{t.signIn}</p>
              <div className="flex items-center gap-2">
                <A href={signup} className="rounded-md px-3 py-2 font-ui text-[13px] font-semibold text-fg hover:underline">
                  {t.signUp}
                </A>
                <A href={login} className="rounded-md bg-invert px-4 py-2 font-ui text-[13px] font-semibold text-invert-fg hover:opacity-90">
                  {t.signInBtn}
                </A>
              </div>
            </div>
          ) : me.banned ? (
            <p className="rounded-lg border border-line-2 px-5 py-4 font-ui text-[14.5px] text-fg-2">{t.banned}</p>
          ) : !me.confirmed ? (
            <p className="rounded-lg border border-line-2 px-5 py-4 font-ui text-[14.5px] text-fg-2">{t.unconfirmed}</p>
          ) : !me.canComment ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line-2 px-5 py-4">
              <p className="font-ui text-[14.5px] text-fg-2">{t.premium}</p>
              <A href={href(lang, "subscribe")} className="rounded-md bg-invert px-4 py-2 font-ui text-[13px] font-semibold text-invert-fg hover:opacity-90">
                {t.premiumBtn}
              </A>
            </div>
          ) : (
            <>
              <Composer lang={lang} me={me} placeholder={t.placeholder} onSubmit={(b) => post(b)} />
              {me.anonymous && (
                <p className="mt-2 ps-12 font-ui text-[12.5px] text-muted">
                  {t.anon}{" "}
                  <A href={href(lang, "account")} className="font-semibold text-fg underline decoration-line-2 underline-offset-4 hover:decoration-fg">
                    {t.setName}
                  </A>
                </p>
              )}
            </>
          )}
          <p className="mt-3 font-ui text-[12px] leading-[1.5] text-muted">{t.rules}</p>
        </div>

        {data && (
          <ol className="mt-8">
            {roots.length === 0 && <li className="border-t border-line py-6 font-ui text-[14.5px] text-muted">{t.none}</li>}
            <AnimatePresence initial={false}>
              {roots.map((c) => (
                <motion.li key={c.id} layout="position" {...itemMotion} className="overflow-hidden border-t border-line py-5">
                  <Comment lang={lang} c={c} canDelete={canDelete(c)} onReply={canWrite ? () => setReplyTo((v) => (v === c.id ? null : c.id)) : undefined} onDelete={() => remove(c.id)} />
                  {(replies(c.id).length > 0 || replyTo === c.id) && (
                    <ol className="ms-[18px] mt-4 space-y-4 border-s border-line-2 ps-5 sm:ms-12">
                      <AnimatePresence initial={false}>
                        {replies(c.id).map((r) => (
                          <motion.li key={r.id} {...itemMotion} className="overflow-hidden">
                            <Comment lang={lang} c={r} canDelete={canDelete(r)} onReply={canWrite ? () => setReplyTo(c.id) : undefined} onDelete={() => remove(r.id)} />
                          </motion.li>
                        ))}
                        {replyTo === c.id && me && (
                          <motion.li key="composer" {...itemMotion} className="overflow-hidden">
                            <Composer lang={lang} me={me} autoFocus placeholder={t.replyPh(c.author.name || t.reader)} onSubmit={(b) => post(b, c.id)} onCancel={() => setReplyTo(null)} />
                          </motion.li>
                        )}
                      </AnimatePresence>
                    </ol>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        )}
      </section>
    </MotionConfig>
  );
}
