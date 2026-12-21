import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { MODULE_MENUS } from "../../frontend/src/config/module-menus";
import {
	isGenericReadableEndpoint,
	isSectionHandled,
	readableGenericEndpoint,
} from "../../frontend/src/config/section-coverage";
import {
	cleanApiParams,
	normalizeApiPath,
	normalizePageParams,
	serializeApiParams,
} from "../../frontend/src/lib/mer/apiParams";
import {
	ENTITY_PAGE_MODES,
	entityIntentFromPathname,
	entityPathFor,
	parseEntitySegments,
	validateEntityIntent,
} from "../../frontend/src/components/mer/shared/entityRoute";
import { dashboardRows } from "../../frontend/src/components/mer/shared/dashboard/types";
import { MODULE_DASHBOARDS } from "../../frontend/src/components/mer/shared/dashboard/moduleDashboardConfig";

/**
 * Bugfix 2026-12-21 (admin EntityPage / module-section-entity routing).
 *
 * Inventory before the fix: 1,257 frontend call expressions
 * (1,234 literal mer* calls matching an OpenAPI method+path, 14
 * non-literal, 9 raw fetch — 8 of them dead legacy slices calling
 * /api/auth|users routes that do not exist). The failures users hit
 * were not wrong literal paths; they were parameter shaping and
 * routing around those paths:
 *  • slug/code path params interpolated raw ("/", "?", "#" reshaped
 *    the route into another module), arrays serialised as key[]=,
 *    empty-string filters sent verbatim;
 *  • bulk/import/export/history intents rejected by the intent
 *    validator and /<id>/bulk emitted but unparseable (404);
 *  • GenericSectionView calling query-required / portal / public
 *    endpoints and surfacing their 400/403/404 as the section error;
 *  • dashboard sources wrapping rows under domain keys reported as
 *    "no list data", portal sources 403-warning on every landing.
 * This gate fails when any of those mappings drift again.
 */

test("bugfix2112 api params: path segments encoded exactly once", () => {
	// Segment encoding fixes spaces/unicode; a "/" inside an id is
	// encoded at interpolation time in lib/mer (encodeURIComponent),
	// because the client cannot tell it from a path separator.
	assert.equal(
		normalizeApiPath("/orgs/org-1/products/laptop gaming"),
		"/orgs/org-1/products/laptop%20gaming",
	);
	// Already-encoded ids must not double-encode.
	assert.equal(
		normalizeApiPath("/orgs/org-1/products/SKU%2F16GB"),
		"/orgs/org-1/products/SKU%2F16GB",
	);
	assert.equal(
		normalizeApiPath("//orgs//org-1/products/"),
		"/orgs/org-1/products",
	);
	assert.equal(
		normalizeApiPath("/orgs/org-1/products?q=a b&page=1"),
		"/orgs/org-1/products?q=a b&page=1",
		"query string is preserved for the serialiser",
	);
	assert.equal(
		normalizeApiPath("/orgs/org-1/mer-platform/submissions/export.csv"),
		"/orgs/org-1/mer-platform/submissions/export.csv",
	);
});

test("bugfix2112 api params: query shaping matches backend parsers", () => {
	assert.equal(
		serializeApiParams({
			status: "",
			q: undefined,
			category: null,
			ids: ["a", "b"],
			active: false,
			page: 0,
		}),
		"ids=a%2Cb&active=false&page=0",
	);
	assert.deepEqual(cleanApiParams({ a: "", b: 0, c: false, d: null }), {
		b: 0,
		c: false,
	});
	assert.deepEqual(normalizePageParams(0, 500), { page: 1, pageSize: 200 });
	assert.deepEqual(normalizePageParams("x", undefined), {
		page: 1,
		pageSize: 20,
	});
	assert.deepEqual(normalizePageParams(3, 50), { page: 3, pageSize: 50 });
});

test("bugfix2112 entity route: every mode round-trips path <-> parse", () => {
	const list = "/modules/catalog/products";
	for (const mode of ENTITY_PAGE_MODES) {
		for (const id of [undefined, "abc-123", "SKU/16GB #1"]) {
			if (mode === "new" && id) continue;
			if (!id && ["edit", "delete", "duplicate", "history"].includes(mode))
				continue;
			const path = entityPathFor(list, mode, id);
			const intent = entityIntentFromPathname(path);
			assert.ok(intent, `${mode}/${id} -> ${path} must parse`);
			assert.equal(intent.listPath, list);
			assert.equal(intent.mode, mode, `${path} mode`);
			if (id && mode !== "new") {
				assert.equal(intent.entityId, id, `${path} id`);
			}
		}
	}
	// Id-required modes without an id are malformed, not a record
	// whose id is literally "edit".
	for (const mode of ["edit", "delete", "duplicate", "history"]) {
		assert.equal(parseEntitySegments([mode]), null, mode);
	}
	assert.equal(parseEntitySegments([]), null);
	assert.equal(parseEntitySegments(["a", "b", "c"]), null);
	assert.equal(entityIntentFromPathname(list), null);
});

test("bugfix2112 entity intent: bulk/import/export/history accepted", () => {
	// EntityPage.tsx keeps a literal mode list for its intent check;
	// it must not drift from the shared entityRoute table.
	const entityPage = readFileSync(
		"frontend/src/components/mer/shared/EntityPage.tsx",
		"utf8",
	);
	for (const mode of ENTITY_PAGE_MODES) {
		assert.ok(entityPage.includes(`"${mode}"`), `EntityPage mode ${mode}`);
	}
	for (const mode of ENTITY_PAGE_MODES) {
		const intent = validateEntityIntent({
			listPath: "/modules/catalog/products",
			mode,
			entityId: "x",
			title: "t",
		});
		assert.equal(intent?.mode, mode);
	}
	assert.equal(
		validateEntityIntent({ listPath: "//evil", mode: "view" }),
		null,
	);
	assert.equal(
		validateEntityIntent({
			listPath: "/modules/catalog/products",
			mode: "nope" as never,
		}),
		null,
	);
});

test("bugfix2112 generic sections: never call query-required/portal/public endpoints", () => {
	let generic = 0;
	let callable = 0;
	for (const mod of MODULE_MENUS) {
		for (const submenu of mod.submenus) {
			if (isSectionHandled(mod.slug, submenu.id)) continue;
			generic += 1;
			const endpoint = readableGenericEndpoint(
				submenu.id,
				submenu.endpoints,
			);
			if (!endpoint) continue;
			callable += 1;
			assert.ok(
				isGenericReadableEndpoint(endpoint),
				`${mod.slug}/${submenu.id} -> ${endpoint.path}`,
			);
			assert.ok(
				endpoint.path.startsWith("/orgs/:orgId/"),
				`${mod.slug}/${submenu.id} must stay org-scoped`,
			);
		}
	}
	assert.ok(generic >= 80, `generic sections inventoried: ${generic}`);
	assert.ok(callable > 0 && callable < generic);
	// The exact runtime failures from the probe stay excluded.
	for (const path of [
		"/orgs/:orgId/executive/ceo-dashboard",
		"/orgs/:orgId/commerce-orders/track",
		"/orgs/:orgId/services/commissions",
		"/public/sites/resolve",
		"/orgs/:orgId/supplier-portal/scorecard",
		"/orgs/:orgId/self-service/wallet",
	]) {
		assert.equal(
			isGenericReadableEndpoint({ method: "GET", path }),
			false,
			path,
		);
	}
});

test("bugfix2112 dashboard: domain-key row wrappers unwrap, aggregates do not", () => {
	assert.equal(dashboardRows([{ id: 1 }])?.rows.length, 1);
	assert.equal(dashboardRows({ items: [{ id: 1 }], total: 9 })?.total, 9);
	assert.equal(dashboardRows({ alerts: [{ id: 1 }] })?.rows.length, 1);
	assert.equal(dashboardRows({ history: [] })?.rows.length, 0);
	assert.equal(dashboardRows({ operations: [{ id: 1 }] })?.rows.length, 1);
	assert.equal(dashboardRows({ alertCount: 3 }), null);
	assert.equal(dashboardRows(null), null);
	// Portal modules land on their admin-side accounts list, never on
	// supplier/customer-scoped reads that 403 for the owner.
	assert.deepEqual(MODULE_DASHBOARDS["supplier-portal"]?.sources, [
		"accounts",
	]);
	assert.deepEqual(MODULE_DASHBOARDS["customer-self-service"]?.sources, [
		"accounts",
	]);
});

test("bugfix2112 call sites: no raw fetch to non-existent /api routes", () => {
	const offenders: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir)) {
			const path = join(dir, entry);
			if (statSync(path).isDirectory()) walk(path);
			else if (/\.(ts|tsx)$/.test(entry)) {
				const source = readFileSync(path, "utf8");
				if (/fetch\(\s*["'`]\/api\//.test(source)) offenders.push(path);
			}
		}
	};
	walk("frontend/src");
	assert.deepEqual(offenders, []);
});

test("bugfix2112 call sites: literal mer* paths exist in OpenAPI", () => {
	const spec = JSON.parse(
		readFileSync("packages/contracts/openapi/v1.json", "utf8"),
	) as { paths: Record<string, Record<string, unknown>> };
	const operations = new Set<string>();
	for (const [path, ops] of Object.entries(spec.paths)) {
		const template = path
			.replace(/^\/api\/v1/, "")
			.replace(/\{[^}]+\}/g, "{}");
		for (const method of Object.keys(ops)) {
			operations.add(`${method.toUpperCase()} ${template}`);
		}
	}
	// Every menu-declared endpoint (the module/section/entity mapping
	// the admin routes from) must exist in the contract.
	let declared = 0;
	for (const mod of MODULE_MENUS) {
		for (const submenu of mod.submenus) {
			for (const endpoint of submenu.endpoints) {
				declared += 1;
				const template = endpoint.path.replace(/:[A-Za-z]+/g, "{}");
				assert.ok(
					operations.has(`${endpoint.method} ${template}`),
					`${mod.slug}/${submenu.id}: ${endpoint.method} ${endpoint.path} not in OpenAPI`,
				);
			}
		}
	}
	assert.ok(declared >= 1500, `declared endpoints: ${declared}`);
});
