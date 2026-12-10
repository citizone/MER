import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { MockDebtReminderNotifier } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/debt-reminder-notifier";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { SupplierPortalService } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal.service";
import { InMemorySupplierPortalStore } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const DAY_MS = 86_400_000;

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

/**
 * Phase-2 Batch 5 stack: supplier portal wired exactly as its Nest
 * module wires it — purchasing and finance-receivables are the real
 * services on the shared audit + outbox backbone, and both handler
 * registrations (purchasing for ASNs, portal for notifications) are
 * subscribed to the same outbox, as in production wiring.
 */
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
	const notifier = new MockDebtReminderNotifier();
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting, notifier },
	);
	const portal = new SupplierPortalService(
		new InMemorySupplierPortalStore(),
		{ audit, outbox, purchasing, finance },
	);
	purchasing.registerOutboxHandlers(outbox);
	portal.registerOutboxHandlers(outbox);
	finance.registerOutboxHandlers(outbox);
	return {
		audit,
		outbox,
		inventory,
		purchasing,
		accounting,
		notifier,
		finance,
		portal,
	};
}

/** Seeds two suppliers, one warehouse and one approved PO per supplier. */
function seedSuppliersAndOrders(s: ReturnType<typeof makeStack>) {
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "WH1",
		name: "Main warehouse",
	});
	const supplierA = s.purchasing.createSupplier(TENANT, {
		code: "NCC-A",
		name: "Supplier A",
		paymentTermDays: 30,
	});
	const supplierB = s.purchasing.createSupplier(TENANT, {
		code: "NCC-B",
		name: "Supplier B",
		paymentTermDays: 30,
	});
	const orderA = s.purchasing.createPurchaseOrder(TENANT, {
		supplierId: supplierA.id,
		warehouseId: warehouse.id,
		lines: [
			{ sku: "SKU-1", quantity: 10, unitCost: 100_000, vatRate: 0.1 },
		],
		expectedDate: Date.now() + 7 * DAY_MS,
	});
	s.purchasing.approvePurchaseOrder(TENANT, orderA.id);
	const orderB = s.purchasing.createPurchaseOrder(TENANT, {
		supplierId: supplierB.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-9", quantity: 4, unitCost: 50_000, vatRate: 0.1 }],
	});
	s.purchasing.approvePurchaseOrder(TENANT, orderB.id);
	const accountA = s.portal.createAccount(TENANT, {
		userId: "user-a",
		supplierId: supplierA.id,
	});
	const accountB = s.portal.createAccount(TENANT, {
		userId: "user-b",
		supplierId: supplierB.id,
	});
	return {
		warehouse,
		supplierA,
		supplierB,
		orderA,
		orderB,
		accountA,
		accountB,
	};
}

test("portal accounts isolate suppliers from each other (SUP-01)", async () => {
	const s = makeStack();
	const seed = seedSuppliersAndOrders(s);
	await s.outbox.dispatchPending();

	// A sees exactly its own issued order; B's order is invisible.
	const ownOrders = s.portal.listOwnPurchaseOrders(TENANT, "user-a");
	assert.equal(ownOrders.total, 1);
	assert.equal(ownOrders.items[0]?.id, seed.orderA.id);

	// Confirming B's order as A is a not-found, not a leak.
	throwsCode(
		() =>
			s.portal.confirmPurchaseOrder(TENANT, "user-a", seed.orderB.id, {}),
		"PURCHASE_ORDER_NOT_FOUND",
	);
	// An ASN against B's order as A is likewise a not-found.
	throwsCode(
		() =>
			s.portal.createAsn(TENANT, "user-a", {
				purchaseOrderId: seed.orderB.id,
				packageCount: 1,
				lines: [{ sku: "SKU-9", quantity: 1 }],
			}),
		"PURCHASE_ORDER_NOT_FOUND",
	);

	// Payables: a payable owed to B never appears in A's statement.
	s.finance.createPayable(TENANT, {
		sourceType: "goods-receipt",
		sourceId: "receipt-b-1",
		counterpartyId: seed.supplierB.id,
		dueDate: Date.now() + 30 * DAY_MS,
		subtotal: 200_000,
		vatAmount: 20_000,
	});
	const statementA = s.portal.getOwnPayables(TENANT, "user-a");
	assert.equal(statementA.documents.length, 0);
	assert.equal(statementA.totalOutstanding, 0);
	const statementB = s.portal.getOwnPayables(TENANT, "user-b");
	assert.equal(statementB.documents.length, 1);
	assert.equal(statementB.totalOutstanding, 220_000);
	assert.equal(
		statementB.documents[0]?.expectedPaymentDate,
		statementB.documents[0] &&
			s.finance.getDocument(TENANT, statementB.documents[0].documentId)
				.dueDate,
	);

	// A user with no portal account gets nothing at all.
	throwsCode(
		() => s.portal.listOwnPurchaseOrders(TENANT, "user-stranger"),
		"SUPPLIER_ACCESS_DENIED",
	);
	// Deactivation cuts access immediately (SUP-07).
	s.portal.deactivateAccount(TENANT, seed.accountA.id);
	throwsCode(
		() => s.portal.listOwnPurchaseOrders(TENANT, "user-a"),
		"SUPPLIER_ACCOUNT_INACTIVE",
	);
});

test("partial confirmation requires a reason, accumulates and emits (SUP-02/SUP-08)", async () => {
	const s = makeStack();
	const seed = seedSuppliersAndOrders(s);
	await s.outbox.dispatchPending();

	// Partial without a reason is rejected.
	throwsCode(
		() =>
			s.portal.confirmPurchaseOrder(TENANT, "user-a", seed.orderA.id, {
				lines: [{ sku: "SKU-1", quantity: 4 }],
			}),
		"CONFIRMATION_REASON_REQUIRED",
	);
	// Partial with a reason is recorded with the right shape.
	const first = s.portal.confirmPurchaseOrder(
		TENANT,
		"user-a",
		seed.orderA.id,
		{
			lines: [{ sku: "SKU-1", quantity: 4 }],
			reason: "Kho NCC chỉ sẵn 4 chiếc tuần này",
		},
	);
	assert.equal(first.mode, "partial");
	assert.equal(first.supplierId, seed.supplierA.id);
	assert.deepEqual(first.lines, [{ sku: "SKU-1", quantity: 4 }]);

	// A second partial confirmation accumulates against the same cap.
	const second = s.portal.confirmPurchaseOrder(
		TENANT,
		"user-a",
		seed.orderA.id,
		{
			lines: [{ sku: "SKU-1", quantity: 6 }],
			reason: "Phần còn lại giao đợt hai",
		},
	);
	assert.equal(second.mode, "partial");
	// Beyond the ordered quantity the cap bites.
	throwsCode(
		() =>
			s.portal.confirmPurchaseOrder(TENANT, "user-a", seed.orderA.id, {
				lines: [{ sku: "SKU-1", quantity: 1 }],
				reason: "Thêm một chiếc",
			}),
		"CONFIRMATION_EXCEEDS_ORDER",
	);

	// Both confirmations emitted supplier.po-confirmed exactly once.
	await s.outbox.dispatchPending();
	const events = s.outbox.list(TENANT, { type: "supplier.po-confirmed" });
	assert.equal(events.length, 2);
});

test("ASN creates a draft goods receipt in purchasing (SUP-03)", async () => {
	const s = makeStack();
	const seed = seedSuppliersAndOrders(s);
	await s.outbox.dispatchPending();

	const asn = s.portal.createAsn(TENANT, "user-a", {
		purchaseOrderId: seed.orderA.id,
		packageCount: 2,
		lines: [
			{
				sku: "SKU-1",
				quantity: 6,
				lot: "LOT-77",
				expiryDate: Date.now() + 365 * DAY_MS,
			},
		],
	});
	assert.equal(asn.number, "ASN-0001");
	assert.equal(asn.status, "announced");

	// createAsn dispatches the outbox itself (no background dispatcher
	// exists in production composition); dispatch is serialized and
	// deferred to a microtask, so awaiting a pass lands the draft and
	// a manual re-dispatch must not duplicate it.
	await s.outbox.dispatchPending();
	assert.equal(s.purchasing.listDraftReceipts(TENANT).total, 1);
	await s.outbox.dispatchPending();
	assert.equal(s.purchasing.listDraftReceipts(TENANT).total, 1);
	const drafts = s.purchasing.listDraftReceipts(TENANT, {
		purchaseOrderId: seed.orderA.id,
	});
	assert.equal(drafts.total, 1);
	assert.equal(drafts.items[0]?.asnId, asn.id);
	assert.equal(drafts.items[0]?.status, "draft");
	assert.equal(drafts.items[0]?.lines[0]?.lot, "LOT-77");
	// No stock moved and no real receipt exists: it is only a draft.
	assert.equal(s.purchasing.listReceipts(TENANT).total, 0);

	// Re-delivery of the same ASN is idempotent: the handler's create
	// returns the existing draft instead of duplicating it.
	const again = s.purchasing.createDraftReceipt(TENANT, {
		purchaseOrderId: seed.orderA.id,
		asnId: asn.id,
		lines: asn.lines,
	});
	assert.equal(again.id, drafts.items[0]?.id);
	assert.equal(s.purchasing.listDraftReceipts(TENANT).total, 1);

	// Announcing more than outstanding is rejected (SUP-07).
	throwsCode(
		() =>
			s.portal.createAsn(TENANT, "user-a", {
				purchaseOrderId: seed.orderA.id,
				packageCount: 1,
				lines: [{ sku: "SKU-1", quantity: 5 }],
			}),
		"ASN_EXCEEDS_ORDER",
	);
});

test("documents validate format and size, status is two-sided (SUP-04/SUP-07/SUP-08)", () => {
	const s = makeStack();
	seedSuppliersAndOrders(s);

	throwsCode(
		() =>
			s.portal.uploadDocument(TENANT, "user-a", {
				kind: "invoice",
				fileName: "hoa-don.exe",
				contentType: "application/x-msdownload",
				sizeBytes: 1024,
			}),
		"UNSUPPORTED_DOCUMENT_TYPE",
	);
	throwsCode(
		() =>
			s.portal.uploadDocument(TENANT, "user-a", {
				kind: "invoice",
				fileName: "hoa-don-lon.pdf",
				contentType: "application/pdf",
				sizeBytes: 26 * 1024 * 1024,
			}),
		"DOCUMENT_TOO_LARGE",
	);
	const document = s.portal.uploadDocument(TENANT, "user-a", {
		kind: "invoice",
		fileName: "hoa-don.pdf",
		contentType: "application/pdf",
		sizeBytes: 2048,
	});
	assert.equal(document.status, "uploaded");
	s.portal.updateDocumentStatus(TENANT, document.id, {
		status: "verified",
		note: "Khớp phiếu nhập",
	});
	const ownList = s.portal.listDocuments(TENANT, { userId: "user-a" });
	assert.equal(ownList.total, 1);
	assert.equal(ownList.items[0]?.status, "verified");
	// The other supplier's scoped list stays empty.
	assert.equal(s.portal.listDocuments(TENANT, { userId: "user-b" }).total, 0);
});

test("order-issued notification reaches only the issued supplier (SUP-06)", async () => {
	const s = makeStack();
	seedSuppliersAndOrders(s);
	await s.outbox.dispatchPending();
	const notificationsA = s.portal.listOwnNotifications(TENANT, "user-a");
	assert.equal(notificationsA.total, 1);
	assert.equal(notificationsA.items[0]?.kind, "order-issued");
	const notificationsB = s.portal.listOwnNotifications(TENANT, "user-b");
	assert.equal(notificationsB.total, 1);
	assert.equal(notificationsB.items[0]?.kind, "order-issued");
	assert.notEqual(
		notificationsA.items[0]?.referenceId,
		notificationsB.items[0]?.referenceId,
	);
});

test("debt reminder run hits the correct tier and is idempotent per day (FIN-REMIND-01)", () => {
	const s = makeStack();
	const now = Date.now();
	s.finance.upsertReminderRule(TENANT, {
		tier: "before-due",
		offsetDays: 3,
		channel: "email",
		template:
			"Nhắc trước hạn {days} ngày: {counterpartyId} còn nợ {amount}, hạn {dueDate}",
	});
	s.finance.upsertReminderRule(TENANT, {
		tier: "due",
		offsetDays: 0,
		channel: "sms",
		template: "Đến hạn hôm nay: {counterpartyId} còn nợ {amount}",
	});
	s.finance.upsertReminderRule(TENANT, {
		tier: "overdue",
		offsetDays: 7,
		channel: "zalo",
		template: "Quá hạn {days} ngày: {counterpartyId} còn nợ {amount}",
	});
	const mkDoc = (sourceId: string, dueDate: number) =>
		s.finance.createReceivable(TENANT, {
			sourceType: "b2b-invoice",
			sourceId,
			counterpartyId: "customer-1",
			issueDate: now - 30 * DAY_MS,
			dueDate,
			subtotal: 1_000_000,
			vatAmount: 100_000,
		});
	mkDoc("inv-before", now + 2 * DAY_MS);
	mkDoc("inv-due", now - 12 * 3_600_000);
	mkDoc("inv-overdue", now - 10 * DAY_MS);
	mkDoc("inv-far", now + 20 * DAY_MS);

	const run = s.finance.runDebtReminders(TENANT, { asOf: now });
	assert.equal(run.evaluated, 4);
	assert.equal(run.sent.length, 3);
	const tiers = Object.fromEntries(
		run.sent.map((log) => [log.tier, log]),
	) as Record<string, { channel: string; renderedMessage: string }>;
	assert.equal(tiers["before-due"]?.channel, "email");
	assert.match(tiers["before-due"]?.renderedMessage ?? "", /còn nợ 1100000/);
	assert.equal(tiers["due"]?.channel, "sms");
	assert.equal(tiers["overdue"]?.channel, "zalo");
	assert.match(tiers["overdue"]?.renderedMessage ?? "", /Quá hạn 10 ngày/);
	assert.equal(s.notifier.sent.length, 3);

	// The send log is queryable and the second run the same day is a no-op.
	const logPage = s.finance.listReminderLog(TENANT, {});
	assert.equal(logPage.total, 3);
	const rerun = s.finance.runDebtReminders(TENANT, { asOf: now });
	assert.equal(rerun.sent.length, 0);
	assert.equal(rerun.skipped, 3);
	assert.equal(s.notifier.sent.length, 3);
});
