import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { paginate, parsePageQuery } from "../../packages/backend-platform/src/api-standard";
import { TenantStatusRegistry } from "../../packages/backend-platform/src/tenant";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import type { ProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/product-repository";
import type {
	ProductRecord,
	ProductVariant,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/domain/product";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { B2bSalesService } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales.service";
import { InMemoryB2bSalesStore } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { MarketingAutomationService } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation.service";
import { InMemoryMarketingAutomationStore } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { SocialLiveCommerceService } from "../../packages/backend-modules/src/groups/sales/modules/social-live-commerce/application/social-live-commerce.service";
import { InMemorySocialLiveCommerceStore } from "../../packages/backend-modules/src/groups/sales/modules/social-live-commerce/application/social-live-commerce-store";
import { AdvancedWarehouseService } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse.service";
import { InMemoryAdvancedWarehouseStore } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { BarcodeLabelService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/barcode-label.service";
import { InMemoryLabelStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/label-store";
import { internalBarcode } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/domain/barcode";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { BiBudgetingService } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting.service";
import { InMemoryBiBudgetingStore } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting-store";
import { ReportingAlertsService } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import { MultiCompanyService } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company.service";
import { InMemoryMultiCompanyStore } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company-store";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import {
	deterministicSeedOrgId,
	seedDemoData,
	type SeedData,
	type SeedServices,
} from "../../apps/api/src/seed/seed-demo-data";
import {
	DAY_MS,
	computeSeedAggregates,
	dayWeight,
	generateSeedDataset,
	orderRecognizesRevenue,
	resolveSeedProfile,
} from "../../apps/api/src/seed/generator";

const ANCHOR = Date.UTC(2026, 11, 11);

// ── Generator ─────────────────────────────────────────────────────────

test("generator: deterministic, profile scaling, taxonomy, cost bands", () => {
	assert.equal(resolveSeedProfile(undefined), "small");
	assert.equal(resolveSeedProfile("large"), "large");
	assert.throws(() => resolveSeedProfile("huge"));

	const small = generateSeedDataset("small", ANCHOR);
	const smallAgain = generateSeedDataset("small", ANCHOR);
	assert.deepEqual(small.orders, smallAgain.orders);
	assert.deepEqual(small.products, smallAgain.products);

	const large = generateSeedDataset("large", ANCHOR);
	const variantCount = (dataset: typeof large) =>
		dataset.products.reduce((sum, p) => sum + p.variants.length, 0);
	assert.ok(large.products.length >= 300, `products ${large.products.length}`);
	assert.ok(variantCount(large) >= 800, `variants ${variantCount(large)}`);
	assert.ok(large.customers.length >= 1_000);
	assert.ok(large.orders.length >= 2_000);
	assert.ok(large.companies.length >= 6);
	assert.ok(large.warehouses.length >= 8);
	assert.ok(small.orders.length * 5 < large.orders.length);
	assert.ok(small.products.length < large.products.length);

	// Deep taxonomy: roots, children and grandchildren.
	assert.ok(large.categories.length >= 70);
	const bySlug = new Map(large.categories.map((c) => [c.slug, c]));
	const depth = (slug: string): number => {
		let result = 0;
		let current = bySlug.get(slug);
		while (current?.parentSlug) {
			result += 1;
			current = bySlug.get(current.parentSlug);
		}
		return result;
	};
	assert.ok(Math.max(...large.categories.map((c) => depth(c.slug))) >= 2);
	for (const root of [
		"dien-thoai",
		"laptop-may-tinh",
		"dien-may",
		"gia-dung",
		"thuc-pham",
		"do-uong",
		"cham-soc-ca-nhan",
		"me-be",
		"thoi-trang",
		"the-thao",
	]) {
		assert.ok(bySlug.has(root), `missing category ${root}`);
	}

	// Cost bands: cost < price when present; some intentionally missing.
	let missingCost = 0;
	for (const product of large.products) {
		assert.ok(bySlug.has(product.categorySlug));
		for (const variant of product.variants) {
			if (variant.costPrice === null) missingCost += 1;
			else assert.ok(variant.costPrice < variant.price, variant.sku);
		}
	}
	assert.ok(missingCost > 0, "expected some missing-cost variants");

	// No orphan references from orders.
	const variantSkus = new Set(
		large.products.flatMap((p) => p.variants.map((v) => v.sku)),
	);
	const customerKeys = new Set(large.customers.map((c) => c.key));
	const warehouseCodes = new Set(large.warehouses.map((w) => w.code));
	for (const order of large.orders) {
		assert.ok(customerKeys.has(order.customerKey), order.key);
		assert.ok(warehouseCodes.has(order.warehouseCode), order.key);
		assert.ok(order.dayOffset >= 0 && order.dayOffset < 90);
		assert.ok(order.businessDateMs <= ANCHOR + DAY_MS);
		assert.ok(order.businessDateMs >= ANCHOR - 90 * DAY_MS);
		for (const line of order.lines) {
			assert.ok(variantSkus.has(line.sku), `${order.key} ${line.sku}`);
		}
	}
	// All channels and lifecycle states represented.
	const channels = new Set(large.orders.map((o) => o.channel));
	assert.deepEqual(
		[...channels].sort(),
		["b2b", "marketplace", "pos", "social", "web"],
	);
	const statuses = new Set(large.orders.map((o) => o.status));
	for (const status of [
		"pending",
		"confirmed",
		"shipping",
		"delivered",
		"cancelled",
		"returned",
		"refunded",
	] as const) {
		assert.ok(statuses.has(status), `missing status ${status}`);
	}
	const paymentStates = new Set(large.orders.map((o) => o.paymentState));
	for (const state of ["paid", "unpaid", "partial", "overdue"] as const) {
		assert.ok(paymentStates.has(state), `missing payment state ${state}`);
	}
	// Stock plan is internally consistent, including replenishment.
	for (const entry of large.stockPlan) {
		assert.ok(entry.openingQty >= 0);
		assert.ok(entry.finalOnHand >= entry.expiredLotQty);
		assert.ok(entry.expiredLotQty + entry.nearExpiryLotQty <= entry.openingQty);
		assert.ok(
			entry.openingQty + entry.replenishmentQty - entry.damagedQty >=
				entry.finalOnHand,
		);
		if (entry.state === "out") assert.equal(entry.finalOnHand, 0);
		if (entry.state === "low") {
			assert.ok(entry.finalOnHand >= 1 && entry.finalOnHand <= 3);
		}
	}
	assert.ok(large.stockPlan.some((entry) => entry.replenishmentQty > 0));
	assert.ok(large.stockPlan.some((entry) => entry.state === "expired"));
	assert.ok(large.stockPlan.some((entry) => entry.state === "near-expiry"));

	// Seasonality: a weekend/sale day outweighs a plain weekday.
	assert.ok(dayWeight(ANCHOR, 5, 90) > 0);
	const weights = Array.from({ length: 90 }, (_, offset) =>
		dayWeight(ANCHOR, offset, 90),
	);
	assert.ok(Math.max(...weights) > Math.min(...weights) * 1.8);
});

test("generator: aggregates reconcile with independent recomputation", () => {
	const dataset = generateSeedDataset("large", ANCHOR);
	const aggregates = computeSeedAggregates(dataset.orders);
	let gross = 0;
	let refunds = 0;
	let cancelled = 0;
	let cancelledCount = 0;
	for (const order of dataset.orders) {
		if (order.status === "cancelled") {
			cancelled += order.total;
			cancelledCount += 1;
		}
		if (orderRecognizesRevenue(order)) {
			gross += order.total;
			refunds += order.refundAmount;
		}
	}
	assert.equal(aggregates.grossRevenue, gross);
	assert.equal(aggregates.refundAmount, refunds);
	assert.equal(aggregates.netRevenue, gross - refunds);
	assert.equal(aggregates.cancelledRevenue, cancelled);
	assert.equal(aggregates.cancelledOrders, cancelledCount);
	assert.equal(aggregates.orderCount, dataset.orders.length);
	assert.equal(
		Object.values(aggregates.byChannel).reduce((s, n) => s + n, 0),
		dataset.orders.length,
	);
	assert.ok(aggregates.cogsKnown > 0);
	assert.ok(aggregates.cogsKnown < aggregates.netRevenue);
	assert.ok(aggregates.fees.total > 0);
	assert.ok(aggregates.dailyNetRevenue.length >= 60);
	assert.equal(
		aggregates.dailyNetRevenue.reduce((s, day) => s + day.total, 0),
		aggregates.netRevenue,
	);
});

// ── Seeder through domain services ────────────────────────────────────

function makeCatalog(): ManageProducts {
	const products = new Map<string, ProductRecord>();
	const variants = new Map<string, ProductVariant>();
	const repo: ProductRepository = {
		async list(tenantId, _filter, pageInput) {
			const query = parsePageQuery(pageInput ?? {});
			const matched = [...products.values()].filter(
				(p) => p.tenantId === tenantId,
			);
			const start = (query.page - 1) * query.pageSize;
			return paginate(
				matched.slice(start, start + query.pageSize),
				matched.length,
				query,
			);
		},
		async getById(tenantId, productId) {
			const product = products.get(productId);
			return product?.tenantId === tenantId ? product : undefined;
		},
		async findBySku(tenantId, sku) {
			return [...products.values()].find(
				(p) => p.tenantId === tenantId && p.sku === sku,
			);
		},
		async create(record) {
			for (const existing of products.values()) {
				if (existing.tenantId !== record.tenantId) continue;
				if (record.barcode && existing.barcode === record.barcode) {
					throw new Error(
						"duplicate key value violates unique constraint catalog_products_barcode_per_tenant",
					);
				}
				if (record.slug && existing.slug === record.slug) {
					throw new Error(
						"duplicate key value violates unique constraint catalog_products_slug_per_tenant",
					);
				}
			}
			for (const existing of variants.values()) {
				if (
					existing.tenantId === record.tenantId &&
					record.barcode &&
					existing.barcode === record.barcode
				) {
					throw new Error(
						"duplicate key value violates unique constraint catalog_products_barcode_per_tenant",
					);
				}
			}
			products.set(record.id, record);
			return record;
		},
		async update(record) {
			products.set(record.id, record);
			return record;
		},
		async listVariants(tenantId, productId) {
			return [...variants.values()].filter(
				(v) => v.tenantId === tenantId && v.productId === productId,
			);
		},
		async getVariantById(tenantId, variantId) {
			const variant = variants.get(variantId);
			return variant?.tenantId === tenantId ? variant : undefined;
		},
		async findVariantBySku(tenantId, sku) {
			return [...variants.values()].find(
				(v) => v.tenantId === tenantId && v.sku === sku,
			);
		},
		async createVariant(record) {
			for (const existing of [...products.values(), ...variants.values()]) {
				if (
					existing.tenantId === record.tenantId &&
					record.barcode &&
					existing.barcode === record.barcode
				) {
					throw new Error(
						"duplicate key value violates unique constraint catalog_product_variants_barcode_per_tenant",
					);
				}
			}
			variants.set(record.id, record);
			return record;
		},
		async updateVariant(record) {
			variants.set(record.id, record);
			return record;
		},
		// Mirrors the production repositories' barcode fast path so
		// the seed harness measures the same code path as the VPS
		// seed (single pass, scan order: products in list order,
		// each before its variants).
		async findBarcodeOwners(tenantId, barcode) {
			const owners: { sku: string; productId?: string; variantId?: string }[] =
				[];
			const variantsByProduct = new Map<string, ProductVariant[]>();
			for (const variant of variants.values()) {
				if (variant.tenantId !== tenantId || variant.barcode !== barcode)
					continue;
				const list = variantsByProduct.get(variant.productId) ?? [];
				list.push(variant);
				variantsByProduct.set(variant.productId, list);
			}
			for (const product of products.values()) {
				if (product.tenantId !== tenantId) continue;
				if (product.barcode === barcode)
					owners.push({ sku: product.sku, productId: product.id });
				for (const variant of variantsByProduct.get(product.id) ?? [])
					owners.push({ sku: variant.sku, variantId: variant.id });
			}
			return owners;
		},
	};
	return new ManageProducts(repo);
}

function makeServices(): SeedServices & {
	accounting: AccountingService;
	finance: FinanceReceivablesService;
} {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const accounts = new UserAccountsService(new InMemoryAccountStore(), audit);
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting },
	);
	const omnichannel = new OmnichannelService(new InMemoryOmnichannelStore(), {
		audit,
		outbox,
		inventory,
		accounting,
		crm,
	});
	const catalog = makeCatalog();
	const labels = new BarcodeLabelService(new InMemoryLabelStore(), {
		audit,
		catalog,
	});
	catalog.setBarcodeRegistry({
		ensureCode: (tenantId, sku) => labels.ensureBarcode(tenantId, sku).barcode,
		registerCode: (tenantId, sku, code) => {
			labels.registerBarcode(tenantId, sku, code);
		},
		replaceCode: (tenantId, sku, rejectedCode) =>
			labels.replaceBarcode(tenantId, sku, rejectedCode).barcode,
		ownerOf: (tenantId, code) => labels.findSkuByBarcode(tenantId, code),
	});
	return {
		platform: new PlatformAdminService(
			new InMemoryPlatformTenantStore(),
			accounts,
			{ audit, outbox, statusRegistry: new TenantStatusRegistry() },
		),
		companies: new MultiCompanyService(new InMemoryMultiCompanyStore(), {
			audit,
			accounting,
		}),
		catalog,
		inventory,
		crm,
		hrm: new HrmPayrollService(new InMemoryHrmPayrollStore(), {
			audit,
			outbox,
			accounting,
		}),
		pos,
		checkout: new PosCheckoutService({
			pos,
			inventory,
			crm,
			accounting,
			outbox,
			audit,
		}),
		omnichannel,
		reporting: new ReportingAlertsService(
			new InMemoryReportingAlertsStore(),
			{ audit, outbox, posSales: pos, inventory, accounting },
		),
		bi: new BiBudgetingService(new InMemoryBiBudgetingStore(), {
			audit,
			outbox,
			accounting,
			posSales: pos,
			inventory,
		}),
		accounting,
		finance,
		purchasing: new PurchasingService(new InMemoryPurchasingStore(), {
			audit,
			outbox,
			inventory,
		}),
		marketing: new MarketingAutomationService(
			new InMemoryMarketingAutomationStore(),
			{ audit, outbox, crm },
		),
		b2b: new B2bSalesService(new InMemoryB2bSalesStore(), {
			audit,
			outbox,
			crm,
			inventory,
			accounting,
			finance,
		}),
		social: new SocialLiveCommerceService(
			new InMemorySocialLiveCommerceStore(),
			{ audit, outbox, orders: omnichannel },
		),
		advancedWarehouse: new AdvancedWarehouseService(
			new InMemoryAdvancedWarehouseStore(),
			{ audit, outbox, inventory },
		),
		seo: new ProductSeoService(
			new InMemoryPublishedProductStore(),
			new InMemoryCategoryStore(),
			new InMemoryTagStore(),
			new RedirectRegistry(),
		),
	};
}

const LEGACY_DATA: SeedData = {
	company: {
		group: { legalName: "MER Demo Group", taxCode: "0300000000" },
		companies: [{ id: "mer-hq", name: "MER HQ" }],
	},
	products: [
		{
			id: "iphone-17",
			name: "iPhone 17",
			brandId: "apple",
			categoryId: "dien-thoai",
			variants: [{ sku: "IPHONE17-256G-DEN", price: 24_990_000, storage: "256GB" }],
		},
	],
	inventory: {
		warehouses: [{ id: "wh-hcm-q1", name: "Cửa hàng Quận 1" }],
		balances: [
			{ sku: "IPHONE17-256G-DEN", warehouseId: "wh-hcm-q1", onHand: 10 },
		],
	},
	customers: [
		{
			id: "cus-001",
			fullName: "Nguyễn Văn An",
			phone: "0901000001",
			email: "an@example.vn",
		},
	],
	employees: { departments: [], positions: [], employees: [] },
	orders: [
		{
			id: "ord-1",
			channel: "pos",
			customerId: "cus-001",
			storeId: "wh-hcm-q1",
			payment: { method: "card" },
			items: [{ sku: "IPHONE17-256G-DEN", qty: 1, unitPrice: 24_990_000 }],
		},
		{
			id: "ord-2",
			channel: "web",
			customerId: "cus-001",
			payment: { method: "cod" },
			items: [{ sku: "IPHONE17-256G-DEN", qty: 2, unitPrice: 24_990_000 }],
		},
	],
};

test("rich seed (small): seeds through services, books reconcile, idempotent", async () => {
	const services = makeServices();
	const dataset = generateSeedDataset("small", ANCHOR);
	const aggregates = computeSeedAggregates(dataset.orders);

	const first = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR,
		log: false,
	});
	assert.equal(first.profile, "small");
	assert.ok((first.created.richProducts ?? 0) >= 80);
	assert.ok((first.created.richVariants ?? 0) >= 150);
	assert.ok((first.created.richCustomers ?? 0) >= 160);
	assert.ok((first.created.richCategories ?? 0) >= 70);
	assert.ok((first.created.richPosOrders ?? 0) > 50);
	assert.ok((first.created.richOmnichannelOrders ?? 0) > 30);
	assert.ok((first.created.richJournals ?? 0) > 100);
	assert.deepEqual(first.aggregates?.netRevenue, aggregates.netRevenue);
	assert.equal(first.countsByState?.ordersByChannel?.pos, aggregates.byChannel.pos);

	const orgId = first.orgId;
	// Revenue ledger: legacy orders + rich net revenue (reclassified).
	const legacyRevenue = 24_990_000 + 2 * 24_990_000;
	const revenueLedger = services.accounting.getLedger(orgId, "511");
	assert.equal(
		revenueLedger.closingBalance,
		legacyRevenue + aggregates.netRevenue,
	);
	const cogsLedger = services.accounting.getLedger(orgId, "632");
	assert.equal(cogsLedger.closingBalance, aggregates.cogsKnown);

	// Inventory final states match the stock plan for every entry,
	// including received replenishment PO stock.
	const warehouseIdByCode = new Map(
		services.inventory
			.listWarehouses(orgId)
			.map((warehouse) => [warehouse.code, warehouse.id]),
	);
	let checkedBalances = 0;
	for (const entry of dataset.stockPlan) {
		const warehouseId = warehouseIdByCode.get(entry.warehouseCode);
		assert.ok(warehouseId);
		const balance = services.inventory.getBalance(
			orgId,
			warehouseId,
			entry.sku,
		);
		assert.equal(
			balance.onHand,
			entry.finalOnHand,
			`${entry.warehouseCode} ${entry.sku} onHand`,
		);
		checkedBalances += 1;
	}
	assert.equal(checkedBalances, dataset.stockPlan.length);
	assert.ok(checkedBalances > 200);

	// Finance documents exist in open/partial/paid states.
	const documents = services.finance.listDocuments(
		orgId,
		{},
		{ page: 1, pageSize: 200 },
	);
	assert.ok(documents.total > 20);

	// Idempotent re-run: nothing created twice, counts stable.
	const posOrdersBefore = services.pos.listOrders(orgId, {}, { page: 1, pageSize: 1 }).total;
	const customersBefore = services.crm.listCustomers(
		orgId,
		{},
		{ page: 1, pageSize: 1 },
	).total;
	const second = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR,
		log: false,
	});
	assert.deepEqual(second.created, {});
	assert.equal(
		services.pos.listOrders(orgId, {}, { page: 1, pageSize: 1 }).total,
		posOrdersBefore,
	);
	assert.equal(
		services.crm.listCustomers(orgId, {}, { page: 1, pageSize: 1 }).total,
		customersBefore,
	);
	const revenueAfter = services.accounting.getLedger(orgId, "511");
	assert.equal(revenueAfter.closingBalance, revenueLedger.closingBalance);
});

test("rich seed: progress logging phases, order ticks, checkpoint hook", async () => {
	const services = makeServices();
	const lines: string[] = [];
	let checkpoints = 0;
	await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR,
		log: (line) => lines.push(line),
		onCheckpoint: async () => {
			checkpoints += 1;
		},
	});
	assert.ok(lines.length > 10, lines.join("\n"));
	assert.ok(lines.every((line) => line.startsWith("[seed] ")), lines.join("\n"));
	for (const phase of [
		"legacy catalog",
		"legacy inventory",
		"legacy customers",
		"rich catalog",
		"rich customers",
		"rich inventory",
		"rich orders",
		"rich receivables/journals",
	]) {
		assert.ok(
			lines.some((line) => line.includes(`${phase}: start`)),
			`missing start ${phase}`,
		);
		assert.ok(
			lines.some(
				(line) =>
					line.includes(`${phase}: done`) && /in \d+\.\ds \(total /.test(line),
			),
			`missing done ${phase}`,
		);
	}
	// Small profile has 540 orders (280 core + 140 industry demo + 120 real-market):
	// 250/500-order progress ticks and one 500-order checkpoint flush.
	assert.ok(lines.some((line) => /rich orders: 250\/540 orders/.test(line)), lines.join("\n"));
	assert.equal(checkpoints, 1);
	// log:false silences everything on the idempotent re-run.
	const second = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR,
		log: false,
	});
	assert.deepEqual(second.created, {});
});

test("rich seed: pre-existing barcode/slug collisions, run twice, no duplicates", async () => {
	const services = makeServices();
	const orgId = deterministicSeedOrgId("mer-demo");
	const dataset = generateSeedDataset("small", ANCHOR);
	const realProduct = dataset.products.find(
		(product) => product.sku === "MER-REAL-DT-IP17PM",
	);
	assert.ok(realProduct);
	const takenVariantBarcode = realProduct.variants[0]?.barcode;
	assert.ok(takenVariantBarcode);
	// VPS state from the failed seed: catalog rows already carry the
	// internal barcode the restarted registry is about to re-mint, the
	// real product's slug, and its first variant's generated barcode.
	const existing = await services.catalog.create(orgId, {
		sku: "OLD-SEED-OWNER",
		name: "iPhone 17 Pro Max",
		barcode: internalBarcode(1),
	});
	await services.catalog.createVariant(orgId, existing.id, {
		sku: "OLD-SEED-OWNER-A",
		price: 1_000_000,
		barcode: takenVariantBarcode,
	});
	// Registry snapshot lost / sequence restarted (partial seed flush).
	const freshLabels = new BarcodeLabelService(new InMemoryLabelStore(), {
		catalog: services.catalog,
	});
	services.catalog.setBarcodeRegistry({
		ensureCode: (tenantId, sku) =>
			freshLabels.ensureBarcode(tenantId, sku).barcode,
		registerCode: (tenantId, sku, code) => {
			freshLabels.registerBarcode(tenantId, sku, code);
		},
		replaceCode: (tenantId, sku, rejectedCode) =>
			freshLabels.replaceBarcode(tenantId, sku, rejectedCode).barcode,
		ownerOf: (tenantId, code) => freshLabels.findSkuByBarcode(tenantId, code),
	});

	const first = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR,
		log: false,
	});
	assert.equal(first.orgId, orgId);
	const productsAfterFirst = await services.catalog.list(
		orgId,
		{},
		{ page: 1, pageSize: 1 },
	);
	const seededReal = (
		await services.catalog.list(orgId, {}, { page: 1, pageSize: 200 })
	).items.find((product) => product.sku === "MER-REAL-DT-IP17PM");
	// The real product may sit beyond page 1; resolve through variants
	// of every page instead of assuming list order.
	let realRecord = seededReal;
	for (
		let page = 2;
		!realRecord && page <= productsAfterFirst.totalPages;
		page += 1
	) {
		realRecord = (
			await services.catalog.list(orgId, {}, { page, pageSize: 200 })
		).items.find((product) => product.sku === "MER-REAL-DT-IP17PM");
	}
	assert.ok(realRecord, "real product seeded despite barcode/slug collisions");
	assert.notEqual(realRecord.barcode, internalBarcode(1));
	assert.notEqual(realRecord.slug, existing.slug);
	const realVariants = await services.catalog.listVariants(
		orgId,
		realRecord.id,
	);
	assert.ok(realVariants.length > 0);
	assert.ok(
		realVariants.every((variant) => variant.barcode !== takenVariantBarcode),
		"taken generated variant barcode swapped for a stable alternate",
	);
	const customersAfterFirst = services.crm.listCustomers(
		orgId,
		{},
		{ page: 1, pageSize: 1 },
	).total;
	const ordersAfterFirst = services.pos.listOrders(
		orgId,
		{},
		{ page: 1, pageSize: 1 },
	).total;

	const second = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR,
		log: false,
	});
	assert.deepEqual(second.created, {});
	assert.equal(
		(await services.catalog.list(orgId, {}, { page: 1, pageSize: 1 })).total,
		productsAfterFirst.total,
	);
	assert.equal(
		services.crm.listCustomers(orgId, {}, { page: 1, pageSize: 1 }).total,
		customersAfterFirst,
	);
	assert.equal(
		services.pos.listOrders(orgId, {}, { page: 1, pageSize: 1 }).total,
		ordersAfterFirst,
	);
});

test("rich seed: re-run after shift close + conflicting seed key, no error, no duplicates", async () => {
	// vpslog-2312: auto-seed died with "clientOrderId was already
	// used with a different payload". Two real triggers: the seed
	// shift was closed/recreated between runs (shiftId is part of
	// the checkout replay comparison), and the org was seeded with
	// another profile (small vs large generate different baskets
	// for the same seed-rich-* key). The re-run must reconcile:
	// matching orders replay on their original shift, a conflicting
	// key is skipped untouched, nothing is created twice.
	const services = makeServices();
	const first = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR,
		log: false,
	});
	const orgId = first.orgId;
	const ordersAfterFirst = services.pos.listOrders(
		orgId,
		{},
		{ page: 1, pageSize: 1 },
	).total;
	assert.ok(ordersAfterFirst > 50);

	// Close every open seed shift: the next run opens a fresh one.
	const openShifts = services.pos.listShifts(
		orgId,
		{ status: "open" },
		{ page: 1, pageSize: 200 },
	).items;
	assert.ok(openShifts.length > 0);
	for (const shift of openShifts) {
		services.pos.closeShift(orgId, shift.id, {});
	}

	// Simulate the other-profile payload under one seed key: mutate
	// the stored basket so it no longer matches what this profile
	// generates for that clientOrderId.
	const dataset = generateSeedDataset("small", ANCHOR);
	const posOrder = dataset.orders.find((order) => order.channel === "pos");
	assert.ok(posOrder);
	const stored = services.pos.findOrderByClientOrderId(orgId, posOrder.key);
	assert.ok(stored);
	const storedLine = stored.lines[0];
	assert.ok(storedLine);
	storedLine.quantity += 7;
	const conflictCreatedAt = stored.createdAt;
	const conflictQuantity = storedLine.quantity;

	// Re-run 8 days later (auto-seed refresh window): re-dates the
	// matching orders, skips the conflict, creates no POS orders.
	const second = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR + 8 * DAY_MS,
		log: false,
	});
	assert.equal(second.created.richPosOrders ?? 0, 0);
	assert.equal(second.created.posOrders ?? 0, 0);
	assert.equal(
		second.countsByState?.richPosOrderConflicts?.[
			"skipped-different-payload"
		],
		1,
	);
	assert.equal(
		services.pos.listOrders(orgId, {}, { page: 1, pageSize: 1 }).total,
		ordersAfterFirst,
	);
	// The conflicting order is untouched: same basket, not re-dated.
	const after = services.pos.findOrderByClientOrderId(orgId, posOrder.key);
	assert.ok(after);
	assert.equal(after.lines[0]?.quantity, conflictQuantity);
	assert.equal(after.createdAt, conflictCreatedAt);

	// Third run, same conditions: still no error, still no dupes.
	const third = await seedDemoData(services, LEGACY_DATA, {
		profile: "small",
		anchorMs: ANCHOR + 8 * DAY_MS,
		log: false,
	});
	assert.equal(third.created.richPosOrders ?? 0, 0);
	assert.equal(
		services.pos.listOrders(orgId, {}, { page: 1, pageSize: 1 }).total,
		ordersAfterFirst,
	);
});
