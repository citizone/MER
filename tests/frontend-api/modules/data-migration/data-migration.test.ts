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

test("data-migration lifecycle through the frontend client", async () => {
	const org = owner.tenantId;
	const job: any = await lib.platformCreate(org, "data-migration", "/jobs", {
		name: "Nhập hàng FE",
	});
	assert.equal(job.sourceSystem, "kiotviet");
	assert.equal(job.entityType, "products");

	const mapping: any = await lib.platformCreate(
		org,
		"data-migration",
		"/mappings",
		{ jobId: job.id, sourceField: "ma_hang", targetField: "sku" },
	);
	assert.equal(mapping.transform, "none");

	const jobs = await lib.platformList(org, "data-migration", "/jobs");
	assert.ok(jobs.some((row: any) => row.id === job.id));

	await lib.platformDelete(org, "data-migration", `/mappings/${mapping.id}`);
	await lib.platformDelete(org, "data-migration", `/jobs/${job.id}`);
});
