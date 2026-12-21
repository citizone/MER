import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { TraceStore } from "../../packages/backend-platform/src/observability/tracing";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { BarcodeLabelService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/barcode-label.service";
import { InMemoryLabelStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/label-store";
import { internalBarcode } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/domain/barcode";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { IntegrationsInvoicingService } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing.service";
import { InMemoryIntegrationsInvoicingStore } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing-store";
import type {
	CashRegisterBatchPayload,
	CashRegisterTaxAdapter,
} from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/domain/integrations-invoicing";

const TENANT = "11111111-1111-4111-8111-111111111111";
const DAY_MS = 86_400_000;

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

async function rejectsCode(promise: Promise<unknown>, code: string) {
	await assert.rejects(
		promise,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

/**
 * Phase-2 Batch 10 stack: the four small-card surfaces wired on the
 * shared audit + outbox backbone exactly as the Nest modules wire
 * them — catalog feeds inventory's category/barcode lookups, POS
 * checkout issues stock through inventory, and POS sales feed the
 * cash-register aggregation port of integrations-invoicing.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const traces = new TraceStore();
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox, catalog },
	);
	const labels = new BarcodeLabelService(new InMemoryLabelStore(), {
		audit,
		catalog,
	});
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const warranty = new SupportWarrantyService(
		new InMemorySupportWarrantyStore(),
		{ audit, outbox },
	);
	const pos = new PosSalesService(new InMemoryPosStore(), {
		audit,
		outbox,
		inventory,
		warranty,
		catalog,
	});
	const checkout = new PosCheckoutService({
		pos,
		inventory,
		crm,
		accounting,
		outbox,
		audit,
		traces,
		warranty,
	});
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
		audit,
		outbox,
		accounting,
	});
	const integrations = new IntegrationsInvoicingService(
		new InMemoryIntegrationsInvoicingStore(),
		{ audit, outbox },
	);
	// The same adapter pos-sales.module wires in production.
	integrations.setCashRegisterSalesSource({
		summarizeRegisterSales(
			tenantId,
			warehouseId,
			periodStartMs,
			periodEndMs,
		) {
			const page = pos.listOrders(
				tenantId,
				{},
				{ page: 1, pageSize: 1000 },
			);
			const orders = page.items.filter(
				(order) =>
					order.warehouseId === warehouseId &&
					order.status !== "returned" &&
					order.createdAt >= periodStartMs &&
					order.createdAt <= periodEndMs,
			);
			return {
				orderCount: orders.length,
				subtotal: orders.reduce(
					(sum, order) => sum + order.subtotal,
					0,
				),
				vatAmount: orders.reduce(
					(sum, order) => sum + order.vatAmount,
					0,
				),
				total: orders.reduce((sum, order) => sum + order.total, 0),
				orderIds: orders.map((order) => order.id),
			};
		},
	});
	return {
		audit,
		outbox,
		catalog,
		inventory,
		labels,
		crm,
		accounting,
		pos,
		checkout,
		hrm,
		integrations,
	};
}

test("INV-EXPIRY-01: expiry buckets, per-category thresholds, FEFO order and the expired-sale block", async () => {
	const s = makeStack();
	const now = Date.now();
	await s.catalog.create(TENANT, {
		sku: "MILK-1",
		name: "Fresh milk 1L",
		categoryId: "cat-dairy",
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main warehouse",
	});
	// One expired lot, one inside the default 30-day window, one far
	// out, plus untracked stock received without lot information.
	s.inventory.receiveLotStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "MILK-1",
		quantity: 5,
		lotCode: "L-OLD",
		expiryDate: now - DAY_MS,
	});
	s.inventory.receiveLotStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "MILK-1",
		quantity: 10,
		lotCode: "L-NEAR",
		expiryDate: now + 5 * DAY_MS,
	});
	s.inventory.receiveLotStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "MILK-1",
		quantity: 10,
		lotCode: "L-FAR",
		expiryDate: now + 60 * DAY_MS,
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "MILK-1",
		quantity: 3,
	});

	// Buckets under the default window; nearest expiry first.
	const report = await s.inventory.getExpiryReport(TENANT, {}, now);
	assert.deepEqual(
		report.rows.map((row) => row.lotCode),
		["L-OLD", "L-NEAR"],
	);
	assert.deepEqual(report.counts, { expired: 1, expiring: 1 });
	assert.equal(report.rows[0]!.bucket, "expired");
	assert.equal(report.rows[1]!.daysToExpiry, 5);

	// The scan emits one warning per lot and never repeats itself.
	const scan = await s.inventory.scanExpiryWarnings(
		TENANT,
		{ correlationId: "corr-expiry-1" },
		now,
	);
	assert.equal(scan.warned.length, 2);
	assert.equal(
		s.outbox.list(TENANT, { type: "inventory.expiry-warning" }).length,
		2,
	);
	const rescan = await s.inventory.scanExpiryWarnings(
		TENANT,
		{ correlationId: "corr-expiry-2" },
		now,
	);
	assert.equal(rescan.warned.length, 0);
	assert.equal(
		s.outbox.list(TENANT, { type: "inventory.expiry-warning" }).length,
		2,
	);

	// A per-category threshold takes effect on the very next report:
	// 3 days hides the 5-day lot, 7 days brings it back.
	s.inventory.setExpiryThreshold(TENANT, {
		categoryId: "cat-dairy",
		warningDays: 3,
	});
	const narrowed = await s.inventory.getExpiryReport(TENANT, {}, now);
	assert.deepEqual(
		narrowed.rows.map((row) => row.lotCode),
		["L-OLD"],
	);
	s.inventory.setExpiryThreshold(TENANT, {
		categoryId: "cat-dairy",
		warningDays: 7,
	});
	const widened = await s.inventory.getExpiryReport(TENANT, {}, now);
	assert.deepEqual(
		widened.rows.map((row) => row.lotCode),
		["L-OLD", "L-NEAR"],
	);
	assert.equal(widened.rows[1]!.thresholdDays, 7);

	// FEFO: earliest live lot first, expired stock skipped, the
	// untracked/lotless remainder reported as shortfall.
	const fefo = s.inventory.suggestFefoAllocation(
		TENANT,
		{ warehouseId: warehouse.id, sku: "MILK-1", quantity: 12 },
		now,
	);
	assert.deepEqual(
		fefo.allocations.map((entry) => [entry.lotCode, entry.quantity]),
		[
			["L-NEAR", 10],
			["L-FAR", 2],
		],
	);
	assert.equal(fefo.expiredSkipped, 5);
	assert.equal(fefo.shortfall, 0);
	const fefoBig = s.inventory.suggestFefoAllocation(
		TENANT,
		{ warehouseId: warehouse.id, sku: "MILK-1", quantity: 30 },
		now,
	);
	assert.equal(fefoBig.shortfall, 10);

	// The sale block: 28 on hand, 5 expired → 23 sellable. Issuing
	// 24 is refused as STOCK_EXPIRED; issuing 23 consumes the live
	// lots in FEFO order and leaves only the dead lot behind.
	throwsCode(
		() =>
			s.inventory.issueStock(TENANT, {
				warehouseId: warehouse.id,
				sku: "MILK-1",
				quantity: 24,
			}),
		"STOCK_EXPIRED",
	);
	s.inventory.issueStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "MILK-1",
		quantity: 23,
	});
	const lots = s.inventory.listLots(TENANT, { warehouseId: warehouse.id });
	assert.equal(
		lots.find((lot) => lot.lotCode === "L-NEAR")?.remainingQuantity,
		0,
	);
	assert.equal(
		lots.find((lot) => lot.lotCode === "L-FAR")?.remainingQuantity,
		0,
	);
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "MILK-1").available,
		5,
	);

	// The same block fires on the real POS checkout path.
	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-1",
		openingCash: 100_000,
	});
	await rejectsCode(
		s.checkout.checkout(TENANT, {
			shiftId: shift.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "MILK-1", quantity: 1, unitPrice: 25_000 }],
			paymentMethod: "cash",
			actorId: "cashier-1",
		}),
		"STOCK_EXPIRED",
	);
});

test("INV-BARCODE-01: label jobs carry stable codes, the right SKUs/copies, and scans resolve variants", async () => {
	const s = makeStack();
	const product = await s.catalog.create(TENANT, {
		sku: "NOODLE-PACK",
		name: "Instant noodles",
		categoryId: "cat-food",
	});
	await s.catalog.createVariant(TENANT, product.id, {
		sku: "NOODLE-SPICY",
		price: 12_000,
		attributes: { flavor: "spicy" },
	});
	await s.catalog.create(TENANT, { sku: "RICE-5KG", name: "Rice 5kg" });

	// Generated codes are EAN-13 shaped with a valid check digit.
	const first = internalBarcode(1);
	assert.equal(first, "2000000000015");
	assert.equal(first.length, 13);

	const template = s.labels.createTemplate(TENANT, {
		name: "Shelf 40x30",
		widthMm: 40,
		heightMm: 30,
		defaultCopies: 2,
	});
	const job = await s.labels.createPrintJob(TENANT, {
		templateId: template.id,
		goodsReceiptId: "receipt-1",
		items: [{ sku: "NOODLE-SPICY" }, { sku: "RICE-5KG", copies: 3 }],
	});
	assert.equal(job.number, "LBL-0001");
	assert.equal(job.totalLabels, 5);
	assert.equal(job.items[0]!.name, "Instant noodles");
	assert.equal(job.items[0]!.price, 12_000);
	assert.equal(job.items[0]!.copies, 2);
	assert.equal(job.items[1]!.copies, 3);
	// The payload is ZPL: one block per item, the barcode and the
	// copy count inside, the SKU + price footer from the template.
	assert.equal(job.payload.match(/\^XA/g)?.length, 2);
	assert.ok(job.payload.includes(`^FD${job.items[0]!.barcode}^FS`));
	assert.ok(job.payload.includes("^PQ2"));
	assert.ok(job.payload.includes("^PQ3"));
	assert.ok(job.payload.includes("NOODLE-SPICY"));
	assert.ok(job.payload.includes("12000 VND"));
	assert.notEqual(job.items[0]!.barcode, job.items[1]!.barcode);

	// Reprinting the same goods mints no new codes.
	const reprint = await s.labels.createPrintJob(TENANT, {
		templateId: template.id,
		goodsReceiptId: "receipt-1",
		items: [{ sku: "NOODLE-SPICY" }, { sku: "RICE-5KG", copies: 3 }],
	});
	assert.deepEqual(
		reprint.items.map((item) => item.barcode),
		job.items.map((item) => item.barcode),
	);

	// A scan resolves back to the variant behind the code.
	const scanned = await s.labels.lookupBarcode(TENANT, job.items[0]!.barcode);
	assert.equal(scanned.sku, "NOODLE-SPICY");
	assert.equal(scanned.name, "Instant noodles");
	assert.equal(scanned.price, 12_000);
	assert.equal(scanned.variantId !== undefined, true);
	await rejectsCode(
		s.labels.lookupBarcode(TENANT, "2000000000999"),
		"BARCODE_NOT_FOUND",
	);

	// Job lifecycle: queued → printed, and printing twice is a no-op.
	assert.equal(
		s.labels.markPrintJobPrinted(TENANT, job.id).status,
		"printed",
	);
	assert.equal(
		s.labels.markPrintJobPrinted(TENANT, job.id).status,
		"printed",
	);
});

test("HR-RECRUIT-01: candidates flow the pipeline and a hired candidate converts to an employee exactly once", () => {
	const s = makeStack();
	const department = s.hrm.createDepartment(TENANT, {
		code: "SALES",
		name: "Sales",
	});
	const position = s.hrm.createPosition(TENANT, {
		code: "SALES-REP",
		title: "Sales representative",
		departmentId: department.id,
	});
	const posting = s.hrm.createJobPosting(TENANT, {
		code: "REC-2026-01",
		title: "Sales representative",
		departmentId: department.id,
		positionId: position.id,
		openings: 2,
	});
	const candidate = s.hrm.createCandidate(TENANT, {
		postingId: posting.id,
		fullName: "Nguyen Van An",
		email: "an@example.com",
		phone: "0901234567",
	});
	assert.equal(candidate.stage, "applied");

	// Backwards moves and conversion before hiring are refused.
	throwsCode(
		() => s.hrm.convertCandidateToEmployee(TENANT, candidate.id),
		"CANDIDATE_NOT_HIRED",
	);
	s.hrm.moveCandidateStage(TENANT, candidate.id, { stage: "screening" });
	throwsCode(
		() =>
			s.hrm.moveCandidateStage(TENANT, candidate.id, {
				stage: "applied",
			}),
		"INVALID_STAGE_TRANSITION",
	);
	s.hrm.moveCandidateStage(TENANT, candidate.id, { stage: "interview" });
	s.hrm.moveCandidateStage(TENANT, candidate.id, { stage: "offer" });
	const hired = s.hrm.moveCandidateStage(TENANT, candidate.id, {
		stage: "hired",
	});
	assert.deepEqual(
		hired.stageHistory.map((entry) => entry.stage),
		["applied", "screening", "interview", "offer", "hired"],
	);

	// Conversion pre-fills the employee from candidate + posting.
	const employee = s.hrm.convertCandidateToEmployee(TENANT, candidate.id);
	assert.equal(employee.fullName, "Nguyen Van An");
	assert.equal(employee.email, "an@example.com");
	assert.equal(employee.phone, "0901234567");
	assert.equal(employee.departmentId, department.id);
	assert.equal(employee.positionId, position.id);
	assert.equal(employee.code, "NV-001");
	assert.equal(employee.status, "active");
	assert.equal(s.hrm.listEmployees(TENANT).total, 1);

	// Exactly once: a second conversion returns the same record.
	const again = s.hrm.convertCandidateToEmployee(TENANT, candidate.id);
	assert.equal(again.id, employee.id);
	assert.equal(s.hrm.listEmployees(TENANT).total, 1);
	assert.equal(
		s.hrm.getCandidate(TENANT, candidate.id).employeeId,
		employee.id,
	);

	// Rejection needs a reason and is terminal.
	const other = s.hrm.createCandidate(TENANT, {
		postingId: posting.id,
		fullName: "Tran Thi Binh",
	});
	assert.throws(
		() => s.hrm.moveCandidateStage(TENANT, other.id, { stage: "rejected" }),
		/rejectionReason is required/,
	);
	const rejected = s.hrm.moveCandidateStage(TENANT, other.id, {
		stage: "rejected",
		rejectionReason: "Failed the sales simulation",
	});
	assert.equal(rejected.rejectionReason, "Failed the sales simulation");
	throwsCode(
		() =>
			s.hrm.moveCandidateStage(TENANT, other.id, { stage: "screening" }),
		"INVALID_STAGE_TRANSITION",
	);

	// Stage changes are audited.
	const actions = s.audit
		.query(TENANT, {}, { page: 1, pageSize: 200 })
		.items.map((entry) => entry.action)
		.filter((action) => action.startsWith("hrm.candidate"));
	assert.ok(actions.includes("hrm.candidate-created"));
	assert.ok(actions.includes("hrm.candidate-stage-changed"));
	assert.ok(actions.includes("hrm.candidate-converted"));
});

test("EINV-CASHREG-01: register batches match POS sales and a retry never double-reports", async () => {
	const s = makeStack();
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "SHOP",
		name: "Shop warehouse",
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "SIM-1",
		quantity: 10,
	});
	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-1",
		openingCash: 0,
	});
	// Two sales today: 2 x 50,000 and 1 x 120,000 (VAT 10% on top).
	await s.checkout.checkout(TENANT, {
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SIM-1", quantity: 2, unitPrice: 50_000 }],
		paymentMethod: "cash",
		actorId: "cashier-1",
	});
	await s.checkout.checkout(TENANT, {
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SIM-1", quantity: 1, unitPrice: 120_000 }],
		paymentMethod: "card",
		actorId: "cashier-1",
	});
	const today = new Date().toISOString().slice(0, 10);

	// Happy path with the default mock adapter.
	const register = s.integrations.createCashRegister(TENANT, {
		code: "REG-01",
		name: "Counter 1",
		warehouseId: warehouse.id,
	});
	const batch = s.integrations.createCashRegisterBatch(TENANT, register.id, {
		periodStart: today,
		periodEnd: today,
	});
	assert.equal(batch.status, "transmitted");
	assert.equal(batch.orderCount, 2);
	assert.equal(batch.subtotal, 220_000);
	assert.equal(batch.vatAmount, 22_000);
	assert.equal(batch.total, 242_000);
	assert.equal(batch.payload.orderIds.length, 2);
	assert.equal(batch.providerReference, `MOCK-CR-REG-01:${today}:${today}`);

	// Re-creating the same period returns the original batch and
	// transmits nothing again.
	const recreated = s.integrations.createCashRegisterBatch(
		TENANT,
		register.id,
		{ periodStart: today, periodEnd: today },
	);
	assert.equal(recreated.id, batch.id);
	assert.equal(recreated.attempts, 1);
	assert.equal(
		s.integrations.listCashRegisterBatches(TENANT, register.id).length,
		1,
	);

	// Failure + retry: the flaky adapter fails the first attempt;
	// the retry re-sends the same payload under the same idempotency
	// key and the provider records exactly one successful report.
	const transmissions: { key: string; payload: CashRegisterBatchPayload }[] =
		[];
	let failuresLeft = 1;
	const flakyAdapter: CashRegisterTaxAdapter = {
		transmit(input) {
			if (failuresLeft > 0) {
				failuresLeft -= 1;
				throw new Error("provider timeout");
			}
			transmissions.push({
				key: input.idempotencyKey,
				payload: input.payload,
			});
			return { providerReference: `REAL-${input.idempotencyKey}` };
		},
	};
	const integrations2 = new IntegrationsInvoicingService(
		new InMemoryIntegrationsInvoicingStore(),
		{ audit: s.audit, outbox: s.outbox, cashRegisterAdapter: flakyAdapter },
	);
	integrations2.setCashRegisterSalesSource({
		summarizeRegisterSales(tenantId, warehouseId, fromMs, toMs) {
			const page = s.pos.listOrders(
				tenantId,
				{},
				{ page: 1, pageSize: 1000 },
			);
			const orders = page.items.filter(
				(order) =>
					order.warehouseId === warehouseId &&
					order.status !== "returned" &&
					order.createdAt >= fromMs &&
					order.createdAt <= toMs,
			);
			return {
				orderCount: orders.length,
				subtotal: orders.reduce(
					(sum, order) => sum + order.subtotal,
					0,
				),
				vatAmount: orders.reduce(
					(sum, order) => sum + order.vatAmount,
					0,
				),
				total: orders.reduce((sum, order) => sum + order.total, 0),
				orderIds: orders.map((order) => order.id),
			};
		},
	});
	const register2 = integrations2.createCashRegister(TENANT, {
		code: "REG-02",
		name: "Counter 2",
		warehouseId: warehouse.id,
	});
	const failed = integrations2.createCashRegisterBatch(TENANT, register2.id, {
		periodStart: today,
		periodEnd: today,
	});
	assert.equal(failed.status, "failed");
	assert.equal(failed.attempts, 1);
	assert.equal(failed.lastError, "provider timeout");
	assert.equal(transmissions.length, 0);

	const retried = integrations2.retryCashRegisterBatch(
		TENANT,
		register2.id,
		failed.id,
		{ correlationId: "corr-cashreg-1" },
	);
	assert.equal(retried.status, "transmitted");
	assert.equal(retried.attempts, 2);
	assert.equal(retried.total, 242_000);
	assert.equal(transmissions.length, 1);
	assert.equal(transmissions[0]!.key, `REG-02:${today}:${today}`);
	assert.deepEqual(transmissions[0]!.payload, retried.payload);

	// Retrying a transmitted batch is a no-op, and the transmission
	// event fired exactly once.
	const again = integrations2.retryCashRegisterBatch(
		TENANT,
		register2.id,
		failed.id,
	);
	assert.equal(again.attempts, 2);
	assert.equal(transmissions.length, 1);
	assert.equal(
		s.outbox.list(TENANT, {
			type: "int.cash-register-batch-transmitted",
		}).length,
		1,
	);
});
