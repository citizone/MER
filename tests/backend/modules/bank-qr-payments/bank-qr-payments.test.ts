import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { runRouteMatrix } from "../../../support/route-matrix";
import {
	BANK,
	assertNoSecrets,
	assertVietQrPayload,
	connectionInput,
	ref,
	sepayHeaders,
	sepayPayload,
	vnpayIpnQuery,
} from "../payment-gateways/helpers";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
let core: string;
const connections = new Map<string, any>();

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/bank-qr-payments`;
	core = `/orgs/${tenant}/payment-gateways`;
	for (const provider of ["vietqr", "sepay", "vnpay", "momo"]) {
		const res = await req(
			"POST",
			`${core}/connections`,
			connectionInput(provider),
		);
		assert.equal(res.status, 201, JSON.stringify(res.body));
		connections.set(provider, res.body.data);
	}
});
after(async () => {
	await api.close();
});

function req(
	method: string,
	path: string,
	body?: unknown,
	token: string | undefined = owner.token,
	headers?: Record<string, string>,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body, headers });
}

test("route matrix: every bank-qr-payments route (15)", async () => {
	const routes = await runRouteMatrix(api, "bank-qr-payments", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 15);
	for (const route of routes.filter((r) => !r.publicRoute)) {
		assert.ok(
			route.permission === "bank-qr-payments.read" ||
				route.permission === "bank-qr-payments.manage",
			`${route.method} ${route.path} permission ${route.permission}`,
		);
	}
});

test("providers/banks/connections/dashboard/settings are bank-scoped", async () => {
	const providers = await req("GET", `${base}/providers`);
	assert.deepEqual(
		providers.body.data.map((p: any) => p.code),
		["vnpay", "vietqr", "sepay", "payos"],
	);

	const banks = await req("GET", `${base}/banks`);
	assert.equal(banks.status, 200);
	assert.ok(banks.body.data.length >= 10);
	const vcb = banks.body.data.find((b: any) => b.code === "VCB");
	assert.equal(vcb.bin, "970436");
	for (const bank of banks.body.data) {
		assert.match(bank.bin, /^\d{6}$/);
	}

	const list = await req("GET", `${base}/connections`);
	assertNoSecrets(list.body, "bank connections");
	assert.ok(list.body.data.items.some((c: any) => c.provider === "vietqr"));
	assert.ok(
		!list.body.data.items.some((c: any) => c.provider === "momo"),
		"wallet connections do not leak into the bank facade",
	);

	const dashboard = await req("GET", `${base}/dashboard`);
	assert.equal(dashboard.status, 200);
	assertNoSecrets(dashboard.body, "bank dashboard");
	const settings = await req("GET", `${base}/settings`);
	assert.equal(typeof settings.body.data.simulatorEnabled, "boolean");
	assert.ok(
		settings.body.data.providers.every((p: any) =>
			["vnpay", "vietqr", "sepay", "payos"].includes(p.provider),
		),
	);
});

test("VietQR session via bank facade: QR payload, query never pays, cancel works", async () => {
	const reference = ref("BANK-VIETQR");
	const created = await req("POST", `${base}/sessions`, {
		connectionId: connections.get("vietqr").id,
		amount: 250_000,
		reference,
		description: "Chuyển khoản VietQR",
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assert.equal(created.body.data.status, "pending");
	assertVietQrPayload(created.body.data.qrPayload, {
		bankBin: BANK.bankBin,
		accountNo: BANK.accountNo,
		amount: 250_000,
		reference,
	});
	const id = created.body.data.id;
	const queried = await req("POST", `${base}/transactions/${id}/query`, {});
	assert.equal(queried.body.data.status, "pending");
	const list = await req("GET", `${base}/transactions?provider=vietqr`);
	assert.ok(list.body.data.items.some((tx: any) => tx.id === id));
	const cancelled = await req(
		"POST",
		`${base}/transactions/${id}/cancel`,
		{},
	);
	assert.equal(cancelled.body.data.status, "cancelled");

	// Wallet connection cannot create a bank session.
	const walletConn = await req("POST", `${base}/sessions`, {
		connectionId: connections.get("momo").id,
		amount: 100_000,
		reference: ref("BANK-WALLETCONN"),
	});
	assert.equal(walletConn.status, 404);
});

test("SePay session + public webhook via bank facade, manual refund completed in core", async () => {
	const reference = ref("BANK-SEPAY");
	const created = await req("POST", `${base}/sessions`, {
		connectionId: connections.get("sepay").id,
		amount: 260_000,
		reference,
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const id = created.body.data.id;

	const payload = sepayPayload({ id: 950001, amount: 260_000, reference });
	const wrongKey = await api.request("POST", `${base}/webhooks/sepay`, {
		body: payload,
		headers: sepayHeaders("sai-key"),
	});
	assert.equal(wrongKey.status, 401);
	let got = await req("GET", `${base}/transactions/${id}`);
	assert.equal(got.body.data.status, "pending");

	const ok = await api.request("POST", `${base}/webhooks/sepay`, {
		body: payload,
		headers: sepayHeaders(),
	});
	assert.ok([200, 201].includes(ok.status), JSON.stringify(ok.body));
	got = await req("GET", `${base}/transactions/${id}`);
	assert.equal(got.body.data.status, "paid");
	const duplicate = await api.request("POST", `${base}/webhooks/sepay`, {
		body: payload,
		headers: sepayHeaders(),
	});
	assert.ok(
		[200, 201].includes(duplicate.status),
		JSON.stringify(duplicate.body),
	);

	const refund = await req("POST", `${base}/transactions/${id}/refunds`, {
		amount: 260_000,
		reason: "Hoàn chuyển khoản",
	});
	assert.equal(refund.status, 201, JSON.stringify(refund.body));
	assert.equal(refund.body.data.status, "pending", "bank refund is manual");
	const refunds = await req("GET", `${base}/refunds`);
	assert.ok(
		refunds.body.data.items.some((r: any) => r.id === refund.body.data.id),
	);
	// Completion lives in the core module.
	const completed = await req(
		"POST",
		`${core}/refunds/${refund.body.data.id}/complete`,
		{},
	);
	assert.equal(completed.body.data.status, "succeeded");
	got = await req("GET", `${base}/transactions/${id}`);
	assert.equal(got.body.data.status, "refunded");

	const otherBase = `/orgs/${other.tenantId}/bank-qr-payments`;
	const idor = await req(
		"GET",
		`${otherBase}/transactions/${id}`,
		undefined,
		other.token,
	);
	assert.equal(idor.status, 404);
});

test("VNPay session checkout URL + IPN through bank webhook, reconciliation resolve in bank facade", async () => {
	const reference = ref("BANK-VNPAY");
	const created = await req("POST", `${base}/sessions`, {
		connectionId: connections.get("vnpay").id,
		amount: 270_000,
		reference,
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assert.ok(created.body.data.checkoutUrl.includes("vnp_SecureHash="));
	const id = created.body.data.id;

	// VNPay IPN is a signed GET on the core route; the bank facade
	// webhook only accepts sepay/payos/vietqr providers.
	const bankIpn = await api.request("POST", `${base}/webhooks/vnpay`, {
		body: {},
	});
	assert.equal(bankIpn.status, 404);
	const ipn = await api.request(
		"GET",
		`${core}/webhooks/vnpay?${vnpayIpnQuery({ reference, amount: 270_000, transactionNo: "14000021" })}`,
		{},
	);
	assert.equal(ipn.status, 200, JSON.stringify(ipn.body));
	assert.equal(ipn.body.RspCode, "00");
	const got = await req("GET", `${base}/transactions/${id}`);
	assert.equal(got.body.data.status, "paid");

	// Unmatched SePay transfer surfaces in bank reconciliation and resolves there.
	await api.request("POST", `${base}/webhooks/sepay`, {
		body: sepayPayload({
			id: 950002,
			amount: 280_000,
			reference: ref("BANK-UNKNOWN"),
		}),
		headers: sepayHeaders(),
	});
	const recon = await req(
		"GET",
		`${base}/reconciliation?status=open&type=unmatched`,
	);
	const item = recon.body.data.items.find(
		(row: any) => row.amount === 280_000,
	);
	assert.ok(item, "unmatched item visible in bank reconciliation");
	const resolved = await req(
		"POST",
		`${base}/reconciliation/${item.id}/resolve`,
		{
			action: "ignored",
			note: "Không phải giao dịch của cửa hàng",
		},
	);
	assert.ok(
		[200, 201].includes(resolved.status),
		JSON.stringify(resolved.body),
	);
	assert.equal(resolved.body.data.status, "ignored");
});
