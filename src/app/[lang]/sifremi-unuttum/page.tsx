import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth-forms";
import { getAuthDict } from "@/i18n/auth-dict";
import { getDict } from "@/i18n/dict";
import { pageMeta } from "@/lib/seo";
import { langFrom, staticAlternates } from "@/lib/site";
import { AuthFrame } from "@/themes/auth-frame";

export async function generateMetadata({ params }: PageProps<"/[lang]/sifremi-unuttum">): Promise<Metadata> {
  const lang = await langFrom(params);
  return pageMeta(lang, { title: getAuthDict(lang).forgotTitle, alternates: staticAlternates("forgot"), noindex: true });
}

export default async function Forgot({ params, searchParams }: PageProps<"/[lang]/sifremi-unuttum">) {
  const lang = await langFrom(params);
  const a = getAuthDict(lang);
  const next = (await searchParams).next;
  return (
    <AuthFrame lang={lang} alternates={staticAlternates("forgot")} kicker={getDict(lang).siteName} title={a.forgotTitle} intro={a.forgotIntro}>
      <ForgotForm lang={lang} next={typeof next === "string" ? next : undefined} />
    </AuthFrame>
  );
}
