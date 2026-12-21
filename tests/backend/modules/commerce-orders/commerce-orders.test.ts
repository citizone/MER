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

const CUSTOMER = { name: "Trần Thị B", phone: "0912345678" };
const ADDRESS = {
	province: "Hà Nội",
	district: "Hoàn Kiếm",
	ward: "Hàng Bạc",
	detail: "1 Đinh Tiên Hoàng",
};

const base = () => `/orgs/${tenant}/commerce-orders`;

async function manualOrder() {
	const res = await api.request("POST", `${base()}/orders`, {
		token: owner.token,
		body: {
			customer: CUSTOMER,
			address: ADDRESS,
			items: [
				{
					productId: "manual-service",
					sku: `MANUAL-${suffix}`,
					name: "Dịch vụ lắp đặt",
					unitPriceVnd: 300_000,
					quantity: 1,
				},
			],
			paymentMethod: "cod",
			shippingFeeVnd: 20_000,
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

describe("commerce-orders route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "commerce-orders", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 11, `routes=${routes.length}`);
	});
});

describe("commerce-orders lifecycle + price authority", () => {
	test("staff manual order keeps declared price flagged manual; public track by code+phone", async () => {
		const order = await manualOrder();
		assertEnvelope({ data: order }, "manual order");
		assert.equal(order.items[0].priceSource, "manual");
		assert.equal(order.totals.grandTotalVnd, 320_000);

		const tracked = await api.request(
			"GET",
			`${base()}/track?code=${order.code}&phone=${CUSTOMER.phone}`,
		);
		assert.equal(tracked.status, 200, JSON.stringify(tracked.body));
		assert.equal(tracked.body.data.code, order.code);
		// Minimised public view: no internal id, customer or address —
		// the code is sequential and the phone is often known.
		assert.equal(tracked.body.data.id, undefined);
		assert.equal(tracked.body.data.customer, undefined);
		assert.equal(tracked.body.data.address, undefined);
		const wrongPhone = await api.request(
			"GET",
			`${base()}/track?code=${order.code}&phone=0900000000`,
		);
		assert.equal(wrongPhone.status, 404);

		const list = await api.request("GET", `${base()}/orders`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		assert.ok(list.body.data.total >= 1);
		const detail = await api.request("GET", `${base()}/orders/${order.id}`, {
			token: owner.token,
		});
		assert.equal(detail.status, 200);
		const dashboard = await api.request("GET", `${base()}/dashboard`, {
			token: owner.token,
		});
		assert.equal(dashboard.status, 200);
		assert.ok(dashboard.body.data.totalOrders >= 1);
	});

	test("staff order for a catalog product is server-priced, not client-priced", async () => {
		const tag = randomUUID().slice(0, 6);
		const product = await api.request("POST", `/orgs/${tenant}/products`, {
			token: owner.token,
			body: { sku: `ORD-P-${suffix}-${tag}`, name: "Order widget" },
		});
		const variantSku = `ORD-V-${suffix}-${tag}`;
		const variant = await api.request(
			"POST",
			`/orgs/${tenant}/products/${product.body.data.id}/variants`,
			{ token: owner.token, body: { sku: variantSku, price: 4_200_000 } },
		);
		assert.equal(variant.status, 201, JSON.stringify(variant.body));
		const res = await api.request("POST", `${base()}/orders`, {
			token: owner.token,
			body: {
				customer: CUSTOMER,
				address: ADDRESS,
				items: [
					{
						productId: product.body.data.id,
						variantId: variant.body.data.id,
						sku: variantSku,
						name: "Order widget",
						unitPriceVnd: 1,
						quantity: 1,
					},
				],
				paymentMethod: "bank-transfer",
			},
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.equal(res.body.data.items[0].unitPriceVnd, 4_200_000);
		assert.equal(res.body.data.items[0].priceSource, "catalog");
	});

	test("status transitions, tracking, notes, return request", async () => {
		const order = await manualOrder();
		const confirmed = await api.request(
			"PATCH",
			`${base()}/orders/${order.id}/status`,
			{ token: owner.token, body: { status: "confirmed" } },
		);
		assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
		const illegal = await api.request(
			"PATCH",
			`${base()}/orders/${order.id}/status`,
			{ token: owner.token, body: { status: "delivered" } },
		);
		assert.equal(illegal.status, 409);
		const tracking = await api.request(
			"PATCH",
			`${base()}/orders/${order.id}/tracking`,
			{
				token: owner.token,
				body: { trackingCode: `TRK-${suffix}`, carrier: "GHN" },
			},
		);
		assert.equal(tracking.status, 200);
		assert.equal(tracking.body.data.trackingCode, `TRK-${suffix}`);
		const note = await api.request(
			"POST",
			`${base()}/orders/${order.id}/notes`,
			{ token: owner.token, body: { note: "Khách hẹn giao chiều" } },
		);
		assert.equal(note.status, 201, JSON.stringify(note.body));

		for (const status of ["processing", "shipped", "delivered"]) {
			const step = await api.request(
				"PATCH",
				`${base()}/orders/${order.id}/status`,
				{ token: owner.token, body: { status } },
			);
			assert.equal(step.status, 200, `${status}: ${JSON.stringify(step.body)}`);
		}
		const returnReq = await api.request(
			"POST",
			`${base()}/orders/${order.id}/return-requests`,
			{
				token: owner.token,
				body: {
					reason: "Hàng lỗi",
					items: [{ orderItemId: order.items[0].id, quantity: 1 }],
				},
			},
		);
		assert.equal(returnReq.status, 201, JSON.stringify(returnReq.body));
		const returnId = returnReq.body.data.returnRequests[0].id;
		const decided = await api.request(
			"PATCH",
			`${base()}/orders/${order.id}/return-requests/${returnId}`,
			{ token: owner.token, body: { status: "approved" } },
		);
		assert.equal(decided.status, 200, JSON.stringify(decided.body));
		assert.equal(decided.body.data.returnRequests[0].status, "approved");
	});
});
