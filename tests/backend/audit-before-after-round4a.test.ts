import assert from "node:assert/strict";
import test from "node:test";
import {
	AuditStore,
	verifyAuditChain,
} from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { PurchasingPlanningService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-planning.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ACTOR = { actorId: "staff-1", correlationId: "corr-4a" };
const DAY = 86_400_000;

/** Newest event for an action (query is newest-first). */
function event(audit: AuditStore, action: string) {
	const found = audit.query(TENANT, { action }, { pageSize: 200 }).items[0];
	assert.ok(found, `audit event ${action} exists`);
	return found;
}

function assertIsolated(audit: AuditStore) {
	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
	const all = audit.query(TENANT, {}, { pageSize: 200 }).items;
	assert.equal(verifyAuditChain([...all].reverse()), true);
}

test("accounting: account/journal create, period lock, invoice validation, risk flag", () => {
	const audit = new AuditStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
	});

	accounting.createAccount(
		TENANT,
		{
			code: "6421",
			name: "Office expense",
			type: "expense",
			normalSide: "debit",
		},
		ACTOR,
	);
	const created = event(audit, "accounting.account-created");
	assert.equal(created.actorId, "staff-1");
	assert.equal(created.correlationId, "corr-4a");
	assert.equal(created.module, "accounting");
	assert.equal(created.before, undefined);
	assert.equal(created.after?.code, "6421");
	assert.equal(created.after?.active, true);

	accounting.postEntry(
		TENANT,
		{
			memo: "Office rent",
			lines: [
				{ accountCode: "6421", debit: 1_000_000, credit: 0 },
				{ accountCode: "111", debit: 0, credit: 1_000_000 },
			],
			referenceType: "manual",
			referenceId: "rent-1",
		},
		ACTOR,
	);
	const posted = event(audit, "accounting.journal-posted");
	assert.equal(posted.after?.status, "posted");
	assert.equal(posted.after?.totalDebit, 1_000_000);
	assert.deepEqual(posted.after?.lines, [
		{ accountCode: "6421", debit: 1_000_000, credit: 0 },
		{ accountCode: "111", debit: 0, credit: 1_000_000 },
	]);

	accounting.lockPeriod(TENANT, "2026-12", ACTOR);
	const locked = event(audit, "accounting.period-locked");
	assert.equal(locked.before?.locked, false);
	assert.equal(locked.after?.locked, true);
	assert.ok(
		locked.changes.some(
			(c) => c.field === "locked" && c.from === false && c.to === true,
		),
	);
	// Re-locking is still audited, now with before already locked.
	accounting.lockPeriod(TENANT, "2026-12", ACTOR);
	assert.equal(event(audit, "accounting.period-locked").before?.locked, true);

	const first = accounting.validateInputInvoice(
		TENANT,
		{
			invoiceNumber: "INV-1",
			supplierTaxCode: "0312345678",
			supplierName: "Supplier A",
			totalAmount: 2_200_000,
		},
		ACTOR,
	);
	assert.equal(first.valid, true);
	const validated = event(audit, "accounting.input-invoice-validated");
	assert.equal(validated.before?.alreadyRecorded, false);
	assert.equal(validated.after?.valid, true);
	assert.equal(validated.after?.recorded, true);
	assert.equal(validated.after?.totalAmount, 2_200_000);

	const duplicate = accounting.validateInputInvoice(
		TENANT,
		{ invoiceNumber: "INV-1", supplierTaxCode: "0312345678" },
		ACTOR,
	);
	assert.equal(duplicate.valid, false);
	const dupEvent = event(audit, "accounting.input-invoice-validated");
	assert.equal(dupEvent.before?.alreadyRecorded, true);
	assert.equal(dupEvent.before?.recordedTotalAmount, 2_200_000);
	assert.deepEqual(dupEvent.after?.issueCodes, ["duplicate-invoice"]);

	accounting.flagRiskSupplier(TENANT, "0999888777", ACTOR);
	const flagged = event(audit, "accounting.supplier-risk-flagged");
	assert.equal(flagged.before?.riskListed, false);
	assert.equal(flagged.after?.riskListed, true);

	assertIsolated(audit);
});

test("finance-receivables: document/payment/reminder/statement/installment/agency", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting },
	);
	const now = Date.now();

	const receivable = finance.createReceivable(
		TENANT,
		{
			sourceType: "manual",
			sourceId: "doc-1",
			counterpartyId: "cust-1",
			dueDate: now + 7 * DAY,
			subtotal: 1_000_000,
			vatAmount: 100_000,
		},
		ACTOR,
	);
	const docCreated = event(audit, "finance.receivable-created");
	assert.equal(docCreated.actorId, "staff-1");
	assert.equal(docCreated.module, "finance-receivables");
	assert.equal(docCreated.after?.total, 1_100_000);
	assert.equal(docCreated.after?.status, "open");
	assert.equal(docCreated.after?.outstanding, 1_100_000);

	finance.recordPayment(
		TENANT,
		{
			direction: "in",
			counterpartyId: "cust-1",
			method: "bank-transfer",
			amount: 1_100_000,
			allocations: [{ documentId: receivable.id, amount: 1_100_000 }],
			reference: "PAY-1",
		},
		ACTOR,
	);
	const paid = event(audit, "finance.payment-received");
	assert.equal(paid.after?.amount, 1_100_000);
	assert.equal(paid.after?.method, "bank-transfer");
	const beforeDocs = paid.before?.documents as Record<string, unknown>[];
	const afterDocs = paid.after?.documents as Record<string, unknown>[];
	assert.equal(beforeDocs[0]?.status, "open");
	assert.equal(beforeDocs[0]?.paidAmount, 0);
	assert.equal(afterDocs[0]?.status, "paid");
	assert.equal(afterDocs[0]?.paidAmount, 1_100_000);
	assert.equal(afterDocs[0]?.outstanding, 0);
	assert.ok(paid.changes.some((c) => c.field === "documents"));

	// Reminder rule create then update (upsert) carries before/after.
	finance.upsertReminderRule(
		TENANT,
		{
			tier: "overdue",
			offsetDays: 3,
			channel: "email",
			template: "Pay {amount}",
		},
		ACTOR,
	);
	finance.upsertReminderRule(
		TENANT,
		{
			tier: "overdue",
			offsetDays: 3,
			channel: "zalo",
			template: "Please pay {amount}",
			active: false,
		},
		ACTOR,
	);
	const rule = event(audit, "finance.debt-reminder-rule-upserted");
	assert.equal(rule.before?.channel, "email");
	assert.equal(rule.after?.channel, "zalo");
	assert.equal(rule.before?.active, true);
	assert.equal(rule.after?.active, false);
	assert.ok(
		rule.changes.some(
			(c) =>
				c.field === "channel" && c.from === "email" && c.to === "zalo",
		),
	);

	// Statement import (description must never reach the trail) + match.
	const payable = finance.createPayable(
		TENANT,
		{
			sourceType: "manual",
			sourceId: "doc-2",
			counterpartyId: "sup-1",
			dueDate: now + 7 * DAY,
			subtotal: 500_000,
			vatAmount: 0,
		},
		ACTOR,
	);
	const payment = finance.recordPayment(
		TENANT,
		{
			direction: "out",
			counterpartyId: "sup-1",
			method: "bank-transfer",
			amount: 500_000,
			allocations: [{ documentId: payable.id, amount: 500_000 }],
		},
		ACTOR,
	);
	const [line] = finance.importStatementLines(
		TENANT,
		[
			{
				date: now,
				amount: -500_000,
				reference: `PAY ${payment.id}`,
				description: "transfer from account 0123456789012 secret note",
			},
		],
		ACTOR,
	);
	const imported = event(audit, "finance.statement-line-imported");
	assert.equal(imported.actorId, "staff-1");
	assert.equal(imported.after?.status, "unmatched");
	assert.ok(
		!JSON.stringify(imported).includes("0123456789012"),
		"statement description / bank account never reaches the trail",
	);
	finance.matchStatementLine(TENANT, line!.id, payment.id, ACTOR);
	const matched = event(audit, "finance.statement-line-matched");
	assert.equal(matched.before?.status, "unmatched");
	assert.equal(matched.before?.matchedId, null);
	assert.equal(matched.after?.status, "matched");
	assert.equal(matched.after?.matchedId, payment.id);
	assert.equal(matched.after?.matchSource, "manual");

	// Installment lifecycle: create -> approve -> generate -> pay -> sync.
	const { contract } = finance.createInstallmentContract(
		TENANT,
		{
			source: "bnpl",
			provider: "Provider",
			orderReference: "ORD-1",
			customerId: "cust-2",
			goodsAmount: 3_000_000,
			termMonths: 3,
			firstDueDate: now - DAY,
		},
		ACTOR,
	);
	const contractCreated = event(audit, "finance.installment-created");
	assert.equal(contractCreated.after?.status, "pending-approval");
	assert.equal(contractCreated.after?.upfrontAmount, 0);
	assert.equal((contractCreated.after?.periods as unknown[]).length, 3);
	finance.decideInstallmentContract(TENANT, contract.id, "approve", ACTOR);
	const approved = event(audit, "finance.installment-approved");
	assert.equal(approved.before?.status, "pending-approval");
	assert.equal(approved.after?.status, "active");
	assert.ok(
		approved.changes.some(
			(c) =>
				c.field === "status" &&
				c.from === "pending-approval" &&
				c.to === "active",
		),
	);

	const { generated } = finance.generateDueReceivables(
		TENANT,
		{ asOf: now },
		ACTOR,
	);
	assert.equal(generated.length, 1);
	const periodGenerated = event(
		audit,
		"finance.installment-period-generated",
	);
	assert.equal(periodGenerated.before?.status, "scheduled");
	assert.equal(periodGenerated.after?.status, "receivable-generated");
	assert.equal(periodGenerated.after?.documentId, generated[0]!.id);

	finance.recordPayment(
		TENANT,
		{
			direction: "in",
			counterpartyId: "cust-2",
			method: "cash",
			amount: generated[0]!.total,
			allocations: [
				{ documentId: generated[0]!.id, amount: generated[0]!.total },
			],
		},
		ACTOR,
	);
	finance.syncInstallmentStatuses(TENANT, { asOf: now }, ACTOR);
	const periodPaid = event(audit, "finance.installment-period-paid");
	assert.equal(periodPaid.before?.status, "receivable-generated");
	assert.equal(periodPaid.after?.status, "paid");

	// Reject + cancel transitions carry before.
	const rejected = finance.createInstallmentContract(
		TENANT,
		{
			source: "credit-card",
			provider: "Bank",
			orderReference: "ORD-2",
			customerId: "cust-3",
			goodsAmount: 900_000,
			termMonths: 3,
		},
		ACTOR,
	).contract;
	finance.decideInstallmentContract(TENANT, rejected.id, "reject", ACTOR);
	const rejectedEvent = event(audit, "finance.installment-rejected");
	assert.equal(rejectedEvent.before?.status, "pending-approval");
	assert.equal(rejectedEvent.after?.status, "cancelled");

	// Agency partner update (in-place mutation) + collection + settlement.
	const partner = finance.createAgencyPartner(
		TENANT,
		{ code: "EVN", name: "Electric", commissionPercent: 2 },
		ACTOR,
	);
	finance.updateAgencyPartner(
		TENANT,
		partner.id,
		{ commissionPercent: 3, status: "inactive" },
		ACTOR,
	);
	const partnerUpdated = event(audit, "finance.agency-partner-updated");
	assert.equal(partnerUpdated.before?.commissionPercent, 2);
	assert.equal(partnerUpdated.after?.commissionPercent, 3);
	assert.equal(partnerUpdated.before?.status, "active");
	assert.equal(partnerUpdated.after?.status, "inactive");
	finance.updateAgencyPartner(
		TENANT,
		partner.id,
		{ status: "active" },
		ACTOR,
	);

	finance.recordAgencyCollection(
		TENANT,
		{
			partnerId: partner.id,
			externalReference: "BILL-1",
			amount: 1_000_000,
		},
		ACTOR,
	);
	const collection = event(audit, "finance.agency-collection-recorded");
	assert.equal(collection.after?.amount, 1_000_000);
	assert.equal(collection.after?.commissionAmount, 30_000);
	assert.equal(collection.after?.status, "collected");

	finance.runAgencySettlement(TENANT, { partnerId: partner.id }, ACTOR);
	const settled = event(audit, "finance.agency-settled");
	assert.equal(settled.before?.collectionStatus, "collected");
	assert.equal(settled.after?.collectionStatus, "settled");
	assert.equal(settled.after?.totalPayable, 970_000);

	assertIsolated(audit);
});

test("purchasing: supplier/order CRUD, approve/cancel/receive, quote/invoice match", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const store = new InMemoryPurchasingStore();
	const purchasing = new PurchasingService(store, {
		audit,
		outbox,
		inventory,
	});
	const planning = new PurchasingPlanningService(store, {
		audit,
		inventory,
	});
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});

	const supplier = purchasing.createSupplier(
		TENANT,
		{
			code: "SUP1",
			name: "Supplier One",
			taxCode: "0312345678",
			paymentTermDays: 30,
		},
		ACTOR,
	);
	const supplierCreated = event(audit, "purchasing.supplier-created");
	assert.equal(supplierCreated.actorId, "staff-1");
	assert.equal(supplierCreated.module, "purchasing");
	assert.equal(supplierCreated.after?.termDays, 30);

	purchasing.updateSupplier(
		TENANT,
		supplier.id,
		{ paymentTermDays: 45, name: "Supplier One Ltd" },
		ACTOR,
	);
	const supplierUpdated = event(audit, "purchasing.supplier-updated");
	assert.equal(supplierUpdated.before?.termDays, 30);
	assert.equal(supplierUpdated.after?.termDays, 45);
	assert.ok(
		supplierUpdated.changes.some(
			(c) => c.field === "termDays" && c.from === 30 && c.to === 45,
		),
	);

	const spare = purchasing.createSupplier(
		TENANT,
		{ code: "SUP2", name: "Spare" },
		ACTOR,
	);
	purchasing.deleteSupplier(TENANT, spare.id, ACTOR);
	const supplierDeleted = event(audit, "purchasing.supplier-deleted");
	assert.equal(supplierDeleted.before?.code, "SUP2");
	assert.equal(supplierDeleted.before?.deleted, false);
	assert.equal(supplierDeleted.after?.deleted, true);

	const order = purchasing.createPurchaseOrder(
		TENANT,
		{
			supplierId: supplier.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "SKU-1", quantity: 10, unitCost: 100_000 }],
		},
		ACTOR,
	);
	const orderCreated = event(audit, "purchasing.order-created");
	assert.equal(orderCreated.after?.status, "draft");
	assert.equal(orderCreated.after?.total, 1_100_000);

	purchasing.updatePurchaseOrder(
		TENANT,
		order.id,
		{ lines: [{ sku: "SKU-1", quantity: 20, unitCost: 100_000 }] },
		ACTOR,
	);
	const orderUpdated = event(audit, "purchasing.order-updated");
	assert.equal(orderUpdated.before?.total, 1_100_000);
	assert.equal(orderUpdated.after?.total, 2_200_000);
	assert.ok(orderUpdated.changes.some((c) => c.field === "lines"));

	purchasing.approvePurchaseOrder(TENANT, order.id, ACTOR);
	const approved = event(audit, "purchasing.order-approved");
	assert.equal(approved.before?.status, "draft");
	assert.equal(approved.after?.status, "approved");

	const draft = purchasing.createPurchaseOrder(
		TENANT,
		{
			supplierId: supplier.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "SKU-2", quantity: 1, unitCost: 50_000 }],
		},
		ACTOR,
	);
	purchasing.cancelPurchaseOrder(TENANT, draft.id, ACTOR);
	const cancelled = event(audit, "purchasing.order-cancelled");
	assert.equal(cancelled.before?.status, "draft");
	assert.equal(cancelled.after?.status, "cancelled");
	purchasing.deletePurchaseOrder(TENANT, draft.id, ACTOR);
	const orderDeleted = event(audit, "purchasing.order-deleted");
	assert.equal(orderDeleted.before?.status, "cancelled");
	assert.equal(orderDeleted.after?.deleted, true);

	purchasing.receiveGoods(
		TENANT,
		order.id,
		{ lines: [{ sku: "SKU-1", quantity: 20 }] },
		ACTOR,
	);
	const received = event(audit, "purchasing.goods-received");
	assert.equal(received.before?.status, "approved");
	assert.equal(received.after?.status, "received");
	assert.equal(received.after?.receiptTotal, 2_200_000);
	const beforeLines = received.before?.lines as Record<string, unknown>[];
	const afterLines = received.after?.lines as Record<string, unknown>[];
	assert.equal(beforeLines[0]?.receivedQuantity, 0);
	assert.equal(afterLines[0]?.receivedQuantity, 20);

	planning.createQuote(
		TENANT,
		{ supplierId: supplier.id, sku: "SKU-1", unitCost: 95_000 },
		ACTOR,
	);
	const quote = event(audit, "purchasing.quote-created");
	assert.equal(quote.after?.unitCost, 95_000);
	assert.equal(quote.after?.minQuantity, 1);

	const { invoice } = planning.createInvoice(
		TENANT,
		{
			supplierId: supplier.id,
			purchaseOrderId: order.id,
			invoiceNumber: "HD-1",
			lines: [{ sku: "SKU-1", quantity: 20, unitCost: 100_000 }],
		},
		ACTOR,
	);
	const recorded = event(audit, "purchasing.invoice-recorded");
	assert.equal(recorded.after?.matchStatus, "unmatched");
	assert.equal(recorded.after?.total, 2_200_000);
	assert.equal(invoice.matchStatus, "matched");
	const invoiceMatched = event(audit, "purchasing.invoice-matched");
	assert.equal(invoiceMatched.before?.matchStatus, "unmatched");
	assert.equal(invoiceMatched.after?.matchStatus, "matched");
	assert.equal(invoiceMatched.after?.mismatchCount, 0);
	assert.ok(
		invoiceMatched.changes.some(
			(c) =>
				c.field === "matchStatus" &&
				c.from === "unmatched" &&
				c.to === "matched",
		),
	);

	assertIsolated(audit);
});
