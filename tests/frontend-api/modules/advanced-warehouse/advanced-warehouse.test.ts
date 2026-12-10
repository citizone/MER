/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let warehouseId: string;
let lib: typeof import("../../../../frontend/src/lib/mer/warehouse.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	const wh = await api.request("POST", `/orgs/${tenant}/inventory/warehouses`, {
		token: owner.token, body: { code: `W${suffix}`, name: "WMS warehouse" },
	});
	warehouseId = wh.body.data.id;
	const receipt = await api.request("POST", `/orgs/${tenant}/inventory/receipts`, {
		token: owner.token, body: { warehouseId, sku: sku("PICK"), quantity: 50 },
	});
	assert.equal(receipt.status, 201);
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/warehouse.js");
});

describe("advanced-warehouse frontend-api", () => {
	test("zones/bins CRUD, assignments, putaway, delete conflicts", async () => {
		assert.equal(lib.wmsOrgId(), tenant);
		const zone = await lib.createZone(tenant, { warehouseId, code: `Z${suffix}`, name: "Zone A" });
		assert.equal((await lib.getZone(tenant, zone.id)).code, `Z${suffix}`);
		assert.ok((await lib.listZones(tenant, warehouseId)).some((z) => z.id === zone.id));
		assert.equal((await lib.updateZone(tenant, zone.id, { name: "Zone A2" })).name, "Zone A2");
		await assert.rejects(
			() => lib.createZone(tenant, { warehouseId, code: `Z${suffix}`, name: "dup" }),
			(e: any) => e.status === 409,
		);
		const bin = await lib.createBin(tenant, { zoneId: zone.id, code: `BIN${suffix}` });
		assert.equal((await lib.getBin(tenant, bin.id)).id, bin.id);
		assert.ok((await lib.listBins(tenant, { warehouseId, zoneId: zone.id })).some((b) => b.id === bin.id));
		assert.equal((await lib.updateBin(tenant, bin.id, { code: `BIN2${suffix}` })).code, `BIN2${suffix}`);
		const assignment = await lib.assignBin(tenant, { binId: bin.id, sku: sku("PICK") });
		assert.equal(assignment.sku, sku("PICK"));
		const again = await lib.assignBin(tenant, { binId: bin.id, sku: sku("PICK") });
		assert.equal(again.id, assignment.id, "assign idempotent");
		const assignments = await lib.listAssignments(tenant, { sku: sku("PICK") }, 1, 20);
		assert.ok(assignments.items.some((a) => a.binId === bin.id));
		const suggestions = await lib.listPutawaySuggestions(tenant, { warehouseId }, 1, 20);
		assert.ok(Array.isArray(suggestions.items));
		await assert.rejects(() => lib.deleteBin(tenant, bin.id), (e: any) => e.status === 409);
		await assert.rejects(() => lib.deleteZone(tenant, zone.id), (e: any) => e.status === 409);
		const emptyZone = await lib.createZone(tenant, { warehouseId, code: `ZE${suffix}`, name: "Empty" });
		const emptyBin = await lib.createBin(tenant, { zoneId: emptyZone.id, code: `BE${suffix}` });
		await lib.deleteBin(tenant, emptyBin.id);
		await lib.deleteZone(tenant, emptyZone.id);
		await assert.rejects(() => lib.getZone(tenant, emptyZone.id), (e: any) => e.status === 404);
	});

	test("pick tasks create/confirm/cancel + errors", async () => {
		const task = await lib.createPickTask(tenant, {
			warehouseId, referenceType: "order", referenceId: `ord-${suffix}`,
			lines: [{ sku: sku("PICK"), quantity: 5 }],
		});
		assert.equal(task.status, "pending");
		assert.equal((await lib.getPickTask(tenant, task.id)).id, task.id);
		const list = await lib.listPickTasks(tenant, { warehouseId, status: "pending" as any }, 1, 20);
		assert.ok(list.items.some((t) => t.id === task.id));
		await assert.rejects(
			() => lib.createPickTask(tenant, {
				warehouseId, referenceType: "order", referenceId: "x",
				lines: [{ sku: sku("PICK"), quantity: 100000 }],
			}),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		const confirmed = await lib.confirmPickTask(tenant, task.id);
		assert.equal(confirmed.status, "picked");
		const reconfirmed = await lib.confirmPickTask(tenant, task.id);
		assert.equal(reconfirmed.pickedAt, confirmed.pickedAt, "confirm idempotent");
		await assert.rejects(() => lib.cancelPickTask(tenant, task.id), (e: any) => e.status >= 400 && e.status < 500);
		const task2 = await lib.createPickTask(tenant, {
			warehouseId, referenceType: "order", referenceId: `ord2-${suffix}`,
			lines: [{ sku: sku("PICK"), quantity: 1 }],
		});
		assert.equal((await lib.cancelPickTask(tenant, task2.id)).status, "cancelled");
	});

	test("count sessions create/count/close + closed rejects", async () => {
		const session = await lib.createCountSession(tenant, { warehouseId, skus: [sku("PICK")] });
		assert.equal(session.status, "open");
		assert.equal((await lib.getCountSession(tenant, session.id)).id, session.id);
		const list = await lib.listCountSessions(tenant, { warehouseId, status: "open" as any }, 1, 20);
		assert.ok(list.items.some((s) => s.id === session.id));
		const counted = await lib.recordCount(tenant, session.id, { sku: sku("PICK"), countedQuantity: 43 });
		const line = (counted as any).lines.find((l: any) => l.sku === sku("PICK"));
		assert.equal(line.countedQuantity, 43);
		await assert.rejects(
			() => lib.recordCount(tenant, session.id, { sku: sku("PICK"), countedQuantity: -1 }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		assert.equal((await lib.closeCountSession(tenant, session.id)).status, "closed");
		await assert.rejects(
			() => lib.recordCount(tenant, session.id, { sku: sku("PICK"), countedQuantity: 1 }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
	});
});
