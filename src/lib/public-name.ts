// Yorumlarda herkese görünen ad. Ad girmemiş üyede profil adı e-postanın "@" öncesidir (kayıt tetikleyicisi):
// bu e-posta adresini ele verir (KVKK), bu yüzden gösterilmez → boş döner, arayüz "Okur" yazar.
export function publicName(display: string | null | undefined, email: string | null | undefined): string {
  const n = (display ?? "").trim();
  const local = (email ?? "").split("@")[0].trim().toLocaleLowerCase("tr");
  if (!n || (local && n.toLocaleLowerCase("tr") === local)) return "";
  return n.slice(0, 80);
}
