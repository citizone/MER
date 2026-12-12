import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

/**
 * MER admin branding (2026-12-12): one fixed espresso/wood/gold/cream
 * theme matching the public MER Platform frontend. The Velzon theme /
 * layout / font-size customizer (floating gear + RightSidebar panel,
 * which also leaked a raw `import Image from "next/image";` line into
 * the UI) is removed; the admin footer carries the owner credit.
 */

const read = (path: string) => readFileSync(path, "utf8");

test("branding: customizer panel and dark-mode toggle are gone", () => {
	assert.equal(
		existsSync("frontend/src/components/Common/RightSidebar.tsx"),
		false,
	);
	assert.equal(
		existsSync("frontend/src/components/Common/LightDark.tsx"),
		false,
	);
	const layout = read("frontend/src/layouts/Layouts/index.tsx");
	assert.doesNotMatch(layout, /import RightSidebar|<RightSidebar/);
	assert.match(layout, /MER_LAYOUT/);
	assert.match(layout, /layoutModeType: "light"/);
	assert.match(layout, /removeItem\("mer-font-size"\)/);
	const header = read("frontend/src/layouts/Layouts/Header.tsx");
	assert.doesNotMatch(header, /import LightDark|<LightDark/);
});

test("branding: MER palette tokens drive the shell", () => {
	const css = read("frontend/src/assets/scss/custom.scss");
	for (const token of [
		"--vz-primary: #5a3418",
		"--vz-secondary: #7a4a21",
		"--vz-warning: #96650f",
		"--vz-danger: #c2410c",
		"--vz-body-bg: #faf1de",
		"--vz-body-color: #2a1706",
		"--vz-header-bg: #fff8ec",
		"--vz-vertical-menu-bg: #241408",
		"--vz-vertical-menu-item-active-color: #f3d894",
		"--vz-footer-bg: #fff8ec",
	]) {
		assert.ok(css.includes(token), `missing token ${token}`);
	}
	// No Velzon navy sidebar restoration left behind.
	assert.doesNotMatch(css, /#405189/);
	const vars = read("frontend/src/assets/scss/_variables-custom.scss");
	assert.match(vars, /\$primary: #5a3418;/);
	assert.match(vars, /\$info: #8a5a2b;/);
});

test("branding: chart series use the MER palette, not Velzon rainbow", () => {
	const ceo = read("frontend/src/components/mer/ceo/charts.tsx");
	assert.match(ceo, /wood: "#5a3418"/);
	assert.match(ceo, /gold: "#d6a94f"/);
	assert.doesNotMatch(ceo, /#3b82f6|#a855f7|#14b8a6/);
	const dashboard = read("frontend/src/components/mer/ceo/CeoDashboard.tsx");
	assert.doesNotMatch(dashboard, /#0f1e3d|#173a6b|#b9cbe8/);
});

test("branding: admin footer credits phuc.pham in both languages", () => {
	const footer = read("frontend/src/layouts/Layouts/Footer.tsx");
	assert.match(footer, /mer\.shell\.footerCreditPrefix/);
	assert.match(footer, /<strong>phuc\.pham<\/strong>/);
	const vi = JSON.parse(
		read("frontend/src/components/Common/locales/vi.json"),
	) as Record<string, string>;
	const en = JSON.parse(
		read("frontend/src/components/Common/locales/en.json"),
	) as Record<string, string>;
	assert.equal(
		vi["mer.shell.footerCreditPrefix"],
		"Thương hiệu được xây dựng và thiết kế bởi",
	);
	assert.equal(
		en["mer.shell.footerCreditPrefix"],
		"Brand built and designed by",
	);
});

test("branding: no raw code line leaks into admin JSX text", () => {
	const layout = read("frontend/src/layouts/Layouts/index.tsx");
	assert.doesNotMatch(layout, /^\s+import Image from/m);
});
