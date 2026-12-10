import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/operations.js");

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/operations.js");
});

after(async () => {
	await api.close();
});

test("listTraces, getMetricsSnapshot, listModuleRegistry map real API data", async () => {
	assert.equal(lib.operationsOrgId(), tenant);
	const traces = await lib.listTraces(tenant, 1, 5);
	assert.ok(Array.isArray(traces.items));
	assert.equal(traces.page, 1);
	assert.equal(traces.pageSize, 5);
	assert.ok(traces.items.every((t) => t.tenantId === tenant));

	const metrics = await lib.getMetricsSnapshot(tenant);
	assert.ok(Array.isArray(metrics));
	assert.ok(metrics.every((m) => m.labels.tenantId === tenant));

	const modules = await lib.listModuleRegistry(tenant);
	assert.ok(modules.length >= 55);
	assert.ok(modules.some((m) => m.slug === "architecture-operations"));
	assert.ok(modules.every((m) => Array.isArray(m.dependencies)));

	await assert.rejects(
		() => lib.listModuleRegistry(api.newTenant()),
		(err: any) => err.status === 403,
	);
	await assert.rejects(
		() => lib.getMetricsSnapshot(api.newTenant()),
		(err: any) => err.status === 403,
	);
});
