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
