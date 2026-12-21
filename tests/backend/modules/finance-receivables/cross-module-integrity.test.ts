import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import {
	expectError,
	expectStatus,
	seedSales,
	type SalesSeed,
} from "../../../support/sales-test-seed";

/**
 * Worker C hardening: cross-module relation integrity for
 * sales/supply/finance/payments. Every case drives the real HTTP API
 * (no mocks) and asserts the *linked* state afterwards — stock,
 * payable/receivable balances, order status — not just the status code.
 */
let api: TestApi;
let owner: TestActor;
let other: TestActor;
let seed: SalesSeed;
let org: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;
const DAY = 86_400_000;

const req = (
	method: string,
	path: string,
	body?: unknown,
	token = owner.token,
) => api.request(method, `/orgs/${org}${path}`, { token, body });
const ok = async (method: string, path: string, body?: unknown, status = 201) =>
	expectStatus(await req(method, path, body), status, `${method} ${path}`);
const items = (d: any) => (Array.isArray(d) ? d : d.items);
async function balance(warehouseId: string, s: string) {
	const data = await ok(
		"GET",
		`/inventory/balances?warehouseId=${warehouseId}&sku=${s}`,
		undefined,
		200,
	);
	return items(data).find((b: any) => b.sku === s);
}
async function makeSupplier(code: string, name?: string) {
	return ok("POST", "/purchasing/suppliers", {
		code,
		name: name ?? `Supplier ${code}`,
		paymentTermDays: 30,
	});
}

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	other = await api.createActor(api.newTenant(), "owner");
	seed = await seedSales(api, owner);
});
after(async () => {
	await api.close();
});

describe("cross-module integrity (sales/supply/finance/payments)", () => {
	test("finance: duplicate allocations cannot overpay; counterparty must own the document", async () => {
		const doc = await ok("POST", "/finance/receivables", {
			sourceType: "hardening",
			sourceId: `dup-${suffix}`,
			counterpartyId: "cust-hard",
			dueDate: Date.now() + DAY,
			subtotal: 1000,
			vatAmount: 0,
		});
		// Two allocations to the same document, each within outstanding,
		// summing past it: must be rejected as a whole, nothing written.
		expectError(
			await req("POST", "/finance/payments", {
				direction: "in",
				counterpartyId: "cust-hard",
				method: "cash",
				amount: 1600,
				allocations: [
					{ documentId: doc.id, amount: 800 },
					{ documentId: doc.id, amount: 800 },
				],
			}),
			409,
			"duplicate allocation overpay",
			"ALLOCATION_EXCEEDS_OUTSTANDING",
		);
		let afterDoc = await ok(
			"GET",
			`/finance/documents/${doc.id}`,
			undefined,
			200,
		);
		assert.equal(afterDoc.paidAmount, 0, "rejected payment writes nothing");

		// A payment from a different counterparty cannot settle this debt.
		expectError(
			await req("POST", "/finance/payments", {
				direction: "in",
				counterpartyId: "someone-else",
				method: "cash",
				amount: 100,
				allocations: [{ documentId: doc.id, amount: 100 }],
			}),
			409,
			"counterparty mismatch",
			"ALLOCATION_COUNTERPARTY_MISMATCH",
		);

		// Legit split allocations to the same document still work and sum.
		const paid = await ok("POST", "/finance/payments", {
			direction: "in",
			counterpartyId: "cust-hard",
			method: "cash",
			amount: 1000,
			allocations: [
				{ documentId: doc.id, amount: 400 },
				{ documentId: doc.id, amount: 600 },
			],
		});
		assert.equal(
			paid.allocations.length,
			1,
			"allocations merged per document",
		);
		afterDoc = await ok(
			"GET",
			`/finance/documents/${doc.id}`,
			undefined,
			200,
		);
		assert.equal(afterDoc.paidAmount, 1000);
		assert.equal(afterDoc.status, "paid");
		// Paid document refuses further payment (state guard).
		expectError(
			await req("POST", "/finance/payments", {
				direction: "in",
				counterpartyId: "cust-hard",
				method: "cash",
				amount: 1,
				allocations: [{ documentId: doc.id, amount: 1 }],
			}),
			409,
			"pay paid document",
		);
	});

	test("inventory: adjustment cannot drive available below zero under reservation; concurrent reservations race safely", async () => {
		const s = sku("ADJ");
		await ok("POST", "/inventory/receipts", {
			warehouseId: seed.warehouseId,
			sku: s,
			quantity: 10,
		});
		await ok("POST", "/inventory/reservations", {
			warehouseId: seed.warehouseId,
			sku: s,
			quantity: 8,
		});
		// onHand 10 - 5 = 5 still >= 0, but reserved 8 would strand
		// available at -3: the adjustment must be refused.
		expectError(
			await req("POST", "/inventory/adjustments", {
				warehouseId: seed.warehouseId,
				sku: s,
				delta: -5,
				reason: "count",
			}),
			409,
			"adjust below reserved",
			"INSUFFICIENT_STOCK",
		);
		let bal = await balance(seed.warehouseId, s);
		assert.deepEqual(
			{
				onHand: bal.onHand,
				reserved: bal.reserved,
				available: bal.available,
			},
			{ onHand: 10, reserved: 8, available: 2 },
		);
		// Adjusting down to exactly the reserved quantity is fine.
		await ok("POST", "/inventory/adjustments", {
			warehouseId: seed.warehouseId,
			sku: s,
			delta: -2,
			reason: "count",
		});
		bal = await balance(seed.warehouseId, s);
		assert.equal(bal.available, 0);

		// Two concurrent reservations for 60 of 100: exactly one wins.
		const r = sku("RACE");
		await ok("POST", "/inventory/receipts", {
			warehouseId: seed.warehouseId,
			sku: r,
			quantity: 100,
		});
		const results = await Promise.all([
			req("POST", "/inventory/reservations", {
				warehouseId: seed.warehouseId,
				sku: r,
				quantity: 60,
			}),
			req("POST", "/inventory/reservations", {
				warehouseId: seed.warehouseId,
				sku: r,
				quantity: 60,
			}),
		]);
		assert.deepEqual(
			results.map((x) => x.status).sort(),
			[201, 409],
			"one reservation wins the race",
		);
		bal = await balance(seed.warehouseId, r);
		assert.equal(bal.reserved, 60);
		assert.equal(bal.available, 40);
	});

	test("purchasing: duplicate SKU lines receive across lines at each line cost; payable chain reconciles", async () => {
		const supplier = await makeSupplier(`DP${suffix}`);
		const s = sku("DUPPO");
		const order = await ok("POST", "/purchasing/orders", {
			supplierId: supplier.id,
			warehouseId: seed.warehouseId,
			lines: [
				{ sku: s, quantity: 5, unitCost: 100, vatRate: 0 },
				{ sku: s, quantity: 5, unitCost: 200, vatRate: 0 },
			],
		});
		assert.equal(order.total, 1500);
		await ok("POST", `/purchasing/orders/${order.id}/approve`, {});
		const receipt = await ok(
			"POST",
			`/purchasing/orders/${order.id}/receipts`,
			{
				lines: [{ sku: s, quantity: 7 }],
			},
		);
		const receiptRecord = receipt.receipt ?? receipt;
		assert.equal(
			receiptRecord.total,
			900,
			"5x100 + 2x200 across the two lines, not 7x first-line cost",
		);
		let current = await ok(
			"GET",
			`/purchasing/orders/${order.id}`,
			undefined,
			200,
		);
		assert.equal(current.status, "partially-received");
		assert.deepEqual(
			current.lines.map((l: any) => l.receivedQuantity),
			[5, 2],
			"received quantity distributed, not double-counted on both lines",
		);
		const receipt2 = await ok(
			"POST",
			`/purchasing/orders/${order.id}/receipts`,
			{
				lines: [{ sku: s, quantity: 3 }],
			},
		);
		assert.equal((receipt2.receipt ?? receipt2).total, 600);
		current = await ok(
			"GET",
			`/purchasing/orders/${order.id}`,
			undefined,
			200,
		);
		assert.equal(current.status, "received");
		assert.equal((await balance(seed.warehouseId, s)).onHand, 10);
		// Over-receipt after full receipt is a state conflict.
		expectError(
			await req("POST", `/purchasing/orders/${order.id}/receipts`, {
				lines: [{ sku: s, quantity: 1 }],
			}),
			409,
			"receive on received order",
		);
		// Finance chain: goods-received events opened payables summing to
		// the PO total, owed to this supplier.
		await new Promise((resolve) => setTimeout(resolve, 100));
		const payables = items(
			await ok(
				"GET",
				`/finance/payables?counterpartyId=${supplier.id}&pageSize=50`,
				undefined,
				200,
			),
		);
		assert.equal(
			payables.reduce((sum: number, d: any) => sum + d.total, 0),
			1500,
			"payables reconcile to PO total",
		);
		// Three-way match is cumulative across invoices and aggregates
		// duplicate PO lines: the first invoice for the full received
		// quantity matches, a second one for the same goods does not.
		const inv1 = await ok("POST", "/purchasing/invoices", {
			supplierId: supplier.id,
			purchaseOrderId: order.id,
			invoiceNumber: `INV1-${suffix}`,
			lines: [
				{ sku: s, quantity: 5, unitCost: 100, vatRate: 0 },
				{ sku: s, quantity: 5, unitCost: 200, vatRate: 0 },
			],
		});
		assert.equal(
			inv1.match.status,
			"matched",
			JSON.stringify(inv1.match.discrepancies),
		);
		const inv2 = await ok("POST", "/purchasing/invoices", {
			supplierId: supplier.id,
			purchaseOrderId: order.id,
			invoiceNumber: `INV2-${suffix}`,
			lines: [{ sku: s, quantity: 10, unitCost: 150, vatRate: 0 }],
		});
		assert.equal(inv2.match.status, "discrepancy");
		assert.ok(
			inv2.match.discrepancies.some(
				(d: any) => d.code === "INVOICE_QTY_EXCEEDS_RECEIVED",
			),
			"cumulative invoiced quantity exceeds received",
		);
		// Supplier with purchase orders cannot be deleted (parent/child).
		expectError(
			await req("DELETE", `/purchasing/suppliers/${supplier.id}`),
			409,
			"delete supplier with orders",
			"SUPPLIER_IN_USE",
		);
	});

	test("supplier portal: duplicate confirm/ASN lines aggregate against the PO", async () => {
		const supplier = await makeSupplier(`SP${suffix}`);
		const s = sku("PORTAL");
		const order = await ok("POST", "/purchasing/orders", {
			supplierId: supplier.id,
			warehouseId: seed.warehouseId,
			lines: [{ sku: s, quantity: 10, unitCost: 100, vatRate: 0 }],
		});
		await ok("POST", `/purchasing/orders/${order.id}/approve`, {});
		await ok("POST", "/supplier-portal/accounts", {
			userId: owner.accountId,
			supplierId: supplier.id,
			displayName: "Hardening portal",
			email: owner.email,
		});
		expectError(
			await req(
				"POST",
				`/supplier-portal/purchase-orders/${order.id}/confirm`,
				{
					userId: owner.accountId,
					mode: "partial",
					reason: "split",
					lines: [
						{ sku: s, quantity: 6 },
						{ sku: s, quantity: 6 },
					],
				},
			),
			409,
			"duplicate confirm lines over PO",
			"CONFIRMATION_EXCEEDS_ORDER",
		);
		expectError(
			await req("POST", "/supplier-portal/asn", {
				userId: owner.accountId,
				purchaseOrderId: order.id,
				packageCount: 1,
				lines: [
					{ sku: s, quantity: 6 },
					{ sku: s, quantity: 6 },
				],
			}),
			409,
			"duplicate ASN lines over PO",
			"ASN_EXCEEDS_ORDER",
		);
		// A within-limit split still works.
		const asn = await ok("POST", "/supplier-portal/asn", {
			userId: owner.accountId,
			purchaseOrderId: order.id,
			packageCount: 1,
			lines: [
				{ sku: s, quantity: 4 },
				{ sku: s, quantity: 6 },
			],
		});
		assert.equal(asn.status, "announced");
	});

	test("pos: duplicate return lines, return-after-exchange, exchange duplicates, idempotency payload conflict", async () => {
		const shift = await ok("POST", "/pos/shifts", {
			cashierId: `hard-${suffix}`,
			openingCash: 0,
		});
		const body = {
			shiftId: shift.id,
			warehouseId: seed.warehouseId,
			customerId: seed.customerId,
			lines: [
				{ sku: "SKU-1", name: "Item", quantity: 2, unitPrice: 100000 },
			],
			paymentMethod: "cash",
			vatRate: 0.1,
			clientOrderId: `hard-${suffix}`,
		};
		const checkout = await ok("POST", "/pos/orders", body);
		const order = checkout.order ?? checkout;
		// Same idempotency key, different basket: conflict, not silent replay.
		expectError(
			await req("POST", "/pos/orders", {
				...body,
				lines: [
					{
						sku: "SKU-1",
						name: "Item",
						quantity: 5,
						unitPrice: 100000,
					},
				],
			}),
			409,
			"idempotency key reused with different payload",
			"IDEMPOTENCY_CONFLICT",
		);
		// Duplicate return lines aggregate: 2+2 against 2 sold is refused.
		expectError(
			await req("POST", `/pos/orders/${order.id}/returns`, {
				lines: [
					{ sku: "SKU-1", quantity: 2 },
					{ sku: "SKU-1", quantity: 2 },
				],
				reason: "dup",
			}),
			409,
			"duplicate return lines",
			"RETURN_QUANTITY_EXCEEDED",
		);
		// Exchange one, then returning both must fail (exchanged counts).
		await ok("POST", `/pos/orders/${order.id}/exchanges`, {
			returnedLines: [{ sku: "SKU-1", quantity: 1 }],
			newLines: [{ sku: "SKU-2", quantity: 1, unitPrice: 120000 }],
			reason: "swap",
		});
		expectError(
			await req("POST", `/pos/orders/${order.id}/returns`, {
				lines: [{ sku: "SKU-1", quantity: 2 }],
				reason: "after exchange",
			}),
			409,
			"return after exchange over sold",
			"RETURN_QUANTITY_EXCEEDED",
		);
		const ret = await ok("POST", `/pos/orders/${order.id}/returns`, {
			lines: [{ sku: "SKU-1", quantity: 1 }],
			reason: "last one",
		});
		assert.equal((ret.record ?? ret).refundTotal, 110000);
		// Exchange duplicates aggregate too (nothing left to exchange).
		expectError(
			await req("POST", `/pos/orders/${order.id}/exchanges`, {
				returnedLines: [
					{ sku: "SKU-1", quantity: 1 },
					{ sku: "SKU-1", quantity: 1 },
				],
				newLines: [{ sku: "SKU-2", quantity: 1, unitPrice: 120000 }],
				reason: "dup exchange",
			}),
			409,
			"duplicate exchange lines",
			"EXCHANGE_QUANTITY_EXCEEDED",
		);
	});

	test("b2b: delivery is atomic when a later line is expired stock; invoice->receivable->payment chain", async () => {
		const good = sku("GOOD");
		const dead = sku("DEAD");
		await ok("POST", "/inventory/receipts", {
			warehouseId: seed.warehouseId,
			sku: good,
			quantity: 5,
		});
		await ok("POST", "/inventory/lots", {
			warehouseId: seed.warehouseId,
			sku: dead,
			quantity: 5,
			lotCode: `EXP-${suffix}`,
			expiryDate: Date.now() - DAY,
		});
		const quote = await ok("POST", "/b2b/quotations", {
			customerId: seed.customer2Id,
			warehouseId: seed.warehouseId,
			lines: [
				{ sku: good, quantity: 2, unitPrice: 1000, vatRate: 0 },
				{ sku: dead, quantity: 2, unitPrice: 1000, vatRate: 0 },
			],
		});
		await ok("POST", `/b2b/quotations/${quote.id}/send`, {});
		await ok("POST", `/b2b/quotations/${quote.id}/accept`, {});
		const order = await ok(
			"POST",
			`/b2b/quotations/${quote.id}/orders`,
			{},
		);
		expectError(
			await req("POST", `/b2b/orders/${order.id}/deliver`, {}),
			409,
			"deliver with expired line",
		);
		// Atomicity: the good line must not have been issued either.
		assert.equal((await balance(seed.warehouseId, good)).onHand, 5);
		const afterOrder = await ok(
			"GET",
			`/b2b/orders/${order.id}`,
			undefined,
			200,
		);
		assert.equal(afterOrder.status, "confirmed");

		// Clean chain: quote -> deliver -> invoice -> receivable -> pay in full.
		const quote2 = await ok("POST", "/b2b/quotations", {
			customerId: seed.customer2Id,
			warehouseId: seed.warehouseId,
			lines: [{ sku: good, quantity: 2, unitPrice: 1000, vatRate: 0.1 }],
		});
		await ok("POST", `/b2b/quotations/${quote2.id}/send`, {});
		await ok("POST", `/b2b/quotations/${quote2.id}/accept`, {});
		const order2 = await ok(
			"POST",
			`/b2b/quotations/${quote2.id}/orders`,
			{},
		);
		await ok("POST", `/b2b/orders/${order2.id}/deliver`, {});
		assert.equal((await balance(seed.warehouseId, good)).onHand, 3);
		const invoice = await ok("POST", `/b2b/orders/${order2.id}/invoices`, {
			dueDays: 30,
		});
		assert.equal(invoice.total, 2200);
		const receivables = items(
			await ok(
				"GET",
				`/finance/receivables?counterpartyId=${seed.customer2Id}&pageSize=50`,
				undefined,
				200,
			),
		).filter((d: any) => d.sourceId === invoice.id);
		assert.equal(
			receivables.length,
			1,
			"exactly one receivable per invoice",
		);
		assert.equal(receivables[0].total, 2200);
		await ok("POST", "/finance/payments", {
			direction: "in",
			counterpartyId: seed.customer2Id,
			method: "bank-transfer",
			amount: 2200,
			allocations: [{ documentId: receivables[0].id, amount: 2200 }],
		});
		const settled = await ok(
			"GET",
			`/finance/documents/${receivables[0].id}`,
			undefined,
			200,
		);
		assert.equal(settled.status, "paid");
		// The fin.payment-received event mirrors settlement back onto
		// the B2B invoice/order through the shared outbox.
		await new Promise((resolve) => setTimeout(resolve, 100));
		const mirrored = await ok(
			"GET",
			`/b2b/invoices/${invoice.id}`,
			undefined,
			200,
		);
		assert.equal(mirrored.status, "paid");
		const mirroredOrder = await ok(
			"GET",
			`/b2b/orders/${order2.id}`,
			undefined,
			200,
		);
		assert.equal(mirroredOrder.status, "paid");
	});

	test("logistics: COD duplicate/repeat reconciliation, carrier webhook ownership + regression, shipment FK relations", async () => {
		const carrierA = await ok("POST", "/logistics/carriers", {
			code: `CA${suffix}`,
			name: "Carrier A",
		});
		const carrierB = await ok("POST", "/logistics/carriers", {
			code: `CB${suffix}`,
			name: "Carrier B",
		});
		const svcA = await ok(
			"POST",
			`/logistics/carriers/${carrierA.id}/services`,
			{
				code: "ECO",
				name: "Eco",
				estimatedTransitHours: 24,
			},
		);
		// Service of carrier A cannot ride on carrier B; orphan warehouse
		// and inactive carrier are refused at creation.
		expectError(
			await req("POST", "/logistics/shipments", {
				carrierId: carrierB.id,
				serviceId: svcA.id,
				warehouseId: seed.warehouseId,
				zone: "HN",
				address: "1 Pho Hue",
				codAmount: 1000,
			}),
			409,
			"service/carrier mismatch",
			"CARRIER_SERVICE_MISMATCH",
		);
		expectError(
			await req("POST", "/logistics/shipments", {
				carrierId: carrierA.id,
				warehouseId: randomUUID(),
				zone: "HN",
				address: "1 Pho Hue",
				codAmount: 1000,
			}),
			404,
			"orphan warehouse",
		);
		const shipment = await ok("POST", "/logistics/shipments", {
			carrierId: carrierA.id,
			serviceId: svcA.id,
			warehouseId: seed.warehouseId,
			zone: "HN",
			address: "1 Pho Hue",
			codAmount: 500000,
			lines: [{ sku: "SKU-1", quantity: 1 }],
		});
		const dispatched = await ok(
			"POST",
			"/logistics/shipments/bulk-dispatch",
			{
				shipmentIds: [shipment.id, shipment.id],
			},
		);
		assert.equal(dispatched.length, 1, "duplicate dispatch ids collapse");
		const trackingCode = dispatched[0].trackingCode;
		// Carrier B's webhook cannot move carrier A's shipment.
		expectError(
			await req(
				"POST",
				`/logistics/tracking/webhooks/cb${suffix.toLowerCase()}`,
				{
					eventId: `wrong-carrier-${suffix}`,
					trackingCode,
					status: "delivered",
				},
			),
			409,
			"webhook from wrong carrier",
			"SHIPMENT_CARRIER_MISMATCH",
		);
		let current = await ok(
			"GET",
			`/logistics/shipments/${shipment.id}`,
			undefined,
			200,
		);
		assert.equal(current.status, "dispatched");
		// In-transit, then a regression to created is refused.
		await ok(
			"POST",
			`/logistics/tracking/webhooks/ca${suffix.toLowerCase()}`,
			{
				eventId: `ev-transit-${suffix}`,
				trackingCode,
				status: "in-transit",
			},
		);
		expectError(
			await req(
				"POST",
				`/logistics/tracking/webhooks/ca${suffix.toLowerCase()}`,
				{
					eventId: `ev-regress-${suffix}`,
					trackingCode,
					status: "created",
				},
			),
			409,
			"status regression",
			"SHIPMENT_STATUS_REGRESSION",
		);
		await ok(
			"POST",
			`/logistics/tracking/webhooks/ca${suffix.toLowerCase()}`,
			{
				eventId: `ev-delivered-${suffix}`,
				trackingCode,
				status: "delivered",
			},
		);
		// Duplicate shipment ids in one reconciliation count COD once;
		// the same shipment cannot be reconciled twice.
		const rec = await ok("POST", "/logistics/cod-reconciliations", {
			carrierId: carrierA.id,
			shipmentIds: [shipment.id, shipment.id],
			remittedAmount: 500000,
		});
		assert.equal(rec.expectedAmount, 500000);
		assert.deepEqual(rec.shipmentIds, [shipment.id]);
		expectError(
			await req("POST", "/logistics/cod-reconciliations", {
				carrierId: carrierA.id,
				shipmentIds: [shipment.id],
				remittedAmount: 500000,
			}),
			409,
			"shipment reconciled twice",
			"SHIPMENT_ALREADY_RECONCILED",
		);
		// Inactive carrier cannot take new shipments.
		await ok(
			"DELETE",
			`/logistics/carriers/${carrierB.id}`,
			undefined,
			200,
		);
		expectError(
			await req("POST", "/logistics/shipments", {
				carrierId: carrierB.id,
				warehouseId: seed.warehouseId,
				zone: "HN",
				address: "1 Pho Hue",
				codAmount: 0,
			}),
			409,
			"inactive carrier shipment",
			"CARRIER_INACTIVE",
		);
		current = await ok(
			"GET",
			`/logistics/shipments/${shipment.id}`,
			undefined,
			200,
		);
		assert.equal(current.status, "delivered");
		// COD reconciliation opened exactly one carrier receivable in
		// finance through the shared outbox.
		await new Promise((resolve) => setTimeout(resolve, 100));
		const codReceivables = items(
			await ok(
				"GET",
				`/finance/receivables?counterpartyId=${carrierA.id}&pageSize=50`,
				undefined,
				200,
			),
		);
		assert.equal(codReceivables.length, 1);
		assert.equal(codReceivables[0].total, 500000);
	});

	test("payments: connection with transactions cannot be deleted (no orphan tx/webhook)", async () => {
		const connection = await ok("POST", "/payment-gateways/connections", {
			provider: "vietqr",
			environment: "sandbox",
			displayName: `Hardening ${suffix}`,
			enabled: true,
			credentials: {},
			config: {
				bankBin: "970436",
				accountNo: "1234567890",
				accountName: "NGUYEN VAN A",
				returnUrl: "https://shop.example.com/return",
				cancelUrl: "https://shop.example.com/cancel",
				webhookBaseUrl: "https://api.example.com",
			},
		});
		const tx = await ok("POST", "/payment-gateways/transactions", {
			connectionId: connection.id,
			amount: 100000,
			reference: `HARD-${suffix}`,
		});
		assert.ok(tx.id);
		expectError(
			await req(
				"DELETE",
				`/payment-gateways/connections/${connection.id}`,
			),
			409,
			"delete connection with transactions",
			"CONNECTION_IN_USE",
		);
		const stillThere = await ok(
			"GET",
			`/payment-gateways/connections/${connection.id}`,
			undefined,
			200,
		);
		assert.equal(stillThere.id, connection.id);
	});

	test("cross-tenant FKs and diacritic-insensitive search + pagination", async () => {
		// Other tenant's supplier/warehouse/customer ids are orphans here.
		const foreignSupplier = expectStatus(
			await api.request(
				"POST",
				`/orgs/${other.tenantId}/purchasing/suppliers`,
				{
					token: other.token,
					body: { code: `FR${suffix}`, name: "Foreign" },
				},
			),
			201,
			"foreign supplier",
		);
		expectError(
			await req("POST", "/purchasing/orders", {
				supplierId: foreignSupplier.id,
				warehouseId: seed.warehouseId,
				lines: [{ sku: sku("X"), quantity: 1, unitCost: 1 }],
			}),
			404,
			"cross-tenant supplier FK",
		);
		expectError(
			await req("POST", "/b2b/quotations", {
				customerId: randomUUID(),
				warehouseId: seed.warehouseId,
				lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1 }],
			}),
			404,
			"orphan customer FK",
		);
		// Search without diacritics finds the Vietnamese name; unicode and
		// extra whitespace in the query do not skew the result.
		const vn = await makeSupplier(`VN${suffix}`, "Công ty Điện Máy Xanh");
		const found = items(
			await ok(
				"GET",
				`/purchasing/suppliers?search=${encodeURIComponent("  dien   may ")}&page=1&pageSize=10`,
				undefined,
				200,
			),
		);
		assert.ok(
			found.some((s: any) => s.id === vn.id),
			"diacritic-insensitive search",
		);
		const page = await ok(
			"GET",
			"/purchasing/suppliers?page=1&pageSize=2",
			undefined,
			200,
		);
		assert.equal(items(page).length, 2);
		assert.ok(page.total >= 3);
	});
});
