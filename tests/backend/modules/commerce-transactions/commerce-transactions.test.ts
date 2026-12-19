import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();

const base = () => `/orgs/${tenant}/commerce-transactions`;

/** Staff manual order (declared price, flagged manual) to transact on. */
async function manualOrder(totalVnd: number) {
	const res = await api.request("POST", `/orgs/${tenant}/commerce-orders/orders`, {
		token: owner.token,
		body: {
			customer: { name: "Khách COD", phone: "0909876543" },
			address: {
				province: "Đà Nẵng",
				district: "Hải Châu",
				ward: "Thạch Thang",
				detail: "2 Bạch Đằng",
			},
			items: [
				{
					productId: "manual-item",
					sku: `TXN-${suffix}-${randomUUID().slice(0, 6)}`,
					name: "Hàng COD",
					unitPriceVnd: totalVnd,
					quantity: 1,
				},
			],
			paymentMethod: "cod",
		},
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

describe("commerce-transactions route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "commerce-transactions", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 9, `routes=${routes.length}`);
	});
});

describe("commerce-transactions ledger", () => {
	test("record charge, confirm, reconcile, list, dashboard", async () => {
		const order = await manualOrder(1_500_000);
		const recorded = await api.request("POST", `${base()}/transactions`, {
			token: owner.token,
			body: {
				orderId: order.id,
				type: "charge",
				method: "bank-qr",
				amountVnd: 1_500_000,
				status: "pending",
				idempotencyKey: `txn-${suffix}`,
			},
		});
		assert.equal(recorded.status, 201, JSON.stringify(recorded.body));
		assertEnvelope(recorded.body, "record transaction");
		const txn = recorded.body.data;

		const got = await api.request(
			"GET",
			`${base()}/transactions/${txn.id}`,
			{ token: owner.token },
		);
		assert.equal(got.status, 200);
		const confirmed = await api.request(
			"PATCH",
			`${base()}/transactions/${txn.id}/status`,
			{
				token: owner.token,
				body: { status: "succeeded", providerRef: `QR-${suffix}` },
			},
		);
		assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
		const reconciled = await api.request(
			"POST",
			`${base()}/transactions/${txn.id}/reconcile`,
			{ token: owner.token, body: { reconciled: true, note: "Khớp sao kê" } },
		);
		assert.equal(reconciled.status, 201, JSON.stringify(reconciled.body));

		const list = await api.request("GET", `${base()}/transactions`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		const byOrder = await api.request(
			"GET",
			`${base()}/orders/${order.id}/transactions`,
			{ token: owner.token },
		);
		assert.equal(byOrder.status, 200);
		assert.ok(JSON.stringify(byOrder.body.data).includes(txn.id));
		const dashboard = await api.request("GET", `${base()}/dashboard`, {
			token: owner.token,
		});
		assert.equal(dashboard.status, 200);
	});

	test("COD collection then partial refund", async () => {
		const order = await manualOrder(800_000);
		const collected = await api.request(
			"POST",
			`${base()}/orders/${order.id}/cod-collection`,
			{ token: owner.token, body: { amountVnd: 800_000 } },
		);
		assert.equal(collected.status, 201, JSON.stringify(collected.body));
		const refunded = await api.request(
			"POST",
			`${base()}/orders/${order.id}/refunds`,
			{
				token: owner.token,
				body: { amountVnd: 200_000, method: "cod", note: "Hoàn một phần" },
			},
		);
		assert.equal(refunded.status, 201, JSON.stringify(refunded.body));
		const overRefund = await api.request(
			"POST",
			`${base()}/orders/${order.id}/refunds`,
			{
				token: owner.token,
				body: { amountVnd: 700_000, method: "cod" },
			},
		);
		assert.ok(overRefund.status >= 400, JSON.stringify(overRefund.body));
	});
});
