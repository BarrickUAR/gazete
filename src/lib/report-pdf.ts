// Rapor PDF'lerinin saklama kuralı. PDF'ler herkese açık "media" kovasına değil, özel "reports" kovasına yüklenir;
// posts.report_pdf alanında "private:reports/<yol>" olarak tutulur. Dosya yalnız /api/rapor/[id]/pdf üzerinden,
// kilitli raporlarda abonelik doğrulandıktan sonra sunucuda (service_role) okunup akıtılır.
export const PRIVATE_BUCKET = "reports";
export const PRIVATE_PREFIX = `private:${PRIVATE_BUCKET}/`;
const PATH_RE = /^private:reports\/\d{4}\/\d{2}\/[\w-]+\.pdf$/;

export const isPrivateRef = (v: string) => PATH_RE.test(v);
export const privatePath = (v: string) => (isPrivateRef(v) ? v.slice(PRIVATE_PREFIX.length) : null);
