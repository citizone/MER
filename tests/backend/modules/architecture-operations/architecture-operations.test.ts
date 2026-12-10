import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import {
	assertEnvelope,
	runRouteMatrix,
} from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
const ops = () => `/orgs/${tenant}/operations`;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
});

after(async () => {
	await api.close();
});

test("route matrix: every architecture-operations route", async () => {
	const routes = await runRouteMatrix(api, "architecture-operations", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 13);
});

test("metrics snapshot and module registry are real catalog data", async () => {
	const metrics = await api.request("GET", `${ops()}/metrics`, {
		token: owner.token,
	});
	assert.equal(metrics.status, 200);
	assertEnvelope(metrics.body, "metrics");
	assert.ok(Array.isArray(metrics.body.data));
	for (const point of metrics.body.data) {
		assert.equal(point.labels.tenantId, tenant);
		assert.equal(typeof point.value, "number");
	}
	const modules = await api.request("GET", `${ops()}/modules`, {
		token: owner.token,
	});
	assert.equal(modules.status, 200);
	assert.ok(modules.body.data.length >= 55);
	const slugs = modules.body.data.map((m: any) => m.slug);
	assert.ok(slugs.includes("user-accounts"));
	assert.ok(slugs.includes("architecture-operations"));
	assert.equal(new Set(slugs).size, slugs.length, "slugs unique");
	for (const mod of modules.body.data) {
		assert.ok(Array.isArray(mod.dependencies));
		assert.ok(mod.group && mod.tier && mod.folder);
	}
	const cross = await api.request("GET", `${ops()}/modules`, {
		token: otherOwner.token,
	});
	assert.equal(cross.status, 403);
});

test("offline sync: accept, duplicate replay, conflict, complete lifecycle", async () => {
	const opId = `op-${randomUUID()}`;
	const batch = {
		deviceId: "device-1",
		operations: [
			{
				clientOpId: opId,
				module: "pos-sales",
				operation: "sale.create",
				payload: { total: 1000 },
			},
			{
				clientOpId: `op-${randomUUID()}`,
				module: "pos-sales",
				operation: "sale.create",
				payload: { total: 2000 },
			},
		],
	};
	const first = await api.request("POST", `${ops()}/offline-sync/batch`, {
		token: owner.token,
		body: batch,
	});
	assert.equal(first.status, 201);
	assert.deepEqual(first.body.data.summary, {
		accepted: 2,
		duplicate: 0,
		conflict: 0,
	});

	// Exact replay is deduplicated, not applied twice.
	const replay = await api.request("POST", `${ops()}/offline-sync/batch`, {
		token: owner.token,
		body: batch,
	});
	assert.equal(replay.body.data.summary.duplicate, 2);
	assert.equal(
		replay.body.data.outcomes[0].operationId,
		first.body.data.outcomes[0].operationId,
	);

	// Same clientOpId with a different payload is a conflict.
	const conflict = await api.request("POST", `${ops()}/offline-sync/batch`, {
		token: owner.token,
		body: {
			operations: [
				{
					clientOpId: opId,
					module: "pos-sales",
					operation: "sale.create",
					payload: { total: 9999 },
				},
			],
		},
	});
	assert.equal(conflict.body.data.summary.conflict, 1);

	const listed = await api.request(
		"GET",
		`${ops()}/offline-sync/operations?status=accepted&deviceId=device-1`,
		{ token: owner.token },
	);
	assert.equal(listed.status, 200);
	assert.equal(listed.body.data.operations.length, 2);
	assert.equal(listed.body.data.summary.accepted, 2);
	// Newest first.
	assert.ok(
		listed.body.data.operations[0].receivedAt >=
			listed.body.data.operations[1].receivedAt,
	);

	const completed = await api.request(
		"POST",
		`${ops()}/offline-sync/operations/${opId}/complete`,
		{ token: owner.token, body: { status: "applied", resultRef: "sale-1" } },
	);
	assert.equal(completed.status, 201);
	assert.equal(completed.body.data.status, "applied");
	// Idempotent replay of the same final status.
	const again = await api.request(
		"POST",
		`${ops()}/offline-sync/operations/${opId}/complete`,
		{ token: owner.token, body: { status: "applied" } },
	);
	assert.equal(again.status, 201);
	assert.equal(again.body.data.status, "applied");
	// Flipping a final status conflicts.
	const flip = await api.request(
		"POST",
		`${ops()}/offline-sync/operations/${opId}/complete`,
		{ token: owner.token, body: { status: "failed" } },
	);
	assert.equal(flip.status, 409);
	assertEnvelope(flip.body, "offline flip");

	const missing = await api.request(
		"POST",
		`${ops()}/offline-sync/operations/nope-${randomUUID()}/complete`,
		{ token: owner.token, body: { status: "applied" } },
	);
	assert.equal(missing.status, 404);

	// Tenant isolation: the other tenant sees none of these operations.
	const otherList = await api.request(
		"GET",
		`/orgs/${otherOwner.tenantId}/operations/offline-sync/operations`,
		{ token: otherOwner.token },
	);
	assert.equal(otherList.body.data.operations.length, 0);
});

test("offline sync validation boundaries", async () => {
	for (const body of [
		{},
		{ operations: [] },
		{ operations: "x" },
		{ operations: [null] },
		{ operations: [{ clientOpId: "", module: "m", operation: "o" }] },
		{ operations: [{ clientOpId: 42, module: "m", operation: "o" }] },
		{
			operations: [
				{ clientOpId: "x", module: "m", operation: "o", payload: [1] },
			],
		},
		{
			operations: Array.from({ length: 501 }, (_, i) => ({
				clientOpId: `bulk-${i}`,
				module: "m",
				operation: "o",
			})),
		},
	]) {
		const res = await api.request("POST", `${ops()}/offline-sync/batch`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body).slice(0, 60)} -> ${res.status}`,
		);
		assertEnvelope(res.body, "offline validation");
	}
	const badStatus = await api.request(
		"POST",
		`${ops()}/offline-sync/operations/whatever/complete`,
		{ token: owner.token, body: { status: "done" } },
	);
	assert.ok(badStatus.status >= 400 && badStatus.status < 500);
});

test("backup schedules, due drills and completion lifecycle", async () => {
	const created = await api.request("POST", `${ops()}/backup-schedules`, {
		token: owner.token,
		body: {
			name: "Nightly",
			frequencyDays: 1,
			retentionDays: 30,
			nextRunAt: Date.now() - 1000,
		},
	});
	assert.equal(created.status, 201);
	assert.equal(created.body.data.enabled, true);
	assert.equal(created.body.data.tenantId, tenant);

	for (const body of [
		{},
		{ name: "", frequencyDays: 1 },
		{ name: "x", frequencyDays: 0 },
		{ name: "x", frequencyDays: 366 },
		{ name: "x", frequencyDays: 1.5 },
		{ name: "x", frequencyDays: "1" },
		{ name: "x".repeat(121), frequencyDays: 1 },
		{ name: "x", frequencyDays: 1, retentionDays: 0 },
	]) {
		const res = await api.request("POST", `${ops()}/backup-schedules`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body).slice(0, 50)} -> ${res.status}`,
		);
	}

	const schedules = await api.request("GET", `${ops()}/backup-schedules`, {
		token: owner.token,
	});
	assert.ok(schedules.body.data.some((s: any) => s.id === created.body.data.id));

	const runDue = await api.request(
		"POST",
		`${ops()}/backup-schedules/run-due`,
		{ token: owner.token, body: {} },
	);
	assert.equal(runDue.status, 201);
	const drill = runDue.body.data.find(
		(d: any) => d.scheduleId === created.body.data.id,
	);
	assert.ok(drill, "due schedule creates a drill");
	assert.equal(drill.status, "awaiting-evidence");
	// Running again does not duplicate the open drill.
	const rerun = await api.request("POST", `${ops()}/backup-schedules/run-due`, {
		token: owner.token,
		body: {},
	});
	assert.ok(
		!rerun.body.data.some((d: any) => d.scheduleId === created.body.data.id),
	);

	const badComplete = await api.request(
		"POST",
		`${ops()}/backup-drills/${drill.id}/complete`,
		{ token: owner.token, body: { backupRef: "s3://b/1" } },
	);
	assert.ok(badComplete.status >= 400 && badComplete.status < 500);

	const completed = await api.request(
		"POST",
		`${ops()}/backup-drills/${drill.id}/complete`,
		{
			token: owner.token,
			body: {
				backupRef: "s3://backups/nightly-1",
				checksumVerified: true,
				recordCount: 1234,
				durationMs: 5000,
			},
		},
	);
	assert.equal(completed.status, 201);
	assert.equal(completed.body.data.status, "passed");
	// Completion is final/idempotent.
	const again = await api.request(
		"POST",
		`${ops()}/backup-drills/${drill.id}/complete`,
		{
			token: owner.token,
			body: { backupRef: "s3://other", checksumVerified: false },
		},
	);
	assert.equal(again.body.data.status, "passed");
	assert.equal(again.body.data.backupRef, "s3://backups/nightly-1");

	const drills = await api.request("GET", `${ops()}/backup-drills`, {
		token: owner.token,
	});
	assert.ok(drills.body.data.some((d: any) => d.id === drill.id));

	const missing = await api.request(
		"POST",
		`${ops()}/backup-drills/${randomUUID()}/complete`,
		{
			token: owner.token,
			body: { backupRef: "x", checksumVerified: true },
		},
	);
	assert.equal(missing.status, 404);
});

test("health score reflects offline/backup state; traces are tenant-scoped", async () => {
	const health = await api.request("GET", `${ops()}/health`, {
		token: owner.token,
	});
	assert.equal(health.status, 200);
	assert.ok(health.body.data.score >= 0 && health.body.data.score <= 100);
	assert.ok(["healthy", "warning", "critical"].includes(health.body.data.status));
	assert.ok(Array.isArray(health.body.data.alerts));
	assert.equal(typeof health.body.data.offline.accepted, "number");
	assert.ok(health.body.data.backup.schedules >= 1);

	const traces = await api.request(
		"GET",
		`/orgs/${tenant}/traces?page=1&pageSize=5`,
		{ token: owner.token },
	);
	assert.equal(traces.status, 200);
	assert.ok(Array.isArray(traces.body.data.items));
	assert.ok(
		traces.body.data.items.every((t: any) => t.tenantId === tenant),
	);
	const missing = await api.request(
		"GET",
		`/orgs/${tenant}/traces/${randomUUID()}`,
		{ token: owner.token },
	);
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "TRACE_NOT_FOUND");
	const malformed = await api.request("GET", `/orgs/${tenant}/traces/nope`, {
		token: owner.token,
	});
	assert.equal(malformed.status, 400);
});
