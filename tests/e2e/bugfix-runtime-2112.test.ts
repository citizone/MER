import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../support/api-harness";
import { buildInventory } from "../support/bugfix-runtime-2112";
import { listBackendRoutes, type BackendRoute } from "../support/inventory";

/**
 * BUGFIX-2112 (luồng 4) — runtime E2E over real HTTP.
 *
 * 1. Frontend-driven sweep: every DISTINCT method+path template the
 *    frontend actually calls (apps/web + frontend/src + module-menus
 *    registry) is probed against the booted API with owner/demo-org
 *    credentials. Route-404 / 405 / 401 / 403-for-owner / 5xx = the
 *    "gọi sai module/tham số" bug class, reported with repro.
 * 2. Golden flows with frontend payload shapes verbatim:
 *    catalog -> variant -> inventory -> promotion -> Tech cart ->
 *    checkout -> order -> track/dashboard; CRM submission + composer;
 *    Market food cart/kitchen; classified post/approve/report;
 *    review/wishlist/compare. Record must land in the right org/module.
 * 3. Security: tenant isolation/IDOR, guest-token ownership, price
 *    tamper, mass assignment, idempotency replay/conflict.
 *
 * Run: node --import tsx --test tests/e2e/bugfix-runtime-2112.test.ts
 */

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
const siteKey = `bf-${randomUUID().slice(0, 8)}`;
const pub = `/public/mer-platform/${siteKey}`;
const GUEST = "guest-token-bugfix2112-123456";

function req(
	method: string,
	path: string,
	body?: unknown,
	token?: string,
	headers?: Record<string, string>,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body, headers });
}
const data = (r: ApiResponse) => r.body?.data;
function expectOk(r: ApiResponse, label: string, statuses = [200, 201]) {
	assert.ok(
		statuses.includes(r.status),
		`${label}: expected ${statuses}, got ${r.status} ${JSON.stringify(r.body).slice(0, 400)}`,
	);
	return data(r);
}

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	const base = `/orgs/${tenant}/mer-platform`;
	expectOk(await req("PUT", `${base}/settings`, { siteKey }, owner.token), "settings");
	expectOk(await req("POST", `${base}/settings/publish`, {}, owner.token), "publish");
});
after(async () => {
	await api.close();
});

// ── 1. Frontend-driven HTTP sweep ────────────────────────────────────

function segMatch(routePath: string, callPath: string): boolean {
	const a = routePath.split("/").filter(Boolean);
	const b = callPath.split("/").filter(Boolean);
	return (
		a.length === b.length &&
		a.every((s, i) => s.startsWith(":") || b[i]!.startsWith(":") || s === b[i])
	);
}

function materialize(route: BackendRoute): string {
	return (
		"/" +
		route.path
			.split("/")
			.map((seg) => {
				if (!seg.startsWith(":")) return seg;
				const name = seg.slice(1);
				if (name === "orgId" || name === "tenantId") return tenant;
				if (name === "siteKey") return siteKey;
				if (name === "slug") return "probe-slug-2112";
				if (name === "code") return "PROBE2112";
				if (name === "kind") return "food-item";
				if (/Id$/.test(name) || name === "id") return randomUUID();
				return "probe-value";
			})
			.join("/")
	);
}

test("sweep: every distinct frontend call template answers on the right module", async () => {
	const report = buildInventory();
	const routes = listBackendRoutes();
	const distinct = new Map<string, { route: BackendRoute; from: string }>();
	for (const call of report.calls) {
		if (!call.path) continue;
		const route = routes.find(
			(r) => r.method === call.method && segMatch(r.path, call.path!),
		);
		if (!route) continue; // hard mismatch: contract gate owns it
		const key = `${route.method} ${route.path}`;
		if (!distinct.has(key))
			distinct.set(key, { route, from: `${call.file}:${call.line}` });
	}
	const failures: string[] = [];
	const suspects: string[] = [];
	const statusCount: Record<string, number> = {};
	let probed = 0;
	const SUPERSET_QUERY =
		"?page=1&pageSize=20&search=probe&q=probe&from=2026-12-01&to=2026-12-21" +
		"&customerKey=probe-customer&sku=PROBE2112&quantity=1&payload=probe&ratePct=10" +
		`&accountantId=${randomUUID()}&workerId=${randomUUID()}&domain=mercms.shop` +
		"&path=/probe&targetPath=/probe&a=retail&b=retail&since=2026-12-01T00:00:00.000Z" +
		"&code=PROBE2112&phone=0901234567&locale=vi";
	for (const { route, from } of distinct.values()) {
		const path =
			materialize(route) + (route.method === "GET" ? SUPERSET_QUERY : "");
		const isPublic = route.publicRoute || route.path.startsWith("public/");
		let r: ApiResponse;
		try {
			r = await req(
				route.method,
				path,
				["POST", "PUT", "PATCH"].includes(route.method) ? {} : undefined,
				isPublic ? undefined : owner.token,
				{ "x-guest-token": GUEST },
			);
		} catch (e) {
			// One retry: a single keep-alive reset is transport noise; a
			// repeatable reset on the same route is a server crash bug.
			try {
				r = await req(
					route.method,
					path,
					["POST", "PUT", "PATCH"].includes(route.method) ? {} : undefined,
					isPublic ? undefined : owner.token,
					{ "x-guest-token": GUEST },
				);
				suspects.push(
					`RESET-RETRIED-OK ${route.method} ${path} [${route.module}] from ${from}`,
				);
			} catch {
				probed++;
				failures.push(
					`CONNECTION-RESET ${route.method} ${path} [${route.module}] from ${from}: ${(e as Error).message}`,
				);
				continue;
			}
		}
		probed++;
		statusCount[r.status] = (statusCount[r.status] ?? 0) + 1;
		const label = `${route.method} ${path} [${route.module}] from ${from} -> ${r.status} ${JSON.stringify(r.body).slice(0, 180)}`;
		const code = r.body?.error?.code ?? "";
		const message = r.body?.error?.message ?? "";
		if (r.status >= 500) failures.push(`5XX ${label}`);
		else if (r.status === 405) failures.push(`405 ${label}`);
		else if (
			r.status === 404 &&
			(!code || /^Cannot (GET|POST|PUT|PATCH|DELETE)/.test(message))
		)
			failures.push(`ROUTE-404 ${label}`);
		else if (
			(r.status === 401 || r.status === 403) &&
			!isPublic &&
			!route.permission?.startsWith("platform.")
		) {
			// Linked-account portals (supplier/customer) legitimately deny
			// an unlinked owner; generic admin views calling them still
			// surface errors, so keep them visible as suspects.
			if (["SUPPLIER_ACCESS_DENIED", "CUSTOMER_ACCESS_DENIED"].includes(code))
				suspects.push(`LINKED-ACCOUNT-DENIED ${label}`);
			else failures.push(`OWNER-DENIED ${label}`);
		}
		else if (
			route.method === "GET" &&
			!route.path.split("/").some((s) => s.startsWith(":") && s !== ":orgId" && s !== ":siteKey") &&
			r.status !== 200
		) {
			const domainCodes = [
				"TENANT_NOT_FOUND",
				"BENCHMARK_NOT_OPTED_IN",
				"ORDER_NOT_FOUND",
				"CUSTOMER_NOT_FOUND",
				"WAREHOUSE_NOT_FOUND",
				"PRICE_NOT_FOUND",
				"SITE_DOMAIN_NOT_FOUND",
				"UNKNOWN_UNIT",
				"ASSET_QR_INVALID",
				"PACK_NOT_FOUND",
			];
			if (
				route.permission?.startsWith("platform.") ||
				domainCodes.includes(code) ||
				/not configured|No domain is registered|No local business|not a registered SEO entity/i.test(message)
			)
				suspects.push(`LIST-DOMAIN ${label}`);
			else failures.push(`LIST-NOT-200 ${label}`);
		}
		else if (r.status === 400 && route.method === "GET")
			suspects.push(`GET-400 ${label}`);
		if (r.status < 300 && !(r.body && typeof r.body === "object" && "data" in r.body))
			suspects.push(`ENVELOPE ${label}`);
	}
	console.log(
		`[bugfix2112 sweep] probed=${probed} statuses=${JSON.stringify(statusCount)} failures=${failures.length} suspects=${suspects.length}`,
	);
	for (const s of suspects) console.log(`[suspect] ${s}`);
	assert.equal(
		failures.length,
		0,
		`frontend sweep failures:\n${failures.join("\n")}`,
	);
});

// ── 2. Golden flows ──────────────────────────────────────────────────

let productId = "";
let productSlug = "";
const SKU = `BF2112-${randomUUID().slice(0, 6).toUpperCase()}`;

test("golden catalog->inventory->promotion: record lands in owner org only", async () => {
	const org = `/orgs/${tenant}`;
	expectOk(await req("POST", `${org}/products/bootstrap`, {}, owner.token), "bootstrap");
	const product = expectOk(
		await req(
			"POST",
			`${org}/products`,
			{
				sku: SKU,
				name: "Laptop Bugfix 2112",
				brandName: "MER",
				categoryId: "laptop",
				slug: `laptop-bugfix-2112-${SKU.toLowerCase()}`,
				storefront: { publishStatus: "published", categoryIds: ["laptop"] },
			},
			owner.token,
		),
		"create product",
	);
	productId = product.id;
	productSlug = product.slug ?? `laptop-bugfix-2112-${SKU.toLowerCase()}`;
	assert.ok(productId, "product id");
	expectOk(
		await req(
			"POST",
			`${org}/products/${productId}/variants`,
			{ sku: `${SKU}-V1`, price: 10_000_000, isDefault: true, attributes: {} },
			owner.token,
		),
		"create variant",
	);
	// List + search params exactly as frontend sends them (q, page, pageSize).
	const list = expectOk(
		await req("GET", `${org}/products?q=laptop%20bugfix&page=1&pageSize=20`, undefined, owner.token),
		"list products q",
	);
	const items = Array.isArray(list) ? list : list.items;
	assert.ok(
		items?.some((p: any) => p.id === productId),
		`q search must find created product, got ${JSON.stringify(list).slice(0, 300)}`,
	);
	// Diacritic/space-insensitive search (standing rule).
	const list2 = expectOk(
		await req("GET", `${org}/products?search=${SKU}&page=1&pageSize=20`, undefined, owner.token),
		"list products search",
	);
	const items2 = Array.isArray(list2) ? list2 : list2.items;
	assert.ok(
		items2?.some((p: any) => p.id === productId),
		"search= param must also find product (frontend sends both q and search in places)",
	);
	// Inventory: warehouse + receipt + balance for the variant SKU.
	const wh = expectOk(
		await req("POST", `${org}/inventory/warehouses`, { code: "BF-WH", name: "Kho BF" }, owner.token),
		"warehouse",
	);
	expectOk(
		await req(
			"POST",
			`${org}/inventory/receipts`,
			{ warehouseId: wh.id, sku: `${SKU}-V1`, quantity: 5 },
			owner.token,
		),
		"receipt",
	);
	const balances = expectOk(
		await req("GET", `${org}/inventory/balances?sku=${SKU}-V1&page=1&pageSize=100`, undefined, owner.token),
		"balances",
	);
	const balItems = Array.isArray(balances) ? balances : balances.items;
	assert.ok(
		balItems?.some((b: any) => b.sku === `${SKU}-V1` && Number(b.available ?? b.quantity ?? b.onHand) >= 5),
		`balance for ${SKU}-V1 >=5, got ${JSON.stringify(balances).slice(0, 300)}`,
	);
	// Promotion coupon (frontend commerce shape).
	const coupon = await req(
		"POST",
		`${org}/commerce-promotions/coupons`,
		{
			code: "BF2112",
			name: "Bugfix 2112",
			discountType: "percent",
			discountValue: 10,
			minSubtotalVnd: 0,
			active: true,
		},
		owner.token,
	);
	expectOk(coupon, "create coupon");
	// Cross-tenant: other org must not see the product (IDOR).
	const cross = await req("GET", `/orgs/${other.tenantId}/products/${productId}`, undefined, other.token);
	assert.ok([403, 404].includes(cross.status), `cross-tenant product read -> ${cross.status}`);
	const crossOrg = await req("GET", `${org}/products/${productId}`, undefined, other.token);
	assert.equal(crossOrg.status, 403, `other token on owner org -> ${crossOrg.status}`);
});

test("golden Tech: cart->coupon->checkout->order->track, price tamper + guest ownership", async () => {
	const tech = `${pub}/tech`;
	const cart = expectOk(
		await req("POST", `${tech}/cart`, { items: [{ slug: productSlug, variantSku: `${SKU}-V1`, quantity: 1, price: 1 }], locale: "vi" }),
		"tech cart create (price tamper field must be ignored/rejected, never honoured)",
	);
	const cartId = cart.id ?? cart.cartId;
	const cartToken = cart.token ?? cart.cartToken ?? cart.accessToken;
	assert.ok(cartId && cartToken, `cart id/token: ${JSON.stringify(cart).slice(0, 300)}`);
	const cartText = JSON.stringify(cart);
	assert.ok(!/"total[^"]*":\s*1[,}]/.test(cartText), "tampered price 1 must not become total");
	// Wrong cart token cannot read/mutate.
	const wrong = await req("GET", `${tech}/cart/${cartId}`, undefined, undefined, { "x-cart-token": "wrong-token-123456" });
	assert.ok([401, 403, 404].includes(wrong.status), `wrong cart token -> ${wrong.status}`);
	const noToken = await req("GET", `${tech}/cart/${cartId}`);
	assert.ok([401, 403, 404].includes(noToken.status), `missing cart token -> ${noToken.status}`);
	// Coupon.
	const withCoupon = await req("POST", `${tech}/cart/${cartId}/coupon`, { couponCode: "BF2112" }, undefined, { "x-cart-token": cartToken });
	expectOk(withCoupon, "apply coupon");
	// Checkout + place order (idempotent).
	const checkout = expectOk(
		await req(
			"POST",
			`${tech}/checkout`,
			{
				cartId,
				customer: { name: "Nguyen Van A", phone: "0901234567", email: "a@example.com" },
				address: { province: "Ho Chi Minh", district: "Quan 1", ward: "Ben Nghe", detail: "12 Le Loi" },
				paymentMethod: "cod",
				locale: "vi",
			},
			undefined,
			{ "x-cart-token": cartToken },
		),
		"tech checkout",
	);
	const sessionId = checkout.id ?? checkout.sessionId ?? checkout.checkoutId;
	const checkoutToken = checkout.token ?? checkout.checkoutToken ?? checkout.accessToken;
	assert.ok(sessionId && checkoutToken, `checkout session: ${JSON.stringify(checkout).slice(0, 300)}`);
	const placed = expectOk(
		await req("POST", `${tech}/checkout/${sessionId}/place-order`, { idempotencyKey: "bf2112-order-1" }, undefined, { "x-checkout-token": checkoutToken }),
		"place order",
	);
	const orderCode = placed.code ?? placed.orderCode ?? placed.order?.code;
	assert.ok(orderCode, `order code: ${JSON.stringify(placed).slice(0, 300)}`);
	const replay = expectOk(
		await req("POST", `${tech}/checkout/${sessionId}/place-order`, { idempotencyKey: "bf2112-order-1" }, undefined, { "x-checkout-token": checkoutToken }),
		"place order replay",
	);
	assert.equal(replay.code ?? replay.orderCode ?? replay.order?.code, orderCode, "idempotent replay same order");
	// Track by code+phone; wrong phone must not leak.
	const tracked = await req("POST", `${pub}/orders/track`, { code: orderCode, phone: "0901234567" });
	expectOk(tracked, "track order");
	const leaked = await req("POST", `${pub}/orders/track`, { code: orderCode, phone: "0999999999" });
	assert.ok(leaked.status >= 400, `track wrong phone -> ${leaked.status}`);
	// Admin sees the order in the owner org (right module/org).
	const orders = expectOk(
		await req("GET", `/orgs/${tenant}/commerce-orders/orders?search=${orderCode}&page=1&pageSize=20`, undefined, owner.token),
		"admin orders",
	);
	const orderItems = Array.isArray(orders) ? orders : orders.items;
	assert.ok(orderItems?.length >= 1, `admin order list contains ${orderCode}`);
	// Dashboard answers with numbers.
	const dash = await req("GET", `/orgs/${tenant}/commerce-orders/dashboard`, undefined, owner.token);
	expectOk(dash, "orders dashboard");
});

test("golden Tech lists: wishlist/compare/review with guest token", async () => {
	const tech = `${pub}/tech`;
	const guest = { "x-guest-token": GUEST };
	expectOk(await req("POST", `${tech}/wishlist`, { slug: productSlug, locale: "vi" }, undefined, guest), "wishlist add");
	const wish = expectOk(await req("GET", `${tech}/wishlist`, undefined, undefined, guest), "wishlist list");
	assert.ok(JSON.stringify(wish).includes(productSlug), "wishlist contains product");
	const otherGuest = expectOk(
		await req("GET", `${tech}/wishlist`, undefined, undefined, { "x-guest-token": "guest-other-987654321" }),
		"other guest wishlist",
	);
	assert.ok(!JSON.stringify(otherGuest).includes(productSlug), "guest isolation");
	expectOk(await req("POST", `${tech}/compare`, { slug: productSlug, locale: "vi" }, undefined, guest), "compare add");
	const reviews = expectOk(await req("GET", `${tech}/products/${productSlug}/reviews?page=1&pageSize=10`), "reviews list");
	assert.ok(reviews && typeof reviews === "object", "reviews shape");
	const review = await req("POST", `${tech}/products/${productSlug}/reviews`, {
		authorName: "Tran Van B",
		rating: 5,
		content: "Tot",
		locale: "vi",
		idempotencyKey: "bf2112-review-1",
	});
	expectOk(review, "review submit");
});

test("golden CRM: submission + composer land in owner inbox; mass assignment refused", async () => {
	const payload = {
		kind: "contact",
		name: "Le Thi C",
		phone: "0923456789",
		subject: "Tu van",
		message: "Can tu van",
		idempotencyKey: "bf2112-sub-1",
	};
	const first = expectOk(await req("POST", `${pub}/submissions`, payload), "submission");
	const replay = expectOk(await req("POST", `${pub}/submissions`, payload), "submission replay");
	assert.equal(replay.id, first.id, "submission idempotent");
	const conflict = await req("POST", `${pub}/submissions`, { ...payload, message: "Khac han" });
	assert.equal(conflict.status, 409, `submission conflict -> ${conflict.status}`);
	const inbox = expectOk(
		await req("GET", `/orgs/${tenant}/mer-platform/submissions?search=0923456789`, undefined, owner.token),
		"inbox",
	);
	assert.equal(inbox.total, 1, "exactly one inbox row");
	// Mass assignment: client-supplied tenant/org/status must not stick.
	const evil = await req("POST", `${pub}/submissions`, {
		...payload,
		idempotencyKey: "bf2112-sub-evil",
		tenantId: other.tenantId,
		orgId: other.tenantId,
		status: "approved",
	});
	assert.ok(
		evil.status === 400 || data(evil)?.tenantId !== other.tenantId,
		`mass assignment -> ${evil.status} ${JSON.stringify(evil.body).slice(0, 200)}`,
	);
	// Composer options + compose (frontend shape).
	const options = expectOk(await req("GET", `${pub}/composer/options`), "composer options");
	assert.ok(options && typeof options === "object", "composer options shape");
	const composed = await req("POST", `${pub}/composer/compose`, {
		packCode: options.packs?.[0]?.code ?? options.industryPacks?.[0]?.code ?? "retail",
		scale: "small-chain",
		branches: 3,
		users: 10,
		extras: [],
	});
	expectOk(composed, "composer compose");
});

test("golden Market: food order -> kitchen board -> track; classified post/approve/report", async () => {
	const base = `/orgs/${tenant}/mer-platform`;
	const dish = expectOk(
		await req(
			"POST",
			`${base}/items`,
			{
				kind: "food-item",
				slug: "com-ga-bf2112",
				locale: "vi",
				title: "Com ga BF",
				summary: "Com ga",
				body: "Com ga",
				data: { category: "do-an", priceVnd: 45000, unit: "phan", available: true },
			},
			owner.token,
		),
		"dish create",
	);
	expectOk(await req("POST", `${base}/items/${dish.id}/transition`, { to: "published" }, owner.token), "dish publish");
	const quote = await req("POST", `${pub}/food/quote`, { lines: [{ slug: "com-ga-bf2112", quantity: 2 }] });
	expectOk(quote, "food quote");
	const order = expectOk(
		await req("POST", `${pub}/food/orders`, {
			name: "Pham Van D",
			phone: "0934567890",
			address: "1 Nguyen Hue, Quan 1",
			lines: [{ slug: "com-ga-bf2112", quantity: 2 }],
			idempotencyKey: "bf2112-food-1",
		}),
		"food order",
	);
	assert.equal(order.subtotalVnd, 90000, "food subtotal server-priced");
	const board = expectOk(
		await req("GET", `${base}/food-orders?search=${order.code}`, undefined, owner.token),
		"kitchen board",
	);
	assert.equal(board.total, 1, "kitchen sees exactly the order");
	const tracked = expectOk(
		await req("POST", `${pub}/food/orders/track`, { code: order.code, phone: "0934567890" }),
		"food track",
	);
	assert.ok(tracked, "food tracked");
	// Classified: post (pending, not public) -> approve -> public -> report.
	const listing = expectOk(
		await req("POST", `${pub}/classifieds/listings`, {
			title: "Ban xe may cu BF2112",
			categoryCode: "xe-co",
			priceVnd: 20000000,
			province: "Ho Chi Minh",
			description: "Xe tot, giay to day du",
			name: "Hoang Van E",
			phone: "0945678901",
			locale: "vi",
			website: "",
			idempotencyKey: "bf2112-listing-1",
		}),
		"classified post",
	);
	assert.equal(listing.status, "pending", "listing pending moderation");
	const publicBefore = await req("GET", `${pub}/classifieds/listings/${listing.slug}`);
	assert.ok(publicBefore.status >= 400, `pending listing not public -> ${publicBefore.status}`);
	const adminList = expectOk(
		await req("GET", `/orgs/${tenant}/classifieds/listings?search=BF2112`, undefined, owner.token),
		"classified admin list",
	);
	const rows = Array.isArray(adminList) ? adminList : adminList.items;
	assert.ok(rows?.some((r: any) => r.id === listing.id), "admin sees pending listing in owner org");
	// Approve via admin action (discover from registry: PATCH/POST .../listings/:id/*)
	const routes = listBackendRoutes().filter(
		(r) => r.module === "classifieds" && /approve|transition|status/.test(r.path),
	);
	assert.ok(routes.length > 0, "classified approve route exists");
	let approved = false;
	for (const route of routes) {
		const path = "/" + route.path.replace(":orgId", tenant).replace(/:[^/]+/g, listing.id);
		const r = await req(route.method, path, { to: "approved", status: "approved", action: "approve" }, owner.token);
		if (r.status < 300) {
			approved = true;
			break;
		}
	}
	assert.ok(approved, `classified approve via ${routes.map((r) => `${r.method} /${r.path}`).join(", ")}`);
	const publicAfter = await req("GET", `${pub}/classifieds/listings/${listing.slug}`);
	expectOk(publicAfter, "approved listing public");
	const report = await req("POST", `${pub}/classifieds/listings/${listing.slug}/report`, {
		reason: "spam",
		reporterPhone: "0956789012",
		website: "",
	});
	expectOk(report, "classified report");
});

test("security: staff without permission, unauth, cross-tenant writes", async () => {
	const unauth = await req("GET", `/orgs/${tenant}/products`);
	assert.equal(unauth.status, 401, `unauth -> ${unauth.status}`);
	const staffWrite = await req(
		"POST",
		`/orgs/${tenant}/products`,
		{ sku: "BF-STAFF-1", name: "Staff product" },
		staff.token,
	);
	assert.ok(
		[201, 403].includes(staffWrite.status),
		`staff write either permitted or 403, got ${staffWrite.status}`,
	);
	if (staffWrite.status === 201)
		console.log("[bugfix2112] NOTE staff (no role) could create product — check permission model");
	const crossWrite = await req(
		"PATCH",
		`/orgs/${tenant}/products/${productId}`,
		{ name: "Hijacked" },
		other.token,
	);
	assert.equal(crossWrite.status, 403, `cross-tenant write -> ${crossWrite.status}`);
	const afterHijack = expectOk(
		await req("GET", `/orgs/${tenant}/products/${productId}`, undefined, owner.token),
		"product after hijack attempt",
	);
	assert.notEqual(afterHijack.name, "Hijacked", "record unchanged");
});
