import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/**
 * Admin navigation integrity (professionalization sprint, workstream A).
 *
 * Guards the three reported defects:
 *  - header/profile-dropdown links pointing at routes that do not exist
 *    (/pages-profile, /apps-chat, /auth/login, …) → 404;
 *  - module submenus declared in MODULE_MENUS whose dedicated screen has
 *    no matching dispatch branch → blank page body
 *    (user-accounts/permissions was the reported case);
 *  - template demo branding/copy left in the footer and profile menu.
 */

function read(path: string): string {
	return readFileSync(path, "utf8");
}

/** Every Next.js route pattern under frontend/src/app (groups stripped). */
function routePatterns(dir = "frontend/src/app", prefix = ""): string[] {
	const patterns: string[] = [];
	for (const entry of readdirSync(dir)) {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) {
			const segment =
				entry.startsWith("(") && entry.endsWith(")") ? "" : `/${entry}`;
			patterns.push(...routePatterns(path, prefix + segment));
		} else if (entry === "page.tsx") {
			patterns.push(prefix === "" ? "/" : prefix);
		}
	}
	return patterns;
}

function matchesRoute(target: string, patterns: string[]): boolean {
	const clean = target.split(/[?#]/)[0] ?? target;
	if (clean === "" || clean === "#") return true;
	const targetSegments = clean.split("/").filter(Boolean);
	return patterns.some((pattern) => {
		const patternSegments = pattern.split("/").filter(Boolean);
		if (patternSegments.length !== targetSegments.length) return false;
		return patternSegments.every(
			(segment, i) =>
				segment.startsWith("[") || segment === targetSegments[i],
		);
	});
}

interface MenuSubmenu {
	id: string;
	path: string;
}
interface ModuleMenu {
	slug: string;
	submenus: MenuSubmenu[];
}

function moduleMenus(): ModuleMenu[] {
	const source = read("frontend/src/config/module-menus.ts");
	const start = source.indexOf("export const MODULE_MENUS");
	const arrayStart = source.indexOf("= [", start) + 2;
	const arrayEnd = source.indexOf("\nexport const findModuleMenu", arrayStart);
	return JSON.parse(
		source.slice(arrayStart, arrayEnd).trim().replace(/;$/, ""),
	) as ModuleMenu[];
}

/** Literal internal link targets (href / link / router.push) in a file. */
function literalLinks(path: string): string[] {
	const source = read(path);
	const links = new Set<string>();
	for (const match of source.matchAll(
		/(?:href|link)[=:]\s*\{?\s*"(\/[^"]*)"/g,
	)) {
		links.add(match[1] ?? "");
	}
	for (const match of source.matchAll(/router\.push\("(\/[^"]*)"\)/g)) {
		links.add(match[1] ?? "");
	}
	return [...links].filter((link) => link !== "/#" && link !== "/");
}

test("navigation: sidebar, header and profile-dropdown links resolve to real routes", () => {
	const patterns = routePatterns();
	assert.ok(patterns.includes("/dashboard"), patterns.join(", "));
	assert.ok(patterns.includes("/profile"), patterns.join(", "));

	// Sidebar: every generated module submenu path.
	const menus = moduleMenus();
	assert.ok(menus.length >= 50, `menus: ${menus.length}`);
	for (const menu of menus) {
		for (const submenu of menu.submenus) {
			// Dev Console lives at its own top-level route.
			assert.equal(
				submenu.path,
				menu.slug === "dev-console" && submenu.id === "console"
					? "/dev-console"
					: `/modules/${menu.slug}/${submenu.id}`,
				`${menu.slug}/${submenu.id} path drifted`,
			);
			assert.ok(
				matchesRoute(submenu.path, patterns),
				`sidebar link ${submenu.path} has no route`,
			);
		}
	}

	// Literal links in the shell components.
	for (const file of [
		"frontend/src/layouts/Layouts/LayoutMenuData.tsx",
		"frontend/src/layouts/Layouts/Header.tsx",
		"frontend/src/components/Common/ProfileDropdown.tsx",
		"frontend/src/app/not-found.tsx",
	]) {
		for (const link of literalLinks(file)) {
			assert.ok(
				matchesRoute(link, patterns),
				`${file} links to ${link}, which is not a route`,
			);
		}
	}
});

test("navigation: no declared module section renders blank", () => {
	const page = read(
		"frontend/src/app/(with-layout)/modules/[module]/[section]/page.tsx",
	);
	// No-popup refactor: the route delegates to ModuleSectionRenderer,
	// which must consult the coverage registry and fall back to the
	// generic real-data view instead of a dispatch chain that can miss.
	assert.ok(
		page.includes("ModuleSectionRenderer"),
		"route does not delegate to ModuleSectionRenderer",
	);
	const renderer = read("frontend/src/components/mer/ModuleSectionRenderer.tsx");
	assert.ok(renderer.includes("isSectionHandled"), "renderer ignores coverage");
	assert.ok(renderer.includes("GenericSectionView"), "renderer has no fallback");

	const generic = read("frontend/src/components/mer/GenericSectionView.tsx");
	assert.ok(generic.includes("<BreadCrumb") && generic.includes("<Card>"), "generic view renders no body");
	assert.ok(generic.includes("submenu.endpoints"), "generic view lists endpoints");

	// Registry must match the handled ids extracted from each dedicated
	// screen's dispatch chain, so it cannot silently drift.
	const coverage = read("frontend/src/config/section-coverage.ts");
	const registry = new Map<string, string[]>();
	for (const match of coverage.matchAll(/"([^"]+)": \[([^\]]*)\]/g)) {
		registry.set(
			match[1] ?? "",
			[...(match[2] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? ""),
		);
	}
	const genericModules = new Set(
		[...coverage.matchAll(/GENERIC_SECTION_MODULES[^[]*\[([^\]]*)\]/g)].flatMap(
			(m) => [...(m[1] ?? "").matchAll(/"([^"]+)"/g)].map((x) => x[1] ?? ""),
		),
	);

	// MER-017: dedicated sections are lazy chunks
	// (const X = lazySection(() => import("@/components/mer/..."))), so
	// accept both the static and the dynamic declaration form.
	const imports = new Map(
		[
			...renderer.matchAll(/import (\w+) from "@\/components\/mer\/([^"]+)";/g),
			...renderer.matchAll(
				/const (\w+) = lazySection\(\(\) => import\("@\/components\/mer\/([^"]+)"\)\);/g,
			),
		].map((m) => [m[1] ?? "", m[2] ?? ""]),
	);
	const slugToComponent = new Map(
		[...renderer.matchAll(/slug === "([^"]+)"\) \{\s*return <(\w+)/g)].map((m) => [
			m[1] ?? "",
			m[2] ?? "",
		]),
	);
	assert.ok(slugToComponent.size >= 40, `dedicated: ${slugToComponent.size}`);

	const menus = moduleMenus();
	let fallbackSections = 0;
	for (const menu of menus) {
		const component = slugToComponent.get(menu.slug);
		if (!component) {
			// No dedicated screen: every submenu goes through the generic
			// fallback, which is non-blank by construction above.
			fallbackSections += menu.submenus.length;
			continue;
		}
		const source = read(
			`frontend/src/components/mer/${imports.get(component)}.tsx`,
		);
		const handled = new Set<string>([
			...[...source.matchAll(/(?:section|active) === "([^"]+)"/g)].map(
				(m) => m[1] ?? "",
			),
			...[...source.matchAll(/case "([^"]+)":/g)].map((m) => m[1] ?? ""),
			// Sections handled via a const array (e.g. catalog taxonomy
			// sections rendered by one shared view).
			...[...source.matchAll(/Sections(?::[^=]+)?=\s*\[([^\]]+)\]/g)].flatMap(
				(m) => [...(m[1] ?? "").matchAll(/"([^"]+)"/g)].map((x) => x[1] ?? ""),
			),
		]);
		// Config-driven screens (e.g. classifieds) declare their handled
		// sections as keys of a <name>Sections() factory in ./configs.
		if (source.includes('from "./configs"')) {
			const configs = read(
				"frontend/src/components/mer/platform/configs.tsx",
			);
			const factory = configs.match(
				new RegExp(
					`export const \\w*${menu.slug.replace(/-/g, "")}Sections[\\s\\S]*?\\n\\}\\);`,
					"i",
				),
			);
			for (const m of (factory?.[0] ?? "").matchAll(/^\s{2}"?([\w-]+)"?: \{/gm)) {
				handled.add(m[1] ?? "");
			}
		}
		const declared = menu.submenus.map((s) => s.id);
		const expected = declared.filter((id) => handled.has(id));
		assert.deepEqual(
			[...(registry.get(menu.slug) ?? [])].sort(),
			[...expected].sort(),
			`section-coverage registry drifted for ${menu.slug}`,
		);
		if (!genericModules.has(menu.slug)) {
			fallbackSections += declared.filter((id) => !handled.has(id)).length;
		}
	}
	// Sanity: the fallback really is exercised by declared submenus.
	assert.ok(fallbackSections > 0, "expected fallback-covered sections");
});

test("navigation: profile page, not-found page and MER branding exist", () => {
	assert.ok(
		existsSync("frontend/src/app/(with-layout)/profile/page.tsx"),
		"/profile route missing",
	);
	const profile = read(
		"frontend/src/components/mer/profile/ProfileSection.tsx",
	);
	for (const marker of [
		"profile-foreground",
		"getOwnProfile",
		"changePassword",
		"enrollMfa",
		"disableMfa",
	]) {
		assert.ok(profile.includes(marker), `profile missing ${marker}`);
	}
	assert.ok(!profile.includes("Anna Adame"), "demo person in profile");

	const notFound = read("frontend/src/app/not-found.tsx");
	assert.ok(notFound.includes("mer.notFound.title"), "404 not localised");
	// Anti-trap exits live in the shared EscapeActions component
	// (dashboard + frontend home + one-touch demo + Zalo).
	assert.ok(
		notFound.includes("EscapeActions") && notFound.includes("showDashboard"),
		"404 has no way back",
	);
	const escape = read("frontend/src/components/mer/EscapeActions.tsx");
	for (const marker of ["/dashboard", "https://mercms.shop", "/login?demo=1", "zalo.me"]) {
		assert.ok(escape.includes(marker), `404 escape missing ${marker}`);
	}

	const footer = read("frontend/src/layouts/Layouts/Footer.tsx");
	assert.ok(footer.includes("MER"), "footer not MER-branded");
	assert.ok(!/Velzon|Themesbrand/.test(footer), "template branding in footer");

	const dropdown = read("frontend/src/components/Common/ProfileDropdown.tsx");
	assert.ok(!/Velzon|Themesbrand|Anna Adame|Founder/.test(dropdown));
	for (const dead of [
		"/pages-profile",
		"/apps-chat",
		"/pages-faqs",
		"/auth-lockscreen-basic",
		'"/auth/login"',
	]) {
		assert.ok(!dropdown.includes(dead), `dead dropdown link ${dead}`);
	}
});
