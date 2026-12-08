// Yönetim paneli yetki kapısı (yalnız sunucu). Rol ve kişiye özel izinler app_metadata'dan okunur
// (getUser her istekte yetkilendirme sunucusundan taze okur); yalnızca sunucu (service_role) yazar.
import { redirect } from "next/navigation";
import { currentUser, ensureFreshSession, roleOf } from "../access";
import { hasSupabase, serviceClient } from "../supabase/clients";
import type { Role } from "../types";
import { permsOf, type Perm } from "./perms";

const rank: Record<Role, number> = { subscriber: 0, author: 1, editor: 2, admin: 3 };

export const can = (role: Role, min: Role) => rank[role] >= rank[min];

type Need = Role | Perm;
const isRole = (n: Need): n is Role => n in rank;

async function load() {
  const user = hasSupabase() ? await currentUser() : null;
  const role = roleOf(user);
  const perms = permsOf(role, user?.app_metadata);
  const title = typeof user?.app_metadata?.title === "string" ? (user.app_metadata.title as string) : null;
  return { user, role, perms, title };
}

const ok = (ctx: { role: Role; perms: Perm[] }, need: Need) => (isRole(need) ? can(ctx.role, need) : ctx.perms.includes(need));

/** Sayfa için: yetkisizse girişe/panoya yönlendirir. `need` bir rol (en az) ya da izin olabilir. */
export async function requireStaff(need: Need = "author", path = "/yonetim") {
  if (!hasSupabase()) redirect("/giris");
  await ensureFreshSession(path);
  const ctx = await load();
  if (!ctx.user) redirect(`/giris?next=${encodeURIComponent("/yonetim")}`);
  if (!can(ctx.role, "author")) redirect("/hesabim");
  if (!ok(ctx, need)) redirect("/yonetim?hata=" + encodeURIComponent("Bu bölüm için yetkiniz yok."));
  return { ...ctx, user: ctx.user };
}

/** Sunucu aksiyonu için: yetkisizse hata fırlatır (yönlendirme yerine). */
export async function assertStaff(need: Need = "author") {
  const ctx = await load();
  if (!ctx.user || !can(ctx.role, "author") || !ok(ctx, need)) throw new Error("Yetkiniz yok");
  return { ...ctx, user: ctx.user };
}

export async function audit(actor: string, action: string, entity: string, entityId?: string | null, meta: Record<string, unknown> = {}) {
  await serviceClient().from("audit_log").insert({ actor, action, entity, entity_id: entityId ?? null, meta });
}

export const ROLE_LABEL: Record<Role, string> = { admin: "Yönetici", editor: "Editör", author: "Yazar", subscriber: "Okur" };
