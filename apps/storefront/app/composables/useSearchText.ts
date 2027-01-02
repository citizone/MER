// Chuan hoa tim kiem: bo dau tieng Viet, hoa/thuong, khoang trang thua.
// One MER core implementation (app/lib/mer/core, byte-identical mirror
// of packages/i18n/src/core.ts — the storefront package does not
// declare @mer/i18n, so importing it would need a lockfile change).
export { matchesSearch, normalizeSearchText } from "../lib/mer/core";
