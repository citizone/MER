import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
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

const root = join(__dirname, "..", "..");

test("core is one implementation: backend re-export and admin mirror", () => {
	assert.equal(backendCalc, calc);
	const canonical = readFileSync(join(root, "packages/i18n/src/core.ts"), "utf8");
	const mirror = readFileSync(join(root, "frontend/src/lib/mer/core.ts"), "utf8");
	assert.equal(mirror, canonical, "admin core mirror must stay byte-identical");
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
	assert.ok(total <= 353, `Math.round occurrences grew to ${total} (ceiling 353)`);
});
