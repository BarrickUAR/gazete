// Önizlemede gösterilen site adresi (istemcide güvenle okunabilen NEXT_PUBLIC değişkeni).
export const SITE_HOST = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://cetinercetin.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
