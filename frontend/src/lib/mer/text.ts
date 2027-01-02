// Shared search-text normalisation for MER admin (vi + en) — now the
// one MER core implementation (work 011-019), mirrored byte-identical
// in ./core because the admin Docker build context is frontend/ only.
// Guarded by tests/contract/mer-core.test.ts.
export { matchesSearch, normalizeSearchText } from "./core";
