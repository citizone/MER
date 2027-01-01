import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const ACTOR = { actorId: "staff-1", correlationId: "corr-007" };

function events(audit: AuditStore, action: string) {
	return audit.query(TENANT, { action }, { pageSize: 200 }).items;
}

function makeFinance(audit: AuditStore) {
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox: new OutboxStore(),
	});
	return new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox: new OutboxStore(), accounting },
	);
}

test("finance event handlers audit document creation exactly once", () => {
	const audit = new AuditStore();
	const finance = makeFinance(audit);
	const envelope = {
		eventId: "pur.goods-received:receipt-1",
		type: "pur.goods-received" as const,
		tenantId: TENANT,
		correlationId: "corr-007",
		actorId: "staff-1",
		occurredAt: Date.now(),
		payload: {
			purchaseOrderId: "po-1",
			receiptId: "receipt-1",
			supplierId: "supplier-1",
			warehouseId: "warehouse-1",
			paymentTermDays: 30,
			subtotal: 1_000_000,
			vatAmount: 100_000,
			total: 1_100_000,
			lines: [],
		},
	};
	const payable = finance.handleGoodsReceived(envelope as never);
	// Re-delivery is idempotent and must not duplicate the audit entry.
	finance.handleGoodsReceived(envelope as never);
	const created = events(audit, "finance.payable-created");
	assert.equal(created.length, 1);
	assert.equal(created[0]?.objectId, payable.id);
	assert.equal(created[0]?.module, "finance-receivables");
	assert.equal(created[0]?.actorId, "staff-1");
	assert.equal(created[0]?.after?.total, 1_100_000);
	assert.equal(created[0]?.after?.sourceType, "goods-receipt");

	finance.handleCodReconciled({
		...envelope,
		type: "logistics.cod-reconciled",
		payload: {
			reconciliationId: "cod-1",
			carrierId: "carrier-1",
			expectedAmount: 500_000,
		},
	} as never);
	finance.handleInvoiceIssued({
		...envelope,
		type: "b2b.invoice-issued",
		payload: {
			invoiceId: "inv-1",
			customerId: "cust-1",
			dueDate: Date.now() + 86_400_000,
			subtotal: 2_000_000,
			vatAmount: 200_000,
		},
	} as never);
	assert.equal(events(audit, "finance.receivable-created").length, 2);
});

test("finance agency partner update never partially mutates on invalid patch", () => {
	const audit = new AuditStore();
	const finance = makeFinance(audit);
	const partner = finance.createAgencyPartner(
		TENANT,
		{ code: "EVN", name: "Electric", commissionPercent: 2 },
		ACTOR,
	);
	assert.throws(
		() =>
			finance.updateAgencyPartner(
				TENANT,
				partner.id,
				{ commissionPercent: 5, status: "bogus" as never },
				ACTOR,
			),
		/INVALID_PARTNER_STATUS|status must be/,
	);
	const after = finance.getAgencyPartner(TENANT, partner.id);
	assert.equal(after.commissionPercent, 2);
	assert.equal(after.status, "active");
	assert.equal(events(audit, "finance.agency-partner-updated").length, 0);

	finance.updateAgencyPartner(
		TENANT,
		partner.id,
		{ commissionPercent: 5 },
		ACTOR,
	);
	const updated = events(audit, "finance.agency-partner-updated")[0]!;
	assert.equal(updated.before?.commissionPercent, 2);
	assert.equal(updated.after?.commissionPercent, 5);
});

test("purchasing receiveGoods refuses before any stock moves when warehouse is gone", () => {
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
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	const supplier = purchasing.createSupplier(
		TENANT,
		{ code: "SUP1", name: "Supplier One", paymentTermDays: 30 },
		ACTOR,
	);
	const order = purchasing.createPurchaseOrder(
		TENANT,
		{
			supplierId: supplier.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "SKU-1", quantity: 10, unitCost: 100_000 }],
		},
		ACTOR,
	);
	purchasing.approvePurchaseOrder(TENANT, order.id, ACTOR);

	// Warehouse deleted after approval: receiving must fail cleanly
	// with no stock movement, no receipt and no goods-received audit.
	inventory.deleteWarehouse(TENANT, warehouse.id, ACTOR);
	assert.throws(
		() =>
			purchasing.receiveGoods(
				TENANT,
				order.id,
				{ lines: [{ sku: "SKU-1", quantity: 4 }] },
				ACTOR,
			),
		/WAREHOUSE|warehouse/i,
	);
	assert.equal(purchasing.listReceipts(TENANT).total, 0);
	assert.equal(events(audit, "purchasing.goods-received").length, 0);
	assert.equal(
		purchasing.getPurchaseOrder(TENANT, order.id).lines[0]
			?.receivedQuantity,
		0,
	);
});

test("hrm includeCommissions is retry-safe when marking accruals fails", () => {
	const audit = new AuditStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox: new OutboxStore(),
	});
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
		audit,
		outbox: new OutboxStore(),
		accounting,
	});
	const department = hrm.createDepartment(
		TENANT,
		{ code: "KD", name: "Kinh doanh" },
		ACTOR,
	);
	const position = hrm.createPosition(
		TENANT,
		{ code: "SALE", title: "Sales", departmentId: department.id },
		ACTOR,
	);
	const employee = hrm.createEmployee(
		TENANT,
		{
			code: "NV-001",
			fullName: "Nguyen Van A",
			departmentId: department.id,
			positionId: position.id,
		},
		ACTOR,
	);
	hrm.createContract(
		TENANT,
		{ employeeId: employee.id, type: "indefinite", baseSalary: 10_000_000 },
		ACTOR,
	);
	const run = hrm.createPayrollRun(TENANT, { period: "2026-12" }, ACTOR);
	const grossBefore = run.totals.grossTotal;

	let markCalls = 0;
	hrm.setCommissionHooks({
		listAccrued: () => [
			{ accrualId: "acc-1", employeeId: employee.id, amount: 1_000_000 },
		],
		markIncluded: () => {
			markCalls += 1;
			if (markCalls === 1) throw new Error("performance store down");
		},
	});
	assert.throws(
		() => hrm.includeCommissions(TENANT, run.id, ACTOR),
		/performance store down/,
	);
	// Stored run untouched and unaudited: retry cannot double-count.
	assert.equal(
		hrm.getPayrollRun(TENANT, run.id).totals.grossTotal,
		grossBefore,
	);
	assert.equal(events(audit, "hrm.commissions-included").length, 0);

	const result = hrm.includeCommissions(TENANT, run.id, ACTOR);
	assert.equal(result.totalCommission, 1_000_000);
	assert.equal(result.run.totals.grossTotal, grossBefore + 1_000_000);
	const included = events(audit, "hrm.commissions-included");
	assert.equal(included.length, 1);
	assert.equal(included[0]?.before?.grossTotal, grossBefore);
	assert.equal(included[0]?.after?.grossTotal, grossBefore + 1_000_000);
	assert.equal(included[0]?.after?.totalCommission, 1_000_000);
});
