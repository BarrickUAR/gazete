"use client";
// Geri alınamaz işlemler için onay isteyen gönder düğmesi (form action'ı sunucu aksiyonu kalır).
import { useFormStatus } from "react-dom";

export function ConfirmButton({ message, className, children }: { message: string; className: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
