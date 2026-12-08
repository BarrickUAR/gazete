"use server";
// Sosyal paylaşım kuyruğu yönetimi (editör+): yeniden dene, atla, paylaşım metnini düzenle.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertStaff, audit } from "@/lib/admin/auth";
import { serviceClient } from "@/lib/supabase/clients";

const P = "/yonetim/sosyal";

async function guard(back: string) {
  try {
    return await assertStaff("social.manage");
  } catch {
    redirect(`${back}?hata=${encodeURIComponent("Bu işlem için editör yetkisi gerekir.")}`);
  }
}

const Input = z.object({
  id: z.coerce.number().int().positive(),
  intent: z.enum(["retry", "skip", "message"]),
  message: z.string().trim().max(2000).default(""),
  back: z.string().startsWith("/yonetim/sosyal").max(300).default(P),
});

export async function updateSocialPost(fd: FormData) {
  const raw = Object.fromEntries(fd);
  const back = typeof raw.back === "string" && raw.back.startsWith(P) ? raw.back : P;
  const { user } = await guard(back);
  const p = Input.safeParse(raw);
  const sep = back.includes("?") ? "&" : "?";
  if (!p.success) redirect(`${back}${sep}hata=${encodeURIComponent("Geçersiz istek.")}`);
  const { id, intent, message } = p.data;
  const db = serviceClient();
  const patch =
    intent === "retry"
      ? { status: "queued", attempts: 0, error: null }
      : intent === "skip"
        ? { status: "skipped" }
        : { message };
  // Gönderilmiş paylaşım değiştirilemez (dış ağda yayımlandı).
  const { error, count } = await db.from("social_posts").update(patch, { count: "exact" }).eq("id", id).neq("status", "sent");
  if (error || !count) redirect(`${back}${sep}hata=${encodeURIComponent(error?.message ?? "Gönderilmiş paylaşım değiştirilemez.")}`);
  await audit(user.id, `social.${intent}`, "social_posts", String(id));
  revalidatePath(P);
  const msg = intent === "retry" ? "Paylaşım yeniden kuyruğa alındı." : intent === "skip" ? "Paylaşım atlandı." : "Paylaşım metni kaydedildi.";
  redirect(`${back}${sep}ok=${encodeURIComponent(msg)}`);
}
