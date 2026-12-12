import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import {
	computeOrderTotals,
	PosSalesService,
} from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

test("order totals: line discounts, subtotal, VAT on top", () => {
	const totals = computeOrderTotals(
		[
			{
				sku: "SKU-1",
				quantity: 2,
				unitPrice: 150_000,
				discountAmount: 10_000,
			},
			{ sku: "SKU-2", quantity: 1, unitPrice: 50_000 },
		],
		0.1,
	);
	assert.equal(totals.lines[0]?.lineTotal, 290_000);
	assert.equal(totals.subtotal, 340_000);
	assert.equal(totals.discountTotal, 10_000);
	assert.equal(totals.vatAmount, 34_000);
	assert.equal(totals.total, 374_000);
});

test("order totals reject empty orders, bad quantities and over-discounts", () => {
	throwsCode(() => computeOrderTotals([], 0.1), "EMPTY_ORDER");
	throwsCode(
		() =>
			computeOrderTotals(
				[{ sku: "S", quantity: 0, unitPrice: 100 }],
				0.1,
			),
		"INVALID_QUANTITY",
	);
	throwsCode(
		() =>
			computeOrderTotals(
				[
					{
						sku: "S",
						quantity: 1,
						unitPrice: 100,
						discountAmount: 101,
					},
				],
				0.1,
			),
		"INVALID_DISCOUNT",
	);
});

test("a cashier can hold only one open shift per tenant", () => {
	const pos = new PosSalesService(new InMemoryPosStore());
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 500_000,
	});
	assert.equal(shift.status, "open");
	throwsCode(
		() =>
			pos.openShift(TENANT_A, { cashierId: "cashier-1", openingCash: 0 }),
		"SHIFT_ALREADY_OPEN",
	);
	const other = pos.openShift(TENANT_A, {
		cashierId: "cashier-2",
		openingCash: 0,
	});
	assert.notEqual(other.id, shift.id);
	assert.equal(pos.listShifts(TENANT_B).total, 0);
});

test("closing a shift reconciles expected cash from cash sales minus cash refunds", () => {
	const pos = new PosSalesService(new InMemoryPosStore());
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 500_000,
	});
	const cashOrder = pos.recordCompletedOrder(TENANT_A, {
		shiftId: shift.id,
		customerId: "walk-in",
		warehouseId: "wh-1",
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 340_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-1",
	});
	pos.recordCompletedOrder(TENANT_A, {
		shiftId: shift.id,
		customerId: "walk-in",
		warehouseId: "wh-1",
		lines: [{ sku: "SKU-2", quantity: 1, unitPrice: 100_000 }],
		vatRate: 0.1,
		paymentMethod: "card",
		correlationId: "corr-2",
	});
	pos.recordReturn(TENANT_A, {
		orderId: cashOrder.id,
		lines: [{ sku: "SKU-1", quantity: 1 }],
		refundSubtotal: 340_000,
		vatRefund: 34_000,
		reason: "Changed mind",
		correlationId: "corr-3",
	});
	const closed = pos.closeShift(TENANT_A, shift.id, { closingCash: 500_000 });
	// 500,000 float + 374,000 cash sale - 374,000 cash refund; the card sale never touches the drawer.
	assert.equal(closed.expectedCash, 500_000);
	assert.equal(closed.status, "closed");
	throwsCode(
		() => pos.closeShift(TENANT_A, shift.id),
		"SHIFT_ALREADY_CLOSED",
	);
});

test("closing a shift emits pos.shift-closed with the reconciliation figures", () => {
	const outbox = new OutboxStore();
	const pos = new PosSalesService(new InMemoryPosStore(), { outbox });
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 100_000,
	});
	pos.closeShift(
		TENANT_A,
		shift.id,
		{ closingCash: 100_000 },
		{ correlationId: "corr-close" },
	);
	const events = outbox.list(TENANT_A, { type: "pos.shift-closed" });
	assert.equal(events.length, 1);
	const payload = events[0]?.envelope.payload as {
		expectedCash: number;
		orderCount: number;
	};
	assert.equal(payload.expectedCash, 100_000);
	assert.equal(payload.orderCount, 0);
});

test("returns move the order status from completed to partially-returned to returned", () => {
	const pos = new PosSalesService(new InMemoryPosStore());
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 0,
	});
	const order = pos.recordCompletedOrder(TENANT_A, {
		shiftId: shift.id,
		customerId: "walk-in",
		warehouseId: "wh-1",
		lines: [{ sku: "SKU-1", quantity: 2, unitPrice: 100_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-1",
	});
	pos.recordReturn(TENANT_A, {
		orderId: order.id,
		lines: [{ sku: "SKU-1", quantity: 1 }],
		refundSubtotal: 100_000,
		vatRefund: 10_000,
		reason: "Wrong size",
		correlationId: "corr-2",
	});
	assert.equal(pos.getOrder(TENANT_A, order.id).status, "partially-returned");
	pos.recordReturn(TENANT_A, {
		orderId: order.id,
		lines: [{ sku: "SKU-1", quantity: 1 }],
		refundSubtotal: 100_000,
		vatRefund: 10_000,
		reason: "Wrong size",
		correlationId: "corr-3",
	});
	assert.equal(pos.getOrder(TENANT_A, order.id).status, "returned");
	const receipt = pos.getReceipt(TENANT_A, order.id);
	assert.equal(receipt.returns.length, 2);
	assert.equal(receipt.shift.id, shift.id);
});

test("orders and shifts never leak across tenants", () => {
	const pos = new PosSalesService(new InMemoryPosStore());
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 0,
	});
	const order = pos.recordCompletedOrder(TENANT_A, {
		shiftId: shift.id,
		customerId: "walk-in",
		warehouseId: "wh-1",
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-1",
	});
	throwsCode(() => pos.getOrder(TENANT_B, order.id), "ORDER_NOT_FOUND");
	throwsCode(() => pos.getShift(TENANT_B, shift.id), "SHIFT_NOT_FOUND");
	assert.equal(pos.listOrders(TENANT_B).total, 0);
});

test("POS-UP26: split tenders must sum to the total and close reconciles per method with cash variance", () => {
	const pos = new PosSalesService(new InMemoryPosStore());
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 500_000,
	});
	// Total = 100,000 + 10% VAT = 110,000, split cash/card.
	const order = pos.recordCompletedOrder(TENANT_A, {
		shiftId: shift.id,
		customerId: "walk-in",
		warehouseId: "wh-1",
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		payments: [
			{ method: "cash", amount: 60_000 },
			{ method: "card", amount: 50_000 },
		],
		clientOrderId: "client-1",
		correlationId: "corr-up26",
	});
	assert.deepEqual(order.payments, [
		{ method: "cash", amount: 60_000 },
		{ method: "card", amount: 50_000 },
	]);
	assert.equal(
		pos.findOrderByClientOrderId(TENANT_A, "client-1")?.id,
		order.id,
	);
	throwsCode(
		() =>
			pos.recordCompletedOrder(TENANT_A, {
				shiftId: shift.id,
				customerId: "walk-in",
				warehouseId: "wh-1",
				lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100_000 }],
				vatRate: 0.1,
				paymentMethod: "cash",
				payments: [{ method: "cash", amount: 100_000 }],
				correlationId: "corr-up26-bad",
			}),
		"PAYMENT_TENDERS_MISMATCH",
	);
	const closed = pos.closeShift(TENANT_A, shift.id, { countedCash: 555_000 });
	assert.equal(closed.expectedCash, 560_000);
	assert.equal(closed.cashVariance, -5_000);
	const byMethod = new Map(
		closed.paymentReconciliation!.map((row) => [row.method, row]),
	);
	assert.equal(byMethod.get("cash")!.gross, 60_000);
	assert.equal(byMethod.get("card")!.gross, 50_000);
	assert.equal(byMethod.get("bank-transfer")!.net, 0);
});

test("POS-UP26: checkout replay with the same clientOrderId returns the original order without deducting stock again", async () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{
			outbox,
		},
	);
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		outbox,
	});
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), { outbox });
	const pos = new PosSalesService(new InMemoryPosStore(), { outbox });
	const checkout = new PosCheckoutService({
		pos,
		inventory,
		crm,
		accounting,
		outbox,
		audit,
	});
	const warehouse = inventory.createWarehouse(TENANT_A, {
		code: "MAIN",
		name: "Main",
	});
	inventory.receiveStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 5,
	});
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 0,
	});
	const input = {
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-1", quantity: 2, unitPrice: 100_000 }],
		paymentMethod: "cash" as const,
		payments: [
			{ method: "cash" as const, amount: 120_000 },
			{ method: "bank-transfer" as const, amount: 100_000 },
		],
		clientOrderId: "offline-42",
		actorId: "cashier-1",
	};
	const first = await checkout.checkout(TENANT_A, input);
	assert.equal(first.order.total, 220_000);
	const replay = await checkout.checkout(TENANT_A, input);
	assert.equal(replay.duplicated, true);
	assert.equal(replay.order.id, first.order.id);
	assert.equal(pos.listOrders(TENANT_A).total, 1);
	const balance = inventory.getBalance(TENANT_A, warehouse.id, "SKU-1");
	assert.equal(balance.onHand, 3, "stock deducted exactly once");
});

test("admin auto-search filters orders/shifts/buy-backs newest-first", () => {
	const pos = new PosSalesService(new InMemoryPosStore());
	const shift = pos.openShift(TENANT_A, {
		cashierId: "Lan-01",
		openingCash: 0,
	});
	pos.openShift(TENANT_A, { cashierId: "Minh-02", openingCash: 0 });
	const order = pos.recordCompletedOrder(TENANT_A, {
		shiftId: shift.id,
		customerId: "cust-9",
		warehouseId: "wh-1",
		lines: [
			{
				sku: "IP15-128",
				name: "iPhone 15",
				quantity: 1,
				unitPrice: 100_000,
			},
		],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-search",
	});
	assert.equal(pos.listOrders(TENANT_A, { search: "iphone" }).total, 1);
	assert.equal(
		pos.listOrders(TENANT_A, { search: "IP15" }).items[0]?.id,
		order.id,
	);
	assert.equal(pos.listOrders(TENANT_A, { search: "khong-co" }).total, 0);
	assert.equal(pos.listOrders(TENANT_A, { status: "completed" }).total, 1);
	assert.equal(pos.listShifts(TENANT_A, { search: "lan" }).total, 1);
	pos.createBuyBack(TENANT_A, {
		warehouseId: "wh-1",
		sku: "USED-IP13",
		quantity: 1,
		amount: 5_000_000,
	});
	assert.equal(pos.listBuyBacks(TENANT_A, { search: "used-ip" }).total, 1);
	assert.equal(pos.listBuyBacks(TENANT_A, { search: "zzz" }).total, 0);
	// Search never widens tenant scope.
	assert.equal(pos.listOrders(TENANT_B, { search: "iphone" }).total, 0);
});

test("orders carry a DH-###### business code; legacy orders derive one on read", () => {
	const store = new InMemoryPosStore();
	const pos = new PosSalesService(store);
	const shift = pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 0,
	});
	const input = {
		shiftId: shift.id,
		customerId: "walk-in",
		warehouseId: "wh-1",
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100_000 }],
		vatRate: 0.1,
		paymentMethod: "cash" as const,
		correlationId: "corr-code",
	};
	const first = pos.recordCompletedOrder(TENANT_A, input);
	const second = pos.recordCompletedOrder(TENANT_A, input);
	assert.equal(first.code, "DH-000001");
	assert.equal(second.code, "DH-000002");
	// Search by the business code finds the order.
	assert.equal(
		pos.listOrders(TENANT_A, { search: "dh-000002" }).items[0]?.id,
		second.id,
	);
	// A legacy row without a code (pre-DH data) still displays one,
	// derived from chronological rank, in list and detail alike.
	store.insertOrder({
		...first,
		id: "legacy-order-id",
		code: undefined,
		createdAt: first.createdAt - 60_000,
	});
	assert.equal(pos.getOrder(TENANT_A, "legacy-order-id").code, "DH-000003");
	const listed = pos.listOrders(TENANT_A, {}).items;
	assert.ok(listed.every((order) => /^DH-\d{6}$/.test(order.code ?? "")));
	// The next real checkout never reuses a sequence already taken.
	assert.equal(pos.recordCompletedOrder(TENANT_A, input).code, "DH-000004");
});
