import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Professional ERP sidebar: the menu is curated in the generator
 * (MENU_ALLOWLIST in frontend/scripts/generate-module-menus.mjs), not a
 * mirror of the API resource list. Docs/onboarding/guide/auth-flow and
 * technical sections stay declared sections (routes reachable by direct
 * URL) but must never appear in the sidebar.
 */

interface Section {
	id: string;
	label: string;
	kind: string;
	path: string;
	inMenu: boolean;
	endpoints: { method: string; path: string; permission: string }[];
}

interface ModuleMenu {
	slug: string;
	title: string;
	group: string;
	submenus: Section[];
}

const menusSource = readFileSync(
	"frontend/src/config/module-menus.ts",
	"utf8",
);
const menus = JSON.parse(
	menusSource.match(
		/export const MODULE_MENUS[^=]*= (\[[\s\S]*\]);\n\nexport const findModuleMenu/,
	)?.[1] ?? "[]",
) as ModuleMenu[];
const groupLabels = JSON.parse(
	menusSource.match(/MENU_GROUP_LABELS[^=]*= (\{[\s\S]*?\});/)?.[1] ?? "{}",
) as Record<string, string>;
const groupOrder = JSON.parse(
	menusSource.match(/MENU_GROUP_ORDER[^=]*= (\[[\s\S]*?\]);/)?.[1] ?? "[]",
) as string[];

const menuItems = menus.flatMap((mod) =>
	mod.submenus
		.filter((sub) => sub.inMenu)
		.map((sub) => ({ mod, sub })),
);

// Maintained denylist: section ids and labels that are never sidebar
// material, however the API surface grows.
const DENIED_ID =
	/(^|-)(onboarding|guide|guides|docs|help|invite|accept-invite|verify-email|register|auth|starter-kit|import-preview)($|-)/;
const DENIED_LABEL =
	/hướng dẫn|chấp nhận lời mời|xác thực email|đăng ký tài khoản|mời người dùng|bộ khởi đầu|setup guide|accept invite|email verification|register account|invite users|starter kits/i;

test("menu: no docs/guide/onboarding/auth-flow items in the sidebar", () => {
	assert.ok(menuItems.length > 0);
	assert.deepEqual(
		menuItems
			.filter(
				({ sub }) =>
					DENIED_ID.test(sub.id) || DENIED_LABEL.test(sub.label),
			)
			.map(({ mod, sub }) => `${mod.slug}/${sub.id} (${sub.label})`),
		[],
	);
});

test("menu: hidden auth/onboarding sections stay declared and reachable", () => {
	const users = menus.find((mod) => mod.slug === "user-accounts");
	assert.ok(users);
	for (const id of [
		"onboarding",
		"invite",
		"accept-invite",
		"verify-email",
		"register",
		"auth",
	]) {
		const section: Section | undefined = users.submenus.find(
			(sub) => sub.id === id,
		);
		assert.ok(section, `section ${id} must stay declared`);
		assert.equal(section.inMenu, false, `${id} must not be in the menu`);
		assert.equal(section.path, `/modules/user-accounts/${id}`);
	}
});

test("menu: every menu link resolves to a declared section", () => {
	const declared = new Set(
		menus.flatMap((mod) =>
			mod.submenus.map((sub) => `${mod.slug}/${sub.id}`),
		),
	);
	const seenPaths = new Set<string>();
	for (const { mod, sub } of menuItems) {
		// Dev Console is the one platform-operator screen living at
		// its own top-level route instead of /modules/<slug>/<id>.
		assert.equal(
			sub.path,
			mod.slug === "dev-console" && sub.id === "console"
				? "/dev-console"
				: `/modules/${mod.slug}/${sub.id}`,
		);
		assert.ok(
			declared.has(`${mod.slug}/${sub.id}`),
			`${sub.path} is not a declared section`,
		);
		assert.ok(sub.endpoints.length > 0, `${sub.path} has no endpoints`);
		assert.ok(!seenPaths.has(sub.path), `duplicate menu link ${sub.path}`);
		seenPaths.add(sub.path);
	}
});

test("menu: labels and titles are English fallback names, not slugs", () => {
	const slugLike = /^[a-z0-9]+(-[a-z0-9]+)+$/;
	const singleWordSlug = /^[a-z]+$/;
	for (const { mod, sub } of menuItems) {
		assert.ok(
			!slugLike.test(sub.label) && !singleWordSlug.test(sub.label),
			`menu label "${sub.label}" (${mod.slug}/${sub.id}) is a slug`,
		);
		assert.ok(!slugLike.test(mod.title), `module title "${mod.title}"`);
	}
	for (const label of Object.values(groupLabels)) {
		assert.ok(!slugLike.test(label), `group label "${label}" is a slug`);
	}
});

test("menu: professional ERP groups, every module curated", () => {
	// Reform B: eight daily-work groups for a 3–10 store retail
	// chain; reports fold into Overview, operations modules sit
	// with the owning team.
	assert.deepEqual(groupOrder, [
		"overview",
		"sales",
		"inventory",
		"customers",
		"finance",
		"people",
		"website",
		"system",
	]);
	assert.deepEqual(
		groupOrder.map((group) => groupLabels[group]),
		[
			"Overview",
			"Sales",
			"Inventory & Products",
			"Customers",
			"Finance",
			"People",
			"Website & Content",
			"System",
		],
	);
	// MER Platform heads Website & Content so the customer inbox
	// is never buried.
	const website = menus.filter((mod) => mod.group === "website");
	assert.equal(website[0]?.slug, "mer-platform");
	// Modules are emitted in group order, each with at least one
	// curated business function and a human-sized submenu.
	const ranks = menus.map((mod) => groupOrder.indexOf(mod.group));
	assert.ok(ranks.every((rank) => rank >= 0), "module in unknown group");
	assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
	for (const mod of menus) {
		const count = mod.submenus.filter((sub) => sub.inMenu).length;
		assert.ok(count >= 1, `${mod.slug} has no sidebar items`);
		// Cap 10; mer-platform 11: it operates the website plus the
		// three MER pillars (Tech / Food / Classifieds managers) and
		// the site-copy editor (daily landing-copy editing, 2027-01-02).
		const cap = mod.slug === "mer-platform" ? 11 : 10;
		assert.ok(count <= cap, `${mod.slug} submenu too large (${count})`);
	}
	const declared = menus.reduce((n, mod) => n + mod.submenus.length, 0);
	assert.ok(
		menuItems.length < declared,
		"menu must be a curated subset of declared sections",
	);
	// 258: multivendor marketplace module (8 curated sections) joined
	// the sidebar 2026-12-31; 270: group I delivery modules
	// (customer-delivery, data-migration, frontend-delivery-kit,
	// product-insights, 3 curated sections each) joined 2027-01-01;
	// 271: dev-console platform-operator screen joined 2027-01-01;
	// 272: platform-core settings editor joined 2027-01-02;
	// 273: mer-platform site-copy editor joined 2027-01-02.
	// Cap grows only with a real new curated function.
	assert.ok(menuItems.length <= 273, `menu too large (${menuItems.length})`);
});

test("menu: curation lives in the generator and the sidebar consumes it", () => {
	const generator = readFileSync(
		"frontend/scripts/generate-module-menus.mjs",
		"utf8",
	);
	assert.ok(generator.includes("MENU_ALLOWLIST"));
	assert.ok(generator.includes("MENU_DENYLIST"));
	assert.ok(generator.includes("inMenu"));
	const sidebar = readFileSync(
		"frontend/src/layouts/Layouts/LayoutMenuData.tsx",
		"utf8",
	);
	assert.ok(sidebar.includes("menuSubmenus"));
	assert.ok(sidebar.includes("MENU_GROUP_ORDER"));
	assert.ok(sidebar.includes('"mer.shell.overview"'));
});
