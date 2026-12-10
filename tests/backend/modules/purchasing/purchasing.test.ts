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
const base = () => `/orgs/${tenant}/purchasing`;
const items = (d: any) => (Array.isArray(d) ? d : d.items);

async function req(method: string, path: string, body?: unknown, expect?: number) {
	const res = await api.request(method, `${base()}${path}`, { token: owner.token, body });
	if (expect !== undefined)
		assert.equal(res.status, expect, `${method} ${path} ${JSON.stringify(res.body).slice(0, 220)}`);
	return res;
}
async function makeSupplier(code: string) {
	return (await req("POST", "/suppliers", {
		code,
		name: `Supplier ${code}`,
		email: `${code.toLowerCase()}@example.com`,
		paymentTermDays: 30,
		leadTimeDays: 5,
	}, 201)).body.data;
}
async function makeOrder(supplierId: string, quantity = 10) {
	return (await req("POST", "/orders", {
		supplierId,
		warehouseId,
		lines: [{ sku: sku("PO"), quantity, unitCost: 100000, vatRate: 0.1 }],
	}, 201)).body.data;
}

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	const wh = await api.request("POST", `/orgs/${tenant}/inventory/warehouses`, {
		token: owner.token,
		body: { code: `PUR${suffix}`, name: "Purchasing warehouse" },
	});
	warehouseId = wh.body.data.id;
});

describe("purchasing route matrix", () => {
	test("every route guarded", async () => {
		const routes = await runRouteMatrix(api, "purchasing", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 26, `routes=${routes.length}`);
	});
});

describe("purchasing lifecycle", () => {
	test("suppliers CRUD/search/pagination newest-first/duplicate/isolation", async () => {
		const s1 = await makeSupplier(`S1${suffix}`);
		const s2 = await makeSupplier(`S2${suffix}`);
		const dup = await req("POST", "/suppliers", { code: `S1${suffix}`, name: "Dup" });
		assert.equal(dup.status, 409);
		assertEnvelope(dup.body, "dup supplier");
		const list = items((await req("GET", `/suppliers?search=${suffix}&page=1&pageSize=1`, undefined, 200)).body.data);
		assert.equal(list.length, 1);
		assert.equal(list[0].id, s2.id, "newest first");
		assert.equal((await req("GET", `/suppliers/${s1.id}`, undefined, 200)).body.data.code, `S1${suffix}`);
		const patched = await req("PATCH", `/suppliers/${s1.id}`, { name: "Renamed supplier" }, 200);
		assert.equal(patched.body.data.name, "Renamed supplier");
		const leak = await api.request("GET", `/orgs/${other.tenantId}/purchasing/suppliers/${s1.id}`, {
			token: other.token,
		});
		assert.equal(leak.status, 404);
		await req("DELETE", `/suppliers/${s2.id}`, undefined, 200);
		assert.equal((await req("GET", `/suppliers/${s2.id}`)).status, 404);
	});

	test("orders: create totals, approve, partial/full receipt moves stock, cancel rules", async () => {
		const supplier = await makeSupplier(`SO${suffix}`);
		const order = await makeOrder(supplier.id, 10);
		assert.equal(order.status, "draft");
		assert.equal(order.subtotal, 1000000);
		assert.equal(order.total, 1100000);
		// receipt before approval must fail
		const early = await req("POST", `/orders/${order.id}/receipts`, { lines: [{ sku: sku("PO"), quantity: 1 }] });
		assert.ok(early.status >= 400 && early.status < 500, `early receipt ${early.status}`);
		const approved = await req("POST", `/orders/${order.id}/approve`, { actorId: other.accountId }, 201);
		assert.equal(approved.body.data.status, "approved");
		const reapprove = await req("POST", `/orders/${order.id}/approve`, {});
		assert.ok(reapprove.status < 500);
		const receipt1 = await req("POST", `/orders/${order.id}/receipts`, {
			lines: [{ sku: sku("PO"), quantity: 4 }],
		}, 201);
		assert.equal((receipt1.body.data.receipt ?? receipt1.body.data).purchaseOrderId, order.id);
		let current = (await req("GET", `/orders/${order.id}`, undefined, 200)).body.data;
		assert.equal(current.status, "partially-received");
		assert.equal(current.lines[0].receivedQuantity, 4);
		const over = await req("POST", `/orders/${order.id}/receipts`, { lines: [{ sku: sku("PO"), quantity: 7 }] });
		assert.ok(over.status >= 400 && over.status < 500, "over-receipt rejected");
		await req("POST", `/orders/${order.id}/receipts`, { lines: [{ sku: sku("PO"), quantity: 6 }] }, 201);
		current = (await req("GET", `/orders/${order.id}`, undefined, 200)).body.data;
		assert.equal(current.status, "received");
		// stock landed in inventory ledger
		const balances = await api.request("GET", `/orgs/${tenant}/inventory/balances?warehouseId=${warehouseId}&sku=${sku("PO")}`, {
			token: owner.token,
		});
		const bal = items(balances.body.data).find((b: any) => b.sku === sku("PO"));
		assert.equal(bal.onHand, 10);
		const receipts = items((await req("GET", `/receipts?purchaseOrderId=${order.id}`, undefined, 200)).body.data);
		assert.equal(receipts.length, 2);
		assert.ok(receipts[0].createdAt >= receipts[1].createdAt, "newest first");
		assert.equal((await req("GET", `/receipts/${receipts[0].id}`, undefined, 200)).body.data.id, receipts[0].id);
		const drafts = await req("GET", "/draft-receipts", undefined, 200);
		assert.ok(Array.isArray(items(drafts.body.data)));
		const cancelReceived = await req("POST", `/orders/${order.id}/cancel`, {});
		assert.ok(cancelReceived.status >= 400 && cancelReceived.status < 500);

		const order2 = await makeOrder(supplier.id, 3);
		const patched = await req("PATCH", `/orders/${order2.id}`, { note: "urgent" }, 200);
		assert.equal(patched.body.data.note, "urgent");
		const cancelled = await req("POST", `/orders/${order2.id}/cancel`, {}, 201);
		assert.equal(cancelled.body.data.status, "cancelled");
		const order3 = await makeOrder(supplier.id, 1);
		const deleted = await req("DELETE", `/orders/${order3.id}`, undefined, 200);
		assert.equal(deleted.body.data.id, order3.id);
		assert.equal((await req("GET", `/orders/${order3.id}`)).status, 404);
		const list = items((await req("GET", `/orders?supplierId=${supplier.id}&page=1&pageSize=2`, undefined, 200)).body.data);
		assert.equal(list.length, 2);
		assert.ok(list[0].createdAt >= list[1].createdAt, "newest first");
	});

	test("validation boundaries", async () => {
		const supplier = await makeSupplier(`SV${suffix}`);
		const cases: [string, unknown][] = [
			["/suppliers", {}],
			["/suppliers", null],
			["/suppliers", { code: "", name: "x" }],
			["/suppliers", { code: `SX${suffix}`, name: "x".repeat(10001) }],
			["/suppliers", { code: `SY${suffix}`, name: "x", email: "not-an-email" }],
			["/suppliers", { code: `SZ${suffix}`, name: "x", paymentTermDays: -1 }],
			["/orders", {}],
			["/orders", null],
			["/orders", { supplierId: randomUUID(), warehouseId, lines: [{ sku: sku("PO"), quantity: 1, unitCost: 1 }] }],
			["/orders", { supplierId: supplier.id, warehouseId, lines: [] }],
			["/orders", { supplierId: supplier.id, warehouseId, lines: [{ sku: sku("PO"), quantity: 0, unitCost: 1 }] }],
			["/orders", { supplierId: supplier.id, warehouseId, lines: [{ sku: sku("PO"), quantity: 1, unitCost: -5 }] }],
			["/orders", { supplierId: supplier.id, warehouseId, lines: [{ sku: "'; DROP TABLE orders; --", quantity: 1, unitCost: 1 }] }],
			["/orders", { supplierId: supplier.id, warehouseId: randomUUID(), lines: [{ sku: sku("PO"), quantity: 1, unitCost: 1 }] }],
		];
		for (const [path, body] of cases) {
			const res = await req("POST", path, body);
			assert.ok(res.status >= 400 && res.status < 500, `${path} ${JSON.stringify(body)?.slice(0, 70)} -> ${res.status} ${JSON.stringify(res.body).slice(0, 140)}`);
			assertEnvelope(res.body, path);
		}
	});

	test("planning: suggestions, quotes/compare/price-alerts, invoices three-way match", async () => {
		const supplier = await makeSupplier(`SP${suffix}`);
		const suggestions = await req("GET", `/suggestions?warehouseId=${warehouseId}`, undefined, 200);
		assert.ok(suggestions.body.data !== undefined);
		const suggestionsPost = await req("POST", "/suggestions", { warehouseId, forecast: [] });
		assert.ok(suggestionsPost.status < 500, `suggestions POST ${suggestionsPost.status}`);

		const quote = await req("POST", "/quotes", {
			supplierId: supplier.id,
			sku: sku("QUOTE"),
			unitCost: 90000,
			vatRate: 0.1,
			minQuantity: 5,
			leadTimeDays: 3,
		}, 201);
		assert.equal(quote.body.data.unitCost, 90000);
		const supplier2 = await makeSupplier(`SQ${suffix}`);
		await req("POST", "/quotes", { supplierId: supplier2.id, sku: sku("QUOTE"), unitCost: 80000 }, 201);
		const quotes = items((await req("GET", `/quotes?sku=${sku("QUOTE")}`, undefined, 200)).body.data);
		assert.equal(quotes.length, 2);
		const compare = await req("GET", `/quotes/compare?sku=${sku("QUOTE")}&quantity=10`, undefined, 200);
		assert.ok(compare.body.data !== undefined);
		const alerts = await req("GET", "/price-alerts?thresholdPercent=5", undefined, 200);
		assert.ok(alerts.body.data !== undefined);
		for (const body of [
			{ supplierId: supplier.id, sku: sku("QUOTE"), unitCost: -1 },
			{ supplierId: randomUUID(), sku: sku("QUOTE"), unitCost: 1 },
			null,
			{},
		]) {
			const res = await req("POST", "/quotes", body);
			assert.ok(res.status >= 400 && res.status < 500, `quote ${JSON.stringify(body)} -> ${res.status}`);
		}

		const order = await makeOrder(supplier.id, 2);
		await req("POST", `/orders/${order.id}/approve`, {}, 201);
		await req("POST", `/orders/${order.id}/receipts`, { lines: [{ sku: sku("PO"), quantity: 2 }] }, 201);
		const invoice = await req("POST", "/invoices", {
			supplierId: supplier.id,
			purchaseOrderId: order.id,
			invoiceNumber: `INV-${suffix}`,
			lines: [{ sku: sku("PO"), quantity: 2, unitCost: 100000, vatRate: 0.1 }],
		}, 201);
		const invoiceRecord = invoice.body.data.invoice ?? invoice.body.data;
		assert.ok(invoiceRecord.id);
		assert.ok(invoice.body.data.match, "create runs three-way match");
		const invoices = items((await req("GET", `/invoices?supplierId=${supplier.id}`, undefined, 200)).body.data);
		assert.ok(invoices.some((i: any) => i.id === invoiceRecord.id));
		assert.equal((await req("GET", `/invoices/${invoiceRecord.id}`, undefined, 200)).body.data.id, invoiceRecord.id);
		const matched = await req("POST", `/invoices/${invoiceRecord.id}/match`, {}, 201);
		assert.ok(matched.body.data.matchStatus === "matched" || matched.body.data.status === "matched" || matched.body.data.matched === true,
			JSON.stringify(matched.body.data).slice(0, 200));
		const dupInvoice = await req("POST", "/invoices", {
			supplierId: supplier.id,
			purchaseOrderId: order.id,
			invoiceNumber: `INV-${suffix}`,
			lines: [{ sku: sku("PO"), quantity: 2, unitCost: 100000 }],
		});
		assert.ok(dupInvoice.status >= 400 && dupInvoice.status < 500, `dup invoice ${dupInvoice.status}`);
	});
});
