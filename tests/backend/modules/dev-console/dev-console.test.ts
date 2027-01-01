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
