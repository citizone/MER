import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	merPlatformApiBase,
	normalizeMerApiBase,
} from "../../apps/web/components/site/mer-platform";
import { submitMerSubmission } from "../../apps/web/components/site/submissions";
import {
	catalogProductToTech,
	quoteFoodOrder,
	reportClassifiedListing,
} from "../../apps/web/components/site/storefront-api";
import {
	fetchTechWishlist,
	updateTechCheckout,
} from "../../apps/web/components/site/tech-commerce-api";
import { normalizeMerClientBaseUrl } from "../../packages/api-client/src/index";

/**
 * BUGFIX-WEB-2112 — frontend call-site contract gate.
 *
 * The 21/12 report ("nhiều bug, không chạy được, tham số sai, không
 * gọi đúng module cần") traced to the web layer, not the route table:
 * every public route existed, but the client built wrong URLs from
 * operator env shapes, fingerprinted incomplete bodies, resurrected
 * converted carts, doubled quantities on first add, minted a new
 * checkout session per retry, and fired two list GETs per product
 * card. This suite pins (1) every literal public path the web calls
 * against packages/contracts/openapi/v1.json, and (2) the exact
 * URL/query/body each shared client sends for the repaired flows.
 */

const ROOT = join(process.cwd());

function walk(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir)) {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) {
			if (entry === "node_modules" || entry === ".next") continue;
			walk(path, out);
		} else if (/\.(ts|tsx)$/.test(entry)) out.push(path);
	}
	return out;
}

/** Literal route templates used by the shared web clients. */
function clientRouteTemplates(): { file: string; template: string }[] {
	const files = [
		"apps/web/components/site/mer-platform.ts",
		"apps/web/components/site/submissions.ts",
		"apps/web/components/site/storefront-api.ts",
		"apps/web/components/site/tech-commerce-api.ts",
		"apps/web/components/site/solution-composer.tsx",
		"apps/web/components/site/demo-enter.tsx",
	];
	const found: { file: string; template: string }[] = [];
	for (const file of files) {
		const source = readFileSync(join(ROOT, file), "utf8");
		// String/template literals that look like API paths.
		for (const match of source.matchAll(/["`](\/[a-z][^"`\s]*)["`]/g)) {
			const raw = match[1]!;
			// API suffixes only — page links (/lien-he, /bang-gia) and
			// doc-comment fragments are not call sites.
			if (
				!/^\/(catalog|classifieds|food|orders|sitemap-slugs|submissions|composer|content|cart|checkout|products|wishlist|compare|orgs)(\/|\?|$)/.test(
					raw,
				)
			) {
				continue;
			}
			found.push({ file, template: raw });
		}
	}
	return found;
}

function openApiPaths(): Set<string> {
	const doc = JSON.parse(
		readFileSync(join(ROOT, "packages/contracts/openapi/v1.json"), "utf8"),
	) as { paths: Record<string, unknown> };
	return new Set(Object.keys(doc.paths));
}

/** /catalog/products/${...}?page=1 -> /api/v1/public/mer-platform/{siteKey}/catalog/products/{slug} */
function toOpenApiTemplate(template: string): string | null {
	const path = template.split("?")[0]!;
	if (path.startsWith("/orgs/")) {
		return `/api/v1${path.replace(/\$\{[^}]+\}/g, "{orgId}")}`;
	}
	if (path === "/public/mer-platform" || path.startsWith("/content")) {
		return null; // base pieces, composed with a suffix literal
	}
	const suffix = path
		.replace(/\$\{encodeURIComponent\([^)]+\)\}/g, "{param}")
		.replace(/\$\{[^}]+\}/g, "{param}");
	// tech-commerce-api request() prefixes every suffix with /tech.
	const tech = /^\/(cart|checkout|products|wishlist|compare)(\/|$)/.test(
		suffix,
	)
		? "/tech"
		: "";
	return `/api/v1/public/mer-platform/{siteKey}${tech}${suffix}`;
}

test("gate: every literal public path in the web clients exists in OpenAPI", () => {
	const paths = openApiPaths();
	const templates = [
		...clientRouteTemplates(),
		{ file: "tech-commerce-api.ts (cachedList)", template: "/wishlist" },
		{ file: "tech-commerce-api.ts (cachedList)", template: "/compare" },
	];
	assert.ok(
		templates.length >= 30,
		`inventory too small: ${templates.length}`,
	);
	const missing: string[] = [];
	for (const { file, template } of templates) {
		const openApi = toOpenApiTemplate(template);
		if (!openApi) continue;
		// Path-param names differ per route; compare segment shapes.
		const shape = openApi.replace(/\{[^}]+\}/g, "{}");
		const exists = [...paths].some(
			(candidate) => candidate.replace(/\{[^}]+\}/g, "{}") === shape,
		);
		if (!exists) missing.push(`${file}: ${template} -> ${openApi}`);
	}
	assert.deepEqual(missing, []);
});

test("api base: every operator env shape normalizes to /api/v1 once", () => {
	assert.equal(
		normalizeMerApiBase("http://api:3001"),
		"http://api:3001/api/v1",
	);
	assert.equal(
		normalizeMerApiBase("http://127.0.0.1:13001/"),
		"http://127.0.0.1:13001/api/v1",
	);
	assert.equal(
		normalizeMerApiBase("https://api.mercms.shop/api"),
		"https://api.mercms.shop/api/v1",
	);
	assert.equal(
		normalizeMerApiBase("https://api.mercms.shop/api/v1/"),
		"https://api.mercms.shop/api/v1",
	);
});

test("api base: server rendering honors API_ORIGIN (compose/dev-local)", () => {
	const saved = { ...process.env };
	try {
		delete process.env.MER_API_URL;
		delete process.env.NEXT_PUBLIC_MER_API_URL;
		process.env.API_ORIGIN = "http://api:3001";
		assert.equal(merPlatformApiBase(), "http://api:3001/api/v1");
		process.env.MER_API_URL = "http://127.0.0.1:13001";
		assert.equal(merPlatformApiBase(), "http://127.0.0.1:13001/api/v1");
	} finally {
		process.env = saved;
	}
});

test("api-client: versioned base does not double /api/v1", () => {
	assert.equal(
		normalizeMerClientBaseUrl("https://api.mercms.shop/api/v1"),
		"https://api.mercms.shop",
	);
	assert.equal(
		normalizeMerClientBaseUrl("https://api.mercms.shop/api/"),
		"https://api.mercms.shop",
	);
	assert.equal(
		normalizeMerClientBaseUrl("http://localhost:13001"),
		"http://localhost:13001",
	);
});

function captureFetch(body: unknown, status = 200) {
	const calls: { url: string; init?: RequestInit }[] = [];
	const fetchImpl = (async (url: string, init?: RequestInit) => {
		calls.push({ url: String(url), init });
		return new Response(JSON.stringify(body), {
			status,
			headers: { "content-type": "application/json" },
		});
	}) as typeof fetch;
	return { calls, fetchImpl };
}

test("submissions: idempotency key fingerprints the complete body", async () => {
	const { calls, fetchImpl } = captureFetch(
		{ data: { id: "s1", status: "new" } },
		201,
	);
	const base = { kind: "contact" as const, name: "Nguyen Van A" };
	await submitMerSubmission(
		{ ...base, phone: "0901234567", message: "first" },
		{ fetchImpl },
	);
	await submitMerSubmission(
		{ ...base, phone: "0909999999", message: "edited" },
		{ fetchImpl },
	);
	await submitMerSubmission(
		{ ...base, phone: "0901234567", message: "first" },
		{ fetchImpl },
	);
	const bodies = calls.map(
		(call) =>
			JSON.parse(String(call.init?.body)) as Record<string, unknown>,
	);
	// Edited phone/message must not reuse the first key (409 trap)…
	assert.notEqual(bodies[0]!.idempotencyKey, bodies[1]!.idempotencyKey);
	// …while an exact retry replays with the same key.
	assert.equal(bodies[0]!.idempotencyKey, bodies[2]!.idempotencyKey);
	assert.match(calls[0]!.url, /\/public\/mer-platform\/[^/]+\/submissions$/);
});

test("catalog mapping: child category resolves to its Tech section", () => {
	const product = catalogProductToTech({
		slug: "cpu-test",
		name: "CPU test",
		categorySlug: "cpu-vi-xu-ly",
		categorySlugs: ["cpu-vi-xu-ly", "linh-kien", "mer-tech"],
		priceVnd: 1000000,
		variants: [{ sku: "CPU-1", priceVnd: 1000000, isDefault: true }],
	} as never);
	assert.ok(product);
	assert.equal(product!.category, "linh-kien");
	assert.equal(product!.categorySlug, "cpu-vi-xu-ly");
});

test("food quote: lines sanitized (slug, integer qty, empty note dropped)", async () => {
	const { calls, fetchImpl } = captureFetch({
		data: { lines: [], subtotalVnd: 0, feeStatus: "unconfigured" },
	});
	await quoteFoodOrder(
		{
			lines: [{ slug: " Banh-Trang ", quantity: 2.6, note: "  " }],
			zoneCode: " Q1 ",
			locale: "en",
		},
		fetchImpl,
	);
	const body = JSON.parse(String(calls[0]!.init?.body)) as {
		lines: unknown[];
		zoneCode: string;
	};
	assert.deepEqual(body.lines, [{ slug: "banh-trang", quantity: 3 }]);
	assert.equal(body.zoneCode, "q1");
	assert.equal((body as { locale?: string }).locale, "en");
	assert.match(calls[0]!.url, /\/food\/quote$/);
});

test("classified report: slug normalized, empty reporter phone omitted", async () => {
	const { calls, fetchImpl } = captureFetch({ data: { ok: true } }, 201);
	await reportClassifiedListing(
		" Ban-Laptop-ABC ",
		{ reason: " spam ", phone: " " },
		fetchImpl,
	);
	assert.match(
		calls[0]!.url,
		/\/classifieds\/listings\/ban-laptop-abc\/report$/,
	);
	const body = JSON.parse(String(calls[0]!.init?.body)) as Record<
		string,
		unknown
	>;
	assert.equal(body.reason, "spam");
	assert.equal("reporterPhone" in body, false);
});

test("tech lists: concurrent wishlist loads share one GET", async () => {
	let hits = 0;
	const original = globalThis.fetch;
	globalThis.fetch = (async () => {
		hits += 1;
		return new Response(JSON.stringify({ data: { items: [] } }), {
			status: 200,
			headers: { "content-type": "application/json" },
		});
	}) as typeof fetch;
	try {
		const [a, b, c] = await Promise.all([
			fetchTechWishlist(),
			fetchTechWishlist(),
			fetchTechWishlist(),
		]);
		assert.ok(a.ok && b.ok && c.ok);
		assert.equal(hits, 1);
	} finally {
		globalThis.fetch = original;
	}
});

test("checkout PATCH: same session, token header, empty optionals dropped", async () => {
	let seen: { url: string; init?: RequestInit } | null = null;
	const original = globalThis.fetch;
	globalThis.fetch = (async (url: string, init?: RequestInit) => {
		seen = { url: String(url), init };
		return new Response(
			JSON.stringify({ data: { id: "sess-1", status: "open" } }),
			{ status: 200, headers: { "content-type": "application/json" } },
		);
	}) as typeof fetch;
	try {
		const result = await updateTechCheckout("sess-1", "tok-1", {
			customer: { name: "A", phone: "0901234567", email: "" },
			address: { province: "HCM", detail: "1 Le Loi", ward: "" },
			paymentMethod: "cod",
			shippingMethod: "",
			locale: "vi",
		});
		assert.ok(result.ok);
		assert.match(seen!.url, /\/tech\/checkout\/sess-1$/);
		assert.equal(seen!.init?.method, "PATCH");
		const headers = seen!.init?.headers as Record<string, string>;
		assert.equal(headers["x-checkout-token"], "tok-1");
		const body = JSON.parse(String(seen!.init?.body)) as {
			customer: Record<string, unknown>;
			address: Record<string, unknown>;
			shippingMethod?: string;
		};
		assert.equal("email" in body.customer, false);
		assert.equal("ward" in body.address, false);
		assert.equal("shippingMethod" in body, false);
	} finally {
		globalThis.fetch = original;
	}
});

test("source pins: cart/checkout/report guards stay in place", () => {
	const cart = readFileSync(
		join(ROOT, "apps/web/components/site/tech-cart.tsx"),
		"utf8",
	);
	// Converted/expired carts never resurrect as the live cart.
	assert.match(cart, /fetched\.data\.status === "active"/);
	// First add into a just-migrated cart must not double the quantity.
	assert.match(cart, /cart\.id !== previousCartId/);
	// Checkout retries reuse the stored session.
	assert.match(cart, /storedTechCheckout\(\)/);
	assert.match(cart, /rememberTechCheckout\(session\.data\.id/);
	const pillars = readFileSync(
		join(ROOT, "apps/web/components/site/pillars.tsx"),
		"utf8",
	);
	// Report form only where a backend classifieds row exists.
	assert.match(pillars, /listing\.source === "classifieds"/);
	const composer = readFileSync(
		join(ROOT, "apps/web/components/site/solution-composer.tsx"),
		"utf8",
	);
	assert.match(composer, /AbortSignal\.timeout\(12000\)/);
});

test("inventory: no other fetch( call sites hide outside shared clients", () => {
	const allowed = new Set([
		"apps/web/components/site/mer-platform.ts",
		"apps/web/components/site/submissions.ts",
		"apps/web/components/site/storefront-api.ts",
		"apps/web/components/site/tech-commerce-api.ts",
		"apps/web/components/site/solution-composer.tsx",
		"apps/web/components/site/demo-enter.tsx",
	]);
	const offenders: string[] = [];
	for (const file of walk(join(ROOT, "apps/web"))) {
		const relative = file.slice(ROOT.length + 1);
		if (relative.includes("/scripts/")) continue;
		if (allowed.has(relative)) continue;
		const source = readFileSync(file, "utf8");
		if (/\bfetch\(/.test(source)) offenders.push(relative);
	}
	assert.deepEqual(offenders, []);
});
