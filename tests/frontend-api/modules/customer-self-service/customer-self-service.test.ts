/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { PosSalesService } from "../../../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let ss: any;
let customer: any;
let account: any;
let order: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	wireFrontendClient(api, owner);
	ss = await import("../../../../frontend/src/lib/mer/selfService.js");
	const res = await api.request("POST", `/orgs/${tenant}/customers`, {
		token: owner.token,
		body: { type: "individual", name: "FE Self Service", phone: "0905555001" },
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	customer = res.body.data;
	order = api.get(PosSalesService).recordCompletedOrder(tenant, {
		shiftId: randomUUID(),
		customerId: customer.id,
		warehouseId: randomUUID(),
		lines: [{ sku: "SKU-FE-SS", quantity: 1, unitPrice: 300_000 }],
		vatRate: 0,
		paymentMethod: "cash",
		correlationId: randomUUID(),
	});
});
after(async () => {
	await api.close();
});

test("accounts and notification preferences", async () => {
	assert.equal(ss.selfServiceOrgId(), tenant);
	account = await ss.createSelfServiceAccount(tenant, {
		userId: owner.accountId,
		customerId: customer.id,
		displayName: "FE Customer",
		email: "fe@example.com",
	});
	assert.equal(account.active, true);
	const accounts = await ss.listSelfServiceAccounts(tenant);
	assert.equal(accounts.items[0]!.id, account.id);
	const prefs = await ss.updateNotificationPreferences(tenant, {
		userId: owner.accountId,
		preferences: { order: ["push", "sms"], promotion: [] },
	});
	assert.deepEqual(prefs.notificationPreferences.order, ["push", "sms"]);
	await assert.rejects(
		() =>
			ss.createSelfServiceAccount(tenant, {
				userId: owner.accountId,
				customerId: customer.id,
			}),
		(error: any) => error.status === 409,
	);
});

test("orders, tracking, returns, loyalty, warranty", async () => {
	const orders = await ss.listCustomerOrders(tenant, owner.accountId);
	assert.equal(orders.total, 1);
	assert.equal(orders.items[0]!.id, order.id);
	const got = await ss.getCustomerOrder(
		tenant,
		owner.accountId,
		"pos",
		order.id,
	);
	assert.equal(got.total, 300_000);
	const tracking = await ss.getOrderTracking(
		tenant,
		owner.accountId,
		"pos",
		order.id,
	);
	assert.equal(tracking.shipmentId, null);
	const returned = await ss.createReturnRequest(tenant, {
		userId: owner.accountId,
		source: "pos",
		orderId: order.id,
		reason: "Doi size",
	});
	assert.equal(returned.status, "requested");
	const returns = await ss.listCustomerReturns(tenant, owner.accountId);
	assert.equal(returns.total, 1);
	await api.request(
		"POST",
		`/orgs/${tenant}/customers/${customer.id}/points/adjust`,
		{
			token: owner.token,
			body: { points: 50, reference: "fe-ss-grant" },
		},
	);
	const loyalty = await ss.getCustomerLoyalty(tenant, owner.accountId);
	assert.equal(loyalty.pointsBalance, 50);
	const warranty = await ss.listCustomerWarranty(tenant, owner.accountId);
	assert.deepEqual(warranty, []);
	await assert.rejects(
		() => ss.getCustomerOrder(tenant, owner.accountId, "pos", randomUUID()),
		(error: any) => error.status === 404,
	);
});

test("bookings through services-booking seam", async () => {
	const offering = await api.request("POST", `/orgs/${tenant}/services/offerings`, {
		token: owner.token,
		body: { name: "Tu van FE", durationMinutes: 30, price: 100_000 },
	});
	assert.equal(offering.status, 201, JSON.stringify(offering.body));
	const employee = await api.request("POST", `/orgs/${tenant}/hrm/employees`, {
		token: owner.token,
		body: { code: "NV-FESS", fullName: "Nhan Vien FE" },
	});
	assert.equal(employee.status, 201, JSON.stringify(employee.body));
	const booking = await ss.createCustomerBooking(tenant, {
		userId: owner.accountId,
		serviceId: offering.body.data.id,
		employeeId: employee.body.data.id,
		startsAt: Date.now() + 3 * 86_400_000,
	});
	assert.equal(booking.customerId, customer.id);
	assert.ok(booking.number);
	const bookings = await ss.listCustomerBookings(tenant, owner.accountId);
	assert.equal(bookings.total, 1);
	assert.equal(bookings.items[0]!.id, booking.id);
});

test("portal summary, reorder and benefit wallet", async () => {
	const portal = await ss.getPortalSummary(tenant, owner.accountId);
	assert.equal(portal.customerId, customer.id);
	assert.equal(portal.totalOrders, 1);
	assert.equal(portal.loyalty.pointsBalance, 50);

	const draft = await ss.createReorder(
		tenant,
		owner.accountId,
		"pos",
		order.id,
	);
	assert.equal(draft.status, "draft");
	assert.equal(draft.estimatedTotal, 300_000);
	const reorders = await ss.listReorders(tenant, owner.accountId);
	assert.equal(reorders[0]!.id, draft.id);
	const confirmed = await ss.confirmReorder(tenant, owner.accountId, draft.id);
	assert.equal(confirmed.status, "confirmed");

	const balance = await ss.issueBenefit(tenant, {
		customerId: customer.id,
		kind: "prepaid",
		label: "The FE",
		balanceAmount: 200_000,
	});
	const wallet = await ss.getCustomerWallet(tenant, owner.accountId);
	assert.equal(wallet.totalPrepaidBalance, 200_000);
	assert.equal(wallet.items[0]!.id, balance.id);
	const used = await ss.useBenefit(tenant, owner.accountId, balance.id, {
		amount: 50_000,
		idempotencyKey: "fe-use-1",
	});
	assert.equal(used.balance.balanceAmount, 150_000);
	const replay = await ss.useBenefit(tenant, owner.accountId, balance.id, {
		amount: 50_000,
		idempotencyKey: "fe-use-1",
	});
	assert.equal(replay.use.id, used.use.id);
	await assert.rejects(
		() =>
			ss.issueBenefit(tenant, {
				customerId: randomUUID(),
				kind: "prepaid",
				label: "X",
				balanceAmount: 1000,
			}),
		(error: any) => error.status === 404,
	);
});

test("deactivate blocks the customer view", async () => {
	const deactivated = await ss.deactivateSelfServiceAccount(tenant, account.id);
	assert.equal(deactivated.active, false);
	await assert.rejects(
		() => ss.getCustomerLoyalty(tenant, owner.accountId),
		(error: any) => error.status === 403,
	);
	// Reactivate so the suite leaves a consistent state.
	const reactivated = await ss.createSelfServiceAccount(tenant, {
		userId: owner.accountId,
		customerId: customer.id,
	});
	assert.equal(reactivated.active, true);
	void staff;
});
