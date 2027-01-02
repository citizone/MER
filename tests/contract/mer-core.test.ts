import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	addDaysIso,
	allocateAmount,
	applyRate,
	calc,
	decimalToString,
	divideDecimal,
	formatMoney,
	matchesSearch,
	normalizeSearchText,
	parseJson,
	parseMoney,
	parsePagination,
	parseParams,
	parseSort,
	percentOf,
	roundTo,
	slugify,
	splitAmount,
	tryResult,
	unwrapOr,
} from "../../packages/i18n/src/core";
import { calc as backendCalc } from "../../packages/backend-platform/src/core";
import {
	ApiError,
	assertNonEmptyString,
	parseApiParams,
	parseApiQueryParams,
} from "../../packages/backend-platform/src/api-standard";

const root = join(__dirname, "..", "..");

test("core is one implementation: backend re-export and admin mirror", () => {
	assert.equal(backendCalc, calc);
	const canonical = readFileSync(join(root, "packages/i18n/src/core.ts"), "utf8");
	const mirror = readFileSync(join(root, "frontend/src/lib/mer/core.ts"), "utf8");
	assert.equal(mirror, canonical, "admin core mirror must stay byte-identical");
	// Storefront (Nuxt) cannot import the workspace package either, so
	// its mirror — apps/storefront/app/lib/mer/core.ts when present —
	// is held to the same byte-identical rule. Guarded by existence so
	// the contract holds before/after the mirror lands; any core.ts
	// under apps/storefront counts as that mirror.
	const storefront = join(root, "apps/storefront");
	if (existsSync(storefront)) {
		const mirrors: string[] = [];
		const walk = (dir: string): void => {
			for (const entry of readdirSync(dir)) {
				if (entry === "node_modules" || entry === ".nuxt" || entry === ".output")
					continue;
				const path = join(dir, entry);
				if (statSync(path).isDirectory()) walk(path);
				else if (entry === "core.ts") mirrors.push(path);
			}
		};
		walk(storefront);
		for (const path of mirrors)
			assert.equal(
				readFileSync(path, "utf8"),
				canonical,
				`storefront core mirror must stay byte-identical: ${path}`,
			);
	}
});

test("calc: JSON in, one standard result out", () => {
	assert.deepEqual(calc({ op: "percent", a: 1_290_000, b: 10 }), {
		ok: true,
		value: { value: "129000", number: 129000 },
	});
	assert.deepEqual(calc({ op: "split", a: 100_000, parts: 3 }), {
		ok: true,
		value: { value: "100000", parts: [33334, 33333, 33333] },
	});
	const bad = calc({ op: "div", a: 1, b: 0 });
	assert.equal(bad.ok, false);
	if (!bad.ok) assert.equal(bad.error.code, "DIVIDE_BY_ZERO");
});

test("decimal math has no float traps", () => {
	assert.deepEqual(calc({ op: "add", a: 0.1, b: 0.2, scale: 2 }), {
		ok: true,
		value: { value: "0.3", number: 0.3 },
	});
	assert.equal(roundTo(1.005, 2), 1.01); // Math.round(1.005*100)/100 = 1
	assert.equal(roundTo("2.675", 2), 2.68);
	assert.equal(percentOf(999_999, 10), 100_000);
	assert.equal(applyRate(1_000_005, 0.1), 100_001); // VAT half-up
	const third = divideDecimal(1, 3, 6);
	assert.equal(third.ok && decimalToString(third.value), "0.333333");
});

test("rounding modes are explicit", () => {
	assert.equal(roundTo(2.5, 0, "half-up"), 3);
	assert.equal(roundTo(-2.5, 0, "half-up"), -3);
	assert.equal(roundTo(2.5, 0, "half-even"), 2);
	assert.equal(roundTo(3.5, 0, "half-even"), 4);
	assert.equal(roundTo(2.9, 0, "down"), 2);
	assert.equal(roundTo(-2.1, 0, "down"), -2);
	assert.equal(roundTo(2.1, 0, "up"), 3);
	assert.equal(roundTo(-2.1, 0, "floor"), -3);
	assert.equal(roundTo(-2.9, 0, "ceil"), -2);
});

test("split and allocate always sum back to the total", () => {
	for (const [total, parts] of [
		[100_000, 3],
		[1, 3],
		[-100_001, 4],
		[999_999_999, 7],
	] as const) {
		const result = splitAmount(total, parts);
		assert.equal(result.ok, true);
		if (result.ok)
			assert.equal(
				result.value.reduce((sum, share) => sum + share, 0),
				total,
			);
	}
	const allocated = allocateAmount(100_000, [1, 1, 1]);
	assert.deepEqual(allocated, { ok: true, value: [33334, 33333, 33333] });
	const weighted = allocateAmount(1_000_000, [50, 30, 20, 0]);
	assert.deepEqual(weighted, { ok: true, value: [500000, 300000, 200000, 0] });
	assert.equal(allocateAmount(100, [0, 0]).ok, false);
	assert.equal(splitAmount(100, 0).ok, false);
});

test("money format/parse round-trips vi and en", () => {
	assert.equal(formatMoney(1_290_000), "1.290.000 ₫");
	assert.equal(formatMoney(1_290_000, { locale: "en" }), "1,290,000 ₫");
	assert.equal(formatMoney(-1500.5, { scale: 2 }), "-1.500,50 ₫");
	assert.equal(formatMoney(Number.NaN), "");
	assert.deepEqual(parseMoney("1.290.000 ₫"), { ok: true, value: 1_290_000 });
	assert.deepEqual(parseMoney("1,290,000"), { ok: true, value: 1_290_000 });
	assert.deepEqual(parseMoney("1.290.000,50", "vi"), { ok: true, value: 1290000.5 });
	assert.deepEqual(parseMoney("1,290.50", "en"), { ok: true, value: 1290.5 });
	assert.equal(parseMoney("abc").ok, false);
	assert.equal(parseMoney("").ok, false);
});

test("parseParams collects every field error in one result", () => {
	const spec = {
		qty: { type: "int", required: true, min: 1 },
		price: { type: "money", default: 0 },
		status: { type: "enum", values: ["open", "closed"] },
		tags: { type: "array", items: "int" },
	} as const;
	assert.deepEqual(
		parseParams(spec, { qty: "2", price: "1.290.000 ₫", status: "open", tags: "1,2" }),
		{ ok: true, value: { qty: 2, price: 1_290_000, status: "open", tags: [1, 2] } },
	);
	const bad = parseParams(spec, { qty: 0, status: "nope", tags: ["x"] });
	assert.equal(bad.ok, false);
	if (!bad.ok) {
		const fields = (bad.error.details as { fields: { field: string }[] }).fields;
		assert.deepEqual(
			fields.map((f) => f.field),
			["qty", "status", "tags[0]"],
		);
	}
	const missing = parseParams(spec, {});
	assert.equal(missing.ok, false);
});

test("parseApiParams returns typed values with defaults applied", () => {
	const spec = {
		qty: { type: "int", required: true, min: 1 },
		price: { type: "money", default: 0 },
		ratio: { type: "number", min: 0, max: 1 },
		status: { type: "enum", values: ["open", "closed"], default: "open" },
		due: { type: "date" },
		active: { type: "bool", default: true },
		tags: { type: "array", items: "int" },
		name: { type: "string", required: true, maxLength: 50 },
	} as const;
	assert.deepEqual(
		parseApiParams(spec, {
			qty: "2",
			price: "1.290.000 ₫",
			ratio: "0.5",
			due: "2027-01-31",
			active: "false",
			tags: "1,2",
			name: "  Widget  ",
			unknownKey: "stripped",
		}),
		{
			qty: 2,
			price: 1_290_000,
			ratio: 0.5,
			status: "open",
			due: "2027-01-31",
			active: false,
			tags: [1, 2],
			name: "Widget",
		},
	);
	// Null/undefined input reads as {} so defaults + REQUIRED apply.
	assert.deepEqual(parseApiParams({ price: spec.price }, undefined), { price: 0 });
});

test("parseApiParams throws one 400 with every field error in the envelope", () => {
	const spec = {
		qty: { type: "int", required: true, min: 1 },
		price: { type: "money", min: 0 },
		status: { type: "enum", values: ["open", "closed"] },
		due: { type: "date" },
		name: { type: "string", required: true },
	} as const;
	let caught: unknown;
	try {
		parseApiParams(spec, { qty: 0, price: "-5", status: "nope", due: "2027-02-30" });
	} catch (error) {
		caught = error;
	}
	assert.ok(caught instanceof ApiError);
	assert.equal(caught.status, 400);
	assert.equal(caught.code, "VALIDATION_FAILED");
	const envelope = caught.toEnvelope("req-12345678");
	assert.equal(envelope.error.code, "VALIDATION_FAILED");
	assert.equal(envelope.error.requestId, "req-12345678");
	const fields = (envelope.error.details as { fields: { field: string; code: string; message: string }[] }).fields;
	// All five mistakes at once, in spec order — never first-only.
	assert.deepEqual(
		fields.map((f) => `${f.field}:${f.code}`),
		["qty:INVALID", "price:INVALID", "status:INVALID", "due:INVALID", "name:REQUIRED"],
	);
	assert.match(envelope.error.message, /qty must be >= 1/);
	assert.match(envelope.error.message, /name is required/);
	// strictUnknown rejects extra keys; non-object input is one error.
	assert.throws(
		() => parseApiParams(spec, { qty: 1, name: "x", hacker: 1 }, { strictUnknown: true }),
		(error: unknown) =>
			error instanceof ApiError &&
			JSON.stringify(error.details).includes("UNKNOWN_FIELD"),
	);
	assert.throws(
		() => parseApiParams(spec, "qty=1"),
		(error: unknown) =>
			error instanceof ApiError &&
			error.status === 400 &&
			JSON.stringify(error.details).includes("INVALID_OBJECT"),
	);
	// A malformed spec is a programmer error (500), not a client 400.
	assert.throws(
		() => parseApiParams({ qty: { type: "nope" } } as never, {}),
		(error: unknown) =>
			error instanceof ApiError && error.status === 500 && error.code === "INVALID_SPEC",
	);
});

test("parseApiParams enforces platform string/array rules", () => {
	const spec = {
		name: { type: "string", required: true },
		tags: { type: "array", items: "string" },
	} as const;
	// Control characters merge with core errors instead of hiding them.
	assert.throws(
		() => parseApiParams(spec, { name: "a\0b", tags: ["ok", "bad\u0007"] }),
		(error: unknown) => {
			if (!(error instanceof ApiError)) return false;
			const fields = (error.details as { fields: { field: string; code: string }[] }).fields;
			assert.deepEqual(
				fields.map((f) => `${f.field}:${f.code}`),
				["name:INVALID_CHARS", "tags[1]:INVALID_CHARS"],
			);
			return true;
		},
	);
	// Default string ceiling and array ceiling apply without a spec cap.
	assert.throws(() => parseApiParams(spec, { name: "x".repeat(10_001) }), ApiError);
	assert.equal(parseApiParams(spec, { name: "x".repeat(10_000) }).name?.length, 10_000);
	assert.throws(
		() => parseApiParams(spec, { name: "x", tags: Array.from({ length: 1_001 }, () => "t") }),
		/TOO_MANY|at most 1000 items/,
	);
});

test("parseApiQueryParams reads query strings, URLSearchParams and records", () => {
	const spec = {
		q: { type: "string", default: "" },
		page: { type: "int", default: 1, min: 1 },
		status: { type: "enum", values: ["open", "closed"] },
		tag: { type: "array", items: "string" },
	} as const;
	assert.deepEqual(parseApiQueryParams(spec, "?q=ao&page=2&status=open&tag=a&tag=b"), {
		q: "ao",
		page: 2,
		status: "open",
		tag: ["a", "b"],
	});
	assert.deepEqual(
		parseApiQueryParams(spec, new URLSearchParams("q=&page=3")),
		{ q: "", page: 3, status: undefined, tag: undefined },
	);
	assert.deepEqual(parseApiQueryParams(spec, { page: "4", tag: ["x"] }).page, 4);
	assert.deepEqual(parseApiQueryParams(spec, null), {
		q: "",
		page: 1,
		status: undefined,
		tag: undefined,
	});
	// A repeated scalar key fails instead of silently picking one.
	assert.throws(() => parseApiQueryParams(spec, "page=1&page=2"), ApiError);
	assert.throws(() => parseApiQueryParams(spec, "status=nope"), ApiError);
});

test("assertNonEmptyString keeps its historical codes and messages", () => {
	assert.equal(assertNonEmptyString("  SKU-1 ", "sku"), "SKU-1");
	const fieldsOf = (run: () => unknown) => {
		try {
			run();
		} catch (error) {
			assert.ok(error instanceof ApiError);
			assert.equal(error.status, 400);
			assert.equal(error.code, "VALIDATION_FAILED");
			return (error.details as { fields: unknown[] }).fields;
		}
		throw new Error("expected a throw");
	};
	assert.deepEqual(fieldsOf(() => assertNonEmptyString("", "sku")), [
		{ field: "sku", code: "REQUIRED", message: "sku is required" },
	]);
	assert.deepEqual(fieldsOf(() => assertNonEmptyString(123, "sku")), [
		{ field: "sku", code: "REQUIRED", message: "sku is required" },
	]);
	assert.deepEqual(fieldsOf(() => assertNonEmptyString("y".repeat(11), "sku", { maxLength: 10 })), [
		{ field: "sku", code: "TOO_LONG", message: "sku at most 10 characters, currently 11" },
	]);
	assert.deepEqual(fieldsOf(() => assertNonEmptyString("a\0b", "sku")), [
		{ field: "sku", code: "INVALID_CHARS", message: "sku contains invalid control characters" },
	]);
});

test("pagination, sort, dates, json helpers", () => {
	assert.deepEqual(parsePagination({ page: "3", pageSize: "9999" }), {
		page: 3,
		pageSize: 200,
		offset: 400,
	});
	assert.deepEqual(parsePagination({ page: "3abc", pageSize: -1 }), {
		page: 1,
		pageSize: 50,
		offset: 0,
	});
	assert.deepEqual(parseSort("-createdAt", ["createdAt"], { field: "createdAt", direction: "asc" }), {
		ok: true,
		value: { field: "createdAt", direction: "desc" },
	});
	assert.equal(parseSort("password", ["createdAt"], { field: "createdAt", direction: "asc" }).ok, false);
	assert.deepEqual(addDaysIso("2027-01-31", 1), { ok: true, value: "2027-02-01" });
	assert.equal(addDaysIso("2027-02-30", 1).ok, false);
	assert.equal(parseJson("{nope").ok, false);
	assert.equal(unwrapOr(tryResult(() => { throw new Error("boom"); }), "fallback"), "fallback");
});

test("search normalization and slugify are the MER standard", () => {
	assert.equal(normalizeSearchText("  Điện   Thoại! "), "dien thoai");
	assert.equal(matchesSearch("dien thoai", ["SKU-1", "Điện thoại"]), true);
	assert.equal(matchesSearch("0901 234 567", "0901234567"), true);
	assert.equal(slugify("Điện Thoại Xịn! 2027"), "dien-thoai-xin-2027");
	assert.equal(slugify("!!!"), "");
});

// Ratchet: raw Math.round in the migrated money files stays at the
// post-migration count, and the project-wide count may only shrink
// from the 011-019 survey baseline (387 occurrences counted with apps/web double-counted; unique count after migration is the ceiling).
test("ratchet: migrated files keep raw Math.round out", () => {
	const migrated: Record<string, number> = {
		"packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax.service.ts": 0,
		"packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions.service.ts": 0,
		"packages/backend-modules/src/groups/finance/modules/finance-receivables/domain/finance-receivables.ts": 0,
		"packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/application/commerce-reviews.service.ts": 0,
		"frontend/src/lib/mer/text.ts": 0,
	};
	for (const [file, ceiling] of Object.entries(migrated)) {
		const count = (readFileSync(join(root, file), "utf8").match(/Math\.round/g) ?? []).length;
		assert.ok(count <= ceiling, `${file}: ${count} Math.round > ceiling ${ceiling}`);
	}
});

test("ratchet: project-wide Math.round count does not grow", () => {
	let total = 0;
	const walk = (dir: string): void => {
		for (const entry of readdirSync(dir)) {
			if (entry === "node_modules" || entry === ".next") continue;
			const path = join(dir, entry);
			if (statSync(path).isDirectory()) walk(path);
			else if (/\.tsx?$/.test(entry))
				total += (readFileSync(path, "utf8").match(/Math\.round/g) ?? []).length;
		}
	};
	for (const dir of ["packages", "apps", "frontend/src"]) walk(join(root, dir));
	assert.ok(total <= 155, `Math.round occurrences grew to ${total} (ceiling 155, wave 021)`);
});
