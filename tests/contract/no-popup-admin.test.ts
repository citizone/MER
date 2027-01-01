import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/**
 * No-popup admin guard (user decision 2026-12-21, standard in
 * docs/admin-ui-principles.md, audit in docs/no-popup-admin-audit-2112.md).
 *
 * Every add / view / edit / delete / business action in the MER admin is
 * a separate entity page (EntityPage + [...entity] route), never a
 * modal, offcanvas drawer, or browser confirm/prompt/alert dialog.
 * Related-module data is shown inside the entity page itself.
 *
 * Scope: frontend/src/components/mer + frontend/src/layouts, walked on
 * disk (not `git ls-files`) so new uncommitted files are guarded too.
 *
 * Allowlist: navigation-only surfaces (e.g. a layout navigation drawer)
 * may be listed here with a reason. Dropdown menus (row actions, header
 * menus) are navigation, not popups, and are not banned at all. CRUD,
 * confirmation, picker, and business-action surfaces are never
 * allowlistable — convert them to entity pages instead.
 */
const ALLOWLIST: { file: string; reason: string }[] = [
	// (empty) No layout currently renders a Modal/Offcanvas; the sidebar
	// drawer is CSS-driven. Add an entry only for a navigation drawer.
];

const SCAN_ROOTS = ["frontend/src/components/mer", "frontend/src/layouts"];

const BANNED: { label: string; pattern: RegExp }[] = [
	{ label: "Modal JSX", pattern: /<Modal(?:Header|Body|Footer)?(?=[\s>])/ },
	{
		label: "Offcanvas JSX",
		pattern: /<Offcanvas(?:Header|Body)?(?=[\s>])/,
	},
	{
		label: "Modal/Offcanvas import from reactstrap",
		pattern:
			/import\s*\{[^}]*\b(?:Modal|ModalHeader|ModalBody|ModalFooter|Offcanvas|OffcanvasHeader|OffcanvasBody)\b[^}]*\}\s*from\s*["']reactstrap["']/,
	},
	{
		label: "Bootstrap modal/offcanvas trigger",
		pattern: /data-bs-toggle=["'](?:modal|offcanvas)["']/,
	},
	{
		label: "browser dialog (window.confirm/prompt/alert)",
		pattern: /\bwindow\.(?:confirm|prompt|alert)\s*\(/,
	},
];

function walk(dir: string): string[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return walk(path);
		return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
	});
}

const isCommentLine = (line: string) => /^\s*(?:\/\/|\*|\/\*)/.test(line);

test("no-popup admin: no Modal/Offcanvas/window.confirm in mer components or layouts", () => {
	const allowed = new Set(ALLOWLIST.map((a) => a.file));
	for (const entry of ALLOWLIST) {
		assert.ok(entry.reason.trim(), `allowlist entry needs a reason: ${entry.file}`);
		assert.ok(existsSync(entry.file), `allowlist file missing: ${entry.file}`);
	}
	const offenders: string[] = [];
	for (const file of SCAN_ROOTS.flatMap(walk)) {
		if (allowed.has(file)) continue;
		readFileSync(file, "utf8")
			.split("\n")
			.forEach((line, i) => {
				if (isCommentLine(line)) return;
				for (const { label, pattern } of BANNED) {
					if (pattern.test(line)) {
						offenders.push(`${file}:${i + 1}: ${label}`);
					}
				}
			});
	}
	assert.deepEqual(
		offenders,
		[],
		`popup surfaces must become entity pages (docs/admin-ui-principles.md):\n${offenders.join("\n")}`,
	);
});

test("no-popup admin: EntityPage shell and [...entity] route exist", () => {
	assert.ok(
		existsSync("frontend/src/components/mer/shared/EntityPage.tsx"),
		"shared EntityPage shell missing",
	);
	const entityRoutes = walk("frontend/src/app").filter((f) =>
		f.includes("[...entity]"),
	);
	assert.ok(
		entityRoutes.length > 0,
		"no [...entity] entity route page under frontend/src/app " +
			"(expected e.g. modules/[module]/[section]/[...entity]/page.tsx)",
	);
	for (const route of entityRoutes) {
		assert.ok(readFileSync(route, "utf8").trim(), `empty entity route: ${route}`);
	}
});

test("no-popup admin: shared CRUD renders EntityPage, not a modal", () => {
	const sharedDir = "frontend/src/components/mer/shared";
	const usesEntityPage = (file: string) => {
		const source = readFileSync(file, "utf8");
		return (
			/import\s*\{[^}]*\bEntityPage\b[^}]*\}\s*from\s*["'](?:\.\/EntityPage|@\/components\/mer\/shared(?:\/EntityPage)?)["']/.test(
				source,
			) && /<EntityPage(?=[\s>])/.test(source)
		);
	};
	const sharedFiles = walk(sharedDir).filter(
		(f) => !f.endsWith("EntityPage.tsx"),
	);
	assert.ok(
		sharedFiles.some(usesEntityPage),
		"no shared CRUD component renders EntityPage",
	);
	// The shared create/edit form and delete confirmation keep their
	// component names for call-site compatibility, but their surface
	// must be the entity page.
	for (const file of sharedFiles.filter((f) =>
		/\/(?:CrudForm|DeleteConfirm)[^/]*\.tsx$/.test(f),
	)) {
		assert.ok(
			usesEntityPage(file),
			`${file} must render EntityPage (no-popup standard)`,
		);
	}
});

test("no-popup admin: standard is documented in admin-ui-principles", () => {
	const doc = readFileSync("template_admin/docs/admin-ui-principles.md", "utf8");
	assert.match(doc, /không popup/i);
	assert.match(doc, /\[\.\.\.entity\]/);
	assert.match(doc, /EntityPage/);
});

test("no-popup admin: EntityPage URL helpers are injection-safe", () => {
	const source = readFileSync(
		"frontend/src/components/mer/shared/EntityPage.tsx",
		"utf8",
	);
	// Entity ids are encoded as one segment (no route reshaping via
	// "/" "?" "#") and malformed percent-encoding cannot crash render.
	assert.match(source, /encodeURIComponent\(entityId\)/);
	assert.match(source, /function safeDecode/);
	assert.ok(
		!/decodeURIComponent\(first\)/.test(source),
		"parseEntitySegments must use safeDecode, not raw decodeURIComponent",
	);
	// Stored intent is shape-validated before any consumer trusts it.
	assert.match(source, /ENTITY_MODES\.includes/);
	// Stacking uses :has(~ root): :last-of-type is per element type and
	// a later sibling div would hide every entity page.
	const scss = readFileSync("frontend/src/assets/scss/custom.scss", "utf8");
	assert.match(scss, /\.mer-entity-page-root:has\(~ \.mer-entity-page-root\)/);
	assert.ok(
		!/\.mer-entity-page-root:not\(:last-of-type\)/.test(scss),
		"entity stacking must not use :last-of-type",
	);
});
