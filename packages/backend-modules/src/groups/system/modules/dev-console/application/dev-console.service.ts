import { randomUUID } from "node:crypto";
import {
	ApiError,
	DevConsoleDatabase,
	clearRequestTraces,
	listRequestTraces,
	normalizeSearchText,
	requestTraceBufferStats,
	requestTraceInsights,
	requestTraceTotalSeen,
	routeRegistry,
} from "@mer/backend-platform";
import type {
	AuditStore,
	RegisteredRoute,
	RequestTraceEntry,
} from "@mer/backend-platform";

/**
 * Dev Console (platform operator surface): one server screen for the
 * backend developer — server status, the full REST route inventory
 * to test against, and the live request tail showing traffic passing
 * through the API. Read-mostly; the only write is clearing the
 * in-process trace buffer. Durable history stays in audit-activity.
 */

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const STATUS_CLASSES = ["2xx", "3xx", "4xx", "5xx"] as const;

let cachedRoutes: RegisteredRoute[] | null = null;

function routes(): RegisteredRoute[] {
	if (!cachedRoutes) cachedRoutes = routeRegistry(process.cwd());
	return cachedRoutes;
}

export class DevConsoleService {
	constructor(
		private readonly database: DevConsoleDatabase = new DevConsoleDatabase(),
		private readonly auditStore?: AuditStore,
	) {}

	async getStatus() {
		const all = routes();
		const memory = process.memoryUsage();
		return {
			status: "ok",
			environment: process.env.NODE_ENV ?? "development",
			nodeVersion: process.version,
			uptimeSeconds: Math.round(process.uptime()),
			startedAt: Date.now() - Math.round(process.uptime() * 1000),
			memoryMb: {
				rss: Math.round(memory.rss / 1_048_576),
				heapUsed: Math.round(memory.heapUsed / 1_048_576),
				heapTotal: Math.round(memory.heapTotal / 1_048_576),
			},
			memory: {
				rssMb: Math.round(memory.rss / 1_048_576),
				heapUsedMb: Math.round(memory.heapUsed / 1_048_576),
				heapTotalMb: Math.round(memory.heapTotal / 1_048_576),
			},
			traceBuffer: requestTraceBufferStats(),
			eventLoopLagMs: await measureEventLoopLagMs(),
			routeCount: all.length,
			moduleCount: new Set(all.map((route) => route.module)).size,
			requestsSeen: requestTraceTotalSeen(),
			openApiPath: "/api/v1/platform/dev-console/routes",
			healthPath: "/api/v1/health",
			streamPath: "/api/v1/platform/dev-console/stream",
			database: await this.database.status(),
		};
	}

	listModules() {
		const counts = new Map<string, number>();
		for (const route of routes()) {
			counts.set(route.module, (counts.get(route.module) ?? 0) + 1);
		}
		return [...counts.entries()]
			.map(([module, routeCount]) => ({ module, routeCount }))
			.sort((a, b) => a.module.localeCompare(b.module));
	}

	listRoutes(input: {
		search?: string;
		method?: string;
		module?: string;
		page?: string;
		pageSize?: string;
	} = {}) {
		const method = assertMethod(input.method);
		const page = assertPositiveInt(input.page, "page", 1, 10_000);
		const pageSize = assertPositiveInt(input.pageSize, "pageSize", 50, 500);
		const search = input.search
			? normalizeSearchText(input.search)
			: undefined;
		const matched = routes().filter((route) => {
			if (method && route.method !== method) return false;
			if (input.module && route.module !== input.module) return false;
			if (
				search &&
				!normalizeSearchText(
					`${route.method} ${route.path} ${route.module} ${route.permission ?? ""}`,
				).includes(search)
			)
				return false;
			return true;
		});
		const start = (page - 1) * pageSize;
		return {
			items: matched.slice(start, start + pageSize).map((route) => ({
				module: route.module,
				method: route.method,
				path: `/api/v1/${route.path}`,
				permission: route.permission,
				publicRoute: route.publicRoute,
				pathParams: route.declaredPathParams,
				queryParams: route.queryParams,
				hasBody: route.hasBody,
				file: route.file,
			})),
			total: matched.length,
			page,
			pageSize,
			totalPages: Math.max(1, Math.ceil(matched.length / pageSize)),
		};
	}

	listRequests(input: {
		limit?: string;
		method?: string;
		statusClass?: string;
		search?: string;
	} = {}) {
		const method = assertMethod(input.method);
		if (
			input.statusClass &&
			!(STATUS_CLASSES as readonly string[]).includes(input.statusClass)
		) {
			throw new ApiError(
				"INVALID_STATUS_CLASS",
				`statusClass must be one of ${STATUS_CLASSES.join("|")}`,
				400,
			);
		}
		const limit = assertPositiveInt(input.limit, "limit", 100, 500);
		return listRequestTraces({
			limit,
			method,
			statusClass: input.statusClass,
			search: input.search,
		});
	}

	/**
	 * Smart insights: the live rollups plus a bounded history window
	 * (own DB when configured, ring buffer otherwise — `source` says
	 * which), per-route health percentiles, and REST diagnostics
	 * (error clusters, unused/public routes, CRUD coverage, slow
	 * regressions). Same route as before; payload only grows.
	 */
	async getInsights(
		input: { windowHours?: string; granularity?: string } = {},
	) {
		const windowHours = assertPositiveInt(
			input.windowHours,
			"windowHours",
			24,
			168,
			"INVALID_WINDOW_HOURS",
		);
		let granularity = assertGranularity(input.granularity, windowHours);
		// Clamp granularity so the bucket count stays bounded.
		while (windowHours * 3_600_000 / GRANULARITY_MS[granularity] > MAX_BUCKETS) {
			granularity = granularity === "minute" ? "hour" : "day";
		}
		const now = Date.now();
		const fromMs = now - windowHours * 3_600_000;
		const fromDb = await this.database.listTraces({
			fromMs,
			toMs: now,
			limit: MAX_HISTORY_ROWS,
		});
		const source = fromDb ? "database" : "memory";
		const traces = (
			fromDb ?? listRequestTraces({ limit: 500 }).items
		)
			.filter((entry) => entry.at >= fromMs && entry.at <= now)
			.sort((a, b) => a.at - b.at);
		return {
			...requestTraceInsights(now),
			windowHours,
			granularity,
			source,
			generatedAt: now,
			sampleSize: traces.length,
			history: historyBuckets(traces, fromMs, now, granularity),
			routeHealth: routeHealth(traces),
			diagnostics: diagnostics(traces, routes(), fromMs, now),
		};
	}

	exportRequests(format: string) {
		if (format !== "csv" && format !== "json") {
			throw new ApiError("invalid_format", "format must be csv or json", 400);
		}
		const { items } = listRequestTraces({ limit: 500 });
		if (format === "json") return { format, content: JSON.stringify(items) };
		const header = "at,requestId,method,path,module,status,durationMs";
		const rows = items.map((item) =>
			[
				new Date(item.at).toISOString(),
				item.requestId,
				item.method,
				item.path,
				item.module ?? "",
				item.status,
				item.durationMs,
			].join(","),
		);
		return { format, content: [header, ...rows].join("\n") };
	}

	// ── Saved collections (own database, dev_console_settings) ──────

	async listCollections() {
		const collections = await this.readCollections();
		return { items: collections, total: collections.length };
	}

	async getCollection(id: string) {
		const collections = await this.readCollections();
		const found = collections.find((item) => item.id === id);
		if (!found) throw collectionNotFound();
		return found;
	}

	async createCollection(input: unknown) {
		const parsed = parseCollectionInput(input);
		const collections = await this.readCollections();
		if (collections.length >= MAX_COLLECTIONS) {
			throw new ApiError(
				"COLLECTION_LIMIT",
				`at most ${MAX_COLLECTIONS} collections`,
				400,
			);
		}
		const now = new Date().toISOString();
		const created: SavedCollection = {
			id: randomUUID(),
			...parsed,
			createdAt: now,
			updatedAt: now,
		};
		await this.writeCollections([...collections, created]);
		return created;
	}

	async replaceCollection(id: string, input: unknown) {
		const parsed = parseCollectionInput(input);
		const collections = await this.readCollections();
		const index = collections.findIndex((item) => item.id === id);
		if (index < 0) throw collectionNotFound();
		const updated: SavedCollection = {
			...collections[index]!,
			...parsed,
			updatedAt: new Date().toISOString(),
		};
		collections[index] = updated;
		await this.writeCollections(collections);
		return updated;
	}

	async patchCollection(id: string, input: unknown) {
		if (!isPlainObject(input)) throw invalidCollection("body must be an object");
		assertNoDangerousKeys(input);
		const collections = await this.readCollections();
		const index = collections.findIndex((item) => item.id === id);
		if (index < 0) throw collectionNotFound();
		const current = collections[index]!;
		const parsed = parseCollectionInput({
			name: input.name ?? current.name,
			requests: input.requests ?? current.requests,
		});
		const updated: SavedCollection = {
			...current,
			...parsed,
			updatedAt: new Date().toISOString(),
		};
		collections[index] = updated;
		await this.writeCollections(collections);
		return updated;
	}

	async deleteCollection(id: string) {
		const collections = await this.readCollections();
		const next = collections.filter((item) => item.id !== id);
		if (next.length === collections.length) throw collectionNotFound();
		await this.writeCollections(next);
		return { deleted: true, id };
	}

	private async readCollections(): Promise<SavedCollection[]> {
		const value = await this.database.getSetting(COLLECTIONS_KEY);
		if (value === undefined) throw collectionsUnavailable();
		if (value === null) return [];
		if (!Array.isArray(value)) throw collectionsUnavailable();
		return value as SavedCollection[];
	}

	private async writeCollections(collections: SavedCollection[]) {
		const ok = await this.database.setSetting(COLLECTIONS_KEY, collections);
		if (!ok) throw collectionsUnavailable();
	}

	/**
	 * Audit trail for the console. The audit store is tenant-scoped
	 * by design, so a platform operator must name the org — there is
	 * no honest cross-tenant read. Only safe fields leave the store:
	 * changed field names, never before/after values or metadata.
	 */
	listAudit(input: {
		orgId?: string;
		module?: string;
		action?: string;
		from?: string;
		to?: string;
		requestId?: string;
		limit?: string;
	} = {}) {
		if (!this.auditStore) {
			throw new ApiError(
				"AUDIT_UNAVAILABLE",
				"audit store is not wired in this process",
				503,
			);
		}
		const orgId = (input.orgId ?? "").trim();
		if (!UUID_PATTERN.test(orgId)) {
			throw new ApiError(
				"INVALID_ORG_ID",
				"orgId query parameter (UUID) is required: audit logs are tenant-scoped",
				400,
			);
		}
		const limit = parseAuditLimit(input.limit);
		const from = parseAuditDate(input.from, "from");
		const to = parseAuditDate(input.to, "to");
		if (from !== undefined && to !== undefined && from > to) {
			throw new ApiError("INVALID_AUDIT_RANGE", "from must be <= to", 400);
		}
		const module = boundedFilter(input.module, "module");
		const action = boundedFilter(input.action, "action");
		const requestId = boundedFilter(input.requestId, "requestId");
		const filter = { module, action, from, to };
		const matched = [];
		let total = 0;
		for (let page = 1; page <= 25; page++) {
			const result = this.auditStore.query(orgId, filter, {
				page,
				pageSize: 200,
			});
			total = result.total;
			for (const event of result.items) {
				if (requestId && event.requestId !== requestId) continue;
				matched.push(event);
				if (matched.length >= limit) break;
			}
			if (
				matched.length >= limit ||
				result.items.length === 0 ||
				page >= result.totalPages
			)
				break;
		}
		const traces = requestId
			? listRequestTraces({ limit: 500, search: requestId }).items.filter(
					(entry) => entry.requestId === requestId,
				)
			: [];
		return {
			orgId,
			total,
			items: matched.map((event) => ({
				id: event.id,
				timestamp: event.timestamp,
				actorId: event.actorId,
				actorName: event.actorName ?? null,
				action: event.action,
				module: event.module ?? null,
				objectType: event.objectType,
				objectId: event.objectId,
				objectName: event.objectName ?? null,
				source: event.source ?? null,
				result: event.result ?? null,
				requestId: event.requestId ?? null,
				changedFields: event.changes.map((change) => change.field),
			})),
			trace: traces[0] ?? null,
		};
	}

	clearRequests() {
		return { cleared: clearRequestTraces() };
	}
}

/**
 * Real event-loop lag: schedule a 0ms timer and measure how late it
 * fires. Bounded by construction (one timer, no sampling loop).
 */
function measureEventLoopLagMs(): Promise<number> {
	const startedAt = Date.now();
	return new Promise((resolve) =>
		setTimeout(() => resolve(Math.max(0, Date.now() - startedAt)), 0),
	);
}

function assertMethod(value: string | undefined): string | undefined {
	if (value === undefined || value === "") return undefined;
	const method = value.toUpperCase();
	if (!(METHODS as readonly string[]).includes(method)) {
		throw new ApiError(
			"INVALID_METHOD",
			`method must be one of ${METHODS.join("|")}`,
			400,
		);
	}
	return method;
}

function assertPositiveInt(
	value: string | undefined,
	field: string,
	fallback: number,
	max: number,
	code = "INVALID_PAGINATION",
): number {
	if (value === undefined || value === "") return fallback;
	const parsed = Number(value);
	if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
		throw new ApiError(code, `${field} must be an integer 1..${max}`, 400);
	}
	return parsed;
}

const GRANULARITIES = ["minute", "hour", "day"] as const;
type Granularity = (typeof GRANULARITIES)[number];
const GRANULARITY_MS: Record<Granularity, number> = {
	minute: 60_000,
	hour: 3_600_000,
	day: 86_400_000,
};
const MAX_BUCKETS = 372;
const MAX_HISTORY_ROWS = 5_000;
const MIN_REGRESSION_SAMPLES = 5;

function assertGranularity(
	value: string | undefined,
	windowHours: number,
): Granularity {
	if (value === undefined || value === "") {
		return windowHours <= 2 ? "minute" : windowHours <= 72 ? "hour" : "day";
	}
	const granularity = value.toLowerCase();
	if (!(GRANULARITIES as readonly string[]).includes(granularity)) {
		throw new ApiError(
			"INVALID_GRANULARITY",
			`granularity must be one of ${GRANULARITIES.join("|")}`,
			400,
		);
	}
	return granularity as Granularity;
}

function percentileMs(rows: RequestTraceEntry[], ratio: number): number {
	if (rows.length === 0) return 0;
	const sorted = rows.map((row) => row.durationMs).sort((a, b) => a - b);
	const value =
		sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))] ?? 0;
	return Math.round(value * 10) / 10;
}

function errorRate(rows: RequestTraceEntry[]): number {
	if (rows.length === 0) return 0;
	const errors = rows.filter((row) => row.status >= 400).length;
	return Math.round((errors / rows.length) * 1000) / 10;
}

function historyBuckets(
	traces: RequestTraceEntry[],
	fromMs: number,
	now: number,
	granularity: Granularity,
) {
	const size = GRANULARITY_MS[granularity];
	const start = Math.floor(fromMs / size) * size;
	const buckets = [];
	for (let at = start; at <= now; at += size) {
		const rows = traces.filter((entry) => entry.at >= at && entry.at < at + size);
		buckets.push({
			bucketStart: at,
			total: rows.length,
			errors: rows.filter((row) => row.status >= 400).length,
			avgMs:
				rows.length === 0
					? 0
					: Math.round(
							(rows.reduce((sum, row) => sum + row.durationMs, 0) /
								rows.length) *
								10,
						) / 10,
			p95Ms: percentileMs(rows, 0.95),
		});
	}
	return buckets;
}

function groupByRoute(traces: RequestTraceEntry[]) {
	const groups = new Map<string, RequestTraceEntry[]>();
	for (const entry of traces) {
		const key = `${entry.method} ${entry.path}`;
		groups.set(key, [...(groups.get(key) ?? []), entry]);
	}
	return groups;
}

function routeHealth(traces: RequestTraceEntry[]) {
	return [...groupByRoute(traces).values()]
		.map((rows) => {
			const last = rows[rows.length - 1]!;
			return {
				method: last.method,
				path: last.path,
				module: last.module ?? null,
				count: rows.length,
				errors: rows.filter((row) => row.status >= 400).length,
				errorRatePercent: errorRate(rows),
				p50Ms: percentileMs(rows, 0.5),
				p95Ms: percentileMs(rows, 0.95),
				p99Ms: percentileMs(rows, 0.99),
				lastStatus: last.status,
				lastAt: last.at,
			};
		})
		.sort(
			(a, b) =>
				b.errorRatePercent - a.errorRatePercent ||
				b.p95Ms - a.p95Ms ||
				b.count - a.count,
		)
		.slice(0, 20);
}

function routeMatchesTrace(route: RegisteredRoute, entry: RequestTraceEntry) {
	if (route.method !== entry.method) return false;
	const actual = entry.path.replace(/^\/api\/v1\//, "").split("/");
	const declared = route.path.split("/");
	if (actual.length !== declared.length) return false;
	return declared.every(
		(segment, index) => segment.startsWith(":") || segment === actual[index],
	);
}

function diagnostics(
	traces: RequestTraceEntry[],
	registered: RegisteredRoute[],
	fromMs: number,
	now: number,
) {
	const clusters = new Map<string, RequestTraceEntry[]>();
	for (const entry of traces.filter((row) => row.status >= 400)) {
		const key = `${entry.method} ${entry.path} ${entry.status}`;
		clusters.set(key, [...(clusters.get(key) ?? []), entry]);
	}
	const errorClusters = [...clusters.values()]
		.map((rows) => {
			const last = rows[rows.length - 1]!;
			return {
				method: last.method,
				path: last.path,
				status: last.status,
				count: rows.length,
				lastAt: last.at,
			};
		})
		.sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
		.slice(0, 10);

	// Index registered routes so unused-route matching stays cheap:
	// candidates share method, segment count and first segment.
	const index = new Map<string, RegisteredRoute[]>();
	for (const route of registered) {
		const segments = route.path.split("/");
		const key = `${route.method}|${segments.length}|${segments[0] ?? ""}`;
		index.set(key, [...(index.get(key) ?? []), route]);
	}
	const called = new Set<RegisteredRoute>();
	for (const entry of traces) {
		const segments = entry.path.replace(/^\/api\/v1\//, "").split("/");
		const candidates =
			index.get(`${entry.method}|${segments.length}|${segments[0] ?? ""}`) ?? [];
		for (const route of candidates) {
			if (!called.has(route) && routeMatchesTrace(route, entry)) {
				called.add(route);
			}
		}
	}
	const unused = registered.filter((route) => !called.has(route));
	const publicRoutes = registered.filter((route) => route.publicRoute);
	const sample = (list: RegisteredRoute[]) =>
		list.slice(0, 10).map((route) => ({
			method: route.method,
			path: `/api/v1/${route.path}`,
			module: route.module,
		}));

	const byModule = new Map<string, Set<string>>();
	for (const route of registered) {
		const methods = byModule.get(route.module) ?? new Set<string>();
		methods.add(route.method);
		byModule.set(route.module, methods);
	}
	const crudCoverage = [...byModule.entries()]
		.map(([module, methods]) => ({
			module,
			present: METHODS.filter((method) => methods.has(method)),
			missing: METHODS.filter((method) => !methods.has(method)),
		}))
		.sort(
			(a, b) =>
				b.missing.length - a.missing.length ||
				a.module.localeCompare(b.module),
		);

	const midpoint = fromMs + (now - fromMs) / 2;
	const slowRegressions = [...groupByRoute(traces).values()]
		.flatMap((rows) => {
			const previous = rows.filter((row) => row.at < midpoint);
			const recent = rows.filter((row) => row.at >= midpoint);
			if (
				previous.length < MIN_REGRESSION_SAMPLES ||
				recent.length < MIN_REGRESSION_SAMPLES
			)
				return [];
			const previousP95Ms = percentileMs(previous, 0.95);
			const recentP95Ms = percentileMs(recent, 0.95);
			if (previousP95Ms <= 0 || recentP95Ms - previousP95Ms < 50) return [];
			const deltaPercent =
				Math.round(((recentP95Ms - previousP95Ms) / previousP95Ms) * 1000) /
				10;
			if (deltaPercent < 25) return [];
			const last = rows[rows.length - 1]!;
			return [
				{
					method: last.method,
					path: last.path,
					previousP95Ms,
					recentP95Ms,
					deltaPercent,
					previousCount: previous.length,
					recentCount: recent.length,
				},
			];
		})
		.sort((a, b) => b.deltaPercent - a.deltaPercent)
		.slice(0, 10);

	// Registry hygiene: exact method+path duplicates (ambiguous
	// routing) and non-public routes with no declared permission
	// (authorization may rely on defaults — worth a dev's eye).
	const byMethodPath = new Map<string, RegisteredRoute[]>();
	for (const route of registered) {
		const key = `${route.method} ${route.path}`;
		byMethodPath.set(key, [...(byMethodPath.get(key) ?? []), route]);
	}
	const duplicates = [...byMethodPath.values()].filter(
		(list) => list.length > 1,
	);
	const permissionless = registered.filter(
		(route) => !route.publicRoute && !route.permission,
	);
	const routesByMethod: Record<string, number> = Object.fromEntries(
		METHODS.map((method) => [method, 0]),
	);
	for (const route of registered) {
		routesByMethod[route.method] = (routesByMethod[route.method] ?? 0) + 1;
	}

	const classes: Record<string, number> = Object.fromEntries(
		STATUS_CLASSES.map((cls) => [cls, 0]),
	);
	const byStatus = new Map<number, number>();
	for (const entry of traces) {
		const cls = `${Math.floor(entry.status / 100)}xx`;
		classes[cls] = (classes[cls] ?? 0) + 1;
		byStatus.set(entry.status, (byStatus.get(entry.status) ?? 0) + 1);
	}
	const statusFacets = {
		classes,
		topStatuses: [...byStatus.entries()]
			.map(([status, count]) => ({ status, count }))
			.sort((a, b) => b.count - a.count || a.status - b.status)
			.slice(0, 10),
	};

	return {
		errorClusters,
		unusedRoutes: { count: unused.length, sample: sample(unused) },
		publicRoutes: { count: publicRoutes.length, sample: sample(publicRoutes) },
		duplicateRoutes: {
			count: duplicates.length,
			sample: duplicates.slice(0, 10).map((list) => ({
				method: list[0]!.method,
				path: `/api/v1/${list[0]!.path}`,
				count: list.length,
				modules: [...new Set(list.map((route) => route.module))],
			})),
		},
		permissionlessRoutes: {
			count: permissionless.length,
			sample: sample(permissionless),
		},
		routesByMethod,
		statusFacets,
		crudCoverage,
		slowRegressions,
	};
}

// ── Saved collections: types + strict validation ────────────────────

const COLLECTIONS_KEY = "collections:v1";
const MAX_COLLECTIONS = 100;
const MAX_REQUESTS_PER_COLLECTION = 50;
const MAX_BODY_BYTES = 16_384;
const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_KEY_PATTERN =
	/(authorization|password|passwd|secret|token|api[-_]?key|cookie|credential)/i;
const SECRET_VALUE_PATTERN = /(bearer\s+\S+|basic\s+[a-z0-9+/=]{8,})/i;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export interface SavedCollectionRequest {
	name: string;
	method: string;
	path: string;
	query: string;
	body: unknown;
	expectedStatus: number | null;
	pathValues: Record<string, string>;
}

export interface SavedCollection {
	id: string;
	name: string;
	requests: SavedCollectionRequest[];
	createdAt: string;
	updatedAt: string;
}

function invalidCollection(message: string): ApiError {
	return new ApiError("INVALID_COLLECTION", message, 400);
}

function collectionNotFound(): ApiError {
	return new ApiError("COLLECTION_NOT_FOUND", "collection not found", 404);
}

function collectionsUnavailable(): ApiError {
	return new ApiError(
		"DEV_CONSOLE_DATABASE_UNAVAILABLE",
		"saved collections need the dev-console own database (DEV_CONSOLE_DATABASE_URL)",
		503,
	);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertNoDangerousKeys(value: unknown, depth = 0): void {
	if (depth > 8) throw invalidCollection("payload nested too deep");
	if (Array.isArray(value)) {
		for (const item of value) assertNoDangerousKeys(item, depth + 1);
		return;
	}
	if (!isPlainObject(value)) return;
	for (const [key, child] of Object.entries(value)) {
		if (DANGEROUS_KEYS.has(key)) {
			throw invalidCollection(`key ${key} is not allowed`);
		}
		assertNoDangerousKeys(child, depth + 1);
	}
}

/** Reject secrets anywhere in a saved query/body: collections are
 * shared dev artifacts, tokens must never persist in them. */
function assertNoSecrets(value: unknown, where: string, depth = 0): void {
	if (depth > 8) throw invalidCollection(`${where} nested too deep`);
	if (typeof value === "string") {
		if (SECRET_VALUE_PATTERN.test(value)) {
			throw invalidCollection(`${where} must not contain credentials`);
		}
		return;
	}
	if (Array.isArray(value)) {
		for (const item of value) assertNoSecrets(item, where, depth + 1);
		return;
	}
	if (!isPlainObject(value)) return;
	for (const [key, child] of Object.entries(value)) {
		if (SECRET_KEY_PATTERN.test(key)) {
			throw invalidCollection(`${where} must not contain ${key}`);
		}
		assertNoSecrets(child, where, depth + 1);
	}
}

function parseCollectionInput(input: unknown): {
	name: string;
	requests: SavedCollectionRequest[];
} {
	if (!isPlainObject(input)) throw invalidCollection("body must be an object");
	assertNoDangerousKeys(input);
	const name = typeof input.name === "string" ? input.name.trim() : "";
	if (name.length < 1 || name.length > 120) {
		throw invalidCollection("name must be 1..120 characters");
	}
	const rawRequests = input.requests ?? [];
	if (!Array.isArray(rawRequests)) {
		throw invalidCollection("requests must be an array");
	}
	if (rawRequests.length > MAX_REQUESTS_PER_COLLECTION) {
		throw invalidCollection(
			`at most ${MAX_REQUESTS_PER_COLLECTION} requests per collection`,
		);
	}
	return { name, requests: rawRequests.map(parseSavedRequest) };
}

function parseSavedRequest(raw: unknown): SavedCollectionRequest {
	if (!isPlainObject(raw)) throw invalidCollection("request must be an object");
	const method =
		typeof raw.method === "string" ? raw.method.toUpperCase() : "";
	if (!(METHODS as readonly string[]).includes(method)) {
		throw invalidCollection(`method must be one of ${METHODS.join("|")}`);
	}
	const path = typeof raw.path === "string" ? raw.path.trim() : "";
	if (!path.startsWith("/") || path.length > 512 || /\s/.test(path)) {
		throw invalidCollection("path must start with / and contain no spaces");
	}
	const query = raw.query === undefined ? "" : raw.query;
	if (typeof query !== "string" || query.length > 2_048) {
		throw invalidCollection("query must be a string up to 2048 characters");
	}
	if (SECRET_KEY_PATTERN.test(query)) {
		throw invalidCollection("query must not contain credentials");
	}
	assertNoSecrets(query, "query");
	const body = raw.body === undefined ? null : raw.body;
	if (JSON.stringify(body ?? null).length > MAX_BODY_BYTES) {
		throw invalidCollection(`body must be at most ${MAX_BODY_BYTES} bytes`);
	}
	assertNoSecrets(body, "body");
	let expectedStatus: number | null = null;
	if (raw.expectedStatus !== undefined && raw.expectedStatus !== null) {
		if (
			!Number.isInteger(raw.expectedStatus) ||
			(raw.expectedStatus as number) < 100 ||
			(raw.expectedStatus as number) > 599
		) {
			throw invalidCollection("expectedStatus must be an integer 100..599");
		}
		expectedStatus = raw.expectedStatus as number;
	}
	const pathValues: Record<string, string> = {};
	if (raw.pathValues !== undefined) {
		if (!isPlainObject(raw.pathValues)) {
			throw invalidCollection("pathValues must be an object");
		}
		for (const [key, value] of Object.entries(raw.pathValues)) {
			if (typeof value !== "string" || value.length > 256) {
				throw invalidCollection("pathValues values must be short strings");
			}
			pathValues[key] = value;
		}
	}
	const name =
		typeof raw.name === "string" && raw.name.trim()
			? raw.name.trim().slice(0, 120)
			: `${method} ${path}`;
	return { name, method, path, query, body, expectedStatus, pathValues };
}

function parseAuditLimit(value: string | undefined): number {
	if (value === undefined || value === "") return 50;
	const parsed = Number(value);
	if (!Number.isInteger(parsed) || parsed < 1) {
		throw new ApiError("INVALID_LIMIT", "limit must be a positive integer", 400);
	}
	return Math.min(parsed, 200);
}

function parseAuditDate(
	value: string | undefined,
	field: string,
): number | undefined {
	if (value === undefined || value === "") return undefined;
	const parsed = Date.parse(value);
	if (Number.isNaN(parsed)) {
		throw new ApiError(
			"INVALID_AUDIT_DATE",
			`${field} must be a valid date/time`,
			400,
		);
	}
	return parsed;
}

function boundedFilter(
	value: string | undefined,
	field: string,
): string | undefined {
	if (value === undefined) return undefined;
	const trimmed = value.trim();
	if (!trimmed) return undefined;
	if (trimmed.length > 200) {
		throw new ApiError("INVALID_AUDIT_FILTER", `${field} is too long`, 400);
	}
	return trimmed;
}
