import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import test, { after, before } from "node:test";
import { bootTestApi, type TestApi } from "../support/api-harness";
import { SessionGuard } from "../../apps/api/src/session.guard";
import { ActorIdentityInterceptor } from "../../apps/api/src/actor-identity.interceptor";
import { ApiErrorFilter } from "../../apps/api/src/api-error.filter";
import { isOriginAllowed } from "../../apps/api/src/cors-options";
import {
	FixedWindowRateLimiter,
	clientIp,
	createJsonBodyMiddleware,
	createRateLimitMiddleware,
	createRequestContextMiddleware,
	rateLimitScope,
	resolveHttpHardeningConfig,
} from "../../apps/api/src/http-hardening";
import { ApiError } from "../../packages/backend-platform/src/api-standard";

/**
 * Global security/validation attack suite (scope A): the shared
 * guard / interceptor / hardening middleware / error filter / CORS
 * layer, exercised both as units and through the real HTTP stack
 * (tests/support/api-harness). Module-specific business rules are
 * covered by each module's own tests; here every assertion is about
 * the layer that must hold for ALL 1.5k routes at once.
 */

let api: TestApi;
let tenant: string;
let otherTenant: string;
let owner: Awaited<ReturnType<TestApi["createActor"]>>;
let staff: Awaited<ReturnType<TestApi["createActor"]>>;
let customer: Awaited<ReturnType<TestApi["createActor"]>>;
let viewerToken: string;
let expiredToken: string;

function mintSession(
	tenantId: string,
	permissions: string[],
	expiresAt = new Date(Date.now() + 3_600_000),
): string {
	const token = `atk${randomUUID().replace(/-/g, "")}${randomUUID().replace(/-/g, "")}`;
	const hash = createHash("sha256").update(token).digest("hex");
	(api.db as any).sessions.set(hash, {
		token_hash: hash,
		tenant_id: tenantId,
		account_id: randomUUID(),
		permissions,
		expires_at: expiresAt,
	});
	return token;
}

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	otherTenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	customer = await api.createActor(tenant, "customer");
	viewerToken = mintSession(tenant, [
		"catalog.product.read",
		"commerce-transactions.read",
		"commerce-shipping-tax.read",
		"manufacturing-quality.read",
		"product-seo.read",
		"mer-platform.read",
		"user-accounts.read",
	]);
	expiredToken = mintSession(
		tenant,
		["user-accounts.manage"],
		new Date(Date.now() - 60_000),
	);
});

after(async () => {
	await api.close();
});

// ── Baseline regression: the routes a static scan flagged as
// "no permission metadata" DO declare it at runtime; staff, viewer,
// customer and anonymous callers must not write through them. ──────

const FLAGGED_WRITES: [string, string, unknown][] = [
	["POST", "commerce-shipping-tax/zones", { name: "Z-atk", countries: ["VN"] }],
	[
		"POST",
		"commerce-transactions/transactions",
		{ orderId: randomUUID(), type: "charge", method: "card", amountVnd: 1000 },
	],
	[
		"POST",
		`commerce-transactions/orders/${randomUUID()}/refunds`,
		{ amountVnd: 1000, method: "card", reason: "atk" },
	],
	["POST", `commerce-transactions/transactions/${randomUUID()}/reconcile`, {}],
	[
		"PATCH",
		`commerce-transactions/transactions/${randomUUID()}/status`,
		{ status: "succeeded" },
	],
	["POST", "manufacturing/boms", { productSku: "ATK-1", components: [] }],
	["POST", "manufacturing/orders", { productSku: "ATK-1", quantity: 1 }],
	["POST", "product-seo/categories", { name: "Atk Cat", slug: "atk-cat" }],
	["DELETE", `product-seo/tags/${randomUUID()}`, undefined],
	["PUT", `product-seo/products/${randomUUID()}/slug`, { slug: "atk" }],
];

test("flagged write routes: anon 401, staff/customer/viewer 403, owner not guard-blocked", async () => {
	for (const [method, suffix, body] of FLAGGED_WRITES) {
		const path = `/orgs/${tenant}/${suffix}`;
		const anon = await api.request(method, path, { body });
		assert.equal(anon.status, 401, `anon ${method} ${suffix}`);
		for (const [name, token] of [
			["staff", staff.token],
			["customer", customer.token],
			["viewer", viewerToken],
		] as const) {
			const res = await api.request(method, path, { token, body });
			assert.equal(res.status, 403, `${name} ${method} ${suffix}: ${JSON.stringify(res.body)}`);
		}
		const own = await api.request(method, path, { token: owner.token, body });
		assert.notEqual(own.status, 401, `owner ${method} ${suffix}`);
		assert.notEqual(own.status, 403, `owner ${method} ${suffix}: ${JSON.stringify(own.body)}`);
	}
});

test("viewer cannot use POST compute/export-style endpoints declared .read", async () => {
	const computes: [string, unknown][] = [
		["commerce-shipping-tax/quote", { country: "VN", subtotalVnd: 100_000 }],
		["commerce-shipping-tax/tax/calculate", { amountVnd: 100_000 }],
		["manufacturing/bom-explosion", { productSku: "ATK-1", quantity: 1 }],
		["user-accounts/permissions/simulate", { roles: ["owner"] }],
	];
	for (const [suffix, body] of computes) {
		const res = await api.request("POST", `/orgs/${tenant}/${suffix}`, {
			token: viewerToken,
			body,
		});
		assert.equal(res.status, 403, `viewer POST ${suffix}`);
	}
	// GET export surface: viewer holds mer-platform.read, so the read
	// itself is allowed by design; anonymous must never reach it.
	const anonExport = await api.request(
		"GET",
		`/orgs/${tenant}/mer-platform/submissions/export.csv`,
	);
	assert.equal(anonExport.status, 401);
});

test("fake, expired and JWT-shaped tokens are 401; cross-tenant is 403", async () => {
	const path = `/orgs/${tenant}/commerce-transactions/transactions`;
	for (const token of [
		expiredToken,
		"eyJhbGciOiJub25lIn0.eyJyb2xlIjoib3duZXIifQ.signature",
		"x".repeat(48),
		"short",
	]) {
		const res = await api.request("GET", path, { token });
		assert.equal(res.status, 401, `token ${token.slice(0, 12)}…`);
	}
	const cross = await api.request(
		"GET",
		`/orgs/${otherTenant}/commerce-transactions/transactions`,
		{ token: owner.token },
	);
	assert.equal(cross.status, 403);
	// Uppercase orgId is the same tenant (UUIDs are case-insensitive)
	// and must resolve to the session tenant, not a shadow tenant.
	const upper = await api.request(
		"GET",
		`/orgs/${tenant.toUpperCase()}/commerce-transactions/transactions`,
		{ token: owner.token },
	);
	assert.equal(upper.status, 200, JSON.stringify(upper.body));
});

test("cross-tenant IDOR: another tenant's owner cannot read a zone by id", async () => {
	const created = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{ token: owner.token, body: { name: "IDOR zone", countries: ["VN"] } },
	);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const zoneId = created.body.data.id;
	const otherOwner = await api.createActor(otherTenant, "owner");
	const stolen = await api.request(
		"GET",
		`/orgs/${otherTenant}/commerce-shipping-tax/zones/${zoneId}`,
		{ token: otherOwner.token },
	);
	assert.ok(
		stolen.status === 404 || stolen.status === 403,
		`expected 404/403, got ${stolen.status}`,
	);
	assert.ok(!JSON.stringify(stolen.body).includes("IDOR zone"));
});

test("mass assignment: tenantId/id/createdAt/role in body are not honoured", async () => {
	const fixedId = randomUUID();
	const res = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{
			token: owner.token,
			body: {
				name: "Mass zone",
				countries: ["VN"],
				id: fixedId,
				tenantId: otherTenant,
				orgId: otherTenant,
				createdAt: "2000-01-01T00:00:00.000Z",
				role: "owner",
				permissions: ["user-accounts.manage"],
			},
		},
	);
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assert.equal(res.body.data.tenantId, tenant);
	assert.notEqual(res.body.data.id, fixedId);
	assert.ok(!String(res.body.data.createdAt).startsWith("2000-"));

	// Public self-registration cannot self-assign the owner role.
	const email = `atk-${randomUUID().slice(0, 8)}@mer.test`;
	const reg = await api.request(
		"POST",
		`/orgs/${tenant}/user-accounts/auth/register`,
		{
			body: {
				email,
				displayName: "Atk",
				password: "Test-Password-123!",
				roles: ["owner"],
				role: "owner",
				status: "active",
				permissions: ["user-accounts.manage"],
			},
		},
	);
	assert.ok(reg.status < 300, JSON.stringify(reg.body));
	const roles = reg.body.data.roles ?? reg.body.data.account?.roles ?? [];
	assert.ok(!roles.includes("owner"), `roles=${JSON.stringify(roles)}`);
	assert.notEqual(reg.body.data.status, "active");
});

test("injection strings are stored literally; object operators are 400, never 500", async () => {
	const payload = `x'); DROP TABLE zones;-- <script>alert(1)</script>`;
	const res = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{ token: owner.token, body: { name: payload, countries: ["VN"] } },
	);
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assert.equal(res.body.data.name, payload);
	const search = await api.request(
		"GET",
		`/orgs/${tenant}/commerce-shipping-tax/zones?search=${encodeURIComponent("' OR 1=1--")}`,
		{ token: owner.token },
	);
	assert.equal(search.status, 200);
	const nosql = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{
			token: owner.token,
			body: { name: { $ne: null }, countries: ["VN"] },
		},
	);
	assert.equal(nosql.status, 400, JSON.stringify(nosql.body));
	const proto = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{
			token: owner.token,
			rawBody: `{"name":"Proto zone","countries":["VN"],"__proto__":{"polluted":"yes"}}`,
		},
	);
	assert.equal(proto.status, 400, `__proto__ body: ${proto.status}`);
	assert.equal(({} as any).polluted, undefined);
});

test("malformed JSON, wrong content-type, oversized body, unknown route: clean envelopes", async () => {
	const malformed = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{ token: owner.token, rawBody: "{not json" },
	);
	assert.equal(malformed.status, 400);
	assert.equal(malformed.body.error.code, "INVALID_JSON");
	assert.ok(!JSON.stringify(malformed.body).includes("at Object"));

	const wrongType = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{
			token: owner.token,
			rawBody: "name=x",
			headers: { "content-type": "application/x-www-form-urlencoded" },
		},
	);
	assert.equal(wrongType.status, 415);

	const huge = await api.request(
		"POST",
		`/orgs/${tenant}/commerce-shipping-tax/zones`,
		{
			token: owner.token,
			rawBody: JSON.stringify({ name: "x".repeat(1_100_000), countries: ["VN"] }),
		},
	);
	assert.equal(huge.status, 413, `huge body: ${huge.status}`);

	const unknown = await api.request("GET", `/orgs/${tenant}/no-such-module`, {
		token: owner.token,
	});
	assert.equal(unknown.status, 404);
	assert.ok(unknown.body.error.requestId);
	assert.equal(unknown.headers.get("x-content-type-options"), "nosniff");
	assert.ok(
		(unknown.headers.get("content-security-policy") ?? "").includes(
			"default-src 'none'",
		),
		"CSP header on API responses",
	);
});

test("upload: SVG script, magic-byte mismatch and oversized image are refused", async () => {
	const path = `/orgs/${tenant}/mer-platform/media`;
	const svgScript = Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="1" height="1"/></svg>`,
	).toString("base64");
	const svg = await api.request("POST", path, {
		token: owner.token,
		body: { filename: "x.svg", dataUrl: `data:image/svg+xml;base64,${svgScript}` },
	});
	assert.equal(svg.status, 400, JSON.stringify(svg.body));

	const notPng = Buffer.from("<html><script>alert(1)</script></html>").toString("base64");
	const mismatch = await api.request("POST", path, {
		token: owner.token,
		body: { filename: "../../evil.png", dataUrl: `data:image/png;base64,${notPng}` },
	});
	assert.equal(mismatch.status, 400);

	const bigPng = Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		Buffer.alloc(2_200_000, 1),
	]).toString("base64");
	const oversized = await api.request("POST", path, {
		token: owner.token,
		body: { filename: "big.png", dataUrl: `data:image/png;base64,${bigPng}` },
	});
	assert.equal(oversized.status, 400, `oversized: ${oversized.status}`);

	const viewerUpload = await api.request("POST", path, {
		token: viewerToken,
		body: { filename: "x.svg", dataUrl: `data:image/svg+xml;base64,${svgScript}` },
	});
	assert.equal(viewerUpload.status, 403);
});

// ── Guard units ────────────────────────────────────────────────────

function guardContext(req: any, handler = () => {}, cls: any = class {}) {
	return {
		getClass: () => cls,
		getHandler: () => handler,
		switchToHttp: () => ({ getRequest: () => req }),
	} as any;
}

function fakeReflector(map: Record<string, unknown>) {
	return {
		get: (key: string) => map[key],
		getAllAndOverride: (key: string) => map[key],
	} as any;
}

const SUPER_SESSION = {
	tenant_id: "11111111-1111-4111-8111-111111111111",
	account_id: "22222222-2222-4222-8222-222222222222",
	permissions: ["user-accounts.manage"],
};

function guardWith(sessionRows: unknown[], metadata: Record<string, unknown>) {
	const db = { query: async () => sessionRows } as any;
	return new SessionGuard(db, fakeReflector(metadata));
}

function authedReq(extra: Record<string, unknown> = {}) {
	return {
		headers: { authorization: `Bearer ${"a".repeat(48)}` },
		params: { orgId: SUPER_SESSION.tenant_id },
		method: "POST",
		url: "/api/v1/orgs/x/things",
		originalUrl: "/api/v1/orgs/x/things",
		...extra,
	};
}

test("guard fail-closed: missing permission metadata refuses even super-admin; bad token is 401 first", async () => {
	const noMeta = guardWith([SUPER_SESSION], {});
	await assert.rejects(
		() => noMeta.canActivate(guardContext(authedReq())),
		(error: any) => error.getStatus?.() === 403,
	);
	// An invalid/unknown token must answer 401, not leak that the
	// route lacks permission metadata via a 403.
	const badToken = guardWith([], {});
	await assert.rejects(
		() => badToken.canActivate(guardContext(authedReq())),
		(error: any) => error.getStatus?.() === 401,
	);
	// Non-string metadata (a future module's typo) is a clean 403,
	// never a TypeError 500.
	const badMeta = guardWith([SUPER_SESSION], {
		"mer:required-permission": ["catalog.product.manage"],
	});
	await assert.rejects(
		() => badMeta.canActivate(guardContext(authedReq())),
		(error: any) => error.getStatus?.() === 403,
	);
	// Corrupt session row (permissions not an array) must not crash.
	const corrupt = guardWith(
		[{ ...SUPER_SESSION, permissions: "user-accounts.manage" }],
		{ "mer:required-permission": "catalog.product.manage" },
	);
	await assert.rejects(
		() => corrupt.canActivate(guardContext(authedReq())),
		(error: any) => [401, 403].includes(error.getStatus?.()),
	);
});

test("guard: public/health exemptions still strip spoofed actor headers", async () => {
	const pub = guardWith([], { "mer:public-route": true });
	const req: any = {
		headers: {
			"x-actor-id": "victim-account",
			"x-actor-permissions": "user-accounts.manage",
		},
		params: {},
		method: "POST",
		url: "/api/v1/orgs/x/commerce-orders/track",
	};
	assert.equal(await pub.canActivate(guardContext(req)), true);
	assert.equal(req.headers["x-actor-id"], undefined);
	assert.equal(req.headers["x-actor-permissions"], undefined);
});

test("guard: class-level permission metadata is honoured as fallback", async () => {
	// Handler carries no metadata of its own; the controller class
	// declares it. Reflector.get resolves per-target, like Nest's.
	class ClassLevelController {}
	const reflector = {
		get: (key: string, target: unknown) =>
			key === "mer:required-permission" && target === ClassLevelController
				? "catalog.product.manage"
				: undefined,
	} as any;
	const classGuard = new SessionGuard(
		{ query: async () => [SUPER_SESSION] } as any,
		reflector,
	);
	assert.equal(
		await classGuard.canActivate(
			guardContext(authedReq(), () => {}, ClassLevelController),
		),
		true,
	);
});

test("actor interceptor: stamped identity wins; unauthenticated body actorId is stripped", () => {
	const interceptor = new ActorIdentityInterceptor();
	const run = (req: any) => {
		let passed = false;
		interceptor.intercept(
			{ switchToHttp: () => ({ getRequest: () => req }) } as any,
			{
				handle: () => {
					passed = true;
					return null;
				},
			} as any,
		);
		assert.ok(passed);
		return req.body;
	};
	// Authenticated: body cannot impersonate.
	assert.equal(
		run({
			headers: { "x-actor-id": "real-actor", authorization: "Bearer x" },
			body: { actorId: "victim", actor_id: "victim" },
		}).actorId,
		"real-actor",
	);
	// Public (no bearer): a guest-supplied actorId is attribution
	// spoofing and must not reach the service.
	const guest = run({
		headers: {},
		body: { actorId: "victim", actor_id: "victim", note: "hi" },
	});
	assert.equal(guest.actorId, undefined);
	assert.equal(guest.actor_id, undefined);
	assert.equal(guest.note, "hi");
});

// ── Hardening middleware units ─────────────────────────────────────

test("rate limit scope covers guest commerce, order tracking and session issuance", () => {
	assert.equal(
		rateLimitScope("/api/v1/orgs/abc/commerce-cart/carts"),
		"public",
	);
	assert.equal(
		rateLimitScope("/api/v1/orgs/abc/commerce-checkout/sessions/x/place-order"),
		"public",
	);
	assert.equal(
		rateLimitScope("/api/v1/orgs/abc/commerce-orders/track?code=1"),
		"public",
	);
	assert.equal(
		rateLimitScope(
			"/api/v1/orgs/abc/user-accounts/22222222-2222-4222-8222-222222222222/sessions",
		),
		"auth",
	);
	// Admin surfaces stay unthrottled here.
	assert.equal(rateLimitScope("/api/v1/orgs/abc/commerce-orders/orders"), null);
	assert.equal(rateLimitScope("/api/v1/orgs/abc/commerce-cart/admin/carts"), null);
});

test("clientIp: spoofed X-Forwarded-For prefix cannot rotate the bucket", () => {
	const config = resolveHttpHardeningConfig({ API_TRUST_PROXY: "true" } as any);
	const req: any = {
		headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.9" },
		socket: { remoteAddress: "172.21.0.1" },
	};
	// Our nginx appends the real client last ($proxy_add_x_forwarded_for);
	// the leftmost entry is whatever the client claimed.
	assert.equal(clientIp(req, config), "203.0.113.9");
	const rotated: any = {
		headers: { "x-forwarded-for": "5.6.7.8, 203.0.113.9" },
		socket: { remoteAddress: "172.21.0.1" },
	};
	assert.equal(clientIp(rotated, config), "203.0.113.9");
	// Without trust-proxy the header is ignored entirely.
	const untrusted = resolveHttpHardeningConfig({} as any);
	assert.equal(clientIp(req, untrusted), "172.21.0.1");
});

function fakeRes() {
	const headers = new Map<string, string>();
	return {
		headers,
		statusCode: 0,
		body: undefined as unknown,
		setHeader(name: string, value: string) {
			headers.set(name.toLowerCase(), value);
		},
		removeHeader(name: string) {
			headers.delete(name.toLowerCase());
		},
		status(code: number) {
			this.statusCode = code;
			return {
				json: (body: unknown) => {
					this.body = body;
				},
			};
		},
	};
}

async function runJsonBody(raw: string, contentType = "application/json") {
	const config = resolveHttpHardeningConfig({} as any);
	const middleware = createJsonBodyMiddleware(config);
	const req: any = new EventEmitter();
	req.method = "POST";
	req.url = "/api/v1/orgs/x/things";
	req.headers = {
		"content-type": contentType,
		"content-length": String(Buffer.byteLength(raw)),
	};
	const res = fakeRes();
	const done = new Promise<boolean>((resolve) => {
		middleware(req, res as any, () => resolve(true));
		setTimeout(() => resolve(false), 200);
	});
	req.emit("data", Buffer.from(raw));
	req.emit("end");
	const nextCalled = await done;
	return { req, res, nextCalled };
}

test("json body: prototype-pollution keys and extreme nesting are 400", async () => {
	const proto = await runJsonBody(`{"a":{"__proto__":{"polluted":1}}}`);
	assert.equal(proto.nextCalled, false);
	assert.equal(proto.res.statusCode, 400);
	assert.equal(({} as any).polluted, undefined);

	const ctor = await runJsonBody(`{"a":{"constructor":{"prototype":{"polluted":1}}}}`);
	assert.equal(ctor.nextCalled, false);
	assert.equal(ctor.res.statusCode, 400);

	const deep = `{"a":${"[".repeat(200)}1${"]".repeat(200)}}`;
	const deepRes = await runJsonBody(deep);
	assert.equal(deepRes.nextCalled, false);
	assert.equal(deepRes.res.statusCode, 400);

	// Legit nested payloads still pass.
	const ok = await runJsonBody(`{"a":{"b":[1,2,{"c":"x"}]}}`);
	assert.equal(ok.nextCalled, true);

	// Only application/*+json is JSON; text/+json is not.
	const textJson = await runJsonBody(`{"a":1}`, "text/+json");
	assert.equal(textJson.nextCalled, false);
	assert.equal(textJson.res.statusCode, 415);
});

test("request context: security headers include CSP; TRACE is 405", () => {
	const config = resolveHttpHardeningConfig({} as any);
	const middleware = createRequestContextMiddleware(config);
	const res = fakeRes();
	let nextCalled = false;
	middleware(
		{ method: "GET", url: "/api/v1/health", headers: {} } as any,
		res as any,
		() => {
			nextCalled = true;
		},
	);
	assert.ok(nextCalled);
	assert.ok(
		(res.headers.get("content-security-policy") ?? "").includes("default-src 'none'"),
	);
	const traceRes = fakeRes();
	middleware(
		{ method: "TRACE", url: "/api/v1/health", headers: {} } as any,
		traceRes as any,
		() => assert.fail("TRACE must not reach routing"),
	);
	assert.equal(traceRes.statusCode, 405);
});

test("cors: suffix without leading dot cannot match a look-alike host", () => {
	const env = { CORS_ALLOWED_ORIGIN_SUFFIXES: "shop.example.com" } as any;
	assert.equal(isOriginAllowed("https://evilshop.example.com", env), false);
	assert.equal(isOriginAllowed("https://a.shop.example.com", env), true);
	assert.equal(isOriginAllowed("https://shop.example.com", env), true);
	assert.equal(isOriginAllowed("http://a.shop.example.com", env), false);
	assert.equal(isOriginAllowed("null", env), false);
});

test("error filter: secrets in ApiError details/message are redacted", () => {
	const filter = new ApiErrorFilter();
	const run = (exception: unknown) => {
		const res: any = fakeRes();
		res.end = () => {};
		filter.catch(exception, {
			switchToHttp: () => ({
				getRequest: () => ({
					method: "POST",
					url: "/api/v1/orgs/x/things",
					headers: {},
				}),
				getResponse: () => res,
			}),
		} as any);
		return res;
	};
	const res = run(
		new ApiError(
			"VALIDATION_FAILED",
			"bad credential Bearer abcdefghijklmnopqrstuvwxyz0123456789",
			400,
			{
				password: "hunter2-secret",
				nested: { apiKey: "sk-live-secret", token: "tok-secret" },
				fields: [{ field: "email", code: "INVALID", message: "bad email" }],
			},
		),
	);
	const text = JSON.stringify(res.body);
	assert.ok(!text.includes("hunter2-secret"), text);
	assert.ok(!text.includes("sk-live-secret"), text);
	assert.ok(!text.includes("tok-secret"), text);
	assert.ok(!text.includes("abcdefghijklmnopqrstuvwxyz0123456789"), text);
	assert.ok(text.includes("bad email"), "useful validation detail kept");

	const range = run(new RangeError("invalid card 4111 1111 1111 1111 supplied"));
	assert.ok(!JSON.stringify(range.body).includes("4111"), JSON.stringify(range.body));
});

test("csv export: public-form formula payloads are neutralised", async () => {
	const siteKey = `atk-${randomUUID().slice(0, 8)}`;
	const base = `/orgs/${tenant}/mer-platform`;
	const put = await api.request("PUT", `${base}/settings`, {
		token: owner.token,
		body: { siteKey, home: { heroTitleVi: "Atk" } },
	});
	assert.equal(put.status, 200, JSON.stringify(put.body));
	const publish = await api.request("POST", `${base}/settings/publish`, {
		token: owner.token,
		body: {},
	});
	assert.ok(publish.status < 300, JSON.stringify(publish.body));
	const submit = await api.request(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		{
			body: {
				kind: "contact",
				name: "=2+5+cmd|' /C calc'!A0",
				phone: "0901111222",
				message: "@SUM(1+1)",
			},
		},
	);
	assert.equal(submit.status, 201, JSON.stringify(submit.body));
	const csv = await api.request("GET", `${base}/submissions/export.csv`, {
		token: owner.token,
	});
	assert.equal(csv.status, 200);
	const text = String(csv.body);
	assert.ok(text.includes(`"'=2+5`), text.slice(0, 400));
	assert.ok(!text.includes(`"=2+5`), "formula cell must not start with =");
	assert.ok(!text.includes(`"@SUM`), "formula cell must not start with @");
});

test("webhook: forged provider callback without valid signature is not acked as success", async () => {
	const res = await api.request(
		"POST",
		`/orgs/${tenant}/payment-gateways/webhooks/vnpay`,
		{
			body: {
				vnp_TxnRef: "atk-1",
				vnp_Amount: "100000",
				vnp_ResponseCode: "00",
				vnp_SecureHash: "deadbeef".repeat(8),
			},
		},
	);
	assert.ok(
		res.status >= 400 || res.body?.RspCode !== "00",
		`forged webhook acked: ${res.status} ${JSON.stringify(res.body)}`,
	);
});

test("rate limit middleware: guest commerce scope answers 429 with Retry-After", async () => {
	const config = resolveHttpHardeningConfig({
		API_RATE_LIMIT_MAX: "2",
	} as any);
	const middleware = createRateLimitMiddleware(
		config,
		new FixedWindowRateLimiter(2, 60_000),
	);
	const attempt = () => {
		const res = fakeRes();
		let nextCalled = false;
		middleware(
			{
				method: "POST",
				url: `/api/v1/orgs/${tenant}/commerce-cart/carts`,
				headers: {},
				socket: { remoteAddress: "203.0.113.50" },
			} as any,
			res as any,
			() => {
				nextCalled = true;
			},
		);
		return { res, nextCalled };
	};
	assert.ok(attempt().nextCalled);
	assert.ok(attempt().nextCalled);
	const blocked = attempt();
	assert.equal(blocked.nextCalled, false);
	assert.equal(blocked.res.statusCode, 429);
	assert.ok(blocked.res.headers.get("retry-after"));
});

test("unsupported method on a known path is a clean 404/405 envelope, never 500", async () => {
	const res = await api.request(
		"PUT",
		`/orgs/${tenant}/commerce-transactions/transactions`,
		{ token: owner.token, body: {} },
	);
	assert.ok([404, 405].includes(res.status), `status ${res.status}`);
	assert.ok(res.body.error.code);
});
