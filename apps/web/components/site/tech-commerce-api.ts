/**
 * MER Tech public commerce client (TECH-P0-2112).
 *
 * Talks to the site-key scoped facade only:
 *   /public/mer-platform/:siteKey/tech/cart|checkout|products/:slug/reviews|wishlist|compare
 * The browser never sends an org id, a customer id or a price — slug,
 * variant SKU, quantity and shopper details only; the server resolves
 * identity/price/shipping/tax/discount from the catalog and commerce
 * authorities. Guest ownership tokens (cart / checkout / guest list)
 * live in localStorage and travel in headers, never in URLs.
 */
import { merPlatformApiBase, merPlatformSiteKey } from "./mer-platform";
import { idempotencyKeyFor } from "./idempotency";

export const TECH_CART_ID_KEY = "mer-tech-server-cart-id-v1";
export const TECH_CART_TOKEN_KEY = "mer-tech-server-cart-token-v1";
export const TECH_GUEST_TOKEN_KEY = "mer-tech-guest-token-v1";
export const TECH_CHECKOUT_ID_KEY = "mer-tech-checkout-id-v1";
export const TECH_CHECKOUT_TOKEN_KEY = "mer-tech-checkout-token-v1";
export const TECH_IDEMPOTENCY_KEY = "mer-tech-checkout-idempotency-v1";

export interface TechCartItemView {
	id: string;
	productId: string;
	variantId: string | null;
	sku: string;
	slug: string | null;
	name: string;
	unitPriceVnd: number;
	quantity: number;
	imageUrl: string | null;
	lineTotalVnd: number;
}

export interface TechCartView {
	id: string;
	accessToken?: string;
	status: string;
	items: TechCartItemView[];
	couponCode: string | null;
	totals: {
		subtotalVnd: number;
		discountVnd: number;
		totalVnd: number;
		itemCount: number;
		lineCount: number;
	};
}

export interface TechQuote {
	subtotalVnd: number;
	discountVnd: number;
	shippingConfigured: boolean;
	shippingOptions: {
		name: string;
		feeVnd: number;
		freeApplied: boolean;
		estimatedDaysMin: number | null;
		estimatedDaysMax: number | null;
	}[];
	shippingMethod: string | null;
	shippingFeeVnd: number;
	taxConfigured: boolean;
	taxClassId: string | null;
	taxClassName: string | null;
	taxVnd: number;
	grandTotalVnd: number;
}

export interface TechCheckoutView {
	id: string;
	accessToken?: string;
	status: string;
	cartId: string | null;
	items: Omit<TechCartItemView, "id">[];
	couponCode: string | null;
	shippingMethod: string | null;
	paymentMethod: string | null;
	totals: {
		subtotalVnd: number;
		discountVnd: number;
		shippingFeeVnd: number;
		taxVnd: number;
		grandTotalVnd: number;
		itemCount: number;
	};
	orderCode: string | null;
	quote?: TechQuote;
}

export interface TechPlacedOrder {
	order: {
		code: string;
		status: string;
		paymentStatus: string;
		paymentMethod: string;
		shippingMethod: string | null;
		items: {
			sku: string;
			slug: string | null;
			name: string;
			quantity: number;
			unitPriceVnd: number;
			lineTotalVnd: number;
		}[];
		totals: {
			subtotalVnd: number;
			discountVnd: number;
			shippingFeeVnd: number;
			taxVnd: number;
			grandTotalVnd: number;
		};
	};
	session: TechCheckoutView;
	replayed: boolean;
}

export interface TechReview {
	id: string;
	authorName: string;
	rating: number;
	title?: string;
	content: string;
	verifiedPurchase: boolean;
	reply?: string;
	createdAt: number;
}

export interface TechReviewsResult {
	slug: string;
	items: TechReview[];
	total: number;
	page: number;
	totalPages: number;
	summary: {
		average: number | null;
		count: number;
		verifiedCount: number;
		distribution: Record<string, number>;
	};
}

export interface TechListItem {
	id: string;
	productId: string;
	slug: string | null;
	imageUrl: string | null;
	productName: string | null;
	priceVnd: number | null;
	available: boolean;
	stockStatus?: string | null;
	brand?: string | null;
	categorySlug?: string | null;
	attributes?: Record<string, string>;
	rating?: { average: number | null; count: number } | null;
	variants?: {
		sku: string;
		priceVnd: number;
		attributes: Record<string, string>;
	}[];
}

export type TechCommerceResult<T> =
	| { ok: true; data: T }
	| {
			ok: false;
			status: number;
			code: string;
			fields: { field: string; code: string; message: string }[];
	  };

function siteBase(): string {
	return `${merPlatformApiBase()}/public/mer-platform/${encodeURIComponent(merPlatformSiteKey())}/tech`;
}

function storageGet(key: string): string {
	if (typeof window === "undefined") return "";
	try {
		return window.localStorage.getItem(key) ?? "";
	} catch {
		return "";
	}
}
function storageSet(key: string, value: string): void {
	if (typeof window === "undefined") return;
	try {
		if (value) window.localStorage.setItem(key, value);
		else window.localStorage.removeItem(key);
	} catch {
		// Storage blocked: the in-memory flow still works for the session.
	}
}

/** CSPRNG token; Math.random is only a last resort (no WebCrypto). */
function randomToken(prefix: string): string {
	const webCrypto = (
		globalThis as {
			crypto?: {
				randomUUID?: () => string;
				getRandomValues?: (array: Uint8Array) => Uint8Array;
			};
		}
	).crypto;
	if (webCrypto?.randomUUID) {
		return prefix
			? `${prefix}-${webCrypto.randomUUID()}`
			: webCrypto.randomUUID();
	}
	if (webCrypto?.getRandomValues) {
		const bytes = new Uint8Array(16);
		webCrypto.getRandomValues(bytes);
		const hex = [...bytes]
			.map((b) => b.toString(16).padStart(2, "0"))
			.join("");
		return prefix ? `${prefix}-${hex}` : hex;
	}
	return `${prefix ? `${prefix}-` : ""}${Date.now()}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

export function techGuestToken(): string {
	let token = storageGet(TECH_GUEST_TOKEN_KEY);
	if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) {
		token = randomToken("guest");
		storageSet(TECH_GUEST_TOKEN_KEY, token);
	}
	return token;
}

export function storedTechCart(): { id: string; token: string } {
	return {
		id: storageGet(TECH_CART_ID_KEY),
		token: storageGet(TECH_CART_TOKEN_KEY),
	};
}
export function rememberTechCart(id: string, token: string): void {
	storageSet(TECH_CART_ID_KEY, id);
	storageSet(TECH_CART_TOKEN_KEY, token);
}
export function forgetTechCart(): void {
	rememberTechCart("", "");
	storageSet(TECH_CHECKOUT_ID_KEY, "");
	storageSet(TECH_CHECKOUT_TOKEN_KEY, "");
	storageSet(TECH_IDEMPOTENCY_KEY, "");
}

/**
 * The checkout session of record for this browser. These keys existed
 * but were never written, so every submit minted a brand-new session
 * while reusing the stored idempotency key: after a placed order
 * whose response was lost, the retry hit the backend replay guard
 * with a different session token and failed 404 forever. Storing the
 * session lets a retry PATCH the same session and replay the same
 * place-order instead.
 */
export function storedTechCheckout(): { id: string; token: string } {
	return {
		id: storageGet(TECH_CHECKOUT_ID_KEY),
		token: storageGet(TECH_CHECKOUT_TOKEN_KEY),
	};
}
export function rememberTechCheckout(id: string, token: string): void {
	storageSet(TECH_CHECKOUT_ID_KEY, id);
	storageSet(TECH_CHECKOUT_TOKEN_KEY, token);
}
export function forgetTechCheckout(): void {
	rememberTechCheckout("", "");
	clearTechIdempotencyKey();
}

/** One idempotency key per checkout attempt, kept across retries. */
export function techIdempotencyKey(): string {
	let key = storageGet(TECH_IDEMPOTENCY_KEY);
	if (!key) {
		key = randomToken("tech");
		storageSet(TECH_IDEMPOTENCY_KEY, key);
	}
	return key;
}
export function clearTechIdempotencyKey(): void {
	storageSet(TECH_IDEMPOTENCY_KEY, "");
}

async function request<T>(
	path: string,
	options: {
		method?: string;
		body?: Record<string, unknown>;
		headers?: Record<string, string>;
		timeoutMs?: number;
	} = {},
	fetchImpl: typeof fetch = fetch,
): Promise<TechCommerceResult<T>> {
	const controller = new AbortController();
	const timer = setTimeout(
		() => controller.abort(),
		options.timeoutMs ?? 12000,
	);
	try {
		const response = await fetchImpl(`${siteBase()}${path}`, {
			method: options.method ?? "GET",
			signal: controller.signal,
			headers: {
				accept: "application/json",
				...(options.body ? { "content-type": "application/json" } : {}),
				...(options.headers ?? {}),
			},
			body: options.body ? JSON.stringify(options.body) : undefined,
		});
		let parsed: unknown = null;
		try {
			parsed = await response.json();
		} catch {
			parsed = null;
		}
		const record =
			parsed && typeof parsed === "object"
				? (parsed as Record<string, unknown>)
				: {};
		if (response.ok && record.data && typeof record.data === "object") {
			return { ok: true, data: record.data as T };
		}
		const error =
			record.error && typeof record.error === "object"
				? (record.error as Record<string, unknown>)
				: {};
		const details =
			error.details && typeof error.details === "object"
				? (error.details as Record<string, unknown>)
				: {};
		const fields = Array.isArray(details.fields)
			? (details.fields as {
					field: string;
					code: string;
					message: string;
				}[])
			: Array.isArray(error.fields)
				? (error.fields as {
						field: string;
						code: string;
						message: string;
					}[])
				: [];
		return {
			ok: false,
			status: response.status,
			code:
				typeof error.code === "string" ? error.code : "REQUEST_FAILED",
			fields,
		};
	} catch {
		return { ok: false, status: 0, code: "NETWORK", fields: [] };
	} finally {
		clearTimeout(timer);
	}
}

const cartHeaders = (token: string) => ({ "x-cart-token": token });
const checkoutHeaders = (token: string) => ({ "x-checkout-token": token });
const guestHeaders = () => ({ "x-guest-token": techGuestToken() });

export interface TechLineRequest {
	slug: string;
	variantSku?: string;
	quantity: number;
}

export function createTechServerCart(
	items: TechLineRequest[],
	locale: "vi" | "en",
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>("/cart", {
		method: "POST",
		body: { items, locale },
	});
}

export function fetchTechServerCart(
	id: string,
	token: string,
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>(`/cart/${encodeURIComponent(id)}`, {
		headers: cartHeaders(token),
	});
}

export function addTechServerCartItem(
	id: string,
	token: string,
	line: TechLineRequest,
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>(`/cart/${encodeURIComponent(id)}/items`, {
		method: "POST",
		body: { ...line },
		headers: cartHeaders(token),
	});
}

export function updateTechServerCartItem(
	id: string,
	token: string,
	itemId: string,
	quantity: number,
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>(
		`/cart/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
		{ method: "PATCH", body: { quantity }, headers: cartHeaders(token) },
	);
}

export function removeTechServerCartItem(
	id: string,
	token: string,
	itemId: string,
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>(
		`/cart/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
		{ method: "DELETE", headers: cartHeaders(token) },
	);
}

export function clearTechServerCart(
	id: string,
	token: string,
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>(`/cart/${encodeURIComponent(id)}/clear`, {
		method: "POST",
		body: {},
		headers: cartHeaders(token),
	});
}

export function applyTechCoupon(
	id: string,
	token: string,
	couponCode: string,
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>(`/cart/${encodeURIComponent(id)}/coupon`, {
		method: "POST",
		body: { couponCode },
		headers: cartHeaders(token),
	});
}

export function removeTechCoupon(
	id: string,
	token: string,
): Promise<TechCommerceResult<TechCartView>> {
	return request<TechCartView>(`/cart/${encodeURIComponent(id)}/coupon`, {
		method: "DELETE",
		headers: cartHeaders(token),
	});
}

/** Drop empty-string optionals: "" is not a shipping method/coupon/email. */
function cleanRecord<T extends Record<string, unknown>>(body: T): T {
	return Object.fromEntries(
		Object.entries(body).filter(
			([, value]) => value !== undefined && value !== "",
		),
	) as T;
}

export function quoteTechCheckout(
	token: string,
	body: { cartId: string; province?: string; shippingMethod?: string },
): Promise<TechCommerceResult<TechQuote>> {
	return request<TechQuote>("/checkout/quote", {
		method: "POST",
		body: cleanRecord({ ...body }),
		headers: cartHeaders(token),
	});
}

export interface TechCheckoutDetailsRequest {
	cartId: string;
	customer: { name: string; phone: string; email?: string };
	address: {
		province: string;
		district: string;
		ward: string;
		detail: string;
		note?: string;
	};
	paymentMethod: string;
	shippingMethod?: string;
	couponCode?: string;
	customerNote?: string;
	locale: "vi" | "en";
}

export function createTechCheckout(
	token: string,
	body: TechCheckoutDetailsRequest,
): Promise<TechCommerceResult<TechCheckoutView>> {
	return request<TechCheckoutView>("/checkout", {
		method: "POST",
		body: cleanRecord({
			...body,
			customer: cleanRecord({ ...body.customer }),
			address: cleanRecord({ ...body.address }),
		}),
		headers: cartHeaders(token),
	});
}

export function fetchTechCheckout(
	sessionId: string,
	token: string,
): Promise<TechCommerceResult<TechCheckoutView>> {
	return request<TechCheckoutView>(
		`/checkout/${encodeURIComponent(sessionId)}`,
		{ headers: checkoutHeaders(token) },
	);
}

export function updateTechCheckout(
	sessionId: string,
	token: string,
	body: Omit<TechCheckoutDetailsRequest, "cartId">,
): Promise<TechCommerceResult<TechCheckoutView>> {
	return request<TechCheckoutView>(
		`/checkout/${encodeURIComponent(sessionId)}`,
		{
			method: "PATCH",
			body: cleanRecord({
				...body,
				customer: cleanRecord({ ...body.customer }),
				address: cleanRecord({ ...body.address }),
			}),
			headers: checkoutHeaders(token),
		},
	);
}

export function placeTechOrder(
	sessionId: string,
	token: string,
	idempotencyKey: string,
): Promise<TechCommerceResult<TechPlacedOrder>> {
	return request<TechPlacedOrder>(
		`/checkout/${encodeURIComponent(sessionId)}/place-order`,
		{
			method: "POST",
			body: { idempotencyKey },
			headers: checkoutHeaders(token),
			timeoutMs: 20000,
		},
	);
}

export function fetchTechReviews(
	slug: string,
	page = 1,
): Promise<TechCommerceResult<TechReviewsResult>> {
	return request<TechReviewsResult>(
		`/products/${encodeURIComponent(slug)}/reviews?page=${page}&pageSize=10`,
	);
}

export function submitTechReview(
	slug: string,
	body: {
		authorName: string;
		authorEmail?: string;
		rating: number;
		title?: string;
		content: string;
		orderCode?: string;
		phone?: string;
		locale: "vi" | "en";
		website?: string;
	},
): Promise<
	TechCommerceResult<{
		id: string;
		status: string;
		verifiedPurchase: boolean;
	}>
> {
	const clean = cleanRecord({ ...body });
	return request(
		`/products/${encodeURIComponent(slug.trim().toLowerCase())}/reviews`,
		{
			method: "POST",
			body: {
				...clean,
				website: body.website ?? "",
				idempotencyKey: idempotencyKeyFor(`review:${slug}`, clean),
			},
		},
	);
}

/**
 * Every product card mounts its own wishlist/compare buttons; without
 * sharing, a 60-product page fired 120 list GETs and burned the
 * backend tech-lists rate bucket (240/min/IP) before the shopper
 * clicked anything. One in-flight/short-lived result is shared and
 * every mutation below invalidates it.
 */
const listCache = new Map<
	string,
	{
		at: number;
		result: Promise<TechCommerceResult<{ items: TechListItem[] }>>;
	}
>();
function cachedList(
	kind: "wishlist" | "compare",
): Promise<TechCommerceResult<{ items: TechListItem[] }>> {
	const hit = listCache.get(kind);
	if (hit && Date.now() - hit.at < 15_000) return hit.result;
	const result = request<{ items: TechListItem[] }>(`/${kind}`, {
		headers: guestHeaders(),
	});
	listCache.set(kind, { at: Date.now(), result });
	// A failed load must not stick for the TTL: retry on next mount.
	void result.then((value) => {
		if (!value.ok && listCache.get(kind)?.result === result) {
			listCache.delete(kind);
		}
	});
	return result;
}
function invalidateList(kind: "wishlist" | "compare"): void {
	listCache.delete(kind);
}

export function fetchTechWishlist(): Promise<
	TechCommerceResult<{ items: TechListItem[] }>
> {
	return cachedList("wishlist");
}
export function addTechWishlist(
	slug: string,
	locale: "vi" | "en",
): Promise<TechCommerceResult<{ items: TechListItem[] }>> {
	return request<{ items: TechListItem[] }>("/wishlist", {
		method: "POST",
		body: { slug: slug.trim().toLowerCase(), locale },
		headers: guestHeaders(),
	}).then((result) => {
		invalidateList("wishlist");
		return result;
	});
}
export function removeTechWishlist(
	slug: string,
): Promise<TechCommerceResult<{ items: TechListItem[] }>> {
	return request<{ items: TechListItem[] }>("/wishlist/remove", {
		method: "POST",
		body: { slug: slug.trim().toLowerCase() },
		headers: guestHeaders(),
	}).then((result) => {
		invalidateList("wishlist");
		return result;
	});
}
export function moveTechWishlistToCart(
	cartId: string,
	cartToken: string,
): Promise<
	TechCommerceResult<{
		cart: TechCartView;
		moved: string[];
		skipped: string[];
	}>
> {
	return request<{
		cart: TechCartView;
		moved: string[];
		skipped: string[];
	}>("/wishlist/move-to-cart", {
		method: "POST",
		body: { cartId },
		headers: { ...guestHeaders(), ...cartHeaders(cartToken) },
	}).then((result) => {
		invalidateList("wishlist");
		return result;
	});
}

export function fetchTechCompare(): Promise<
	TechCommerceResult<{ items: TechListItem[] }>
> {
	return cachedList("compare");
}
export function addTechCompare(
	slug: string,
	locale: "vi" | "en",
): Promise<TechCommerceResult<{ items: TechListItem[] }>> {
	return request<{ items: TechListItem[] }>("/compare", {
		method: "POST",
		body: { slug: slug.trim().toLowerCase(), locale },
		headers: guestHeaders(),
	}).then((result) => {
		invalidateList("compare");
		return result;
	});
}
export function removeTechCompare(
	slug: string,
): Promise<TechCommerceResult<{ items: TechListItem[] }>> {
	return request<{ items: TechListItem[] }>("/compare/remove", {
		method: "POST",
		body: { slug: slug.trim().toLowerCase() },
		headers: guestHeaders(),
	}).then((result) => {
		invalidateList("compare");
		return result;
	});
}
export function clearTechCompare(): Promise<
	TechCommerceResult<{ items: TechListItem[] }>
> {
	return request<{ items: TechListItem[] }>("/compare/clear", {
		method: "POST",
		body: {},
		headers: guestHeaders(),
	}).then((result) => {
		invalidateList("compare");
		return result;
	});
}
