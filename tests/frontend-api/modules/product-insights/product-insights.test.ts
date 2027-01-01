import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("product-insights lifecycle through the frontend client", async () => {
	const org = owner.tenantId;
	const metric: any = await lib.platformCreate(
		org,
		"product-insights",
		"/metrics",
		{ code: "fe-orders", name: "Đơn FE" },
	);
	assert.equal(metric.unit, "count");

	const snapshot: any = await lib.platformCreate(
		org,
		"product-insights",
		"/snapshots",
		{ metricId: metric.id, periodLabel: "2027-01", value: 42 },
	);
	assert.equal(snapshot.source, "manual");

	const metrics = await lib.platformList(org, "product-insights", "/metrics");
	assert.ok(metrics.some((row: any) => row.id === metric.id));

	await lib.platformDelete(org, "product-insights", `/snapshots/${snapshot.id}`);
	await lib.platformDelete(org, "product-insights", `/metrics/${metric.id}`);
});
