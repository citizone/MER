import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
let warehouseId: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;
const base = () => `/orgs/${tenant}/warehouse`;

async function req(method: string, path: string, body?: unknown, expect?: number) {
	const res = await api.request(method, `${base()}${path}`, { token: owner.token, body });
	if (expect !== undefined)
		assert.equal(res.status, expect, `${method} ${path} ${JSON.stringify(res.body).slice(0, 200)}`);
	return res;
}
const items = (data: any) => (Array.isArray(data) ? data : data.items);

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	const wh = await api.request("POST", `/orgs/${tenant}/inventory/warehouses`, {
		token: owner.token,
		body: { code: `WMS${suffix}`, name: "WMS warehouse" },
	});
	assert.equal(wh.status, 201, JSON.stringify(wh.body));
	warehouseId = wh.body.data.id;
	const receipt = await api.request("POST", `/orgs/${tenant}/inventory/receipts`, {
		token: owner.token,
		body: { warehouseId, sku: sku("PICK"), quantity: 50 },
	});
	assert.equal(receipt.status, 201, JSON.stringify(receipt.body));
});

describe("advanced-warehouse route matrix", () => {
	test("every route guarded", async () => {
		const routes = await runRouteMatrix(api, "advanced-warehouse", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 27, `routes=${routes.length}`);
	});
});

describe("advanced-warehouse lifecycle", () => {
	test("zones/bins CRUD, duplicates, in-use delete conflicts, isolation", async () => {
		const zone = (await req("POST", "/zones", { warehouseId, code: `Z${suffix}`, name: "Zone A" }, 201)).body.data;
		const dup = await req("POST", "/zones", { warehouseId, code: `Z${suffix}`, name: "Dup" });
		assert.equal(dup.status, 409);
		assertEnvelope(dup.body, "dup zone");
		assert.equal((await req("GET", `/zones/${zone.id}`, undefined, 200)).body.data.code, `Z${suffix}`);
		const zones = items((await req("GET", `/zones?warehouseId=${warehouseId}`, undefined, 200)).body.data);
		assert.ok(zones.some((z: any) => z.id === zone.id));
		const renamed = await req("PATCH", `/zones/${zone.id}`, { name: "Zone A2" }, 200);
		assert.equal(renamed.body.data.name, "Zone A2");

		const bin = (await req("POST", "/bins", { zoneId: zone.id, code: `BIN${suffix}` }, 201)).body.data;
		const dupBin = await req("POST", "/bins", { zoneId: zone.id, code: `BIN${suffix}` });
		assert.equal(dupBin.status, 409);
		assert.equal((await req("GET", `/bins/${bin.id}`, undefined, 200)).body.data.id, bin.id);
		const bins = items((await req("GET", `/bins?warehouseId=${warehouseId}&zoneId=${zone.id}`, undefined, 200)).body.data);
		assert.ok(bins.some((b: any) => b.id === bin.id));
		const patchedBin = await req("PATCH", `/bins/${bin.id}`, { code: `BIN2${suffix}` }, 200);
		assert.equal(patchedBin.body.data.code, `BIN2${suffix}`);

		const zoneInUse = await req("DELETE", `/zones/${zone.id}`);
		assert.equal(zoneInUse.status, 409);

		const assignment = await req("PUT", "/assignments", { binId: bin.id, sku: sku("PICK") }, 200);
		assert.equal(assignment.body.data.sku, sku("PICK"));
		// idempotent re-assign
		const again = await req("PUT", "/assignments", { binId: bin.id, sku: sku("PICK") }, 200);
		assert.equal(again.body.data.id, assignment.body.data.id);
		const assignments = items((await req("GET", `/assignments?sku=${sku("PICK")}`, undefined, 200)).body.data);
		assert.ok(assignments.some((a: any) => a.binId === bin.id));
		const binInUse = await req("DELETE", `/bins/${bin.id}`);
		assert.equal(binInUse.status, 409);

		const leak = await api.request("GET", `/orgs/${other.tenantId}/warehouse/zones/${zone.id}`, {
			token: other.token,
		});
		assert.equal(leak.status, 404);

		const emptyZone = (await req("POST", "/zones", { warehouseId, code: `ZE${suffix}`, name: "Empty" }, 201)).body.data;
		const emptyBin = (await req("POST", "/bins", { zoneId: emptyZone.id, code: `BE${suffix}` }, 201)).body.data;
		assert.equal((await req("DELETE", `/bins/${emptyBin.id}`, undefined, 200)).status, 200);
		assert.equal((await req("DELETE", `/zones/${emptyZone.id}`, undefined, 200)).status, 200);
		const gone = await req("GET", `/zones/${emptyZone.id}`);
		assert.equal(gone.status, 404);
	});

	test("putaway suggestions + fefo promotions are readable", async () => {
		const suggestions = await req("GET", `/putaway-suggestions?warehouseId=${warehouseId}`, undefined, 200);
		assert.ok(Array.isArray(items(suggestions.body.data)));
		const fefo = await req("GET", `/fefo-promotions?warehouseId=${warehouseId}&withinDays=30`, undefined, 200);
		assert.ok(fefo.body.data !== undefined);
	});

	test("pick tasks: create/confirm/cancel state machine, exceeds stock, actor spoofing", async () => {
		const task = (await req("POST", "/pick-tasks", {
			warehouseId,
			referenceType: "order",
			referenceId: `ord-${suffix}`,
			lines: [{ sku: sku("PICK"), quantity: 5 }],
			actorId: other.accountId,
		}, 201)).body.data;
		assert.equal(task.status, "pending");
		if (task.createdBy) assert.equal(task.createdBy, owner.accountId);
		const list = items((await req("GET", `/pick-tasks?warehouseId=${warehouseId}&status=pending`, undefined, 200)).body.data);
		assert.ok(list.some((t: any) => t.id === task.id));
		assert.equal((await req("GET", `/pick-tasks/${task.id}`, undefined, 200)).body.data.id, task.id);

		const tooMuch = await req("POST", "/pick-tasks", {
			warehouseId,
			referenceType: "order",
			referenceId: `ord2-${suffix}`,
			lines: [{ sku: sku("PICK"), quantity: 100000 }],
		});
		assert.ok(tooMuch.status >= 400 && tooMuch.status < 500, `tooMuch ${tooMuch.status}`);
		for (const body of [
			{ warehouseId, referenceType: "order", referenceId: "x", lines: [] },
			{ warehouseId, referenceType: "order", referenceId: "x", lines: [{ sku: sku("PICK"), quantity: 0 }] },
			{ warehouseId, referenceType: "order", referenceId: "x", lines: [{ sku: sku("PICK"), quantity: "5" }] },
			null,
			{},
		]) {
			const res = await req("POST", "/pick-tasks", body);
			assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status} ${JSON.stringify(res.body).slice(0, 120)}`);
		}

		const confirmed = await req("POST", `/pick-tasks/${task.id}/confirm`, { actorId: other.accountId }, 201);
		assert.equal(confirmed.body.data.status, "picked");
		if (confirmed.body.data.pickedBy) assert.equal(confirmed.body.data.pickedBy, owner.accountId);
		const reconfirm = await req("POST", `/pick-tasks/${task.id}/confirm`, {}, 201);
		assert.equal(reconfirm.body.data.status, "picked");
		assert.equal(reconfirm.body.data.pickedAt, confirmed.body.data.pickedAt, "confirm is idempotent");
		const cancelPicked = await req("POST", `/pick-tasks/${task.id}/cancel`, {});
		assert.ok(cancelPicked.status >= 400 && cancelPicked.status < 500);

		const task2 = (await req("POST", "/pick-tasks", {
			warehouseId,
			referenceType: "order",
			referenceId: `ord3-${suffix}`,
			lines: [{ sku: sku("PICK"), quantity: 1 }],
		}, 201)).body.data;
		const cancelled = await req("POST", `/pick-tasks/${task2.id}/cancel`, {}, 201);
		assert.equal(cancelled.body.data.status, "cancelled");
	});

	test("pick waves + scan, cycle count by location", async () => {
		const task = (await req("POST", "/pick-tasks", {
			warehouseId,
			referenceType: "order",
			referenceId: `wave-${suffix}`,
			lines: [{ sku: sku("PICK"), quantity: 2 }],
		}, 201)).body.data;
		const wave = await req("POST", "/pick-waves", { warehouseId, taskIds: [task.id] }, 201);
		assert.ok(wave.body.data.id);
		const scan = await req("POST", `/pick-waves/${wave.body.data.id}/scan`, { scannedCode: sku("PICK") });
		assert.ok(scan.status < 500, `scan ${scan.status} ${JSON.stringify(scan.body).slice(0, 160)}`);
		const badWave = await req("POST", "/pick-waves", { warehouseId: randomUUID(), taskIds: [] });
		assert.ok(badWave.status >= 400 && badWave.status < 500);
		const cycle = await req("POST", "/cycle-counts/by-location", { warehouseId, binCount: 1 });
		assert.ok(cycle.status < 500, `cycle ${cycle.status} ${JSON.stringify(cycle.body).slice(0, 160)}`);
	});

	test("count sessions: create/count/close, variance, closed rejects counts", async () => {
		const session = (await req("POST", "/count-sessions", { warehouseId, skus: [sku("PICK")] }, 201)).body.data;
		assert.equal(session.status, "open");
		const list = items((await req("GET", `/count-sessions?warehouseId=${warehouseId}&status=open`, undefined, 200)).body.data);
		assert.ok(list.some((s: any) => s.id === session.id));
		assert.equal((await req("GET", `/count-sessions/${session.id}`, undefined, 200)).body.data.id, session.id);
		const counted = await req("POST", `/count-sessions/${session.id}/counts`, {
			sku: sku("PICK"),
			countedQuantity: 43,
		}, 201);
		const line = counted.body.data.lines.find((l: any) => l.sku === sku("PICK"));
		assert.ok(line, JSON.stringify(counted.body.data).slice(0, 200));
		assert.equal(line.countedQuantity, 43);
		const badCount = await req("POST", `/count-sessions/${session.id}/counts`, {
			sku: sku("PICK"),
			countedQuantity: -1,
		});
		assert.ok(badCount.status >= 400 && badCount.status < 500);
		const closed = await req("POST", `/count-sessions/${session.id}/close`, {}, 201);
		assert.equal(closed.body.data.status, "closed");
		const afterClose = await req("POST", `/count-sessions/${session.id}/counts`, {
			sku: sku("PICK"),
			countedQuantity: 1,
		});
		assert.ok(afterClose.status >= 400 && afterClose.status < 500, "closed session rejects counts");
		const reclose = await req("POST", `/count-sessions/${session.id}/close`, {});
		assert.ok(reclose.status < 500);
	});

	test("validation boundaries for zones/bins", async () => {
		for (const [path, body] of [
			["/zones", {}],
			["/zones", null],
			["/zones", { warehouseId, code: "", name: "x" }],
			["/zones", { warehouseId: randomUUID(), code: `ZZ${suffix}`, name: "x" }],
			["/zones", { warehouseId, code: `ZZ${suffix}`, name: "x".repeat(10001) }],
			["/bins", { zoneId: randomUUID(), code: `BB${suffix}` }],
			["/bins", null],
			["/assignments", { binId: randomUUID(), sku: sku("PICK") }],
			["/assignments", { binId: "x", sku: "'; DROP TABLE bins; --" }],
		] as [string, unknown][]) {
			const res = await req(path === "/assignments" ? "PUT" : "POST", path, body);
			assert.ok(res.status >= 400 && res.status < 500, `${path} ${JSON.stringify(body)?.slice(0, 60)} -> ${res.status}`);
			assertEnvelope(res.body, path);
		}
	});
});
