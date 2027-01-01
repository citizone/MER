import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

function findRepoRoot(): string {
	let dir = process.cwd();
	for (let i = 0; i < 8; i++) {
		try {
			const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
			if (pkg.name === "mer-erp") return dir;
		} catch {
			/* keep walking */
		}
		dir = join(dir, "..");
	}
	return process.cwd();
}
export const REPO_ROOT = findRepoRoot();

export interface BackendRoute {
	module: string;
	method: string;
	path: string; // normalized, :param segments, no leading slash, no api/v1
	permission: string | null;
	publicRoute: boolean;
	file: string;
}

export interface FrontendCall {
	method: string;
	path: string | null; // normalized template or null when unresolvable statically
	file: string;
	raw: string;
}

function walk(dir: string, out: string[] = []): string[] {
	for (const name of readdirSync(dir)) {
		if (name === "node_modules" || name.startsWith(".")) continue;
		const p = join(dir, name);
		if (statSync(p).isDirectory()) walk(p, out);
		else if (/\.(ts|tsx)$/.test(name)) out.push(p);
	}
	return out;
}

export function listBackendModules(): string[] {
	const groups = join(REPO_ROOT, "packages/backend-modules/src/groups");
	const modules: string[] = [];
	for (const group of readdirSync(groups)) {
		const mods = join(groups, group, "modules");
		try {
			for (const m of readdirSync(mods)) {
				if (statSync(join(mods, m)).isDirectory()) modules.push(m);
			}
		} catch {
			/* group without modules dir */
		}
	}
	return modules.sort();
}

function normalizePath(p: string): string {
	return p
		.replace(/\$\{query\}/g, "")
		.replace(/^\/+|\/+$/g, "")
		.replace(/\$\{[^}]+\}/g, ":param")
		.replace(/\/+/g, "/");
}

export function listBackendRoutes(): BackendRoute[] {
	const roots = [
		join(REPO_ROOT, "packages/backend-modules/src/groups"),
		join(REPO_ROOT, "apps/api/src"),
	];
	// Permission constant objects (e.g. PLATFORM_PERMISSIONS.tenantsRead)
	// declared in domain files: resolve SetMetadata(KEY, CONST.key).
	const permissionConstants = new Map<string, string>();
	// Bare string constants used as the permission value, e.g.
	// @SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE) where
	// PRODUCT_SEO_MANAGE = "product-seo.manage" in a permission.ts.
	const bareConstants = new Map<string, string>();
	for (const root of roots) {
		for (const file of walk(root)) {
			const src = readFileSync(file, "utf8");
			for (const obj of src.matchAll(
				/export const (\w+_PERMISSIONS)\s*=\s*\{([\s\S]*?)\}\s*as const/g,
			)) {
				for (const entry of obj[2]!.matchAll(/(\w+):\s*"([^"]+)"/g))
					permissionConstants.set(`${obj[1]}.${entry[1]}`, entry[2]!);
			}
			for (const decl of src.matchAll(
				/export const ([A-Z][A-Z0-9_]*)\s*=\s*"([^"]+)"/g,
			)) {
				if (!bareConstants.has(decl[1]!))
					bareConstants.set(decl[1]!, decl[2]!);
			}
		}
	}
	const routes: BackendRoute[] = [];
	for (const root of roots) {
		for (const file of walk(root)) {
			if (!file.endsWith(".controller.ts")) continue;
			const src = readFileSync(file, "utf8");
			const moduleMatch = file.match(/\/modules\/([^/]+)\//);
			const module = moduleMatch ? moduleMatch[1]! : "api-core";
			const ctrl = src.match(
				/@Controller\(\s*(?:\{\s*path:\s*)?["'`]([^"'`]+)["'`]/,
			);
			const base = ctrl ? ctrl[1]! : "";
			// Walk decorators in order, tracking permission/public metadata
			// that applies to the next route decorator.
			// Trailing comma allowed: prettier formats long declarations as
			// @SetMetadata(\n KEY,\n "module.manage",\n) — missing that
			// shape reported 50 permissioned routes as permissionless.
			const tokenRe =
				/@SetMetadata\(\s*([A-Z_0-9]+)(?:\s*,\s*(?:["'`]([^"'`]+)["'`]|(true|false)|([A-Z_0-9]+\.[A-Za-z]+)|([A-Z][A-Z0-9_]+)))?\s*,?\s*\)|@Require[A-Za-z]*Permission\(\s*["'`]([^"'`]+)["'`]\s*,?\s*\)|@(Get|Post|Put|Patch|Delete)\(\s*(?:["'`]([^"'`]*)["'`])?\s*,?\s*\)/g;
			// Decorator order in this codebase is @Get(...) then
			// @SetMetadata(PERMISSION, "...") — metadata follows its route.
			// Some controllers put metadata first; handle both by attaching
			// metadata to the most recent route in the same decorator block,
			// or holding it for the next route when none precedes it.
			let pendingPermission: string | null = null;
			let pendingPublic = false;
			let lastRoute: BackendRoute | null = null;
			let lastRouteEnd = -1;
			let m: RegExpExecArray | null;
			while ((m = tokenRe.exec(src)) !== null) {
				const declaredPermission =
					m[2] ??
					(m[4] ? permissionConstants.get(m[4]) : undefined) ??
					(m[5] ? bareConstants.get(m[5]) : undefined) ??
					m[6];
				if (m[1] || m[6]) {
					const gap = src.slice(lastRouteEnd, m.index);
					const sameBlock =
						lastRoute !== null && !/[{};]/.test(gap) && gap.length < 400;
					if (m[1] === "PUBLIC_ROUTE") {
						if (sameBlock) lastRoute!.publicRoute = true;
						else pendingPublic = true;
					} else if (
						(m[6] || m[1]!.includes("PERMISSION")) &&
						declaredPermission
					) {
						if (sameBlock && !lastRoute!.permission)
							lastRoute!.permission = declaredPermission;
						else pendingPermission = declaredPermission;
					}
					continue;
				}
				const method = m[7]!.toUpperCase();
				const sub = m[8] ?? "";
				lastRoute = {
					module,
					method,
					path: normalizePath(`${base}/${sub}`),
					permission: pendingPermission,
					publicRoute: pendingPublic,
					file: relative(REPO_ROOT, file),
				};
				routes.push(lastRoute);
				lastRouteEnd = tokenRe.lastIndex;
				pendingPermission = null;
				pendingPublic = false;
			}
		}
	}
	return routes;
}

/** Resolve `${base(orgId)}` / `${accountsBase(orgId)}` style helpers per file. */
function baseHelpers(src: string): Map<string, string> {
	const helpers = new Map<string, string>();
	const re =
		/(?:const|function)\s+(\w*[Bb]ase\w*)\s*(?:=\s*)?\([^)]*\)\s*(?::\s*string\s*)?(?:=>\s*)?`([^`]+)`/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(src)) !== null) helpers.set(m[1]!, m[2]!);
	const re2 =
		/(?:const|function)\s+(\w*[Bb]ase\w*)\s*(?:=\s*)?\([^)]*\)\s*(?::\s*string\s*)?(?:=>\s*)?["']([^"']+)["']/g;
	while ((m = re2.exec(src)) !== null) helpers.set(m[1]!, m[2]!);
	return helpers;
}

export function listFrontendCalls(): FrontendCall[] {
	const roots = [
		join(REPO_ROOT, "frontend/src/lib/mer"),
		join(REPO_ROOT, "frontend/src/components/mer"),
		join(REPO_ROOT, "frontend/src/app"),
	];
	const calls: FrontendCall[] = [];
	for (const root of roots) {
		let files: string[] = [];
		try {
			files = walk(root);
		} catch {
			continue;
		}
		for (const file of files) {
			if (file.endsWith("/api.ts")) continue; // transport itself
			const src = readFileSync(file, "utf8");
			const helpers = baseHelpers(src);
			const re =
				/\bmer(Get|Post|Patch|Put|Delete)\s*(?:<[^>]*>)?\s*\(\s*(`[^`]*`|"[^"]*"|'[^']*'|[A-Za-z_$][\w$]*)/g;
			let m: RegExpExecArray | null;
			while ((m = re.exec(src)) !== null) {
				const method = m[1]!.toUpperCase();
				let raw = m[2]!;
				let path: string | null = null;
				if (raw.startsWith("`") || raw.startsWith('"') || raw.startsWith("'")) {
					let tpl = raw.slice(1, -1);
					// BUGFIX-2112: ${encodeURIComponent(id)} is one encoded segment.
					tpl = tpl.replace(/\$\{encodeURIComponent\([^}]*\)\}/g, ":param");
					tpl = tpl.replace(/\$\{(\w+)\([^}]*\)\}/g, (whole, fn) => {
						const h = helpers.get(fn);
						return h ? h : whole;
					});
					tpl = tpl.replace(/\$\{encodeURIComponent\([^}]*\)\}/g, ":param");
					if (!tpl.includes("${") || /\$\{[^}]*\(/.test(tpl) === false) {
						path = normalizePath(tpl);
					} else if (!/\$\{\w+\(/.test(tpl)) {
						path = normalizePath(tpl);
					}
				}
				calls.push({
					method,
					path,
					file: relative(REPO_ROOT, file),
					raw: raw.slice(0, 120),
				});
			}
			// Direct merApi.<method>(...) calls outside api.ts
			const re2 =
				/\bmerApi\.(get|post|patch|put|delete)\s*(?:<[^>]*>)?\s*\(\s*(`[^`]*`|"[^"]*"|'[^']*')/g;
			while ((m = re2.exec(src)) !== null) {
				let tpl = m[2]!.slice(1, -1);
				tpl = tpl.replace(/\$\{encodeURIComponent\([^}]*\)\}/g, ":param");
				tpl = tpl.replace(/\$\{(\w+)\([^}]*\)\}/g, (whole, fn) => {
					const h = helpers.get(fn);
					return h ? h : whole;
				});
				calls.push({
					method: m[1]!.toUpperCase(),
					path: /\$\{\w+\(/.test(
					tpl.replace(/\$\{encodeURIComponent\([^}]*\)\}/g, ":param"),
				)
					? null
					: normalizePath(
							tpl.replace(/\$\{encodeURIComponent\([^}]*\)\}/g, ":param"),
						),
					file: relative(REPO_ROOT, file),
					raw: m[2]!.slice(0, 120),
				});
			}
		}
	}
	return calls;
}

/** Segment-wise match: :param matches any single segment. */
export function pathMatches(routePath: string, callPath: string): boolean {
	const a = routePath.split("/").filter(Boolean);
	const b = callPath.split("/").filter(Boolean);
	if (a.length !== b.length) return false;
	return a.every((seg, i) => seg.startsWith(":") || b[i]!.startsWith(":") || seg === b[i]);
}

export function matchRoute(
	routes: BackendRoute[],
	method: string,
	callPath: string,
): BackendRoute | undefined {
	return routes.find(
		(r) => r.method === method && pathMatches(r.path, callPath),
	);
}
