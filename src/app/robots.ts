import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Yönetim, API, önizleme ve hesap sayfaları taranmaz. /og/ görselleri sosyal ağ botları için açık kalır.
export default function robots(): MetadataRoute.Robots {
  const priv = ["/yonetim", "/api/", "/onizleme", "/hesabim", "/giris", "/kayit"];
  const disallow = [...priv, ...["en", "ar"].flatMap((l) => [`/${l}/preview`, `/${l}/account`, `/${l}/login`, `/${l}/register`, `/${l}/onizleme`])];
  return {
    rules: [{ userAgent: "*", allow: "/", disallow }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
