"use client";
// Yönetim paneli düzenleme penceresi (yerel <dialog>): Esc, dışarı tıklama, × ve Vazgeç ile kapanır;
// kaydetme başarılı olunca (sunucu aksiyonu ?ok= ile döner) kendiliğinden kapanır, hata olursa (?hata=) pencerede gösterilir.
// İçerik sunucu bileşeni olabilir (formlar sunucu aksiyonuna gider). Odak pencereye kilitlenir, kapanınca açan düğmeye döner.
import { X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { btn } from "./ui";

export function EditDialog({
  trigger,
  triggerClass = `${btn.secondary} py-1.5`,
  title,
  subtitle,
  formId,
  submitLabel = "Kaydet",
  footerStart,
  children,
  wide = true,
}: {
  trigger: ReactNode;
  triggerClass?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Alt çubuktaki Kaydet düğmesinin gönderdiği formun id'si */
  formId?: string;
  submitLabel?: string;
  /** Alt çubuğun solu (ör. "sitede aç" bağlantısı) */
  footerStart?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const sp = useSearchParams();
  const key = sp.toString();
  // Pencere açılırken adres çubuğunun durumu: sonradan gelen ?ok / ?hata bu pencerenin işleminin sonucudur.
  const [openedKey, setOpenedKey] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (d?.open && openedKey !== null && key !== openedKey && sp.get("ok")) d.close();
  }, [key, openedKey, sp]);

  const error = openedKey !== null && key !== openedKey ? sp.get("hata") : null;

  return (
    <>
      <button
        type="button"
        className={triggerClass}
        onClick={() => {
          setOpenedKey(key);
          ref.current?.showModal();
        }}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => setOpenedKey(null)}
        // Arka plana (pencerenin dışına) tıklayınca kapan
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className={`admin-dialog t-admin m-auto flex max-h-[min(88vh,900px)] flex-col overflow-hidden rounded-xl border border-line bg-bg-2 p-0 text-fg shadow-lg backdrop:bg-black/45 [&:not([open])]:hidden`}
        style={{ width: `min(94vw, ${wide ? 920 : 640}px)` }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[17px] font-semibold leading-snug">
              {title}
            </h2>
            {subtitle && <div className="mt-1 flex flex-wrap items-center gap-2 text-[13.5px] text-muted">{subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Kapat"
            className="-me-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-bg-3 hover:text-fg"
          >
            <X size={18} strokeWidth={1.75} aria-hidden />
          </button>
        </header>
        {error && (
          <p role="alert" className="mx-5 mt-4 rounded-lg border border-[#e7b4b4] bg-[#fdf2f2] px-3.5 py-2.5 text-[14.5px] text-[#a42828]">
            {error}
          </p>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {formId && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg px-5 py-3">
            <div className="text-[14px] text-muted">{footerStart}</div>
            <div className="flex gap-2">
              <button type="button" onClick={() => ref.current?.close()} className={btn.secondary}>
                Vazgeç
              </button>
              <button type="submit" form={formId} className={btn.primary}>
                {submitLabel}
              </button>
            </div>
          </footer>
        )}
      </dialog>
    </>
  );
}
