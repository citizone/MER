/**
 * Single source for the public module/route counts (P0-3MANG).
 *
 * Muse 009 wave 3: the numbers are DERIVED from PRODUCTS (the
 * per-module catalogue in products.ts) instead of hand-typed
 * constants, so adding routes only means updating the module's
 * route count in PRODUCTS once — the public totals follow.
 * tests/contract/p0-3mang.test.ts still fails when PRODUCTS
 * diverges from the live backend route inventory, so public copy
 * can never silently drift from the real API surface.
 */
import { PRODUCTS } from "./products";

export const MODULE_COUNT = PRODUCTS.length;
export const MODULE_ROUTE_COUNT = PRODUCTS.reduce(
	(sum, product) => sum + product.routes,
	0,
);
/** Module routes plus the api-core health route. */
export const API_ROUTE_COUNT = MODULE_ROUTE_COUNT + 1;

/** "1.790" (vi) / "1,790" (en) formatting for copy. */
export function formatRouteCount(locale: "vi" | "en"): string {
	return API_ROUTE_COUNT.toLocaleString(locale === "vi" ? "vi-VN" : "en-US");
}
