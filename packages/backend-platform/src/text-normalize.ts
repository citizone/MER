/**
 * Search-text normalization (MER i18n standard).
 *
 * Every backend list/search/filter path that matches free text must go
 * through {@link normalizeSearchText} / {@link matchesSearch} so a query
 * finds the same rows regardless of how it was typed: letter case,
 * Vietnamese diacritics, extra whitespace and punctuation are all
 * insignificant. Example: `"  dien   thoai "` matches `"Điện thoại"`,
 * and `"ĐIỆN-THOẠI"` matches `"dien thoai"`.
 *
 * Exact-match rules are deliberately NOT relaxed by this helper:
 * dedicated filters/lookups for SKU, email, phone, codes, slugs, ids and
 * enum/status values keep their existing exact (or domain-normalized,
 * e.g. `normalizeSku`, trimmed/lowercased email) semantics. Only
 * free-text search fields are normalized here; when such a field happens
 * to hold a SKU/email/phone/code, the normalized substring rule applies
 * to that search field only, never to the exact filter.
 */

/**
 * Canonical form of a search string or searchable field:
 * trim, collapse every whitespace run to one space, lowercase, strip
 * diacritics (NFD + combining-mark removal, with `đ`/`Đ` mapped to `d`
 * because they do not decompose), and turn punctuation/symbols into
 * spaces. Non-string scalars (number/bigint/boolean) are stringified;
 * null/undefined/objects/arrays normalize to `""`.
 */
export function normalizeSearchText(value: unknown): string {
	const text =
		typeof value === "string"
			? value
			: typeof value === "number" ||
				  typeof value === "bigint" ||
				  typeof value === "boolean"
				? String(value)
				: "";
	if (text.length === 0) return "";
	return text
		.replace(/[đĐ]/g, "d")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim()
		.replace(/\s+/g, " ");
}

/**
 * True when `query` matches any of `fields` under
 * {@link normalizeSearchText}. An empty/blank query matches everything
 * (no filter). Matching is substring-based; a space-free comparison is
 * also tried so spacing variants of phone numbers / SKUs / compound
 * words still match (`"0901 234 567"` finds `"0901234567"`).
 */
export function matchesSearch(query: unknown, ...fields: unknown[]): boolean {
	const needle = normalizeSearchText(query);
	if (needle.length === 0) return true;
	const compactNeedle = needle.replace(/ /g, "");
	return fields.some((field) => {
		const haystack = normalizeSearchText(field);
		if (haystack.length === 0) return false;
		return (
			haystack.includes(needle) ||
			haystack.replace(/ /g, "").includes(compactNeedle)
		);
	});
}

// Precomposed Latin/Vietnamese letters and their base letter, mirroring
// the NFD + combining-mark stripping above for SQL `translate()`.
const SQL_TRANSLATE_FROM =
	"ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝàáâãäåçèéêëìíîïñòóôõöùúûüýÿĂăĐđĨĩƠơƯưẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẸẹẺẻẼẽẾếỀềỂểỄễỆệỈỉỊịỌọỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỤụỦủỨứỪừỬửỮữỰựỲỳỴỵỶỷỸỹ";
const SQL_TRANSLATE_TO =
	"aaaaaaceeeeiiiinooooouuuuyaaaaaaceeeeiiiinooooouuuuyyaaddiioouuaaaaaaaaaaaaaaaaaaaaaaaaeeeeeeeeeeeeeeeeiiiioooooooooooooooooooooooouuuuuuuuuuuuuuyyyyyyyy";

const SQL_COLUMN_PATTERN =
	/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/;

/**
 * PostgreSQL expression equivalent to {@link normalizeSearchText} for a
 * text column, for search paths that filter in SQL instead of memory.
 * `column` must be a trusted literal column reference (never user
 * input); anything else throws. Pair it with a parameter bound to
 * `%${normalizeSearchText(query)}%` (and optionally the space-free
 * variant `%${normalizeSearchText(query).replace(/ /g, "")}%` against
 * `replace(<expr>, ' ', '')`, mirroring {@link matchesSearch}).
 */
export function searchTextSqlExpression(column: string): string {
	if (!SQL_COLUMN_PATTERN.test(column)) {
		throw new Error(`Invalid SQL column reference: ${column}`);
	}
	return `trim(regexp_replace(lower(translate(coalesce(${column}, ''), '${SQL_TRANSLATE_FROM}', '${SQL_TRANSLATE_TO}')), '[^a-z0-9]+', ' ', 'g'))`;
}
