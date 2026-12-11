import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import {
	assertNoSecrets,
	connectionInput,
	momoIpn,
	ref,
} from "../payment-gateways/helpers";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
let core: string;
let momoConnection: any;
let vietqrConnection: any;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/wallet-payments`;
	core = `/orgs/${tenant}/payment-gateways`;
	const momo = await req(
		"POST",
		`${core}/connections`,
		connectionInput("momo"),
	);
	assert.equal(momo.status, 201, JSON.stringify(momo.body));
	momoConnection = momo.body.data;
	const vietqr = await req(
		"POST",
		`${core}/connections`,
		connectionInput("vietqr"),
	);
	assert.equal(vietqr.status, 201, JSON.stringify(vietqr.body));
	vietqrConnection = vietqr.body.data;
});
after(async () => {
	await api.close();
});

function req(
	method: string,
	path: string,
	body?: unknown,
	token: string | undefined = owner.token,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}
async function simulator(scenario: string, amount = 100_000): Promise<any> {
	const res = await req("POST", `${core}/simulator/scenarios`, {
		connectionId: momoConnection.id,
		scenario,
		amount,
		reference: ref(`WALLET-${scenario.toUpperCase()}`),
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

test("route matrix: every wallet-payments route (12)", async () => {
	const routes = await runRouteMatrix(api, "wallet-payments", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 12);
	for (const route of routes.filter((r) => !r.publicRoute)) {
		assert.ok(
			route.permission === "wallet-payments.read" ||
				route.permission === "wallet-payments.manage",
			`${route.method} ${route.path} permission ${route.permission}`,
		);
	}
});

test("providers/connections/dashboard/settings are wallet-scoped", async () => {
	const providers = await req("GET", `${base}/providers`);
	assert.equal(providers.status, 200);
	assert.deepEqual(
		providers.body.data.map((p: any) => p.code),
		["momo", "zalopay", "shopeepay"],
	);
	assert.equal(
		providers.body.data.find((p: any) => p.code === "shopeepay").status,
		"partner-required",
	);

	const connections = await req("GET", `${base}/connections`);
	assert.equal(connections.status, 200);
	assertNoSecrets(connections.body, "wallet connections");
	assert.ok(
		connections.body.data.items.some(
			(c: any) => c.id === momoConnection.id,
		),
	);
	assert.ok(
		!connections.body.data.items.some(
			(c: any) => c.id === vietqrConnection.id,
		),
		"bank connections do not leak into the wallet facade",
	);

	const dashboard = await req("GET", `${base}/dashboard`);
	assert.equal(dashboard.status, 200);
	assert.ok(dashboard.body.data.totals);
	assertNoSecrets(dashboard.body, "wallet dashboard");

	const settings = await req("GET", `${base}/settings`);
	assert.equal(settings.status, 200);
	assert.equal(typeof settings.body.data.simulatorEnabled, "boolean");
	assert.ok(
		settings.body.data.providers.every((p: any) =>
			["momo", "zalopay", "shopeepay"].includes(p.provider),
		),
	);
});

test("sessions: ShopeePay partner-required, bank connection rejected, validation before provider call", async () => {
	const shopee = await req("POST", `${base}/sessions`, {
		provider: "shopeepay",
		environment: "sandbox",
		amount: 100_000,
		reference: ref("WALLET-SHOPEE"),
	});
	assert.equal(shopee.status, 422, JSON.stringify(shopee.body));
	assert.equal(shopee.body.error.code, "PROVIDER_PARTNER_REQUIRED");

	const bankConn = await req("POST", `${base}/sessions`, {
		connectionId: vietqrConnection.id,
		amount: 100_000,
		reference: ref("WALLET-BANKCONN"),
	});
	assert.equal(bankConn.status, 404, JSON.stringify(bankConn.body));

	const badAmount = await req("POST", `${base}/sessions`, {
		connectionId: momoConnection.id,
		amount: 99.5,
		reference: ref("WALLET-BADAMT"),
	});
	assert.equal(badAmount.status, 400);
	assertEnvelope(badAmount.body, "validation");
	assert.equal(badAmount.body.error.code, "VALIDATION_FAILED");
});

test("wallet transactions: list/get/query/cancel/refund over the shared engine", async () => {
	const pending = await simulator("pending", 150_000);
	const list = await req(
		"GET",
		`${base}/transactions?provider=momo&status=pending`,
	);
	assert.ok(
		list.body.data.items.some(
			(tx: any) => tx.id === pending.transaction.id,
		),
	);
	const got = await req(
		"GET",
		`${base}/transactions/${pending.transaction.id}`,
	);
	assert.equal(got.status, 200);
	assert.equal(got.body.data.provider, "momo");

	const queried = await req(
		"POST",
		`${base}/transactions/${pending.transaction.id}/query`,
		{},
	);
	assert.equal(queried.body.data.status, "pending");
	const cancelled = await req(
		"POST",
		`${base}/transactions/${pending.transaction.id}/cancel`,
		{},
	);
	assert.equal(cancelled.body.data.status, "cancelled");

	const paid = await simulator("paid", 180_000);
	const refund = await req(
		"POST",
		`${base}/transactions/${paid.transaction.id}/refunds`,
		{ amount: 80_000, reason: "Hoàn ví một phần" },
	);
	assert.equal(refund.status, 201, JSON.stringify(refund.body));
	assert.equal(refund.body.data.status, "succeeded");
	const afterRefund = await req(
		"GET",
		`${base}/transactions/${paid.transaction.id}`,
	);
	assert.equal(afterRefund.body.data.status, "partially-refunded");
	const refunds = await req("GET", `${base}/refunds`);
	assert.ok(
		refunds.body.data.items.some((r: any) => r.id === refund.body.data.id),
	);

	// Cross-tenant IDOR on the facade.
	const otherBase = `/orgs/${other.tenantId}/wallet-payments`;
	const idor = await req(
		"GET",
		`${otherBase}/transactions/${paid.transaction.id}`,
		undefined,
		other.token,
	);
	assert.equal(idor.status, 404);
});

test("wallet webhook: public MoMo IPN pays without a session, forged does not", async () => {
	const pending = await simulator("pending", 190_000);
	const reference = pending.transaction.reference;
	const forged = await api.request("POST", `${base}/webhooks/momo`, {
		body: momoIpn({
			reference,
			amount: 190_000,
			transId: 940001,
			secretKey: "forged",
		}),
	});
	assert.equal(forged.status, 400);
	let got = await req(
		"GET",
		`${base}/transactions/${pending.transaction.id}`,
	);
	assert.equal(got.body.data.status, "pending");

	const ok = await api.request("POST", `${base}/webhooks/momo`, {
		body: momoIpn({ reference, amount: 190_000, transId: 940002 }),
	});
	assert.ok([200, 201].includes(ok.status), JSON.stringify(ok.body));
	assert.equal(ok.body.resultCode, 0);
	got = await req("GET", `${base}/transactions/${pending.transaction.id}`);
	assert.equal(got.body.data.status, "paid");
});
