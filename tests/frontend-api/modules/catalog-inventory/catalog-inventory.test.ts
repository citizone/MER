/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let lib: typeof import("../../../../frontend/src/lib/mer/inventory.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/inventory.js");
});

describe("catalog-inventory frontend-api", () => {
	test("warehouses + ledger ops + balances/movements mapping + errors", async () => {
		assert.equal(lib.inventoryOrgId(), tenant);
		const wh = await lib.createWarehouse(tenant, { code: `FE${suffix}`, name: "FE warehouse" });
		const wh2 = await lib.createWarehouse(tenant, { code: `FG${suffix}`, name: "FE warehouse 2" });
		assert.ok((await lib.listWarehouses(tenant)).some((w) => w.id === wh.id));
		const renamed = await lib.updateWarehouse(tenant, wh.id, { name: "FE warehouse renamed" });
		assert.equal(renamed.name, "FE warehouse renamed");
		await assert.rejects(
			() => lib.createWarehouse(tenant, { code: `FE${suffix}`, name: "dup" }),
			(e: any) => e.status >= 400 && e.status < 500,
		);

		const s = sku("FE-STOCK");
		await lib.receiveStock(tenant, { warehouseId: wh.id, sku: s, quantity: 20 });
		await lib.issueStock(tenant, { warehouseId: wh.id, sku: s, quantity: 5 });
		await lib.reserveStock(tenant, { warehouseId: wh.id, sku: s, quantity: 3 });
		await lib.releaseReservation(tenant, { warehouseId: wh.id, sku: s, quantity: 3 });
		await lib.transferStock(tenant, { fromWarehouseId: wh.id, toWarehouseId: wh2.id, sku: s, quantity: 4 });
		await lib.adjustStock(tenant, { warehouseId: wh.id, sku: s, quantity: 1, delta: 1, reason: "kiem ke" } as any);
		const balances = await lib.listBalances(tenant, { warehouseId: wh.id, sku: s });
		assert.equal(balances.find((b) => b.sku === s)?.onHand, 12);
		const page = await lib.listBalancesPage(tenant, { warehouseId: wh.id }, 1, 10);
		assert.ok(page.total >= 1 && page.items.length >= 1);
		const byCondition: any = await lib.listBalancesByCondition(tenant, wh.id);
		assert.ok(byCondition && typeof byCondition === "object");
		const movements = await lib.listMovements(tenant, { warehouseId: wh.id, sku: s });
		assert.ok(movements.length >= 4);
		const movementsPage = await lib.listMovementsPage(tenant, { warehouseId: wh.id, sku: s }, 1, 2);
		assert.equal(movementsPage.items.length, 2);
		assert.ok(movementsPage.items[0]!.createdAt >= movementsPage.items[1]!.createdAt, "newest first");
		await assert.rejects(
			() => lib.issueStock(tenant, { warehouseId: wh.id, sku: s, quantity: 9999 }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		await assert.rejects(
			() => lib.receiveStock(tenant, { warehouseId: wh.id, sku: "'; DROP--", quantity: 1 }),
			(e: any) => e.status === 400,
		);
		const threshold: any = await lib.setThreshold(tenant, { warehouseId: wh.id, sku: s, threshold: 5 });
		assert.ok(threshold);
		await assert.rejects(
			() => lib.deleteWarehouse(tenant, wh.id),
			(e: any) => e.status >= 400 && e.status < 500,
			"delete with stock refused",
		);
		const empty = await lib.createWarehouse(tenant, { code: `FH${suffix}`, name: "empty" });
		const deleted = await lib.deleteWarehouse(tenant, empty.id);
		assert.equal(deleted.active, false);
	});

	test("lots, expiry thresholds/report/scan, FEFO", async () => {
		const wh = await lib.createWarehouse(tenant, { code: `FL${suffix}`, name: "lot warehouse" });
		const s = sku("FE-LOT");
		const soon = Date.now() + 5 * 86400000;
		const later = Date.now() + 60 * 86400000;
		const lot1 = await lib.receiveLot(tenant, { warehouseId: wh.id, sku: s, quantity: 10, lotCode: `L1-${suffix}`, expiryDate: later });
		assert.equal(lot1.lotCode, `L1-${suffix}`);
		await lib.receiveLot(tenant, { warehouseId: wh.id, sku: s, quantity: 10, lotCode: `L2-${suffix}`, expiryDate: soon });
		const lots = await lib.listLots(tenant, { warehouseId: wh.id, sku: s });
		assert.equal(lots.length, 2);
		const fefo = await lib.getFefoSuggestion(tenant, { warehouseId: wh.id, sku: s, quantity: 5 });
		assert.equal(fefo.allocations[0]?.lotCode, `L2-${suffix}`, "earliest expiry first");
		const rule = await lib.setExpiryThreshold(tenant, { categoryId: `cat-${suffix}`, warningDays: 30 });
		assert.equal(rule.warningDays, 30);
		assert.ok((await lib.listExpiryThresholds(tenant)).some((r) => r.categoryId === `cat-${suffix}`));
		const report = await lib.getExpiryReport(tenant, { warehouseId: wh.id, withinDays: 30 });
		assert.ok(Array.isArray(report.rows));
		const scan = await lib.runExpiryScan(tenant);
		assert.ok(Array.isArray(scan.rows));
		await lib.deleteExpiryThreshold(tenant, `cat-${suffix}`);
		assert.ok(!(await lib.listExpiryThresholds(tenant)).some((r) => r.categoryId === `cat-${suffix}`));
		await assert.rejects(
			() => lib.receiveLot(tenant, { warehouseId: wh.id, sku: s, quantity: 1, lotCode: "", expiryDate: soon }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
	});

	test("barcode templates, print jobs, lookup (no physical printer seam)", async () => {
		const product = await api.request("POST", `/orgs/${tenant}/products`, {
			token: owner.token,
			body: { sku: sku("FE-BAR"), name: `FE Barcode ${suffix}`, barcode: `893${suffix}` },
		});
		assert.equal(product.status, 201);
		const template = await lib.createLabelTemplate(tenant, {
			name: `Template ${suffix}`, widthMm: 50, heightMm: 30, showName: true, showPrice: true, defaultCopies: 2,
		});
		assert.equal(template.widthMm, 50);
		assert.ok((await lib.listLabelTemplates(tenant)).some((t) => t.id === template.id));
		const patched = await lib.updateLabelTemplate(tenant, template.id, { name: `Template2 ${suffix}` });
		assert.equal(patched.name, `Template2 ${suffix}`);
		const job = await lib.createLabelPrintJob(tenant, { templateId: template.id, items: [{ sku: sku("FE-BAR"), copies: 3 }] });
		assert.equal(job.status, "queued");
		assert.ok((await lib.listLabelPrintJobs(tenant, "queued")).some((j) => j.id === job.id));
		const printed = await lib.markLabelPrintJobPrinted(tenant, job.id);
		assert.equal(printed.status, "printed");
		const lookup = await lib.lookupBarcode(tenant, `893${suffix}`);
		assert.equal(lookup.sku, sku("FE-BAR"));
		await assert.rejects(
			() => lib.lookupBarcode(tenant, `000${suffix}`),
			(e: any) => e.status === 404,
		);
		await lib.deleteLabelTemplate(tenant, template.id);
		assert.ok(!(await lib.listLabelTemplates(tenant)).some((t) => t.id === template.id));
	});
});
