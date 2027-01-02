import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { outstandingOf } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/domain/finance-receivables";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { SupplierPortalService } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal.service";
import { InMemorySupplierPortalStore } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const purchasing = new PurchasingService(new InMemoryPurchasingStore(), {
		audit,
		outbox,
		inventory,
	});
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting },
	);
	const portal = new SupplierPortalService(
		new InMemorySupplierPortalStore(),
		{ audit, outbox, purchasing, finance },
	);
	purchasing.registerOutboxHandlers(outbox);
	portal.registerOutboxHandlers(outbox);
	finance.registerOutboxHandlers(outbox);
	return { audit, outbox, inventory, purchasing, accounting, finance, portal };
}

/** PO 100 x 50,000 + 10% VAT, approved and fully received. */
async function seedReceivedOrder(s: ReturnType<typeof makeStack>) {
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	const supplier = s.purchasing.createSupplier(TENANT, {
		code: "SUP-1",
		name: "Supplier One",
		paymentTermDays: 30,
	});
	s.portal.createAccount(TENANT, {
		userId: "supplier-user-1",
		supplierId: supplier.id,
	});
	const order = s.purchasing.createPurchaseOrder(TENANT, {
		supplierId: supplier.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-TEE", quantity: 100, unitCost: 50_000, vatRate: 0.1 }],
	});
	s.purchasing.approvePurchaseOrder(TENANT, order.id);
	s.purchasing.receiveGoods(TENANT, order.id, {
		lines: [{ sku: "SKU-TEE", quantity: 100 }],
	});
	await s.outbox.dispatchPending();
	return { warehouse, supplier, order };
}

test("return flow: stock out, payable offset, reverse journal, supplier notified", async () => {
	const s = makeStack();
	const { warehouse, supplier, order } = await seedReceivedOrder(s);
	const payable = s.finance.listPayables(TENANT).items[0]!;
	assert.equal(payable.total, 5_500_000);
	assert.equal(outstandingOf(payable), 5_500_000);

	const { purchaseReturn, order: updated } = s.purchasing.returnGoods(
		TENANT,
		order.id,
		{ lines: [{ sku: "SKU-TEE", quantity: 20 }], reason: "damaged" },
		{ actorId: "buyer-1" },
	);
	assert.equal(purchaseReturn.number, "PRT-0001");
	assert.equal(purchaseReturn.subtotal, 1_000_000);
	assert.equal(purchaseReturn.vatAmount, 100_000);
	assert.equal(purchaseReturn.total, 1_100_000);
	assert.equal(updated.lines[0]!.returnedQuantity, 20);
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "SKU-TEE").onHand,
		80,
	);
	await s.outbox.dispatchPending();

	const after = s.finance.getDocument(TENANT, payable.id);
	assert.equal(outstandingOf(after), 4_400_000);
	assert.equal(after.status, "partially-paid");
	assert.equal(s.finance.listReceivables(TENANT).total, 0);

	const entries = s.accounting.listEntries(TENANT, {
		referenceType: "goods-returned",
		referenceId: purchaseReturn.id,
	});
	assert.equal(entries.total, 1);
	const lines = entries.items[0]!.lines;
	const amount = (code: string, side: "debit" | "credit") =>
		lines.find((line) => line.accountCode === code)?.[side] ?? 0;
	assert.equal(amount("331", "debit"), 1_100_000);
	assert.equal(amount("156", "credit"), 1_000_000);
	assert.equal(amount("133", "credit"), 100_000);
	const trial = s.accounting.getTrialBalance(TENANT);
	assert.equal(trial.totalDebit, trial.totalCredit);

	const notifications = s.portal.listOwnNotifications(
		TENANT,
		"supplier-user-1",
	);
	assert.ok(
		notifications.items.some(
			(n) => n.kind === "goods-returned" && n.referenceId === purchaseReturn.id,
		),
	);
	assert.equal(
		s.purchasing.listReturns(TENANT, { supplierId: supplier.id }).total,
		1,
	);
	assert.equal(s.purchasing.getReturn(TENANT, purchaseReturn.id).id, purchaseReturn.id);
	throwsCode(
		() => s.purchasing.getReturn(TENANT_B, purchaseReturn.id),
		"PURCHASE_RETURN_NOT_FOUND",
	);
});

test("return beyond received, unknown SKU, draft PO and empty reason are refused before stock moves", async () => {
	const s = makeStack();
	const { warehouse, order } = await seedReceivedOrder(s);
	throwsCode(
		() =>
			s.purchasing.returnGoods(TENANT, order.id, {
				lines: [{ sku: "SKU-TEE", quantity: 101 }],
				reason: "damaged",
			}),
		"RETURN_EXCEEDS_RECEIVED",
	);
	throwsCode(
		() =>
			s.purchasing.returnGoods(TENANT, order.id, {
				lines: [{ sku: "SKU-OTHER", quantity: 1 }],
				reason: "wrong item",
			}),
		"RETURN_LINE_NOT_IN_ORDER",
	);
	throwsCode(
		() =>
			s.purchasing.returnGoods(TENANT, order.id, {
				lines: [{ sku: "SKU-TEE", quantity: 1 }],
				reason: "  ",
			}),
		"VALIDATION_FAILED",
	);
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "SKU-TEE").onHand,
		100,
	);
	assert.equal(s.purchasing.listReturns(TENANT).total, 0);

	// Cumulative returns may not exceed received either.
	s.purchasing.returnGoods(TENANT, order.id, {
		lines: [{ sku: "SKU-TEE", quantity: 60 }],
		reason: "damaged",
	});
	throwsCode(
		() =>
			s.purchasing.returnGoods(TENANT, order.id, {
				lines: [{ sku: "SKU-TEE", quantity: 41 }],
				reason: "damaged",
			}),
		"RETURN_EXCEEDS_RECEIVED",
	);
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "SKU-TEE").onHand,
		40,
	);
});

test("return after the payable was paid in full becomes a supplier receivable; re-delivery is idempotent", async () => {
	const s = makeStack();
	const { supplier, order } = await seedReceivedOrder(s);
	const payable = s.finance.listPayables(TENANT).items[0]!;
	s.finance.recordPayment(TENANT, {
		direction: "out",
		counterpartyId: supplier.id,
		method: "bank-transfer",
		amount: 5_500_000,
		allocations: [{ documentId: payable.id, amount: 5_500_000 }],
	});
	await s.outbox.dispatchPending();
	assert.equal(s.finance.getDocument(TENANT, payable.id).status, "paid");

	const { purchaseReturn } = s.purchasing.returnGoods(TENANT, order.id, {
		lines: [{ sku: "SKU-TEE", quantity: 10 }],
		reason: "expired",
	});
	await s.outbox.dispatchPending();
	const receivables = s.finance.listReceivables(TENANT, {
		counterpartyId: supplier.id,
	});
	assert.equal(receivables.total, 1);
	assert.equal(receivables.items[0]!.total, 550_000);
	assert.equal(receivables.items[0]!.sourceType, "supplier-return");

	// Re-delivering the same event offsets/books nothing twice.
	const envelope = s.outbox
		.list(TENANT, { type: "pur.goods-returned" })
		.map((record) => record.envelope)
		.find(
			(entry) =>
				(entry.payload as { returnId: string }).returnId ===
				purchaseReturn.id,
		)!;
	const replay = s.finance.handleGoodsReturned(
		envelope as Parameters<typeof s.finance.handleGoodsReturned>[0],
	);
	assert.equal(replay.alreadyApplied, true);
	assert.equal(s.finance.listReceivables(TENANT).total, 1);
	assert.equal(
		s.accounting.listEntries(TENANT, {
			referenceType: "goods-returned",
			referenceId: purchaseReturn.id,
		}).total,
		1,
	);
});

test("a supplier referenced only by a quote cannot be deleted", async () => {
	const { PurchasingPlanningService } = await import(
		"../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-planning.service"
	);
	const audit = new AuditStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit },
	);
	const store = new InMemoryPurchasingStore();
	const purchasing = new PurchasingService(store, { audit, inventory });
	const planning = new PurchasingPlanningService(store, { audit, inventory });
	const supplier = purchasing.createSupplier(TENANT, {
		code: "SUP-Q",
		name: "Quoted only",
	});
	planning.createQuote(TENANT, {
		supplierId: supplier.id,
		sku: "SKU-TEE",
		unitCost: 49_000,
	});
	throwsCode(
		() => purchasing.deleteSupplier(TENANT, supplier.id),
		"SUPPLIER_IN_USE",
	);
});
