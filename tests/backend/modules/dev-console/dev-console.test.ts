import assert from "node:assert/strict";
import test from "node:test";
import {
	clearRequestTraces,
	recordRequestTrace,
} from "../../../../packages/backend-platform/src/observability/request-trace";
import { DevConsoleService } from "../../../../packages/backend-modules/src/groups/system/modules/dev-console/application/dev-console.service";
import { DevConsoleDatabase } from "../../../../packages/backend-platform/src/observability/dev-console-db";

/**
 * Dev Console: server status, REST route inventory, live request
 * tail with stats — the developer's one server screen.
 */

test("dev console status + modules + route inventory search", async () => {
	const service = new DevConsoleService();
	const status = await service.getStatus();
	assert.equal(status.status, "ok");
	assert.ok(status.routeCount > 1000, `routes=${status.routeCount}`);
	assert.ok(status.moduleCount > 50, `modules=${status.moduleCount}`);
	const modules = service.listModules();
	assert.ok(modules.some((m) => m.module === "platform-admin"));
	const found = service.listRoutes({ search: "dev-console", pageSize: "50" });
	assert.ok(found.total >= 5, `total=${found.total}`);
	assert.ok(
		found.items.every((route) => route.path.startsWith("/api/v1/platform/dev-console")),
	);
	const gets = service.listRoutes({ method: "get", module: "catalog-inventory" });
	assert.ok(gets.items.every((route) => route.method === "GET"));
});

test("dev console request tail: record, filter, stats, clear", () => {
	clearRequestTraces();
	const service = new DevConsoleService();
	recordRequestTrace({
		at: Date.now(),
		requestId: "req-1",
		method: "GET",
		path: "/api/v1/orgs/x/inventory/movements",
		module: "catalog-inventory",
		status: 200,
		durationMs: 12,
	});
	recordRequestTrace({
		at: Date.now(),
		requestId: "req-2",
		method: "POST",
		path: "/api/v1/orgs/x/inventory/receipts",
		module: "catalog-inventory",
		status: 500,
		durationMs: 90,
	});
	const all = service.listRequests({});
	assert.equal(all.items.length, 2);
	assert.equal(all.items[0]?.requestId, "req-2");
	assert.equal(all.stats.errors, 1);
	assert.equal(all.stats.errorRatePercent, 50);
	const errors = service.listRequests({ statusClass: "5xx" });
	assert.equal(errors.items.length, 1);
	assert.deepEqual(service.clearRequests(), { cleared: 2 });
	assert.equal(service.listRequests({}).items.length, 0);
});

test("dev console validation rejects bogus method/statusClass/pagination", () => {
	const service = new DevConsoleService();
	const bad = (fn: () => unknown) =>
		assert.throws(fn, (error: unknown) => {
			assert.equal((error as { status?: number }).status, 400);
			return true;
		});
	bad(() => service.listRoutes({ method: "FETCH" }));
	bad(() => service.listRequests({ statusClass: "9xx" }));
	bad(() => service.listRoutes({ page: "0" }));
	bad(() => service.listRequests({ limit: "9999" }));
});

test("dev console insights: throughput, top routes, modules, health", async () => {
	clearRequestTraces();
	const service = new DevConsoleService();
	for (let i = 0; i < 3; i++) {
		recordRequestTrace({
			at: Date.now(),
			requestId: `ins-${i}`,
			method: "GET",
			path: "/api/v1/orgs/x/inventory/movements",
			module: "catalog-inventory",
			status: i === 2 ? 500 : 200,
			durationMs: 10 + i * 100,
		});
	}
	const insights = await service.getInsights();
	assert.equal(insights.throughput.length, 30);
	assert.equal(insights.requestsPerMinute, 3);
	assert.equal(insights.topRoutes[0]?.count, 3);
	assert.equal(insights.topRoutes[0]?.errors, 1);
	assert.equal(insights.modules[0]?.module, "catalog-inventory");
	assert.equal(insights.topSlow[0]?.durationMs, 210);
	assert.ok(insights.healthScore < 100 && insights.healthScore >= 0);
	clearRequestTraces();
	assert.equal((await service.getInsights()).healthScore, 100);
});

test("dev console smart alerts + export", async () => {
	clearRequestTraces();
	const service = new DevConsoleService();
	for (let i = 0; i < 10; i++) {
		recordRequestTrace({
			at: Date.now(),
			requestId: `alert-${i}`,
			method: "GET",
			path: "/api/v1/orgs/x/inventory/movements",
			module: "catalog-inventory",
			status: i < 6 ? 500 : 200,
			durationMs: 1500,
		});
	}
	const insights = await service.getInsights();
	assert.ok(insights.alerts.some((a) => a.kind === "error-rate"));
	assert.ok(insights.alerts.some((a) => a.kind === "latency"));
	assert.ok(insights.alerts.some((a) => a.kind === "failing-route"));
	const csv = service.exportRequests("csv");
	assert.ok(csv.content.startsWith("at,requestId,method,path"));
	assert.equal(JSON.parse(service.exportRequests("json").content).length, 10);
	assert.throws(() => service.exportRequests("xml"));
	clearRequestTraces();
});

const memoryOnlyService = () =>
	new DevConsoleService({ listTraces: async () => null } as never);

test("dev console smart insights: history, route health, diagnostics", async () => {
	clearRequestTraces();
	const service = memoryOnlyService();
	const now = Date.now();
	const slow = "/api/v1/orgs/x/inventory/movements";
	for (let i = 0; i < 5; i++) {
		recordRequestTrace({
			at: now - 40 * 60_000 + i * 1000,
			requestId: `prev-${i}`,
			method: "GET",
			path: slow,
			module: "catalog-inventory",
			status: 200,
			durationMs: 100,
		});
		recordRequestTrace({
			at: now - 5 * 60_000 + i * 1000,
			requestId: `recent-${i}`,
			method: "GET",
			path: slow,
			module: "catalog-inventory",
			status: 200,
			durationMs: 400,
		});
		recordRequestTrace({
			at: now - 4 * 60_000 + i * 1000,
			requestId: `err-${i}`,
			method: "POST",
			path: "/api/v1/orgs/x/inventory/receipts",
			module: "catalog-inventory",
			status: 500,
			durationMs: 50,
		});
	}
	const insights = await service.getInsights({
		windowHours: "1",
		granularity: "minute",
	});
	assert.equal(insights.source, "memory");
	assert.equal(insights.sampleSize, 15);
	assert.equal(
		insights.history.reduce((sum, bucket) => sum + bucket.total, 0),
		15,
	);
	assert.equal(
		insights.history.reduce((sum, bucket) => sum + bucket.errors, 0),
		5,
	);
	assert.ok(insights.history.every((bucket) => bucket.p95Ms >= 0));
	// Riskiest route first: 100% errors beats the slow-but-200 route.
	assert.equal(insights.routeHealth[0]?.errorRatePercent, 100);
	assert.equal(insights.routeHealth[0]?.lastStatus, 500);
	const slowHealth = insights.routeHealth.find((row) => row.path === slow);
	assert.equal(slowHealth?.count, 10);
	assert.ok((slowHealth?.p99Ms ?? 0) >= (slowHealth?.p50Ms ?? 0));
	const cluster = insights.diagnostics.errorClusters[0];
	assert.equal(cluster?.status, 500);
	assert.equal(cluster?.count, 5);
	assert.ok(insights.diagnostics.unusedRoutes.count > 1000);
	assert.ok(insights.diagnostics.unusedRoutes.sample.length <= 10);
	assert.ok(insights.diagnostics.publicRoutes.count >= 1);
	assert.ok(
		insights.diagnostics.crudCoverage.every(
			(row) => row.present.length + row.missing.length === 5,
		),
	);
	const regression = insights.diagnostics.slowRegressions.find(
		(row) => row.path === slow,
	);
	assert.ok(regression, "slow regression detected");
	assert.equal(regression?.previousP95Ms, 100);
	assert.equal(regression?.recentP95Ms, 400);
	assert.equal(regression?.deltaPercent, 300);
	clearRequestTraces();
});

test("dev console smart insights: database source + validation/clamp", async () => {
	clearRequestTraces();
	const now = Date.now();
	const dbService = new DevConsoleService({
		listTraces: async () => [
			{
				at: now - 2 * 3_600_000,
				requestId: "db-1",
				method: "GET",
				path: "/api/v1/health",
				status: 200,
				durationMs: 5,
			},
			{
				at: now - 2 * 3_600_000 + 1000,
				requestId: "db-2",
				method: "GET",
				path: "/api/v1/health",
				status: 503,
				durationMs: 15,
			},
		],
	} as never);
	const fromDb = await dbService.getInsights({
		windowHours: "24",
		granularity: "hour",
	});
	assert.equal(fromDb.source, "database");
	assert.equal(fromDb.sampleSize, 2);
	assert.equal(
		fromDb.history.reduce((sum, bucket) => sum + bucket.total, 0),
		2,
	);

	const service = memoryOnlyService();
	for (const bad of [
		{ windowHours: "-1" },
		{ windowHours: "abc" },
		{ windowHours: "99999" },
		{ windowHours: "1.5" },
		{ granularity: "week" },
		{ granularity: "minute; DROP TABLE dev_console_request_traces" },
	]) {
		await assert.rejects(
			() => service.getInsights(bad),
			(error: unknown) => {
				assert.equal((error as { status?: number }).status, 400);
				return true;
			},
		);
	}
	// Oversized bucket request is clamped, not exploded.
	const clamped = await service.getInsights({
		windowHours: "168",
		granularity: "minute",
	});
	assert.equal(clamped.granularity, "hour");
	assert.ok(clamped.history.length <= 169);
});

test("dev console status: memory, trace buffer, event loop, database", async () => {
	clearRequestTraces();
	recordRequestTrace({
		at: Date.now(),
		requestId: "status-1",
		method: "GET",
		path: "/api/v1/health",
		status: 200,
		durationMs: 3,
	});
	const service = new DevConsoleService({
		status: async () => ({
			configured: true,
			connected: true,
			persistedTraces: 42,
			ok: true,
			latencyMs: 2,
			error: null,
		}),
	} as never);
	const status = await service.getStatus();
	assert.ok(status.memory.rssMb > 0);
	assert.ok(status.memory.heapUsedMb > 0);
	assert.ok(status.memory.heapTotalMb >= status.memory.heapUsedMb);
	assert.equal(status.traceBuffer.size, 1);
	assert.equal(status.traceBuffer.capacity, 500);
	assert.ok(
		Number.isFinite(status.eventLoopLagMs) && status.eventLoopLagMs >= 0,
		`lag=${status.eventLoopLagMs}`,
	);
	assert.equal(status.database.ok, true);
	assert.equal(status.database.latencyMs, 2);
	clearRequestTraces();
});

test("dev console database ping fails honestly (unreachable + unconfigured)", async () => {
	const previous = process.env.DEV_CONSOLE_DATABASE_URL;
	try {
		delete process.env.DEV_CONSOLE_DATABASE_URL;
		const unconfigured = await new DevConsoleDatabase().ping(200);
		assert.equal(unconfigured.configured, false);
		assert.equal(unconfigured.ok, false);
		assert.equal(unconfigured.latencyMs, null);
		assert.ok(unconfigured.error);

		process.env.DEV_CONSOLE_DATABASE_URL =
			"postgres://dev:dev@127.0.0.1:1/dev_console";
		const unreachable = await new DevConsoleDatabase().ping(2_000);
		assert.equal(unreachable.configured, true);
		assert.equal(unreachable.ok, false);
		assert.equal(unreachable.latencyMs, null);
		assert.ok(unreachable.error, "honest error message");
	} finally {
		if (previous === undefined) delete process.env.DEV_CONSOLE_DATABASE_URL;
		else process.env.DEV_CONSOLE_DATABASE_URL = previous;
	}
});

test("dev console diagnostics: duplicates, permissionless, methods, facets", async () => {
	clearRequestTraces();
	const service = memoryOnlyService();
	const now = Date.now();
	for (const [index, status] of [200, 201, 301, 404, 500, 500].entries()) {
		recordRequestTrace({
			at: now - index * 1000,
			requestId: `facet-${index}`,
			method: index % 2 ? "POST" : "GET",
			path: "/api/v1/health",
			status,
			durationMs: 10,
		});
	}
	const insights = await service.getInsights({ windowHours: "1" });
	const diagnostics = insights.diagnostics;
	// Registry hygiene shapes hold against the real route registry.
	assert.ok(diagnostics.duplicateRoutes.count >= 0);
	assert.ok(diagnostics.duplicateRoutes.sample.length <= 10);
	for (const duplicate of diagnostics.duplicateRoutes.sample) {
		assert.ok(duplicate.count > 1);
		assert.ok(duplicate.modules.length >= 1);
	}
	assert.ok(diagnostics.permissionlessRoutes.count >= 0);
	assert.ok(diagnostics.permissionlessRoutes.sample.length <= 10);
	const methodTotal = Object.values(diagnostics.routesByMethod).reduce(
		(sum, count) => sum + count,
		0,
	);
	const status = await new DevConsoleService({
		status: async () => ({
			configured: false,
			connected: false,
			persistedTraces: null,
			ok: false,
			latencyMs: null,
			error: "off",
		}),
	} as never).getStatus();
	assert.equal(methodTotal, status.routeCount);
	for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
		assert.ok((diagnostics.routesByMethod[method] ?? 0) > 0, method);
	}
	assert.deepEqual(diagnostics.statusFacets.classes, {
		"2xx": 2,
		"3xx": 1,
		"4xx": 1,
		"5xx": 2,
	});
	assert.equal(diagnostics.statusFacets.topStatuses[0]?.status, 500);
	assert.equal(diagnostics.statusFacets.topStatuses[0]?.count, 2);
	clearRequestTraces();
});

const collectionsService = () => {
	let stored: unknown = null;
	const database = {
		getSetting: async () => stored,
		setSetting: async (_key: string, value: unknown) => {
			stored = value;
			return true;
		},
		listTraces: async () => null,
	};
	return new DevConsoleService(database as never);
};

test("dev console collections: full CRUD on own-database settings", async () => {
	const service = collectionsService();
	assert.deepEqual(await service.listCollections(), { items: [], total: 0 });
	const created = await service.createCollection({
		name: "Inventory smoke",
		requests: [
			{
				name: "List movements",
				method: "get",
				path: "/api/v1/orgs/:orgId/inventory/movements",
				query: "page=1",
				body: null,
				expectedStatus: 200,
				pathValues: { orgId: "{{orgId}}" },
			},
		],
	});
	assert.ok(created.id);
	assert.equal(created.requests[0]?.method, "GET");
	assert.equal((await service.getCollection(created.id)).name, "Inventory smoke");
	assert.equal((await service.listCollections()).total, 1);

	const replaced = await service.replaceCollection(created.id, {
		name: "Renamed",
		requests: [],
	});
	assert.equal(replaced.name, "Renamed");
	assert.equal(replaced.requests.length, 0);
	assert.equal(replaced.createdAt, created.createdAt);

	const patched = await service.patchCollection(created.id, {
		requests: [
			{ method: "POST", path: "/api/v1/orgs/:orgId/inventory/receipts", body: { qty: 1 } },
		],
	});
	assert.equal(patched.name, "Renamed");
	assert.equal(patched.requests.length, 1);
	assert.equal(patched.requests[0]?.expectedStatus, null);

	assert.deepEqual(await service.deleteCollection(created.id), {
		deleted: true,
		id: created.id,
	});
	await assert.rejects(
		() => service.getCollection(created.id),
		(error: unknown) => (error as { status?: number }).status === 404,
	);
	await assert.rejects(
		() => service.deleteCollection(created.id),
		(error: unknown) => (error as { status?: number }).status === 404,
	);
});

test("dev console collections: validation, secrets, attacks, unavailable DB", async () => {
	const service = collectionsService();
	const bad = async (input: unknown) =>
		assert.rejects(
			() => service.createCollection(input),
			(error: unknown) => (error as { status?: number }).status === 400,
		);
	await bad(null);
	await bad({ name: "", requests: [] });
	await bad({ name: "x".repeat(121), requests: [] });
	await bad({ name: "ok", requests: "nope" });
	await bad({
		name: "ok",
		requests: Array.from({ length: 51 }, () => ({
			method: "GET",
			path: "/api/v1/health",
		})),
	});
	await bad({ name: "ok", requests: [{ method: "FETCH", path: "/x" }] });
	await bad({ name: "ok", requests: [{ method: "GET", path: "no-slash" }] });
	await bad({
		name: "ok",
		requests: [{ method: "GET", path: "/x", expectedStatus: 99 }],
	});
	await bad({
		name: "ok",
		requests: [{ method: "GET", path: "/x", query: "token=abc" }],
	});
	await bad({
		name: "ok",
		requests: [
			{ method: "POST", path: "/x", body: { password: "hunter2" } },
		],
	});
	await bad({
		name: "ok",
		requests: [
			{
				method: "POST",
				path: "/x",
				body: { nested: { authorization: "Bearer abc.def" } },
			},
		],
	});
	await bad({
		name: "ok",
		requests: [
			{ method: "POST", path: "/x", body: { blob: "y".repeat(20_000) } },
		],
	});
	await bad(JSON.parse('{"name":"ok","requests":[],"__proto__":{"polluted":true}}'));
	assert.equal(({} as Record<string, unknown>).polluted, undefined);

	const unavailable = new DevConsoleService({
		getSetting: async () => undefined,
		setSetting: async () => false,
		listTraces: async () => null,
	} as never);
	await assert.rejects(
		() => unavailable.listCollections(),
		(error: unknown) => (error as { status?: number }).status === 503,
	);
	await assert.rejects(
		() => unavailable.createCollection({ name: "ok", requests: [] }),
		(error: unknown) => (error as { status?: number }).status === 503,
	);
});

test("dev console audit: tenant-scoped, filtered, redacted, trace-linked", async () => {
	const { AuditStore } = await import(
		"../../../../packages/backend-platform/src/audit/audit-store"
	);
	const orgId = "11111111-1111-4111-8111-111111111111";
	const store = new AuditStore();
	store.append({
		tenantId: orgId,
		actorId: "user-1",
		actorName: "Dev One",
		action: "catalog.update",
		module: "catalog-inventory",
		objectType: "product",
		objectId: "p-1",
		requestId: "req-audit-1",
		before: { name: "Old", password: "hunter2" },
		after: { name: "New", password: "hunter3" },
	});
	store.append({
		tenantId: orgId,
		actorId: "user-2",
		action: "auth.login",
		module: "user-accounts",
		objectType: "user",
		objectId: "u-2",
		requestId: "req-audit-2",
	});
	store.append({
		tenantId: "22222222-2222-4222-8222-222222222222",
		actorId: "user-3",
		action: "catalog.update",
		module: "catalog-inventory",
		objectType: "product",
		objectId: "p-9",
	});
	clearRequestTraces();
	recordRequestTrace({
		at: Date.now(),
		requestId: "req-audit-1",
		method: "PUT",
		path: "/api/v1/orgs/x/catalog/products/p-1",
		module: "catalog-inventory",
		status: 200,
		durationMs: 42,
	});
	const service = new DevConsoleService(
		{ listTraces: async () => null } as never,
		store as never,
	);
	const all = service.listAudit({ orgId });
	assert.equal(all.total, 2);
	assert.equal(all.items.length, 2);
	const filtered = service.listAudit({ orgId, module: "catalog-inventory" });
	assert.equal(filtered.items.length, 1);
	assert.equal(filtered.items[0]?.action, "catalog.update");
	assert.ok(filtered.items[0]?.changedFields.includes("name"));
	assert.ok(!JSON.stringify(filtered).includes("hunter"));
	const linked = service.listAudit({ orgId, requestId: "req-audit-1" });
	assert.equal(linked.items.length, 1);
	assert.equal(linked.trace?.requestId, "req-audit-1");
	assert.equal(linked.trace?.status, 200);
	assert.equal(service.listAudit({ orgId, limit: "9999" }).items.length, 2);
	for (const badInput of [
		{},
		{ orgId: "not-a-uuid" },
		{ orgId, limit: "abc" },
		{ orgId, limit: "0" },
		{ orgId, from: "not-a-date" },
		{ orgId, from: "2027-01-02", to: "2027-01-01" },
	]) {
		assert.throws(
			() => service.listAudit(badInput),
			(error: unknown) => (error as { status?: number }).status === 400,
		);
	}
	const noStore = new DevConsoleService({ listTraces: async () => null } as never);
	assert.throws(
		() => noStore.listAudit({ orgId }),
		(error: unknown) => (error as { status?: number }).status === 503,
	);
	clearRequestTraces();
});

test("dev console restart: confirm, kill-switch, cooldown, audit, scheduler once", async () => {
	const { AuditStore } = await import(
		"../../../../packages/backend-platform/src/audit/audit-store"
	);
	const store = new AuditStore();
	let scheduled = 0;
	let scheduledDelay = -1;
	let now = 1_700_000_000_000;
	const service = new DevConsoleService(
		{
			listTraces: async () => null,
			status: async () => ({
				configured: false,
				connected: false,
				persistedTraces: null,
				ok: false,
				latencyMs: null,
				error: "off",
			}),
		} as never,
		store as never,
		{
			scheduleRestart: (delayMs) => {
				scheduled += 1;
				scheduledDelay = delayMs;
			},
			restartDelayMs: 750,
			restartCooldownMs: 30_000,
			now: () => now,
		},
	);
	// Status capability before any restart.
	const before = await service.getStatus();
	assert.equal(before.restart.allowed, true);
	assert.equal(before.restart.cooldownRemainingMs, 0);
	assert.equal(before.restart.lastRequestedAt, null);
	// Missing/wrong/extra confirm fields -> 400, nothing scheduled.
	for (const badInput of [
		undefined,
		null,
		{},
		{ confirm: false },
		{ confirm: "true" },
		{ confirm: true, force: true },
		JSON.parse('{"confirm":true,"__proto__":{"polluted":true}}'),
	]) {
		assert.throws(
			() => service.requestRestart(badInput),
			(error: unknown) => (error as { status?: number }).status === 400,
		);
	}
	assert.equal(scheduled, 0);
	// Happy path: response data first, scheduler called exactly once.
	const result = service.requestRestart({ confirm: true });
	assert.equal(result.restarting, true);
	assert.equal(result.delayMs, 750);
	assert.equal(result.requestedAt, now);
	assert.equal(scheduled, 1);
	assert.equal(scheduledDelay, 750);
	// Audit append landed in the platform scope, no secret material.
	const audit = store.query("platform", { module: "dev-console" });
	assert.equal(audit.total, 1);
	assert.equal(audit.items[0]?.action, "dev-console.restart");
	assert.equal(audit.items[0]?.result, "allowed");
	// Second request inside cooldown -> 409 with retryAfter, no reschedule.
	now += 10_000;
	assert.throws(
		() => service.requestRestart({ confirm: true }),
		(error: unknown) => {
			const err = error as {
				status?: number;
				code?: string;
				details?: { retryAfterMs?: number; retryAfterSeconds?: number };
			};
			assert.equal(err.status, 409);
			assert.equal(err.code, "RESTART_COOLDOWN");
			assert.equal(err.details?.retryAfterMs, 20_000);
			assert.equal(err.details?.retryAfterSeconds, 20);
			return true;
		},
	);
	assert.equal(scheduled, 1);
	const during = await service.getStatus();
	assert.equal(during.restart.cooldownRemainingMs, 20_000);
	assert.equal(during.restart.lastRequestedAt, result.requestedAt);
	// After cooldown a new restart may be requested again.
	now += 20_001;
	assert.equal(service.requestRestart({ confirm: true }).restarting, true);
	assert.equal(scheduled, 2);
	// Kill-switch: 403, nothing scheduled, status reports capability off.
	let disabledScheduled = 0;
	const disabled = new DevConsoleService(
		{
			listTraces: async () => null,
			status: async () => ({
				configured: false,
				connected: false,
				persistedTraces: null,
				ok: false,
				latencyMs: null,
				error: "off",
			}),
		} as never,
		undefined,
		{
			scheduleRestart: () => {
				disabledScheduled += 1;
			},
			restartEnabled: () => false,
		},
	);
	assert.throws(
		() => disabled.requestRestart({ confirm: true }),
		(error: unknown) => {
			const err = error as { status?: number; code?: string };
			assert.equal(err.status, 403);
			assert.equal(err.code, "RESTART_DISABLED");
			return true;
		},
	);
	assert.equal(disabledScheduled, 0);
	assert.equal((await disabled.getStatus()).restart.allowed, false);
});

test("dev console restart route requires platform manage permission", async () => {
	const { DevConsoleController } = await import(
		"../../../../packages/backend-modules/src/groups/system/modules/dev-console/presentation/http/dev-console.controller"
	);
	const { DEV_CONSOLE_PERMISSION } = await import(
		"../../../../packages/backend-modules/src/groups/system/modules/dev-console/presentation/http/permission"
	);
	const restart = (
		DevConsoleController.prototype as unknown as Record<string, unknown>
	).restart;
	assert.equal(
		Reflect.getMetadata(DEV_CONSOLE_PERMISSION, restart as object),
		"platform.tenants.manage",
	);
	const status = (
		DevConsoleController.prototype as unknown as Record<string, unknown>
	).getStatus;
	assert.equal(
		Reflect.getMetadata(DEV_CONSOLE_PERMISSION, status as object),
		"platform.tenants.read",
	);
});

const alertSettingsService = async (options: Record<string, unknown> = {}) => {
	const { AuditStore } = await import(
		"../../../../packages/backend-platform/src/audit/audit-store"
	);
	const store = new AuditStore();
	const settings = new Map<string, unknown>();
	const now = 1_700_000_000_000;
	// Persisted traces: 3 expired (40d), 1 fresh (1d) at retention 30d.
	let traces = [40, 41, 42, 1].map((days) => now - days * 86_400_000);
	const database = {
		configured: false,
		getSetting: async (key: string) =>
			settings.has(key) ? settings.get(key) : null,
		setSetting: async (key: string, value: unknown) => {
			settings.set(key, value);
			return true;
		},
		deleteSetting: async (key: string) => {
			settings.delete(key);
			return true;
		},
		listTraces: async () => null,
		countTracesBefore: async (cutoff: number) =>
			traces.filter((at) => at < cutoff).length,
		deleteTracesBefore: async (cutoff: number, limit: number) => {
			const expired = traces
				.filter((at) => at < cutoff)
				.sort((a, b) => a - b)
				.slice(0, limit);
			traces = traces.filter((at) => !expired.includes(at));
			return {
				deleted: expired.length,
				remaining: traces.filter((at) => at < cutoff).length,
			};
		},
		status: async () => ({
			configured: true,
			connected: true,
			persistedTraces: traces.length,
			ok: true,
			latencyMs: 1,
			error: null,
		}),
	};
	const service = new DevConsoleService(database as never, store as never, {
		now: () => now,
		autoCleanup: false,
		...options,
	} as never);
	return { service, store, settings, now, traceCount: () => traces.length };
};

const validAlertSettings = {
	errorRateWarnPercent: 20,
	errorRateCriticalPercent: 50,
	p95WarnMs: 1000,
	p95CriticalMs: 3000,
	routeFailRatePercent: 50,
	trafficSpikeMultiplier: 3,
	minRequests: 10,
	retentionDays: 30,
	enabled: {
		errorRate: true,
		latency: true,
		failingRoute: true,
		trafficSpike: true,
	},
};

test("dev console alert settings: singleton CRUD, audit, source", async () => {
	const { service, store } = await alertSettingsService();
	const initial = await service.getAlertSettings();
	assert.equal(initial.source, "default");
	assert.equal(initial.settings.errorRateWarnPercent, 20);
	assert.equal(initial.settings.retentionDays, 30);

	const replaced = await service.replaceAlertSettings({
		...validAlertSettings,
		errorRateWarnPercent: 5,
		retentionDays: 14,
	});
	assert.equal(replaced.source, "database");
	assert.equal((await service.getAlertSettings()).settings.retentionDays, 14);

	const patched = await service.patchAlertSettings({
		p95WarnMs: 500,
		enabled: { latency: false },
	});
	assert.equal(patched.settings.p95WarnMs, 500);
	assert.equal(patched.settings.enabled.latency, false);
	assert.equal(patched.settings.enabled.errorRate, true);
	assert.equal(patched.settings.errorRateWarnPercent, 5);

	const status = await service.getStatus();
	assert.equal(status.alertSettings.source, "database");
	assert.equal(status.retention.days, 14);
	assert.equal(status.retention.lastCleanupAt, null);

	const reset = await service.resetAlertSettings();
	assert.equal(reset.source, "default");
	assert.equal(reset.settings.errorRateWarnPercent, 20);
	assert.equal((await service.getAlertSettings()).source, "default");

	const events = store.query("platform", { module: "dev-console" }, {
		page: 1,
		pageSize: 50,
	}).items;
	assert.ok(
		events.some((e) => e.action === "dev-console.alert-settings.update"),
	);
	assert.ok(
		events.some((e) => e.action === "dev-console.alert-settings.reset"),
	);
	assert.ok(
		events.some(
			(e) =>
				e.action === "dev-console.alert-settings.update" &&
				e.changes.some((c) => c.field === "errorRateWarnPercent"),
		),
	);
});

test("dev console alert settings: validation attacks + unavailable DB", async () => {
	const { service } = await alertSettingsService();
	const bad = async (input: unknown) =>
		assert.rejects(
			() => service.replaceAlertSettings(input),
			(error: unknown) => (error as { status?: number }).status === 400,
		);
	await bad(null);
	await bad({ ...validAlertSettings, errorRateWarnPercent: "20" });
	await bad({ ...validAlertSettings, errorRateWarnPercent: Number.NaN });
	await bad({ ...validAlertSettings, errorRateWarnPercent: 0 });
	await bad({ ...validAlertSettings, errorRateWarnPercent: 101 });
	await bad({
		...validAlertSettings,
		errorRateWarnPercent: 50,
		errorRateCriticalPercent: 50,
	});
	await bad({ ...validAlertSettings, p95WarnMs: 3000, p95CriticalMs: 1000 });
	await bad({ ...validAlertSettings, trafficSpikeMultiplier: 1 });
	await bad({ ...validAlertSettings, minRequests: 1.5 });
	await bad({ ...validAlertSettings, retentionDays: 0 });
	await bad({ ...validAlertSettings, retentionDays: 3651 });
	await bad({ ...validAlertSettings, extra: true });
	await bad(
		JSON.parse(
			JSON.stringify(validAlertSettings).replace(
				'"retentionDays":30',
				'"retentionDays":30,"__proto__":{"polluted":true}',
			),
		),
	);
	assert.equal(({} as Record<string, unknown>).polluted, undefined);
	await bad({ ...validAlertSettings, enabled: { errorRate: "yes" } });
	await bad({ ...validAlertSettings, enabled: { nope: true } });
	const { retentionDays: _omit, ...missing } = validAlertSettings;
	await bad(missing);
	await assert.rejects(
		() => service.patchAlertSettings({}),
		(error: unknown) => (error as { status?: number }).status === 400,
	);
	await assert.rejects(
		() => service.patchAlertSettings({ errorRateCriticalPercent: 10 }),
		(error: unknown) => (error as { status?: number }).status === 400,
	);

	const unavailable = new DevConsoleService({
		configured: false,
		getSetting: async () => undefined,
		setSetting: async () => false,
		deleteSetting: async () => false,
		listTraces: async () => null,
		countTracesBefore: async () => null,
		deleteTracesBefore: async () => null,
	} as never);
	// GET honestly reports defaults; writes/cleanup refuse with 503.
	assert.equal((await unavailable.getAlertSettings()).source, "default");
	for (const run of [
		() => unavailable.replaceAlertSettings(validAlertSettings),
		() => unavailable.patchAlertSettings({ minRequests: 5 }),
		() => unavailable.resetAlertSettings(),
		() => unavailable.cleanupTraces({ dryRun: true }),
		() => unavailable.cleanupTraces({ dryRun: false }),
	]) {
		await assert.rejects(
			run,
			(error: unknown) => (error as { status?: number }).status === 503,
		);
	}
});

test("dev console alerts follow configured thresholds", async () => {
	clearRequestTraces();
	const { service } = await alertSettingsService();
	for (let i = 0; i < 10; i++) {
		recordRequestTrace({
			at: Date.now(),
			requestId: `thr-${i}`,
			method: "GET",
			path: "/api/v1/orgs/x/inventory/movements",
			module: "catalog-inventory",
			status: i < 3 ? 500 : 200,
			durationMs: 100,
		});
	}
	// 30% errors: above default warn 20 -> alert fires.
	let insights = await service.getInsights();
	assert.ok(insights.alerts.some((a) => a.kind === "error-rate"));
	// Raise warn above 30 -> same traffic no longer alerts.
	await service.patchAlertSettings({
		errorRateWarnPercent: 40,
		errorRateCriticalPercent: 90,
	});
	insights = await service.getInsights();
	assert.ok(!insights.alerts.some((a) => a.kind === "error-rate"));
	// Disable the alert kind entirely at a low threshold.
	await service.patchAlertSettings({
		errorRateWarnPercent: 5,
		enabled: { errorRate: false },
	});
	insights = await service.getInsights();
	assert.ok(!insights.alerts.some((a) => a.kind === "error-rate"));
	// Reset restores defaults for other tests/process state.
	await service.resetAlertSettings();
	insights = await service.getInsights();
	assert.ok(insights.alerts.some((a) => a.kind === "error-rate"));
	clearRequestTraces();
});

test("dev console retention cleanup: dry-run, bounded batch, audit", async () => {
	const { service, store, now, traceCount } = await alertSettingsService({
		cleanupBatchLimit: 2,
	});
	const dry = await service.cleanupTraces({ dryRun: true });
	assert.equal(dry.wouldDelete, 3);
	assert.equal(dry.deleted, 0);
	assert.equal(dry.cutoffAt, now - 30 * 86_400_000);
	assert.equal(traceCount(), 4, "dry-run deletes nothing");

	// One bounded batch of 2; 1 expired remains for the next run.
	const first = await service.cleanupTraces({ dryRun: false });
	assert.equal(first.deleted, 2);
	assert.equal(first.remaining, 1);
	assert.equal(first.batchLimit, 2);
	assert.equal(traceCount(), 2);
	const second = await service.cleanupTraces({ dryRun: false });
	assert.equal(second.deleted, 1);
	assert.equal(second.remaining, 0);
	assert.equal(traceCount(), 1, "fresh trace survives");

	const status = await service.getStatus();
	assert.equal(status.retention.lastCleanupAt, now);
	assert.equal(status.retention.lastDeleted, 1);

	// Custom retentionDays override + strict body validation.
	assert.equal(
		(await service.cleanupTraces({ dryRun: true, retentionDays: 3650 }))
			.wouldDelete,
		0,
	);
	for (const badInput of [
		undefined,
		{},
		{ dryRun: "true" },
		{ dryRun: true, retentionDays: 0 },
		{ dryRun: true, retentionDays: 1.5 },
		{ dryRun: true, force: true },
		JSON.parse('{"dryRun":false,"__proto__":{"polluted":true}}'),
	]) {
		await assert.rejects(
			() => service.cleanupTraces(badInput),
			(error: unknown) => (error as { status?: number }).status === 400,
		);
	}
	assert.equal(({} as Record<string, unknown>).polluted, undefined);

	const cleanups = store
		.query("platform", { module: "dev-console" }, { page: 1, pageSize: 50 })
		.items.filter((e) => e.action === "dev-console.traces-cleanup");
	assert.equal(cleanups.length, 2, "only real runs are audited");
});

test("dev console alert-settings/cleanup routes require permissions", async () => {
	const { DevConsoleController } = await import(
		"../../../../packages/backend-modules/src/groups/system/modules/dev-console/presentation/http/dev-console.controller"
	);
	const { DEV_CONSOLE_PERMISSION } = await import(
		"../../../../packages/backend-modules/src/groups/system/modules/dev-console/presentation/http/permission"
	);
	const proto = DevConsoleController.prototype as unknown as Record<
		string,
		object
	>;
	assert.equal(
		Reflect.getMetadata(DEV_CONSOLE_PERMISSION, proto.getAlertSettings!),
		"platform.tenants.read",
	);
	for (const method of [
		"replaceAlertSettings",
		"patchAlertSettings",
		"resetAlertSettings",
		"cleanupTraces",
	]) {
		assert.equal(
			Reflect.getMetadata(DEV_CONSOLE_PERMISSION, proto[method]!),
			"platform.tenants.manage",
			method,
		);
	}
});
