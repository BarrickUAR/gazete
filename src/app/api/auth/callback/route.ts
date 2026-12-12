// Kimlik doğrulama dönüşü: OAuth (Google), sihirli bağlantı, e-posta doğrulama ve şifre yenileme.
//  - ?code=…                 → PKCE kodu oturuma çevrilir
//  - ?token_hash=…&type=…    → e-posta şablonunda token_hash kullanılırsa verifyOtp
//  - ?error=…                → sağlayıcı reddi/iptali (ör. Google'da "İptal")
// Yalnız site içi göreli `next` yollarına yönlendirilir (açık yönlendirme yok).
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { href, withQuery } from "@/i18n/routes";
import { isLocale, type Locale } from "@/i18n/config";
import { notifyPerm } from "@/lib/notify";
import { hasServiceRole, hasSupabase, serviceClient, sessionClient } from "@/lib/supabase/clients";

export const dynamic = "force-dynamic";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

function safe(raw: string | null) {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : null;
}
const langOf = (path: string): Locale => {
  const seg = path.split("/")[1] ?? "";
  return isLocale(seg) && seg !== "tr" ? seg : "tr";
};

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const next = safe(sp.get("next"));
  const lang = langOf(next ?? "/");
  const fail = (code: "link" | "oauth") => NextResponse.redirect(new URL(withQuery(href(lang, "login"), { hata: code, next: next ?? undefined }), req.url));

  if (!hasSupabase()) return NextResponse.redirect(new URL(href(lang, "login"), req.url));
  if (sp.get("error")) return fail(sp.get("error") === "access_denied" ? "oauth" : "link");

  const sb = await sessionClient();
  const code = sp.get("code");
  const tokenHash = sp.get("token_hash");
  const type = sp.get("type") as EmailOtpType | null;

  let ok = false;
  // PKCE'de şifre yenileme bağlantısı next=/yeni-sifre ile gelir (ForgotForm); token_hash akışında type=recovery.
  const isRecovery = type === "recovery";
  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  }
  if (!ok) return fail("link");

  // Google ile ilk girişte profil adı/avatarı (tetikleyici yeni kullanıcıda doldurur; burada yalnız eksikse tamamlanır).
  if (hasServiceRole()) {
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (u) {
      const meta = u.user_metadata ?? {};
      const avatar = (meta.avatar_url ?? meta.picture ?? null) as string | null;
      if (avatar) await serviceClient().from("profiles").update({ avatar_url: String(avatar).slice(0, 500) }).eq("id", u.id).is("avatar_url", null);
      // Yeni üye bildirimi: hesabın ilk doğrulanmış girişinde bir kez (işaret app_metadata'da, yalnız sunucu yazar).
      if (!u.app_metadata?.member_notified) {
        await serviceClient().auth.admin.updateUserById(u.id, { app_metadata: { ...(u.app_metadata ?? {}), member_notified: true } });
        const fresh = Date.now() - new Date(u.created_at).getTime() < 7 * 86_400_000;
        if (fresh) {
          const name = String(meta.full_name ?? meta.name ?? "").trim() || (u.email ?? "").split("@")[0];
          const via = u.app_metadata?.provider === "google" ? "Google ile" : "e-postayla";
          await notifyPerm("members.view", { kind: "member.new", actor: u.id, title: `Yeni üye: ${name}`, body: `${u.email ?? ""} · ${via} kayıt oldu`, href: `/yonetim/uyeler/${u.id}`, entity: "profiles", entityId: u.id });
        }
      }
    }
  }

  const dest = isRecovery && !next?.includes("/yeni-sifre") && !next?.includes("/new-password") ? href(lang, "newPassword") : next ?? href(lang, "account");
  return NextResponse.redirect(new URL(dest, req.url));
}
