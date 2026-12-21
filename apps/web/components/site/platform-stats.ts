/**
 * Single source for the public module/route counts (P0-3MANG).
 *
 * Values are computed from the live backend route inventory
 * (tests/support/inventory.ts, rendered in docs/api-test-coverage.md):
 * 67 backend modules exposing 1,604 module routes, plus the api-core
 * health route = 1,605 API routes in total (21/12 P0: Platform
 * entitlements/composer/OpenAPI, Tech cart/checkout/reviews/lists,
 * Market food cart/kitchen/delivery zones/seller). PRODUCTS in products.ts
 * carries the per-module route counts and must sum to
 * MODULE_ROUTE_COUNT; tests/contract/p0-3mang.test.ts fails when the
 * live inventory, PRODUCTS and these constants diverge, so public
 * copy can never silently drift from the real API surface again.
 * Update here (and products.ts per-module counts) whenever routes
 * change — never hardcode the numbers in copy.
 */
export const MODULE_COUNT = 67;
export const MODULE_ROUTE_COUNT = 1604;
export const API_ROUTE_COUNT = 1605;

/** "1.554" (vi) / "1,554" (en) formatting for copy. */
export function formatRouteCount(locale: "vi" | "en"): string {
	return API_ROUTE_COUNT.toLocaleString(locale === "vi" ? "vi-VN" : "en-US");
}
