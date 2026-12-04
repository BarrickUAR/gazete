// Rapor PDF indirme. Kilitli raporlarda abonelik sunucuda doğrulanır; dosya özel kovadan service_role ile okunup akıtılır.
// Yayımlanmamış rapor PDF'ine yalnız personel (önizleme / editör) erişebilir.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { href, withQuery } from "@/i18n/routes";
import { currentUser, hasAccess, roleOf } from "@/lib/access";
import { privatePath, PRIVATE_BUCKET } from "@/lib/report-pdf";
import { hasServiceRole, serviceClient } from "@/lib/supabase/clients";

export const dynamic = "force-dynamic";

const Id = z.string().min(1).max(80).regex(/^[\w-]+$/);
const noStore = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(req: NextRequest, ctx: RouteContext<"/api/rapor/[id]/pdf">) {
  const { id: raw } = await ctx.params;
  const id = Id.safeParse(raw);
  const qLang = req.nextUrl.searchParams.get("lang") ?? "tr";
  const lang = isLocale(qLang) ? qLang : "tr";
  if (!id.success || !hasServiceRole()) return new NextResponse("Bulunamadı", { status: 404, headers: noStore });

  const db = serviceClient();
  const { data: post } = await db
    .from("posts")
    .select("id,type,status,is_premium,report_pdf,post_translations(locale,slug)")
    .eq("id", id.data)
    .maybeSingle();
  if (!post || post.type !== "rapor" || !post.report_pdf) return new NextResponse("Bulunamadı", { status: 404, headers: noStore });

  const user = await currentUser();
  const staff = roleOf(user) !== "subscriber";
  // Yayında değilse (taslak, zamanlanmış…) varlığını da sızdırma.
  const live = post.status === "published";
  if (!live && !staff) return new NextResponse("Bulunamadı", { status: 404, headers: noStore });

  if (post.is_premium && !staff) {
    const access = await hasAccess();
    if (!access.ok) {
      const tx = (post.post_translations as { locale: string; slug: string }[]) ?? [];
      const slug = tx.find((t) => t.locale === lang)?.slug ?? tx[0]?.slug;
      const back = slug ? href(lang, "report", slug) : href(lang, "reports");
      const to = access.reason === "anon" ? withQuery(href(lang, "login"), { next: back }) : withQuery(href(lang, "subscribe"), { next: back });
      return NextResponse.redirect(new URL(to, req.url), { status: 303, headers: noStore });
    }
  }

  const tx = (post.post_translations as { locale: string; slug: string }[]) ?? [];
  const name = `${(tx.find((t) => t.locale === lang)?.slug ?? tx[0]?.slug ?? "rapor").replace(/[^\w-]/g, "")}.pdf`;
  const headers = {
    ...noStore,
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${name}"`,
    "X-Content-Type-Options": "nosniff",
  };

  const path = privatePath(post.report_pdf);
  if (path) {
    const { data, error } = await db.storage.from(PRIVATE_BUCKET).download(path);
    if (error || !data) return new NextResponse("Dosya bulunamadı", { status: 404, headers: noStore });
    return new NextResponse(data.stream(), { headers });
  }

  // Eski kayıtlar: herkese açık Supabase kovasındaki dosya (yalnız kendi projemizin adresi).
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (base && post.report_pdf.startsWith(`${base.replace(/\/$/, "")}/storage/v1/object/public/`)) {
    const r = await fetch(post.report_pdf);
    if (!r.ok || !r.body) return new NextResponse("Dosya bulunamadı", { status: 404, headers: noStore });
    return new NextResponse(r.body, { headers });
  }
  return new NextResponse("Bulunamadı", { status: 404, headers: noStore });
}
