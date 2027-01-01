import assert from "node:assert/strict";
import test from "node:test";
import {
	AuditStore,
	verifyAuditChain,
} from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CommercePromotionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions.service";
import { InMemoryCommercePromotionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions-store";
import { CommerceShippingTaxService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax.service";
import { InMemoryCommerceShippingTaxStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FnbKitchenService } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen.service";
import { InMemoryFnbKitchenStore } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen-store";
import { CafeOperationsRepository } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/infrastructure/cafe-operations-repository";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { MultiCompanyService } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company.service";
import { InMemoryMultiCompanyStore } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ACTOR = { actorId: "staff-1" };

function event(audit: AuditStore, action: string) {
	const found = audit.query(TENANT, { action }, { pageSize: 200 }).items[0];
	assert.ok(found, `audit event ${action} exists`);
	return found;
}

test("promotions: coupon/promotion/flash-sale before-after incl. redeem, claim, release, delete", () => {
	const audit = new AuditStore();
	const promo = new CommercePromotionsService(
		new InMemoryCommercePromotionsStore(),
		{ audit },
	);
	const coupon = promo.createCoupon(
		TENANT,
		{ code: "SALE10", discountType: "percent", discountValue: 10 },
		ACTOR,
	);
	promo.updateCoupon(TENANT, coupon.id, { discountValue: 20 }, ACTOR);
	const updated = event(audit, "commerce-promotions.coupon-updated");
	assert.equal(updated.actorId, "staff-1");
	assert.equal(updated.module, "commerce-promotions");
	assert.equal(updated.before?.discountValue, 10);
	assert.equal(updated.after?.discountValue, 20);
	assert.ok(
		updated.changes.some(
			(c) => c.field === "discountValue" && c.from === 10 && c.to === 20,
		),
	);

	promo.redeemCoupon(
		TENANT,
		{
			code: "SALE10",
			orderId: "order-1",
			customerKey: "cust-1",
			subtotalVnd: 1_000_000,
		},
		ACTOR,
	);
	const redeemed = event(audit, "commerce-promotions.coupon-redeemed");
	assert.equal(redeemed.before?.usedCount, 0);
	assert.equal(redeemed.after?.usedCount, 1);
	assert.equal(redeemed.after?.discountVnd, 200_000);

	const spare = promo.createCoupon(
		TENANT,
		{ code: "SPARE", discountType: "fixed", discountValue: 50_000 },
		ACTOR,
	);
	promo.deleteCoupon(TENANT, spare.id, ACTOR);
	const deleted = event(audit, "commerce-promotions.coupon-deleted");
	assert.equal(deleted.before?.code, "SPARE");
	assert.equal(deleted.after?.deleted, true);

	const promotion = promo.createPromotion(
		TENANT,
		{ name: "Free ship", kind: "free-shipping", minSubtotalVnd: 500_000 },
		ACTOR,
	);
	promo.updatePromotion(
		TENANT,
		promotion.id,
		{ minSubtotalVnd: 300_000, active: false },
		ACTOR,
	);
	const promoUpdated = event(audit, "commerce-promotions.promotion-updated");
	assert.equal(promoUpdated.before?.minSubtotalVnd, 500_000);
	assert.equal(promoUpdated.after?.minSubtotalVnd, 300_000);
	assert.equal(promoUpdated.before?.active, true);
	assert.equal(promoUpdated.after?.active, false);

	const flash = promo.createFlashSale(
		TENANT,
		{ productId: "prod-1", salePriceVnd: 900_000, quantityLimit: 5 },
		ACTOR,
	);
	promo.claimFlashSale(
		TENANT,
		flash.id,
		{ orderId: "order-2", quantity: 2 },
		ACTOR,
	);
	const claimed = event(audit, "commerce-promotions.flash-sale-claimed");
	assert.equal(claimed.before?.soldCount, 0);
	assert.equal(claimed.after?.soldCount, 2);
	promo.releaseFlashSaleClaim(
		TENANT,
		flash.id,
		{ orderId: "order-2" },
		ACTOR,
	);
	const released = event(
		audit,
		"commerce-promotions.flash-sale-claim-released",
	);
	assert.equal(released.before?.soldCount, 2);
	assert.equal(released.after?.soldCount, 0);

	// Tenant isolation + append-only hash chain intact.
	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
	const all = audit.query(TENANT, {}, { pageSize: 200 }).items;
	assert.equal(verifyAuditChain([...all].reverse()), true);
});

test("shipping-tax: zone/method/tax-class update and delete carry before/after", () => {
	const audit = new AuditStore();
	const shipping = new CommerceShippingTaxService(
		new InMemoryCommerceShippingTaxStore(),
		{ audit },
	);
	const zone = shipping.createZone(
		TENANT,
		{ name: "Miền Nam", provinces: ["TP. Hồ Chí Minh"] },
		ACTOR,
	);
	shipping.updateZone(
		TENANT,
		zone.id,
		{ provinces: ["TP. Hồ Chí Minh", "Đồng Nai"] },
		ACTOR,
	);
	const zoneUpdated = event(audit, "commerce-shipping-tax.zone-updated");
	assert.deepEqual(zoneUpdated.before?.provinces, ["TP. Hồ Chí Minh"]);
	assert.deepEqual(zoneUpdated.after?.provinces, [
		"TP. Hồ Chí Minh",
		"Đồng Nai",
	]);

	const method = shipping.createMethod(
		TENANT,
		{
			zoneId: zone.id,
			name: "Tiêu chuẩn",
			kind: "flat",
			baseFeeVnd: 30_000,
			freeAboveVnd: 500_000,
		},
		ACTOR,
	);
	shipping.updateMethod(
		TENANT,
		method.id,
		{ baseFeeVnd: 25_000, freeAboveVnd: null },
		ACTOR,
	);
	const methodUpdated = event(audit, "commerce-shipping-tax.method-updated");
	assert.equal(methodUpdated.before?.baseFeeVnd, 30_000);
	assert.equal(methodUpdated.after?.baseFeeVnd, 25_000);
	assert.equal(methodUpdated.before?.freeAboveVnd, 500_000);
	assert.equal(methodUpdated.after?.freeAboveVnd, null);
	shipping.deleteMethod(TENANT, method.id, ACTOR);
	const methodDeleted = event(audit, "commerce-shipping-tax.method-deleted");
	assert.equal(methodDeleted.before?.baseFeeVnd, 25_000);
	assert.equal(methodDeleted.after?.deleted, true);

	const tax = shipping.createTaxClass(
		TENANT,
		{ name: "VAT", ratePercent: 10 },
		ACTOR,
	);
	shipping.updateTaxClass(TENANT, tax.id, { ratePercent: 8 }, ACTOR);
	const taxUpdated = event(audit, "commerce-shipping-tax.tax-class-updated");
	assert.equal(taxUpdated.before?.ratePercent, 10);
	assert.equal(taxUpdated.after?.ratePercent, 8);
	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
});

test("multi-company: company update is audited with before/after, intercompany recorded", () => {
	const audit = new AuditStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
	});
	const companies = new MultiCompanyService(new InMemoryMultiCompanyStore(), {
		audit,
		accounting,
	});
	const parent = companies.registerCompany(
		TENANT,
		{ code: "MER-HQ", name: "MER Holdings" },
		ACTOR,
	);
	const sub = companies.registerCompany(
		TENANT,
		{ code: "MER-HCM", name: "MER Ho Chi Minh" },
		ACTOR,
	);
	companies.updateCompany(
		TENANT,
		sub.id,
		{
			parentCompanyId: parent.id,
			status: "inactive",
			taxCode: "0312345678",
		},
		ACTOR,
	);
	const updated = event(audit, "multi-company.company-updated");
	assert.equal(updated.actorId, "staff-1");
	assert.equal(updated.module, "multi-company");
	assert.equal(updated.before?.status, "active");
	assert.equal(updated.after?.status, "inactive");
	assert.equal(updated.before?.ownerId, null);
	assert.equal(updated.after?.ownerId, parent.id);

	companies.recordIntercompanyTransaction(
		TENANT,
		{
			fromCompanyId: parent.id,
			toCompanyId: sub.id,
			type: "loan",
			amount: 100_000_000,
			reference: "LOAN-1",
		},
		ACTOR,
	);
	const recorded = event(audit, "multi-company.intercompany-recorded");
	assert.equal(recorded.after?.amount, 100_000_000);
	assert.equal(recorded.after?.reference, "LOAN-1");
	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
});

test("fnb-kitchen: recipe/table/order/ticket transitions carry before/after", () => {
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
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const fnb = new FnbKitchenService(new InMemoryFnbKitchenStore(), {
		audit,
		outbox,
		pos,
		inventory,
		accounting,
		crm,
	});
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	const area = fnb.createArea(TENANT, { name: "Terrace" }, ACTOR);
	const table = fnb.createTable(
		TENANT,
		{ areaId: area.id, code: "T1", seats: 4 },
		ACTOR,
	);
	fnb.upsertRecipe(
		TENANT,
		{
			dishSku: "PHO",
			station: "kitchen",
			ingredients: [{ sku: "BEEF", quantity: 1, unitCost: 30_000 }],
		},
		ACTOR,
	);
	fnb.upsertRecipe(
		TENANT,
		{
			dishSku: "PHO",
			station: "grill",
			ingredients: [{ sku: "BEEF", quantity: 2, unitCost: 30_000 }],
		},
		ACTOR,
	);
	const recipe = event(audit, "fnb-kitchen.recipe-upserted");
	assert.equal(recipe.before?.station, "kitchen");
	assert.equal(recipe.after?.station, "grill");
	assert.deepEqual(
		(recipe.before?.ingredients as { quantity: number }[])[0]?.quantity,
		1,
	);
	assert.deepEqual(
		(recipe.after?.ingredients as { quantity: number }[])[0]?.quantity,
		2,
	);

	const shift = pos.openShift(TENANT, {
		cashierId: "cashier-1",
		openingCash: 1_000_000,
	});
	const order = fnb.openOrder(
		TENANT,
		{
			tableId: table.id,
			shiftId: shift.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "PHO", quantity: 1, unitPrice: 50_000 }],
			paymentMethod: "cash",
		},
		ACTOR,
	);
	const opened = event(audit, "fnb-kitchen.order-opened");
	assert.equal(opened.before?.tableStatus, "free");
	assert.equal(opened.after?.tableStatus, "occupied");

	const ticketId = order.ticketIds[0]!;
	fnb.startTicket(TENANT, ticketId, ACTOR);
	const started = event(audit, "fnb-kitchen.ticket-started");
	assert.equal(started.before?.status, "queued");
	assert.equal(started.after?.status, "cooking");
	fnb.cancelTicket(TENANT, ticketId, ACTOR);
	const cancelled = event(audit, "fnb-kitchen.ticket-cancelled");
	assert.equal(cancelled.before?.status, "cooking");
	assert.equal(cancelled.after?.status, "cancelled");

	fnb.closeTable(TENANT, table.id, ACTOR);
	const closed = event(audit, "fnb-kitchen.table-closed");
	assert.equal(closed.before?.status, "occupied");
	assert.equal(closed.after?.status, "free");
	assert.equal(closed.before?.orderStatus, "open");
	assert.equal(closed.after?.orderStatus, "closed");
	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
});

test("cafe repository: ingredient/bank/shift before-after, bank account masked to last-4", async () => {
	const audit = new AuditStore();
	let ingredient: Record<string, unknown> | undefined;
	let bank: Record<string, unknown> | undefined;
	let shift: Record<string, unknown> | undefined;
	const db = {
		async query(sql: string, params: unknown[] = []) {
			if (sql.includes("FROM cafe_ingredients")) {
				return ingredient ? [ingredient] : [];
			}
			if (sql.includes("INSERT INTO cafe_ingredients")) {
				ingredient = {
					id: "ing-1",
					tenant_id: params[0],
					code: params[1],
					name: params[2],
					unit: params[3],
					stock_quantity: ingredient?.stock_quantity ?? params[4],
					min_stock: params[5],
					unit_cost_vnd: params[6],
					supplier_name: params[7],
				};
				return [ingredient];
			}
			if (sql.includes("FROM cafe_bank_settings")) {
				return bank ? [bank] : [];
			}
			if (sql.includes("INSERT INTO cafe_bank_settings")) {
				bank = {
					tenant_id: params[0],
					bank_bin: params[1],
					account_number: params[2],
					account_name: params[3],
				};
				return [bank];
			}
			if (sql.includes("INSERT INTO cafe_shifts")) {
				shift = {
					id: "shift-1",
					tenant_id: params[0],
					code: params[1],
					opened_by: params[2],
					opening_cash_vnd: params[3],
					status: "open",
				};
				return [shift];
			}
			if (sql.includes("UPDATE cafe_shifts")) {
				shift = {
					...shift,
					status: "closed",
					revenue_vnd: 500_000,
					cash_revenue_vnd: 500_000,
					transfer_revenue_vnd: 0,
					order_count: 3,
					expected_cash_vnd: 1_500_000,
					actual_cash_vnd: params[2],
					cash_difference_vnd: Number(params[2]) - 1_500_000,
				};
				return [shift];
			}
			if (sql.includes("FROM cafe_shifts")) {
				return shift ? [shift] : [];
			}
			if (sql.includes("INSERT INTO cafe_cashbook")) {
				return [
					{
						id: "cb-1",
						code: params[1],
						amount_vnd: params[2],
						method: params[3],
						order_code: params[4],
						payment_code: params[5],
					},
				];
			}
			return [];
		},
	};
	const cafe = new CafeOperationsRepository(db, audit);

	await cafe.upsertIngredient(
		TENANT,
		{ code: "MILK", name: "Sữa", unit: "ml", unitCostVnd: 20 },
		ACTOR,
	);
	await cafe.upsertIngredient(
		TENANT,
		{ code: "MILK", name: "Sữa tươi", unit: "ml", unitCostVnd: 25 },
		ACTOR,
	);
	const ingredientUpdated = event(audit, "cafe.ingredient-updated");
	assert.equal(ingredientUpdated.before?.unitCostVnd, 20);
	assert.equal(ingredientUpdated.after?.unitCostVnd, 25);
	assert.equal(ingredientUpdated.before?.name, "Sữa");
	assert.equal(ingredientUpdated.after?.name, "Sữa tươi");

	await cafe.saveBankSettings(
		TENANT,
		{
			bankBin: "970436",
			accountNumber: "0123456789",
			accountName: "MER TEAM",
		},
		ACTOR,
	);
	await cafe.saveBankSettings(
		TENANT,
		{
			bankBin: "970436",
			accountNumber: "9876543210",
			accountName: "MER TEAM",
		},
		ACTOR,
	);
	const bankSaved = event(audit, "cafe.bank-settings-saved");
	assert.equal(bankSaved.before?.bankLast4, "6789");
	assert.equal(bankSaved.after?.bankLast4, "3210");
	assert.ok(
		!JSON.stringify(bankSaved).includes("0123456789"),
		"full bank account number never reaches the trail",
	);
	assert.ok(!JSON.stringify(bankSaved).includes("9876543210"));

	await cafe.openShift(
		TENANT,
		{ code: "CA1", openedBy: "staff-1", openingCashVnd: 1_000_000 },
		ACTOR,
	);
	await cafe.recordCashbookIncome(
		TENANT,
		{
			code: "CB1",
			amountVnd: 500_000,
			method: "cash",
			orderCode: "ORD1",
			paymentCode: "PAY1",
		},
		ACTOR,
	);
	const cashbook = event(audit, "cafe.cashbook-income-recorded");
	assert.equal(cashbook.after?.amountVnd, 500_000);
	assert.equal(cashbook.after?.refCode, "PAY1");

	await cafe.closeShift(TENANT, "CA1", 1_480_000, ACTOR);
	const shiftClosed = event(audit, "cafe.shift-closed");
	assert.equal(shiftClosed.before?.status, "open");
	assert.equal(shiftClosed.after?.status, "closed");
	assert.equal(shiftClosed.after?.cashDifferenceVnd, -20_000);
	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
});
