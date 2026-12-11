import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { paginate, parsePageQuery } from "../../packages/backend-platform/src/api-standard";
import { TenantStatusRegistry } from "../../packages/backend-platform/src/tenant";
import {
	flushPersistentStores,
	initializePersistentStores,
	registerPersistentStore,
	resetPersistentStoreRegistry,
	restoreStoreState,
	serializeStoreState,
} from "../../packages/backend-platform/src/persistence/store-snapshots";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import type { ProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/product-repository";
import type {
	ProductRecord,
	ProductVariant,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/domain/product";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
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
	seedDemoData,
	type SeedData,
	type SeedServices,
} from "../../apps/api/src/seed/seed-demo-data";

// ── Snapshot serialization ────────────────────────────────────────────────

class FakeStore {
	byTenant = new Map<string, { id: string; tags: Set<string>; at: Date }[]>();
	nested = new Map<string, Map<string, Set<number>>>();
	locked = new Map<string, Set<string>>();
	plain = { name: "x", missing: undefined, count: 3 };
	list = [1, "two", null, { deep: [true] }];
	handlers = new Map<string, (() => void)[]>();
	sink = new (class {
		notify(): string {
			return "kept";
		}
	})();
}

test("snapshot round-trip: nested Map/Set/Date/undefined survive, wiring is left untouched", () => {
	const store = new FakeStore();
	store.byTenant.set("org-1", [
		{ id: "a", tags: new Set(["x", "y"]), at: new Date(1733500000000) },
	]);
	store.nested.set("org-1", new Map([["k", new Set([1, 2])]]));
	store.locked.set("org-1", new Set(["2026-01"]));
	store.handlers.set("pos.order-completed", [() => undefined]);
	const sinkBefore = store.sink;

	// JSON round-trip simulates the JSONB column.
	const state = JSON.parse(JSON.stringify(serializeStoreState(store)));
	assert.equal("handlers" in state, false);
	assert.equal("sink" in state, false);

	const restored = new FakeStore();
	restored.handlers.set("existing", [() => undefined]);
	restoreStoreState(restored, state);
	assert.deepEqual(restored.byTenant.get("org-1")?.[0]?.tags, new Set(["x", "y"]));
	assert.equal(
		restored.byTenant.get("org-1")?.[0]?.at.getTime(),
		1733500000000,
	);
	assert.deepEqual(
		restored.nested.get("org-1")?.get("k"),
		new Set([1, 2]),
	);
	assert.deepEqual(restored.locked.get("org-1"), new Set(["2026-01"]));
	assert.equal(restored.plain.missing, undefined);
	assert.deepEqual(restored.list, [1, "two", null, { deep: [true] }]);
	// Wiring registered before hydrate is not clobbered.
	assert.equal(restored.handlers.has("existing"), true);
	assert.equal(typeof restored.sink.notify, "function");
	assert.notEqual(restored.sink, sinkBefore);
});

test("registry: hydrate from DB rows, flush only changed stores (hash-diff)", async () => {
	resetPersistentStoreRegistry();
	const rows = new Map<string, Record<string, unknown>>();
	const fakeDb = {
		async query(sql: string, params?: unknown[]): Promise<unknown> {
			if (sql.startsWith("CREATE TABLE")) return [];
			if (sql.startsWith("SELECT")) {
				return [...rows.entries()].map(([name, state]) => ({
					name,
					state,
				}));
			}
			if (sql.startsWith("INSERT")) {
				rows.set(params?.[0] as string, JSON.parse(params?.[1] as string));
				return [];
			}
			throw new Error(`unexpected SQL: ${sql}`);
		},
	};

	const storeA = registerPersistentStore("test:StoreA", new FakeStore());
	storeA.byTenant.set("org-1", [
		{ id: "seeded", tags: new Set(), at: new Date(0) },
	]);
	const first = await initializePersistentStores(fakeDb, {
		flushIntervalMs: 0,
	});
	assert.equal(first.registered, 1);
	assert.equal(first.hydrated, 0);
	// No mutation since hydrate: nothing to write.
	assert.equal(await flushPersistentStores(fakeDb), 0);
	storeA.locked.set("org-1", new Set(["2026-02"]));
	assert.equal(await flushPersistentStores(fakeDb), 1);
	assert.equal(await flushPersistentStores(fakeDb), 0);

	// Simulate an API restart: fresh instance, same snapshot row.
	resetPersistentStoreRegistry();
	const storeB = registerPersistentStore("test:StoreA", new FakeStore());
	const second = await initializePersistentStores(fakeDb, {
		flushIntervalMs: 0,
	});
	assert.equal(second.hydrated, 1);
	assert.equal(storeB.byTenant.get("org-1")?.[0]?.id, "seeded");
	assert.deepEqual(storeB.locked.get("org-1"), new Set(["2026-02"]));
	resetPersistentStoreRegistry();
});

// ── Seeder idempotency ────────────────────────────────────────────────────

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
			variants.set(record.id, record);
			return record;
		},
		async updateVariant(record) {
			variants.set(record.id, record);
			return record;
		},
	};
	return new ManageProducts(repo);
}

function makeSeedServices(): SeedServices {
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
		catalog: makeCatalog(),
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
		omnichannel: new OmnichannelService(new InMemoryOmnichannelStore(), {
			audit,
			outbox,
			inventory,
			accounting,
			crm,
		}),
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
	};
}

const SEED_DATA: SeedData = {
	company: {
		group: { legalName: "MER Demo Group", taxCode: "0300000000" },
		companies: [
			{ id: "mer-hq", name: "MER HQ" },
			{ id: "mer-hcm", name: "MER HCM", parentId: "mer-hq" },
		],
	},
	products: [
		{
			id: "iphone-17",
			name: "iPhone 17",
			brandId: "apple",
			categoryId: "dien-thoai",
			variants: [
				{ sku: "IPHONE17-256G-DEN", price: 24990000, storage: "256GB" },
			],
		},
	],
	inventory: {
		warehouses: [{ id: "wh-hcm-q1", name: "Cửa hàng Quận 1" }],
		balances: [{ sku: "IPHONE17-256G-DEN", warehouseId: "wh-hcm-q1", onHand: 10 }],
	},
	customers: [
		{
			id: "cus-001",
			fullName: "Nguyễn Văn An",
			phone: "0901000001",
			email: "an@example.vn",
		},
	],
	employees: {
		departments: [{ id: "dept-sales", name: "Bán hàng" }],
		positions: [
			{ id: "pos-sales", title: "Nhân viên bán hàng", departmentId: "dept-sales" },
		],
		employees: [
			{
				employeeCode: "NV001",
				fullName: "Trần Thị Bích",
				departmentId: "dept-sales",
				positionId: "pos-sales",
				startDate: "2024-01-15",
			},
		],
	},
	orders: [
		{
			id: "ord-1",
			channel: "pos",
			customerId: "cus-001",
			storeId: "wh-hcm-q1",
			payment: { method: "card" },
			items: [{ sku: "IPHONE17-256G-DEN", qty: 1, unitPrice: 24990000 }],
		},
		{
			id: "ord-2",
			channel: "web",
			customerId: "cus-001",
			payment: { method: "cod" },
			items: [{ sku: "IPHONE17-256G-DEN", qty: 2, unitPrice: 24990000 }],
		},
	],
};

test("seeder: seeds demo org through domain services and is idempotent on re-run", async () => {
	const services = makeSeedServices();
	const first = await seedDemoData(services, SEED_DATA, { log: false });
	assert.equal(first.created.org, 1);
	assert.equal(first.created.companies, 2);
	assert.equal(first.created.products, 1);
	assert.equal(first.created.variants, 1);
	assert.equal(first.created.warehouses, 1);
	assert.equal(first.created.balances, 1);
	assert.equal(first.created.customers, 1);
	assert.equal(first.created.employees, 1);
	assert.equal(first.created.posOrders, 1);
	assert.equal(first.created.omnichannelOrders, 1);
	assert.equal(first.created.reportDefinitions, 4);
	assert.equal(first.created.kpiDefinitions, 4);
	assert.equal(first.created.alertRules, 1);
	// Dashboard feeds return real rows computed from seeded data.
	assert.equal(services.bi.listKpis(first.orgId).length, 4);
	assert.ok(
		services.reporting
			.getMetrics(first.orgId)
			.some((metric) => metric.metric === "sales.total" && metric.value > 0),
	);

	const orgId = first.orgId;
	const warehouse = services.inventory.listWarehouses(orgId)[0];
	assert.ok(warehouse);
	// 10 received - 1 POS sale - 2 web import reservation/sale.
	const balanceAfterFirst = services.inventory.getBalance(
		orgId,
		warehouse.id,
		"IPHONE17-256G-DEN",
	);

	const second = await seedDemoData(services, SEED_DATA, { log: false });
	assert.equal(second.orgId, orgId);
	assert.deepEqual(second.created, {});
	assert.equal(services.pos.listOrders(orgId).total, 1);
	assert.equal(
		services.crm.listCustomers(orgId, {}, { page: 1, pageSize: 50 }).total,
		1,
	);
	assert.equal(
		services.hrm.listEmployees(orgId, {}, { page: 1, pageSize: 50 }).total,
		1,
	);
	const balanceAfterSecond = services.inventory.getBalance(
		orgId,
		warehouse.id,
		"IPHONE17-256G-DEN",
	);
	assert.equal(balanceAfterSecond.onHand, balanceAfterFirst.onHand);
	assert.equal(balanceAfterSecond.reserved, balanceAfterFirst.reserved);
});

test("seeder: tops up seed stock instead of aborting when opening stock was already consumed", async () => {
	// Regression (production 2026-12-11): re-seeding an org whose
	// opening stock had been consumed by earlier runs died with
	// INSUFFICIENT_STOCK on the first seeded POS order. With zero
	// opening balance the seeder must receive the deficit as a
	// top-up movement and still create the seeded orders.
	const services = makeSeedServices();
	const depleted: SeedData = {
		...SEED_DATA,
		inventory: {
			...SEED_DATA.inventory,
			balances: [
				{ sku: "IPHONE17-256G-DEN", warehouseId: "wh-hcm-q1", onHand: 0 },
			],
		},
	};
	const summary = await seedDemoData(services, depleted, { log: false });
	assert.equal(summary.created.posOrders, 1);
	assert.equal(summary.created.omnichannelOrders, 1);
	assert.ok((summary.created.stockTopUps ?? 0) >= 1);
	const warehouse = services.inventory.listWarehouses(summary.orgId)[0];
	assert.ok(warehouse);
	const balance = services.inventory.getBalance(
		summary.orgId,
		warehouse.id,
		"IPHONE17-256G-DEN",
	);
	assert.ok(balance.available >= 0);
	// Re-run stays idempotent: orders dedupe, no further top-ups.
	const second = await seedDemoData(services, depleted, { log: false });
	assert.equal(second.created.stockTopUps, undefined);
	assert.equal(second.created.posOrders, undefined);
});
