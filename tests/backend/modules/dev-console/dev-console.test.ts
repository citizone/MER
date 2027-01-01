import assert from "node:assert/strict";
import test from "node:test";
import {
	clearRequestTraces,
	recordRequestTrace,
} from "../../../../packages/backend-platform/src/observability/request-trace";
import { DevConsoleService } from "../../../../packages/backend-modules/src/groups/system/modules/dev-console/application/dev-console.service";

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

test("dev console insights: throughput, top routes, modules, health", () => {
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
	const insights = service.getInsights();
	assert.equal(insights.throughput.length, 30);
	assert.equal(insights.requestsPerMinute, 3);
	assert.equal(insights.topRoutes[0]?.count, 3);
	assert.equal(insights.topRoutes[0]?.errors, 1);
	assert.equal(insights.modules[0]?.module, "catalog-inventory");
	assert.equal(insights.topSlow[0]?.durationMs, 210);
	assert.ok(insights.healthScore < 100 && insights.healthScore >= 0);
	clearRequestTraces();
	assert.equal(service.getInsights().healthScore, 100);
});

test("dev console smart alerts + export", () => {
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
	const insights = service.getInsights();
	assert.ok(insights.alerts.some((a) => a.kind === "error-rate"));
	assert.ok(insights.alerts.some((a) => a.kind === "latency"));
	assert.ok(insights.alerts.some((a) => a.kind === "failing-route"));
	const csv = service.exportRequests("csv");
	assert.ok(csv.content.startsWith("at,requestId,method,path"));
	assert.equal(JSON.parse(service.exportRequests("json").content).length, 10);
	assert.throws(() => service.exportRequests("xml"));
	clearRequestTraces();
});
