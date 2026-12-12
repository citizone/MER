import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Layout overflow guard (2026-12-11): the CEO dashboard rendered a bare
 * fragment inside Velzon's .main-content, missing the
 * .page-content > .container-fluid wrapper every module section uses.
 * Bootstrap row negative margins then bled past the viewport and the
 * page title slid under the fixed topbar. These checks keep every
 * with-layout page wrapped, every data table horizontally scrollable
 * inside its card, and the global overflow guard in place.
 */
function tracked(pattern: string): string[] {
	return execFileSync("git", ["ls-files", pattern], { encoding: "utf8" })
		.split("\n")
		.filter(Boolean);
}

test("overflow guard: dashboard uses page-content wrapper", () => {
	const page = readFileSync(
		"frontend/src/app/(with-layout)/dashboard/page.tsx",
		"utf8",
	);
	assert.match(page, /className="page-content"/);
	assert.match(page, /className="container-fluid"/);
});

test("overflow guard: global clip + shrink rules exist", () => {
	const css = readFileSync("frontend/src/assets/scss/custom.scss", "utf8");
	assert.match(css, /\.main-content\s*\{[^}]*overflow-x:\s*clip/);
	assert.match(css, /\.page-content \.search-box\s*\{[^}]*max-width:\s*100%/);
});

test("overflow guard: every Table is responsive or wrapped", () => {
	const offenders: string[] = [];
	for (const file of tracked("frontend/src/**/*.tsx")) {
		if (file.includes("/assets/")) continue;
		const source = readFileSync(file, "utf8");
		for (const match of source.matchAll(/<Table\b[^>]*?>/gs)) {
			if (match[0].includes("responsive")) continue;
			const before = source.slice(Math.max(0, match.index - 200), match.index);
			if (before.includes('className="table-responsive"')) continue;
			offenders.push(`${file}: ${match[0].slice(0, 80)}`);
		}
	}
	assert.deepEqual(offenders, []);
});

test("overflow guard: no 100vw or large uncapped minWidth in app code", () => {
	const offenders: string[] = [];
	for (const file of tracked("frontend/src/**/*.tsx")) {
		if (file.includes("/assets/")) continue;
		const source = readFileSync(file, "utf8");
		if (source.includes("100vw")) offenders.push(`${file}: 100vw`);
		for (const match of source.matchAll(/minWidth:\s*(\d+)/g)) {
			if (Number(match[1]) >= 240) {
				offenders.push(`${file}: minWidth ${match[1]}`);
			}
		}
	}
	assert.deepEqual(offenders, []);
});

/**
 * Anti-clip layer (2026-12-12): POS orders screenshot showed KPI cards
 * under the fixed topbar (sections rendering bare fragments), sidebar
 * labels under the collapse chevron, cut search placeholders, the
 * action column flush with the card edge, floating controls
 * covering rows, and truncated-UUID order codes. The shell wrapper +
 * custom.scss rules + DH-###### order code fix these systemically.
 */
test("anti-clip: shell always wraps page-content exactly once", () => {
	const layout = readFileSync(
		"frontend/src/layouts/Layouts/index.tsx",
		"utf8",
	);
	assert.match(layout, /className="page-content"/);
	assert.match(layout, /className="container-fluid"/);
	const css = readFileSync("frontend/src/assets/scss/custom.scss", "utf8");
	// Nested wrappers from sections that render their own are neutralised.
	assert.match(css, /\.main-content > \.page-content \.page-content \{/);
	// Bottom room so the footer never covers table rows; the floating
	// theme customizer was removed (one fixed MER theme).
	assert.match(css, /padding-bottom: calc\(#\{\$footer-height\} \+ 24px\)/);
	assert.doesNotMatch(css, /^\.customizer-setting \{/m);
});

test("anti-clip: sidebar labels clear the collapse chevron", () => {
	const css = readFileSync("frontend/src/assets/scss/custom.scss", "utf8");
	assert.match(
		css,
		/\.navbar-menu \.navbar-nav \.nav-link \{[^}]*line-height: 1\.35/,
	);
	assert.match(css, /&\[data-bs-toggle="collapse"\] \{[^}]*padding-right: 2\.25rem/);
	assert.match(css, /\.nav-sm \.nav-link \{[^}]*white-space: normal/);
	const menu = readFileSync(
		"frontend/src/layouts/Layouts/VerticalLayouts/index.tsx",
		"utf8",
	);
	assert.match(menu, /title=\{typeof item\.label === "string"/);
});

test("anti-clip: tables scroll, action column sticks, search flexes", () => {
	const css = readFileSync("frontend/src/assets/scss/custom.scss", "utf8");
	assert.match(css, /\.page-content \.table-responsive \{[^}]*overflow-x: auto/);
	assert.match(css, /th:last-child,[\s\S]*?td:last-child:not\(\[colspan\]\) \{[^}]*position: sticky/);
	assert.match(css, /\.page-content \.search-box \{[^}]*flex: 1 1 300px/);
	const table = readFileSync(
		"frontend/src/components/mer/shared/CrudDataTable.tsx",
		"utf8",
	);
	assert.doesNotMatch(table, /width: "min\(260px/);
});

test("anti-clip: POS orders show DH-###### business code, not UUID", () => {
	const service = readFileSync(
		"packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service.ts",
		"utf8",
	);
	assert.match(service, /formatPosOrderCode/);
	assert.match(service, /code: formatPosOrderCode\(nextSequence\)/);
	assert.match(service, /withPosOrderDisplayCodes/);
	const pos = readFileSync(
		"frontend/src/components/mer/pos/PosSection.tsx",
		"utf8",
	);
	assert.match(pos, /\{orderCode\(o\)\}/);
	assert.doesNotMatch(pos, /\{shortId\(o\.id\)\}/);
});
