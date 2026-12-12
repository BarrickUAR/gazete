// Yönetim paneli kök düzeni (ayrı kök: dil önekli site düzeninden bağımsız, Türkçe, dizine eklenmez).
import Link from "next/link";
import type { Metadata } from "next";
import {
  Bodoni_Moda,
  Fira_Sans,
  Fira_Sans_Condensed,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  IBM_Plex_Sans_Arabic,
  IBM_Plex_Sans_Condensed,
  Libre_Caslon_Display,
  Libre_Caslon_Text,
  Noto_Naskh_Arabic,
  Roboto,
  Roboto_Condensed,
  Roboto_Mono,
} from "next/font/google";
import { Monogram } from "@/brand/logo";
import { LogoutButton } from "@/components/auth-forms";
import { SessionKeeper } from "@/components/session-keeper";
import { requireStaff, ROLE_LABEL } from "@/lib/admin/auth";
import type { Perm } from "@/lib/admin/perms";
import { AdminBell } from "@/components/notifications/admin-bell";
import { NotificationToaster } from "@/components/notifications/toaster";
import { AdminNav } from "./nav";
import "../globals.css";

const plex = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--f-plex" });
const mono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--f-mono", preload: false });
const plexar = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600"], variable: "--f-plexar", preload: false });
const naskh = Noto_Naskh_Arabic({ subsets: ["arabic"], weight: ["400", "600"], variable: "--f-naskh", preload: false });

// Yazı önizlemesi sitenin yazı tiplerini kullanır (yalnız önizleme açılınca indirilir).
const roboto = Roboto({ subsets: ["latin", "latin-ext"], weight: ["300", "400", "500", "700"], style: ["normal", "italic"], variable: "--f-roboto", preload: false });
const rcond = Roboto_Condensed({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--f-rcond", preload: false });
const rmono = Roboto_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--f-rmono", preload: false });
const bod = Bodoni_Moda({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], axes: ["opsz"], variable: "--f-bod", preload: false });
const cond = IBM_Plex_Sans_Condensed({ subsets: ["latin", "latin-ext"], weight: ["500", "600"], variable: "--f-cond", preload: false });
const lcd = Libre_Caslon_Display({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--f-lcd", preload: false });
const lct = Libre_Caslon_Text({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--f-lct", preload: false });
const ws = Fira_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--f-ws", preload: false });
const fsc = Fira_Sans_Condensed({ subsets: ["latin", "latin-ext"], weight: ["500", "600"], variable: "--f-fsc", preload: false });

export const metadata: Metadata = { title: { default: "Yönetim", template: "%s · Yönetim" }, robots: { index: false, follow: false } };

export type NavItem = { href: string; label: string; need: Perm | "staff"; group: "İçerik" | "Okurlar" | "Yönetim" };
const ITEMS: NavItem[] = [
  { href: "/yonetim", label: "Pano", need: "staff", group: "İçerik" },
  { href: "/yonetim/bildirimler", label: "Bildirimler", need: "staff", group: "İçerik" },
  { href: "/yonetim/yazilar", label: "Yazılar", need: "posts.write", group: "İçerik" },
  { href: "/yonetim/yazilar/yeni", label: "Yeni yazı", need: "posts.write", group: "İçerik" },
  { href: "/yonetim/medya", label: "Görseller", need: "media.upload", group: "İçerik" },
  { href: "/yonetim/kategoriler", label: "Kategoriler", need: "taxonomy.manage", group: "İçerik" },
  { href: "/yonetim/sosyal", label: "Sosyal paylaşım", need: "social.manage", group: "İçerik" },
  { href: "/yonetim/uyeler", label: "Üyeler", need: "members.view", group: "Okurlar" },
  { href: "/yonetim/aboneler", label: "Aboneler", need: "subscribers.view", group: "Okurlar" },
  { href: "/yonetim/mesajlar", label: "Mesajlar", need: "messages.view", group: "Okurlar" },
  { href: "/yonetim/yorumlar", label: "Yorumlar", need: "comments.moderate", group: "Okurlar" },
  { href: "/yonetim/begeniler", label: "Beğeniler", need: "members.view", group: "Okurlar" },
  { href: "/yonetim/kullanicilar", label: "Ekip ve yetkiler", need: "users.manage", group: "Yönetim" },
  { href: "/yonetim/ayarlar", label: "Site ayarları", need: "settings.manage", group: "Yönetim" },
  { href: "/yonetim/kayitlar", label: "İşlem kayıtları", need: "audit.view", group: "Yönetim" },
  { href: "/yonetim/marka", label: "Marka kılavuzu", need: "staff", group: "Yönetim" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role, perms, title } = await requireStaff("author");
  const items = ITEMS.filter((i) => i.need === "staff" || perms.includes(i.need));
  return (
    <html lang="tr" className={[plex, mono, plexar, naskh, bod, cond, lcd, lct, ws, fsc, roboto, rcond, rmono].map((f) => f.variable).join(" ")}>
      <body>
        <SessionKeeper />
        <NotificationToaster />
        <div className="t-admin min-h-screen bg-bg font-ui text-fg lg:grid lg:grid-cols-[264px_1fr]">
          <aside className="border-b border-line bg-bg-2 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-e">
            <div className="flex items-center justify-between gap-3 px-5 py-5">
              <Link href="/yonetim" className="flex items-center gap-3">
                <Monogram size={34} />
                <span>
                  <span className="block text-[17px] font-semibold leading-tight">Çetiner Çetin</span>
                  <span className="block text-[13px] text-muted">Yönetim paneli</span>
                </span>
              </Link>

              <div className="flex items-center gap-2">
                <AdminBell />
                <a href="/" target="_blank" rel="noopener" className="rounded-lg border border-line-2 px-3 py-2 text-[14px] text-fg-3 hover:border-fg-3 hover:text-fg lg:hidden">Site ↗</a>
              </div>
            </div>
            <AdminNav items={items} />
            <div className="hidden border-t border-line px-5 py-4 lg:block">
              <p className="truncate text-[15px] font-semibold">{user.email}</p>
              <p className="mt-0.5 text-[14px] text-muted">{title || ROLE_LABEL[role]}</p>
              <div className="mt-3 flex items-center gap-2">

                <a href="/" target="_blank" rel="noopener" className="inline-flex min-h-10 items-center rounded-lg border border-line-2 px-3.5 text-[15px] font-medium text-fg-2 hover:border-fg-3">Siteyi aç ↗</a>
                <LogoutButton lang="tr" className="inline-flex min-h-10 items-center rounded-lg border border-line-2 px-3.5 text-[15px] font-medium text-fg-2 hover:border-[#e7b4b4] hover:text-[#a42828]" />
              </div>
            </div>
          </aside>
          <main className="min-w-0 px-4 py-7 sm:px-6 lg:px-10 lg:py-9">
            <div className="mx-auto max-w-[1480px]">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
