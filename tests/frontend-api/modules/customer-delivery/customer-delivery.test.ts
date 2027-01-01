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

test("customer-delivery lifecycle through the frontend client", async () => {
	const org = owner.tenantId;
	const project: any = await lib.platformCreate(
		org,
		"customer-delivery",
		"/projects",
		{ name: "Bàn giao FE", customerName: "Khách FE" },
	);
	assert.equal(project.packageTier, "starter");
	assert.equal(project.status, "draft");

	const milestone: any = await lib.platformCreate(
		org,
		"customer-delivery",
		"/milestones",
		{ projectId: project.id, title: "UAT FE" },
	);
	assert.equal(milestone.projectId, project.id);

	const projects = await lib.platformList(org, "customer-delivery", "/projects");
	assert.ok(projects.some((row: any) => row.id === project.id));

	const updated: any = await lib.platformUpdate(
		org,
		"customer-delivery",
		`/projects/${project.id}`,
		{ status: "in-progress" },
	);
	assert.equal(updated.status, "in-progress");

	await lib.platformDelete(org, "customer-delivery", `/milestones/${milestone.id}`);
	await lib.platformDelete(org, "customer-delivery", `/projects/${project.id}`);
});
