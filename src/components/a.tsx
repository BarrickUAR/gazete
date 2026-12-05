// Site içi bağlantı: Next.js istemci yönlendirmesi (sayfa yeniden yüklenmez, hedef önceden getirilir).
// Dış adres, mailto/tel, sayfa içi çapa, API (PDF), dosya beslemeleri (xml/txt) ve ayrı uygulama olan /yonetim
// normal <a> olarak kalır. Dil değiştirme bağlantıları bilerek <a> kullanır (tam yükleme; fontlar/yön sıfırlanır).
import Link from "next/link";
import type { ComponentProps } from "react";

const PLAIN = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)|^\/(?:api|yonetim)(?:\/|$|\?)|\.(?:xml|txt|pdf)(?:[?#]|$)/i;

export function A({ href, ...rest }: Omit<ComponentProps<"a">, "href"> & { href: string }) {
  if (PLAIN.test(href)) return <a href={href} {...rest} />;
  return <Link href={href} {...rest} />;
}
