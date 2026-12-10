import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
	REPO_ROOT,
	listBackendModules,
	listBackendRoutes,
	listFrontendCalls,
	matchRoute,
} from "../support/inventory";

/**
 * Coverage manifest gate: every backend module owns a test folder in both
 * layers, every backend route is inventoried under its module, and every
 * frontend API call resolves to a real backend route. Adding a module,
 * route, or frontend call without tests/mapping fails here.
 */
test("manifest: every module has backend + frontend-api test folders with tests", () => {
	const modules = listBackendModules();
	assert.ok(modules.length >= 55, `expected >=55 modules, got ${modules.length}`);
	for (const mod of modules) {
		for (const layer of ["tests/backend/modules", "tests/frontend-api/modules"]) {
			const dir = join(REPO_ROOT, layer, mod);
			assert.ok(existsSync(dir), `missing ${layer}/${mod}`);
			const tests = readdirSync(dir).filter((f) => f.endsWith(".test.ts"));
			assert.ok(tests.length > 0, `no tests in ${layer}/${mod}`);
			const content = tests
				.map((f) => readFileSync(join(dir, f), "utf8"))
				.join("\n");
			assert.ok(
				!/\btest\.skip\b|\bit\.skip\b|\bdescribe\.skip\b/.test(content),
				`${layer}/${mod} must not skip tests`,
			);
		}
	}
});

test("manifest: every backend route belongs to a known module folder", () => {
	const modules = new Set(listBackendModules());
	const routes = listBackendRoutes();
	assert.ok(routes.length > 1000, `expected >1000 routes, got ${routes.length}`);
	for (const route of routes) {
		if (route.module === "api-core") continue;
		assert.ok(
			modules.has(route.module),
			`route ${route.method} /${route.path} maps to unknown module ${route.module}`,
		);
	}
});

test("manifest: every frontend API call resolves to a backend route", () => {
	const routes = listBackendRoutes();
	const calls = listFrontendCalls();
	assert.ok(calls.length > 500, `expected >500 frontend calls, got ${calls.length}`);
	// GenericSectionView and the per-module ModuleDashboard are
	// config-driven: their variable calls take paths from module-menus
	// endpoints (dashboard sources curated in moduleDashboardConfig.ts),
	// validated separately below and in
	// tests/contract/module-dashboards.test.ts.
	const unresolved = calls.filter(
		(c) =>
			!c.path &&
			!c.file.endsWith("GenericSectionView.tsx") &&
			!c.file.endsWith("shared/dashboard/ModuleDashboard.tsx"),
	);
	assert.deepEqual(
		unresolved.map((c) => `${c.method} ${c.raw} (${c.file})`),
		[],
		"frontend calls whose path cannot be statically resolved must be refactored to a resolvable template",
	);
	const menus = readFileSync(
		join(REPO_ROOT, "frontend/src/config/module-menus.ts"),
		"utf8",
	);
	const menuEndpoints = [
		...menus.matchAll(/"method":\s*"(GET|POST|PUT|PATCH|DELETE)",\s*\n\s*"path":\s*"([^"]+)"/g),
	].map((m) => ({ method: m[1]!, path: m[2]!.replace(/^\//, "") }));
	assert.ok(menuEndpoints.length > 500, "menu endpoints inventoried");
	const badMenu = menuEndpoints.filter(
		(e) => !matchRoute(routes, e.method, e.path),
	);
	assert.deepEqual(
		badMenu.map((e) => `${e.method} /${e.path}`),
		[],
		"module-menus endpoints with no backend route",
	);
	const unmatched = calls.filter((c) => c.path && !matchRoute(routes, c.method, c.path));
	assert.deepEqual(
		unmatched.map((c) => `${c.method} /${c.path} (${c.file})`),
		[],
		"frontend calls with no matching backend route (missing API)",
	);
});
