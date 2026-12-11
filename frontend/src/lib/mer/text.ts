// ─────────────────────────────────────────────────────────────────────────────
// Shared search-text normalisation for MER admin (vi + en).
//
// One implementation for every search/filter box so matching behaves the
// same everywhere: trim, collapse whitespace, lowercase, strip
// Vietnamese diacritics (NFD + combining marks, đ/Đ → d) and turn
// punctuation into spaces. "  Khách   Hàng! " and "khach hang" therefore
// match, as do "Đơn-hàng" and "don hang".
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalise arbitrary input into a comparable search string.
 * Non-string values are stringified; null/undefined become "".
 */
export function normalizeSearchText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * True when the normalised query appears in any of the fields.
 * An empty (or punctuation-only) query matches everything, so list
 * screens can call this unconditionally while filtering.
 */
export function matchesSearch(query: unknown, ...fields: unknown[]): boolean {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  return fields.some(field => normalizeSearchText(field).includes(needle));
}
