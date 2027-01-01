import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";

/** rxjs is an apps/api dependency, not a root one: load it from there. */
const { lastValueFrom, of } = createRequire(
	join(process.cwd(), "apps/api/package.json"),
)("rxjs") as {
	lastValueFrom: <T>(source: unknown) => Promise<T>;
	of: (value: unknown) => never;
};
import {
	AuditStore,
	deriveAuditModule,
} from "../../packages/backend-platform/src/audit/audit-store";
import { isClientAuditSource } from "../../packages/backend-platform/src/audit/audit-event";
import {
	AuditLogInterceptor,
	auditClientIp,
} from "../../apps/api/src/audit-log.interceptor";
import { SessionGuard } from "../../apps/api/src/session.guard";

const TENANT = "11111111-1111-4111-8111-111111111111";
const ACTOR = "33333333-3333-4333-8333-333333333333";

function append(
	store: AuditStore,
	action: string,
	overrides: Record<string, unknown> = {},
) {
	return store.append({
		tenantId: TENANT,
		actorId: ACTOR,
		action,
		objectType: "record",
		objectId: "record-1",
		...overrides,
	} as Parameters<AuditStore["append"]>[0]);
}

test("module derives from action prefix when caller omits it", () => {
	const store = new AuditStore();
	assert.equal(append(store, "crm.lead-created").module, "customer-crm");
	assert.equal(
		append(store, "inventory.stock-adjusted").module,
		"catalog-inventory",
	);
	assert.equal(append(store, "pos.order-completed").module, "pos-sales");
	assert.equal(
		append(store, "supplier-portal.po-confirmed").module,
		"supplier-portal",
	);
	assert.equal(
		append(store, "projects.task-completed").module,
		"projects-tasks",
	);
	assert.equal(append(store, "authz.denied").module, "user-accounts");
	assert.equal(append(store, "audit.view").module, "audit-activity");
	// Prefix that already is the module slug (delivery-crud, generic).
	assert.equal(
		append(store, "delivery-cod.shipments.create").module,
		"delivery-cod",
	);
	// Explicit module always wins over derivation.
	assert.equal(
		append(store, "crm.lead-created", { module: "customer-crm" }).module,
		"customer-crm",
	);
	assert.equal(
		append(store, "crm.lead-created", { module: "custom" }).module,
		"custom",
	);
	// Module filter + options now find the previously module-less events.
	assert.equal(store.query(TENANT, { module: "customer-crm" }).total, 2);
	assert.ok(store.options(TENANT).modules.includes("catalog-inventory"));
	assert.equal(store.verifyChain(TENANT), true);
	assert.equal(deriveAuditModule(""), undefined);
	assert.equal(deriveAuditModule(".hidden"), undefined);
});

test("only client-declarable sources pass the header whitelist", () => {
	for (const source of ["admin", "api", "pos", "storefront"])
		assert.equal(isClientAuditSource(source), true, source);
	for (const source of ["system", "seed", "job", "root", "", undefined])
		assert.equal(isClientAuditSource(source), false, String(source));
});

function fakeContext(request: Record<string, unknown>) {
	const response = {
		statusCode: 200,
		setHeader: () => undefined,
	};
	return {
		switchToHttp: () => ({
			getRequest: () => request,
			getResponse: () => response,
		}),
	} as never;
}

function mutationRequest(overrides: Record<string, unknown> = {}) {
	return {
		method: "POST",
		originalUrl: `/v1/orgs/${TENANT}/catalog/products`,
		params: { orgId: TENANT },
		query: {},
		body: { name: "Điện thoại X" },
		headers: {
			"x-actor-id": ACTOR,
			"x-actor-permissions": "catalog.manage",
			"user-agent": "MER Admin Test",
		},
		socket: { remoteAddress: "203.0.113.7" },
		...overrides,
	};
}

async function runMutation(
	store: AuditStore,
	request: Record<string, unknown>,
) {
	const interceptor = new AuditLogInterceptor(store);
	await lastValueFrom(
		interceptor.intercept(fakeContext(request), {
			handle: () => of({ data: { id: "product-9" } }),
		} as never),
	);
	return store.query(TENANT).items[0]!;
}

test("interceptor ignores forged system/seed/job x-mer-source", async () => {
	for (const forged of ["system", "seed", "job"]) {
		const store = new AuditStore();
		const event = await runMutation(
			store,
			mutationRequest({
				headers: {
					"x-actor-id": ACTOR,
					"x-actor-permissions": "catalog.manage",
					"x-mer-source": forged,
				},
			}),
		);
		assert.equal(event.source, "admin", forged);
	}
	// A legitimately declared client source is still honoured.
	const store = new AuditStore();
	const event = await runMutation(
		store,
		mutationRequest({
			headers: {
				"x-actor-id": ACTOR,
				"x-actor-permissions": "catalog.manage",
				"x-mer-source": "pos",
			},
		}),
	);
	assert.equal(event.source, "pos");
});

test("audit IP is proxy-aware and XFF-spoof-proof", async () => {
	const previous = process.env.API_TRUST_PROXY;
	try {
		// Proxy not trusted: spoofed X-Forwarded-For is ignored, the
		// socket/req.ip address is recorded.
		delete process.env.API_TRUST_PROXY;
		assert.equal(
			auditClientIp({
				headers: { "x-forwarded-for": "1.2.3.4" },
				socket: { remoteAddress: "203.0.113.7" },
			}),
			"203.0.113.7",
		);
		const store = new AuditStore();
		const event = await runMutation(
			store,
			mutationRequest({
				headers: {
					"x-actor-id": ACTOR,
					"x-actor-permissions": "catalog.manage",
					"x-forwarded-for": "1.2.3.4",
				},
			}),
		);
		assert.equal(event.ip, "203.0.113.7");

		// Behind our nginx (trust proxy on): the LAST XFF entry is the
		// real client nginx appended; earlier entries are client-claimed
		// and the socket address is just the proxy.
		process.env.API_TRUST_PROXY = "true";
		assert.equal(
			auditClientIp({
				headers: { "x-forwarded-for": "1.2.3.4, 198.51.100.9" },
				socket: { remoteAddress: "10.0.0.2" },
			}),
			"198.51.100.9",
		);
		// Garbage XFF never lands in the trail.
		assert.equal(
			auditClientIp({
				headers: { "x-forwarded-for": "not-an-ip!!" },
				socket: { remoteAddress: "10.0.0.2" },
			}),
			"10.0.0.2",
		);
	} finally {
		if (previous === undefined) delete process.env.API_TRUST_PROXY;
		else process.env.API_TRUST_PROXY = previous;
	}
});

test("interceptor logs audit.view for sensitive trail reads", async () => {
	const store = new AuditStore();
	const interceptor = new AuditLogInterceptor(store);
	const reads: Array<[string, string, string]> = [
		["alerts", "alerts", "alerts"],
		["alerts/feed", "alerts", "alerts-feed"],
		["anomalies", "anomalies", "anomalies"],
		["options", "options", "options"],
		["retention", "retention", "retention"],
		[`timeline/${ACTOR}`, "timeline", ACTOR],
	];
	for (const [suffix] of reads) {
		await lastValueFrom(
			interceptor.intercept(
				fakeContext(
					mutationRequest({
						method: "GET",
						originalUrl: `/v1/orgs/${TENANT}/audit-logs/${suffix}`,
						body: undefined,
					}),
				),
				{ handle: () => of({ data: {} }) } as never,
			),
		);
	}
	const views = store
		.query(TENANT, { action: "audit.view" }, { pageSize: 20 })
		.items.reverse();
	assert.equal(views.length, reads.length);
	reads.forEach(([, view, objectId], index) => {
		assert.equal(views[index]?.module, "audit-activity");
		assert.equal(views[index]?.metadata?.view, view);
		assert.equal(views[index]?.objectId, objectId);
		assert.equal(views[index]?.result, "allowed");
	});

	// Ordinary reads and unknown audit sub-paths stay unlogged.
	for (const path of [
		`/v1/orgs/${TENANT}/catalog/products`,
		`/v1/orgs/${TENANT}/audit-logs/trace-package`,
	]) {
		await lastValueFrom(
			interceptor.intercept(
				fakeContext(
					mutationRequest({
						method: "GET",
						originalUrl: path,
						body: undefined,
					}),
				),
				{ handle: () => of({ data: {} }) } as never,
			),
		);
	}
	assert.equal(store.count(TENANT), reads.length);
});

test("guard denial ignores forged source and spoofed XFF", async () => {
	const previous = process.env.API_TRUST_PROXY;
	delete process.env.API_TRUST_PROXY;
	try {
		const store = new AuditStore();
		const db = {
			query: async () => [
				{
					tenant_id: TENANT,
					account_id: ACTOR,
					permissions: ["catalog.read"],
				},
			],
		};
		const context = {
			getClass: () => class Dummy {},
			getHandler: () => function handler() {},
			switchToHttp: () => ({
				getRequest: () => ({
					headers: {
						authorization: `Bearer ${"a".repeat(48)}`,
						"x-mer-source": "system",
						"x-forwarded-for": "1.2.3.4",
						"user-agent": "Test UA",
					},
					params: { orgId: TENANT },
					method: "POST",
					originalUrl: `/api/v1/orgs/${TENANT}/catalog/products`,
					socket: { remoteAddress: "203.0.113.8" },
				}),
				getResponse: () => ({ setHeader: () => undefined }),
			}),
		} as never;
		const reflector = {
			get: (key: string) =>
				key === "mer:required-permission"
					? "catalog.manage"
					: undefined,
		} as never;
		const guard = new SessionGuard(db as never, reflector, store);
		await assert.rejects(guard.canActivate(context));
		const denied = store.query(TENANT).items[0]!;
		assert.equal(denied.action, "authz.denied");
		assert.equal(denied.source, "admin");
		assert.equal(denied.ip, "203.0.113.8");
		assert.equal(denied.module, "catalog");
	} finally {
		if (previous === undefined) delete process.env.API_TRUST_PROXY;
		else process.env.API_TRUST_PROXY = previous;
	}
});
