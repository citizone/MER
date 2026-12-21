import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Route registry (Platform P0, 2026-12-21): the single scanner that
 * inventories every Nest controller route in the repo — method, path,
 * declared permission and public-route flag — by reading the controller
 * sources. The API runs the TypeScript sources directly (tsx), so the
 * same scan works at runtime (OpenAPI endpoint) and at build time
 * (scripts/generate-openapi.ts regenerates
 * packages/contracts/openapi/v1.json). The contract test asserts this
 * registry and the test-support inventory scanner agree route for
 * route, so the generated OpenAPI can never drift from the real REST
 * surface.
 */

export interface RegisteredRoute {
	/** Backend module slug, or "api-core" for apps/api controllers. */
	module: string;
	method: string;
	/** Normalized path: :param segments, no leading slash, no api/v1. */
	path: string;
	/** Declared permission (mer:required-permission metadata), if any. */
	permission: string | null;
	/** Handler carries PUBLIC_ROUTE metadata (pre-auth surface). */
	publicRoute: boolean;
	/** Source file, relative to the repo root when known. */
	file: string;
	/** Path params named in @Param("x") in the handler signature. */
	declaredPathParams: string[];
	/** Query params named in @Query("x") / inline @Query() object type. */
	queryParams: string[];
	/** Handler takes a whole @Query() object of a named (non-inline) type. */
	queryObject: boolean;
	/** Handler declares a @Body() parameter. */
	hasBody: boolean;
	/** Explicit @HttpCode(n), else null (Nest default: POST 201, else 200). */
	httpCode: number | null;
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

/**
 * Handler signature following a route decorator: the decorator block
 * may carry @SetMetadata/@HttpCode lines, then the method declaration.
 * Returns the text between the method name's parentheses (balanced),
 * plus any @HttpCode declared in the decorator block. BUGFIX-2112:
 * the registry used to carry only method/path/permission, so OpenAPI
 * could not document query params or the real success status and no
 * gate could catch a @Param name that disagrees with the path.
 */
function handlerSignature(
	src: string,
	from: number,
): { signature: string; httpCode: number | null } {
	const rest = src.slice(from, from + 4000);
	const methodMatch = rest.match(
		/\n[ \t]+(?:async\s+)?[A-Za-z_$][\w$]*\s*\(/,
	);
	if (!methodMatch || methodMatch.index === undefined)
		return { signature: "", httpCode: null };
	const decoratorBlock = rest.slice(0, methodMatch.index);
	const httpCodeMatch = decoratorBlock.match(/@HttpCode\(\s*(\d{3})\s*\)/);
	const open = methodMatch.index + methodMatch[0].length - 1;
	let depth = 0;
	for (let i = open; i < rest.length; i += 1) {
		const ch = rest[i]!;
		if (ch === "(") depth += 1;
		else if (ch === ")") {
			depth -= 1;
			if (depth === 0)
				return {
					signature: rest.slice(open + 1, i),
					httpCode: httpCodeMatch ? Number(httpCodeMatch[1]) : null,
				};
		}
	}
	return {
		signature: rest.slice(open + 1),
		httpCode: httpCodeMatch ? Number(httpCodeMatch[1]) : null,
	};
}

function normalizePath(p: string): string {
	return p
		.replace(/\$\{query\}/g, "")
		.replace(/^\/+|\/+$/g, "")
		.replace(/\$\{[^}]+\}/g, ":param")
		.replace(/\/+/g, "/");
}

/**
 * Scan controller sources under the given roots (absolute paths) and
 * return every declared route. Permission constants declared in domain
 * files (`PLATFORM_PERMISSIONS.tenantsRead`, bare `*_MANAGE` strings)
 * are resolved so the registry carries the real permission string.
 */
export function scanRouteRegistry(
	roots: readonly string[],
	repoRoot?: string,
): RegisteredRoute[] {
	const permissionConstants = new Map<string, string>();
	const bareConstants = new Map<string, string>();
	const filesByRoot = roots.map((root) =>
		existsSync(root) ? walk(root) : [],
	);
	for (const files of filesByRoot) {
		for (const file of files) {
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
	const routes: RegisteredRoute[] = [];
	for (const files of filesByRoot) {
		for (const file of files) {
			if (!file.endsWith(".controller.ts")) continue;
			const src = readFileSync(file, "utf8");
			const moduleMatch = file.match(/\/modules\/([^/]+)\//);
			const module = moduleMatch ? moduleMatch[1]! : "api-core";
			const ctrl = src.match(
				/@Controller\(\s*(?:\{\s*path:\s*)?["'`]([^"'`]+)["'`]/,
			);
			const base = ctrl ? ctrl[1]! : "";
			// Decorator order in this codebase is @Get(...) then
			// @SetMetadata(PERMISSION, "...") — metadata follows its
			// route. Some controllers put metadata first; handle both
			// by attaching metadata to the most recent route in the
			// same decorator block, or holding it for the next route.
			const tokenRe =
				/@SetMetadata\(\s*([A-Z_0-9]+)(?:\s*,\s*(?:["'`]([^"'`]+)["'`]|(true|false)|([A-Z_0-9]+\.[A-Za-z]+)|([A-Z][A-Z0-9_]+)))?\s*,?\s*\)|@Require[A-Za-z]*Permission\(\s*["'`]([^"'`]+)["'`]\s*,?\s*\)|@(Get|Post|Put|Patch|Delete)\(\s*(?:["'`]([^"'`]*)["'`])?\s*,?\s*\)/g;
			let pendingPermission: string | null = null;
			let pendingPublic = false;
			let lastRoute: RegisteredRoute | null = null;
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
						lastRoute !== null &&
						!/[{};]/.test(gap) &&
						gap.length < 400;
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
				const { signature, httpCode } = handlerSignature(
					src,
					tokenRe.lastIndex,
				);
				const queryParams = new Set<string>();
				for (const q of signature.matchAll(
					/@Query\(\s*["'`]([^"'`]+)["'`]/g,
				))
					queryParams.add(q[1]!);
				let queryObject = false;
				const wholeQuery = signature.match(
					/@Query\(\s*\)\s*\w+\s*:\s*(\{[^}]*\}|[A-Za-z_$][\w$<>[\]| ]*)/,
				);
				if (wholeQuery) {
					if (wholeQuery[1]!.startsWith("{")) {
						for (const key of wholeQuery[1]!.matchAll(
							/([A-Za-z_$][\w$]*)\??:/g,
						))
							queryParams.add(key[1]!);
					} else queryObject = true;
				}
				lastRoute = {
					module,
					method,
					path: normalizePath(`${base}/${sub}`),
					permission: pendingPermission,
					publicRoute: pendingPublic,
					file: repoRoot ? relative(repoRoot, file) : file,
					declaredPathParams: [
						...signature.matchAll(
							/@Param\(\s*["'`]([^"'`]+)["'`]/g,
						),
					].map((p) => p[1]!),
					queryParams: [...queryParams].sort(),
					queryObject,
					hasBody: /@Body\(/.test(signature),
					httpCode,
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

/**
 * Locate the repo root from a starting directory by walking up until a
 * directory containing packages/backend-modules/src/groups is found.
 * Works from the API working directory in dev and in the Docker image
 * (sources are copied, tsx runs them directly).
 */
export function findRepoRoot(start: string = process.cwd()): string | null {
	let dir = start;
	for (let i = 0; i < 10; i++) {
		if (
			existsSync(join(dir, "packages/backend-modules/src/groups")) &&
			existsSync(join(dir, "apps/api/src"))
		)
			return dir;
		const parent = join(dir, "..");
		if (parent === dir) return null;
		dir = parent;
	}
	return null;
}

let cached: { root: string; routes: RegisteredRoute[] } | null = null;

/** Route registry for the running repo, scanned once and cached. */
export function routeRegistry(
	start: string = process.cwd(),
): RegisteredRoute[] {
	const root = findRepoRoot(start);
	if (!root) return [];
	if (cached && cached.root === root) return cached.routes;
	const routes = scanRouteRegistry(
		[
			join(root, "packages/backend-modules/src/groups"),
			join(root, "apps/api/src"),
		],
		root,
	);
	cached = { root, routes };
	return routes;
}

/** Test seam: drop the cached scan. */
export function resetRouteRegistryCache(): void {
	cached = null;
}
