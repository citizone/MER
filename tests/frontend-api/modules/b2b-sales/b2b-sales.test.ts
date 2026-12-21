import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { seedSales, type SalesSeed } from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let seed: SalesSeed;
let org: string;
let b2b: any;

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	seed = await seedSales(api, owner);
	wireFrontendClient(api, owner);
	b2b = await import("../../../../frontend/src/lib/mer/b2b.js");
});

after(async () => {
	await api.close();
});

test("b2bOrgId resolves the wired tenant", () => {
	assert.equal(b2b.b2bOrgId(), org);
});

test("price list, quotation, order, invoice through the frontend client", async () => {
	const entry = await b2b.setPriceListEntry(org, {
		sku: "SKU-1",
		unitPrice: 90000,
	});
	assert.equal(entry.unitPrice, 90000);
	const priceList = await b2b.listPriceList(org, { sku: "SKU-1" }, 1, 10);
	assert.equal(priceList.total, 1);

	const quote = await b2b.createQuotation(org, {
		customerId: seed.customerId,
		warehouseId: seed.warehouseId,
		lines: [{ sku: "SKU-1", quantity: 10 }],
		validityDays: 7,
	});
	assert.equal(quote.total, 990000);

	const quotes = await b2b.listQuotations(
		org,
		{ customerId: seed.customerId },
		1,
		10,
	);
	assert.ok(quotes.items.some((q: any) => q.id === quote.id));
	assert.equal((await b2b.getQuotation(org, quote.id)).id, quote.id);

	assert.equal((await b2b.sendQuotation(org, quote.id)).status, "sent");
	assert.equal((await b2b.acceptQuotation(org, quote.id)).status, "accepted");

	const order = await b2b.createOrderFromQuotation(org, quote.id);
	assert.equal(order.status, "confirmed");
	const orders = await b2b.listOrders(
		org,
		{ customerId: seed.customerId },
		1,
		10,
	);
	assert.ok(orders.items.some((o: any) => o.id === order.id));
	assert.equal((await b2b.getOrder(org, order.id)).id, order.id);

	assert.equal((await b2b.deliverOrder(org, order.id)).status, "delivered");
	const invoice = await b2b.issueInvoice(org, order.id, 30);
	assert.equal(invoice.total, 990000);
	const invoices = await b2b.listInvoices(org, { orderId: order.id }, 1, 10);
	assert.ok(invoices.items.some((i: any) => i.id === invoice.id));
	assert.equal((await b2b.getInvoice(org, invoice.id)).id, invoice.id);
});

test("decision, signature, credit, dealer through the frontend client", async () => {
	const quote = await b2b.createQuotation(org, {
		customerId: seed.customer2Id,
		warehouseId: seed.warehouseId,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 95000 }],
	});
	await b2b.sendQuotation(org, quote.id);
	const decided = await b2b.recordCustomerDecision(org, quote.id, {
		decision: "approved",
		decidedBy: seed.customer2Id,
	});
	assert.ok(["accepted", "sent"].includes(decided.status));

	const quote2 = await b2b.createQuotation(org, {
		customerId: seed.customer2Id,
		warehouseId: seed.warehouseId,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 95000 }],
	});
	await b2b.sendQuotation(org, quote2.id);
	const sig = await b2b.requestQuotationSignature(org, quote2.id);
	assert.equal(sig.id, quote2.id);

	const terms = await b2b.setCreditTerms(org, seed.customerId, {
		creditLimit: 10000000,
		paymentTermDays: 30,
	});
	assert.equal(terms.creditLimit, 10000000);
	const summary = await b2b.getCreditSummary(org, seed.customerId);
	assert.equal(summary.creditLimit, 10000000);

	const catalog = await b2b.getDealerCatalog(org, seed.customerId);
	assert.ok(catalog.some((r: any) => r.sku === "SKU-1" && r.unitPrice === 90000));

	const dealerOrder = await b2b.createDealerOrder(org, {
		customerId: seed.customerId,
		warehouseId: seed.warehouseId,
		lines: [{ sku: "SKU-1", quantity: 1 }],
		clientOrderId: "dealer-fe-1",
	});
	assert.equal(dealerOrder.lines[0].unitPrice, 90000);
	const dealerOrders = await b2b.listDealerOrders(org, seed.customerId, 1, 10);
	assert.ok(dealerOrders.items.some((o: any) => o.id === dealerOrder.id));
});

test("frontend client surfaces backend errors", async () => {
	await assert.rejects(
		() => b2b.getQuotation(org, randomUUID()),
		(error: any) => error.status === 404,
	);
	await assert.rejects(
		() =>
			b2b.createQuotation(org, {
				customerId: randomUUID(),
				warehouseId: seed.warehouseId,
				lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1 }],
			}),
		(error: any) => error.status === 404,
	);
});
