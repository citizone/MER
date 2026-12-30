// Chuan hoa tim kiem: bo dau tieng Viet, hoa/thuong, khoang trang thua.
export function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/\s+/g, " ").trim();
}
export function matchesSearch(query: string, ...fields: string[]): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  return fields.some((f) => normalizeSearchText(f || "").includes(q));
}
