import { randomUUID } from "node:crypto";
import {
	ApiError,
	DEFAULT_ALERT_THRESHOLDS,
	DevConsoleDatabase,
	clearRequestTraces,
	getAuditContext,
	listRequestTraces,
	normalizeSearchText,
	requestTraceBufferStats,
	requestTraceInsights,
	requestTraceTotalSeen,
	routeRegistry,
	setAlertThresholds,
} from "@mer/backend-platform";
import type {
	AlertThresholds,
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

/** Restart defaults: short delay so the HTTP response flushes first,
 * then SIGTERM (Nest shutdown hooks + snapshot flush in main.ts);
 * Docker Compose prod runs the api with restart: unless-stopped, so
 * the container comes back on its own. Cooldown is single-flight
 * anti-double-click state in this process only. */
export const RESTART_DELAY_MS = 750;
export const RESTART_COOLDOWN_MS = 30_000;
const RESTART_HARD_EXIT_MS = 15_000;

export interface DevConsoleServiceOptions {
	/** Injectable for tests: must never kill the test process. */
	scheduleRestart?: (delayMs: number) => void;
	restartDelayMs?: number;
	restartCooldownMs?: number;
	/** Injectable kill-switch; defaults to DEV_CONSOLE_ALLOW_RESTART. */
	restartEnabled?: () => boolean;
	now?: () => number;
	/** Periodic retention cleanup (own DB only); tests disable it. */
	autoCleanup?: boolean;
	cleanupIntervalMs?: number;
	cleanupBatchLimit?: number;
}

/** Alert thresholds + trace retention, persisted as one singleton
 * in the own database (dev_console_settings, key alerts:v1). */
export interface AlertSettings extends AlertThresholds {
	retentionDays: number;
}

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
	...DEFAULT_ALERT_THRESHOLDS,
	enabled: { ...DEFAULT_ALERT_THRESHOLDS.enabled },
	retentionDays: 30,
};

const ALERT_SETTINGS_KEY = "alerts:v1";
export const CLEANUP_BATCH_LIMIT = 5_000;
const CLEANUP_INTERVAL_MS = 6 * 3_600_000;
const CLEANUP_MAX_BATCHES_PER_RUN = 10;

function restartEnabledFromEnv(): boolean {
	const raw = (process.env.DEV_CONSOLE_ALLOW_RESTART ?? "")
		.trim()
		.toLowerCase();
	return raw !== "false" && raw !== "0" && raw !== "no" && raw !== "off";
}

function scheduleProcessRestart(delayMs: number): void {
	const term = setTimeout(() => {
		try {
			process.kill(process.pid, "SIGTERM");
		} catch {
			process.exit(0);
		}
		// If shutdown hooks hang, still exit so Compose restarts us.
		const hard = setTimeout(() => process.exit(0), RESTART_HARD_EXIT_MS);
		hard.unref?.();
	}, delayMs);
	term.unref?.();
}

let cachedRoutes: RegisteredRoute[] | null = null;

function routes(): RegisteredRoute[] {
	if (!cachedRoutes) cachedRoutes = routeRegistry(process.cwd());
	return cachedRoutes;
}

export class DevConsoleService {
	private lastRestartRequestedAt: number | null = null;
	private alertSettingsCache: {
		settings: AlertSettings;
		source: "database" | "default";
	} | null = null;
	private cleanupRunning = false;
	private lastCleanupAt: number | null = null;
	private lastCleanupDeleted: number | null = null;

	constructor(
		private readonly database: DevConsoleDatabase = new DevConsoleDatabase(),
		private readonly auditStore?: AuditStore,
		private readonly options: DevConsoleServiceOptions = {},
	) {
		// Periodic retention cleanup: own database only, unref'd so
		// it never keeps the process (or a test) alive, single-flight
		// via cleanupRunning, failures are swallowed inside the run.
		if (this.database.configured && options.autoCleanup !== false) {
			const timer = setInterval(
				() => void this.runScheduledCleanup(),
				options.cleanupIntervalMs ?? CLEANUP_INTERVAL_MS,
			);
			timer.unref?.();
		}
	}

	/** Append-only audit (restart pattern): actor/IP/source/request
	 * id ride the ambient context; tenant scope is the reserved
	 * platform scope. A failed append must not block the action —
	 * the audit interceptor writes its generic mutation entry. */
	private appendAudit(input: {
		action: string;
		objectType: string;
		objectId: string;
		metadata?: Record<string, unknown>;
		before?: Record<string, unknown>;
		after?: Record<string, unknown>;
		actorId?: string;
	}) {
		try {
			const context = getAuditContext();
			this.auditStore?.append({
				tenantId: context?.tenantId ?? "platform",
				actorId: input.actorId ?? context?.actorId ?? "unknown",
				action: input.action,
				module: "dev-console",
				objectType: input.objectType,
				objectId: input.objectId,
				result: "allowed",
				metadata: input.metadata,
				before: input.before,
				after: input.after,
			});
		} catch {
			// Generic interceptor entry is the fallback.
		}
	}

	private restartCapability() {
		const now = this.options.now?.() ?? Date.now();
		const cooldownMs = this.options.restartCooldownMs ?? RESTART_COOLDOWN_MS;
		const elapsed =
			this.lastRestartRequestedAt === null
				? cooldownMs
				: now - this.lastRestartRequestedAt;
		return {
			allowed: (this.options.restartEnabled ?? restartEnabledFromEnv)(),
			cooldownMs,
			cooldownRemainingMs: Math.max(0, cooldownMs - elapsed),
			lastRequestedAt: this.lastRestartRequestedAt,
		};
	}

	/**
	 * Restart the API service (platform manage only, enforced by the
	 * route permission + SessionGuard; denied attempts are audited by
	 * the guard). Explicit {confirm:true} required, kill-switch via
	 * DEV_CONSOLE_ALLOW_RESTART=false, single-flight cooldown, audit
	 * append before scheduling, response returns before SIGTERM.
	 */
	requestRestart(input: unknown) {
		if (!isPlainObject(input) || input.confirm !== true) {
			throw new ApiError(
				"RESTART_CONFIRM_REQUIRED",
				'body must be {"confirm":true} to restart the API service',
				400,
			);
		}
		const extra = Object.keys(input).filter((key) => key !== "confirm");
		if (extra.length > 0) {
			throw new ApiError(
				"RESTART_CONFIRM_REQUIRED",
				`unexpected field(s): ${extra.join(", ")}`,
				400,
			);
		}
		const capability = this.restartCapability();
		if (!capability.allowed) {
			throw new ApiError(
				"RESTART_DISABLED",
				"service restart is disabled (DEV_CONSOLE_ALLOW_RESTART=false)",
				403,
			);
		}
		if (capability.cooldownRemainingMs > 0) {
			throw new ApiError(
				"RESTART_COOLDOWN",
				"a restart was already requested; wait for the cooldown",
				409,
				{
					retryAfterMs: capability.cooldownRemainingMs,
					retryAfterSeconds: Math.ceil(
						capability.cooldownRemainingMs / 1000,
					),
					lastRequestedAt: capability.lastRequestedAt,
				},
			);
		}
		const now = this.options.now?.() ?? Date.now();
		const delayMs = this.options.restartDelayMs ?? RESTART_DELAY_MS;
		this.lastRestartRequestedAt = now;
		this.appendAudit({
			action: "dev-console.restart",
			objectType: "api-service",
			objectId: "api",
			metadata: { delayMs, cooldownMs: capability.cooldownMs },
		});
		(this.options.scheduleRestart ?? scheduleProcessRestart)(delayMs);
		return {
			restarting: true,
			requestedAt: now,
			delayMs,
			cooldownMs: capability.cooldownMs,
			uptimeSeconds: Math.round(process.uptime()),
		};
	}

	async getStatus() {
		const all = routes();
		const memory = process.memoryUsage();
		const alertSettings = await this.loadAlertSettings();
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
			restart: this.restartCapability(),
			alertSettings: {
				source: alertSettings.source,
				settings: alertSettings.settings,
			},
			retention: {
				days: alertSettings.settings.retentionDays,
				lastCleanupAt: this.lastCleanupAt,
				lastDeleted: this.lastCleanupDeleted,
				batchLimit: this.cleanupBatchLimit(),
			},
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
		const alertSettings = await this.loadAlertSettings();
		return {
			...requestTraceInsights(now, alertSettings.settings),
			alertSettingsSource: alertSettings.source,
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

	// ── Alert settings + trace retention (own database) ────────────

	private cleanupBatchLimit(): number {
		return this.options.cleanupBatchLimit ?? CLEANUP_BATCH_LIMIT;
	}

	/**
	 * Cached alert settings. First load reads the own database;
	 * unavailable/corrupt stored value falls back to the defaults
	 * with source "default" (honest, alerts keep working). Every
	 * load also publishes the thresholds process-wide so the
	 * WebSocket stream alerts on the same numbers as REST insights.
	 */
	private async loadAlertSettings(force = false): Promise<{
		settings: AlertSettings;
		source: "database" | "default";
	}> {
		if (this.alertSettingsCache && !force) return this.alertSettingsCache;
		let loaded: { settings: AlertSettings; source: "database" | "default" } = {
			settings: structuredClone(DEFAULT_ALERT_SETTINGS),
			source: "default",
		};
		if (typeof this.database.getSetting === "function") {
			const value = await this.database.getSetting(ALERT_SETTINGS_KEY);
			if (value !== undefined && value !== null) {
				try {
					loaded = {
						settings: parseAlertSettings(value),
						source: "database",
					};
				} catch {
					// Corrupt stored row: defaults win, source says so.
				}
			}
		}
		this.alertSettingsCache = loaded;
		setAlertThresholds(loaded.settings);
		return loaded;
	}

	async getAlertSettings() {
		const loaded = await this.loadAlertSettings(true);
		return {
			settings: loaded.settings,
			source: loaded.source,
			defaults: structuredClone(DEFAULT_ALERT_SETTINGS),
		};
	}

	async replaceAlertSettings(input: unknown) {
		const settings = parseAlertSettings(input);
		return this.saveAlertSettings(settings, "replace");
	}

	async patchAlertSettings(input: unknown) {
		if (!isPlainObject(input)) {
			throw invalidAlertSettings("body must be an object");
		}
		const keys = Object.keys(input);
		if (keys.length === 0) {
			throw invalidAlertSettings("patch must change at least one field");
		}
		const current = (await this.loadAlertSettings()).settings;
		const merged = {
			...current,
			...input,
			enabled: isPlainObject(input.enabled)
				? { ...current.enabled, ...input.enabled }
				: (input.enabled ?? current.enabled),
		};
		const settings = parseAlertSettings(merged);
		return this.saveAlertSettings(settings, "patch");
	}

	private async saveAlertSettings(
		settings: AlertSettings,
		mode: "replace" | "patch",
	) {
		const before = (await this.loadAlertSettings()).settings;
		const ok =
			typeof this.database.setSetting === "function"
				? await this.database.setSetting(ALERT_SETTINGS_KEY, settings)
				: false;
		if (!ok) throw alertSettingsUnavailable();
		this.alertSettingsCache = { settings, source: "database" };
		setAlertThresholds(settings);
		this.appendAudit({
			action: "dev-console.alert-settings.update",
			objectType: "alert-settings",
			objectId: ALERT_SETTINGS_KEY,
			metadata: {
				mode,
				changedFields: changedAlertFields(before, settings),
			},
			before: { ...before, enabled: { ...before.enabled } },
			after: { ...settings, enabled: { ...settings.enabled } },
		});
		return { settings, source: "database" as const };
	}

	async resetAlertSettings() {
		const before = (await this.loadAlertSettings()).settings;
		const ok =
			typeof this.database.deleteSetting === "function"
				? await this.database.deleteSetting(ALERT_SETTINGS_KEY)
				: false;
		if (!ok) throw alertSettingsUnavailable();
		const settings = structuredClone(DEFAULT_ALERT_SETTINGS);
		this.alertSettingsCache = { settings, source: "default" };
		setAlertThresholds(settings);
		this.appendAudit({
			action: "dev-console.alert-settings.reset",
			objectType: "alert-settings",
			objectId: ALERT_SETTINGS_KEY,
			metadata: { changedFields: changedAlertFields(before, settings) },
			before: { ...before, enabled: { ...before.enabled } },
			after: { ...settings, enabled: { ...settings.enabled } },
		});
		return { settings, source: "default" as const, reset: true };
	}

	/**
	 * Retention cleanup of persisted traces. Dry-run only counts;
	 * a real run deletes ONE bounded batch (oldest first) and
	 * reports what remains — repeat to drain a backlog. Settings
	 * and collections are never touched.
	 */
	async cleanupTraces(input: unknown) {
		const parsed = parseCleanupInput(input);
		const retentionDays =
			parsed.retentionDays ??
			(await this.loadAlertSettings()).settings.retentionDays;
		const now = this.options.now?.() ?? Date.now();
		const cutoffAt = now - retentionDays * 86_400_000;
		const batchLimit = this.cleanupBatchLimit();
		if (parsed.dryRun) {
			const wouldDelete =
				typeof this.database.countTracesBefore === "function"
					? await this.database.countTracesBefore(cutoffAt)
					: null;
			if (wouldDelete === null) throw alertSettingsUnavailable();
			return {
				dryRun: true,
				retentionDays,
				cutoffAt,
				wouldDelete,
				deleted: 0,
				remaining: wouldDelete,
				batchLimit,
			};
		}
		if (this.cleanupRunning) {
			throw new ApiError(
				"CLEANUP_IN_PROGRESS",
				"a retention cleanup is already running",
				409,
			);
		}
		this.cleanupRunning = true;
		try {
			const result =
				typeof this.database.deleteTracesBefore === "function"
					? await this.database.deleteTracesBefore(cutoffAt, batchLimit)
					: null;
			if (result === null) throw alertSettingsUnavailable();
			this.lastCleanupAt = now;
			this.lastCleanupDeleted = result.deleted;
			this.appendAudit({
				action: "dev-console.traces-cleanup",
				objectType: "request-traces",
				objectId: "dev_console_request_traces",
				metadata: {
					dryRun: false,
					retentionDays,
					cutoffAt,
					deleted: result.deleted,
					remaining: result.remaining,
					batchLimit,
				},
			});
			return {
				dryRun: false,
				retentionDays,
				cutoffAt,
				wouldDelete: result.deleted + result.remaining,
				deleted: result.deleted,
				remaining: result.remaining,
				batchLimit,
			};
		} finally {
			this.cleanupRunning = false;
		}
	}

	/** Scheduled cleanup: bounded batches, never crashes the API. */
	private async runScheduledCleanup(): Promise<void> {
		if (this.cleanupRunning) return;
		this.cleanupRunning = true;
		try {
			const { settings } = await this.loadAlertSettings(true);
			const now = this.options.now?.() ?? Date.now();
			const cutoffAt = now - settings.retentionDays * 86_400_000;
			let deleted = 0;
			let remaining = 0;
			for (let batch = 0; batch < CLEANUP_MAX_BATCHES_PER_RUN; batch++) {
				const result = await this.database.deleteTracesBefore(
					cutoffAt,
					this.cleanupBatchLimit(),
				);
				if (result === null) return;
				deleted += result.deleted;
				remaining = result.remaining;
				if (result.deleted === 0 || remaining === 0) break;
			}
			this.lastCleanupAt = now;
			this.lastCleanupDeleted = deleted;
			if (deleted > 0) {
				this.appendAudit({
					action: "dev-console.traces-cleanup",
					objectType: "request-traces",
					objectId: "dev_console_request_traces",
					actorId: "system",
					metadata: {
						dryRun: false,
						auto: true,
						retentionDays: settings.retentionDays,
						cutoffAt,
						deleted,
						remaining,
					},
				});
			}
		} catch {
			// Telemetry cleanup must never break request handling.
		} finally {
			this.cleanupRunning = false;
		}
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

// ── Alert settings: strict validation ───────────────────────────────

const ALERT_NUMERIC_FIELDS = [
	"errorRateWarnPercent",
	"errorRateCriticalPercent",
	"p95WarnMs",
	"p95CriticalMs",
	"routeFailRatePercent",
	"trafficSpikeMultiplier",
	"minRequests",
	"retentionDays",
] as const;
const ALERT_ENABLED_FIELDS = [
	"errorRate",
	"latency",
	"failingRoute",
	"trafficSpike",
] as const;

function invalidAlertSettings(message: string): ApiError {
	return new ApiError("INVALID_ALERT_SETTINGS", message, 400);
}

function alertSettingsUnavailable(): ApiError {
	return new ApiError(
		"DEV_CONSOLE_DATABASE_UNAVAILABLE",
		"alert settings and trace retention need the dev-console own database (DEV_CONSOLE_DATABASE_URL)",
		503,
	);
}

function alertNumber(
	input: Record<string, unknown>,
	field: string,
	min: number,
	max: number,
	integer = false,
): number {
	const value = input[field];
	if (
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		value < min ||
		value > max ||
		(integer && !Number.isInteger(value))
	) {
		throw invalidAlertSettings(
			`${field} must be a${integer ? "n integer" : " number"} ${min}..${max}`,
		);
	}
	return value;
}

/**
 * Full singleton parse (PUT / stored row / merged PATCH). Unknown
 * or dangerous keys, non-finite/out-of-range numbers, string
 * numbers and warn >= critical are all rejected — nothing partial
 * ever reaches the database or the alert engine.
 */
function parseAlertSettings(input: unknown): AlertSettings {
	if (!isPlainObject(input)) {
		throw invalidAlertSettings("body must be an object");
	}
	const allowed = new Set<string>([...ALERT_NUMERIC_FIELDS, "enabled"]);
	for (const key of Object.keys(input)) {
		if (!allowed.has(key)) {
			throw invalidAlertSettings(`unexpected field: ${key}`);
		}
	}
	const settings: AlertSettings = {
		errorRateWarnPercent: alertNumber(input, "errorRateWarnPercent", 0.1, 100),
		errorRateCriticalPercent: alertNumber(
			input,
			"errorRateCriticalPercent",
			0.1,
			100,
		),
		p95WarnMs: alertNumber(input, "p95WarnMs", 1, 600_000),
		p95CriticalMs: alertNumber(input, "p95CriticalMs", 1, 600_000),
		routeFailRatePercent: alertNumber(input, "routeFailRatePercent", 0.1, 100),
		trafficSpikeMultiplier: alertNumber(
			input,
			"trafficSpikeMultiplier",
			1.1,
			100,
		),
		minRequests: alertNumber(input, "minRequests", 1, 10_000, true),
		retentionDays: alertNumber(input, "retentionDays", 1, 3_650, true),
		enabled: { ...DEFAULT_ALERT_SETTINGS.enabled },
	};
	if (settings.errorRateWarnPercent >= settings.errorRateCriticalPercent) {
		throw invalidAlertSettings(
			"errorRateWarnPercent must be < errorRateCriticalPercent",
		);
	}
	if (settings.p95WarnMs >= settings.p95CriticalMs) {
		throw invalidAlertSettings("p95WarnMs must be < p95CriticalMs");
	}
	if (input.enabled !== undefined) {
		if (!isPlainObject(input.enabled)) {
			throw invalidAlertSettings("enabled must be an object");
		}
		for (const [key, value] of Object.entries(input.enabled)) {
			if (!(ALERT_ENABLED_FIELDS as readonly string[]).includes(key)) {
				throw invalidAlertSettings(`unexpected enabled field: ${key}`);
			}
			if (typeof value !== "boolean") {
				throw invalidAlertSettings(`enabled.${key} must be a boolean`);
			}
			settings.enabled[key as (typeof ALERT_ENABLED_FIELDS)[number]] = value;
		}
	}
	return settings;
}

function changedAlertFields(
	before: AlertSettings,
	after: AlertSettings,
): string[] {
	const changed: string[] = [];
	for (const field of ALERT_NUMERIC_FIELDS) {
		if (before[field] !== after[field]) changed.push(field);
	}
	for (const field of ALERT_ENABLED_FIELDS) {
		if (before.enabled[field] !== after.enabled[field]) {
			changed.push(`enabled.${field}`);
		}
	}
	return changed;
}

function parseCleanupInput(input: unknown): {
	dryRun: boolean;
	retentionDays?: number;
} {
	if (!isPlainObject(input)) {
		throw new ApiError("INVALID_CLEANUP", "body must be an object", 400);
	}
	for (const key of Object.keys(input)) {
		if (key !== "dryRun" && key !== "retentionDays") {
			throw new ApiError("INVALID_CLEANUP", `unexpected field: ${key}`, 400);
		}
	}
	if (typeof input.dryRun !== "boolean") {
		throw new ApiError(
			"INVALID_CLEANUP",
			"dryRun must be a boolean (true counts only, false deletes)",
			400,
		);
	}
	let retentionDays: number | undefined;
	if (input.retentionDays !== undefined) {
		if (
			typeof input.retentionDays !== "number" ||
			!Number.isInteger(input.retentionDays) ||
			input.retentionDays < 1 ||
			input.retentionDays > 3_650
		) {
			throw new ApiError(
				"INVALID_CLEANUP",
				"retentionDays must be an integer 1..3650",
				400,
			);
		}
		retentionDays = input.retentionDays;
	}
	return { dryRun: input.dryRun, retentionDays };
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
