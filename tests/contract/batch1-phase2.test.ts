import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { TraceStore } from "../../packages/backend-platform/src/observability/tracing";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { PerformanceService } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";
import { InMemoryPerformanceStore } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TODAY = new Date().toISOString().slice(0, 10);
const CURRENT_PERIOD = TODAY.slice(0, 7);

/**
 * Phase-2 Batch 1 stack: POS checkout on the shared backbone, with the
 * catalog (upsell), HRM (shift eligibility + payroll), performance
 * (commission rules, accruals and KPI) and CRM loyalty modules wired
 * exactly as the Nest modules wire them.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const traces = new TraceStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
		audit,
		outbox,
		accounting,
	});
	const performance = new PerformanceService(new InMemoryPerformanceStore(), {
		audit,
		outbox,
		hrm,
	});
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const pos = new PosSalesService(new InMemoryPosStore(), {
		audit,
		outbox,
		inventory,
		catalog,
		hrm,
	});
	const checkout = new PosCheckoutService({
		pos,
		inventory,
		crm,
		accounting,
		outbox,
		audit,
		traces,
		performance,
	});
	return {
		audit,
		outbox,
		traces,
		inventory,
		crm,
		accounting,
		hrm,
		performance,
		catalog,
		pos,
		checkout,
	};
}

function seedEmployee(
	stack: ReturnType<typeof makeStack>,
	code: string,
	withContract = true,
) {
	const employee = stack.hrm.createEmployee(TENANT, {
		code,
		fullName: `Employee ${code}`,
	});
	if (withContract) {
		stack.hrm.createContract(TENANT, {
			employeeId: employee.id,
			type: "indefinite",
			baseSalary: 20_000_000,
			allowances: 2_000_000,
		});
	}
	return employee;
}

function seedWarehouse(
	stack: ReturnType<typeof makeStack>,
	stock: { sku: string; quantity: number }[],
) {
	const warehouse = stack.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main warehouse",
	});
	for (const entry of stock) {
		stack.inventory.receiveStock(TENANT, {
			warehouseId: warehouse.id,
			sku: entry.sku,
			quantity: entry.quantity,
		});
	}
	return warehouse;
}

test("phase-2 batch 1: checkout spends loyalty points and applies the CRM tier benefit", async () => {
	const s = makeStack();
	const warehouse = seedWarehouse(s, [{ sku: "SKU-TEE", quantity: 5 }]);
	const customer = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Loyal Customer",
		phone: "0901111111",
	});
	// A 3,000,000 VND recorded purchase crosses the silver spend tier
	// (1% on the CRM 'default' category) and earns 300 points.
	s.crm.recordPurchase(TENANT, {
		customerId: customer.id,
		orderId: "tier-seed-order",
		total: 3_000_000,
	});
	assert.equal(
		s.crm.getCustomerBenefits(TENANT, customer.id).effectiveTier,
		"silver",
	);
	s.crm.adjustPoints(TENANT, {
		customerId: customer.id,
		points: 50_000,
		reference: "seed-grant",
	});
	assert.equal(s.crm.getPointsBalance(TENANT, customer.id).spendable, 50_300);

	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-1",
		openingCash: 0,
	});
	const { order } = await s.checkout.checkout(TENANT, {
		shiftId: shift.id,
		warehouseId: warehouse.id,
		customerId: customer.id,
		lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 200_000 }],
		paymentMethod: "cash",
		actorId: "cashier-1",
		correlationId: "corr-phase2-loyalty",
		pointsToSpend: 10_000,
		applyTierBenefits: true,
		installmentContractId: "installment-contract-1",
	});

	// The 50,000-point grant above also lifts the points tier to
	// platinum (>= 20,000 points), so the effective tier at checkout
	// is platinum, not the silver spend tier: 3% of 200,000 = 6,000.
	// Points: 10,000 points at 1 point = 1 VND. Both discounts
	// reduce the VAT base.
	assert.equal(order.tierApplied, "platinum");
	assert.equal(order.tierDiscount, 6_000);
	assert.equal(order.pointsSpent, 10_000);
	assert.equal(order.pointsDiscount, 10_000);
	assert.equal(order.discountTotal, 16_000);
	assert.equal(order.subtotal, 184_000);
	assert.equal(order.vatAmount, 18_400);
	assert.equal(order.total, 202_400);
	assert.equal(order.installmentContractId, "installment-contract-1");

	// CRM ledger: 50,300 - 10,000 spent + 20 earned on the 202,400 sale.
	assert.equal(s.crm.getPointsBalance(TENANT, customer.id).spendable, 40_320);
	assert.equal(s.crm.getCustomer(TENANT, customer.id).loyaltyPoints, 40_320);

	// POS-DEVICE-01: the customer display mirrors the recorded order.
	const display = s.pos.getOrderDisplayState(TENANT, order.id);
	assert.equal(display.orderId, order.id);
	assert.equal(display.status, "completed");
	assert.equal(display.lines.length, 1);
	assert.equal(display.pointsSpent, 10_000);
	assert.equal(display.pointsDiscount, 10_000);
	assert.equal(display.tierDiscount, 6_000);
	assert.equal(display.total, order.total);
});

test("phase-2 batch 1: a salesperson order accrues commission, feeds the KPI and lands in payroll", async () => {
	const s = makeStack();
	const salesperson = seedEmployee(s, "NV-SALE");
	s.performance.createCommissionRule(TENANT, {
		name: "Standard 10%",
		ratePercent: 10,
	});
	const warehouse = seedWarehouse(s, [{ sku: "SKU-TEE", quantity: 5 }]);
	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-1",
		employeeId: salesperson.id,
		openingCash: 0,
	});
	const { order } = await s.checkout.checkout(TENANT, {
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 200_000 }],
		paymentMethod: "cash",
		actorId: "cashier-1",
		correlationId: "corr-phase2-commission",
		salespersonId: salesperson.id,
	});
	assert.equal(order.salespersonId, salesperson.id);
	assert.equal(order.total, 220_000);

	// The pos.order-completed handler accrued 10% of the order total,
	// and the performance module published its own accrual event.
	const accruals = s.performance.listCommissionAccruals(TENANT, {
		salespersonId: salesperson.id,
		period: CURRENT_PERIOD,
	});
	assert.equal(accruals.total, 1);
	const accrual = accruals.items[0]!;
	assert.equal(accrual.orderId, order.id);
	assert.equal(accrual.amount, 22_000);
	assert.equal(accrual.status, "accrued");
	assert.equal(
		s.outbox.list(TENANT, { type: "performance.commission-accrued" })
			.length,
		1,
	);

	const kpi = s.performance.getSalesKpi(
		TENANT,
		salesperson.id,
		CURRENT_PERIOD,
	);
	assert.equal(kpi.orderCount, 1);
	assert.equal(kpi.grossSales, 220_000);
	assert.equal(kpi.commissionTotal, 22_000);
	assert.equal(kpi.commissionPending, 22_000);
	assert.equal(kpi.commissionIncluded, 0);

	// Payroll: the draft run for the sale period pulls the accrual in.
	// Baseline payslip (20,000,000 base + 2,000,000 allowances):
	// gross 22,000,000, tax 640,000, net 19,260,000. The 22,000
	// commission raises taxable income by 22,000, i.e. +2,200 tax at
	// the 10% marginal band, so net rises by exactly 19,800.
	const run = s.hrm.createPayrollRun(TENANT, { period: CURRENT_PERIOD });
	const included = s.hrm.includeCommissions(TENANT, run.id, {
		actorId: "payroll-1",
		correlationId: "corr-phase2-payroll",
	});
	assert.equal(included.totalCommission, 22_000);
	assert.deepEqual(included.includedAccrualIds, [accrual.id]);
	const slip = included.run.payslips.find(
		(entry) => entry.employeeId === salesperson.id,
	)!;
	assert.equal(slip.commission, 22_000);
	assert.equal(slip.grossPay, 22_022_000);
	assert.equal(slip.incomeTax, 642_200);
	assert.equal(slip.netPay, 19_279_800);
	assert.equal(included.run.totals.grossTotal, 22_022_000);
	assert.equal(included.run.totals.incomeTaxTotal, 642_200);
	assert.equal(included.run.totals.netTotal, 19_279_800);

	const after = s.performance.listCommissionAccruals(TENANT, {
		salespersonId: salesperson.id,
	});
	assert.equal(after.items[0]?.status, "included-in-payroll");
	assert.equal(after.items[0]?.payrollRunId, run.id);

	// Inclusion is retry-safe: a second pull finds nothing left.
	const again = s.hrm.includeCommissions(TENANT, run.id);
	assert.equal(again.totalCommission, 0);
	assert.deepEqual(again.includedAccrualIds, []);
});

test("phase-2 batch 1: HR shift eligibility gates POS shift opening (HR-SHIFT-01)", () => {
	const s = makeStack();
	const eligibleEmployee = seedEmployee(s, "NV-OK");
	const onLeaveEmployee = seedEmployee(s, "NV-LEAVE");
	const noContractEmployee = seedEmployee(s, "NV-NOCONTRACT", false);

	assert.deepEqual(s.hrm.getShiftEligibility(TENANT, eligibleEmployee.id), {
		employeeId: eligibleEmployee.id,
		date: TODAY,
		eligible: true,
		reasons: [],
	});
	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-ok",
		employeeId: eligibleEmployee.id,
		openingCash: 100_000,
	});
	assert.equal(shift.employeeId, eligibleEmployee.id);

	const leave = s.hrm.requestLeave(TENANT, {
		employeeId: onLeaveEmployee.id,
		type: "annual",
		startDate: TODAY,
		endDate: TODAY,
	});
	s.hrm.decideLeave(TENANT, leave.id, { decision: "approved" });
	const onLeave = s.hrm.getShiftEligibility(TENANT, onLeaveEmployee.id);
	assert.equal(onLeave.eligible, false);
	assert.deepEqual(onLeave.reasons, ["on-approved-leave"]);
	assert.throws(
		() =>
			s.pos.openShift(TENANT, {
				cashierId: "cashier-leave",
				employeeId: onLeaveEmployee.id,
				openingCash: 0,
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "SHIFT_NOT_ELIGIBLE",
	);

	const noContract = s.hrm.getShiftEligibility(TENANT, noContractEmployee.id);
	assert.equal(noContract.eligible, false);
	assert.deepEqual(noContract.reasons, ["no-active-contract"]);
});

test("phase-2 batch 1: upsell suggestions rank category and brand matches deterministically (POS-UPSELL-01)", async () => {
	const s = makeStack();
	const base = await s.catalog.create(TENANT, {
		sku: "SKU-BASE",
		name: "Base phone",
		categoryId: "cat-phones",
		brandId: "brand-a",
	});
	const both = await s.catalog.create(TENANT, {
		sku: "SKU-BOTH",
		name: "Same category and brand",
		categoryId: "cat-phones",
		brandId: "brand-a",
	});
	await s.catalog.create(TENANT, {
		sku: "SKU-CAT",
		name: "Same category only",
		categoryId: "cat-phones",
		brandId: "brand-b",
	});
	await s.catalog.create(TENANT, {
		sku: "SKU-BRAND",
		name: "Same brand only",
		categoryId: "cat-tablets",
		brandId: "brand-a",
	});
	await s.catalog.create(TENANT, {
		sku: "SKU-OTHER",
		name: "Unrelated product",
		categoryId: "cat-tablets",
		brandId: "brand-b",
	});
	const warehouse = seedWarehouse(s, [
		{ sku: "SKU-BOTH", quantity: 2 },
		{ sku: "SKU-CAT", quantity: 3 },
		{ sku: "SKU-BRAND", quantity: 9 },
		{ sku: "SKU-OTHER", quantity: 9 },
	]);

	const result = await s.pos.getUpsellSuggestions(TENANT, base.id, {
		warehouseId: warehouse.id,
	});
	assert.equal(result.productId, base.id);
	assert.deepEqual(
		result.suggestions.map((suggestion) => suggestion.sku),
		["SKU-BOTH", "SKU-CAT", "SKU-BRAND"],
		"score wins over availability: category+brand, then category, then brand",
	);
	assert.equal(result.suggestions[0]?.productId, both.id);
	assert.equal(result.suggestions[0]?.reason, "same-category-and-brand");
	assert.equal(result.suggestions[0]?.available, 2);
	assert.equal(result.suggestions[1]?.reason, "same-category");
	assert.equal(result.suggestions[2]?.reason, "same-brand");
});
