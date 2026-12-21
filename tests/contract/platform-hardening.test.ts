import assert from "node:assert/strict";
import test from "node:test";
import {
	ApiError,
	assertNonEmptyString,
	createErrorEnvelope,
	createSuccessEnvelope,
	paginate,
	parsePageQuery,
	resolveRequestId,
} from "../../packages/backend-platform/src/api-standard";
import {
	ValidationError,
	assertArray,
	assertBoolean,
	assertEmail,
	assertEnum,
	assertIdentifier,
	assertNumber,
	assertPhoneVN,
	assertRequiredFields,
	assertSafeObject,
	assertSlug,
	assertString,
	assertUrl,
	isValidEmail,
	isValidHttpUrl,
} from "../../packages/backend-platform/src/validation";
import {
	assertSameTenant,
	createTenantContext,
	hasPermission,
	scopeToTenant,
} from "../../packages/backend-platform/src/tenant";
import { redactValue } from "../../packages/backend-platform/src/observability/redaction";
import {
	restoreStoreState,
	serializeStoreState,
} from "../../packages/backend-platform/src/persistence/store-snapshots";

const HOSTILE: unknown[] = [
	undefined,
	null,
	"",
	" ",
	0,
	-0,
	Number.NaN,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
	1e308,
	-1e308,
	Number.MAX_SAFE_INTEGER + 1,
	true,
	false,
	[],
	[1, 2, 3],
	{},
	{ a: 1 },
	"' OR 1=1 --",
	'"; DROP TABLE users; --',
	"<script>alert(1)</script>",
	"<img src=x onerror=alert(1)>",
	"javascript:alert(1)",
	"data:text/html,<script>alert(1)</script>",
	"a\0b",
	"\r\nSet-Cookie: evil=1",
	"😀".repeat(100),
	"x".repeat(100_000),
	"0901234567",
	"ten@congty.vn",
	Symbol("x"),
	() => 1,
	10n,
	new Date(),
];

/** Every validator must either accept or throw ApiError — never crash. */
function onlyApiError(run: () => unknown): void {
	try {
		run();
	} catch (error) {
		assert.ok(
			error instanceof ApiError,
			`expected ApiError, got ${String(error)}`,
		);
		assert.equal((error as ApiError).status, 400);
	}
}

test("fuzz: hostile inputs never crash validators outside ApiError", () => {
	for (const value of HOSTILE) {
		onlyApiError(() => assertString(value, "f"));
		onlyApiError(() => assertNonEmptyString(value, "f"));
		onlyApiError(() => assertNumber(value, "f"));
		onlyApiError(() => assertNumber(value, "f", { integer: true, min: 0 }));
		onlyApiError(() => assertEmail(value));
		onlyApiError(() => assertPhoneVN(value));
		onlyApiError(() => assertEnum(value, "f", ["a", "b"]));
		onlyApiError(() => assertIdentifier(value, "f"));
		onlyApiError(() => assertSlug(value, "f"));
		onlyApiError(() => assertUrl(value, "f"));
		onlyApiError(() => assertBoolean(value, "f"));
		onlyApiError(() => assertArray(value, "f"));
		onlyApiError(() => assertSafeObject(value, "f"));
		assert.equal(typeof isValidEmail(value), "boolean");
		assert.equal(typeof isValidHttpUrl(value), "boolean");
	}
	onlyApiError(() => assertRequiredFields(null, ["a"]));
	onlyApiError(() => assertRequiredFields(undefined, ["a"]));
});

test("string ceilings and control characters are enforced, configurable", () => {
	assert.equal(assertString("x".repeat(10_000), "f").length, 10_000);
	assert.throws(() => assertString("x".repeat(10_001), "f"), ValidationError);
	assert.equal(
		assertString("x".repeat(20_000), "f", { maxLength: 30_000 }).length,
		20_000,
	);
	assert.throws(() => assertString("a\0b", "f"), /control characters/);
	assert.throws(() => assertString("a\u0007b", "f"), ValidationError);
	assert.equal(assertString("dòng 1\ndòng 2", "f"), "dòng 1\ndòng 2");
	assert.throws(
		() => assertNonEmptyString("y".repeat(100_000), "id"),
		ApiError,
	);
});

test("numbers: NaN/Infinity/unsafe integers rejected", () => {
	for (const bad of [
		Number.NaN,
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
		1e308,
		Number.MAX_SAFE_INTEGER + 2,
		"100",
		null,
	]) {
		assert.throws(() => assertNumber(bad, "n"), ValidationError);
	}
	assert.equal(assertNumber(1_500_000_000, "n"), 1_500_000_000);
	assert.equal(assertNumber(0.1, "n"), 0.1);
});

test("email/phone/slug/identifier tightened", () => {
	for (const bad of [
		".ten@congty.vn",
		"ten.@congty.vn",
		"te..n@congty.vn",
		`${"a".repeat(65)}@congty.vn`,
		"ten@congty",
		"ten congty@x.vn",
	]) {
		assert.equal(isValidEmail(bad), false, bad);
	}
	assert.equal(assertEmail("Ten@CongTy.VN"), "ten@congty.vn");
	assert.throws(() => assertPhoneVN("0".repeat(100_000)), ValidationError);
	assert.equal(assertSlug("ao-thun-nam-2026", "slug"), "ao-thun-nam-2026");
	for (const bad of ["Áo thun", "-abc", "abc-", "a--b", "a_b", "a/b", ""]) {
		assert.throws(() => assertSlug(bad, "slug"), ValidationError, bad);
	}
	assert.equal(assertIdentifier("SKU-001_v2.1", "sku"), "SKU-001_v2.1");
	for (const bad of ["a b", "a'b", 'a"b', "a\0b", "<script>", "a/b"]) {
		assert.throws(() => assertIdentifier(bad, "sku"), ValidationError, bad);
	}
});

test("URL: only http/https, no credentials, no script schemes", () => {
	assert.equal(
		assertUrl("https://example.com/a?b=1", "url"),
		"https://example.com/a?b=1",
	);
	for (const bad of [
		"javascript:alert(1)",
		"JaVaScRiPt:alert(1)",
		"data:text/html;base64,PHNjcmlwdD4=",
		"file:///etc/passwd",
		"ftp://example.com/x",
		"https://user:pass@example.com/",
		"//example.com/protocol-relative",
		"/relative/path",
		"https://exa mple.com",
		`https://example.com/${"a".repeat(3_000)}`,
	]) {
		assert.throws(() => assertUrl(bad, "url"), ValidationError, bad);
		assert.equal(isValidHttpUrl(bad), false, bad);
	}
});

test("safe object: prototype pollution, depth, size, circular blocked", () => {
	const polluted = JSON.parse(
		'{"a":1,"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"x":1}}}}',
	);
	assert.throws(
		() => assertSafeObject(polluted, "body"),
		(error: unknown) =>
			error instanceof ValidationError &&
			error.fields.filter((f) => f.code === "DANGEROUS_KEY").length === 2,
	);
	assert.equal(({} as Record<string, unknown>).polluted, undefined);
	assert.equal(
		(Object.prototype as Record<string, unknown>).polluted,
		undefined,
	);

	let deep: Record<string, unknown> = { leaf: 1 };
	for (let i = 0; i < 30; i += 1) deep = { child: deep };
	assert.throws(() => assertSafeObject(deep, "body"), /nested deeper/);

	const circular: Record<string, unknown> = {};
	circular.self = circular;
	assert.throws(() => assertSafeObject(circular, "body"), /circular reference/);

	assert.throws(
		() => assertSafeObject({ items: new Array(2_000).fill(1) }, "body"),
		ValidationError,
	);
	assert.throws(
		() => assertArray(new Array(1_001).fill(1), "items"),
		ValidationError,
	);
	assert.deepEqual(assertSafeObject({ a: [1, { b: "x" }] }, "body"), {
		a: [1, { b: "x" }],
	});
});

test("pagination: garbage/huge values normalize, never wild offsets", () => {
	assert.deepEqual(parsePageQuery({}), { page: 1, pageSize: 50 });
	assert.deepEqual(parsePageQuery({ page: "-2", pageSize: "x" }), {
		page: 1,
		pageSize: 50,
	});
	assert.deepEqual(parsePageQuery({ page: "3abc", pageSize: "10.9" }), {
		page: 1,
		pageSize: 50,
	});
	assert.deepEqual(
		parsePageQuery({ page: "999999999999999", pageSize: "99999" }),
		{
			page: 1_000_000,
			pageSize: 200,
		},
	);
	assert.deepEqual(
		parsePageQuery({
			page: Number.NaN,
			pageSize: Number.POSITIVE_INFINITY,
		}),
		{ page: 1, pageSize: 50 },
	);
	// @ts-expect-error hostile runtime input
	assert.deepEqual(parsePageQuery(null), { page: 1, pageSize: 50 });

	const page = paginate(new Array(10_000).fill("x"), Number.NaN, {
		page: -5,
		pageSize: 999_999,
	});
	assert.equal(page.items.length, 200);
	assert.equal(page.page, 1);
	assert.equal(page.total, 0);
	assert.equal(page.totalPages, 1);
});

test("envelopes and request id resist header/log injection", () => {
	assert.match(resolveRequestId("x".repeat(10_000)), /^[0-9a-f-]{36}$/);
	assert.match(resolveRequestId("bad\r\nSet-Cookie: x"), /^[0-9a-f-]{36}$/);
	assert.equal(resolveRequestId("order-2026-0001"), "order-2026-0001");

	const envelope = createErrorEnvelope(
		"bad code!",
		"lỗi\0\r\ninjected",
		"bad id with spaces",
	);
	assert.equal(envelope.error.code, "INTERNAL_ERROR");
	assert.ok(!envelope.error.message.includes("\0"));
	assert.ok(!envelope.error.message.includes("\r"));
	assert.match(envelope.error.requestId, /^[0-9a-f-]{36}$/);

	const ok = createSuccessEnvelope({ a: 1 }, "req-12345678");
	assert.deepEqual(ok, { data: { a: 1 }, requestId: "req-12345678" });

	const weird = new ApiError("lower", "msg", 9999);
	assert.equal(weird.code, "INTERNAL_ERROR");
	assert.equal(weird.status, 500);
});

test("tenant helpers survive hostile runtime shapes", () => {
	const ctx = createTenantContext({
		tenantId: " Shop-A ",
		// @ts-expect-error hostile runtime input
		permissions: ["orders.read", 42, null, "x".repeat(500)],
	});
	assert.equal(ctx.tenantId, "shop-a");
	assert.deepEqual(ctx.permissions, ["orders.read"]);
	assert.equal(hasPermission(ctx, "orders.read"), true);
	// @ts-expect-error hostile runtime input
	assert.equal(hasPermission(null, "orders.read"), false);
	// @ts-expect-error hostile runtime input
	assert.throws(() => assertSameTenant(ctx, null), ApiError);
	// @ts-expect-error hostile runtime input
	assert.deepEqual(scopeToTenant(ctx, null), []);
	assert.throws(
		// @ts-expect-error hostile runtime input
		() => createTenantContext(null),
		RangeError,
	);
});

test("redaction and snapshots cannot pollute prototypes or stack-overflow", () => {
	const payload = JSON.parse(
		'{"__proto__":{"polluted":true},"password":"secret","nested":{"token":"abc"}}',
	);
	const redacted = redactValue(payload) as Record<string, unknown>;
	assert.equal(redacted.password, "[REDACTED]");
	assert.equal(({} as Record<string, unknown>).polluted, undefined);

	let deep: Record<string, unknown> = { leaf: "x" };
	for (let i = 0; i < 500; i += 1) deep = { child: deep };
	assert.doesNotThrow(() => redactValue(deep));
	const circular: Record<string, unknown> = {};
	circular.self = circular;
	assert.doesNotThrow(() => redactValue(circular));

	const store: Record<string, unknown> = { rows: new Map([["a", 1]]) };
	const tampered = JSON.parse(
		'{"__proto__":{"polluted":true},"constructor":{"prototype":{}},"rows":{"__mer_snapshot_type__":"map","entries":"garbage"}}',
	);
	restoreStoreState(store, tampered);
	assert.equal(({} as Record<string, unknown>).polluted, undefined);
	assert.ok(store.rows instanceof Map);
	assert.doesNotThrow(() => serializeStoreState({ deep }));
});
