/**
 * BUGFIX-2112 runtime inventory gate (luồng 4).
 *
 * Mechanical scan of EVERY HTTP call site in apps/web + frontend/src
 * (merGet/merPost/merPage/merApi, fetch, getJson/postJson/request
 * wrappers, legacy template slices) reconciled against the backend
 * route registry (controller decorators via ./inventory) AND the
 * committed OpenAPI document. Classifies mismatches so a wrong
 * method/path/param/module fails the gate instead of shipping.
 *
 * Deliberately NOT a green-washing allowlist: every unresolved or
 * mismatched call site is reported with file:line; the contract test
 * asserts zero hard mismatches, so real product bugs stay red until
 * the owning stream fixes the call site (or the route).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { REPO_ROOT, listBackendRoutes, type BackendRoute } from "./inventory";

export interface CallSite {
	file: string;
	line: number;
	kind: string;
	method: string;
	/** Normalized template, :param segments, no leading slash, no api/v1. Null = dynamic/unresolvable. */
	path: string | null;
	/** Frontend variable/expression feeding each :param segment, in order. */
	paramVars: string[];
	queryKeys: string[];
	bodyKeys: string[];
	raw: string;
	flags: string[];
}

export interface Mismatch {
	class:
		| "no-route"
		| "method-mismatch"
		| "double-api-prefix"
		| "legacy-template-api"
		| "param-semantic"
		| "org-param"
		| "query-key-unknown-backend"
		| "body-key-unknown-backend"
		| "trailing-slash"
		| "double-encode"
		| "undefined-risk"
		| "openapi-drift"
		| "unresolved-dynamic";
	file: string;
	line: number;
	method: string;
	path: string | null;
	detail: string;
	/** Backend route the call SHOULD hit, when inferable. */
	expected?: string;
}

export interface InventoryReport {
	backendRoutes: number;
	backendModules: number;
	openapiOps: number;
	callSites: number;
	resolved: number;
	matched: number;
	unresolved: number;
	byKind: Record<string, number>;
	queryKeyFreq: Record<string, number>;
	/** Query/body keys declared in frontend *Filter/*Params/*Query/*Body/*Input interfaces. */
	interfaceKeys: { file: string; iface: string; kind: "query" | "body"; keys: string[] }[];
	mismatches: Mismatch[];
	calls: CallSite[];
	routes: BackendRoute[];
}

function walk(dir: string, out: string[] = []): string[] {
	let names: string[];
	try {
		names = readdirSync(dir);
	} catch {
		return out;
	}
	for (const name of names) {
		if (name === "node_modules" || name.startsWith(".")) continue;
		const p = join(dir, name);
		if (statSync(p).isDirectory()) walk(p, out);
		else if (/\.(ts|tsx)$/.test(name)) out.push(p);
	}
	return out;
}

/** Extract balanced (...) starting at index of '('; returns inner text + end. */
function balanced(src: string, openIdx: number): { inner: string; end: number } {
	let depth = 0;
	let i = openIdx;
	let quote: string | null = null;
	let tplDepth: number[] = [];
	while (i < src.length) {
		const c = src[i]!;
		const prev = src[i - 1];
		if (quote) {
			if (c === quote && prev !== "\\") quote = null;
			else if (quote === "`" && c === "$" && src[i + 1] === "{") {
				tplDepth.push(depth);
				quote = null;
				depth++;
				i++;
			}
		} else if (c === '"' || c === "'" || c === "`") {
			quote = c;
		} else if (c === "(" || c === "{" || c === "[") {
			depth++;
		} else if (c === ")" || c === "}" || c === "]") {
			depth--;
			if (tplDepth.length && depth === tplDepth[tplDepth.length - 1]) {
				tplDepth.pop();
				quote = "`";
			} else if (depth === 0) {
				return { inner: src.slice(openIdx + 1, i), end: i };
			}
		}
		i++;
	}
	return { inner: src.slice(openIdx + 1), end: src.length };
}

/** Split top-level commas (respecting quotes/templates/brackets). */
function splitArgs(inner: string): string[] {
	const args: string[] = [];
	let depth = 0;
	let quote: string | null = null;
	let start = 0;
	for (let i = 0; i < inner.length; i++) {
		const c = inner[i]!;
		const prev = inner[i - 1];
		if (quote) {
			if (c === quote && prev !== "\\") quote = null;
			else if (quote === "`" && c === "$" && inner[i + 1] === "{") {
				// crude: treat ${...} as bracketed
				let d = 1;
				i += 2;
				while (i < inner.length && d > 0) {
					if (inner[i] === "{") d++;
					else if (inner[i] === "}") d--;
					i++;
				}
				i--;
			}
			continue;
		}
		if (c === '"' || c === "'" || c === "`") quote = c;
		else if ("([{".includes(c)) depth++;
		else if (")]}".includes(c)) depth--;
		else if (c === "," && depth === 0) {
			args.push(inner.slice(start, i).trim());
			start = i + 1;
		}
	}
	const last = inner.slice(start).trim();
	if (last) args.push(last);
	return args;
}

/** Shallow object-literal keys: { a: 1, b, 'c-d': 2, ...spread } */
function objectKeys(expr: string | undefined): string[] {
	if (!expr) return [];
	const t = expr.trim();
	if (!t.startsWith("{")) return [];
	const { inner } = balanced(t.replace(/^\{/, "("), 0);
	const keys: string[] = [];
	for (const part of splitArgs(inner)) {
		const m = part.match(/^(?:\.\.\.)?\s*(?:["']([^"']+)["']|([A-Za-z_$][\w$]*))\s*(?::|$)/);
		if (m && !part.startsWith("...")) keys.push(m[1] ?? m[2]!);
	}
	return keys;
}

interface FileCtx {
	helpers: Map<string, { params: string[]; template: string }>;
	constStrings: Map<string, string>;
	sitePrefix: string; // expansion of siteBase() in this file
}

/** Known transport prefixes: base URL already carries /api/v1. */
function sitePrefixFor(file: string, src: string): string {
	if (/siteBase\(\)\s*[:{][\s\S]{0,200}?\/tech`/.test(src) || file.endsWith("tech-commerce-api.ts"))
		return "public/mer-platform/:siteKey/tech";
	if (/function siteBase|const siteBase/.test(src))
		return "public/mer-platform/:siteKey";
	return "public/mer-platform/:siteKey";
}

function fileCtx(file: string, src: string): FileCtx {
	const helpers = new Map<string, { params: string[]; template: string }>();
	const re =
		/(?:const|function)\s+(\w+)\s*(?:=\s*)?\(([^)]*)\)\s*(?::\s*string\s*)?(?:=>\s*)?(?:\{\s*return\s*)?`([^`]+)`/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(src)) !== null) {
		if (!m[3]!.includes("/")) continue;
		const params = m[2]!
			.split(",")
			.map((p) => p.trim().split(/[:=]/)[0]!.trim())
			.filter(Boolean);
		helpers.set(m[1]!, { params, template: m[3]! });
	}
	const constStrings = new Map<string, string>();
	const re2 = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*["'`]([^"'`]*\/[^"'`]*)["'`]/g;
	while ((m = re2.exec(src)) !== null) constStrings.set(m[1]!, m[2]!);
	return { helpers, constStrings, sitePrefix: sitePrefixFor(file, src) };
}

interface Resolved {
	path: string | null;
	paramVars: string[];
	queryKeys: string[];
	flags: string[];
}

/** Resolve one ${...} interpolation to path text (may be :param). */
function resolveInterp(expr: string, ctx: FileCtx, out: Resolved): string {
	const e = expr.trim();
	// helper call: base(orgId), base(orgId, "commerce-cart"), accountsBase(orgId)
	const call = e.match(/^(\w+)\(([\s\S]*)\)$/);
	if (call) {
		const fn = call[1]!;
		if (fn === "encodeURIComponent") {
			const inner = call[2]!.trim();
			if (/encodeURIComponent/.test(inner)) out.flags.push("double-encode");
			out.paramVars.push(inner);
			return ":param";
		}
		if (fn === "siteBase") return ctx.sitePrefix;
		if (fn === "merPlatformApiBase" || fn === "apiBase" || fn === "merPlatformSiteKey") {
			if (fn === "merPlatformSiteKey") {
				out.paramVars.push("siteKey");
				return ":param";
			}
			return ""; // already /api/v1
		}
		const helper = ctx.helpers.get(fn);
		if (helper) {
			const args = splitArgs(call[2]!);
			let tpl = helper.template;
			helper.params.forEach((p, i) => {
				const arg = (args[i] ?? "").trim();
				const lit = arg.match(/^["'`]([^"'`]*)["'`]$/);
				tpl = tpl.replaceAll(`\${${p}}`, lit ? lit[1]! : `\${${arg || p}}`);
			});
			return resolveTemplate(tpl, ctx, out);
		}
		// query builders / unknown function: dynamic suffix
		if (/query|params|search/i.test(fn)) {
			out.flags.push("dynamic-query");
			return "";
		}
		out.flags.push(`unknown-interp-fn:${fn}`);
		out.paramVars.push(e);
		return ":param";
	}
	if (/^[A-Za-z_$][\w$.[\]?]*$/.test(e)) {
		if (e === "DEMO_ORG_ID") {
			out.paramVars.push("orgId");
			return ":param";
		}
		if (/query|searchParams/i.test(e)) {
			out.flags.push("dynamic-query");
			return "";
		}
		if (e.includes("?.")) out.flags.push("undefined-risk");
		out.paramVars.push(e);
		return ":param";
	}
	if (/^["'`]/.test(e)) return e.slice(1, -1);
	// ternary of literal segments: ${paused ? "pause" : "resume"}
	const tern = e.match(/\?\s*["'`]([^"'`/?&]+)["'`]\s*:\s*["'`]([^"'`/?&]+)["'`]/);
	if (tern) {
		out.flags.push(`conditional-literal:${tern[1]}|${tern[2]}`);
		out.paramVars.push(e.slice(0, 60));
		return ":param";
	}
	// ternary / ?? / || expressions: usually optional query suffix
	if (/\?|(\?\?)|\|\|/.test(e)) {
		// extract literal query keys from branches
		for (const q of e.matchAll(/[?&]([A-Za-z][\w]*)=/g)) out.queryKeys.push(q[1]!);
		out.flags.push("conditional-suffix");
		return "";
	}
	out.flags.push("complex-interp");
	out.paramVars.push(e.slice(0, 60));
	return ":param";
}

function resolveTemplate(tpl: string, ctx: FileCtx, out: Resolved): string {
	let result = "";
	let i = 0;
	while (i < tpl.length) {
		const j = tpl.indexOf("${", i);
		if (j === -1) {
			result += tpl.slice(i);
			break;
		}
		result += tpl.slice(i, j);
		// balanced } 
		let depth = 1;
		let k = j + 2;
		while (k < tpl.length && depth > 0) {
			if (tpl[k] === "{") depth++;
			else if (tpl[k] === "}") depth--;
			k++;
		}
		result += resolveInterp(tpl.slice(j + 2, k - 1), ctx, out);
		i = k;
	}
	return result;
}

function resolvePathExpr(exprRaw: string, ctx: FileCtx): Resolved {
	const out: Resolved = { path: null, paramVars: [], queryKeys: [], flags: [] };
	let expr = exprRaw.trim();
	// concatenation: "a" + x + `b`
	if (/^["'`]/.test(expr) === false && expr.includes("+")) {
		const parts = expr.split(/\s*\+\s*/);
		if (parts.every((p) => /^["'`]/.test(p) || /^[A-Za-z_$][\w$.]*$/.test(p))) {
			expr =
				"`" +
				parts
					.map((p) => (/^["'`]/.test(p) ? p.slice(1, -1) : `\${${p}}`))
					.join("") +
				"`";
		}
	}
	if (/^[A-Za-z_$][\w$]*$/.test(expr)) {
		const c = ctx.constStrings.get(expr);
		if (c) expr = `"${c}"`;
		else {
			out.flags.push("dynamic-path-var");
			return out;
		}
	}
	if (!/^["'`]/.test(expr)) {
		// e.g. `${base(orgId)}/x` handled above; function call returning path
		const call = expr.match(/^(\w+)\(([\s\S]*)\)$/);
		if (call && ctx.helpers.has(call[1]!)) {
			expr = "`${" + expr + "}`";
		} else {
			out.flags.push("dynamic-path-expr");
			return out;
		}
	}
	const tpl = expr.slice(1, -1);
	let resolved = resolveTemplate(tpl, ctx, out);
	// split query string
	const qIdx = resolved.indexOf("?");
	if (qIdx !== -1) {
		const qs = resolved.slice(qIdx + 1);
		for (const pair of qs.split("&")) {
			const key = pair.split("=")[0]!.trim();
			if (/^[A-Za-z][\w]*$/.test(key)) out.queryKeys.push(key);
		}
		resolved = resolved.slice(0, qIdx);
	}
	if (resolved.endsWith("/") && resolved.length > 1) out.flags.push("trailing-slash");
	if (/\/\//.test(resolved.replace(/^https?:\/\//, ""))) out.flags.push("double-slash");
	resolved = resolved
		.replace(/^https?:\/\/[^/]+/, "")
		.replace(/^\/+|\/+$/g, "")
		.replace(/\/+/g, "/");
	if (resolved.startsWith("api/v1/")) {
		out.flags.push("double-api-prefix");
		resolved = resolved.slice("api/v1/".length);
	} else if (resolved.startsWith("api/")) {
		out.flags.push("legacy-api-prefix");
	}
	out.path = resolved || null;
	return out;
}

/** Balanced object literals after `key:` (params:/body:). */
function extractKeyedObjects(src: string, key: string): string[] {
	const out: string[] = [];
	const re = new RegExp(`\\b${key}:\\s*\\{`, "g");
	let m: RegExpExecArray | null;
	while ((m = re.exec(src)) !== null) {
		const open = m.index + m[0].length - 1;
		const { inner, end } = balanced(src, open);
		out.push("{" + inner + "}");
		re.lastIndex = end;
	}
	return out;
}
function extractCallObjects(src: string, fn: string): string[] {
	const out: string[] = [];
	const re = new RegExp(`\\b${fn}\\(\\s*\\{`, "g");
	let m: RegExpExecArray | null;
	while ((m = re.exec(src)) !== null) {
		const open = m.index + m[0].length - 1;
		const { inner, end } = balanced(src, open);
		out.push("{" + inner + "}");
		re.lastIndex = end;
	}
	return out;
}

const CALL_PATTERNS: { kind: string; re: RegExp; methodGroup?: number; fixedMethod?: string }[] = [
	{ kind: "mer-helper", re: /\bmer(Get|Post|Patch|Put|Delete|Page)\s*(?:<[^;()]*?>)?\s*\(/g },
	{ kind: "merApi", re: /\bmerApi\.(get|post|patch|put|delete)\s*(?:<[^;()]*?>)?\s*\(/g },
	{ kind: "getJson", re: /\bgetJson\s*\(/g, fixedMethod: "GET" },
	{ kind: "postJson", re: /\bpostJson\s*\(/g, fixedMethod: "POST" },
	{ kind: "fetch", re: /\bfetch(?:Impl)?\s*\(/g },
];

/** Files that DEFINE transport (their inner fetch is not a call site). */
const TRANSPORT_FILES = new Set([
	"frontend/src/lib/mer/api.ts",
	"frontend/src/helpers/api_helper.ts",
]);

export function scanCallSites(): CallSite[] {
	const roots = [join(REPO_ROOT, "apps/web"), join(REPO_ROOT, "frontend/src")];
	const calls: CallSite[] = [];
	for (const root of roots) {
		for (const file of walk(root)) {
			const rel = relative(REPO_ROOT, file);
			const src = readFileSync(file, "utf8");
			const ctx = fileCtx(rel, src);
			const isTech = rel.endsWith("tech-commerce-api.ts");
			const patterns = [...CALL_PATTERNS];
			if (isTech)
				patterns.push({ kind: "tech-request", re: /\brequest\s*(?:<[^;()]*?>)?\s*\(/g });
			for (const pat of patterns) {
				pat.re.lastIndex = 0;
				let m: RegExpExecArray | null;
				while ((m = pat.re.exec(src)) !== null) {
					// skip definitions: function getJson(, async function request(
					const before = src.slice(Math.max(0, m.index - 30), m.index);
					if (/function\s*$|async\s+function\s*$/.test(before)) continue;
					if (TRANSPORT_FILES.has(rel) && pat.kind !== "mer-helper") continue;
					const openIdx = m.index + m[0].length - 1;
					const { inner } = balanced(src, openIdx);
					const args = splitArgs(inner);
					if (!args.length) continue;
					// transport inner calls: fetch(`${siteBase()}${path}`) / fetch(url)
					const first = args[0]!;
					if (
						pat.kind === "fetch" &&
						(/^\$\{path\}$/.test(first.replace(/[`\s]/g, "").replace("${siteBase()}", "")) ||
							/^[A-Za-z_$][\w$]*$/.test(first.trim()) ||
							first.includes("${path}"))
					)
						continue;
					let method = pat.fixedMethod ?? "GET";
					if (pat.kind === "mer-helper")
						method = m[1] === "Page" ? "GET" : m[1]!.toUpperCase();
					if (pat.kind === "merApi") method = m[1]!.toUpperCase();
					if (pat.kind === "fetch") {
						const mm = inner.match(/method:\s*["'`](\w+)["'`]/);
						if (mm) method = mm[1]!.toUpperCase();
					}
					if (pat.kind === "tech-request") {
						const mm = (args[1] ?? "").match(/method:\s*["'`](\w+)["'`]/);
						if (mm) method = mm[1]!.toUpperCase();
					}
					const resolved = resolvePathExpr(first, ctx);
					// wrapper-relative paths in apps/web get the site prefix
					if (
						resolved.path !== null &&
						(pat.kind === "getJson" || pat.kind === "postJson" || pat.kind === "tech-request")
					) {
						resolved.path = `${ctx.sitePrefix}/${resolved.path}`;
						resolved.paramVars.unshift("siteKey");
					}
					// query keys from params:{...} / cleanParams({...}) / 2nd arg of merPage
					const queryKeys = [...resolved.queryKeys];
					const rest = args.slice(1).join(",");
					for (const obj of extractKeyedObjects(rest, "params"))
						queryKeys.push(...objectKeys(obj));
					for (const obj of extractCallObjects(rest, "cleanParams"))
						queryKeys.push(...objectKeys(obj));
					if (m[1] === "Page" && args[1]) queryKeys.push(...objectKeys(args[1]));
					// body keys: 2nd arg object for mutating helpers, body:{...}
					const bodyKeys: string[] = [];
					if (["POST", "PUT", "PATCH"].includes(method)) {
						if (pat.kind === "mer-helper" && args[1]) bodyKeys.push(...objectKeys(args[1]));
						if (pat.kind === "postJson" && args[1]) bodyKeys.push(...objectKeys(args[1]));
						if (pat.kind === "tech-request")
							for (const obj of extractKeyedObjects(rest, "body"))
								bodyKeys.push(...objectKeys(obj));
					}
					const line = src.slice(0, m.index).split("\n").length;
					calls.push({
						file: rel,
						line,
						kind: pat.kind,
						method,
						path: resolved.path,
						paramVars: resolved.paramVars,
						queryKeys: [...new Set(queryKeys)],
						bodyKeys: [...new Set(bodyKeys)],
						raw: first.slice(0, 140),
						flags: resolved.flags,
					});
				}
			}
		}
	}
	// Data-driven endpoints: generated module-menus registry consumed by
	// GenericSectionView + ModuleDashboard (path.replace(":orgId", orgId)).
	// Stale registry = wrong module/section calls at runtime, so every
	// declared endpoint is a call site.
	try {
		const cfgFile = join(REPO_ROOT, "frontend/src/config/module-menus.ts");
		const cfg = readFileSync(cfgFile, "utf8");
		const re = /"method":\s*"(GET|POST|PUT|PATCH|DELETE)",\s*"path":\s*"([^"]+)"/g;
		let m: RegExpExecArray | null;
		while ((m = re.exec(cfg)) !== null) {
			const rawPath = m[2]!;
			calls.push({
				file: "frontend/src/config/module-menus.ts",
				line: cfg.slice(0, m.index).split("\n").length,
				kind: "config-endpoint",
				method: m[1]!,
				path: rawPath.replace(/^\/+|\/+$/g, ""),
				paramVars: rawPath
					.split("/")
					.filter((s) => s.startsWith(":"))
					.map((s) => s.slice(1)),
				queryKeys: [],
				bodyKeys: [],
				raw: rawPath,
				flags: [],
			});
		}
	} catch {
		/* registry absent */
	}
	return calls.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

/** All identifier-ish tokens appearing in backend source (query/body key evidence). */
function backendTokens(): Set<string> {
	const roots = [
		join(REPO_ROOT, "packages/backend-modules/src"),
		join(REPO_ROOT, "packages/backend-platform/src"),
		join(REPO_ROOT, "apps/api/src"),
	];
	const tokens = new Set<string>();
	for (const root of roots)
		for (const file of walk(root)) {
			const src = readFileSync(file, "utf8");
			for (const t of src.matchAll(/[A-Za-z_$][\w$]*/g)) tokens.add(t[0]);
		}
	return tokens;
}

function openapiOps(): { count: number; keys: Set<string> } {
	const doc = JSON.parse(
		readFileSync(join(REPO_ROOT, "packages/contracts/openapi/v1.json"), "utf8"),
	);
	const keys = new Set<string>();
	let count = 0;
	for (const [p, ops] of Object.entries<any>(doc.paths)) {
		const norm = p
			.replace(/^\/api\/v1\//, "")
			.replace(/\{[^}]+\}/g, ":param");
		for (const method of Object.keys(ops)) {
			count++;
			keys.add(`${method.toUpperCase()} ${norm}`);
		}
	}
	return { count, keys };
}

function segMatch(routePath: string, callPath: string): boolean {
	const a = routePath.split("/").filter(Boolean);
	const b = callPath.split("/").filter(Boolean);
	if (a.length !== b.length) return false;
	return a.every((s, i) => s.startsWith(":") || b[i]!.startsWith(":") || s === b[i]);
}

const SLUG_HINT = /slug/i;
const ID_HINT = /(^|\.)(id|.*Id)$/;

export function buildInventory(): InventoryReport {
	const routes = listBackendRoutes();
	const calls = scanCallSites();
	const tokens = backendTokens();
	const oa = openapiOps();
	const mismatches: Mismatch[] = [];

	// OpenAPI drift: registry route missing from OpenAPI (or vice versa count)
	for (const r of routes) {
		const norm = r.path.replace(/:[^/]+/g, ":param");
		if (!oa.keys.has(`${r.method} ${norm}`))
			mismatches.push({
				class: "openapi-drift",
				file: r.file,
				line: 0,
				method: r.method,
				path: r.path,
				detail: `route registry ${r.method} /${r.path} (module ${r.module}) không có trong OpenAPI`,
			});
	}

	let matched = 0;
	const byKind: Record<string, number> = {};
	const queryKeyFreq: Record<string, number> = {};
	for (const call of calls) {
		byKind[call.kind] = (byKind[call.kind] ?? 0) + 1;
		for (const k of call.queryKeys) queryKeyFreq[k] = (queryKeyFreq[k] ?? 0) + 1;
		const base = {
			file: call.file,
			line: call.line,
			method: call.method,
			path: call.path,
		};
		if (call.flags.includes("double-api-prefix"))
			mismatches.push({
				...base,
				class: "double-api-prefix",
				detail: `path chứa /api/v1 trong khi baseURL đã có /api/v1 → ${call.raw}`,
			});
		if (call.flags.includes("trailing-slash"))
			mismatches.push({ ...base, class: "trailing-slash", detail: call.raw });
		if (call.flags.includes("double-encode"))
			mismatches.push({ ...base, class: "double-encode", detail: call.raw });
		if (call.flags.includes("undefined-risk"))
			mismatches.push({
				...base,
				class: "undefined-risk",
				detail: `param optional-chaining có thể nội suy "undefined": ${call.raw}`,
			});
		if (call.path === null) {
			mismatches.push({
				...base,
				class: "unresolved-dynamic",
				detail: `không resolve tĩnh được: ${call.raw} [${call.flags.join(",")}]`,
			});
			continue;
		}
		if (call.flags.includes("legacy-api-prefix")) {
			mismatches.push({
				...base,
				class: "legacy-template-api",
				detail: `gọi ${call.method} /${call.path} (template cũ, backend MER là /api/v1/orgs/:orgId/...)`,
			});
			continue;
		}
		const route = routes.find(
			(r) => r.method === call.method && segMatch(r.path, call.path!),
		);
		if (!route) {
			const otherMethod = routes.filter((r) => segMatch(r.path, call.path!));
			if (otherMethod.length)
				mismatches.push({
					...base,
					class: "method-mismatch",
					detail: `${call.method} /${call.path} không tồn tại; path này chỉ có ${otherMethod.map((r) => r.method).join("/")}`,
					expected: otherMethod.map((r) => `${r.method} /${r.path} [${r.module}]`).join("; "),
				});
			else {
				// nearest: same first 3 segments
				const head = call.path.split("/").slice(0, 3).join("/");
				const near = routes
					.filter((r) => r.path.startsWith(head.replace(/:param/g, ":")) || segMatch(r.path.split("/").slice(0, 3).join("/"), head))
					.slice(0, 4)
					.map((r) => `${r.method} /${r.path} [${r.module}]`);
				mismatches.push({
					...base,
					class: "no-route",
					detail: `${call.method} /${call.path} không khớp route backend nào (${call.raw})`,
					expected: near.join("; ") || undefined,
				});
			}
			continue;
		}
		matched++;
		// param semantic: frontend var vs backend :param name
		const routeParams = route.path
			.split("/")
			.filter((s) => s.startsWith(":"))
			.map((s) => s.slice(1));
		routeParams.forEach((rp, i) => {
			const v = call.paramVars[i] ?? "";
			const last = v.split(".").pop() ?? v;
			if (rp === "orgId" && !/org/i.test(v) && v !== "siteKey")
				mismatches.push({
					...base,
					class: "org-param",
					detail: `segment :orgId được cấp bởi "${v}" — nghi sai org/tenant`,
					expected: `${route.method} /${route.path} [${route.module}]`,
				});
			else if (rp === "slug" && ID_HINT.test(last) && !SLUG_HINT.test(last))
				mismatches.push({
					...base,
					class: "param-semantic",
					detail: `backend chờ :slug nhưng frontend cấp "${v}" (id)`,
					expected: `${route.method} /${route.path} [${route.module}]`,
				});
			else if (/Id$/.test(rp) && rp !== "orgId" && SLUG_HINT.test(last))
				mismatches.push({
					...base,
					class: "param-semantic",
					detail: `backend chờ :${rp} nhưng frontend cấp "${v}" (slug)`,
					expected: `${route.method} /${route.path} [${route.module}]`,
				});
		});
		for (const k of call.queryKeys)
			if (!tokens.has(k))
				mismatches.push({
					...base,
					class: "query-key-unknown-backend",
					detail: `query key "${k}" không xuất hiện ở đâu trong backend source → ${call.method} /${route.path} [${route.module}] nhiều khả năng bỏ qua`,
				});
		for (const k of call.bodyKeys)
			if (!tokens.has(k))
				mismatches.push({
					...base,
					class: "body-key-unknown-backend",
					detail: `body key "${k}" không xuất hiện ở đâu trong backend source → ${call.method} /${route.path} [${route.module}] (whitelist pipe sẽ 400/nuốt)`,
				});
	}

	// Interface-declared param keys (spread into params/body at call sites,
	// invisible to literal extraction) + response-unwrap smells.
	const interfaceKeys: InventoryReport["interfaceKeys"] = [];
	for (const root of [join(REPO_ROOT, "frontend/src"), join(REPO_ROOT, "apps/web")]) {
		for (const file of walk(root)) {
			const rel = relative(REPO_ROOT, file);
			const src = readFileSync(file, "utf8");
			for (const m of src.matchAll(
				/interface\s+(\w*(?:Filter|Params|Query|Body|Input))\s*(?:extends[^{]+)?\{([\s\S]*?)\n\}/g,
			)) {
				const keys = [...m[2]!.matchAll(/^\s{2,}(\w+)\??:/gm)].map((k) => k[1]!);
				if (!keys.length) continue;
				const kind = /Body|Input/.test(m[1]!) ? "body" : "query";
				interfaceKeys.push({ file: rel, iface: m[1]!, kind, keys });
				for (const k of keys)
					if (!tokens.has(k))
						mismatches.push({
							class: kind === "query" ? "query-key-unknown-backend" : "body-key-unknown-backend",
							file: rel,
							line: src.slice(0, m.index).split("\n").length,
							method: "-",
							path: null,
							detail: `${kind} key "${k}" (${m[1]}) không xuất hiện trong backend source`,
						});
			}
			// Double unwrap: merGet already returns data; .data.data = bug.
			for (const m of src.matchAll(/\.data\.data\b/g))
				mismatches.push({
					class: "undefined-risk",
					file: rel,
					line: src.slice(0, m.index).split("\n").length,
					method: "-",
					path: null,
					detail: "response unwrap .data.data (client đã unwrap envelope một lần)",
				});
		}
	}

	return {
		interfaceKeys,
		backendRoutes: routes.length,
		backendModules: new Set(routes.map((r) => r.module)).size,
		openapiOps: oa.count,
		callSites: calls.length,
		resolved: calls.filter((c) => c.path !== null).length,
		matched,
		unresolved: calls.filter((c) => c.path === null).length,
		byKind,
		queryKeyFreq,
		mismatches,
		calls,
		routes,
	};
}

export function formatReport(r: InventoryReport): string {
	const lines: string[] = [];
	lines.push(
		`backend routes=${r.backendRoutes} modules=${r.backendModules} openapiOps=${r.openapiOps}`,
	);
	lines.push(
		`callSites=${r.callSites} resolved=${r.resolved} matched=${r.matched} unresolved=${r.unresolved}`,
	);
	lines.push(`byKind=${JSON.stringify(r.byKind)}`);
	const byClass: Record<string, number> = {};
	for (const m of r.mismatches) byClass[m.class] = (byClass[m.class] ?? 0) + 1;
	lines.push(`mismatches=${r.mismatches.length} byClass=${JSON.stringify(byClass)}`);
	lines.push(
		`interfaceKeys=${r.interfaceKeys.length} (${r.interfaceKeys.reduce((n, i) => n + i.keys.length, 0)} keys)`,
	);
	lines.push(
		`queryKeys=${Object.entries(r.queryKeyFreq)
			.sort((a, b) => b[1] - a[1])
			.map(([k, n]) => `${k}:${n}`)
			.join(" ")}`,
	);
	for (const m of r.mismatches)
		lines.push(
			`[${m.class}] ${m.file}:${m.line} ${m.method} /${m.path ?? "?"} — ${m.detail}${m.expected ? ` | expected: ${m.expected}` : ""}`,
		);
	return lines.join("\n");
}
