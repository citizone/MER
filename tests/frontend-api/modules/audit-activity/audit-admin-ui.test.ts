import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";

// Admin audit UI upgrade (2027-01-01): defensive normalisation of the
// /options + /retention payloads (string lists, {value,label} lists,
// {id,name} actors, policy/hot/cold/markedCold retention), filter
// param building, and the vi/en locale parity + endpoint wiring of
// the AuditSection / EntityHistory screens. Pure helpers only — the
// live API behaviour is covered by audit-activity.test.ts beside this.

let lib: typeof import("../../../../frontend/src/lib/mer/audit.js");

before(async () => {
	lib = await import("../../../../frontend/src/lib/mer/audit.js");
});

const read = (path: string) =>
	readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");

test("normalizeAuditOptions accepts strings and {value,label} rows", () => {
	assert.deepEqual(lib.normalizeAuditOptions(["admin", "api", "admin", ""]), [
		{ value: "admin", label: "admin" },
		{ value: "api", label: "api" },
	]);
	assert.deepEqual(
		lib.normalizeAuditOptions([
			{ value: "allowed", label: "Allowed" },
			{ id: "user-1", name: "Leader team dev MER" },
			{ actorId: "user-2" },
			null,
			{},
		]),
		[
			{ value: "allowed", label: "Allowed" },
			{ value: "user-1", label: "Leader team dev MER" },
			{ value: "user-2", label: "user-2" },
		],
	);
	assert.deepEqual(lib.normalizeAuditOptions(undefined), []);
	assert.deepEqual(lib.normalizeAuditOptions("admin"), []);
});

test("normalizeAuditFilterOptions maps every seeded list", () => {
	const options = lib.normalizeAuditFilterOptions({
		modules: ["catalog"],
		actions: [{ value: "product.updated", label: "Product updated" }],
		objectTypes: ["product"],
		actors: [{ id: "user-1", name: "Leader team dev MER" }],
		sources: ["admin", "api"],
		results: ["allowed", "denied"],
	});
	assert.equal(options.modules[0]?.value, "catalog");
	assert.equal(options.actions[0]?.value, "product.updated");
	assert.equal(options.objectTypes[0]?.value, "product");
	assert.deepEqual(options.actors, [
		{ value: "user-1", label: "Leader team dev MER" },
	]);
	assert.deepEqual(
		options.results.map((o) => o.value),
		["allowed", "denied"],
	);
	assert.deepEqual(lib.normalizeAuditFilterOptions(null).modules, []);
});

test("normalizeAuditRetention reads policy/hot/cold/markedCold shapes", () => {
	assert.deepEqual(
		lib.normalizeAuditRetention({
			tenantId: "t",
			policy: { hotRetentionDays: 90 },
			total: 12,
			hot: 10,
			cold: 2,
			markedCold: 3,
		}),
		{ hotDays: 90, hotCount: 10, coldCount: 2, totalCount: 12, movedCount: 3 },
	);
	assert.deepEqual(lib.normalizeAuditRetention({ hotDays: 30, hotCount: 1, coldCount: 4 }), {
		hotDays: 30,
		hotCount: 1,
		coldCount: 4,
		totalCount: 5,
		movedCount: null,
	});
	assert.deepEqual(lib.normalizeAuditRetention(undefined), {
		hotDays: null,
		hotCount: null,
		coldCount: null,
		totalCount: null,
		movedCount: null,
	});
});

test("buildAuditFilterParams trims and drops blank filters", () => {
	assert.deepEqual(
		lib.buildAuditFilterParams({
			q: "  don hang ",
			module: "commerce",
			action: "",
			actorId: undefined,
			source: "admin",
			result: "denied",
			from: "2027-01-01T00:00:00.000Z",
			to: "",
		}),
		{
			q: "don hang",
			module: "commerce",
			source: "admin",
			result: "denied",
			from: "2027-01-01T00:00:00.000Z",
		},
	);
	assert.deepEqual(lib.buildAuditFilterParams(), {});
});

test("shortAuditId never returns a raw UUID", () => {
	assert.equal(
		lib.shortAuditId("11111111-1111-4111-8111-111111111111"),
		"11111111…",
	);
	assert.equal(lib.shortAuditId("user-1"), "user-1");
	assert.equal(lib.shortAuditId(""), "—");
	assert.equal(lib.shortAuditId(undefined), "—");
});

test("audit admin screens wire the new endpoints and seeded selects", () => {
	const section = read("frontend/src/components/mer/audit/AuditSection.tsx");
	for (const needle of [
		"getAuditFilterOptions",
		"exportAuditLogsCsv",
		"exportAuditLogsXlsx",
		"mer.audit.exportExcel",
		"getAuditRetention",
		"applyAuditRetention",
		"mer.audit.allModules",
		"mer.audit.allActors",
		"mer.audit.clearFilters",
		"mer.audit.retentionConfirm",
		"EntityPage",
	]) {
		assert.ok(section.includes(needle), `AuditSection missing ${needle}`);
	}
	const history = read(
		"frontend/src/components/mer/shared/EntityHistory.tsx",
	);
	assert.ok(history.includes("getRecordHistory"));
	assert.ok(history.includes("mer.audit.historyLoadFailedFallback"));
	const api = read("frontend/src/lib/mer/audit.ts");
	for (const needle of [
		"/options",
		"/records/",
		"/history",
		"/retention",
		"/retention/apply",
		"/export.csv",
		"/export.xlsx",
	]) {
		assert.ok(api.includes(needle), `audit lib missing ${needle}`);
	}
});

test("mer.audit locale keys exist in both vi and en", () => {
	const vi = JSON.parse(
		read("frontend/src/components/Common/locales/vi.json"),
	) as Record<string, string>;
	const en = JSON.parse(
		read("frontend/src/components/Common/locales/en.json"),
	) as Record<string, string>;
	const viKeys = Object.keys(vi).filter((k) => k.startsWith("mer.audit."));
	const enKeys = Object.keys(en).filter((k) => k.startsWith("mer.audit."));
	assert.deepEqual(viKeys.sort(), enKeys.sort());
	for (const key of [
		"mer.audit.searchPlaceholder",
		"mer.audit.allModules",
		"mer.audit.resultAllowed",
		"mer.audit.resultDenied",
		"mer.audit.exportCsv",
		"mer.audit.exportExcel",
		"mer.audit.retentionTitle",
		"mer.audit.recordHistory",
	]) {
		assert.ok(vi[key], `vi missing ${key}`);
		assert.ok(en[key], `en missing ${key}`);
	}
});
