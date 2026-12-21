import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
	REPO_ROOT,
	listBackendModules,
	listBackendRoutes,
	type BackendRoute,
} from "./inventory";

/**
 * Route -> test coverage analysis (worker D, API hardening).
 *
 * A route is covered when either:
 *  - matrix: its module's backend test calls runRouteMatrix(api, "<module>"),
 *    which iterates the live inventory at runtime (unauth 401, cross-tenant
 *    403, staff-without-permission 403, owner probe never 5xx) — a newly
 *    added route is probed automatically; or
 *  - bespoke: a test file contains a request literal whose path matches the
 *    route (method checked when the literal call site names one).
 *
 * Public routes must have a bespoke test: the matrix deliberately skips the
 * unauthenticated/tenant checks for them, so matrix-only is not coverage.
 *
 * KNOWN_UNCOVERED is the exact baseline of modules with neither form of
 * coverage. The gate asserts equality, so adding an untested route/module
 * fails, and fixing a baseline module forces the allowlist to shrink.
 */
export const KNOWN_UNCOVERED_MODULES: Record<string, string> = {};

/**
 * Public routes without a bespoke test yet, exact baseline. Empty since
 * worker E added guest cart/checkout/order-track and sitemap-file bespoke
 * tests; the gate asserts equality so a new public route without a
 * bespoke test fails immediately.
 */
export const KNOWN_PUBLIC_GAPS: string[] = [];

/** Routes exempt from the permission requirement, with the reason. */
export const PERMISSION_EXEMPT_ROUTES: Record<string, string> = {
	"GET health": "HealthController is exempted by class in SessionGuard",
};

export function moduleGroups(): Map<string, string> {
	const groups = new Map<string, string>();
	const root = join(REPO_ROOT, "packages/backend-modules/src/groups");
	for (const group of readdirSync(root)) {
		const mods = join(root, group, "modules");
		if (!existsSync(mods)) continue;
		for (const mod of readdirSync(mods)) {
			if (statSync(join(mods, mod)).isDirectory()) groups.set(mod, group);
		}
	}
	return groups;
}

/** Modules whose backend test runs the systematic route matrix. */
export function matrixModules(): Set<string> {
	const covered = new Set<string>();
	const root = join(REPO_ROOT, "tests/backend/modules");
	for (const mod of readdirSync(root)) {
		const dir = join(root, mod);
		if (!statSync(dir).isDirectory()) continue;
		for (const file of readdirSync(dir).filter((f) => f.endsWith(".test.ts"))) {
			const src = readFileSync(join(dir, file), "utf8");
			for (const m of src.matchAll(/runRouteMatrix\(\s*api\s*,\s*"([^"]+)"/g)) {
				covered.add(m[1]!);
			}
		}
	}
	return covered;
}

interface RequestLiteral {
	method: string | null;
	segments: string[];
	file: string;
}

function walkTests(dir: string, out: string[] = []): string[] {
	if (!existsSync(dir)) return out;
	for (const name of readdirSync(dir)) {
		const p = join(dir, name);
		if (statSync(p).isDirectory()) walkTests(p, out);
		else if (name.endsWith(".test.ts")) out.push(p);
	}
	return out;
}

function segmentsOf(template: string): string[] {
	return template
		.split("?")[0]!
		.replace(/\$\{[^}]*\}/g, ":param")
		.split("/")
		.filter(Boolean);
}

/** Request-path literals across the whole test corpus. */
export function requestLiterals(): RequestLiteral[] {
	const literals: RequestLiteral[] = [];
	const files = [
		...walkTests(join(REPO_ROOT, "tests/backend")),
		...walkTests(join(REPO_ROOT, "tests/contract")),
		...walkTests(join(REPO_ROOT, "tests/frontend-api")),
	];
	for (const file of files) {
		const src = readFileSync(file, "utf8");
		// Per-file base helpers: const base = `/orgs/${tenant}/content-cms`
		// or const accountsBase = (org) => `/orgs/${org}/user-accounts`.
		const bases = new Map<string, string[]>();
		for (const m of src.matchAll(
			/(?:(?:const|let|function)\s+)?(\w*[Bb]ase\w*)\s*(?:=\s*)?(?:\([^)]*\)\s*(?::\s*string\s*)?(?:=>\s*)?)?`([^`]+)`/g,
		)) {
			if (!bases.has(m[1]!)) bases.set(m[1]!, segmentsOf(m[2]!));
		}
		// Call sites only: "METHOD", `path` (api.request / req helpers).
		for (const m of src.matchAll(
			/"(GET|POST|PUT|PATCH|DELETE)"\s*,\s*(?:`([^`]*)`|"([^"]*)"|'([^']*)')/g,
		)) {
			const raw = m[2] ?? m[3] ?? m[4] ?? "";
			if (!raw.includes("/")) continue;
			// Route-inventory strings ("GET orgs/:orgId/...") in contract
			// tests declare the surface; they do not call it.
			if (/^(GET|POST|PUT|PATCH|DELETE)\s+\//.test(raw)) continue;
			if (/^(GET|POST|PUT|PATCH|DELETE)\s+(orgs|public)\//.test(raw)) continue;
			// Inventory declarations use :param segments; real calls use
			// ${...} interpolation or concrete ids.
			if (/\/:[A-Za-z]/.test(raw)) continue;
			if (/^(https?:|node:|\.\.?\/)/.test(raw)) continue;
			let segments = segmentsOf(raw);
			// Resolve a leading ${base} / ${helper(...)} prefix.
			const prefix = raw.match(/^\/?\$\{(\w+)(?:\([^}]*\))?\}/);
			if (prefix && bases.has(prefix[1]!)) {
				segments = [...bases.get(prefix[1]!)!, ...segments.slice(1)];
			}
			if (segments.length < 2) continue;
			literals.push({
				method: m[1]!,
				segments,
				file: relative(REPO_ROOT, file),
			});
		}
	}
	return literals;
}

function segmentMatches(routeSeg: string, literalSeg: string): boolean {
	return (
		routeSeg.startsWith(":") ||
		literalSeg.includes(":param") ||
		routeSeg === literalSeg
	);
}

/**
 * Bespoke hit: a literal matching a suffix of the route path (tests often
 * build paths from a resolved base, so full-path literals are common; suffix
 * alignment also catches `${base}/auth/register` style calls). At least two
 * static segments must match so generic tails cannot fake coverage.
 */
export function bespokeFiles(
	route: BackendRoute,
	literals: RequestLiteral[],
): string[] {
	const routeSegs = route.path.split("/").filter(Boolean);
	const files = new Set<string>();
	for (const lit of literals) {
		// The call site must name the method: a bare path string in a
		// fixture/assertion list is not evidence the route was exercised.
		if (lit.method !== route.method) continue;
		// Allow an /api/v1 prefix in the literal (full-URL style calls).
		let litSegs = lit.segments;
		if (
			litSegs.length > routeSegs.length &&
			litSegs[0] === "api" &&
			litSegs[1] === "v1"
		) {
			litSegs = litSegs.slice(2);
		}
		if (litSegs.length > routeSegs.length) continue;
		const offset = routeSegs.length - litSegs.length;
		let staticHits = 0;
		let ok = true;
		for (let i = 0; i < litSegs.length; i++) {
			const r = routeSegs[offset + i]!;
			const l = litSegs[i]!;
			if (!segmentMatches(r, l)) {
				ok = false;
				break;
			}
			if (!r.startsWith(":") && r === l) staticHits++;
		}
		if (ok && staticHits >= 2) files.add(lit.file);
	}
	return [...files].sort();
}

export interface RouteCoverage {
	route: BackendRoute;
	matrix: boolean;
	bespoke: string[];
	covered: boolean;
	/** Public route without a bespoke test. */
	publicGap: boolean;
	/** Non-public route with no declared permission (and not exempt). */
	permissionGap: boolean;
	/** Mutating route declared with a read-only permission. */
	writeWithReadPermission: boolean;
}

export interface CoverageReport {
	modules: string[];
	routes: RouteCoverage[];
	byModule: Map<string, RouteCoverage[]>;
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function analyzeCoverage(): CoverageReport {
	const modules = listBackendModules();
	const matrix = matrixModules();
	const literals = requestLiterals();
	const routes = listBackendRoutes().map((route): RouteCoverage => {
		const bespoke = bespokeFiles(route, literals);
		const isMatrix = matrix.has(route.module);
		return {
			route,
			matrix: isMatrix,
			bespoke,
			covered: isMatrix || bespoke.length > 0,
			publicGap: route.publicRoute && bespoke.length === 0,
			permissionGap:
				!route.publicRoute &&
				!route.permission &&
				!(`${route.method} ${route.path}` in PERMISSION_EXEMPT_ROUTES),
			writeWithReadPermission:
				MUTATING.has(route.method) &&
				!!route.permission &&
				/\.(read|readonly)$/.test(route.permission),
		};
	});
	const byModule = new Map<string, RouteCoverage[]>();
	for (const rc of routes) {
		const list = byModule.get(rc.route.module) ?? [];
		list.push(rc);
		byModule.set(rc.route.module, list);
	}
	return { modules, routes, byModule };
}

export function renderCoverageMarkdown(report: CoverageReport): string {
	const groups = moduleGroups();
	const total = report.routes.length;
	const covered = report.routes.filter((r) => r.covered).length;
	const publicRoutes = report.routes.filter((r) => r.route.publicRoute);
	const publicBespoke = publicRoutes.filter((r) => !r.publicGap).length;
	const lines: string[] = [
		"# API test coverage matrix",
		"",
		"Generated by `scripts/generate-api-coverage.ts` from the live route",
		"inventory (`tests/support/inventory.ts`) and the test corpus.",
		"Regenerate after adding routes/modules; the gate in",
		"`tests/backend/api-coverage-gate.test.ts` fails when this file is stale,",
		"when a route has neither route-matrix nor bespoke coverage, when a",
		"public route lacks a bespoke test, or when a non-public route declares",
		"no permission.",
		"",
		`- Modules: ${report.modules.length}`,
		`- Routes: ${total} (covered ${covered}, uncovered ${total - covered})`,
		`- Public routes: ${publicRoutes.length} (bespoke-tested ${publicBespoke})`,
		`- Routes without permission: ${report.routes.filter((r) => r.permissionGap).length}`,
		"",
		"Coverage kinds: `matrix` = `runRouteMatrix` probes every route of the",
		"module (unauth 401, cross-tenant 403, staff-without-permission 403,",
		"owner probe never 5xx); `bespoke` = a test literal calls the route;",
		"`matrix+bespoke` = both.",
		"",
		"| Group | Module | Routes | Public | Matrix | Bespoke routes | Uncovered | Status |",
		"|---|---|---:|---:|---|---:|---:|---|",
	];
	const moduleNames = [...report.byModule.keys()].sort(
		(a, b) =>
			(groups.get(a) ?? "zz").localeCompare(groups.get(b) ?? "zz") ||
			a.localeCompare(b),
	);
	for (const mod of moduleNames) {
		const list = report.byModule.get(mod)!;
		const uncovered = list.filter((r) => !r.covered).length;
		const status =
			mod in KNOWN_UNCOVERED_MODULES
				? `known gap: ${KNOWN_UNCOVERED_MODULES[mod]}`
				: uncovered === 0
					? "covered"
					: "UNCOVERED";
		lines.push(
			`| ${groups.get(mod) ?? "-"} | ${mod} | ${list.length} | ${list.filter((r) => r.route.publicRoute).length} | ${list.some((r) => r.matrix) ? "yes" : "no"} | ${list.filter((r) => r.bespoke.length > 0).length} | ${uncovered} | ${status} |`,
		);
	}
	const gaps = report.routes.filter(
		(r) => !r.covered || r.publicGap || r.permissionGap,
	);
	lines.push("", "## Gaps", "");
	if (gaps.length === 0) {
		lines.push("None.");
	} else {
		for (const rc of gaps) {
			const kinds = [
				!rc.covered ? "uncovered" : "",
				rc.publicGap ? "public without bespoke test" : "",
				rc.permissionGap ? "no permission declared" : "",
			]
				.filter(Boolean)
				.join(", ");
			lines.push(
				`- \`${rc.route.method} /${rc.route.path}\` (${rc.route.module}): ${kinds}`,
			);
		}
	}
	const readWrites = report.routes.filter((r) => r.writeWithReadPermission);
	lines.push(
		"",
		"## Mutating routes declared with a read permission",
		"",
		"POST compute-style endpoints; the session guard still refuses them for",
		"read-only/demo sessions. Listed for audit, not a gate failure.",
		"",
	);
	if (readWrites.length === 0) lines.push("None.");
	for (const rc of readWrites) {
		lines.push(
			`- \`${rc.route.method} /${rc.route.path}\` (${rc.route.module}, ${rc.route.permission})`,
		);
	}
	lines.push("");
	return lines.join("\n");
}
