"use client";
// Açık sekmede oturumu canlı tutar: tarayıcı istemcisi erişim belirtecini süresi dolmadan yeniler ve çereze yazar,
// böylece sunucu bileşenleri (yönetim paneli) her zaman geçerli belirteç görür.
import { useEffect } from "react";
import { browserClient } from "@/lib/supabase/browser";

export function SessionKeeper() {
  useEffect(() => {
    void browserClient()?.auth.getSession();
  }, []);
  return null;
}
