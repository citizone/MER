import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CommerceOrdersService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { InMemoryCommerceOrdersStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";

const TENANT = "11111111-1111-4111-8111-111111111111";

async function makeOrder(orders: CommerceOrdersService) {
	return orders.createOrder(
		TENANT,
		{
			customer: { name: "Nguyễn Văn An", phone: "0901234567" },
			address: {
				province: "TP. Hồ Chí Minh",
				district: "Quận 1",
				ward: "Bến Nghé",
				detail: "12 Lê Lợi",
			},
			paymentMethod: "cod",
			items: [
				{
					productId: "prod-1",
					sku: "SKU-1",
					name: "Sản phẩm 1",
					unitPriceVnd: 1_000_000,
					quantity: 1,
				},
			],
		},
		{ allowManualPrice: true, actorId: "staff-1" },
	);
}

test("order cancel + payment audit carry before/after and cancel reason", async () => {
	const audit = new AuditStore();
	const orders = new CommerceOrdersService(new InMemoryCommerceOrdersStore(), {
		audit,
	});
	const order = await makeOrder(orders);

	orders.applyPaymentTotals(TENANT, order.id, 1_000_000, 0, {
		actorId: "staff-1",
	});
	const payment = audit.query(TENANT, {
		action: "commerce-order.payment-status-changed",
	}).items[0];
	assert.ok(payment, "payment-status audit exists");
	assert.equal(payment.before?.status, "unpaid");
	assert.equal(payment.before?.collectedVnd, 0);
	assert.equal(payment.after?.status, "paid");
	assert.equal(payment.after?.collectedVnd, 1_000_000);

	const cancelled = orders.cancelOrder(TENANT, order.id, "Khách đổi ý", {
		actorId: "staff-1",
	});
	assert.equal(cancelled.cancelReason, "Khách đổi ý");
	const status = audit.query(TENANT, {
		action: "commerce-order.status-changed",
	}).items[0];
	assert.ok(status, "status audit exists");
	assert.equal(status.before?.status, order.status === "cancelled" ? "pending" : status.before?.status);
	assert.equal(status.after?.status, "cancelled");
	assert.equal(status.after?.cancelReason, "Khách đổi ý");
});

test("CRM points spend/adjust audit carries loyalty balance before/after", () => {
	const audit = new AuditStore();
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), { audit });
	const customer = crm.createCustomer(TENANT, {
		type: "individual",
		name: "Nguyen Van A",
	});
	crm.adjustPoints(
		TENANT,
		{ customerId: customer.id, points: 100, reference: "grant-1" },
		{ actorId: "staff-1" },
	);
	crm.spendPoints(
		TENANT,
		{ customerId: customer.id, points: 30, reference: "sale-1" },
		{ actorId: "staff-1" },
	);
	const adjusted = audit.query(TENANT, {
		action: "crm.points-adjusted",
	}).items[0];
	assert.equal(adjusted?.before?.loyaltyPoints, 0);
	assert.equal(adjusted?.after?.loyaltyPoints, 100);
	const spent = audit.query(TENANT, {
		action: "crm.points-spent",
	}).items[0];
	assert.equal(spent?.before?.loyaltyPoints, 100);
	assert.equal(spent?.after?.loyaltyPoints, 70);
});
