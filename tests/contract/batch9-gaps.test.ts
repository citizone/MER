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
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { MockDebtReminderNotifier } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/debt-reminder-notifier";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { SupplierPortalService } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal.service";
import { InMemorySupplierPortalStore } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { MultiCompanyService } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company.service";
import { InMemoryMultiCompanyStore } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company-store";
import type { FacetedSearchResult } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/domain/product";

const TENANT = "11111111-1111-4111-8111-111111111111";
const STORE_B = "22222222-2222-4222-8222-222222222222";
const GROUP = "33333333-3333-4333-8333-333333333333";
const DAY_MS = 86_400_000;
const PASSWORD = "Str0ng!Passw0rd";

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

function facetCount(
	result: FacetedSearchResult,
	groupKey: string,
	value: string,
): number {
	const group = result.facets.find((entry) => entry.key === groupKey);
	return group?.values.find((entry) => entry.value === value)?.count ?? 0;
}

/**
 * Phase-2 Batch 9 stack: the GAP-15/16/17/18/20 surfaces wired on the
 * shared audit + outbox backbone exactly as the Nest modules wire
 * them — catalog-inventory feeds the facet stock lookup, POS checkout
 * orchestrates inventory/CRM/accounting/finance/warranty, and the
 * supplier portal subscribes to the finance payment event.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const traces = new TraceStore();
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	catalog.setStockLookup({
		async availableQuantity(tenantId, sku) {
			const page = inventory.listBalances(
				tenantId,
				{ sku },
				{ page: 1, pageSize: 200 },
			);
			if (page.total === 0) return undefined;
			return page.items.reduce(
				(sum, balance) => sum + balance.available,
				0,
			);
		},
	});
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting, notifier: new MockDebtReminderNotifier() },
	);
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
		finance,
		warranty,
	});
	return {
		audit,
		outbox,
		traces,
		catalog,
		inventory,
		crm,
		accounting,
		finance,
		warranty,
		pos,
		checkout,
	};
}

test("GAP-15: faceted search filters subsets and counts facets over the other dimensions", async () => {
	const s = makeStack();
	const laptopA = await s.catalog.create(TENANT, {
		sku: "LAP-A",
		name: "Laptop A",
		brandName: "Acme",
		categoryId: "cat-laptop",
		attributeValues: { ram: "16GB" },
	});
	await s.catalog.createVariant(TENANT, laptopA.id, {
		sku: "LAP-A-16",
		price: 20_000_000,
		attributes: { storage: "512GB" },
	});
	const laptopB = await s.catalog.create(TENANT, {
		sku: "LAP-B",
		name: "Laptop B",
		brandName: "Acme",
		categoryId: "cat-laptop",
		attributeValues: { ram: "32GB" },
	});
	await s.catalog.createVariant(TENANT, laptopB.id, {
		sku: "LAP-B-32",
		price: 30_000_000,
	});
	const phoneC = await s.catalog.create(TENANT, {
		sku: "PHN-C",
		name: "Phone C",
		brandName: "Globex",
		categoryId: "cat-phone",
		attributeValues: { ram: "8GB" },
	});
	await s.catalog.createVariant(TENANT, phoneC.id, {
		sku: "PHN-C-8",
		price: 8_000_000,
		condition: "used",
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main warehouse",
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "LAP-A-16",
		quantity: 5,
		actorId: "manager-1",
	});

	const all = await s.catalog.facetedSearch(TENANT, {});
	assert.equal(all.total, 3);

	// Brand filter narrows the items; the brand facet still counts
	// every brand (other-dimension rule) while the category facet
	// counts only what survives the brand filter.
	const acme = await s.catalog.facetedSearch(TENANT, {
		brands: ["Acme"],
	});
	assert.deepEqual(
		acme.items.map((item) => item.sku),
		["LAP-A-16", "LAP-B-32"],
	);
	assert.equal(facetCount(acme, "brand", "Acme"), 2);
	assert.equal(facetCount(acme, "brand", "Globex"), 1);
	assert.equal(facetCount(acme, "category", "cat-laptop"), 2);
	assert.equal(facetCount(acme, "category", "cat-phone"), 0);

	// Attribute facet (merged product + variant attributes).
	const ram16 = await s.catalog.facetedSearch(TENANT, {
		attributes: { ram: ["16GB"] },
	});
	assert.deepEqual(
		ram16.items.map((item) => item.sku),
		["LAP-A-16"],
	);

	// Price range + deterministic price sort.
	const cheap = await s.catalog.facetedSearch(TENANT, {
		priceMax: 25_000_000,
		sort: "price-asc",
	});
	assert.deepEqual(
		cheap.items.map((item) => item.sku),
		["PHN-C-8", "LAP-A-16"],
	);

	// Stock availability comes from the wired inventory lookup.
	const inStock = await s.catalog.facetedSearch(TENANT, {
		inStock: true,
	});
	assert.deepEqual(
		inStock.items.map((item) => item.sku),
		["LAP-A-16"],
	);
	assert.equal(inStock.items[0]?.availableQuantity, 5);

	// Condition facet dimension (GAP-13 used goods).
	const used = await s.catalog.facetedSearch(TENANT, {
		condition: "used",
	});
	assert.deepEqual(
		used.items.map((item) => item.sku),
		["PHN-C-8"],
	);
});

test("GAP-16: incompatible build is rejected naming the rule; a compatible build prices, reserves, completes and registers per-component warranties", async () => {
	const s = makeStack();
	const cpu = await s.catalog.create(TENANT, {
		sku: "P-CPU",
		name: "CPU",
	});
	await s.catalog.createVariant(TENANT, cpu.id, {
		sku: "CPU-I5",
		price: 5_000_000,
		attributes: { socket: "LGA1700", powerDraw: "65" },
		warrantyMonths: 36,
	});
	const boards = await s.catalog.create(TENANT, {
		sku: "P-MB",
		name: "Mainboard",
	});
	await s.catalog.createVariant(TENANT, boards.id, {
		sku: "MB-B660",
		price: 3_000_000,
		attributes: { socket: "LGA1700", powerDraw: "50" },
		warrantyMonths: 36,
	});
	await s.catalog.createVariant(TENANT, boards.id, {
		sku: "MB-AM5",
		price: 3_200_000,
		attributes: { socket: "AM5", powerDraw: "50" },
	});
	const psu = await s.catalog.create(TENANT, {
		sku: "P-PSU",
		name: "PSU",
	});
	await s.catalog.createVariant(TENANT, psu.id, {
		sku: "PSU-650",
		price: 1_500_000,
		attributes: { wattage: "650" },
		warrantyMonths: 24,
	});
	const gpu = await s.catalog.create(TENANT, {
		sku: "P-GPU",
		name: "GPU",
	});
	await s.catalog.createVariant(TENANT, gpu.id, {
		sku: "GPU-4060",
		price: 8_000_000,
		attributes: { powerDraw: "200" },
		warrantyMonths: 36,
	});
	const build = await s.catalog.create(TENANT, {
		sku: "PC-CUSTOM",
		name: "Custom PC",
		productType: "configurable-build",
		buildSpec: {
			assemblyFee: 500_000,
			slots: [
				{
					key: "cpu",
					label: "CPU",
					required: true,
					componentSkus: ["CPU-I5"],
				},
				{
					key: "mainboard",
					label: "Mainboard",
					required: true,
					componentSkus: ["MB-B660", "MB-AM5"],
				},
				{
					key: "psu",
					label: "PSU",
					required: true,
					componentSkus: ["PSU-650"],
				},
				{
					key: "gpu",
					label: "GPU",
					required: false,
					componentSkus: ["GPU-4060"],
				},
			],
			rules: [
				{
					id: "socket-match",
					kind: "attribute-match",
					slotA: "cpu",
					slotB: "mainboard",
					attribute: "socket",
				},
				{
					id: "power-budget",
					kind: "power-budget",
					psuSlot: "psu",
					capacityAttribute: "wattage",
					drawAttribute: "powerDraw",
					reserveWatts: 100,
				},
			],
		},
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main warehouse",
	});
	for (const sku of ["CPU-I5", "MB-B660", "MB-AM5", "PSU-650", "GPU-4060"]) {
		s.inventory.receiveStock(TENANT, {
			warehouseId: warehouse.id,
			sku,
			quantity: 3,
			actorId: "manager-1",
		});
	}

	// Socket mismatch: rejected, and the violated rule is named.
	const incompatible = await s.pos
		.createBuildOrder(TENANT, {
			buildProductId: build.id,
			selections: [
				{ slotKey: "cpu", sku: "CPU-I5" },
				{ slotKey: "mainboard", sku: "MB-AM5" },
				{ slotKey: "psu", sku: "PSU-650" },
			],
			warehouseId: warehouse.id,
		})
		.then(
			() => undefined,
			(error: unknown) => error,
		);
	assert.ok(incompatible instanceof ApiError);
	assert.equal(incompatible.code, "BUILD_INCOMPATIBLE");
	const violations = (
		incompatible.details as { violations: { ruleId: string }[] }
	).violations;
	assert.ok(
		violations.some((violation) => violation.ruleId === "socket-match"),
		"the violated compatibility rule is named",
	);
	await rejectsCode(
		s.pos.createBuildOrder(TENANT, {
			buildProductId: build.id,
			selections: [
				{ slotKey: "cpu", sku: "CPU-I5" },
				{ slotKey: "mainboard", sku: "MB-AM5" },
				{ slotKey: "psu", sku: "PSU-650" },
			],
			warehouseId: warehouse.id,
		}),
		"BUILD_INCOMPATIBLE",
	);

	// Compatible build: price = components + assembly fee, and every
	// component is reserved.
	const buildOrder = await s.pos.createBuildOrder(TENANT, {
		buildProductId: build.id,
		selections: [
			{ slotKey: "cpu", sku: "CPU-I5" },
			{ slotKey: "mainboard", sku: "MB-B660" },
			{ slotKey: "psu", sku: "PSU-650" },
			{ slotKey: "gpu", sku: "GPU-4060" },
		],
		warehouseId: warehouse.id,
	});
	assert.equal(buildOrder.componentsTotal, 17_500_000);
	assert.equal(buildOrder.assemblyFee, 500_000);
	assert.equal(buildOrder.totalPrice, 18_000_000);
	assert.equal(buildOrder.status, "reserved");
	const reservedBalance = s.inventory.getBalance(
		TENANT,
		warehouse.id,
		"CPU-I5",
	);
	assert.equal(reservedBalance.onHand, 3);
	assert.equal(reservedBalance.reserved, 1);
	assert.equal(reservedBalance.available, 2);

	// Completion converts reservations into issues, records the sale
	// and registers the unit + per-component warranty serials.
	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-1",
		openingCash: 500_000,
	});
	const completed = await s.checkout.completeBuildOrder(TENANT, {
		buildOrderId: buildOrder.id,
		shiftId: shift.id,
		paymentMethod: "cash",
		actorId: "cashier-1",
	});
	assert.equal(completed.order.total, 19_800_000);
	assert.equal(completed.buildOrder.status, "completed");
	assert.ok(completed.journalEntryId, "the build sale posts a journal");
	const issuedBalance = s.inventory.getBalance(
		TENANT,
		warehouse.id,
		"CPU-I5",
	);
	assert.equal(issuedBalance.onHand, 2);
	assert.equal(issuedBalance.reserved, 0);
	const serials = s.warranty.listSerials(TENANT, {});
	assert.equal(serials.total, 5);
	const unit = serials.items.find(
		(record) => record.serial === completed.buildOrder.unitSerial,
	);
	assert.ok(unit, "the assembled unit serial is registered");
	const gpuSerial = serials.items.find((record) => record.sku === "GPU-4060");
	assert.equal(gpuSerial?.parentSerialId, unit.id);
});

test("GAP-17: points earned in one store redeem in another, settle between stores, and never double-spend on replay", () => {
	const s = makeStack();
	s.crm.configureChain(TENANT, {
		chainId: "chain-1",
		memberTenantIds: [TENANT, STORE_B],
		pointsToVnd: 1,
	});
	// Security: an invited store must approve membership itself before
	// its balance is visible or spendable across the chain.
	s.crm.configureChain(STORE_B, {
		chainId: "chain-1",
		memberTenantIds: [TENANT, STORE_B],
		pointsToVnd: 1,
	});
	const customerA = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Chain Customer",
		phone: "0901111222",
	});
	s.crm.adjustPoints(TENANT, {
		customerId: customerA.id,
		points: 1000,
		reference: "seed-a",
	});
	const customerB = s.crm.createCustomer(STORE_B, {
		type: "individual",
		name: "Chain Customer",
		phone: "0901111222",
	});
	s.crm.adjustPoints(STORE_B, {
		customerId: customerB.id,
		points: 100,
		reference: "seed-b",
	});

	const view = s.crm.getChainPointsView(TENANT, "chain-1", customerA.id);
	assert.equal(view.totalSpendable, 1100);

	// Spend 500 at store B: 100 local + 400 pulled from store A.
	const spend = s.crm.spendChainPoints(STORE_B, {
		chainId: "chain-1",
		customerId: customerB.id,
		points: 500,
		reference: "spend-1",
	});
	assert.equal(spend.transfers.length, 1);
	assert.equal(spend.transfers[0]?.points, 400);
	assert.equal(s.crm.getPointsBalance(STORE_B, customerB.id).spendable, 0);
	assert.equal(s.crm.getPointsBalance(TENANT, customerA.id).spendable, 600);

	// Replay: the same spend returns the original transaction and no
	// second transfer happens — balances are untouched.
	const replay = s.crm.spendChainPoints(STORE_B, {
		chainId: "chain-1",
		customerId: customerB.id,
		points: 500,
		reference: "spend-1",
	});
	assert.equal(replay.transaction.id, spend.transaction.id);
	assert.equal(replay.transfers.length, 0);
	assert.equal(s.crm.getPointsBalance(TENANT, customerA.id).spendable, 600);
	assert.equal(s.crm.getPointsBalance(STORE_B, customerB.id).spendable, 0);
	assert.equal(s.crm.listChainTransfers(TENANT, "chain-1").total, 1);

	// Settlement: store A is owed nothing — it owes the chain 400
	// points of value; store B is owed 400.
	const settlement = s.crm.getChainSettlement(TENANT, "chain-1");
	const storeA = settlement.stores.find((store) => store.tenantId === TENANT);
	const storeB = settlement.stores.find(
		(store) => store.tenantId === STORE_B,
	);
	assert.equal(storeA?.netPoints, -400);
	assert.equal(storeA?.pointsSettlementVnd, -400);
	assert.equal(storeB?.netPoints, 400);
	assert.equal(storeB?.pointsSettlementVnd, 400);

	// The voucher wallet belongs to the customer: issued at A,
	// visible and redeemable at B, exactly once.
	const voucher = s.crm.issueChainVoucher(TENANT, {
		chainId: "chain-1",
		customerId: customerA.id,
		valueVnd: 200_000,
	});
	const wallet = s.crm.getChainVoucherWallet(
		STORE_B,
		"chain-1",
		customerB.id,
	);
	assert.equal(wallet.totalActiveValue, 200_000);
	const redeemed = s.crm.redeemChainVoucher(STORE_B, {
		chainId: "chain-1",
		customerId: customerB.id,
		voucherId: voucher.id,
	});
	assert.equal(redeemed.status, "redeemed");
	assert.equal(redeemed.redeemedTenantId, STORE_B);
	throwsCode(
		() =>
			s.crm.redeemChainVoucher(STORE_B, {
				chainId: "chain-1",
				customerId: customerB.id,
				voucherId: voucher.id,
			}),
		"VOUCHER_ALREADY_REDEEMED",
	);

	// Multi-company books the settlement as an intercompany record,
	// idempotent by its derived reference.
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit: s.audit,
		outbox: s.outbox,
	});
	const companies = new MultiCompanyService(new InMemoryMultiCompanyStore(), {
		audit: s.audit,
		accounting,
	});
	const companyA = companies.registerCompany(GROUP, {
		code: "MER-A",
		name: "Store A company",
	});
	const companyB = companies.registerCompany(GROUP, {
		code: "MER-B",
		name: "Store B company",
	});
	const booked = companies.recordPointsSettlement(GROUP, {
		chainId: "chain-1",
		fromCompanyId: companyA.id,
		toCompanyId: companyB.id,
		netPoints: 400,
		pointsToVnd: 1000,
	});
	assert.equal(booked.amount, 400_000);
	assert.equal(booked.type, "other");
	const rebooked = companies.recordPointsSettlement(GROUP, {
		chainId: "chain-1",
		fromCompanyId: companyA.id,
		toCompanyId: companyB.id,
		netPoints: 400,
		pointsToVnd: 1000,
	});
	assert.equal(rebooked.id, booked.id);
});

test("GAP-18: an agency collection at the till books commission and payable exactly, and settles in one run", async () => {
	const s = makeStack();
	const partner = s.finance.createAgencyPartner(TENANT, {
		code: "EVN",
		name: "EVN electricity",
		commissionPercent: 2,
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main warehouse",
	});
	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-1",
		openingCash: 500_000,
	});
	const { order } = await s.checkout.checkout(TENANT, {
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [
			{
				sku: "SIM-VINAPHONE",
				lineType: "digital-service",
				quantity: 1,
				unitPrice: 50_000,
			},
			{
				sku: "BILL-EVN",
				lineType: "agency-collection",
				quantity: 1,
				unitPrice: 500_000,
				agencyPartnerId: partner.id,
				externalReference: "EVN-BILL-001",
			},
		],
		paymentMethod: "cash",
		actorId: "cashier-1",
	});
	assert.equal(order.subtotal, 550_000);
	assert.equal(order.total, 605_000);

	// 2% of 500,000 = 10,000 commission; 490,000 owed to the partner.
	const collections = s.finance.listAgencyCollections(TENANT, {
		partnerId: partner.id,
	});
	assert.equal(collections.total, 1);
	const collection = collections.items[0]!;
	assert.equal(collection.amount, 500_000);
	assert.equal(collection.commissionAmount, 10_000);
	assert.equal(collection.payableAmount, 490_000);
	assert.equal(collection.status, "collected");
	assert.equal(collection.posOrderId, order.id);
	const payable = s.finance.getDocument(TENANT, collection.payableDocumentId);
	assert.equal(payable.direction, "payable");
	assert.equal(payable.subtotal, 490_000);
	assert.equal(payable.counterpartyId, partner.id);

	// Idempotent by (partner, bill reference): a replayed collection
	// returns the original record and books nothing twice.
	const replayed = s.finance.recordAgencyCollection(TENANT, {
		partnerId: partner.id,
		externalReference: "EVN-BILL-001",
		amount: 500_000,
	});
	assert.equal(replayed.id, collection.id);
	assert.equal(
		s.finance.listAgencyCollections(TENANT, { partnerId: partner.id })
			.total,
		1,
	);

	// One settlement run carries the exact totals and stamps the
	// collection settled; a second run has nothing to settle.
	const run = s.finance.runAgencySettlement(TENANT, {
		partnerId: partner.id,
	});
	assert.equal(run.collectionCount, 1);
	assert.equal(run.totalCollected, 500_000);
	assert.equal(run.totalCommission, 10_000);
	assert.equal(run.totalPayable, 490_000);
	assert.equal(
		s.finance.listAgencyCollections(TENANT, {
			partnerId: partner.id,
			status: "settled",
		}).total,
		1,
	);
	throwsCode(
		() => s.finance.runAgencySettlement(TENANT, { partnerId: partner.id }),
		"AGENCY_SETTLEMENT_EMPTY",
	);
});

test("GAP-20: one staff account holds cashier + warehouse, passes both permission checks, fails a third, and its context switch is audited", () => {
	const s = makeStack();
	const accounts = new UserAccountsService(
		new InMemoryAccountStore(),
		s.audit,
	);
	const { account, inviteToken } = accounts.inviteStaff(TENANT, {
		email: "staff@mer.example",
		displayName: "All In One",
		invitedBy: "owner-1",
	});
	accounts.acceptInvite(TENANT, inviteToken, PASSWORD);
	accounts.assignJobRole(TENANT, account.id, "cashier");
	accounts.assignJobRole(TENANT, account.id, "warehouse");

	const effective = accounts.getEffectivePermissions(TENANT, account.id);
	assert.ok(effective.permissions.includes("pos-sales.manage"));
	assert.ok(effective.permissions.includes("catalog-inventory.manage"));
	assert.ok(!effective.permissions.includes("accounting.manage"));

	// Context switch to the cashier hat: warehouse permissions leave
	// the effective set but stay in the held set.
	accounts.switchRoleContext(TENANT, account.id, ["cashier"]);
	const inContext = accounts.getEffectivePermissions(TENANT, account.id);
	assert.ok(inContext.permissions.includes("pos-sales.manage"));
	assert.ok(!inContext.permissions.includes("catalog-inventory.manage"));
	assert.ok(
		inContext.allHeldPermissions.includes("catalog-inventory.manage"),
	);
	const auditActions = s.audit
		.query(TENANT, {}, { page: 1, pageSize: 200 })
		.items.map((entry) => entry.action);
	assert.ok(auditActions.includes("user-account.role-context-switched"));

	// USR-09 + GAP-20: credential verification reports the roles.
	const verification = accounts.verifyCredentials(TENANT, {
		email: "staff@mer.example",
		password: PASSWORD,
	});
	assert.deepEqual(verification.roles, ["staff"]);
	assert.deepEqual(verification.jobRoles, ["cashier", "warehouse"]);
	assert.ok(verification.effectivePermissions.includes("pos-sales.manage"));

	// HRM declares the store model that licenses all-in-one staffing.
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
		accounting: s.accounting,
	});
	assert.equal(hrm.getStoreOrgConfig(TENANT).model, "specialist");
	hrm.updateStoreOrgConfig(TENANT, { model: "all-in-one" });
	assert.equal(hrm.getStoreOrgConfig(TENANT).model, "all-in-one");
});

test("fin.payment-made carries counterpartyId and the supplier portal notifies the paid supplier", async () => {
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
		{ audit, outbox, accounting, notifier: new MockDebtReminderNotifier() },
	);
	const portal = new SupplierPortalService(
		new InMemorySupplierPortalStore(),
		{ audit, outbox, purchasing, finance },
	);
	purchasing.registerOutboxHandlers(outbox);
	portal.registerOutboxHandlers(outbox);
	finance.registerOutboxHandlers(outbox);

	const supplier = purchasing.createSupplier(TENANT, {
		code: "NCC-PAY",
		name: "Pay Supplier",
		paymentTermDays: 30,
	});
	portal.createAccount(TENANT, {
		userId: "user-pay",
		supplierId: supplier.id,
	});
	const payable = finance.createPayable(TENANT, {
		sourceType: "manual-invoice",
		sourceId: "INV-PAY-1",
		counterpartyId: supplier.id,
		dueDate: Date.now() + 7 * DAY_MS,
		subtotal: 2_000_000,
		vatAmount: 0,
	});
	const payment = finance.recordPayment(TENANT, {
		direction: "out",
		counterpartyId: supplier.id,
		method: "bank-transfer",
		amount: 2_000_000,
		allocations: [{ documentId: payable.id, amount: 2_000_000 }],
	});

	const events = outbox.list(TENANT, { type: "fin.payment-made" });
	assert.equal(events.length, 1);
	const payload = events[0]?.envelope.payload as {
		counterpartyId?: string;
		supplierId?: string;
	};
	assert.equal(payload.counterpartyId, supplier.id);
	assert.equal(payload.supplierId, supplier.id);

	await outbox.dispatchPending();
	const notifications = portal.listOwnNotifications(TENANT, "user-pay");
	const paymentNotification = notifications.items.find(
		(notification) => notification.kind === "payment-made",
	);
	assert.ok(paymentNotification, "the supplier is notified of the payment");
	assert.equal(paymentNotification.referenceId, payment.id);
});
