// Oturum yenileme: route handler çerez yazabildiği için süresi dolmuş erişim belirteci burada yenilenir,
// ardından istenen sayfaya dönülür (bkz. lib/supabase/session-cookie.ts).
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabase, sessionClient } from "@/lib/supabase/clients";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("next") ?? "/";
  const next = raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") && !raw.startsWith("/api/auth/yenile") ? raw : "/";
  if (hasSupabase()) {
    const sb = await sessionClient();
    const { data } = await sb.auth.getUser();
    if (!data.user) {
      const lang = /^\/(en|ar)(\/|$)/.exec(next)?.[1];
      const login = lang ? `/${lang}/login` : "/giris";
      return NextResponse.redirect(new URL(`${login}?next=${encodeURIComponent(next)}`, req.url), { headers: { "Cache-Control": "no-store" } });
    }
  }
  return NextResponse.redirect(new URL(next, req.url), { headers: { "Cache-Control": "no-store" } });
}
