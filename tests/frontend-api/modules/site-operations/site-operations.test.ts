import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
const suffix = randomUUID().slice(0, 8);

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("provision/checklist/go-live/suspend/resume through the frontend client", async () => {
	const result: any = await lib.platformAction(
		owner.tenantId,
		"site-operations",
		"/provision",
		{
			blueprintCode: "news",
			siteCode: `fe-ops-${suffix}`,
			siteName: "Ops FE",
			domains: [`fe-ops-${suffix}.example.vn`],
			customerName: "Công ty FE",
			contactEmail: "lienhe@fe.vn",
		},
	);
	const operation = result.operation;
	assert.equal(operation.status, "provisioning");

	const operations = await lib.platformList(
		owner.tenantId,
		"site-operations",
		"/operations",
	);
	assert.ok(operations.some((o) => o.id === operation.id));
	const one = await lib.platformList(
		owner.tenantId,
		"site-operations",
		`/operations/${operation.id}`,
	);
	assert.equal(one[0]?.siteCode, `fe-ops-${suffix}`);

	await assert.rejects(
		lib.platformAction(
			owner.tenantId,
			"site-operations",
			`/operations/${operation.id}/go-live`,
		),
		(error: any) =>
			error.status === 409 && error.code === "HANDOVER_INCOMPLETE",
	);
	let current = operation;
	for (const item of operation.checklist) {
		current = await lib.platformAction(
			owner.tenantId,
			"site-operations",
			`/operations/${operation.id}/checklist/${item.key}/complete`,
			{ note: "đã xong" },
		);
	}
	assert.equal(current.status, "handover");
	const live: any = await lib.platformAction(
		owner.tenantId,
		"site-operations",
		`/operations/${operation.id}/go-live`,
	);
	assert.equal(live.status, "live");
	const suspended: any = await lib.platformAction(
		owner.tenantId,
		"site-operations",
		`/operations/${operation.id}/suspend`,
	);
	assert.equal(suspended.status, "suspended");
	const resumed: any = await lib.platformAction(
		owner.tenantId,
		"site-operations",
		`/operations/${operation.id}/resume`,
	);
	assert.equal(resumed.status, "live");
});

test("upgrade wave create/list/run through the frontend client", async () => {
	const operations = await lib.platformList(
		owner.tenantId,
		"site-operations",
		"/operations",
	);
	const siteId = String(operations[0]?.siteId);
	const wave: any = await lib.platformCreate(
		owner.tenantId,
		"site-operations",
		"/upgrade-waves",
		{
			name: "Đợt FE",
			targetVersion: "2.1.0",
			siteIds: [siteId],
		},
	);
	assert.equal(wave.status, "planned");
	const waves = await lib.platformList(
		owner.tenantId,
		"site-operations",
		"/upgrade-waves",
	);
	assert.ok(waves.some((w) => w.id === wave.id));
	const one = await lib.platformList(
		owner.tenantId,
		"site-operations",
		`/upgrade-waves/${wave.id}`,
	);
	assert.equal(one[0]?.name, "Đợt FE");
	const ran: any = await lib.platformAction(
		owner.tenantId,
		"site-operations",
		`/upgrade-waves/${wave.id}/run`,
	);
	assert.ok(["completed", "completed_with_conflicts"].includes(ran.status));
	await assert.rejects(
		lib.platformAction(
			owner.tenantId,
			"site-operations",
			`/upgrade-waves/${wave.id}/run`,
		),
		(error: any) =>
			error.status === 409 && error.code === "UPGRADE_WAVE_ALREADY_RUN",
	);
});

test("errors: validation maps to MerApiError", async () => {
	await assert.rejects(
		lib.platformCreate(
			owner.tenantId,
			"site-operations",
			"/upgrade-waves",
			{
				name: "",
				targetVersion: "sai",
				siteIds: [],
			},
		),
		(error: any) =>
			error.status === 400 &&
			error.code === "VALIDATION_FAILED" &&
			error.details.fields.length >= 3,
	);
	await assert.rejects(
		lib.platformList(
			owner.tenantId,
			"site-operations",
			`/operations/${randomUUID()}`,
		),
		(error: any) =>
			error.status === 404 && error.code === "SITE_OPERATION_NOT_FOUND",
	);
});
