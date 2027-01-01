import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { TenantStatusRegistry } from "../../packages/backend-platform/src/tenant";
import { CommerceCartService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart.service";
import { InMemoryCommerceCartStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart-store";
import { CommerceCheckoutService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout.service";
import { InMemoryCommerceCheckoutStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout-store";
import { CommerceOrdersService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { InMemoryCommerceOrdersStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders-store";
import { CommerceTransactionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions.service";
import { InMemoryCommerceTransactionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions-store";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import type { PlatformActor } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";

// CRUD-0101: admin REST CRUD wired backend -> frontend for the last
// exact gaps found by the route audit (commerce-cart/checkout admin
// mutations, platform tenant PATCH/DELETE, cafe dish-cost report and
// the user-accounts self profile).

const TENANT = "11111111-1111-4111-8111-111111111111";
const STAFF = { actorId: "staff-1", channel: "staff" as const };
const ITEM = {
	productId: "prod-laptop",
	sku: "LAP-16",
	name: "Laptop MER 16GB",
	unitPriceVnd: 15_000_000,
	quantity: 1,
};

function makeCommerce() {
	const audit = new AuditStore();
	const carts = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
	});
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{ audit },
	);
	const transactions = new CommerceTransactionsService(
		new InMemoryCommerceTransactionsStore(),
		{ audit, orders },
	);
	const checkout = new CommerceCheckoutService(
		new InMemoryCommerceCheckoutStore(),
		{ audit, carts, orders, transactions },
	);
	return { carts, checkout };
}

test("CRUD-0101 cart: staff create/add/update/remove/coupon/clear/delete without guest token", async () => {
	const { carts } = makeCommerce();
	const cart = await carts.createCart(TENANT, { items: [ITEM] }, STAFF);
	assert.equal(cart.totals.itemCount, 1);

	const added = await carts.addItem(
		TENANT,
		cart.id,
		{ ...ITEM, productId: "prod-mouse", sku: "MOU-1", name: "Mouse", unitPriceVnd: 300_000, quantity: 2 },
		STAFF,
	);
	assert.equal(added.totals.itemCount, 3);

	const mouse = added.items.find((item) => item.sku === "MOU-1")!;
	const updated = carts.updateItemQuantity(TENANT, cart.id, mouse.id!, 1, STAFF);
	assert.equal(updated.totals.itemCount, 2);

	const couponed = carts.applyCoupon(
		TENANT,
		cart.id,
		{ couponCode: "MER10", discountVnd: 100_000 },
		STAFF,
	);
	assert.equal(couponed.couponCode, "MER10");
	assert.equal(carts.removeCoupon(TENANT, cart.id, STAFF).couponCode, undefined);

	const removed = carts.removeItem(TENANT, cart.id, mouse.id!, STAFF);
	assert.equal(removed.items.length, 1);
	assert.equal(carts.clearCart(TENANT, cart.id, STAFF).items.length, 0);

	const deleted = carts.deleteCart(TENANT, cart.id, STAFF);
	assert.equal(deleted.status, "expired");
	// Idempotent soft delete; history record stays readable.
	assert.equal(carts.deleteCart(TENANT, cart.id, STAFF).status, "expired");
	assert.equal(carts.getCart(TENANT, cart.id).status, "expired");
});

test("CRUD-0101 cart: public channel still cannot mutate without the guest token", async () => {
	const { carts } = makeCommerce();
	const cart = await carts.createCart(TENANT, { items: [ITEM] }, STAFF);
	assert.throws(
		() => carts.clearCart(TENANT, cart.id, {}),
		(error: unknown) => error instanceof ApiError,
	);
	assert.throws(
		() => carts.deleteCart("22222222-2222-4222-8222-222222222222", cart.id, STAFF),
		(error: unknown) => error instanceof ApiError,
	);
});

test("CRUD-0101 checkout: staff detail/update/cancel via staff channel", async () => {
	const { checkout } = makeCommerce();
	const session = await checkout.createSession(
		TENANT,
		{ items: [ITEM] },
		STAFF,
	);
	assert.equal(checkout.getSession(TENANT, session.id).status, "open");
	const updated = checkout.updateSession(
		TENANT,
		session.id,
		{ shippingMethod: "express", shippingFeeVnd: 50_000 },
		STAFF,
	);
	assert.equal(updated.shippingMethod, "express");
	assert.equal(updated.totals.shippingFeeVnd, 50_000);
	const cancelled = checkout.cancelSession(TENANT, session.id, STAFF);
	assert.equal(cancelled.status, "cancelled");
	// DELETE semantics = cancel again, idempotent.
	assert.equal(checkout.cancelSession(TENANT, session.id, STAFF).status, "cancelled");
});

const ADMIN: PlatformActor = {
	actorId: "platform-operator-1",
	permissions: ["platform.tenants.read", "platform.tenants.manage"],
};
const READONLY: PlatformActor = {
	actorId: "platform-auditor-1",
	permissions: ["platform.tenants.read"],
};

test("CRUD-0101 tenants: PATCH rename/tier, DELETE soft-suspends, readonly refused", () => {
	const audit = new AuditStore();
	const accounts = new UserAccountsService(new InMemoryAccountStore(), audit);
	const platform = new PlatformAdminService(
		new InMemoryPlatformTenantStore(),
		accounts,
		{ audit, outbox: new OutboxStore(), statusRegistry: new TenantStatusRegistry() },
	);
	const { tenant } = platform.provisionTenant(ADMIN, {
		name: "Cua hang ABC",
		slug: "cua-hang-crud",
		ownerEmail: "owner@crud.example",
		ownerName: "Owner CRUD",
		requestKey: "crud-0101-provision-0001",
	});
	const updated = platform.updateTenant(ADMIN, tenant.id, {
		name: "Cua hang ABC moi",
		packageTier: "business",
	});
	assert.equal(updated.name, "Cua hang ABC moi");
	assert.equal(updated.packageTier, "business");
	assert.equal(updated.slug, "cua-hang-crud");

	assert.throws(
		() => platform.updateTenant(ADMIN, tenant.id, { packageTier: "nope" }),
		(error: unknown) => error instanceof ApiError,
	);
	assert.throws(
		() => platform.updateTenant(READONLY, tenant.id, { name: "X" }),
		(error: unknown) => error instanceof ApiError,
	);
	assert.throws(
		() => platform.deleteTenant(READONLY, tenant.id),
		(error: unknown) => error instanceof ApiError,
	);

	const deleted = platform.deleteTenant(ADMIN, tenant.id);
	assert.equal(deleted.status, "suspended");
	assert.equal(platform.getTenant(ADMIN, tenant.id).status, "suspended");
	assert.equal(platform.activateTenant(ADMIN, tenant.id).status, "active");
});

test("CRUD-0101 frontend wiring: clients call the new admin/self/report routes", () => {
	const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
	const commerce = read("frontend/src/lib/mer/commerce.ts");
	for (const fragment of [
		"/admin/carts",
		"/items/${encodeURIComponent(itemId)}",
		"/clear",
		"/coupon",
		"/merge",
		"/admin/sessions/${encodeURIComponent(sessionId)}/cancel",
	]) {
		assert.ok(commerce.includes(fragment), `commerce client missing ${fragment}`);
	}
	assert.ok(read("frontend/src/lib/mer/fnb.ts").includes("/cafe/reports/dish-cost"));
	assert.ok(read("frontend/src/lib/mer/users.ts").includes("/me/profile"));
	const platformAdmin = read("frontend/src/lib/mer/platformAdmin.ts");
	assert.ok(platformAdmin.includes("merPatch<PlatformTenant>"));
	assert.ok(platformAdmin.includes("merDelete<PlatformTenant>"));
	const profile = read("frontend/src/components/mer/profile/ProfileSection.tsx");
	assert.ok(profile.includes("getOwnProfile"));
	assert.ok(profile.includes("updateOwnProfile"));
});
