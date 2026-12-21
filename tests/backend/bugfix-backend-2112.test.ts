import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import {
	OutboxStore,
	buildOpenApiDocument,
	mergeLegacyStoreState,
	paginateListIfRequested,
	routeRegistry,
	serializeStoreState,
} from "../../packages/backend-platform/src/index";
import { REPO_ROOT } from "../support/inventory";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../support/api-harness";
import { seedSales } from "../support/sales-test-seed";

/**
 * BUGFIX-2112 (backend stream): route registry / OpenAPI / cross-module
 * outbox regressions.
 *
 * 1. Registry carries declared @Param/@Query/@Body/@HttpCode and the
 *    generated OpenAPI documents the real success status (POST 201),
 *    query params and envelope; the committed v1.json route set must
 *    match the registry route-for-route (coordinator regenerates the
 *    document body on merge — route set drift fails here first).
 * 2. No module may provide a private OutboxStore/TraceStore: 21
 *    modules did, so cross-module events never reached subscribers
 *    (automation webhooks, CRM winback, warehouse/logistics on
 *    omni.order-imported, support on social.ticket-requested).
 * 3. Append schedules dispatch: most publishers never called
 *    dispatchPending(), leaving events pending indefinitely.
 * 4. Legacy per-module outbox/trace snapshots merge into the shared
 *    store instead of being orphaned.
 * 5. List handlers honour page/pageSize instead of ignoring them.
 */

const registry = routeRegistry(REPO_ROOT);

test("registry: 1611 routes, declared params match path (orgId may be unused)", () => {
	assert.equal(registry.length, 1611);
	assert.equal(new Set(registry.map((r) => r.module)).size, 68); // 67 + api-core
	const mismatches: string[] = [];
	for (const route of registry) {
		const pathParams = route.path
			.split("/")
			.filter((s) => s.startsWith(":"))
			.map((s) => s.slice(1));
		for (const declared of route.declaredPathParams)
			if (!pathParams.includes(declared))
				mismatches.push(
					`${route.method} ${route.path}: @Param("${declared}") not in path`,
				);
		for (const param of pathParams)
			if (param !== "orgId" && !route.declaredPathParams.includes(param))
				mismatches.push(
					`${route.method} ${route.path}: :${param} never read by handler`,
				);
	}
	assert.deepEqual(mismatches, []);
});

test("openapi: generated doc matches registry status/query/body; committed route set matches", () => {
	const document = buildOpenApiDocument(registry);
	assert.equal(document["x-mer-route-count"], registry.length);
	let post201 = 0;
	let queryDocumented = 0;
	for (const route of registry) {
		const path = `/api/v1/${route.path.replace(/:([A-Za-z0-9_]+)/g, "{$1}")}`;
		const operation = document.paths[path]?.[route.method.toLowerCase()] as
			Record<string, any> | undefined;
		assert.ok(operation, `${route.method} ${path} missing from OpenAPI`);
		const expectedStatus = String(
			route.httpCode ?? (route.method === "POST" ? 201 : 200),
		);
		assert.ok(
			operation.responses[expectedStatus],
			`${route.method} ${path}: success must be ${expectedStatus}`,
		);
		if (route.method === "POST" && expectedStatus === "201") post201 += 1;
		const documentedQuery = (operation.parameters ?? [])
			.filter((p: any) => p.in === "query")
			.map((p: any) => p.name)
			.sort();
		assert.deepEqual(
			documentedQuery,
			[...route.queryParams].sort(),
			`${route.method} ${path} query params`,
		);
		queryDocumented += documentedQuery.length;
		assert.equal(
			Boolean(operation.requestBody),
			route.hasBody,
			`${route.method} ${path} requestBody vs @Body`,
		);
	}
	assert.ok(post201 > 700, `POST 201 documented (${post201})`);
	assert.ok(
		queryDocumented > 400,
		`query params documented (${queryDocumented})`,
	);

	const committed = JSON.parse(
		readFileSync(
			join(REPO_ROOT, "packages/contracts/openapi/v1.json"),
			"utf8",
		),
	) as typeof document;
	const routeSet = (doc: typeof document) =>
		Object.entries(doc.paths)
			.flatMap(([path, ops]) =>
				Object.keys(ops).map(
					(method) => `${method.toUpperCase()} ${path}`,
				),
			)
			.sort();
	assert.deepEqual(
		routeSet(committed),
		routeSet(document),
		"committed v1.json route set drifted from registry: regenerate OpenAPI",
	);
});

function moduleFiles(dir: string, out: string[] = []): string[] {
	for (const name of readdirSync(dir)) {
		if (name === "node_modules") continue;
		const path = join(dir, name);
		if (statSync(path).isDirectory()) moduleFiles(path, out);
		else if (name.endsWith(".module.ts")) out.push(path);
	}
	return out;
}

test("wiring: no module provides a private OutboxStore/TraceStore", () => {
	const offenders: string[] = [];
	for (const file of moduleFiles(
		join(REPO_ROOT, "packages/backend-modules/src/groups"),
	)) {
		const src = readFileSync(file, "utf8");
		if (/provide:\s*OutboxStore/.test(src))
			offenders.push(
				`${file}: private OutboxStore (use SharedOutboxModule)`,
			);
		if (
			/provide:\s*TraceStore/.test(src) &&
			!file.includes("architecture-operations")
		)
			offenders.push(
				`${file}: private TraceStore (import ArchitectureOperationsModule)`,
			);
	}
	assert.deepEqual(offenders, []);
	// Every registerOutboxHandlers definition must be called by its
	// module factory (automation-api + support-warranty never were).
	const unregistered: string[] = [];
	const walk = (dir: string): string[] => {
		const out: string[] = [];
		for (const name of readdirSync(dir)) {
			if (name === "node_modules") continue;
			const path = join(dir, name);
			if (statSync(path).isDirectory()) out.push(...walk(path));
			else if (name.endsWith(".service.ts")) out.push(path);
		}
		return out;
	};
	for (const file of walk(
		join(REPO_ROOT, "packages/backend-modules/src/groups"),
	)) {
		const src = readFileSync(file, "utf8");
		if (!/registerOutboxHandlers\(outbox/.test(src)) continue;
		const moduleDir = file.split("/application/")[0]!;
		const called = moduleFiles(moduleDir).some((moduleFile) =>
			readFileSync(moduleFile, "utf8").includes(
				".registerOutboxHandlers(outbox)",
			),
		);
		if (!called) unregistered.push(file);
	}
	assert.deepEqual(unregistered, []);
});

test("outbox: append auto-dispatches; eventId collision across tenants refused", async () => {
	const outbox = new OutboxStore();
	const seen: string[] = [];
	outbox.subscribe("crm.customer-created", (envelope) => {
		seen.push(envelope.tenantId);
	});
	const input = {
		eventId: "evt-bugfix-2112",
		type: "crm.customer-created" as const,
		tenantId: "11111111-1111-4111-8111-111111111111",
		correlationId: "corr-1",
		payload: { customerId: "c1", customerType: "individual", name: "A" },
	};
	outbox.append(input);
	outbox.append(input); // idempotent replay, same tenant+type
	assert.throws(
		() =>
			outbox.append({
				...input,
				tenantId: "22222222-2222-4222-8222-222222222222",
			}),
		/different tenant or event type/,
	);
	// No explicit dispatchPending(): append must schedule it.
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.deepEqual(seen, [input.tenantId]);
	assert.equal(outbox.list(input.tenantId)[0]?.status, "dispatched");
});

test("legacy snapshot merge: private outbox records land in shared store, dispatched not redelivered", async () => {
	const legacy = new OutboxStore();
	legacy.append({
		eventId: "legacy-pending-1",
		type: "omni.order-imported",
		tenantId: "11111111-1111-4111-8111-111111111111",
		correlationId: "corr-legacy",
		payload: {
			channelId: "ch1",
			channelType: "marketplace",
			externalOrderId: "EXT-1",
			orderId: "o1",
			customerId: "c1",
			warehouseId: "w1",
			subtotal: 100,
			vatAmount: 10,
			total: 110,
			lineCount: 1,
			lines: [{ sku: "SKU-1", quantity: 1 }],
		},
	});
	const shared = new OutboxStore();
	const seen: string[] = [];
	shared.subscribe("omni.order-imported", (envelope) => {
		seen.push(envelope.eventId);
	});
	mergeLegacyStoreState(shared, serializeStoreState(legacy));
	// Idempotent append identity survives the merge.
	shared.append({
		eventId: "legacy-pending-1",
		type: "omni.order-imported",
		tenantId: "11111111-1111-4111-8111-111111111111",
		correlationId: "corr-legacy",
		payload: {
			channelId: "ch1",
			channelType: "marketplace",
			externalOrderId: "EXT-1",
			orderId: "o1",
			customerId: "c1",
			warehouseId: "w1",
			subtotal: 100,
			vatAmount: 10,
			total: 110,
			lineCount: 1,
			lines: [{ sku: "SKU-1", quantity: 1 }],
		},
	});
	assert.equal(shared.count("11111111-1111-4111-8111-111111111111"), 1);
	shared.scheduleDispatch();
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.deepEqual(seen, ["legacy-pending-1"]);
});

test("paginateListIfRequested: legacy array without params, page slice with params", () => {
	const items = Array.from({ length: 25 }, (_, i) => i + 1);
	assert.deepEqual(paginateListIfRequested(items), items);
	const page2 = paginateListIfRequested(items, "2", "10") as {
		items: number[];
		total: number;
		totalPages: number;
	};
	assert.deepEqual(page2.items, [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
	assert.equal(page2.total, 25);
	assert.equal(page2.totalPages, 3);
});

let api: TestApi;
let owner: TestActor;
let org: string;

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
});

after(async () => {
	await api.close();
});

test("runtime cross-module: omnichannel import reaches automation webhook (shared outbox + auto-dispatch)", async () => {
	const seed = await seedSales(api, owner);
	const hook = await api.request("POST", `/orgs/${org}/automation/webhooks`, {
		token: owner.token,
		body: {
			url: "https://hooks.example.com/mer",
			eventTypes: ["omni.order-imported"],
			secret: "whsec-bugfix-2112",
		},
	});
	assert.equal(hook.status, 201, JSON.stringify(hook.body));
	const channel = await api.request(
		"POST",
		`/orgs/${org}/omnichannel/channels`,
		{
			token: owner.token,
			body: {
				type: "marketplace",
				name: "Shopee",
				warehouseId: seed.warehouseId,
				stockBuffer: 0,
			},
		},
	);
	assert.equal(channel.status, 201, JSON.stringify(channel.body));
	const imported = await api.request(
		"POST",
		`/orgs/${org}/omnichannel/orders/import`,
		{
			token: owner.token,
			body: {
				channelId: channel.body.data.id,
				externalOrderId: "EXT-BUGFIX-2112",
				customerId: seed.customerId,
				lines: [
					{
						sku: "SKU-1",
						quantity: 2,
						unitPrice: 100000,
						vatRate: 0.1,
					},
				],
			},
		},
	);
	assert.equal(imported.status, 201, JSON.stringify(imported.body));
	const order = imported.body.data.order ?? imported.body.data;
	assert.equal(order.total, 220000, "money reconciled subtotal+vat");

	// Dispatch is scheduled on append; poll briefly for the delivery.
	let deliveries: any[] = [];
	for (let attempt = 0; attempt < 20; attempt += 1) {
		const res = await api.request(
			"GET",
			`/orgs/${org}/automation/webhook-deliveries`,
			{ token: owner.token },
		);
		assert.equal(res.status, 200, JSON.stringify(res.body));
		deliveries = res.body.data.items ?? res.body.data;
		if (deliveries.length > 0) break;
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	assert.equal(
		deliveries.length,
		1,
		"automation must receive omni.order-imported from omnichannel",
	);
	assert.equal(deliveries[0].subscriptionId, hook.body.data.id);
	assert.equal(
		deliveries[0].eventType ?? deliveries[0].type,
		"omni.order-imported",
	);

	// Tenant isolation: another org sees no deliveries.
	const other = await api.createActor(api.newTenant(), "owner");
	const foreign = await api.request(
		"GET",
		`/orgs/${org}/automation/webhook-deliveries`,
		{ token: other.token },
	);
	assert.equal(foreign.status, 403);
});

test("runtime pagination: accounting accounts honours page/pageSize, array without params", async () => {
	const all = await api.request("GET", `/orgs/${org}/accounting/accounts`, {
		token: owner.token,
	});
	assert.equal(all.status, 200, JSON.stringify(all.body));
	assert.ok(
		Array.isArray(all.body.data),
		"legacy array shape without params",
	);
	const paged = await api.request(
		"GET",
		`/orgs/${org}/accounting/accounts?page=1&pageSize=2`,
		{ token: owner.token },
	);
	assert.equal(paged.status, 200, JSON.stringify(paged.body));
	assert.equal(paged.body.data.page, 1);
	assert.equal(paged.body.data.pageSize, 2);
	assert.equal(paged.body.data.total, all.body.data.length);
	assert.ok(paged.body.data.items.length <= 2);
});
