import assert from "node:assert/strict";
import test from "node:test";
import {
	matchesSearch,
	normalizeSearchText,
	searchTextSqlExpression,
} from "../../packages/backend-platform/src/text-normalize";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service";
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store";

const TENANT = "11111111-1111-4111-8111-111111111111";

test("normalizeSearchText: trim, collapse whitespace, lowercase, strip diacritics and punctuation", () => {
	assert.equal(normalizeSearchText("  Điện   THOẠI  "), "dien thoai");
	assert.equal(
		normalizeSearchText("ĐIỆN-THOẠI_di.động!"),
		"dien thoai di dong",
	);
	assert.equal(normalizeSearchText("\tCà   phê\nsữa "), "ca phe sua");
	assert.equal(normalizeSearchText("Đắk Lắk"), "dak lak");
	assert.equal(normalizeSearchText(""), "");
	assert.equal(normalizeSearchText("   "), "");
	assert.equal(normalizeSearchText(null), "");
	assert.equal(normalizeSearchText(undefined), "");
	assert.equal(normalizeSearchText({}), "");
	assert.equal(normalizeSearchText(123), "123");
});

test("matchesSearch: diacritic/whitespace/case variants match, blank query matches all", () => {
	assert.equal(matchesSearch("  dien   thoai ", "Điện thoại"), true);
	assert.equal(matchesSearch("ĐIỆN THOẠI", "dien thoai"), true);
	assert.equal(matchesSearch("dien-thoai", "Điện thoại"), true);
	assert.equal(matchesSearch("0901 234 567", "0901234567"), true);
	assert.equal(matchesSearch("", "anything"), true);
	assert.equal(matchesSearch(undefined, "anything"), true);
	assert.equal(matchesSearch("   ", "anything"), true);
	assert.equal(matchesSearch("may tinh", "Điện thoại"), false);
	assert.equal(matchesSearch("dien", null, undefined, "Điện thoại"), true);
});

test("searchTextSqlExpression mirrors normalization and rejects unsafe columns", () => {
	const expr = searchTextSqlExpression("name");
	assert.match(expr, /translate\(coalesce\(name, ''\)/);
	assert.match(expr, /regexp_replace\(lower\(/);
	assert.throws(() => searchTextSqlExpression("name; DROP TABLE x"), Error);
	assert.throws(() => searchTextSqlExpression("1name"), Error);
});

test("catalog search: '  dien   thoai ' finds 'Điện thoại' (list + faceted)", async () => {
	const repo = new InMemoryProductRepository();
	const products = new ManageProducts(repo);
	await products.create(TENANT, {
		sku: "DT-001",
		name: "Điện thoại thông minh",
	});
	await products.create(TENANT, { sku: "MT-001", name: "Máy tính bảng" });

	for (const q of ["  dien   thoai ", "ĐIỆN THOẠI", "dien-thoai"]) {
		const listed = await repo.list(TENANT, { search: q });
		assert.equal(listed.total, 1, q);
		assert.equal(listed.items[0]?.sku, "DT-001");
		const faceted = await products.facetedSearch(TENANT, { q });
		assert.ok(
			faceted.items.every((item) => item.sku === "DT-001"),
			q,
		);
	}
	const none = await repo.list(TENANT, { search: "  tu   lanh " });
	assert.equal(none.total, 0);
});

test("CRM search: name/phone match without diacritics or exact spacing", () => {
	const crm = new CustomerCrmService(new InMemoryCustomerStore());
	crm.createCustomer(TENANT, {
		type: "individual",
		name: "Nguyễn Văn Điện",
		phone: "0901234567",
	});
	crm.createCustomer(TENANT, { type: "individual", name: "Trần Thị Hoa" });

	assert.equal(
		crm.listCustomers(TENANT, { search: "  nguyen   van dien " }).total,
		1,
	);
	assert.equal(
		crm.listCustomers(TENANT, { search: "NGUYỄN VĂN ĐIỆN" }).total,
		1,
	);
	assert.equal(
		crm.listCustomers(TENANT, { search: "0901 234 567" }).total,
		1,
	);
	assert.equal(crm.listCustomers(TENANT, { search: "pham" }).total, 0);
});

test("POS search: order lines match by product name without diacritics", () => {
	const store = new InMemoryPosStore();
	store.insertOrder({
		id: "order-1",
		tenantId: TENANT,
		shiftId: "shift-1",
		customerId: "customer-1",
		warehouseId: "warehouse-1",
		lines: [
			{
				sku: "DT-001",
				name: "Điện thoại thông minh",
				quantity: 1,
				unitPrice: 1_000_000,
				discountAmount: 0,
				lineTotal: 1_000_000,
			},
		],
		subtotal: 1_000_000,
		discountTotal: 0,
		vatRate: 0.1,
		vatAmount: 100_000,
		total: 1_100_000,
		paymentMethod: "cash",
		status: "completed",
		correlationId: "corr-1",
		createdAt: 1,
	});
	const pos = new PosSalesService(store);
	assert.equal(
		pos.listOrders(TENANT, { search: "  dien   thoai " }).total,
		1,
	);
	assert.equal(pos.listOrders(TENANT, { search: "ĐIỆN-THOẠI" }).total, 1);
	assert.equal(pos.listOrders(TENANT, { search: "may tinh" }).total, 0);
});

test("inventory search: balances/movements/lots match SKU spacing/case variants; exact sku filter stays exact", () => {
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{},
	);
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Kho chính",
	});
	inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "DT-001",
		quantity: 5,
	});
	inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "MT-001",
		quantity: 3,
	});

	assert.equal(
		inventory.listBalances(TENANT, { search: " dt 001 " }).total,
		1,
	);
	assert.equal(inventory.listBalances(TENANT, { search: "DT-001" }).total, 1);
	assert.equal(
		inventory.listMovements(TENANT, { search: " dt   001 " }).total,
		1,
	);
	assert.equal(inventory.listLots(TENANT, { search: "dt 001" }).length, 0);
	// Exact SKU filter keeps its exact normalized-SKU rule.
	assert.equal(inventory.listBalances(TENANT, { sku: "dt-001" }).total, 1);
	assert.equal(inventory.listBalances(TENANT, { sku: "DT" }).total, 0);
});

test("HRM search: employee name matches without diacritics/extra spacing", () => {
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {} as never);
	const department = hrm.createDepartment(TENANT, {
		code: "ENG",
		name: "Kỹ thuật",
	});
	hrm.createEmployee(TENANT, {
		code: "NV-001",
		fullName: "Đặng Thu Hằng",
		departmentId: department.id,
	});
	hrm.createEmployee(TENANT, {
		code: "NV-002",
		fullName: "Phạm Văn Nam",
		departmentId: department.id,
	});

	assert.equal(
		hrm.listEmployees(TENANT, { search: "  dang   thu hang " }).total,
		1,
	);
	assert.equal(
		hrm.listEmployees(TENANT, { search: "ĐẶNG THU HẰNG" }).total,
		1,
	);
	assert.equal(hrm.listEmployees(TENANT, { search: "nguyen" }).total, 0);
});

test("CMS search: entry title matches without diacritics/extra spacing", () => {
	const cms = new ContentCmsService(new InMemoryContentCmsStore(), {});
	cms.createContentType(TENANT, {
		code: "bai-viet",
		name: "Bài viết",
		fields: [
			{ key: "tom-tat", label: "Tóm tắt", type: "text", required: true },
		],
	});
	cms.createEntry(TENANT, {
		typeCode: "bai-viet",
		slug: "dien-thoai-moi",
		title: "Điện thoại mới ra mắt",
		fields: { "tom-tat": "Tóm tắt" },
	});
	cms.createEntry(TENANT, {
		typeCode: "bai-viet",
		slug: "tin-khac",
		title: "Tin khác",
		fields: { "tom-tat": "Tóm tắt" },
	});

	assert.equal(
		cms.listEntries(TENANT, { search: "  dien   thoai " }).total,
		1,
	);
	assert.equal(
		cms.listEntries(TENANT, { search: "ĐIỆN THOẠI MỚI" }).total,
		1,
	);
	assert.equal(cms.listEntries(TENANT, { search: "may tinh" }).total, 0);
});
