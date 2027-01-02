/**
 * Search-text normalization (MER i18n standard) now lives in the shared
 * core (`packages/i18n/src/core.ts`, work 011-019) so backend, web and
 * admin normalize identically. This module keeps the PostgreSQL twin
 * of that rule for search paths that filter in SQL instead of memory.
 * Exact-match rules (SKU/email/phone/code/slug/enum) are deliberately
 * NOT relaxed by the core helper; only free-text search fields are.
 */
export { matchesSearch, normalizeSearchText } from "../../i18n/src/core";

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
