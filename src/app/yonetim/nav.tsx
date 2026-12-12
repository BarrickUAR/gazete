"use client";
// Yönetim menüsü: gruplu, ikonlu, büyük tıklama alanları; next/link ile (sayfalar arası tam yükleme yok).
// Masaüstünde yan sütun, mobilde yatay kaydırılan şerit.
import {
  Heart,
  Bell,
  BookOpen,
  CreditCard,
  FileText,
  FolderTree,
  History,
  ImageIcon,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Settings,
  Share2,
  ShieldCheck,
  SquarePen,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CountBadge } from "@/components/notifications/admin-bell";
import { useNotifications } from "@/components/notifications/store";
import type { NavItem } from "./layout";

const ICON: Record<string, LucideIcon> = {
  "/yonetim": LayoutDashboard,
  "/yonetim/bildirimler": Bell,
  "/yonetim/yazilar": FileText,
  "/yonetim/yazilar/yeni": SquarePen,
  "/yonetim/medya": ImageIcon,
  "/yonetim/kategoriler": FolderTree,
  "/yonetim/sosyal": Share2,
  "/yonetim/uyeler": Users,
  "/yonetim/aboneler": CreditCard,
  "/yonetim/mesajlar": Mail,
  "/yonetim/yorumlar": MessageSquare,
  "/yonetim/begeniler": Heart,
  "/yonetim/kullanicilar": ShieldCheck,
  "/yonetim/ayarlar": Settings,
  "/yonetim/kayitlar": History,
  "/yonetim/marka": BookOpen,
};

export function AdminNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const { unread } = useNotifications();
  const active = (h: string) =>
    h === "/yonetim" ? path === h : path === h || (path.startsWith(h + "/") && !items.some((i) => i.href !== h && path.startsWith(i.href) && i.href.length > h.length));
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <nav aria-label="Yönetim" className="overflow-x-auto px-3 pb-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-4">
      <div className="flex gap-1 lg:block lg:space-y-5">
        {groups.map((g) => (
          <div key={g} className="contents lg:block">
            <p className="hidden px-3 pb-1.5 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-muted lg:block">{g}</p>
            <ul className="contents lg:flex lg:flex-col lg:gap-0.5">
              {items
                .filter((i) => i.group === g)
                .map((i) => {
                  const Icon = ICON[i.href] ?? FileText;
                  const on = active(i.href);
                  const primary = i.href === "/yonetim/yazilar/yeni";
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        aria-current={on ? "page" : undefined}
                        className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-[15.5px] transition-colors duration-150 ${
                          on ? "bg-accent/10 font-semibold text-accent" : primary ? "font-medium text-accent hover:bg-accent/10" : "text-fg-2 hover:bg-bg-3 hover:text-fg"
                        }`}
                      >
                        <Icon aria-hidden className="h-[19px] w-[19px] shrink-0" strokeWidth={1.75} />
                        <span className="flex-1">{i.label}</span>
                        {i.href === "/yonetim/bildirimler" && <CountBadge n={unread} />}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
