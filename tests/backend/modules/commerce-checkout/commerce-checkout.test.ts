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

const CUSTOMER = { name: "Nguyễn Văn An", phone: "0901234567" };
const ADDRESS = {
	province: "TP. Hồ Chí Minh",
	district: "Quận 1",
	ward: "Bến Nghé",
	detail: "12 Lê Lợi",
};

const base = () => `/orgs/${tenant}/commerce-checkout`;

async function catalogLine(price: number, quantity = 1) {
	const tag = randomUUID().slice(0, 6);
	const product = await api.request("POST", `/orgs/${tenant}/products`, {
		token: owner.token,
		body: {
				sku: `CO-P-${suffix}-${tag}`,
				name: "Checkout widget",
				// 93eca6c gate: only published/active products are sellable.
				storefront: { publishStatus: "published" },
			},
	});
	assert.equal(product.status, 201, JSON.stringify(product.body));
	const variantSku = `CO-V-${suffix}-${tag}`;
	const variant = await api.request(
		"POST",
		`/orgs/${tenant}/products/${product.body.data.id}/variants`,
		{ token: owner.token, body: { sku: variantSku, price } },
	);
	assert.equal(variant.status, 201, JSON.stringify(variant.body));
	return {
		productId: product.body.data.id as string,
		variantId: variant.body.data.id as string,
		sku: variantSku,
		name: "Checkout widget",
		unitPriceVnd: price,
		quantity,
	};
}

async function receiveStock(sku: string, quantity: number) {
	const warehouse = await api.request(
		"POST",
		`/orgs/${tenant}/inventory/warehouses`,
		{
			token: owner.token,
			body: { code: `CO-WH-${suffix}-${randomUUID().slice(0, 6)}`, name: "Kho CO" },
		},
	);
	assert.equal(warehouse.status, 201, JSON.stringify(warehouse.body));
	const receipt = await api.request(
		"POST",
		`/orgs/${tenant}/inventory/receipts`,
		{
			token: owner.token,
			body: { warehouseId: warehouse.body.data.id, sku, quantity },
		},
	);
	assert.equal(receipt.status, 201, JSON.stringify(receipt.body));
	return warehouse.body.data.id as string;
}

async function balanceOf(sku: string) {
	const res = await api.request(
		"GET",
		`/orgs/${tenant}/inventory/balances?sku=${sku}`,
		{ token: owner.token },
	);
	assert.equal(res.status, 200, JSON.stringify(res.body));
	const items = res.body.data.items as Array<any>;
	return {
		onHand: items.reduce((sum, b) => sum + b.onHand, 0),
		reserved: items.reduce((sum, b) => sum + b.reserved, 0),
		available: items.reduce((sum, b) => sum + b.available, 0),
	};
}

async function buyNowSession(line: Record<string, unknown>) {
	return api.request("POST", `${base()}/sessions`, {
		body: {
			items: [line],
			customer: CUSTOMER,
			address: ADDRESS,
			paymentMethod: "cod",
		},
	});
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

describe("commerce-checkout route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "commerce-checkout", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 7, `routes=${routes.length}`);
	});
});

describe("commerce-checkout price authority + stock", () => {
	test("guest claiming 1 VND pays the catalog price; session get/patch/cancel", async () => {
		const line = await catalogLine(3_000_000, 1);
		const created = await buyNowSession({ ...line, unitPriceVnd: 1 });
		assert.equal(created.status, 201, JSON.stringify(created.body));
		assertEnvelope(created.body, "create session");
		const session = created.body.data;
		assert.equal(session.items[0].unitPriceVnd, 3_000_000);
		assert.equal(session.items[0].priceSource, "catalog");
		assert.equal(session.totals.grandTotalVnd, 3_000_000);

		const got = await api.request("GET", `${base()}/sessions/${session.id}`, {
			headers: { "x-checkout-token": session.accessToken },
		});
		assert.equal(got.status, 200);
		const patched = await api.request(
			"PATCH",
			`${base()}/sessions/${session.id}`,
			{
				headers: { "x-checkout-token": session.accessToken },
				body: { customerNote: "Giao giờ hành chính" },
			},
		);
		assert.equal(patched.status, 200);
		assert.equal(patched.body.data.customerNote, "Giao giờ hành chính");

		const placed = await api.request(
			"POST",
			`${base()}/sessions/${session.id}/place-order`,
			{
				headers: { "x-checkout-token": session.accessToken },
				body: { idempotencyKey: `co-price-${suffix}` },
			},
		);
		assert.equal(placed.status, 201, JSON.stringify(placed.body));
		assert.equal(placed.body.data.order.totals.grandTotalVnd, 3_000_000);
		assert.equal(placed.body.data.order.items[0].unitPriceVnd, 3_000_000);

		// A second session can be cancelled by its token owner.
		const second = await buyNowSession(line);
		const cancelled = await api.request(
			"POST",
			`${base()}/sessions/${second.body.data.id}/cancel`,
			{ headers: { "x-checkout-token": second.body.data.accessToken } },
		);
		assert.equal(cancelled.status, 201, JSON.stringify(cancelled.body));
		assert.equal(cancelled.body.data.status, "cancelled");

		const list = await api.request("GET", `${base()}/admin/sessions`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		const dashboard = await api.request("GET", `${base()}/admin/dashboard`, {
			token: owner.token,
		});
		assert.equal(dashboard.status, 200);
		assert.ok(dashboard.body.data.placedSessions >= 1);
	});

	test("unverifiable (manual) line is refused at public checkout", async () => {
		const created = await buyNowSession({
			productId: "invented-product",
			sku: `INVENTED-${suffix}`,
			name: "Invented",
			unitPriceVnd: 1,
			quantity: 1,
		});
		assert.equal(created.status, 422, JSON.stringify(created.body));
		assert.equal(created.body.error.code, "PRICE_NOT_VERIFIED");
	});

	test("buying more than tracked stock is refused; cancel releases the reserve", async () => {
		const line = await catalogLine(500_000, 5);
		await receiveStock(line.sku, 2);
		const tooMany = await buyNowSession(line);
		assert.equal(tooMany.status, 201, JSON.stringify(tooMany.body));
		const refused = await api.request(
			"POST",
			`${base()}/sessions/${tooMany.body.data.id}/place-order`,
			{
				headers: { "x-checkout-token": tooMany.body.data.accessToken },
				body: { idempotencyKey: `co-oversell-${suffix}` },
			},
		);
		assert.equal(refused.status, 409, JSON.stringify(refused.body));
		assert.equal(refused.body.error.code, "INSUFFICIENT_STOCK");
		assert.deepEqual(await balanceOf(line.sku), {
			onHand: 2,
			reserved: 0,
			available: 2,
		});

		// Buy the 2 available: reserved, not yet issued.
		const ok = await buyNowSession({ ...line, quantity: 2 });
		const placed = await api.request(
			"POST",
			`${base()}/sessions/${ok.body.data.id}/place-order`,
			{
				headers: { "x-checkout-token": ok.body.data.accessToken },
				body: { idempotencyKey: `co-stock-${suffix}` },
			},
		);
		assert.equal(placed.status, 201, JSON.stringify(placed.body));
		assert.deepEqual(await balanceOf(line.sku), {
			onHand: 2,
			reserved: 2,
			available: 0,
		});

		// Cancelling the order hoàn tồn.
		const orderId = placed.body.data.order.id;
		const cancelled = await api.request(
			"POST",
			`/orgs/${tenant}/commerce-orders/orders/${orderId}/cancel`,
			{ token: owner.token, body: { reason: "Khách đổi ý" } },
		);
		assert.equal(cancelled.status, 201, JSON.stringify(cancelled.body));
		assert.deepEqual(await balanceOf(line.sku), {
			onHand: 2,
			reserved: 0,
			available: 2,
		});
	});

	test("race: two checkouts for the last unit, exactly one wins", async () => {
		const line = await catalogLine(800_000, 1);
		await receiveStock(line.sku, 1);
		const a = await buyNowSession(line);
		const b = await buyNowSession(line);
		assert.equal(a.status, 201);
		assert.equal(b.status, 201);
		const place = (session: any, key: string) =>
			api.request("POST", `${base()}/sessions/${session.id}/place-order`, {
				headers: { "x-checkout-token": session.accessToken },
				body: { idempotencyKey: key },
			});
		const [ra, rb] = await Promise.all([
			place(a.body.data, `co-race-a-${suffix}`),
			place(b.body.data, `co-race-b-${suffix}`),
		]);
		const statuses = [ra.status, rb.status].sort();
		assert.deepEqual(statuses, [201, 409], JSON.stringify([ra.body, rb.body]));
		const loser = ra.status === 409 ? ra : rb;
		assert.equal(loser.body.error.code, "INSUFFICIENT_STOCK");
		assert.deepEqual(await balanceOf(line.sku), {
			onHand: 1,
			reserved: 1,
			available: 0,
		});
	});

	test("flash-sale price is honoured once; sold-out claim rolls the order back", async () => {
		const line = await catalogLine(1_000_000, 1);
		await receiveStock(line.sku, 10);
		const sale = await api.request(
			"POST",
			`/orgs/${tenant}/commerce-promotions/flash-sales`,
			{
				token: owner.token,
				body: {
					productId: line.productId,
					productName: line.name,
					salePriceVnd: 600_000,
					originalPriceVnd: 1_000_000,
					quantityLimit: 1,
					active: true,
				},
			},
		);
		assert.equal(sale.status, 201, JSON.stringify(sale.body));

		const first = await buyNowSession({ ...line, unitPriceVnd: 600_000 });
		assert.equal(first.status, 201, JSON.stringify(first.body));
		assert.equal(first.body.data.items[0].priceSource, "flash-sale");
		const placed = await api.request(
			"POST",
			`${base()}/sessions/${first.body.data.id}/place-order`,
			{
				headers: { "x-checkout-token": first.body.data.accessToken },
				body: { idempotencyKey: `co-flash-${suffix}` },
			},
		);
		assert.equal(placed.status, 201, JSON.stringify(placed.body));
		assert.equal(placed.body.data.order.totals.grandTotalVnd, 600_000);
		assert.equal((await balanceOf(line.sku)).reserved, 1);

		// Quota exhausted: the second flash checkout must not sell at
		// the sale price, and its order/stock reserve roll back.
		const second = await buyNowSession({ ...line, unitPriceVnd: 600_000 });
		const refused = await api.request(
			"POST",
			`${base()}/sessions/${second.body.data.id}/place-order`,
			{
				headers: { "x-checkout-token": second.body.data.accessToken },
				body: { idempotencyKey: `co-flash2-${suffix}` },
			},
		);
		assert.equal(refused.status, 422, JSON.stringify(refused.body));
		assert.equal(refused.body.error.code, "FLASH_SALE_SOLD_OUT");
		assert.equal((await balanceOf(line.sku)).reserved, 1, "rollback released stock");

		// Cancelling the flash order returns stock and quota.
		const cancelled = await api.request(
			"POST",
			`/orgs/${tenant}/commerce-orders/orders/${placed.body.data.order.id}/cancel`,
			{ token: owner.token, body: { reason: "Huỷ đơn flash" } },
		);
		assert.equal(cancelled.status, 201, JSON.stringify(cancelled.body));
		assert.equal((await balanceOf(line.sku)).reserved, 0);
		const saleAfter = await api.request(
			"GET",
			`/orgs/${tenant}/commerce-promotions/flash-sales/${sale.body.data.id}`,
			{ token: owner.token },
		);
		assert.equal(saleAfter.body.data.soldCount, 0);
	});
});
