import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CommerceCartService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart.service";
import { InMemoryCommerceCartStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart-store";
import { CommerceCheckoutService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout.service";
import { InMemoryCommerceCheckoutStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout-store";
import { CommerceOrdersService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { InMemoryCommerceOrdersStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders-store";
import { CommercePromotionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions.service";
import { InMemoryCommercePromotionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions-store";
import { CommerceTransactionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions.service";
import { InMemoryCommerceTransactionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions-store";
import { BarcodeLabelService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/barcode-label.service";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { InMemoryLabelStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/label-store";

/**
 * Muse 006 work 004: cart/checkout/catalog-inventory mutations that
 * previously relied on the generic interceptor entry (after-only)
 * now emit service-level audit with module + before/after.
 * growth-ai already audits through core.audit (verified in scan).
 */

function events(store: AuditStore, tenant: string, action: string) {
	return store.query(tenant, { action }, { pageSize: 200 }).items;
}

const ITEM = {
	productId: "prod-1",
	sku: "SKU-1",
	name: "Chuột không dây",
	unitPriceVnd: 500_000,
	quantity: 2,
};

test("cart: quantity/remove/clear/coupon audit before/after, no access token", async () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const carts = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
	});
	const cart = await carts.createCart(tenant, { items: [ITEM] });
	const lineId = cart.items[0]!.id;
	const opts = { accessToken: cart.accessToken };

	carts.updateItemQuantity(tenant, cart.id, lineId, 3, opts);
	const qty = events(audit, tenant, "commerce-cart.item-quantity-updated")[0]!;
	assert.equal(qty.module, "commerce-cart");
	assert.equal(qty.before?.quantity, 2);
	assert.equal(qty.after?.quantity, 3);
	assert.equal(qty.after?.totalVnd, 1_500_000);

	carts.applyCoupon(
		tenant,
		cart.id,
		{ couponCode: "sale10", discountVnd: 100_000 },
		opts,
	);
	carts.removeCoupon(tenant, cart.id, opts);
	const removed = events(audit, tenant, "commerce-cart.coupon-removed")[0]!;
	assert.equal(removed.before?.couponCode, "SALE10");
	assert.equal(removed.after?.couponCode, null);

	carts.removeItem(tenant, cart.id, lineId, opts);
	assert.equal(
		events(audit, tenant, "commerce-cart.item-removed")[0]?.before?.quantity,
		3,
	);

	const cart2 = await carts.createCart(tenant, { items: [ITEM] });
	carts.clearCart(tenant, cart2.id, { accessToken: cart2.accessToken });
	const cleared = events(audit, tenant, "commerce-cart.cleared")[0]!;
	assert.equal(cleared.before?.itemCount, 2);
	assert.equal(cleared.after?.itemCount, 0);

	assert.ok(
		!JSON.stringify(audit.query(tenant, {}, { pageSize: 200 }).items).includes(
			cart.accessToken,
		),
		"cart access token never enters the trail",
	);
});

test("checkout: create-with-details audits created+updated, rejected update leaves no partial change", async () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const promotions = new CommercePromotionsService(
		new InMemoryCommercePromotionsStore(),
		{ audit },
	);
	const carts = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
		promotions,
	});
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{ audit, promotions },
	);
	const transactions = new CommerceTransactionsService(
		new InMemoryCommerceTransactionsStore(),
		{ audit, orders },
	);
	const checkout = new CommerceCheckoutService(
		new InMemoryCommerceCheckoutStore(),
		{ audit, carts, orders, transactions, promotions },
	);

	const session = await checkout.createSession(tenant, {
		items: [ITEM],
		customer: { name: "Nguyễn Văn An", phone: "0901234567" },
		shippingFeeVnd: 20_000,
		paymentMethod: "cod",
	});
	assert.equal(
		events(audit, tenant, "commerce-checkout.session-created").length,
		1,
	);
	const updated = events(
		audit,
		tenant,
		"commerce-checkout.session-updated",
	)[0]!;
	assert.equal(updated.module, "commerce-checkout");
	assert.equal(updated.before?.shippingFeeVnd, 0);
	assert.equal(updated.after?.shippingFeeVnd, 20_000);
	assert.ok(
		!JSON.stringify(updated).includes("0901234567"),
		"customer phone stays out",
	);

	assert.throws(() =>
		checkout.updateSession(
			tenant,
			session.id,
			{ shippingFeeVnd: 99_000, paymentMethod: "bogus" as never },
			{ accessToken: session.accessToken },
		),
	);
	assert.equal(
		checkout.getSession(tenant, session.id).shippingFeeVnd,
		20_000,
		"rejected update does not partially mutate the session",
	);
	assert.equal(
		events(audit, tenant, "commerce-checkout.session-updated").length,
		1,
		"rejected update emits no audit event",
	);

	checkout.cancelSession(tenant, session.id, {
		accessToken: session.accessToken,
	});
	const cancelled = events(
		audit,
		tenant,
		"commerce-checkout.session-cancelled",
	)[0]!;
	assert.equal(cancelled.before?.status, "open");
	assert.equal(cancelled.after?.status, "cancelled");
});

test("inventory/barcode: threshold, lot, expiry delete, template, barcode, print job audit", async () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit },
	);
	const labels = new BarcodeLabelService(new InMemoryLabelStore(), {
		audit,
	});
	const warehouse = inventory.createWarehouse(tenant, {
		code: "MAIN",
		name: "Kho chính",
	});
	inventory.receiveStock(tenant, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 10,
	});
	inventory.setLowStockThreshold(tenant, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		threshold: 3,
	});
	const threshold = events(
		audit,
		tenant,
		"inventory.low-stock-threshold-updated",
	)[0]!;
	assert.equal(threshold.module, "catalog-inventory");
	assert.equal(threshold.after?.lowStockThreshold, 3);

	const { lot } = inventory.receiveLotStock(tenant, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 5,
		lotCode: "LOT-1",
		expiryDate: Date.now() + 86_400_000 * 30,
	});
	assert.equal(
		events(audit, tenant, "inventory.lot-created")[0]?.objectId,
		lot.id,
	);

	inventory.setExpiryThreshold(tenant, {
		categoryId: "food",
		warningDays: 7,
	});
	inventory.deleteExpiryThreshold(tenant, "food");
	assert.equal(
		events(audit, tenant, "inventory.expiry-threshold-deleted")[0]?.before
			?.warningDays,
		7,
	);

	const template = labels.createTemplate(tenant, {
		name: "Tem 50x30",
		widthMm: 50,
		heightMm: 30,
	});
	labels.updateTemplate(tenant, template.id, { defaultCopies: 2 });
	const tplUpdated = events(
		audit,
		tenant,
		"inventory.label-template-updated",
	)[0]!;
	assert.equal(tplUpdated.before?.defaultCopies, 1);
	assert.equal(tplUpdated.after?.defaultCopies, 2);

	const assigned = labels.ensureBarcode(tenant, "SKU-1");
	assert.equal(
		events(audit, tenant, "inventory.barcode-assigned")[0]?.after?.ean13Last4,
		assigned.barcode.slice(-4),
	);
	labels.registerBarcode(tenant, "SKU-2", "8930000000017");
	assert.equal(
		events(audit, tenant, "inventory.barcode-registered").length,
		1,
	);
	const replaced = labels.replaceBarcode(tenant, "SKU-1", assigned.barcode);
	const replacedEvent = events(
		audit,
		tenant,
		"inventory.barcode-replaced",
	)[0]!;
	assert.equal(
		replacedEvent.before?.ean13Last4,
		assigned.barcode.slice(-4),
	);
	assert.equal(replacedEvent.after?.ean13Last4, replaced.barcode.slice(-4));

	const job = await labels.createPrintJob(tenant, {
		templateId: template.id,
		items: [{ sku: "SKU-1", copies: 2 }],
	});
	labels.markPrintJobPrinted(tenant, job.id);
	labels.markPrintJobPrinted(tenant, job.id);
	const printed = events(
		audit,
		tenant,
		"inventory.label-print-job-printed",
	);
	assert.equal(printed.length, 1, "idempotent re-print emits once");
	assert.equal(printed[0]?.before?.status, "queued");
	assert.equal(printed[0]?.after?.status, "printed");

	labels.deleteTemplate(tenant, template.id);
	assert.equal(
		events(audit, tenant, "inventory.label-template-deleted")[0]?.before
			?.name,
		"Tem 50x30",
	);
});
