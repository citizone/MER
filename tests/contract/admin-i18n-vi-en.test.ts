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

test("menus: labelKey/titleKey resolve in both locales, English fallback kept", () => {
	const menus = readFileSync("frontend/src/config/module-menus.ts", "utf8");
	const en = JSON.parse(
		readFileSync("frontend/src/components/Common/locales/en.json", "utf8"),
	);
	const vi = JSON.parse(
		readFileSync("frontend/src/components/Common/locales/vi.json", "utf8"),
	);
	const labelKeys = [...menus.matchAll(/"labelKey": "([^"]+)"/g)].map(
		(m) => m[1] ?? "",
	);
	const titleKeys = [...menus.matchAll(/"titleKey": "([^"]+)"/g)].map(
		(m) => m[1] ?? "",
	);
	// Module count grows over time (60 -> 67 titleKeys when the 7
	// commerce modules landed); guard against shrinkage, not growth.
	// Every key is still asserted to resolve in both locales below.
	assert.ok(labelKeys.length > 400 && titleKeys.length >= 60);
	for (const key of [...labelKeys, ...titleKeys]) {
		assert.ok(key.startsWith("mer.menu."), key);
		assert.ok(en[key]?.trim(), `en missing ${key}`);
		assert.ok(vi[key]?.trim(), `vi missing ${key}`);
	}
	// Group keys too.
	for (const group of [
		"overview",
		"sales",
		"inventory",
		"customers",
		"finance",
		"people",
		"website",
		"system",
	]) {
		assert.ok(en[`mer.menu.group.${group}`], group);
		assert.ok(vi[`mer.menu.group.${group}`], group);
	}
});

test("search text: accent/whitespace/punctuation-insensitive matching", async () => {
	const { normalizeSearchText, matchesSearch } = await import(
		"../../frontend/src/lib/mer/text.js"
	);
	assert.equal(normalizeSearchText("  Khách   Hàng! "), "khach hang");
	assert.equal(normalizeSearchText("Đơn-hàng"), "don hang");
	assert.equal(normalizeSearchText(null), "");
	assert.equal(normalizeSearchText(123), "123");
	assert.ok(matchesSearch("khach hang", "Khách hàng"));
	assert.ok(matchesSearch("  ĐƠN   HÀNG ", "don-hang"));
	assert.ok(!matchesSearch("kho", "Khách hàng"));
	assert.ok(matchesSearch("", "anything"));
	assert.ok(matchesSearch("customers", "Customers", "Khách hàng"));
});
