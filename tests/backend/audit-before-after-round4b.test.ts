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
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { HrmUp26Service } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/up26-p1.service";
import { B2bSalesService } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales.service";
import { InMemoryB2bSalesStore } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { AdvancedWarehouseService } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse.service";
import { InMemoryAdvancedWarehouseStore } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ACTOR = { actorId: "staff-1", correlationId: "corr-4b" };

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

test("advanced-warehouse: layout/pick/count/wave before-after incl. delete and cancel", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const warehouse = new AdvancedWarehouseService(
		new InMemoryAdvancedWarehouseStore(),
		{ audit, outbox, inventory },
	);
	const wh = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	inventory.receiveStock(TENANT, {
		warehouseId: wh.id,
		sku: "SKU-TEE",
		quantity: 20,
	});

	const zone = warehouse.createZone(
		TENANT,
		{ warehouseId: wh.id, code: "A", name: "Zone A" },
		ACTOR,
	);
	const zoneCreated = event(audit, "warehouse.zone-created");
	assert.equal(zoneCreated.actorId, "staff-1");
	assert.equal(zoneCreated.module, "advanced-warehouse");
	assert.equal(zoneCreated.correlationId, "corr-4b");
	assert.equal(zoneCreated.after?.code, "A");
	warehouse.updateZone(TENANT, zone.id, { name: "Zone A2" }, ACTOR);
	const zoneUpdated = event(audit, "warehouse.zone-updated");
	assert.equal(zoneUpdated.before?.name, "Zone A");
	assert.equal(zoneUpdated.after?.name, "Zone A2");
	assert.ok(
		zoneUpdated.changes.some(
			(c) =>
				c.field === "name" && c.from === "Zone A" && c.to === "Zone A2",
		),
	);

	const bin = warehouse.createBin(
		TENANT,
		{ zoneId: zone.id, code: "A-01" },
		ACTOR,
	);
	warehouse.updateBin(TENANT, bin.id, { code: "A-02" }, ACTOR);
	const binUpdated = event(audit, "warehouse.bin-updated");
	assert.equal(binUpdated.before?.code, "A-01");
	assert.equal(binUpdated.after?.code, "A-02");
	warehouse.assignBin(TENANT, { binId: bin.id, sku: "SKU-TEE" }, ACTOR);
	assert.equal(event(audit, "warehouse.bin-assigned").after?.sku, "SKU-TEE");
	warehouse.recordPutawaySuggestion(
		TENANT,
		{ warehouseId: wh.id, sku: "SKU-TEE", quantity: 5, movementId: "mv-1" },
		ACTOR,
	);
	assert.equal(
		event(audit, "warehouse.putaway-suggested").after?.suggestedBinId,
		bin.id,
	);

	const spareZone = warehouse.createZone(
		TENANT,
		{ warehouseId: wh.id, code: "Z", name: "Spare" },
		ACTOR,
	);
	warehouse.deleteZone(TENANT, spareZone.id, ACTOR);
	const zoneDeleted = event(audit, "warehouse.zone-deleted");
	assert.equal(zoneDeleted.before?.code, "Z");
	assert.equal(zoneDeleted.after?.deleted, true);
	const spareBin = warehouse.createBin(
		TENANT,
		{ zoneId: zone.id, code: "A-99" },
		ACTOR,
	);
	warehouse.deleteBin(TENANT, spareBin.id, ACTOR);
	assert.equal(event(audit, "warehouse.bin-deleted").before?.code, "A-99");

	const task = warehouse.createPickTask(
		TENANT,
		{
			warehouseId: wh.id,
			referenceType: "pos-order",
			referenceId: "order-1",
			lines: [{ sku: "SKU-TEE", quantity: 3 }],
		},
		ACTOR,
	);
	assert.equal(
		event(audit, "warehouse.pick-task-created").after?.status,
		"pending",
	);
	warehouse.confirmPickTask(TENANT, task.id, ACTOR);
	const confirmed = event(audit, "warehouse.pick-task-confirmed");
	assert.equal(confirmed.before?.status, "pending");
	assert.equal(confirmed.after?.status, "picked");
	assert.equal(confirmed.after?.pickedBy, "staff-1");

	const task2 = warehouse.createPickTask(
		TENANT,
		{
			warehouseId: wh.id,
			referenceType: "pos-order",
			referenceId: "order-2",
			lines: [{ sku: "SKU-TEE", quantity: 2 }],
		},
		ACTOR,
	);
	const wave = warehouse.createPickWave(
		TENANT,
		{ warehouseId: wh.id, taskIds: [task2.id] },
		ACTOR,
	);
	assert.equal(
		event(audit, "warehouse.pick-wave-created").after?.status,
		"open",
	);
	warehouse.scanPickWave(TENANT, wave.id, { scannedCode: "SKU-TEE" }, ACTOR);
	const scanned = event(audit, "warehouse.pick-wave-scanned");
	assert.equal(scanned.before?.status, "open");
	assert.equal(scanned.before?.pickedStopCount, 0);
	assert.equal(scanned.after?.status, "picked");
	assert.equal(scanned.after?.pickedStopCount, 1);

	const task3 = warehouse.createPickTask(
		TENANT,
		{
			warehouseId: wh.id,
			referenceType: "pos-order",
			referenceId: "order-3",
			lines: [{ sku: "SKU-TEE", quantity: 1 }],
		},
		ACTOR,
	);
	warehouse.cancelPickTask(TENANT, task3.id, ACTOR);
	const cancelled = event(audit, "warehouse.pick-task-cancelled");
	assert.equal(cancelled.before?.status, "pending");
	assert.equal(cancelled.after?.status, "cancelled");

	const session = warehouse.createCountSession(
		TENANT,
		{ warehouseId: wh.id, skus: ["SKU-TEE"] },
		ACTOR,
	);
	warehouse.recordCount(
		TENANT,
		session.id,
		{ sku: "SKU-TEE", countedQuantity: 18 },
		ACTOR,
	);
	const counted = event(audit, "warehouse.count-recorded");
	const countedLine = (
		counted.after?.lines as { countedQuantity: number; variance: number }[]
	)[0]!;
	assert.equal(countedLine.countedQuantity, 18);
	assert.equal(countedLine.variance, -2);
	warehouse.closeCountSession(TENANT, session.id, ACTOR);
	const closed = event(audit, "warehouse.count-session-closed");
	assert.equal(closed.before?.status, "open");
	assert.equal(closed.after?.status, "closed");
	assert.equal(closed.after?.variances, 1);

	assertIsolated(audit);
});

test("hrm-payroll: master data/attendance/leave/payroll before-after, salary and contact values never logged", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const store = new InMemoryHrmPayrollStore();
	const hrm = new HrmPayrollService(store, { audit, outbox, accounting });
	const up26 = new HrmUp26Service(store, hrm, { audit });

	hrm.updateStoreOrgConfig(TENANT, { model: "all-in-one" }, ACTOR);
	const orgConfig = event(audit, "hrm.store-org-config-updated");
	assert.equal(orgConfig.before?.model, "specialist");
	assert.equal(orgConfig.after?.model, "all-in-one");

	const department = hrm.createDepartment(
		TENANT,
		{ code: "ENG", name: "Engineering" },
		ACTOR,
	);
	hrm.updateDepartment(TENANT, department.id, { name: "Platform" }, ACTOR);
	const deptUpdated = event(audit, "hrm.department-updated");
	assert.equal(deptUpdated.actorId, "staff-1");
	assert.equal(deptUpdated.module, "hrm-payroll");
	assert.equal(deptUpdated.before?.name, "Engineering");
	assert.equal(deptUpdated.after?.name, "Platform");

	const position = hrm.createPosition(
		TENANT,
		{ code: "DEV", title: "Developer", departmentId: department.id },
		ACTOR,
	);
	assert.equal(event(audit, "hrm.position-created").after?.code, "DEV");

	const employee = hrm.createEmployee(
		TENANT,
		{
			code: "NV-001",
			fullName: "Nguyen Van A",
			email: "secret-person@example.com",
			phone: "0901234567",
			departmentId: department.id,
			positionId: position.id,
		},
		ACTOR,
	);
	hrm.updateEmployee(
		TENANT,
		employee.id,
		{ fullName: "Nguyen Van B" },
		ACTOR,
	);
	const employeeUpdated = event(audit, "hrm.employee-updated");
	assert.equal(employeeUpdated.before?.fullName, "Nguyen Van A");
	assert.equal(employeeUpdated.after?.fullName, "Nguyen Van B");
	assert.equal(employeeUpdated.after?.hasEmail, true);
	assert.equal(employeeUpdated.after?.hasPhone, true);

	const contract = hrm.createContract(
		TENANT,
		{
			employeeId: employee.id,
			type: "indefinite",
			baseSalary: 17_654_321,
			allowances: 1_234_567,
		},
		ACTOR,
	);
	const contractCreated = event(audit, "hrm.contract-created");
	assert.equal(contractCreated.after?.status, "active");
	assert.equal(contractCreated.after?.hasAllowances, true);
	assert.ok(!("baseSalary" in (contractCreated.after ?? {})));

	const checkInAt = Date.UTC(2026, 11, 10, 1, 0, 0);
	hrm.checkIn(
		TENANT,
		{ employeeId: employee.id, date: "2026-12-10", at: checkInAt },
		ACTOR,
	);
	assert.equal(
		event(audit, "hrm.attendance-checked-in").after?.checkInAt,
		checkInAt,
	);
	hrm.checkOut(
		TENANT,
		{
			employeeId: employee.id,
			date: "2026-12-10",
			at: checkInAt + 8 * 3_600_000,
		},
		ACTOR,
	);
	const checkedOut = event(audit, "hrm.attendance-checked-out");
	assert.equal(checkedOut.before?.checkOutAt, null);
	assert.equal(checkedOut.after?.workedMinutes, 480);

	const leave = hrm.requestLeave(
		TENANT,
		{
			employeeId: employee.id,
			type: "sick",
			startDate: "2026-12-14",
			endDate: "2026-12-15",
			reason: "private-medical-detail",
		},
		ACTOR,
	);
	hrm.decideLeave(TENANT, leave.id, { decision: "approved" }, ACTOR);
	const leaveDecided = event(audit, "hrm.leave-approved");
	assert.equal(leaveDecided.before?.status, "draft");
	assert.equal(leaveDecided.after?.status, "approved");
	assert.equal(leaveDecided.after?.decidedBy, "staff-1");

	const run = hrm.createPayrollRun(TENANT, { period: "2026-12" }, ACTOR);
	const runCreated = event(audit, "hrm.payroll-run-created");
	assert.equal(runCreated.after?.status, "draft");
	assert.equal(runCreated.after?.employeeCount, 1);
	assert.equal(typeof runCreated.after?.netTotal, "number");
	hrm.postPayrollRun(TENANT, run.id, ACTOR);
	const posted = event(audit, "hrm.payroll-posted");
	assert.equal(posted.before?.status, "draft");
	assert.equal(posted.after?.status, "posted");
	assert.ok(posted.after?.journalEntryId);
	hrm.payPayrollRun(TENANT, run.id, ACTOR);
	const paid = event(audit, "hrm.payroll-paid");
	assert.equal(paid.before?.status, "posted");
	assert.equal(paid.after?.status, "paid");

	hrm.endContract(TENANT, contract.id, ACTOR);
	const contractEnded = event(audit, "hrm.contract-ended");
	assert.equal(contractEnded.before?.status, "active");
	assert.equal(contractEnded.after?.status, "ended");

	const posting = hrm.createJobPosting(
		TENANT,
		{ code: "REC-1", title: "Developer", openings: 1 },
		ACTOR,
	);
	hrm.updateJobPosting(TENANT, posting.id, { openings: 2 }, ACTOR);
	const postingUpdated = event(audit, "hrm.job-posting-updated");
	assert.equal(postingUpdated.before?.openings, 1);
	assert.equal(postingUpdated.after?.openings, 2);
	const candidate = hrm.createCandidate(
		TENANT,
		{
			postingId: posting.id,
			fullName: "Tran Thi C",
			email: "candidate-secret@example.com",
		},
		ACTOR,
	);
	for (const stage of ["screening", "interview", "offer", "hired"] as const) {
		hrm.moveCandidateStage(TENANT, candidate.id, { stage }, ACTOR);
	}
	const stageChanged = event(audit, "hrm.candidate-stage-changed");
	assert.equal(stageChanged.before?.stage, "offer");
	assert.equal(stageChanged.after?.stage, "hired");
	hrm.convertCandidateToEmployee(TENANT, candidate.id, {}, ACTOR);
	const converted = event(audit, "hrm.candidate-converted");
	assert.equal(converted.before?.employeeId, null);
	assert.ok(converted.after?.employeeId);

	// UP26: site secret and face provider reference stay out of the trail.
	const site = up26.registerSite(
		TENANT,
		{ name: "Office", latitude: 10.7769, longitude: 106.7009 },
		ACTOR,
	);
	assert.equal(
		event(audit, "hrm.attendance-site-registered").after?.name,
		"Office",
	);
	const face = up26.punch(
		TENANT,
		{
			employeeId: employee.id,
			date: "2026-12-11",
			direction: "check-in",
			method: "face",
		},
		ACTOR,
	);
	assert.equal(
		event(audit, "hrm.face-punch-queued").after?.status,
		"awaiting-verification",
	);
	up26.recordFaceResult(
		TENANT,
		face.punchId as string,
		{ verified: true, providerRef: "provider-secret-ref" },
		ACTOR,
	);
	const faceDecided = event(audit, "hrm.face-punch-decided");
	assert.equal(faceDecided.before?.status, "awaiting-verification");
	assert.equal(faceDecided.after?.status, "verified");
	assert.equal(faceDecided.after?.hasProviderRef, true);
	assert.ok(site.id);

	const trail = JSON.stringify(
		audit.query(TENANT, { module: "hrm-payroll" }, { pageSize: 200 }).items,
	);
	for (const secret of [
		"17654321",
		"1234567",
		"secret-person@example.com",
		"0901234567",
		"private-medical-detail",
		"candidate-secret@example.com",
		"provider-secret-ref",
		"qrSecret",
		"baseSalary",
	]) {
		assert.ok(!trail.includes(secret), `trail must not contain ${secret}`);
	}
	assertIsolated(audit);
});

test("b2b-sales: price/quotation/order/invoice/credit/dealer/payment before-after", async () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting },
	);
	const b2b = new B2bSalesService(new InMemoryB2bSalesStore(), {
		audit,
		outbox,
		crm,
		inventory,
		accounting,
		finance,
	});
	finance.registerOutboxHandlers(outbox);
	b2b.registerOutboxHandlers(outbox);

	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "SKU-TEE",
		quantity: 100,
	});
	const customer = crm.createCustomer(TENANT, {
		type: "business",
		name: "Acme Corp",
		taxCode: "0101234567",
	});

	b2b.setPriceListEntry(
		TENANT,
		{ customerId: customer.id, sku: "SKU-TEE", unitPrice: 80_000 },
		ACTOR,
	);
	b2b.setPriceListEntry(
		TENANT,
		{ customerId: customer.id, sku: "SKU-TEE", unitPrice: 75_000 },
		ACTOR,
	);
	const priceSet = event(audit, "b2b.price-list-entry-set");
	assert.equal(priceSet.actorId, "staff-1");
	assert.equal(priceSet.module, "b2b-sales");
	assert.equal(priceSet.before?.unitPrice, 80_000);
	assert.equal(priceSet.after?.unitPrice, 75_000);
	assert.ok(
		priceSet.changes.some(
			(c) =>
				c.field === "unitPrice" && c.from === 80_000 && c.to === 75_000,
		),
	);

	b2b.setCreditTerms(
		TENANT,
		customer.id,
		{ creditLimit: 50_000_000, paymentTermDays: 30 },
		ACTOR,
	);
	b2b.setCreditTerms(
		TENANT,
		customer.id,
		{ creditLimit: 40_000_000, paymentTermDays: 15 },
		ACTOR,
	);
	const creditSet = event(audit, "b2b.credit-terms-set");
	assert.equal(creditSet.before?.creditLimit, 50_000_000);
	assert.equal(creditSet.after?.creditLimit, 40_000_000);

	const quotation = b2b.createQuotation(
		TENANT,
		{
			customerId: customer.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "SKU-TEE", quantity: 10 }],
		},
		ACTOR,
	);
	assert.equal(event(audit, "b2b.quotation-created").after?.status, "draft");
	b2b.sendQuotation(TENANT, quotation.id, ACTOR);
	const sent = event(audit, "b2b.quotation-sent");
	assert.equal(sent.before?.status, "draft");
	assert.equal(sent.after?.status, "sent");
	b2b.requestQuotationSignature(TENANT, quotation.id, ACTOR);
	const signature = event(audit, "b2b.quotation-signature-requested");
	assert.equal(signature.before?.signatureStatus, null);
	assert.equal(signature.after?.signatureStatus, "awaiting-provider");
	b2b.recordCustomerDecision(
		TENANT,
		quotation.id,
		{ decision: "approved", decidedBy: "buyer-1" },
		ACTOR,
	);
	const decision = event(audit, "b2b.quotation-customer-approved");
	assert.equal(decision.before?.status, "sent");
	assert.equal(decision.after?.status, "accepted");
	assert.equal(decision.after?.decidedBy, "buyer-1");

	const order = b2b.createOrderFromQuotation(TENANT, quotation.id, ACTOR);
	assert.equal(
		event(audit, "b2b.order-confirmed").after?.status,
		"confirmed",
	);
	b2b.deliverOrder(TENANT, order.id, ACTOR);
	const delivered = event(audit, "b2b.order-delivered");
	assert.equal(delivered.before?.status, "confirmed");
	assert.equal(delivered.after?.status, "delivered");
	const invoice = b2b.issueInvoice(TENANT, order.id, {}, ACTOR);
	assert.equal(event(audit, "b2b.invoice-issued").after?.status, "issued");
	const invoiced = event(audit, "b2b.order-invoiced");
	assert.equal(invoiced.before?.status, "delivered");
	assert.equal(invoiced.after?.status, "invoiced");
	assert.equal(invoiced.after?.invoiceId, invoice.id);

	// FIN payment mirrors onto invoice + order with before/after.
	finance.recordPayment(TENANT, {
		direction: "in",
		counterpartyId: customer.id,
		method: "cash",
		amount: invoice.total,
		allocations: [
			{ documentId: invoice.financeDocumentId!, amount: invoice.total },
		],
	});
	await outbox.dispatchPending();
	const invoicePaid = event(audit, "b2b.invoice-payment-status");
	assert.equal(invoicePaid.before?.status, "issued");
	assert.equal(invoicePaid.after?.status, "paid");
	const orderPaid = event(audit, "b2b.order-payment-status");
	assert.equal(orderPaid.before?.status, "invoiced");
	assert.equal(orderPaid.after?.status, "paid");

	const dealerOrder = b2b.createDealerOrder(
		TENANT,
		{
			customerId: customer.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "SKU-TEE", quantity: 1 }],
			clientOrderId: "dealer-1",
		},
		ACTOR,
	);
	const dealerConfirmed = event(audit, "b2b.dealer-order-confirmed");
	assert.equal(dealerConfirmed.objectId, dealerOrder.id);
	assert.equal(dealerConfirmed.after?.source, "dealer-portal");

	// Expired transition is audited even though send throws.
	const stale = b2b.createQuotation(
		TENANT,
		{
			customerId: customer.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "SKU-TEE", quantity: 1 }],
			validUntil: Date.now() - 1000,
		},
		ACTOR,
	);
	assert.throws(() => b2b.sendQuotation(TENANT, stale.id, ACTOR));
	const expired = event(audit, "b2b.quotation-expired");
	assert.equal(expired.objectId, stale.id);
	assert.equal(expired.before?.status, "draft");
	assert.equal(expired.after?.status, "expired");

	assertIsolated(audit);
});
