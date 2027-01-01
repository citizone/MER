/**
 * Single source for the public module/route counts (P0-3MANG).
 *
 * Values are computed from the live backend route inventory
 * (tests/support/inventory.ts, rendered in docs/api-test-coverage.md):
 * 73 backend modules exposing 1,789 module routes, plus the api-core
 * health route = 1,790 API routes in total. PRODUCTS in products.ts
 * carries the per-module route counts and must sum to
 * MODULE_ROUTE_COUNT; tests/contract/p0-3mang.test.ts fails when the
 * live inventory, PRODUCTS and these constants diverge, so public
 * copy can never silently drift from the real API surface again.
 * Update here (and products.ts per-module counts) whenever routes
 * change — never hardcode the numbers in copy.
 */
export const MODULE_COUNT = 73;
export const MODULE_ROUTE_COUNT = 1789;
export const API_ROUTE_COUNT = 1790;

/** "1.790" (vi) / "1,790" (en) formatting for copy. */
export function formatRouteCount(locale: "vi" | "en"): string {
	return API_ROUTE_COUNT.toLocaleString(locale === "vi" ? "vi-VN" : "en-US");
}
