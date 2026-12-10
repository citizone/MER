import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import {
	expectError,
	expectStatus,
	seedSales,
	type SalesSeed,
} from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let seed: SalesSeed;
let org: string;
const base = () => `/orgs/${org}/b2b`;
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
	api.request(method, path, { token, body });

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	staff = await api.createActor(org, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	seed = await seedSales(api, owner);
});

after(async () => {
	await api.close();
});

test("b2b-sales route matrix (incl. staff permission denial)", async () => {
	const routes = await runRouteMatrix(api, "b2b-sales", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 21);
	assert.ok(
		routes.every((r) => r.permission?.startsWith("b2b-sales.")),
		"every b2b route declares a permission",
	);
});

test("price list: set, upsert, list/filter", async () => {
	const entry = expectStatus(
		await req("POST", `${base()}/price-list`, {
			sku: "SKU-1",
			unitPrice: 90000,
		}),
		201,
		"set price",
	);
	assert.equal(entry.unitPrice, 90000);
	assert.equal(entry.segmentId, null);

	const updated = expectStatus(
		await req("POST", `${base()}/price-list`, {
			sku: "SKU-1",
			unitPrice: 88000,
		}),
		201,
		"upsert price",
	);
	assert.equal(updated.id, entry.id);
	assert.equal(updated.unitPrice, 88000);

	// Restore the price the quotation flow below expects.
	await req("POST", `${base()}/price-list`, { sku: "SKU-1", unitPrice: 90000 });

	const list = expectStatus(
		await req("GET", `${base()}/price-list?sku=SKU-1`),
		200,
		"list price list",
	);
	assert.equal(list.total, 1);
	assert.equal(list.items[0].unitPrice, 90000);
});

test("quotation -> order -> deliver -> invoice lifecycle with state guards", async () => {
	const quote = expectStatus(
		await req("POST", `${base()}/quotations`, {
			customerId: seed.customerId,
			warehouseId: seed.warehouseId,
			lines: [{ sku: "SKU-1", quantity: 10 }],
			validityDays: 7,
			actorId: "spoofed-actor",
		}),
		201,
		"create quotation",
	);
	assert.equal(quote.status, "draft");
	assert.equal(quote.lines[0].unitPrice, 90000, "price from price list");
	assert.equal(quote.subtotal, 900000);
	assert.equal(quote.total, 990000);
	if (quote.createdBy) assert.equal(quote.createdBy, owner.accountId);

	// Cannot order or decide a draft.
	expectError(
		await req("POST", `${base()}/quotations/${quote.id}/orders`, {}),
		409,
		"order from draft",
	);
	expectError(
		await req("POST", `${base()}/quotations/${quote.id}/customer-decision`, {
			decision: "approved",
			decidedBy: seed.customerId,
		}),
		409,
		"decide draft",
		"INVALID_QUOTATION_STATUS",
	);

	const sent = expectStatus(
		await req("POST", `${base()}/quotations/${quote.id}/send`, {}),
		201,
		"send quotation",
	);
	assert.equal(sent.status, "sent");

	const accepted = expectStatus(
		await req("POST", `${base()}/quotations/${quote.id}/accept`, {}),
		201,
		"accept quotation",
	);
	assert.equal(accepted.status, "accepted");

	const order = expectStatus(
		await req("POST", `${base()}/quotations/${quote.id}/orders`, {}),
		201,
		"order from quotation",
	);
	assert.equal(order.status, "confirmed");
	assert.equal(order.total, 990000);

	// Invoice before delivery conflicts; deliver is not repeatable blindly.
	expectError(
		await req("POST", `${base()}/orders/${order.id}/invoices`, { dueDays: 30 }),
		409,
		"invoice before deliver",
		"INVALID_ORDER_STATUS",
	);
	const delivered = expectStatus(
		await req("POST", `${base()}/orders/${order.id}/deliver`, {}),
		201,
		"deliver order",
	);
	assert.equal(delivered.status, "delivered");

	const invoice = expectStatus(
		await req("POST", `${base()}/orders/${order.id}/invoices`, { dueDays: 30 }),
		201,
		"issue invoice",
	);
	assert.equal(invoice.status, "issued");
	assert.equal(invoice.total, 990000);
	assert.ok(invoice.dueDate > Date.now());

	const gotQuote = expectStatus(
		await req("GET", `${base()}/quotations/${quote.id}`),
		200,
		"get quotation",
	);
	assert.equal(gotQuote.id, quote.id);
	const gotOrder = expectStatus(
		await req("GET", `${base()}/orders/${order.id}`),
		200,
		"get order",
	);
	assert.equal(gotOrder.id, order.id);
	const gotInvoice = expectStatus(
		await req("GET", `${base()}/invoices/${invoice.id}`),
		200,
		"get invoice",
	);
	assert.equal(gotInvoice.id, invoice.id);

	const quotes = expectStatus(
		await req("GET", `${base()}/quotations?customerId=${seed.customerId}&status=accepted`),
		200,
		"list quotations filtered",
	);
	assert.ok(quotes.items.some((q: any) => q.id === quote.id));
	const orders = expectStatus(
		await req("GET", `${base()}/orders?customerId=${seed.customerId}`),
		200,
		"list orders",
	);
	assert.ok(orders.items.some((o: any) => o.id === order.id));
	const invoices = expectStatus(
		await req("GET", `${base()}/invoices?orderId=${order.id}`),
		200,
		"list invoices",
	);
	assert.ok(invoices.items.some((i: any) => i.id === invoice.id));

	expectError(
		await req("GET", `${base()}/quotations/${randomUUID()}`),
		404,
		"missing quotation",
	);
});

test("customer decision and signature request on a sent quotation", async () => {
	const quote = expectStatus(
		await req("POST", `${base()}/quotations`, {
			customerId: seed.customer2Id,
			warehouseId: seed.warehouseId,
			lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 95000, vatRate: 0.1 }],
		}),
		201,
		"quote 2",
	);
	await req("POST", `${base()}/quotations/${quote.id}/send`, {});
	const decided = expectStatus(
		await req("POST", `${base()}/quotations/${quote.id}/customer-decision`, {
			decision: "approved",
			decidedBy: seed.customer2Id,
			comment: "ok",
		}),
		201,
		"customer decision",
	);
	assert.ok(["accepted", "sent"].includes(decided.status));

	const quote3 = expectStatus(
		await req("POST", `${base()}/quotations`, {
			customerId: seed.customer2Id,
			warehouseId: seed.warehouseId,
			lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 95000 }],
		}),
		201,
		"quote 3",
	);
	await req("POST", `${base()}/quotations/${quote3.id}/send`, {});
	const sig = expectStatus(
		await req("POST", `${base()}/quotations/${quote3.id}/signature-request`, {}),
		201,
		"signature request (provider seam)",
	);
	assert.equal(sig.id, quote3.id);
});

test("credit terms and summary", async () => {
	const terms = expectStatus(
		await req("POST", `${base()}/customers/${seed.customerId}/credit-terms`, {
			creditLimit: 10000000,
			paymentTermDays: 30,
		}),
		201,
		"set credit terms",
	);
	assert.equal(terms.creditLimit, 10000000);
	assert.equal(terms.status, "active");

	const summary = expectStatus(
		await req("GET", `${base()}/customers/${seed.customerId}/credit`),
		200,
		"credit summary",
	);
	assert.equal(summary.creditLimit, 10000000);
	assert.equal(typeof summary.exposure, "number");
	assert.equal(typeof summary.overLimit, "boolean");

	expectError(
		await req("POST", `${base()}/customers/${seed.customerId}/credit-terms`, {
			creditLimit: -1,
		}),
		400,
		"negative credit limit",
	);
	expectError(
		await req("GET", `${base()}/customers/${randomUUID()}/credit`),
		404,
		"credit for missing customer",
	);
});

test("dealer catalog and dealer orders (price from list, idempotent client id)", async () => {
	const catalog = expectStatus(
		await req("GET", `${base()}/dealer/catalog?customerId=${seed.customerId}`),
		200,
		"dealer catalog",
	);
	const rows = Array.isArray(catalog) ? catalog : catalog.items;
	assert.ok(rows.some((r: any) => r.sku === "SKU-1" && r.unitPrice === 90000));

	const body = {
		customerId: seed.customerId,
		warehouseId: seed.warehouseId,
		lines: [{ sku: "SKU-1", quantity: 1 }],
		clientOrderId: "dealer-1",
	};
	const order = expectStatus(
		await req("POST", `${base()}/dealer/orders`, body),
		201,
		"dealer order",
	);
	assert.equal(order.lines[0].unitPrice, 90000, "dealer price never from client");
	const dup = expectStatus(
		await req("POST", `${base()}/dealer/orders`, body),
		201,
		"dealer order replay",
	);
	assert.equal(dup.id, order.id);

	const list = expectStatus(
		await req("GET", `${base()}/dealer/orders?customerId=${seed.customerId}`),
		200,
		"dealer orders list",
	);
	assert.ok(list.items.some((o: any) => o.id === order.id));
});

test("validation boundaries, injection, envelope", async () => {
	const bad: [string, string, unknown][] = [
		["empty quotation", "/quotations", {}],
		["null lines", "/quotations", { customerId: seed.customerId, warehouseId: seed.warehouseId, lines: null }],
		["null line", "/quotations", { customerId: seed.customerId, warehouseId: seed.warehouseId, lines: [null] }],
		["zero qty", "/quotations", { customerId: seed.customerId, warehouseId: seed.warehouseId, lines: [{ sku: "SKU-1", quantity: 0 }] }],
		["negative price", "/quotations", { customerId: seed.customerId, warehouseId: seed.warehouseId, lines: [{ sku: "SKU-1", quantity: 1, unitPrice: -1 }] }],
		["unknown customer", "/quotations", { customerId: randomUUID(), warehouseId: seed.warehouseId, lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1 }] }],
		["empty sku price", "/price-list", { sku: "", unitPrice: 1 }],
		["null sku price", "/price-list", { sku: null, unitPrice: 1 }],
		["negative list price", "/price-list", { sku: "SKU-9", unitPrice: -5 }],
		["oversized list price", "/price-list", { sku: "SKU-9", unitPrice: 1e15 }],
		["wrong type price", "/price-list", { sku: "SKU-9", unitPrice: "100" }],
	];
	for (const [label, path, body] of bad) {
		const res = await req("POST", `${base()}${path}`, body);
		assert.ok(
			[400, 404, 409, 422].includes(res.status),
			`${label}: got ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`,
		);
		assertEnvelope(res.body, label);
	}
	const injection = expectStatus(
		await req("GET", `${base()}/price-list?sku=${encodeURIComponent("' OR 1=1 --")}`),
		200,
		"injection sku filter",
	);
	assert.equal(injection.total, 0);
});

test("pagination and newest-first quotations", async () => {
	for (let i = 0; i < 3; i++) {
		expectStatus(
			await req("POST", `${base()}/quotations`, {
				customerId: seed.customer2Id,
				warehouseId: seed.warehouseId,
				lines: [{ sku: "SKU-2", quantity: 1, unitPrice: 1000 + i }],
			}),
			201,
			`page quote ${i}`,
		);
	}
	const page1 = expectStatus(
		await req("GET", `${base()}/quotations?customerId=${seed.customer2Id}&page=1&pageSize=2`),
		200,
		"page1",
	);
	assert.ok(page1.total >= 3);
	assert.equal(page1.items.length, 2);
	for (let i = 1; i < page1.items.length; i++) {
		assert.ok(page1.items[i - 1].createdAt >= page1.items[i].createdAt);
	}
});

test("tenant isolation", async () => {
	const quotes = expectStatus(await req("GET", `${base()}/quotations`), 200, "own quotes");
	const id = quotes.items[0].id;
	expectError(
		await api.request("GET", `/orgs/${other.tenantId}/b2b/quotations/${id}`, {
			token: other.token,
		}),
		404,
		"cross-tenant quotation",
	);
	const otherList = expectStatus(
		await api.request("GET", `/orgs/${other.tenantId}/b2b/quotations`, {
			token: other.token,
		}),
		200,
		"other quotes",
	);
	assert.equal(otherList.total, 0);
});
