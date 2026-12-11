"use client";
// Tarayıcıdan dosya yükleme: imzalı adres al → orijinali doğrudan depoya yükle → sunucu işlesin (WebP + küçük boylar).
import { finishUpload, startUpload, type UploadResult } from "@/app/actions/media";
import { browserClient } from "@/lib/supabase/browser";

export async function uploadFile(file: File, meta: { alt?: string; caption?: string; credit?: string } = {}): Promise<UploadResult> {
  const sb = browserClient();
  if (!sb) return { ok: false, error: "Depolama yapılandırılmamış." };
  const s = await startUpload({ type: file.type, size: file.size });
  if (!s.ok) return s;
  const { error } = await sb.storage.from(s.bucket).uploadToSignedUrl(s.path, s.token, file, { contentType: file.type });
  if (error) return { ok: false, error: "Dosya yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin." };
  const fd = new FormData();
  fd.set("id", s.id);
  fd.set("path", s.path);
  fd.set("alt", meta.alt ?? "");
  fd.set("caption", meta.caption ?? "");
  fd.set("credit", meta.credit ?? "");
  return finishUpload(fd);
}
