import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import { createRequire } from "node:module";
import { join } from "node:path";

// @nestjs/common is an apps/api dependency; resolve it from there
// (same pattern as login-production-composition.test.ts).
const apiRequire = createRequire(
	join(__dirname, "../../apps/api/package.json"),
);
const {
	BadRequestException,
	ForbiddenException,
	HttpException,
	NotFoundException,
	UnauthorizedException,
} = apiRequire("@nestjs/common") as {
	BadRequestException: new (message?: string | string[]) => Error;
	ForbiddenException: new () => Error;
	HttpException: new (message: string, status: number) => Error;
	NotFoundException: new (message?: string) => Error;
	UnauthorizedException: new () => Error;
};
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { ApiErrorFilter } from "../../apps/api/src/api-error.filter";
import {
	FixedWindowRateLimiter,
	applySecurityHeaders,
	clientIp,
	createJsonBodyMiddleware,
	createRateLimitMiddleware,
	createRequestContextMiddleware,
	rateLimitScope,
	resolveHttpHardeningConfig,
} from "../../apps/api/src/http-hardening";

interface MockResponse {
	headers: Map<string, string>;
	removed: string[];
	statusCode: number;
	body: unknown;
	headersSent: boolean;
	setHeader(name: string, value: string): void;
	removeHeader(name: string): void;
	status(code: number): { json(body: unknown): void };
	end(): void;
}

function mockResponse(): MockResponse {
	const res: MockResponse = {
		headers: new Map(),
		removed: [],
		statusCode: 0,
		body: undefined,
		headersSent: false,
		setHeader(name, value) {
			res.headers.set(name.toLowerCase(), value);
		},
		removeHeader(name) {
			res.removed.push(name.toLowerCase());
			res.headers.delete(name.toLowerCase());
		},
		status(code) {
			res.statusCode = code;
			return {
				json(body) {
					res.body = body;
				},
			};
		},
		end() {},
	};
	return res;
}

function mockRequest(overrides: Record<string, unknown> = {}) {
	return {
		method: "GET",
		url: "/api/v1/health",
		headers: {} as Record<string, string | string[] | undefined>,
		...overrides,
	};
}

function runFilter(exception: unknown, req = mockRequest()) {
	const res = mockResponse();
	const host = {
		switchToHttp: () => ({
			getRequest: () => req,
			getResponse: () => res,
		}),
	};
	new ApiErrorFilter().catch(exception, host as never);
	return { req, res, body: res.body as { error: Record<string, unknown> } };
}

test("filter: ApiError keeps code/status/details and carries request id + security headers", () => {
	const { res, body } = runFilter(
		new ApiError("VALIDATION_FAILED", "email sai", 400, {
			fields: [{ field: "email", code: "INVALID", message: "email sai" }],
		}),
		mockRequest({ headers: { "x-request-id": "req-12345678" } }),
	);
	assert.equal(res.statusCode, 400);
	assert.equal(body.error.code, "VALIDATION_FAILED");
	assert.equal(body.error.requestId, "req-12345678");
	assert.equal(res.headers.get("x-request-id"), "req-12345678");
	assert.equal(res.headers.get("x-content-type-options"), "nosniff");
	assert.equal(res.headers.get("x-frame-options"), "DENY");
	assert.equal(res.headers.get("cache-control"), "no-store");
	assert.ok(res.removed.includes("x-powered-by"));
});

test("filter: HttpExceptions map to envelope with generic messages (401/403/404)", () => {
	for (const [exception, status, code] of [
		[new UnauthorizedException(), 401, "UNAUTHORIZED"],
		[new ForbiddenException(), 403, "FORBIDDEN"],
		[
			new NotFoundException("Cannot GET /api/v1/secret-internal"),
			404,
			"NOT_FOUND",
		],
	] as const) {
		const { res, body } = runFilter(exception);
		assert.equal(res.statusCode, status);
		assert.equal(body.error.code, code);
		assert.ok(typeof body.error.requestId === "string");
		assert.equal(res.headers.get("x-request-id"), body.error.requestId);
		assert.ok(!JSON.stringify(body).includes("secret-internal"));
		assert.ok(!JSON.stringify(body).includes("stack"));
	}
});

test("filter: validation 400 keeps sanitized input messages as details", () => {
	const { res, body } = runFilter(
		new BadRequestException([
			"email must be an email",
			"name should not be empty",
		]),
	);
	assert.equal(res.statusCode, 400);
	assert.equal(body.error.code, "VALIDATION_FAILED");
	assert.deepEqual((body.error.details as { messages: string[] }).messages, [
		"email must be an email",
		"name should not be empty",
	]);
});

test("filter: body-parser style errors map to 400 INVALID_JSON / 413", () => {
	const parse = runFilter(
		Object.assign(
			new SyntaxError("Unexpected token < in JSON at position 0"),
			{
				type: "entity.parse.failed",
				body: "{secret",
			},
		),
	);
	assert.equal(parse.res.statusCode, 400);
	assert.equal(parse.body.error.code, "INVALID_JSON");
	assert.ok(!JSON.stringify(parse.body).includes("secret"));

	const large = runFilter(
		Object.assign(new Error("request entity too large"), {
			type: "entity.too.large",
		}),
	);
	assert.equal(large.res.statusCode, 413);
	assert.equal(large.body.error.code, "PAYLOAD_TOO_LARGE");
});

test("filter: unknown errors become generic 500 without leaking internals", () => {
	const original = console.error;
	const logged: unknown[][] = [];
	console.error = (...args: unknown[]) => logged.push(args);
	try {
		const { res, body } = runFilter(
			new Error("connect ECONNREFUSED db.internal:5432 password=hunter2"),
		);
		assert.equal(res.statusCode, 500);
		assert.equal(body.error.code, "INTERNAL_ERROR");
		const serialized = JSON.stringify(body);
		assert.ok(!serialized.includes("hunter2"));
		assert.ok(!serialized.includes("db.internal"));
		assert.ok(!serialized.includes("stack"));
		// ...but the server log keeps the real error + request id.
		assert.equal(logged.length, 1);
		assert.ok(
			String(logged[0]?.[0]).includes(body.error.requestId as string),
		);
	} finally {
		console.error = original;
	}
});

test("filter: RangeError stays 400; 429 ApiError sets Retry-After", () => {
	const range = runFilter(new RangeError("SKU không hợp lệ"));
	assert.equal(range.res.statusCode, 400);
	assert.equal(range.body.error.code, "VALIDATION_FAILED");

	const limited = runFilter(
		new ApiError("RATE_LIMITED", "chậm lại", 429, { retryAfterSeconds: 7 }),
	);
	assert.equal(limited.res.statusCode, 429);
	assert.equal(limited.res.headers.get("retry-after"), "7");
});

test("headers: HSTS only in production+https unless forced; config clamps env", () => {
	const prod = resolveHttpHardeningConfig({ NODE_ENV: "production" });
	const resHttp = mockResponse();
	applySecurityHeaders(mockRequest(), resHttp, prod);
	assert.equal(resHttp.headers.get("strict-transport-security"), undefined);

	const resHttps = mockResponse();
	applySecurityHeaders(mockRequest({ secure: true }), resHttps, prod);
	assert.match(
		resHttps.headers.get("strict-transport-security") ?? "",
		/max-age=31536000/,
	);

	const forced = resolveHttpHardeningConfig({ API_HSTS: "true" });
	const resForced = mockResponse();
	applySecurityHeaders(mockRequest(), resForced, forced);
	assert.ok(resForced.headers.get("strict-transport-security"));

	const clamped = resolveHttpHardeningConfig({
		API_BODY_LIMIT_BYTES: "999999999",
		API_RATE_LIMIT_MAX: "0",
		API_RATE_LIMIT_WINDOW_MS: "5",
	});
	assert.equal(clamped.bodyLimitBytes, 10 * 1024 * 1024);
	assert.equal(clamped.rateLimitMax, 0);
	assert.equal(clamped.rateLimitWindowMs, 1000);
	assert.equal(resolveHttpHardeningConfig({}).bodyLimitBytes, 1024 * 1024);
});

test("request context: assigns request id, stamps headers, rejects TRACE with 405", () => {
	const config = resolveHttpHardeningConfig({});
	const middleware = createRequestContextMiddleware(config);

	const req = mockRequest();
	const res = mockResponse();
	let nextCalled = false;
	middleware(req as never, res as never, () => {
		nextCalled = true;
	});
	assert.equal(nextCalled, true);
	assert.ok(res.headers.get("x-request-id"));
	assert.equal(res.headers.get("referrer-policy"), "no-referrer");
	assert.match(res.headers.get("permissions-policy") ?? "", /camera=\(\)/);

	const traceReq = mockRequest({ method: "TRACE" });
	const traceRes = mockResponse();
	middleware(traceReq as never, traceRes as never, () => {
		throw new Error("next must not be called");
	});
	assert.equal(traceRes.statusCode, 405);
	assert.match(traceRes.headers.get("allow") ?? "", /GET/);
	assert.equal(
		(traceRes.body as { error: { code: string } }).error.code,
		"METHOD_NOT_ALLOWED",
	);
});

test("rate limit: only public/auth scopes, 429 envelope + Retry-After, window resets", () => {
	assert.equal(rateLimitScope("/api/v1/public/sites/resolve"), "public");
	assert.equal(
		rateLimitScope("/api/v1/orgs/x/user-accounts/auth/otp/verify"),
		"auth",
	);
	assert.equal(rateLimitScope("/api/v1/orgs/x/catalog/products"), null);

	let now = 1_000_000;
	const limiter = new FixedWindowRateLimiter(2, 60_000, () => now);
	assert.equal(limiter.hit("public:1.2.3.4"), null);
	assert.equal(limiter.hit("public:1.2.3.4"), null);
	assert.equal(limiter.hit("public:1.2.3.4"), 60);
	now += 61_000;
	assert.equal(limiter.hit("public:1.2.3.4"), null);

	const config = resolveHttpHardeningConfig({
		API_RATE_LIMIT_MAX: "1",
		API_RATE_LIMIT_WINDOW_MS: "60000",
	});
	const middleware = createRateLimitMiddleware(config);
	const makeReq = () =>
		mockRequest({
			method: "POST",
			url: "/api/v1/orgs/x/user-accounts/auth/verify-credentials",
			ip: "203.0.113.9",
		});
	let passed = 0;
	middleware(makeReq() as never, mockResponse() as never, () => passed++);
	const blockedRes = mockResponse();
	middleware(makeReq() as never, blockedRes as never, () => passed++);
	assert.equal(passed, 1);
	assert.equal(blockedRes.statusCode, 429);
	assert.ok(Number(blockedRes.headers.get("retry-after")) >= 1);
	assert.equal(
		(blockedRes.body as { error: { code: string } }).error.code,
		"RATE_LIMITED",
	);

	// Business routes and disabled limiter pass through.
	const business = mockRequest({ url: "/api/v1/orgs/x/catalog/products" });
	middleware(business as never, mockResponse() as never, () => passed++);
	const disabled = createRateLimitMiddleware(
		resolveHttpHardeningConfig({ API_RATE_LIMIT_MAX: "0" }),
	);
	disabled(makeReq() as never, mockResponse() as never, () => passed++);
	assert.equal(passed, 3);
});

test("rate limit: forwarded-for is only trusted when configured", () => {
	const req = mockRequest({
		ip: "10.0.0.1",
		headers: { "x-forwarded-for": "203.0.113.1, 10.0.0.2" },
	});
	assert.equal(
		clientIp(req as never, resolveHttpHardeningConfig({})),
		"10.0.0.1",
	);
	// With trust-proxy, the LAST XFF entry wins: our nginx appends
	// the real client ($proxy_add_x_forwarded_for after
	// real_ip_recursive); earlier entries are client-claimed and
	// rotating them must not escape the rate-limit bucket.
	assert.equal(
		clientIp(
			req as never,
			resolveHttpHardeningConfig({ API_TRUST_PROXY: "true" }),
		),
		"10.0.0.2",
	);
});

function bodyRequest(body: string, headers: Record<string, string> = {}) {
	const stream = Readable.from([Buffer.from(body)]);
	return Object.assign(stream, {
		method: "POST",
		url: "/api/v1/orgs/x/catalog/products",
		headers: {
			"content-type": "application/json",
			"content-length": String(Buffer.byteLength(body)),
			...headers,
		},
		body: undefined as unknown,
	});
}

async function runBody(
	req: ReturnType<typeof bodyRequest>,
	config = resolveHttpHardeningConfig({}),
) {
	const res = mockResponse();
	const nextCalled = await new Promise<boolean>((resolve) => {
		createJsonBodyMiddleware(config)(req as never, res as never, () =>
			resolve(true),
		);
		// Error paths answer synchronously or on stream end; give the
		// stream a tick, then report whether next was reached.
		setTimeout(() => resolve(false), 25);
	});
	return { res, nextCalled };
}

test("json body: parses valid JSON, empty body becomes {}", async () => {
	const req = bodyRequest(JSON.stringify({ name: "Áo", price: 10 }));
	const { nextCalled } = await runBody(req);
	assert.equal(nextCalled, true);
	assert.deepEqual(req.body, { name: "Áo", price: 10 });

	const empty = bodyRequest("", { "content-length": "0" });
	const emptyResult = await runBody(empty);
	assert.equal(emptyResult.nextCalled, true);
	assert.deepEqual(empty.body, {});
});

test("json body: malformed JSON -> 400, wrong content type -> 415, primitive -> 400", async () => {
	const malformed = await runBody(bodyRequest("{not json"));
	assert.equal(malformed.nextCalled, false);
	assert.equal(malformed.res.statusCode, 400);
	assert.equal(
		(malformed.res.body as { error: { code: string } }).error.code,
		"INVALID_JSON",
	);
	assert.ok(malformed.res.headers.get("x-request-id"));

	const wrongType = await runBody(
		bodyRequest("name=abc", {
			"content-type": "application/x-www-form-urlencoded",
		}),
	);
	assert.equal(wrongType.res.statusCode, 415);
	assert.equal(
		(wrongType.res.body as { error: { code: string } }).error.code,
		"UNSUPPORTED_MEDIA_TYPE",
	);

	const primitive = await runBody(bodyRequest('"just-a-string"'));
	assert.equal(primitive.res.statusCode, 400);
});

test("json body: oversized payload -> 413 by declared length and by streaming", async () => {
	const config = resolveHttpHardeningConfig({ API_BODY_LIMIT_BYTES: "1024" });
	const big = JSON.stringify({ data: "x".repeat(5000) });

	const declared = await runBody(bodyRequest(big), config);
	assert.equal(declared.nextCalled, false);
	assert.equal(declared.res.statusCode, 413);
	assert.equal(
		(declared.res.body as { error: { code: string } }).error.code,
		"PAYLOAD_TOO_LARGE",
	);

	// Chunked transfer without content-length: cap hits mid-stream.
	const stream = Readable.from([
		Buffer.from('{"data":"'),
		Buffer.from("y".repeat(5000)),
		Buffer.from('"}'),
	]);
	const chunked = Object.assign(stream, {
		method: "POST",
		url: "/api/v1/orgs/x/catalog/products",
		headers: {
			"content-type": "application/json",
			"transfer-encoding": "chunked",
		},
		body: undefined as unknown,
	});
	const streamed = await runBody(chunked as never, config);
	assert.equal(streamed.nextCalled, false);
	assert.equal(streamed.res.statusCode, 413);
});

test("filter: HttpException 5xx is masked as INTERNAL_ERROR and logged", () => {
	const original = console.error;
	console.error = () => {};
	try {
		const { res, body } = runFilter(
			new HttpException("upstream secret detail", 502),
		);
		assert.equal(res.statusCode, 502);
		assert.equal(body.error.code, "INTERNAL_ERROR");
		assert.ok(!JSON.stringify(body).includes("secret"));
	} finally {
		console.error = original;
	}
});

// ── Shared Postgres rate-limit store (migration 010) ────────────────

import { readFileSync } from "node:fs";
import { PostgresRateLimiter } from "../../apps/api/src/http-hardening";

/**
 * In-memory stand-in for Postgres that honours the exact statements
 * PostgresRateLimiter issues: the atomic upsert increments and
 * returns hit_count; the prune deletes expired windows. Two limiter
 * instances sharing one FakeDb simulate two API instances.
 */
class FakeRateLimitDb {
	readonly buckets = new Map<string, { count: number; resetAt: number }>();
	readonly statements: string[] = [];
	failWith: Error | null = null;

	async query(sql: string, parameters: unknown[] = []): Promise<unknown> {
		this.statements.push(sql);
		if (this.failWith) throw this.failWith;
		if (sql.includes("INSERT INTO mer_rate_limit_buckets")) {
			assert.match(sql, /ON CONFLICT \(bucket_key, window_start\)/);
			assert.match(
				sql,
				/hit_count = mer_rate_limit_buckets\.hit_count \+ 1/,
			);
			assert.match(sql, /RETURNING hit_count/);
			const [bucketKey, windowStart, resetAt] = parameters as [
				string,
				number,
				number,
			];
			// Key is a SHA-256 hash — never a plaintext client IP.
			assert.match(bucketKey, /^[0-9a-f]{64}$/);
			const id = `${bucketKey}:${windowStart}`;
			const bucket = this.buckets.get(id) ?? { count: 0, resetAt };
			bucket.count += 1;
			this.buckets.set(id, bucket);
			// Postgres returns bigint as string through pg.
			return [{ hit_count: String(bucket.count) }];
		}
		if (sql.includes("DELETE FROM mer_rate_limit_buckets")) {
			const [before] = parameters as [number];
			for (const [id, bucket] of this.buckets) {
				if (bucket.resetAt < before) this.buckets.delete(id);
			}
			return [];
		}
		throw new Error(`unexpected SQL: ${sql}`);
	}
}

test("shared rate limit: two instances count against one Postgres window", async () => {
	const db = new FakeRateLimitDb();
	let now = 1_700_000_000_000;
	const instanceA = new PostgresRateLimiter(db, 3, 60_000, {
		now: () => now,
	});
	const instanceB = new PostgresRateLimiter(db, 3, 60_000, {
		now: () => now,
	});
	const key = "auth:203.0.113.9";
	assert.equal(await instanceA.hit(key), null);
	assert.equal(await instanceB.hit(key), null);
	assert.equal(await instanceA.hit(key), null);
	// Fourth hit across the fleet exceeds the shared allowance of 3.
	const retryAfter = await instanceB.hit(key);
	assert.ok(retryAfter !== null && retryAfter >= 1 && retryAfter <= 60);
	// A different client has its own bucket.
	assert.equal(await instanceA.hit("auth:198.51.100.2"), null);
	// Next window resets the count.
	now += 60_000;
	assert.equal(await instanceB.hit(key), null);
	// Expired windows are pruned opportunistically.
	now += 120_000;
	assert.equal(await instanceA.hit(key), null);
	await new Promise((resolve) => setImmediate(resolve));
	assert.ok(
		db.statements.some((sql) =>
			sql.includes("DELETE FROM mer_rate_limit_buckets"),
		),
	);
	for (const bucket of db.buckets.values()) {
		assert.ok(bucket.resetAt > now - 60_000);
	}
});

test("shared rate limit: Postgres outage falls back in-process and warns, never blocks", async () => {
	const db = new FakeRateLimitDb();
	db.failWith = new Error("connect ECONNREFUSED db:5432");
	const warnings: unknown[][] = [];
	let now = 1_700_000_000_000;
	const limiter = new PostgresRateLimiter(db, 2, 60_000, {
		now: () => now,
		logger: { warn: (...args: unknown[]) => warnings.push(args) },
	});
	const key = "public:203.0.113.9";
	assert.equal(await limiter.hit(key), null);
	assert.equal(await limiter.hit(key), null);
	// Fallback still enforces the limit locally.
	assert.ok((await limiter.hit(key)) !== null);
	// The outage is not silent, but warnings are throttled.
	assert.equal(warnings.length, 1);
	assert.match(String(warnings[0]?.[0]), /shared Postgres store unavailable/);
	now += 61_000;
	assert.equal(await limiter.hit(key), null);
	assert.equal(warnings.length, 2);
	// Recovery: shared counting resumes without restart.
	db.failWith = null;
	assert.equal(await limiter.hit("public:198.51.100.7"), null);
	assert.equal(db.buckets.size, 1);
});

test("shared rate limit: middleware answers 429 from the Postgres store", async () => {
	const db = new FakeRateLimitDb();
	const config = resolveHttpHardeningConfig({
		API_RATE_LIMIT_MAX: "1",
		API_RATE_LIMIT_WINDOW_MS: "60000",
		DATABASE_URL: "postgres://example.invalid/mer",
	});
	assert.equal(config.rateLimitSharedStore, true);
	assert.equal(
		resolveHttpHardeningConfig({
			DATABASE_URL: "postgres://example.invalid/mer",
			API_RATE_LIMIT_SHARED_STORE: "false",
		}).rateLimitSharedStore,
		false,
	);
	assert.equal(resolveHttpHardeningConfig({}).rateLimitSharedStore, false);

	const middleware = createRateLimitMiddleware(
		config,
		new PostgresRateLimiter(
			db,
			config.rateLimitMax,
			config.rateLimitWindowMs,
		),
	);
	const makeReq = () =>
		mockRequest({
			method: "POST",
			url: "/api/v1/orgs/x/user-accounts/auth/verify-credentials",
			ip: "203.0.113.9",
		});
	let passed = 0;
	middleware(makeReq() as never, mockResponse() as never, () => passed++);
	await new Promise((resolve) => setImmediate(resolve));
	const blockedRes = mockResponse();
	middleware(makeReq() as never, blockedRes as never, () => passed++);
	await new Promise((resolve) => setImmediate(resolve));
	assert.equal(passed, 1);
	assert.equal(blockedRes.statusCode, 429);
	assert.ok(Number(blockedRes.headers.get("retry-after")) >= 1);
	assert.equal(
		(blockedRes.body as { error: { code: string } }).error.code,
		"RATE_LIMITED",
	);
});

test("migration 010: idempotent table + primary key + reset_at index", () => {
	const sql = readFileSync(
		join(__dirname, "../../database/migrations/010-rate-limit.sql"),
		"utf8",
	);
	assert.match(sql, /CREATE TABLE IF NOT EXISTS mer_rate_limit_buckets/);
	assert.match(sql, /PRIMARY KEY \(bucket_key, window_start\)/);
	assert.match(sql, /hit_count bigint NOT NULL/);
	assert.match(
		sql,
		/CREATE INDEX IF NOT EXISTS mer_rate_limit_buckets_reset_at_idx/,
	);
	assert.match(sql, /ON mer_rate_limit_buckets \(reset_at\)/);
});
