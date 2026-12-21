import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import {
	BANK,
	MOMO,
	assertNoSecrets,
	assertVietQrPayload,
	connectionInput,
	momoIpn,
	numericRef,
	payosWebhook,
	ref,
	sepayHeaders,
	sepayPayload,
	vnpayIpnQuery,
	zaloCallback,
} from "./helpers";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
const connections = new Map<string, any>();

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/payment-gateways`;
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
function expectError(res: ApiResponse, status: number, code: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assertEnvelope(res.body, code);
	assert.equal(res.body.error.code, code, JSON.stringify(res.body));
}
function fieldNames(res: ApiResponse): string[] {
	return (res.body.error.details.fields as any[]).map((f) => f.field);
}
async function createConnection(
	provider: string,
	overrides: Record<string, unknown> = {},
): Promise<any> {
	const res = await req(
		"POST",
		`${base}/connections`,
		connectionInput(provider, overrides),
	);
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assertNoSecrets(res.body, `create ${provider} connection`);
	// Only the default sandbox connection is cached for reuse; a
	// production/throwaway variant must not shadow it.
	if (overrides.environment === undefined)
		connections.set(provider, res.body.data);
	return res.body.data;
}
async function conn(provider: string): Promise<any> {
	return connections.get(provider) ?? createConnection(provider);
}
async function simulator(
	connectionId: string,
	scenario: string,
	amount = 100_000,
	reference = ref(`SIM-${scenario.toUpperCase()}`),
): Promise<any> {
	const res = await req("POST", `${base}/simulator/scenarios`, {
		connectionId,
		scenario,
		amount,
		reference,
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}
async function getTx(id: string): Promise<any> {
	const res = await req("GET", `${base}/transactions/${id}`);
	assert.equal(res.status, 200, JSON.stringify(res.body));
	return res.body.data;
}
async function createTx(
	connectionId: string,
	body: Record<string, unknown>,
): Promise<any> {
	const res = await req("POST", `${base}/transactions`, {
		connectionId,
		...body,
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assertNoSecrets(res.body, "create transaction");
	return res.body.data;
}
function webhook(
	provider: string,
	payload: unknown,
	headers?: Record<string, string>,
): Promise<ApiResponse> {
	// Public route: no session token, provider signature is the auth.
	return api.request("POST", `${base}/webhooks/${provider}`, {
		body: payload,
		headers,
	});
}

test("route matrix: every payment-gateways route (26)", async () => {
	const routes = await runRouteMatrix(api, "payment-gateways", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 26);
	const publicRoutes = routes.filter((r) => r.publicRoute);
	assert.deepEqual(publicRoutes.map((r) => `${r.method} ${r.path}`).sort(), [
		`GET orgs/:orgId/payment-gateways/webhooks/vnpay`,
		`POST orgs/:orgId/payment-gateways/webhooks/:provider`,
	]);
	for (const route of routes.filter((r) => !r.publicRoute)) {
		assert.ok(
			route.permission === "payment-gateways.read" ||
				route.permission === "payment-gateways.manage",
			`${route.method} ${route.path} permission ${route.permission}`,
		);
	}
});

test("providers registry: 7 providers, ShopeePay partner-required and unconnectable", async () => {
	const res = await req("GET", `${base}/providers`);
	assert.equal(res.status, 200);
	const providers = res.body.data as any[];
	assert.deepEqual(
		providers.map((p) => p.code),
		["momo", "zalopay", "shopeepay", "vnpay", "vietqr", "sepay", "payos"],
	);
	const shopee = providers.find((p) => p.code === "shopeepay");
	assert.equal(shopee.status, "partner-required");
	assert.equal(shopee.sandboxAvailable, false);
	for (const provider of providers.filter((p) => p.code !== "shopeepay")) {
		assert.equal(provider.status, "ready", provider.code);
		assert.ok(provider.credentialFields.length >= 0);
		assert.deepEqual(provider.environments, ["sandbox", "production"]);
	}
	expectError(
		await req("POST", `${base}/connections`, connectionInput("shopeepay")),
		422,
		"PROVIDER_PARTNER_REQUIRED",
	);
	expectError(
		await req("POST", `${base}/transactions`, {
			provider: "shopeepay",
			environment: "sandbox",
			amount: 100_000,
			reference: ref("SHOPEE"),
		}),
		422,
		"PROVIDER_PARTNER_REQUIRED",
	);
});

test("connection lifecycle: CRUD, masked secrets, PATCH keeps secret, test/enable/disable/delete", async () => {
	const created = await createConnection("momo");
	assert.equal(created.status, "ready");
	assert.equal(created.enabled, true);
	assert.equal(created.environment, "sandbox");
	const secretField = created.credentialFields.find(
		(f: any) => f.key === "secretKey",
	);
	assert.equal(secretField.configured, true);
	assert.equal(secretField.maskedValue, `****${MOMO.secretKey.slice(-4)}`);
	assert.ok(!JSON.stringify(created).includes(MOMO.secretKey));

	const got = await req("GET", `${base}/connections/${created.id}`);
	assert.equal(got.status, 200);
	assertNoSecrets(got.body, "get connection");

	// PATCH displayName + empty credentials keeps the stored secret.
	const patched = await req("PATCH", `${base}/connections/${created.id}`, {
		displayName: "Ví MoMo đã đổi tên",
		credentials: { secretKey: "" },
	});
	assert.equal(patched.status, 200, JSON.stringify(patched.body));
	assert.equal(patched.body.data.displayName, "Ví MoMo đã đổi tên");
	assert.equal(
		patched.body.data.credentialFields.find(
			(f: any) => f.key === "secretKey",
		).maskedValue,
		secretField.maskedValue,
		"empty credential keeps the old secret",
	);
	connections.set("momo", patched.body.data);

	const tested = await req(
		"POST",
		`${base}/connections/${created.id}/test`,
		{},
	);
	assert.ok([200, 201].includes(tested.status), JSON.stringify(tested.body));
	assert.equal(tested.body.data.test.status, "ready");
	assert.equal(tested.body.data.test.live, false);
	assertNoSecrets(tested.body, "test connection");

	const disabled = await req(
		"POST",
		`${base}/connections/${created.id}/disable`,
		{},
	);
	assert.equal(disabled.body.data.enabled, false);
	assert.equal(disabled.body.data.status, "disabled");
	// A disabled connection cannot create transactions.
	expectError(
		await req("POST", `${base}/transactions`, {
			connectionId: created.id,
			amount: 100_000,
			reference: ref("DISABLED"),
		}),
		422,
		"CONNECTION_NOT_READY",
	);
	const enabled = await req(
		"POST",
		`${base}/connections/${created.id}/enable`,
		{},
	);
	assert.equal(enabled.body.data.enabled, true);
	assert.equal(enabled.body.data.status, "ready");
	connections.set("momo", enabled.body.data);

	// Delete a throwaway connection; afterwards it is gone.
	const throwaway = await req(
		"POST",
		`${base}/connections`,
		connectionInput("vnpay", { displayName: "VNPay tạm xoá" }),
	);
	assert.equal(throwaway.status, 201);
	const deleted = await req(
		"DELETE",
		`${base}/connections/${throwaway.body.data.id}`,
	);
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
	assert.equal(deleted.body.data.deleted, true);
	expectError(
		await req("GET", `${base}/connections/${throwaway.body.data.id}`),
		404,
		"NOT_FOUND",
	);
});

test("not-configured connection: test reports missing, enable refused until credentials saved", async () => {
	const res = await req(
		"POST",
		`${base}/connections`,
		connectionInput("zalopay", {
			credentials: {},
			displayName: "ZaloPay chưa cấu hình",
		}),
	);
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assert.equal(res.body.data.status, "not-configured");
	const id = res.body.data.id;
	const tested = await req("POST", `${base}/connections/${id}/test`, {});
	assert.equal(tested.body.data.test.status, "error");
	assert.ok(tested.body.data.test.missing.includes("credentials.key1"));
	await req("POST", `${base}/connections/${id}/disable`, {});
	expectError(
		await req("POST", `${base}/connections/${id}/enable`, {}),
		422,
		"CONNECTION_NOT_CONFIGURED",
	);
	const fixed = await req("PATCH", `${base}/connections/${id}`, {
		credentials: connectionInput("zalopay").credentials,
	});
	assert.equal(fixed.status, 200, JSON.stringify(fixed.body));
	const enabled = await req("POST", `${base}/connections/${id}/enable`, {});
	assert.equal(enabled.body.data.status, "ready");
	connections.set("zalopay", enabled.body.data);
});

test("validation: all field errors together (connection, config, credentials, transaction)", async () => {
	const badConnection = await req("POST", `${base}/connections`, {
		provider: "khong-co",
		environment: "staging",
		displayName: "X",
		enabled: "yes",
	});
	expectError(badConnection, 400, "VALIDATION_FAILED");
	for (const field of ["provider", "environment", "enabled"]) {
		assert.ok(fieldNames(badConnection).includes(field), field);
	}

	const badConfig = await req(
		"POST",
		`${base}/connections`,
		connectionInput("vietqr", {
			config: {
				bankBin: "123",
				accountNo: "abc",
				accountName: "!",
				returnUrl: "javascript:alert(1)",
				webhookBaseUrl: "https://user:pass@api.example.com",
			},
		}),
	);
	expectError(badConfig, 400, "VALIDATION_FAILED");
	for (const field of [
		"config.bankBin",
		"config.accountNo",
		"config.accountName",
		"config.returnUrl",
		"config.webhookBaseUrl",
	]) {
		assert.ok(
			fieldNames(badConfig).includes(field),
			`${field} in ${fieldNames(badConfig)}`,
		);
	}
	// Unknown BIN (well-formed but unsupported) and unknown config key.
	const unknownBin = await req(
		"POST",
		`${base}/connections`,
		connectionInput("vietqr", {
			config: {
				bankBin: "999999",
				accountNo: BANK.accountNo,
				accountName: BANK.accountName,
				evil: 1,
			},
		}),
	);
	expectError(unknownBin, 400, "VALIDATION_FAILED");
	assert.ok(fieldNames(unknownBin).includes("config.bankBin"));
	assert.ok(fieldNames(unknownBin).includes("config.evil"));

	const badCredentials = await req(
		"POST",
		`${base}/connections`,
		connectionInput("zalopay", {
			credentials: {
				appId: "khong-phai-so",
				key1: "k1",
				key2: "k2",
				unknown: "x",
			},
		}),
	);
	expectError(badCredentials, 400, "VALIDATION_FAILED");
	assert.ok(fieldNames(badCredentials).includes("credentials.appId"));
	assert.ok(fieldNames(badCredentials).includes("credentials.unknown"));

	// Production requires HTTPS; sandbox allows http://localhost only.
	const prodHttp = await req(
		"POST",
		`${base}/connections`,
		connectionInput("vnpay", {
			environment: "production",
			config: { returnUrl: "http://shop.example.com/return" },
		}),
	);
	expectError(prodHttp, 400, "VALIDATION_FAILED");
	assert.ok(fieldNames(prodHttp).includes("config.returnUrl"));
	const sandboxLocalhost = await req(
		"POST",
		`${base}/connections`,
		connectionInput("vietqr", {
			displayName: "VietQR localhost",
			config: {
				...BANK,
				returnUrl: "http://localhost:13000/return",
			},
		}),
	);
	assert.equal(
		sandboxLocalhost.status,
		201,
		JSON.stringify(sandboxLocalhost.body),
	);

	const vietqr = await conn("vietqr");
	const badTx = await req("POST", `${base}/transactions`, {
		connectionId: vietqr.id,
		amount: 100.5,
		currency: "USD",
		reference: "bad ref!",
		channel: "khong-co",
		expiresInMinutes: 0,
		customerEmail: "khong-phai-email",
		customerPhone: "abc",
		idempotencyKey: "short",
		returnUrl: "javascript:alert(1)",
		cancelUrl: "http://evil.example.com/cancel",
	});
	expectError(badTx, 400, "VALIDATION_FAILED");
	for (const field of [
		"amount",
		"currency",
		"reference",
		"channel",
		"expiresInMinutes",
		"customerEmail",
		"customerPhone",
		"idempotencyKey",
		"returnUrl",
		"cancelUrl",
	]) {
		assert.ok(
			fieldNames(badTx).includes(field),
			`${field} in ${fieldNames(badTx)}`,
		);
	}
	for (const amount of [-1000, 0, "100000", null]) {
		const res = await req("POST", `${base}/transactions`, {
			connectionId: vietqr.id,
			amount,
			reference: ref("BADAMT"),
		});
		expectError(res, 400, "VALIDATION_FAILED");
		assert.ok(fieldNames(res).includes("amount"));
	}
	// data: URL (open-redirect / XSS vector) is refused too.
	const dataUrl = await req("POST", `${base}/transactions`, {
		connectionId: vietqr.id,
		amount: 100_000,
		reference: ref("DATAURL"),
		returnUrl: "data:text/html,<script>alert(1)</script>",
	});
	expectError(dataUrl, 400, "VALIDATION_FAILED");
	assert.ok(fieldNames(dataUrl).includes("returnUrl"));
});

test("tenant isolation / IDOR: other tenant sees nothing and cannot act on ids", async () => {
	const momo = await conn("momo");
	const sim = await simulator(momo.id, "paid", 100_000);
	const otherBase = `/orgs/${other.tenantId}/payment-gateways`;
	for (const [method, path, body] of [
		["GET", `${otherBase}/connections/${momo.id}`, undefined],
		[
			"PATCH",
			`${otherBase}/connections/${momo.id}`,
			{ displayName: "Chiếm quyền" },
		],
		["DELETE", `${otherBase}/connections/${momo.id}`, undefined],
		["GET", `${otherBase}/transactions/${sim.transaction.id}`, undefined],
		["POST", `${otherBase}/transactions/${sim.transaction.id}/cancel`, {}],
		[
			"POST",
			`${otherBase}/transactions/${sim.transaction.id}/refunds`,
			{ amount: 1 },
		],
		[
			"POST",
			`${otherBase}/simulator/scenarios`,
			{ connectionId: momo.id, scenario: "paid" },
		],
		[
			"POST",
			`${otherBase}/reconciliation/${randomUUID()}/resolve`,
			{ action: "resolved" },
		],
	] as const) {
		const res = await req(method, path, body, other.token);
		assert.equal(
			res.status,
			404,
			`${method} ${path}: ${JSON.stringify(res.body)}`,
		);
		assert.equal(res.body.error.code, "NOT_FOUND");
	}
	const otherList = await req(
		"GET",
		`${otherBase}/transactions`,
		undefined,
		other.token,
	);
	assert.ok(
		!otherList.body.data.items.some(
			(tx: any) => tx.id === sim.transaction.id,
		),
		"transaction must not leak across tenants",
	);
	const otherConns = await req(
		"GET",
		`${otherBase}/connections`,
		undefined,
		other.token,
	);
	assert.ok(!otherConns.body.data.items.some((c: any) => c.id === momo.id));
	// Owner token against another org path is forbidden outright.
	const cross = await req(
		"GET",
		`${otherBase}/dashboard`,
		undefined,
		owner.token,
	);
	assert.equal(cross.status, 403);
});

test("search without diacritics, filters, newest-first sort, pagination", async () => {
	const vietqr = await conn("vietqr");
	const a = await createTx(vietqr.id, {
		amount: 110_000,
		reference: ref("SEARCH-A"),
		description: "Thanh toán đơn hàng đặc biệt",
	});
	const b = await createTx(vietqr.id, {
		amount: 120_000,
		reference: ref("SEARCH-B"),
		description: "Thanh toán đơn hàng đặc biệt",
	});
	const search = await req(
		"GET",
		`${base}/transactions?q=${encodeURIComponent("  THANH   toan don hang dac biet ")}&provider=vietqr&status=pending&pageSize=50`,
	);
	assert.equal(search.status, 200, JSON.stringify(search.body));
	const ids = search.body.data.items.map((tx: any) => tx.id);
	assert.ok(
		ids.includes(a.id) && ids.includes(b.id),
		"diacritic-free search matches",
	);
	assert.equal(search.body.data.page, 1);
	assert.equal(search.body.data.pageSize, 50);
	assert.ok(search.body.data.total >= 2);
	const stamps = search.body.data.items.map((tx: any) => tx.createdAt);
	assert.deepEqual(stamps, [...stamps].sort().reverse(), "newest first");

	const page1 = await req("GET", `${base}/transactions?page=1&pageSize=2`);
	assert.equal(page1.body.data.items.length, 2);
	assert.ok(page1.body.data.total > 2);
	const page2 = await req("GET", `${base}/transactions?page=2&pageSize=2`);
	assert.equal(page2.body.data.page, 2);
	assert.ok(
		!page2.body.data.items.some((tx: any) =>
			page1.body.data.items.some((otherTx: any) => otherTx.id === tx.id),
		),
		"pages do not overlap",
	);
	const badQuery = await req(
		"GET",
		`${base}/transactions?status=khong-co&page=0`,
	);
	expectError(badQuery, 400, "VALIDATION_FAILED");

	const connSearch = await req(
		"GET",
		`${base}/connections?q=${encodeURIComponent("vi momo")}&provider=momo&environment=sandbox`,
	);
	assert.ok(
		connSearch.body.data.items.some((c: any) => c.provider === "momo"),
		"connection search without diacritics",
	);
	assertNoSecrets(connSearch.body, "connections list");
});

test("simulator: every scenario drives the state machine (sandbox only)", async () => {
	const momo = await conn("momo");
	const expected: Record<string, string> = {
		paid: "paid",
		failed: "failed",
		pending: "pending",
		expired: "expired",
		cancelled: "cancelled",
		"refund-pending": "paid",
		"refund-partial": "partially-refunded",
		"refund-full": "refunded",
		"duplicate-webhook": "paid",
		"forged-webhook": "pending",
		unmatched: "pending",
		"amount-mismatch": "pending",
	};
	for (const [scenario, status] of Object.entries(expected)) {
		const result = await simulator(momo.id, scenario, 100_000);
		assert.equal(result.transaction.status, status, scenario);
		assert.equal(result.transaction.simulated, true, scenario);
		if (scenario === "refund-pending") {
			assert.equal(result.refund.status, "pending");
			assert.equal(result.refund.amount, 100_000);
		}
		if (scenario === "refund-partial") {
			assert.equal(result.refund.status, "succeeded");
			assert.equal(result.refund.amount, 50_000);
			assert.equal(result.transaction.refundedAmount, 50_000);
		}
		if (scenario === "refund-full") {
			assert.equal(result.refund.status, "succeeded");
			assert.equal(result.transaction.refundedAmount, 100_000);
		}
		if (scenario === "duplicate-webhook") {
			assert.equal(result.webhookEvent.status, "duplicate");
		}
		if (scenario === "forged-webhook") {
			assert.equal(result.webhookEvent.status, "rejected");
		}
		if (scenario === "unmatched") {
			assert.equal(result.reconciliationItem.type, "unmatched");
			assert.equal(result.reconciliationItem.status, "open");
		}
		if (scenario === "amount-mismatch") {
			assert.equal(result.reconciliationItem.type, "amount-mismatch");
			assert.equal(result.reconciliationItem.expectedAmount, 100_000);
			assert.equal(result.reconciliationItem.amount, 101_000);
		}
	}
	expectError(
		await req("POST", `${base}/simulator/scenarios`, {
			connectionId: momo.id,
			scenario: "khong-co",
		}),
		400,
		"VALIDATION_FAILED",
	);

	// Production connection: simulator hard-blocked.
	const prod = await createConnection("vnpay", {
		environment: "production",
		displayName: "VNPay production",
	});
	expectError(
		await req("POST", `${base}/simulator/scenarios`, {
			connectionId: prod.id,
			scenario: "paid",
			amount: 100_000,
			reference: ref("SIM-PROD"),
		}),
		403,
		"SIMULATOR_DISABLED",
	);

	// Settings switch blocks the simulator until re-enabled.
	const off = await req("PATCH", `${base}/settings`, {
		simulatorEnabled: false,
	});
	assert.equal(off.body.data.simulatorEnabled, false);
	try {
		expectError(
			await req("POST", `${base}/simulator/scenarios`, {
				connectionId: momo.id,
				scenario: "paid",
				amount: 100_000,
				reference: ref("SIM-OFF"),
			}),
			403,
			"SIMULATOR_DISABLED",
		);
	} finally {
		const on = await req("PATCH", `${base}/settings`, {
			simulatorEnabled: true,
		});
		assert.equal(on.body.data.simulatorEnabled, true);
	}
});

test("VietQR offline session: EMVCo payload + CRC, never self-paid, query/cancel rules", async () => {
	const vietqr = await conn("vietqr");
	const reference = ref("VIETQR");
	const tx = await createTx(vietqr.id, {
		amount: 150_000,
		reference,
		description: "Thanh toán VietQR",
	});
	assert.equal(tx.status, "pending");
	assertVietQrPayload(tx.qrPayload, {
		bankBin: BANK.bankBin,
		accountNo: BANK.accountNo,
		amount: 150_000,
		reference,
	});
	assert.equal(tx.bank.bin, BANK.bankBin);
	assert.equal(tx.bank.accountNo, BANK.accountNo);
	const queried = await req(
		"POST",
		`${base}/transactions/${tx.id}/query`,
		{},
	);
	assert.equal(
		queried.body.data.status,
		"pending",
		"VietQR query never marks paid",
	);
	const cancelled = await req(
		"POST",
		`${base}/transactions/${tx.id}/cancel`,
		{},
	);
	assert.equal(cancelled.body.data.status, "cancelled");

	// Provider+environment resolution picks the ready connection.
	const byProvider = await req("POST", `${base}/transactions`, {
		provider: "vietqr",
		environment: "sandbox",
		amount: 160_000,
		reference: ref("VIETQR-PROVIDER"),
	});
	assert.equal(byProvider.status, 201, JSON.stringify(byProvider.body));
	assert.equal(byProvider.body.data.provider, "vietqr");

	// A paid transaction cannot be cancelled.
	const momo = await conn("momo");
	const paid = await simulator(momo.id, "paid", 100_000);
	expectError(
		await req(
			"POST",
			`${base}/transactions/${paid.transaction.id}/cancel`,
			{},
		),
		409,
		"INVALID_STATE",
	);
});

test("SePay webhook: Apikey auth, paid, duplicate idempotent, mismatch/unmatched/out reconciled", async () => {
	const sepay = await conn("sepay");
	const reference = ref("SEPAY");
	const tx = await createTx(sepay.id, { amount: 210_000, reference });
	assert.equal(tx.status, "pending");
	assertVietQrPayload(tx.qrPayload, {
		bankBin: BANK.bankBin,
		accountNo: BANK.accountNo,
		amount: 210_000,
		reference,
	});
	const queried = await req(
		"POST",
		`${base}/transactions/${tx.id}/query`,
		{},
	);
	assert.equal(
		queried.body.data.status,
		"pending",
		"SePay query never marks paid",
	);

	const payload = sepayPayload({ id: 910001, amount: 210_000, reference });
	const wrongKey = await webhook(
		"sepay",
		payload,
		sepayHeaders("sai-key-hoan-toan"),
	);
	assert.equal(wrongKey.status, 401, JSON.stringify(wrongKey.body));
	assert.equal(
		(await getTx(tx.id)).status,
		"pending",
		"wrong Apikey must not pay",
	);

	const ok = await webhook("sepay", payload, sepayHeaders());
	assert.ok([200, 201].includes(ok.status), JSON.stringify(ok.body));
	assert.equal(ok.body.success, true);
	assert.equal((await getTx(tx.id)).status, "paid");

	const duplicate = await webhook("sepay", payload, sepayHeaders());
	assert.ok(
		[200, 201].includes(duplicate.status),
		JSON.stringify(duplicate.body),
	);
	assert.equal((await getTx(tx.id)).status, "paid");
	const dupEvents = await req(
		"GET",
		`${base}/webhook-events?provider=sepay&status=duplicate`,
	);
	assert.ok(
		dupEvents.body.data.items.length >= 1,
		"duplicate event recorded",
	);

	// Amount mismatch: recorded for reconciliation, not paid.
	const mismatchRef = ref("SEPAY-MISMATCH");
	const mismatchTx = await createTx(sepay.id, {
		amount: 220_000,
		reference: mismatchRef,
	});
	const mismatch = await webhook(
		"sepay",
		sepayPayload({ id: 910002, amount: 221_000, reference: mismatchRef }),
		sepayHeaders(),
	);
	assert.ok(
		[200, 201].includes(mismatch.status),
		JSON.stringify(mismatch.body),
	);
	assert.equal((await getTx(mismatchTx.id)).status, "pending");
	const recon = await req(
		"GET",
		`${base}/reconciliation?type=amount-mismatch&provider=sepay&q=${mismatchRef}`,
	);
	assert.ok(
		recon.body.data.items.some(
			(item: any) =>
				item.transactionId === mismatchTx.id && item.status === "open",
		),
		"amount mismatch lands in reconciliation",
	);

	// Unmatched reference and outgoing transfer never pay.
	const unmatched = await webhook(
		"sepay",
		sepayPayload({
			id: 910003,
			amount: 230_000,
			reference: ref("SEPAY-UNKNOWN"),
		}),
		sepayHeaders(),
	);
	assert.ok(
		[200, 201].includes(unmatched.status),
		JSON.stringify(unmatched.body),
	);
	const unmatchedRecon = await req(
		"GET",
		`${base}/reconciliation?type=unmatched&provider=sepay`,
	);
	assert.ok(unmatchedRecon.body.data.items.length >= 1);

	const outRef = ref("SEPAY-OUT");
	const outTx = await createTx(sepay.id, {
		amount: 240_000,
		reference: outRef,
	});
	await webhook(
		"sepay",
		sepayPayload({
			id: 910004,
			amount: 240_000,
			reference: outRef,
			transferType: "out",
		}),
		sepayHeaders(),
	);
	assert.equal(
		(await getTx(outTx.id)).status,
		"pending",
		"transferType out must not pay",
	);
});

test("MoMo IPN: signed pays, forged rejected, duplicate idempotent, mismatch/unmatched reconciled", async () => {
	const momo = await conn("momo");
	const pending = await simulator(momo.id, "pending", 310_000);
	const reference = pending.transaction.reference;
	const forged = await webhook(
		"momo",
		momoIpn({
			reference,
			amount: 310_000,
			transId: 920001,
			secretKey: "forged-secret",
		}),
	);
	assert.equal(forged.status, 400, JSON.stringify(forged.body));
	assert.equal(forged.body.error.code, "INVALID_SIGNATURE");
	assert.equal((await getTx(pending.transaction.id)).status, "pending");
	const rejected = await req(
		"GET",
		`${base}/webhook-events?provider=momo&status=rejected&q=${reference}`,
	);
	assert.ok(
		rejected.body.data.items.length >= 1,
		"forged event recorded as rejected",
	);

	const payload = momoIpn({ reference, amount: 310_000, transId: 920002 });
	const ok = await webhook("momo", payload);
	assert.ok([200, 201].includes(ok.status), JSON.stringify(ok.body));
	assert.equal(ok.body.resultCode, 0);
	assert.ok(ok.body.signature, "MoMo ack is signed");
	const paid = await getTx(pending.transaction.id);
	assert.equal(paid.status, "paid");
	assert.equal(paid.providerTransactionId, "920002");

	const duplicate = await webhook("momo", payload);
	assert.ok(
		[200, 201].includes(duplicate.status),
		JSON.stringify(duplicate.body),
	);
	assert.equal(duplicate.body.resultCode, 0);
	assert.equal((await getTx(pending.transaction.id)).status, "paid");

	const mismatch = await simulator(momo.id, "pending", 320_000);
	await webhook(
		"momo",
		momoIpn({
			reference: mismatch.transaction.reference,
			amount: 321_000,
			transId: 920003,
		}),
	);
	assert.equal((await getTx(mismatch.transaction.id)).status, "pending");
	const recon = await req(
		"GET",
		`${base}/reconciliation?type=amount-mismatch&provider=momo&q=${mismatch.transaction.reference}`,
	);
	assert.ok(recon.body.data.items.length >= 1);

	const unknownRef = ref("MOMO-UNKNOWN");
	const unmatched = await webhook(
		"momo",
		momoIpn({ reference: unknownRef, amount: 330_000, transId: 920004 }),
	);
	assert.ok(
		[200, 201].includes(unmatched.status),
		JSON.stringify(unmatched.body),
	);
	const unmatchedRecon = await req(
		"GET",
		`${base}/reconciliation?type=unmatched&provider=momo&q=${unknownRef}`,
	);
	assert.ok(unmatchedRecon.body.data.items.length >= 1);
});

test("ZaloPay callback: mac key2 pays, forged rejected, duplicate/mismatch/unmatched handled", async () => {
	const zalo = await conn("zalopay");
	const pending = await simulator(zalo.id, "pending", 410_000);
	const appTransId = pending.transaction.providerReference;
	assert.ok(appTransId, "providerReference exposed for app_trans_id");

	const forged = await webhook(
		"zalopay",
		zaloCallback({
			appTransId,
			amount: 410_000,
			zpTransId: 930001,
			key2: "forged",
		}),
	);
	assert.ok([200, 201].includes(forged.status), JSON.stringify(forged.body));
	assert.equal(forged.body.return_code, 0);
	assert.equal((await getTx(pending.transaction.id)).status, "pending");

	const payload = zaloCallback({
		appTransId,
		amount: 410_000,
		zpTransId: 930002,
	});
	const ok = await webhook("zalopay", payload);
	assert.equal(ok.body.return_code, 1, JSON.stringify(ok.body));
	const paid = await getTx(pending.transaction.id);
	assert.equal(paid.status, "paid");
	assert.equal(paid.providerTransactionId, "930002");

	const duplicate = await webhook("zalopay", payload);
	assert.equal(duplicate.body.return_code, 1);
	assert.equal((await getTx(pending.transaction.id)).status, "paid");

	const mismatch = await simulator(zalo.id, "pending", 420_000);
	await webhook(
		"zalopay",
		zaloCallback({
			appTransId: mismatch.transaction.providerReference,
			amount: 421_000,
			zpTransId: 930003,
		}),
	);
	assert.equal((await getTx(mismatch.transaction.id)).status, "pending");
	const recon = await req(
		"GET",
		`${base}/reconciliation?type=amount-mismatch&provider=zalopay`,
	);
	assert.ok(
		recon.body.data.items.some(
			(item: any) => item.transactionId === mismatch.transaction.id,
		),
	);

	const unmatched = await webhook(
		"zalopay",
		zaloCallback({
			appTransId: ref("ZALO-UNKNOWN"),
			amount: 430_000,
			zpTransId: 930004,
		}),
	);
	assert.equal(unmatched.body.return_code, 1);
	const unmatchedRecon = await req(
		"GET",
		`${base}/reconciliation?type=unmatched&provider=zalopay`,
	);
	assert.ok(unmatchedRecon.body.data.items.length >= 1);
});

test("VNPay IPN (GET): signed pays with RspCode, forged 97, duplicate 02, mismatch 04, unmatched 01", async () => {
	const vnpay = await conn("vnpay");
	const reference = ref("VNPAY");
	const tx = await createTx(vnpay.id, { amount: 510_000, reference });
	assert.equal(tx.status, "pending");
	assert.ok(tx.checkoutUrl.includes("sandbox.vnpayment.vn"), tx.checkoutUrl);
	assert.ok(tx.checkoutUrl.includes(`vnp_Amount=${510_000 * 100}`));
	assert.ok(tx.checkoutUrl.includes("vnp_SecureHash="));

	const forged = await api.request(
		"GET",
		`${base}/webhooks/vnpay?${vnpayIpnQuery({ reference, amount: 510_000, hashSecret: "forged" })}`,
		{},
	);
	assert.equal(forged.status, 200, JSON.stringify(forged.body));
	assert.equal(forged.body.RspCode, "97");
	assert.equal((await getTx(tx.id)).status, "pending");

	const query = vnpayIpnQuery({
		reference,
		amount: 510_000,
		transactionNo: "14000011",
	});
	const ok = await api.request("GET", `${base}/webhooks/vnpay?${query}`, {});
	assert.equal(ok.body.RspCode, "00", JSON.stringify(ok.body));
	assert.equal((await getTx(tx.id)).status, "paid");

	const duplicate = await api.request(
		"GET",
		`${base}/webhooks/vnpay?${query}`,
		{},
	);
	assert.equal(duplicate.body.RspCode, "02");
	assert.equal((await getTx(tx.id)).status, "paid");

	const mismatchRef = ref("VNPAY-MISMATCH");
	const mismatchTx = await createTx(vnpay.id, {
		amount: 520_000,
		reference: mismatchRef,
	});
	const mismatch = await api.request(
		"GET",
		`${base}/webhooks/vnpay?${vnpayIpnQuery({ reference: mismatchRef, amount: 521_000, transactionNo: "14000012" })}`,
		{},
	);
	assert.equal(mismatch.body.RspCode, "04");
	assert.equal((await getTx(mismatchTx.id)).status, "pending");

	const unknownRef = ref("VNPAY-UNKNOWN");
	const unmatched = await api.request(
		"GET",
		`${base}/webhooks/vnpay?${vnpayIpnQuery({ reference: unknownRef, amount: 530_000, transactionNo: "14000013" })}`,
		{},
	);
	assert.equal(unmatched.body.RspCode, "01");
	const recon = await req(
		"GET",
		`${base}/reconciliation?type=unmatched&provider=vnpay&q=${unknownRef}`,
	);
	assert.ok(recon.body.data.items.length >= 1);
});

test("payOS webhook: signed pays, forged rejected, duplicate/mismatch/unmatched handled", async () => {
	const payos = await conn("payos");
	const reference = numericRef();
	const pending = await simulator(payos.id, "pending", 610_000, reference);
	const orderCode = Number(pending.transaction.providerReference);
	assert.equal(orderCode, Number(reference));

	const forged = await webhook(
		"payos",
		payosWebhook({ orderCode, amount: 610_000, checksumKey: "forged" }),
	);
	assert.equal(forged.status, 400, JSON.stringify(forged.body));
	assert.equal(forged.body.error.code, "INVALID_SIGNATURE");
	assert.equal((await getTx(pending.transaction.id)).status, "pending");

	const payload = payosWebhook({ orderCode, amount: 610_000 });
	const ok = await webhook("payos", payload);
	assert.ok([200, 201].includes(ok.status), JSON.stringify(ok.body));
	assert.equal(ok.body.success, true);
	assert.equal((await getTx(pending.transaction.id)).status, "paid");

	const duplicate = await webhook("payos", payload);
	assert.ok(
		[200, 201].includes(duplicate.status),
		JSON.stringify(duplicate.body),
	);
	assert.equal((await getTx(pending.transaction.id)).status, "paid");

	const mismatchRef = numericRef();
	const mismatch = await simulator(payos.id, "pending", 620_000, mismatchRef);
	await webhook(
		"payos",
		payosWebhook({
			orderCode: Number(mismatch.transaction.providerReference),
			amount: 621_000,
			reference: `FT${mismatchRef}X`,
		}),
	);
	assert.equal((await getTx(mismatch.transaction.id)).status, "pending");
	const recon = await req(
		"GET",
		`${base}/reconciliation?type=amount-mismatch&provider=payos`,
	);
	assert.ok(
		recon.body.data.items.some(
			(item: any) => item.transactionId === mismatch.transaction.id,
		),
	);

	const unknownCode = Number(numericRef());
	await webhook(
		"payos",
		payosWebhook({
			orderCode: unknownCode,
			amount: 630_000,
			reference: `FT${unknownCode}U`,
		}),
	);
	const unmatchedRecon = await req(
		"GET",
		`${base}/reconciliation?type=unmatched&provider=payos&q=${unknownCode}`,
	);
	assert.ok(unmatchedRecon.body.data.items.length >= 1);
});

test("refunds: over-refund refused, partial/full, manual complete, double-refund race", async () => {
	const momo = await conn("momo");
	const paid = await simulator(momo.id, "paid", 200_000);
	const txId = paid.transaction.id;
	expectError(
		await req("POST", `${base}/transactions/${txId}/refunds`, {
			amount: 200_001,
		}),
		422,
		"REFUND_EXCEEDS_AMOUNT",
	);
	const partial = await req("POST", `${base}/transactions/${txId}/refunds`, {
		amount: 50_000,
		reason: "Hoàn một phần",
	});
	assert.equal(partial.status, 201, JSON.stringify(partial.body));
	assert.equal(partial.body.data.status, "succeeded");
	let tx = await getTx(txId);
	assert.equal(tx.status, "partially-refunded");
	assert.equal(tx.refundedAmount, 50_000);
	assert.equal(tx.refundableAmount, 150_000);
	expectError(
		await req("POST", `${base}/transactions/${txId}/refunds`, {
			amount: 150_001,
		}),
		422,
		"REFUND_EXCEEDS_AMOUNT",
	);
	const rest = await req("POST", `${base}/transactions/${txId}/refunds`, {
		amount: 150_000,
	});
	assert.equal(rest.body.data.status, "succeeded");
	tx = await getTx(txId);
	assert.equal(tx.status, "refunded");
	const extra = await req("POST", `${base}/transactions/${txId}/refunds`, {
		amount: 1,
	});
	assert.ok(
		extra.status >= 400 && extra.status < 500,
		`extra refund ${extra.status}`,
	);

	const refunds = await req("GET", `${base}/refunds?transactionId=${txId}`);
	assert.equal(refunds.body.data.total, 2);

	// Manual completion of a pending refund (simulator refund-pending).
	const pendingRefund = await simulator(momo.id, "refund-pending", 100_000);
	assert.equal(pendingRefund.refund.status, "pending");
	const completed = await req(
		"POST",
		`${base}/refunds/${pendingRefund.refund.id}/complete`,
		{},
	);
	assert.ok(
		[200, 201].includes(completed.status),
		JSON.stringify(completed.body),
	);
	assert.equal(completed.body.data.status, "succeeded");
	assert.equal(
		(await getTx(pendingRefund.transaction.id)).status,
		"refunded",
	);
	const completedAgain = await req(
		"POST",
		`${base}/refunds/${pendingRefund.refund.id}/complete`,
		{},
	);
	assert.equal(
		completedAgain.body.data.status,
		"succeeded",
		"complete is idempotent",
	);

	// Bank-transfer refund stays pending until manually completed.
	const sepay = await conn("sepay");
	const sepayRef = ref("SEPAY-REFUND");
	const sepayTx = await createTx(sepay.id, {
		amount: 710_000,
		reference: sepayRef,
	});
	await webhook(
		"sepay",
		sepayPayload({ id: 910010, amount: 710_000, reference: sepayRef }),
		sepayHeaders(),
	);
	assert.equal((await getTx(sepayTx.id)).status, "paid");
	const manual = await req(
		"POST",
		`${base}/transactions/${sepayTx.id}/refunds`,
		{
			amount: 710_000,
			reason: "Chuyển khoản hoàn tiền thủ công",
		},
	);
	assert.equal(manual.status, 201, JSON.stringify(manual.body));
	assert.equal(manual.body.data.status, "pending", "SePay refund is manual");
	const manualDone = await req(
		"POST",
		`${base}/refunds/${manual.body.data.id}/complete`,
		{},
	);
	assert.equal(manualDone.body.data.status, "succeeded");
	assert.equal((await getTx(sepayTx.id)).status, "refunded");

	// Race: two concurrent full refunds, exactly one succeeds.
	const race = await simulator(momo.id, "paid", 300_000);
	const results = await Promise.allSettled([
		req("POST", `${base}/transactions/${race.transaction.id}/refunds`, {
			amount: 300_000,
		}),
		req("POST", `${base}/transactions/${race.transaction.id}/refunds`, {
			amount: 300_000,
		}),
	]);
	const statuses = results.map((r) =>
		r.status === "fulfilled" ? r.value.status : 0,
	);
	assert.equal(
		statuses.filter((s) => s === 201).length,
		1,
		`exactly one refund wins: ${statuses}`,
	);
	assert.equal(statuses.filter((s) => s >= 400 && s < 500).length, 1);
	const raceTx = await getTx(race.transaction.id);
	assert.equal(raceTx.refundedAmount, 300_000);
	assert.equal(raceTx.status, "refunded");
});

test("idempotency: create replay returns same transaction, conflict 409, duplicate reference 409", async () => {
	const vietqr = await conn("vietqr");
	const body = {
		connectionId: vietqr.id,
		amount: 810_000,
		reference: ref("IDEMPOTENT"),
		description: "Đơn idempotent",
		idempotencyKey: `idem-${randomUUID()}`,
	};
	const first = await req("POST", `${base}/transactions`, body);
	assert.equal(first.status, 201, JSON.stringify(first.body));
	const replay = await req("POST", `${base}/transactions`, body);
	assert.equal(replay.status, 201, JSON.stringify(replay.body));
	assert.equal(
		replay.body.data.id,
		first.body.data.id,
		"replay returns the same tx",
	);
	const list = await req("GET", `${base}/transactions?q=${body.reference}`);
	assert.equal(list.body.data.total, 1, "no duplicate transaction created");

	expectError(
		await req("POST", `${base}/transactions`, { ...body, amount: 811_000 }),
		409,
		"IDEMPOTENCY_CONFLICT",
	);
	expectError(
		await req("POST", `${base}/transactions`, {
			connectionId: vietqr.id,
			amount: 810_000,
			reference: body.reference,
		}),
		409,
		"REFERENCE_CONFLICT",
	);
});

test("XSS description sanitized, credentialed/metadata URLs refused, dashboard leaks no secret", async () => {
	const vietqr = await conn("vietqr");
	const tx = await createTx(vietqr.id, {
		amount: 910_000,
		reference: ref("XSS"),
		description: "<script>alert(1)</script>Thanh toán",
	});
	assert.ok(!tx.description.includes("<script>"), tx.description);
	assert.ok(!/[<>]/.test(tx.description), tx.description);

	// SSRF-shaped config: URL carrying credentials is refused outright.
	const credentialed = await req(
		"POST",
		`${base}/connections`,
		connectionInput("momo", {
			displayName: "MoMo SSRF",
			config: {
				webhookBaseUrl:
					"https://user:pass@169.254.169.254/latest/meta-data",
			},
		}),
	);
	expectError(credentialed, 400, "VALIDATION_FAILED");
	assert.ok(fieldNames(credentialed).includes("config.webhookBaseUrl"));

	const dashboard = await req("GET", `${base}/dashboard`);
	assert.equal(dashboard.status, 200);
	assertNoSecrets(dashboard.body, "dashboard");
	assert.ok(dashboard.body.data.totals.transactions > 0);
	assert.ok(dashboard.body.data.totals.paidAmount > 0);
	assert.equal(dashboard.body.data.byDay.length, 14);
	assert.ok(dashboard.body.data.byStatus.paid >= 1);
	assert.ok(Array.isArray(dashboard.body.data.recentTransactions));
});

test("settings + reconciliation resolve/match flows", async () => {
	const settings = await req("GET", `${base}/settings`);
	assert.equal(settings.status, 200);
	assert.equal(typeof settings.body.data.simulatorEnabled, "boolean");
	assert.ok(settings.body.data.autoExpireMinutes >= 1);
	expectError(
		await req("PATCH", `${base}/settings`, { khongCo: true }),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await req("PATCH", `${base}/settings`, { autoExpireMinutes: 0 }),
		400,
		"VALIDATION_FAILED",
	);
	const updated = await req("PATCH", `${base}/settings`, {
		requireManualReviewOnMismatch: true,
		defaultEnvironment: "sandbox",
	});
	assert.equal(updated.body.data.defaultEnvironment, "sandbox");

	// Resolve an open simulator unmatched item, then resolving again conflicts.
	const momo = await conn("momo");
	const unmatched = await simulator(momo.id, "unmatched", 100_000);
	const itemId = unmatched.reconciliationItem.id;
	const resolved = await req(
		"POST",
		`${base}/reconciliation/${itemId}/resolve`,
		{
			action: "resolved",
			note: "Đã kiểm tra thủ công",
		},
	);
	assert.ok(
		[200, 201].includes(resolved.status),
		JSON.stringify(resolved.body),
	);
	assert.equal(resolved.body.data.status, "resolved");
	expectError(
		await req("POST", `${base}/reconciliation/${itemId}/resolve`, {
			action: "resolved",
		}),
		409,
		"INVALID_STATE",
	);

	// Match an unmatched SePay transfer to a pending transaction of same amount.
	const sepay = await conn("sepay");
	const matchRef = ref("SEPAY-MATCH-TARGET");
	const target = await createTx(sepay.id, {
		amount: 777_000,
		reference: matchRef,
	});
	await webhook(
		"sepay",
		sepayPayload({
			id: 910020,
			amount: 777_000,
			reference: ref("SEPAY-NOREF"),
		}),
		sepayHeaders(),
	);
	const open = await req(
		"GET",
		`${base}/reconciliation?type=unmatched&provider=sepay&status=open&pageSize=50`,
	);
	const item = open.body.data.items.find(
		(row: any) => row.amount === 777_000,
	);
	assert.ok(item, "unmatched item for match flow");
	const matched = await req(
		"POST",
		`${base}/reconciliation/${item.id}/resolve`,
		{
			action: "match",
			transactionId: target.id,
		},
	);
	assert.ok(
		[200, 201].includes(matched.status),
		JSON.stringify(matched.body),
	);
	assert.equal(matched.body.data.status, "resolved");
	assert.equal(
		(await getTx(target.id)).status,
		"paid",
		"match settles the transaction",
	);
});
