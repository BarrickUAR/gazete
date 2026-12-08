"use client";
// Ekip üyesi yetki formu: hazır görev şablonu seç → izinler kendiliğinden işaretlenir;
// tek tek izin açıp kapatınca "Özel" olur. Sunucu (setUserAccess) aynı kuralları yeniden uygular.
import { useMemo, useState } from "react";
import { setUserAccess } from "@/app/actions/admin";
import { SubmitButton, VForm } from "@/components/form-kit";
import { PERM_GROUPS, PERMS, PRESETS, roleFor, type Perm, type PresetId } from "@/lib/admin/perms";
import type { Role } from "@/lib/types";
import { btn, input, label } from "./ui";

type Choice = PresetId | "custom" | "subscriber";

export function AccessForm({
  userId,
  back,
  role,
  perms,
  title,
  preset,
  self,
}: {
  userId: string;
  back: string;
  role: Role;
  perms: Perm[];
  title: string | null;
  preset: PresetId | "custom" | "subscriber";
  self: boolean;
}) {
  const [choice, setChoice] = useState<Choice>(preset);
  const [set, setSet] = useState<Set<Perm>>(new Set(perms));
  const [name, setName] = useState(title ?? "");

  const effRole: Role = useMemo(() => {
    if (choice === "subscriber") return "subscriber";
    if (choice === "custom") return roleFor([...set]);
    return PRESETS.find((p) => p.id === choice)!.role;
  }, [choice, set]);

  const pick = (c: Choice) => {
    setChoice(c);
    const p = PRESETS.find((x) => x.id === c);
    if (p) {
      setSet(new Set(p.perms));
      if (!name || PRESETS.some((x) => x.title === name)) setName(p.title);
    }
    if (c === "subscriber") setSet(new Set());
  };
  const toggle = (k: Perm) => {
    const n = new Set(set);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    setSet(n);
    setChoice("custom");
  };

  if (self)
    return <p className="text-[15px] text-fg-3">Kendi yetkinizi değiştiremezsiniz. Başka bir yönetici değiştirebilir.</p>;

  const isAdmin = choice === "admin";
  return (
    <VForm action={setUserAccess} className="space-y-5" confirm={choice === "subscriber" ? "Bu kişi ekipten çıkarılsın mı? Panele bir daha giremez." : undefined}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="preset" value={choice} />

      <fieldset>
        <legend className={label}>Görev</legend>
        <div className="grid gap-2">
          {PRESETS.map((p) => (
            <label
              key={p.id}
              className={`flex cursor-pointer gap-3 rounded-lg border px-4 py-3 transition-colors duration-150 ${choice === p.id ? "border-accent bg-accent/5" : "border-line-2 hover:border-fg-3"}`}
            >
              <input type="radio" name="_preset" checked={choice === p.id} onChange={() => pick(p.id)} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
              <span>
                <span className="block text-[16px] font-semibold">{p.title}</span>
                <span className="mt-0.5 block text-[14px] leading-[1.45] text-fg-3">{p.help}</span>
              </span>
            </label>
          ))}
          <label className={`flex cursor-pointer gap-3 rounded-lg border px-4 py-3 ${choice === "custom" ? "border-accent bg-accent/5" : "border-line-2 hover:border-fg-3"}`}>
            <input type="radio" name="_preset" checked={choice === "custom"} onChange={() => setChoice("custom")} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
            <span>
              <span className="block text-[16px] font-semibold">Özel</span>
              <span className="mt-0.5 block text-[14px] leading-[1.45] text-fg-3">Aşağıdaki yetkileri tek tek siz seçersiniz.</span>
            </span>
          </label>
          <label className={`flex cursor-pointer gap-3 rounded-lg border px-4 py-3 ${choice === "subscriber" ? "border-[#e7b4b4] bg-[#fdf2f2]" : "border-line-2 hover:border-fg-3"}`}>
            <input type="radio" name="_preset" checked={choice === "subscriber"} onChange={() => pick("subscriber")} className="mt-1 h-4 w-4 accent-[#a42828]" />
            <span>
              <span className="block text-[16px] font-semibold">Ekipten çıkar (okur)</span>
              <span className="mt-0.5 block text-[14px] leading-[1.45] text-fg-3">Panele giremez; sitede normal okur olarak kalır.</span>
            </span>
          </label>
        </div>
      </fieldset>

      {choice !== "subscriber" && (
        <>
          <label className="block">
            <span className={label}>Görünen unvan (isteğe bağlı)</span>
            <input name="title" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="ör. Dış haberler editörü" className={input} />
          </label>

          <fieldset>
            <legend className={label}>Yetkiler {isAdmin && <span className="font-normal text-muted">· yönetici her şeye erişir</span>}</legend>
            <div className="space-y-4">
              {PERM_GROUPS.map((g) => (
                <div key={g}>
                  <p className="mb-1.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{g}</p>
                  <ul className="divide-y divide-line rounded-lg border border-line">
                    {PERMS.filter((p) => p.group === g).map((p) => {
                      const adminOnly = p.key === "users.manage";
                      const disabled = isAdmin || adminOnly;
                      const on = isAdmin || set.has(p.key);
                      return (
                        <li key={p.key}>
                          <label className={`flex gap-3 px-3.5 py-2.5 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-bg"}`}>
                            <input
                              type="checkbox"
                              name={disabled ? undefined : "perm"}
                              value={p.key}
                              checked={on}
                              disabled={disabled}
                              onChange={() => toggle(p.key)}
                              className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
                            />
                            <span>
                              <span className="block text-[15px] font-medium">{p.label}</span>
                              <span className="block text-[13.5px] leading-[1.45] text-fg-3">
                                {p.help}
                                
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </fieldset>
        </>
      )}

      <div className="rounded-lg bg-bg-3 px-4 py-3 text-[14px] text-fg-2">
        {choice === "subscriber"
          ? "Kaydedince kişi ekipten çıkar."
          : isAdmin
            ? "Yönetici: tüm yetkiler."
            : `${set.size} yetki seçili${choice === "custom" ? ` · temel rol: ${effRole === "editor" ? "Editör" : "Yazar"}` : ""}.`}
        {role !== effRole && effRole !== "subscriber" && <span className="text-muted"> Rol değişikliği hemen geçerli olur.</span>}
      </div>

      <SubmitButton className={`${choice === "subscriber" ? btn.danger : btn.primary} w-full`} pendingText="Kaydediliyor…">
        {choice === "subscriber" ? "Ekipten çıkar" : "Yetkileri kaydet"}
      </SubmitButton>
    </VForm>
  );
}
