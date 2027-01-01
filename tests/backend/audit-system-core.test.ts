import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createRequire } from "node:module";
import { join } from "node:path";

/** rxjs is an apps/api dependency, not a root one: load it from there. */
const { lastValueFrom, of, throwError } = createRequire(
	join(process.cwd(), "apps/api/package.json"),
)("rxjs") as {
	lastValueFrom: <T>(source: unknown) => Promise<T>;
	of: (value: unknown) => never;
	throwError: (factory: () => unknown) => never;
};
import {
	AuditStore,
	verifyAuditChain,
} from "../../packages/backend-platform/src/audit/audit-store";
import { runWithAuditContext } from "../../packages/backend-platform/src/audit/audit-context";
import { QueryAuditLogs } from "../../packages/backend-modules/src/groups/system/modules/audit-activity/application/query-audit-log";
import { createAuditEventsSink } from "../../packages/backend-modules/src/groups/system/modules/audit-activity/audit-activity.module";
import { AuditLogInterceptor } from "../../apps/api/src/audit-log.interceptor";
import { SessionGuard } from "../../apps/api/src/session.guard";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const ACTOR = "33333333-3333-4333-8333-333333333333";

function append(store: AuditStore, overrides: Record<string, unknown> = {}) {
	return store.append({
		tenantId: TENANT_A,
		actorId: ACTOR,
		action: "catalog.product.updated",
		objectType: "product",
		objectId: "product-1",
		...overrides,
	} as Parameters<AuditStore["append"]>[0]);
}

test("before/after diff + secret redaction with new actor fields", () => {
	const store = new AuditStore();
	const event = append(store, {
		actorName: "Nguyễn Văn A",
		actorPermissions: ["catalog.manage", "catalog.manage"],
		branchId: "branch-1",
		source: "admin",
		ip: "203.0.113.9",
		result: "allowed",
		module: "catalog",
		objectName: "Điện thoại X",
		before: { name: "Cũ", price: 100, password: "plain-secret" },
		after: { name: "Điện thoại X", price: 200, password: "new-secret" },
	});
	assert.equal(event.actorName, "Nguyễn Văn A");
	assert.deepEqual(event.actorPermissions, ["catalog.manage"]);
	assert.equal(event.module, "catalog");
	assert.equal(event.after?.password, "[REDACTED]");
	assert.equal(event.before?.password, "[REDACTED]");
	assert.deepEqual(
		event.changes.map((change) => change.field),
		["name", "password", "price"],
	);
	assert.equal(store.verifyChain(TENANT_A), true);
});

test("ambient context merges into append, explicit input wins", async () => {
	const store = new AuditStore();
	await runWithAuditContext(
		{
			actorId: ACTOR,
			actorPermissions: ["catalog.read"],
			branchId: "branch-ctx",
			source: "pos",
			ip: "198.51.100.2",
			userAgent: "MER POS/1.0",
			requestId: "req-context-1",
		},
		async () => {
			await new Promise((resolve) => setTimeout(resolve, 1));
			append(store);
			append(store, { source: "api", ip: "192.0.2.1" });
		},
	);
	const [second, first] = store.query(TENANT_A, {}, { pageSize: 10 }).items;
	assert.equal(first?.source, "pos");
	assert.equal(first?.ip, "198.51.100.2");
	assert.equal(first?.userAgent, "MER POS/1.0");
	assert.equal(first?.requestId, "req-context-1");
	assert.equal(first?.branchId, "branch-ctx");
	assert.deepEqual(first?.actorPermissions, ["catalog.read"]);
	assert.equal(second?.source, "api");
	assert.equal(second?.ip, "192.0.2.1");
	assert.equal(second?.requestId, "req-context-1");
});

test("hash chain: pre-existing events without new fields still verify", () => {
	// Recompute an old-style hash by hand (core without new fields)
	// and confirm the widened verifier accepts it.
	const core = {
		tenantId: TENANT_A,
		actorId: ACTOR,
		action: "order.created",
		objectType: "order",
		objectId: "order-1",
		timestamp: 1000,
		changes: [],
	};
	const stable = (value: unknown): string => {
		if (value === null || typeof value !== "object")
			return JSON.stringify(value) ?? "undefined";
		if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
		return `{${Object.entries(value as Record<string, unknown>)
			.filter(([, child]) => child !== undefined)
			.sort(([a], [b]) => (a < b ? -1 : 1))
			.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`)
			.join(",")}}`;
	};
	const genesis = "0".repeat(64);
	const hash = createHash("sha256")
		.update(`${genesis}|${stable(core)}`)
		.digest("hex");
	const legacyEvent = {
		id: "legacy-1",
		...core,
		prevHash: genesis,
		hash,
		tier: "hot" as const,
	};
	assert.equal(verifyAuditChain([legacyEvent]), true);
	assert.equal(
		verifyAuditChain([{ ...legacyEvent, actorName: "Tampered" }]),
		false,
	);
});

// --- Interceptor harness -------------------------------------------------

function fakeContext(request: Record<string, unknown>) {
	const response = {
		statusCode: 200,
		headers: {} as Record<string, string>,
		setHeader(name: string, value: string) {
			this.headers[name] = value;
		},
	};
	return {
		response,
		context: {
			switchToHttp: () => ({
				getRequest: () => request,
				getResponse: () => response,
			}),
		} as never,
	};
}

function mutationRequest(overrides: Record<string, unknown> = {}) {
	return {
		method: "POST",
		originalUrl: `/v1/orgs/${TENANT_A}/catalog/products`,
		params: { orgId: TENANT_A },
		query: {},
		body: { name: "Điện thoại X", price: 100, apiKey: "sk-secret" },
		headers: {
			"x-actor-id": ACTOR,
			"x-actor-permissions": "catalog.manage",
			"user-agent": "MER Admin Test",
		},
		socket: { remoteAddress: "203.0.113.7" },
		...overrides,
	};
}

test("interceptor generic-logs a mutation the service did not log", async () => {
	const store = new AuditStore();
	const interceptor = new AuditLogInterceptor(store);
	const { context, response } = fakeContext(mutationRequest());
	const result = await lastValueFrom(
		interceptor.intercept(context, {
			handle: () =>
				of({ data: { id: "product-9", name: "Điện thoại X" } }),
		} as never),
	);
	assert.deepEqual(result, {
		data: { id: "product-9", name: "Điện thoại X" },
	});
	assert.equal(store.count(TENANT_A), 1);
	const event = store.query(TENANT_A).items[0]!;
	assert.equal(event.action, "catalog.products.create");
	assert.equal(event.module, "catalog");
	assert.equal(event.objectType, "products");
	assert.equal(event.objectId, "product-9");
	assert.equal(event.objectName, "Điện thoại X");
	assert.equal(event.actorId, ACTOR);
	assert.equal(event.ip, "203.0.113.7");
	assert.equal(event.source, "admin");
	assert.equal(event.result, "allowed");
	assert.deepEqual(event.actorPermissions, ["catalog.manage"]);
	assert.equal(event.metadata?.method, "POST");
	assert.ok(response.headers["x-request-id"]);
	assert.equal(event.requestId, response.headers["x-request-id"]);
});

test("interceptor does not duplicate when the service already logged", async () => {
	const store = new AuditStore();
	const interceptor = new AuditLogInterceptor(store);
	const { context } = fakeContext(mutationRequest());
	await lastValueFrom(
		interceptor.intercept(context, {
			handle: () => {
				// Service-level append inherits the ambient context.
				const event = append(store, { action: "product.created" });
				assert.equal(event.ip, "203.0.113.7");
				assert.equal(event.source, "admin");
				return of({ data: { id: "product-1" } });
			},
		} as never),
	);
	assert.equal(store.count(TENANT_A), 1);
	assert.equal(store.query(TENANT_A).items[0]?.action, "product.created");
});

test("interceptor logs denied 403 and error mutations without body values", async () => {
	const store = new AuditStore();
	const interceptor = new AuditLogInterceptor(store);
	const denied = fakeContext(
		mutationRequest({
			method: "DELETE",
			originalUrl: `/v1/orgs/${TENANT_A}/catalog/products/product-1`,
			body: { reason: "secret reason" },
		}),
	);
	await assert.rejects(
		lastValueFrom(
			interceptor.intercept(denied.context, {
				handle: () =>
					throwError(() => ({ status: 403, code: "FORBIDDEN" })),
			} as never),
		),
	);
	const failed = fakeContext(mutationRequest());
	await assert.rejects(
		lastValueFrom(
			interceptor.intercept(failed.context, {
				handle: () => throwError(() => new Error("boom")),
			} as never),
		),
	);
	const events = store.query(TENANT_A, {}, { pageSize: 10 }).items;
	assert.equal(events.length, 2);
	const deniedEvent = events.find((event) => event.result === "denied")!;
	assert.equal(deniedEvent.action, "catalog.products.delete");
	assert.equal(deniedEvent.metadata?.outcome, "denied");
	assert.equal(deniedEvent.after, undefined);
	assert.ok(!JSON.stringify(deniedEvent).includes("secret reason"));
	const errorEvent = events.find(
		(event) => event.metadata?.outcome === "error",
	)!;
	assert.equal(errorEvent.result, undefined);
	assert.equal(errorEvent.metadata?.status, 500);
	assert.ok(!JSON.stringify(errorEvent).includes("sk-secret"));
});

test("interceptor logs audit.view / audit.export once per read", async () => {
	const store = new AuditStore();
	append(store);
	const interceptor = new AuditLogInterceptor(store);
	const list = fakeContext(
		mutationRequest({
			method: "GET",
			originalUrl: `/v1/orgs/${TENANT_A}/audit-logs`,
			query: { q: "dien thoai", module: "catalog" },
			body: undefined,
		}),
	);
	await lastValueFrom(
		interceptor.intercept(list.context, {
			handle: () => of({ data: { items: [] } }),
		} as never),
	);
	const exported = fakeContext(
		mutationRequest({
			method: "GET",
			originalUrl: `/v1/orgs/${TENANT_A}/audit-logs/export.csv`,
			query: {},
			body: undefined,
		}),
	);
	await lastValueFrom(
		interceptor.intercept(exported.context, {
			handle: () => of("csv"),
		} as never),
	);
	const exportedXlsx = fakeContext(
		mutationRequest({
			method: "GET",
			originalUrl: `/v1/orgs/${TENANT_A}/audit-logs/export.xlsx`,
			query: {},
			body: undefined,
		}),
	);
	await lastValueFrom(
		interceptor.intercept(exportedXlsx.context, {
			handle: () => of(Buffer.from("PK")),
		} as never),
	);
	const actions = store
		.query(TENANT_A, {}, { pageSize: 10 })
		.items.map((event) => event.action);
	assert.deepEqual(actions, [
		"audit.export",
		"audit.export",
		"audit.view",
		"catalog.product.updated",
	]);
	const view = store.query(TENANT_A, { action: "audit.view" }).items[0]!;
	assert.equal(
		(view.metadata?.filter as Record<string, unknown>)?.q,
		"dien thoai",
	);
});

// --- Guard ---------------------------------------------------------------

function guardContext(request: Record<string, unknown>, permission?: string) {
	return {
		context: {
			getClass: () => class Dummy {},
			getHandler: () => function handler() {},
			switchToHttp: () => ({
				getRequest: () => request,
				getResponse: () => ({ setHeader: () => undefined }),
			}),
		} as never,
		reflector: {
			get: (key: string) =>
				key === "mer:required-permission" ? permission : undefined,
		} as never,
	};
}

test("guard logs permission denial and unauthenticated, never the token", async () => {
	const store = new AuditStore();
	const db = {
		query: async () => [
			{
				tenant_id: TENANT_A,
				account_id: ACTOR,
				permissions: ["catalog.read", "orders.create"],
			},
		],
	};
	const { context, reflector } = guardContext(
		{
			headers: {
				authorization: `Bearer ${"a".repeat(48)}`,
				"user-agent": "Test UA",
			},
			params: { orgId: TENANT_A },
			method: "POST",
			originalUrl: `/v1/orgs/${TENANT_A}/catalog/products`,
			socket: { remoteAddress: "203.0.113.8" },
		},
		"catalog.manage",
	);
	const guard = new SessionGuard(db as never, reflector, store);
	await assert.rejects(guard.canActivate(context));
	assert.equal(store.count(TENANT_A), 1);
	const denied = store.query(TENANT_A).items[0]!;
	assert.equal(denied.action, "authz.denied");
	assert.equal(denied.result, "denied");
	assert.equal(denied.actorId, ACTOR);
	assert.equal(denied.metadata?.reason, "missing_permission");
	assert.equal(denied.metadata?.requiredPermission, "catalog.manage");
	assert.equal(denied.ip, "203.0.113.8");
	assert.ok(!JSON.stringify(denied).includes("a".repeat(48)));

	// No token at all, org in path: 401 logged against that tenant.
	const anon = guardContext(
		{
			headers: {},
			params: { orgId: TENANT_B },
			method: "GET",
			originalUrl: `/v1/orgs/${TENANT_B}/catalog/products`,
		},
		"catalog.read",
	);
	const anonGuard = new SessionGuard(db as never, anon.reflector, store);
	await assert.rejects(anonGuard.canActivate(anon.context));
	const unauthenticated = store.query(TENANT_B).items[0]!;
	assert.equal(unauthenticated.action, "auth.unauthenticated");
	assert.equal(unauthenticated.actorId, "unknown");
	assert.equal(unauthenticated.result, "denied");

	// Guard without an audit store (old tests) still refuses cleanly.
	const bare = new SessionGuard(db as never, reflector);
	await assert.rejects(
		bare.canActivate(
			guardContext(
				{
					headers: { authorization: `Bearer ${"b".repeat(48)}` },
					params: { orgId: TENANT_A },
					method: "POST",
					originalUrl: `/v1/orgs/${TENANT_A}/catalog/products`,
				},
				"catalog.manage",
			).context,
		),
	);
});

// --- Query surface ---------------------------------------------------------

test("tenant isolation, diacritics search, filters, history, options", () => {
	const store = new AuditStore();
	append(store, {
		actorName: "Nguyễn Văn A",
		module: "catalog",
		source: "admin",
		result: "allowed",
		objectName: "Điện thoại X",
		timestamp: 2000,
		after: { name: "Điện thoại X", price: 200 },
	});
	append(store, {
		action: "catalog.product.deleted",
		module: "catalog",
		source: "api",
		result: "denied",
		timestamp: 3000,
	});
	append(store, { tenantId: TENANT_B, objectName: "Điện thoại Y" });

	const query = new QueryAuditLogs(store);
	// Search without diacritics finds the Vietnamese object name,
	// and never crosses tenants.
	assert.equal(query.execute(TENANT_A, { q: "dien thoai" }).total, 1);
	assert.equal(query.execute(TENANT_B, { q: "dien thoai x" }).total, 0);
	assert.equal(query.execute(TENANT_A, { q: "nguyen van" }).total, 1);
	assert.equal(
		query.execute(TENANT_A, { module: "catalog", source: "api" }).total,
		1,
	);
	assert.equal(query.execute(TENANT_A, { result: "denied" }).total, 1);

	const history = query.recordHistory(TENANT_A, "product", "product-1");
	assert.equal(history.total, 2);
	assert.equal(history.items[0]?.action, "catalog.product.deleted");
	assert.equal(
		query.recordHistory(TENANT_B, "product", "product-1").total,
		1,
	);

	const options = query.options(TENANT_A);
	assert.deepEqual(options.modules, ["catalog"]);
	assert.ok(options.actions.includes("catalog.product.deleted"));
	assert.equal(options.actors[0]?.name, "Nguyễn Văn A");
	assert.ok(options.sources.includes("pos"));
	assert.deepEqual(options.results, ["allowed", "denied"]);
});

test("export.csv carries new columns and honours search filter", () => {
	const store = new AuditStore();
	append(store, {
		actorName: "Nguyễn Văn A",
		module: "catalog",
		source: "admin",
		result: "allowed",
		ip: "203.0.113.9",
		objectName: "Điện thoại X",
		after: { name: "Điện thoại X", price: 200 },
	});
	append(store, { objectId: "product-2", objectName: "Laptop Y" });
	const query = new QueryAuditLogs(store);
	const csv = query.exportCsv(TENANT_A, { q: "dien thoai" });
	const [header, ...rows] = csv.trim().split("\n");
	for (const column of [
		"actorName",
		"module",
		"source",
		"result",
		"ip",
		"changedFields",
	]) {
		assert.ok(header!.includes(column), `missing column ${column}`);
	}
	assert.equal(rows.length, 1);
	assert.ok(rows[0]!.includes("203.0.113.9"));
	assert.ok(rows[0]!.includes("name;price"));
});

test("export.xlsx is a real OOXML workbook with filtered rows, redacted", () => {
	const store = new AuditStore();
	append(store, {
		actorName: "Nguyễn Văn A",
		module: "catalog",
		source: "admin",
		result: "allowed",
		objectName: "=2+5 Điện thoại X",
		after: { name: "Điện thoại X", price: 200 },
	});
	append(store, { objectId: "product-2", objectName: "Laptop Y" });
	const query = new QueryAuditLogs(store);
	const xlsx = query.exportXlsx(TENANT_A, { q: "dien thoai" });
	// ZIP local-file signature + stored OOXML parts.
	assert.equal(xlsx.subarray(0, 2).toString("latin1"), "PK");
	const raw = xlsx.toString("utf8");
	for (const part of [
		"[Content_Types].xml",
		"xl/workbook.xml",
		"xl/worksheets/sheet1.xml",
		"changedFields",
		"Nguyễn Văn A",
		"inlineStr",
	]) {
		assert.ok(raw.includes(part), `missing ${part}`);
	}
	// Filter honoured, before/after values never exported.
	assert.ok(!raw.includes("Laptop Y"));
	assert.ok(!raw.includes(">200<"));
	// Formula-looking text stays an inline string, never a formula cell.
	assert.ok(!raw.includes("<f>"));
});

test("retention stats + apply marks cold per tenant, chain intact", () => {
	const store = new AuditStore();
	const now = Date.now();
	append(store, { timestamp: now - 100 * 24 * 60 * 60 * 1000 });
	append(store, { timestamp: now });
	append(store, {
		tenantId: TENANT_B,
		timestamp: now - 100 * 24 * 60 * 60 * 1000,
	});
	const query = new QueryAuditLogs(store);
	assert.deepEqual(query.retention(TENANT_A), {
		tenantId: TENANT_A,
		policy: { hotRetentionDays: 90 },
		total: 2,
		hot: 2,
		cold: 0,
	});
	const applied = query.applyRetention(TENANT_A, { now });
	assert.equal(applied.markedCold, 1);
	assert.equal(applied.hot, 1);
	assert.equal(applied.cold, 1);
	// Other tenant untouched by a tenant-scoped sweep.
	assert.equal(query.retention(TENANT_B).cold, 0);
	assert.equal(store.verifyChain(TENANT_A), true);
});

test("onAppend sink mirrors events; DB sink queues and retries on error", async () => {
	const seen: string[] = [];
	const store = new AuditStore(undefined, {
		onAppend: (event) => {
			seen.push(event.id);
		},
	});
	append(store);
	assert.equal(seen.length, 1);

	// Throwing sink never fails the append.
	store.setAppendSink(() => {
		throw new Error("sink down");
	});
	append(store);
	assert.equal(store.count(TENANT_A), 2);

	// DB mirror: failure queues for retry with backoff instead of
	// disabling the sink for the process (Muse 006 work 003).
	let calls = 0;
	const sink = createAuditEventsSink(
		{
			query: async () => {
				calls += 1;
				throw new Error("relation audit_events does not exist");
			},
		},
		{ logger: { error: () => undefined, info: () => undefined } },
	)!;
	const event = append(store);
	await sink(event);
	await sink(event);
	assert.equal(calls, 1, "cooldown holds the retry");
	assert.equal(sink.health().state, "degraded");
	assert.equal(sink.health().queued, 1);
	await sink.flush();
	assert.equal(calls, 2, "forced flush retries the queued event");

	// Happy path passes redacted, parameterised values.
	const captured: unknown[][] = [];
	const okSink = createAuditEventsSink({
		query: async (_sql: string, params?: unknown[]) => {
			captured.push(params ?? []);
			return [];
		},
	})!;
	await okSink(event);
	assert.equal(captured[0]?.[0], event.id);
	assert.equal(captured[0]?.[1], TENANT_A);
});

test("migration 019 is append-only and idempotent-shaped", () => {
	const sql = readFileSync(
		join(process.cwd(), "database/migrations/019-audit-logs.sql"),
		"utf8",
	);
	assert.ok(sql.includes("CREATE TABLE IF NOT EXISTS audit_events"));
	assert.ok(sql.includes("audit_events_tenant_created_idx"));
	assert.ok(sql.includes("audit_events_tenant_object_created_idx"));
	assert.ok(sql.includes("BEFORE UPDATE OR DELETE"));
	assert.ok(sql.includes("only tier may change"));
	assert.ok(!/DROP TABLE|TRUNCATE/i.test(sql));
});
