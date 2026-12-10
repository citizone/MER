import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import { PosSalesService } from "../../../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
let customerA: any;
let customerB: any;
let accountA: any;
const base = () => `/orgs/${tenant}/self-service`;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
	for (const [name, phone] of [
		["Self Service A", "0902222001"],
		["Self Service B", "0902222002"],
	] as const) {
		const res = await api.request("POST", `/orgs/${tenant}/customers`, {
			token: owner.token,
			body: { type: "individual", name, phone },
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		if (!customerA) customerA = res.body.data;
		else customerB = res.body.data;
	}
	// Link the owner session to customer A so customer-facing routes
	// resolve (session identity wins over any client-supplied userId).
	const linked = await api.request("POST", `${base()}/accounts`, {
		token: owner.token,
		body: {
			userId: owner.accountId,
			customerId: customerA.id,
			displayName: "Customer A",
			email: "a@example.com",
		},
	});
	assert.equal(linked.status, 201, JSON.stringify(linked.body));
	accountA = linked.body.data;
});
after(async () => {
	await api.close();
});

function seedPosOrder(customerId: string, sku = "SKU-SS-1") {
	return api.get(PosSalesService).recordCompletedOrder(tenant, {
		shiftId: randomUUID(),
		customerId,
		warehouseId: randomUUID(),
		lines: [{ sku, quantity: 2, unitPrice: 100_000 }],
		vatRate: 0,
		paymentMethod: "cash",
		correlationId: randomUUID(),
	});
}

test("route matrix: auth, cross-tenant, staff permission, owner probes", async () => {
	const routes = await runRouteMatrix(api, "customer-self-service", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 20);
});

test("accounts: duplicate active conflict, validation, list newest-first, filters", async () => {
	const duplicate = await api.request("POST", `${base()}/accounts`, {
		token: owner.token,
		body: { userId: owner.accountId, customerId: customerB.id },
	});
	assert.equal(duplicate.status, 409);
	assert.equal(duplicate.body.error.code, "CUSTOMER_ACCOUNT_EXISTS");
	for (const body of [
		{},
		{ userId: "", customerId: customerA.id },
		{ userId: 42, customerId: customerA.id },
		{ userId: "u-x", customerId: randomUUID() },
		{ userId: "u-x", customerId: customerA.id, email: "not-an-email" },
		{ userId: "u-x", customerId: customerA.id, displayName: { x: 1 } },
		{ userId: "x".repeat(10_001), customerId: customerA.id },
	]) {
		const res = await api.request("POST", `${base()}/accounts`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status === 400 || res.status === 404,
			`${JSON.stringify(body).slice(0, 60)} -> ${res.status}`,
		);
		assertEnvelope(res.body, "account validation");
	}
	const second = await api.request("POST", `${base()}/accounts`, {
		token: owner.token,
		body: { userId: staff.accountId, customerId: customerB.id },
	});
	assert.equal(second.status, 201);
	const list = await api.request("GET", `${base()}/accounts?pageSize=50`, {
		token: owner.token,
	});
	assert.equal(list.body.data.items[0].id, second.body.data.id, "newest first");
	const filtered = await api.request(
		"GET",
		`${base()}/accounts?customerId=${customerA.id}&active=true`,
		{ token: owner.token },
	);
	assert.equal(filtered.body.data.total, 1);
	assert.equal(filtered.body.data.items[0].id, accountA.id);
	const inactive = await api.request(
		"GET",
		`${base()}/accounts?active=false`,
		{ token: owner.token },
	);
	assert.equal(inactive.body.data.total, 0);
});

test("notification preferences: set, dedupe, invalid topic/channel/type", async () => {
	const ok = await api.request("PUT", `${base()}/notification-preferences`, {
		token: owner.token,
		body: {
			userId: staff.accountId, // spoof attempt: session identity must win
			preferences: { order: ["push", "push", "sms"], promotion: [] },
		},
	});
	assert.equal(ok.status, 200);
	assert.equal(ok.body.data.id, accountA.id);
	assert.deepEqual(ok.body.data.notificationPreferences.order, ["push", "sms"]);
	for (const preferences of [
		{ alien: ["push"] },
		{ order: ["pigeon"] },
		{ order: "push" },
		{ order: 42 },
		"not-an-object",
		["order"],
	]) {
		const res = await api.request("PUT", `${base()}/notification-preferences`, {
			token: owner.token,
			body: { preferences },
		});
		assert.equal(res.status, 400, JSON.stringify(preferences));
		assertEnvelope(res.body, "preferences validation");
	}
});

test("orders, tracking, returns: own scope, isolation, spoofing, validation", async () => {
	const own = seedPosOrder(customerA.id);
	const other = seedPosOrder(customerB.id, "SKU-SS-2");
	const list = await api.request(
		"GET",
		`${base()}/orders?userId=${staff.accountId}`,
		{ token: owner.token, headers: { "x-actor-id": staff.accountId } },
	);
	assert.equal(list.status, 200);
	assert.equal(list.body.data.total, 1, "session identity scopes to customer A");
	assert.equal(list.body.data.items[0].id, own.id);
	const badSource = await api.request("GET", `${base()}/orders?source=alien`, {
		token: owner.token,
	});
	assert.equal(badSource.status, 400);
	const got = await api.request("GET", `${base()}/orders/pos/${own.id}`, {
		token: owner.token,
	});
	assert.equal(got.body.data.total, 200_000);
	assert.equal(got.body.data.lines[0].sku, "SKU-SS-1");
	const foreign = await api.request(
		"GET",
		`${base()}/orders/pos/${other.id}`,
		{ token: owner.token },
	);
	assert.equal(foreign.status, 404);
	assert.equal(foreign.body.error.code, "ORDER_NOT_FOUND");
	const tracking = await api.request(
		"GET",
		`${base()}/orders/pos/${own.id}/tracking`,
		{ token: owner.token },
	);
	assert.equal(tracking.body.data.shipmentId, null);
	assert.deepEqual(tracking.body.data.events, []);

	for (const body of [
		{ source: "alien", orderId: own.id, reason: "x" },
		{ source: "pos", orderId: own.id, reason: "" },
		{ source: "pos", orderId: own.id, reason: "x", lines: "SKU-SS-1" },
		{ source: "pos", orderId: own.id, reason: "x", lines: [null] },
		{ source: "pos", orderId: own.id, reason: "x", lines: [] },
		{
			source: "pos",
			orderId: own.id,
			reason: "x",
			lines: [{ sku: "SKU-SS-1", quantity: 99 }],
		},
		{
			source: "pos",
			orderId: own.id,
			reason: "x",
			lines: [{ sku: "NOPE", quantity: 1 }],
		},
		{
			source: "pos",
			orderId: own.id,
			reason: "x",
			lines: [{ sku: "SKU-SS-1", quantity: 0 }],
		},
		{ source: "pos", orderId: other.id, reason: "not mine" },
	]) {
		const res = await api.request("POST", `${base()}/returns`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status === 400 || res.status === 404,
			`${JSON.stringify(body)} -> ${res.status}`,
		);
	}
	const created = await api.request("POST", `${base()}/returns`, {
		token: owner.token,
		body: {
			source: "pos",
			orderId: own.id,
			reason: "Loi san pham",
			// Inflated client pricing must be ignored; server prices win.
			lines: [
				{ sku: "sku-ss-1", quantity: 1, unitPrice: 999_999_999, total: 1 },
			],
		},
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assert.equal(created.body.data.lines[0].unitPrice, 100_000);
	assert.equal(created.body.data.lines[0].total, 100_000);
	assert.equal(created.body.data.status, "requested");
	const returns = await api.request("GET", `${base()}/returns`, {
		token: owner.token,
	});
	assert.equal(returns.body.data.total, 1);
	assert.equal(returns.body.data.items[0].id, created.body.data.id);
});

test("loyalty, warranty, bookings, portal summary", async () => {
	await api.request(
		"POST",
		`/orgs/${tenant}/customers/${customerA.id}/points/adjust`,
		{
			token: owner.token,
			body: { points: 120, reference: "ss-grant" },
		},
	);
	const loyalty = await api.request("GET", `${base()}/loyalty`, {
		token: owner.token,
	});
	assert.equal(loyalty.body.data.customerId, customerA.id);
	assert.equal(loyalty.body.data.pointsBalance, 120);
	const warranty = await api.request("GET", `${base()}/warranty`, {
		token: owner.token,
	});
	assert.deepEqual(warranty.body.data, []);
	const unknownSerial = await api.request(
		"GET",
		`${base()}/warranty?serial=NOPE-123`,
		{ token: owner.token },
	);
	assert.equal(unknownSerial.status, 404);

	const offering = await api.request(
		"POST",
		`/orgs/${tenant}/services/offerings`,
		{
			token: owner.token,
			body: { name: "Tu van", durationMinutes: 60, price: 200_000 },
		},
	);
	assert.equal(offering.status, 201, JSON.stringify(offering.body));
	const employee = await api.request("POST", `/orgs/${tenant}/hrm/employees`, {
		token: owner.token,
		body: { code: "NV-SS1", fullName: "Nhan Vien Tu Van" },
	});
	assert.equal(employee.status, 201, JSON.stringify(employee.body));
	const booking = await api.request("POST", `${base()}/bookings`, {
		token: owner.token,
		body: {
			serviceId: offering.body.data.id,
			employeeId: employee.body.data.id,
			startsAt: Date.now() + 7 * 86_400_000,
			notes: "Hen tu van",
		},
	});
	assert.equal(booking.status, 201, JSON.stringify(booking.body));
	assert.equal(booking.body.data.customerId, customerA.id);
	const bookings = await api.request("GET", `${base()}/bookings`, {
		token: owner.token,
	});
	assert.equal(bookings.body.data.total, 1);
	const badBooking = await api.request("POST", `${base()}/bookings`, {
		token: owner.token,
		body: { serviceId: randomUUID(), employeeId: employee.body.data.id, startsAt: Date.now() + 86_400_000 },
	});
	assert.ok(badBooking.status >= 400 && badBooking.status < 500);

	const portal = await api.request("GET", `${base()}/portal-summary`, {
		token: owner.token,
	});
	assert.equal(portal.status, 200);
	assert.equal(portal.body.data.customerId, customerA.id);
	assert.equal(portal.body.data.loyalty.pointsBalance, 120);
	assert.ok(portal.body.data.totalOrders >= 1);
	assert.equal(portal.body.data.warranty.total, 0);
});

test("reorder draft lifecycle and isolation", async () => {
	const orders = await api.request("GET", `${base()}/orders`, {
		token: owner.token,
	});
	const orderId = orders.body.data.items[0].id;
	const draft = await api.request(
		"POST",
		`${base()}/orders/pos/${orderId}/reorder`,
		{ token: owner.token, body: {} },
	);
	assert.equal(draft.status, 201, JSON.stringify(draft.body));
	assert.equal(draft.body.data.status, "draft");
	assert.equal(draft.body.data.estimatedTotal, 200_000);
	const list = await api.request("GET", `${base()}/reorders`, {
		token: owner.token,
	});
	assert.equal(list.body.data[0].id, draft.body.data.id);
	const confirmed = await api.request(
		"POST",
		`${base()}/reorders/${draft.body.data.id}/confirm`,
		{ token: owner.token, body: {} },
	);
	assert.equal(confirmed.body.data.status, "confirmed");
	const again = await api.request(
		"POST",
		`${base()}/reorders/${draft.body.data.id}/confirm`,
		{ token: owner.token, body: {} },
	);
	assert.equal(again.status, 201);
	assert.equal(again.body.data.confirmedAt, confirmed.body.data.confirmedAt);
	const missing = await api.request(
		"POST",
		`${base()}/reorders/${randomUUID()}/confirm`,
		{ token: owner.token, body: {} },
	);
	assert.equal(missing.status, 404);
	const foreignOrder = seedPosOrder(customerB.id, "SKU-SS-3");
	const foreign = await api.request(
		"POST",
		`${base()}/orders/pos/${foreignOrder.id}/reorder`,
		{ token: owner.token, body: {} },
	);
	assert.equal(foreign.status, 404);
});

test("benefit wallet: issue validation, use idempotency, expiry, isolation", async () => {
	for (const body of [
		{},
		{ customerId: randomUUID(), kind: "prepaid", label: "X", balanceAmount: 1000 },
		{ customerId: customerA.id, kind: "alien", label: "X", balanceAmount: 1000 },
		{ customerId: customerA.id, kind: "prepaid", label: "X" },
		{ customerId: customerA.id, kind: "prepaid", label: "X", balanceAmount: -5 },
		{ customerId: customerA.id, kind: "treatment", label: "X" },
		{ customerId: customerA.id, kind: "prepaid", label: "X", balanceAmount: 1000, expiresAt: "soon" },
	]) {
		const res = await api.request("POST", `${base()}/wallet/balances`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status === 400 || res.status === 404,
			`${JSON.stringify(body)} -> ${res.status}`,
		);
	}
	const prepaid = await api.request("POST", `${base()}/wallet/balances`, {
		token: owner.token,
		body: {
			customerId: customerA.id,
			kind: "prepaid",
			label: "The tra truoc",
			balanceAmount: 500_000,
		},
	});
	assert.equal(prepaid.status, 201);
	const treatment = await api.request("POST", `${base()}/wallet/balances`, {
		token: owner.token,
		body: {
			customerId: customerA.id,
			kind: "treatment",
			label: "Lieu trinh",
			sessionsTotal: 5,
		},
	});
	const expired = await api.request("POST", `${base()}/wallet/balances`, {
		token: owner.token,
		body: {
			customerId: customerA.id,
			kind: "voucher",
			label: "Voucher het han",
			balanceAmount: 50_000,
			expiresAt: Date.now() - 1000,
		},
	});
	const foreign = await api.request("POST", `${base()}/wallet/balances`, {
		token: owner.token,
		body: {
			customerId: customerB.id,
			kind: "prepaid",
			label: "Cua B",
			balanceAmount: 10_000,
		},
	});
	const wallet = await api.request("GET", `${base()}/wallet`, {
		token: owner.token,
	});
	assert.equal(wallet.body.data.items.length, 3);
	assert.equal(wallet.body.data.items[0].id, expired.body.data.id, "newest first");
	assert.equal(wallet.body.data.totalPrepaidBalance, 500_000);
	assert.equal(wallet.body.data.treatmentSessionsRemaining, 5);

	const use = await api.request(
		"POST",
		`${base()}/wallet/balances/${prepaid.body.data.id}/use`,
		{ token: owner.token, body: { amount: 120_000, idempotencyKey: "use-1" } },
	);
	assert.equal(use.status, 201, JSON.stringify(use.body));
	assert.equal(use.body.data.balance.balanceAmount, 380_000);
	const replay = await api.request(
		"POST",
		`${base()}/wallet/balances/${prepaid.body.data.id}/use`,
		{ token: owner.token, body: { amount: 120_000, idempotencyKey: "use-1" } },
	);
	assert.equal(replay.body.data.use.id, use.body.data.use.id);
	assert.equal(replay.body.data.balance.balanceAmount, 380_000);
	const reused = await api.request(
		"POST",
		`${base()}/wallet/balances/${treatment.body.data.id}/use`,
		{ token: owner.token, body: { sessions: 1, idempotencyKey: "use-1" } },
	);
	assert.equal(reused.status, 409);
	assert.equal(reused.body.error.code, "IDEMPOTENCY_KEY_REUSED");
	const sessionUse = await api.request(
		"POST",
		`${base()}/wallet/balances/${treatment.body.data.id}/use`,
		{ token: owner.token, body: { sessions: 2, idempotencyKey: "use-2" } },
	);
	assert.equal(sessionUse.body.data.balance.sessionsUsed, 2);
	const insufficient = await api.request(
		"POST",
		`${base()}/wallet/balances/${prepaid.body.data.id}/use`,
		{ token: owner.token, body: { amount: 999_999, idempotencyKey: "use-3" } },
	);
	assert.equal(insufficient.status, 400);
	assert.equal(insufficient.body.error.code, "BENEFIT_INSUFFICIENT");
	const expiredUse = await api.request(
		"POST",
		`${base()}/wallet/balances/${expired.body.data.id}/use`,
		{ token: owner.token, body: { amount: 1000, idempotencyKey: "use-4" } },
	);
	assert.equal(expiredUse.status, 409);
	const foreignUse = await api.request(
		"POST",
		`${base()}/wallet/balances/${foreign.body.data.id}/use`,
		{ token: owner.token, body: { amount: 1000, idempotencyKey: "use-5" } },
	);
	assert.equal(foreignUse.status, 404);
	const noKey = await api.request(
		"POST",
		`${base()}/wallet/balances/${prepaid.body.data.id}/use`,
		{ token: owner.token, body: { amount: 1000 } },
	);
	assert.equal(noKey.status, 400);
});

test("deactivate blocks access immediately; recreate reactivates and rebinds", async () => {
	const deactivated = await api.request(
		"POST",
		`${base()}/accounts/${accountA.id}/deactivate`,
		{ token: owner.token, body: {} },
	);
	assert.equal(deactivated.body.data.active, false);
	const blocked = await api.request("GET", `${base()}/loyalty`, {
		token: owner.token,
	});
	assert.equal(blocked.status, 403);
	assert.equal(blocked.body.error.code, "CUSTOMER_ACCOUNT_INACTIVE");
	const missing = await api.request(
		"POST",
		`${base()}/accounts/${randomUUID()}/deactivate`,
		{ token: owner.token, body: {} },
	);
	assert.equal(missing.status, 404);
	const reactivated = await api.request("POST", `${base()}/accounts`, {
		token: owner.token,
		body: { userId: owner.accountId, customerId: customerA.id },
	});
	assert.equal(reactivated.status, 201);
	assert.equal(reactivated.body.data.id, accountA.id);
	assert.equal(reactivated.body.data.active, true);
	const loyalty = await api.request("GET", `${base()}/loyalty`, {
		token: owner.token,
	});
	assert.equal(loyalty.status, 200);
});
