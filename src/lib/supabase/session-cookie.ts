// Oturum çerezinden erişim belirtecinin süresini (ağ çağrısı yapmadan) okur.
// Neden: sunucu bileşenleri çerez yazamaz. Süresi dolmuş belirteçle getUser() çağrılırsa Supabase yenileme
// belirtecini döndürür (rotation) ama yenisi çereze yazılamaz; eski belirteç sonra yeniden kullanılınca oturum
// düşebilir. Bu yüzden korumalı sayfalar süresi dolmuşsa önce /api/auth/yenile'ye (route handler, çerez yazabilir) gider.
import { cookies } from "next/headers";

const REF = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname.split(".")[0];
  } catch {
    return "";
  }
})();

function decode(v: string): { expires_at?: number } | null {
  try {
    const raw = v.startsWith("base64-") ? atob(v.slice(7).replace(/-/g, "+").replace(/_/g, "/")) : v;
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** "none": oturum çerezi yok · "fresh": geçerli · "expired": süresi dolmuş/dolmak üzere (yenilenmeli). */
export async function sessionCookieState(): Promise<"none" | "fresh" | "expired"> {
  if (!REF) return "none";
  const store = await cookies();
  const base = `sb-${REF}-auth-token`;
  let value = store.get(base)?.value;
  if (!value) {
    const parts: string[] = [];
    for (let i = 0; ; i++) {
      const c = store.get(`${base}.${i}`)?.value;
      if (!c) break;
      parts.push(c);
    }
    value = parts.join("") || undefined;
  }
  if (!value) return "none";
  const s = decode(value);
  if (!s?.expires_at) return "expired";
  return s.expires_at * 1000 < Date.now() + 30_000 ? "expired" : "fresh";
}
