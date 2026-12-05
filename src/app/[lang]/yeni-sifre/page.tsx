// Şifre yenileme bağlantısından dönüş: /api/auth/callback kodu oturuma çevirip buraya yönlendirir.
import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/auth-forms";
import { getAuthDict } from "@/i18n/auth-dict";
import { getDict } from "@/i18n/dict";
import { pageMeta } from "@/lib/seo";
import { langFrom, staticAlternates } from "@/lib/site";
import { AuthFrame } from "@/themes/auth-frame";

export async function generateMetadata({ params }: PageProps<"/[lang]/yeni-sifre">): Promise<Metadata> {
  const lang = await langFrom(params);
  return pageMeta(lang, { title: getAuthDict(lang).newTitle, alternates: staticAlternates("newPassword"), noindex: true });
}

export default async function NewPassword({ params, searchParams }: PageProps<"/[lang]/yeni-sifre">) {
  const lang = await langFrom(params);
  const a = getAuthDict(lang);
  const next = (await searchParams).next;
  return (
    <AuthFrame lang={lang} alternates={staticAlternates("newPassword")} kicker={getDict(lang).siteName} title={a.newTitle} intro={a.newIntro}>
      <NewPasswordForm lang={lang} next={typeof next === "string" ? next : undefined} />
    </AuthFrame>
  );
}
