/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let supplierA: any;
let supplierB: any;
let orderA: any;
let orderB: any;
let lib: typeof import("../../../../frontend/src/lib/mer/supplierPortal.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;

after(async () => { await api.close(); });

async function purchasing(method: string, path: string, body?: unknown) {
	const res = await api.request(method, `/orgs/${tenant}/purchasing${path}`, { token: owner.token, body });
	assert.ok(res.status < 300, `${method} ${path} ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`);
	return res.body.data;
}

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	const wh = await api.request("POST", `/orgs/${tenant}/inventory/warehouses`, {
		token: owner.token, body: { code: `SUP${suffix}`, name: "Portal warehouse" },
	});
	const warehouseId = wh.body.data.id;
	supplierA = await purchasing("POST", "/suppliers", { code: `PA${suffix}`, name: "Portal A", paymentTermDays: 14 });
	supplierB = await purchasing("POST", "/suppliers", { code: `PB${suffix}`, name: "Portal B", paymentTermDays: 14 });
	orderA = await purchasing("POST", "/orders", {
		supplierId: supplierA.id, warehouseId,
		lines: [{ sku: sku("PORTAL"), quantity: 10, unitCost: 50000, vatRate: 0.1 }],
	});
	orderB = await purchasing("POST", "/orders", {
		supplierId: supplierB.id, warehouseId,
		lines: [{ sku: sku("PORTAL"), quantity: 5, unitCost: 50000 }],
	});
	await purchasing("POST", `/orders/${orderA.id}/approve`, {});
	await purchasing("POST", `/orders/${orderB.id}/approve`, {});
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/supplierPortal.js");
});

describe("supplier-portal frontend-api", () => {
	test("accounts create/list/deactivate + duplicate error", async () => {
		assert.equal(lib.supplierPortalOrgId(), tenant);
		// Session identity wins over passed userId: link account to owner.
		const account = await lib.createAccount(tenant, {
			userId: owner.accountId, supplierId: supplierA.id,
			displayName: "Portal user A", email: owner.email,
		});
		assert.equal(account.active, true);
		assert.equal(account.supplierId, supplierA.id);
		const list = await lib.listAccounts(tenant, { supplierId: supplierA.id }, 1, 20);
		assert.ok(list.items.some((a) => a.id === account.id));
		await assert.rejects(
			() => lib.createAccount(tenant, { userId: owner.accountId, supplierId: supplierA.id }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		const temp = await lib.createAccount(tenant, { userId: `temp-${suffix}`, supplierId: supplierB.id });
		assert.equal((await lib.deactivateAccount(tenant, temp.id)).active, false);
		const active = await lib.listAccounts(tenant, { active: true }, 1, 20);
		assert.ok(!active.items.some((a) => a.id === temp.id));
	});

	test("own orders scoped, spoofed userId cannot widen, confirm + ASN", async () => {
		const own = await lib.listOwnPurchaseOrders(tenant, owner.accountId, {}, 1, 20);
		assert.ok(own.items.some((o) => o.id === orderA.id));
		assert.ok(!own.items.some((o) => o.id === orderB.id));
		const spoofed = await lib.listOwnPurchaseOrders(tenant, `temp-${suffix}`, {}, 1, 20);
		assert.ok(!spoofed.items.some((o) => o.id === orderB.id), "session identity wins");
		await assert.rejects(
			() => lib.confirmPurchaseOrder(tenant, orderB.id, { userId: `temp-${suffix}`, mode: "full" as any }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		const confirmation = await lib.confirmPurchaseOrder(tenant, orderA.id, {
			userId: owner.accountId, mode: "partial" as any,
			lines: [{ sku: sku("PORTAL"), quantity: 8 }], reason: "partial stock",
		});
		assert.equal(confirmation.purchaseOrderId, orderA.id);
		assert.equal(confirmation.supplierId, supplierA.id);
		const confirmations = await lib.listOwnConfirmations(tenant, owner.accountId, { purchaseOrderId: orderA.id }, 1, 20);
		assert.ok(confirmations.items.some((c) => c.id === confirmation.id));
		const asn = await lib.createAsn(tenant, {
			userId: owner.accountId, purchaseOrderId: orderA.id, packageCount: 2,
			lines: [{ sku: sku("PORTAL"), quantity: 8, lot: `LOT-${suffix}` } as any],
			expectedArrivalDate: Date.now() + 86400000,
		});
		assert.equal(asn.status, "announced");
		const asns = await lib.listOwnAsns(tenant, owner.accountId, { purchaseOrderId: orderA.id }, 1, 20);
		assert.ok(asns.items.some((a) => a.id === asn.id));
		// ASN -> draft goods receipt in purchasing (shared outbox)
		const drafts = await api.request("GET", `/orgs/${tenant}/purchasing/draft-receipts?purchaseOrderId=${orderA.id}`, { token: owner.token });
		const draftItems = Array.isArray(drafts.body.data) ? drafts.body.data : drafts.body.data.items;
		assert.ok(draftItems.some((d: any) => d.asnId === asn.id));
		await assert.rejects(
			() => lib.createAsn(tenant, { userId: owner.accountId, purchaseOrderId: orderA.id, packageCount: 0, lines: [] }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
	});

	test("documents, payables, notifications (local finance seam)", async () => {
		const doc = await lib.uploadDocument(tenant, {
			userId: owner.accountId, kind: "invoice" as any,
			fileName: `invoice-${suffix}.pdf`, contentType: "application/pdf",
			sizeBytes: 12345, purchaseOrderId: orderA.id,
		});
		assert.equal(doc.status, "uploaded");
		assert.equal(doc.supplierId, supplierA.id);
		const docs = await lib.listDocuments(tenant, { userId: owner.accountId }, 1, 20);
		assert.ok(docs.items.some((d) => d.id === doc.id));
		assert.equal((await lib.updateDocumentStatus(tenant, doc.id, { status: "verified" })).status, "verified");
		await assert.rejects(
			() => lib.updateDocumentStatus(tenant, doc.id, { status: "approved-ish" as any }),
			(e: any) => e.status === 400,
		);
		await purchasing("POST", `/orders/${orderA.id}/receipts`, { lines: [{ sku: sku("PORTAL"), quantity: 8 }] });
		const payables: any = await lib.getOwnPayables(tenant, owner.accountId);
		assert.equal(payables.supplierId, supplierA.id);
		assert.ok(typeof payables.totalOutstanding === "number");
		const notifications = await lib.listOwnNotifications(tenant, owner.accountId, 1, 20);
		assert.ok(notifications.items.every((n: any) => n.supplierId === supplierA.id));
	});
});
