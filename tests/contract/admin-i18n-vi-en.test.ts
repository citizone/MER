import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

/**
 * MER admin ships exactly two languages — Vietnamese (default) and
 * English. Guards against template locales creeping back, vi/en key
 * drift, and raw slug labels in the generated module menus.
 */
test("i18n: only vi and en locale files exist with identical keys", () => {
	const dir = "frontend/src/components/Common/locales";
	assert.deepEqual(readdirSync(dir).sort(), ["en.json", "vi.json"]);
	const en = JSON.parse(readFileSync(`${dir}/en.json`, "utf8"));
	const vi = JSON.parse(readFileSync(`${dir}/vi.json`, "utf8"));
	assert.deepEqual(Object.keys(vi).sort(), Object.keys(en).sort());
	for (const [key, value] of Object.entries(vi)) {
		assert.equal(typeof value, "string", `vi[${key}] must be a string`);
		assert.ok((value as string).trim().length > 0, `vi[${key}] is empty`);
	}
});

test("i18n: default language is Vietnamese, stored legacy codes migrate", () => {
	const i18n = readFileSync(
		"frontend/src/components/Common/data/i18n.ts",
		"utf8",
	);
	assert.ok(i18n.includes('let language = "vi"'));
	assert.ok(i18n.includes('fallbackLng: "vi"'));
	assert.ok(!/locales\/(ar|ch|fr|gr|it|ru|sp)\.json/.test(i18n));
	const languages = readFileSync(
		"frontend/src/components/Common/data/languages.ts",
		"utf8",
	);
	assert.ok(languages.includes("Tiếng Việt"));
	assert.ok(languages.includes("/images/flags/vn.svg"));
	assert.ok(languages.includes("English"));
});

test("menus: no raw slug labels or module titles", () => {
	const menus = readFileSync("frontend/src/config/module-menus.ts", "utf8");
	const labels = [...menus.matchAll(/"label": "([^"]+)"/g)].map((m) => m[1] ?? "");
	const titles = [...menus.matchAll(/"title": "([^"]+)"/g)].map((m) => m[1] ?? "");
	assert.ok(labels.length > 0 && titles.length > 0);
	const slugLike = /^[a-z0-9]+(-[a-z0-9]+)+$/;
	assert.deepEqual(
		labels.filter((label) => slugLike.test(label)),
		[],
	);
	assert.deepEqual(
		titles.filter((title) => slugLike.test(title)),
		[],
	);
	// Single-word raw resource segments are missing labels too.
	assert.deepEqual(
		labels.filter((label) => /^[a-z]+$/.test(label)),
		[],
	);
});

test("sidebar: no template demo profile", () => {
	const sidebar = readFileSync(
		"frontend/src/layouts/Layouts/Sidebar.tsx",
		"utf8",
	);
	assert.ok(!sidebar.includes("Anna Adame"));
	assert.ok(sidebar.includes("getStoredSession"));
});
