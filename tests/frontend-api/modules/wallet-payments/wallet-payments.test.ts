import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import {
	assertNoSecrets,
	connectionInput,
	ref,
} from "../../../backend/modules/payment-gateways/helpers";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/payments.js");
let momoConnection: any;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/payments.js");
	momoConnection = await lib.createPaymentConnection(
		owner.tenantId,
		connectionInput("momo") as any,
	);
});
after(async () => {
	await api.close();
});

test("wallet dashboard/providers/connections/transactions/settings via lib", async () => {
	const providers = await lib.paymentsProviders(
		owner.tenantId,
		"wallet-payments",
	);
	assert.deepEqual(
		providers.map((p) => p.code),
		["momo", "zalopay", "shopeepay"],
	);
	assert.equal(
		providers.find((p) => p.code === "shopeepay")?.status,
		"partner-required",
	);

	const connections = await lib.paymentsConnections(
		owner.tenantId,
		"wallet-payments",
	);
	assert.ok(connections.items.some((c) => c.id === momoConnection.id));
	assert.ok(connections.items.every((c) => c.provider !== "vietqr"));
	assertNoSecrets(connections, "wallet frontend connections");

	const dashboard = await lib.paymentsDashboard(
		owner.tenantId,
		"wallet-payments",
	);
	assert.ok(dashboard.totals);
	assertNoSecrets(dashboard, "wallet frontend dashboard");

	const settings = await lib.paymentsSettings(
		owner.tenantId,
		"wallet-payments",
	);
	assert.equal(typeof settings.simulatorEnabled, "boolean");

	const transactions = await lib.paymentsTransactions(
		owner.tenantId,
		"wallet-payments",
	);
	assert.ok(Array.isArray(transactions.items));
	const refunds = await lib.paymentsRefunds(
		owner.tenantId,
		"wallet-payments",
	);
	assert.ok(Array.isArray(refunds.items));
});

test("wallet transaction lifecycle via lib (simulator seed, query/cancel/refund)", async () => {
	const pending = await lib.runPaymentSimulator(owner.tenantId, {
		connectionId: momoConnection.id,
		scenario: "pending",
		amount: 150_000,
		reference: ref("FE-WALLET-PENDING"),
	});
	const list = await lib.paymentsTransactions(
		owner.tenantId,
		"wallet-payments",
		{
			provider: "momo",
			status: "pending",
		},
	);
	assert.ok(list.items.some((tx) => tx.id === pending.id));
	const got = await lib.paymentTransaction(
		owner.tenantId,
		"wallet-payments",
		pending.id,
	);
	assert.equal(got.provider, "momo");
	const queried = await lib.queryPaymentTransaction(
		owner.tenantId,
		"wallet-payments",
		pending.id,
	);
	assert.equal(queried.status, "pending");
	const cancelled = await lib.cancelPaymentTransaction(
		owner.tenantId,
		"wallet-payments",
		pending.id,
	);
	assert.equal(cancelled.status, "cancelled");

	const paid = await lib.runPaymentSimulator(owner.tenantId, {
		connectionId: momoConnection.id,
		scenario: "paid",
		amount: 180_000,
		reference: ref("FE-WALLET-PAID"),
	});
	const refund = await lib.refundPaymentTransaction(
		owner.tenantId,
		"wallet-payments",
		paid.id,
		{ amount: 180_000, reason: "Hoàn ví frontend" },
	);
	assert.equal(refund.status, "succeeded");
	const refunds = await lib.paymentsRefunds(
		owner.tenantId,
		"wallet-payments",
	);
	assert.ok(refunds.items.some((r) => r.id === refund.id));
});

test("wallet error mapping: validation and partner-required session", async () => {
	await assert.rejects(
		lib.createPaymentSession(owner.tenantId, "wallet-payments", {
			connectionId: momoConnection.id,
			amount: -1,
			reference: ref("FE-WALLET-BAD"),
		}),
		(error: any) =>
			error.status === 400 && error.code === "VALIDATION_FAILED",
	);
	await assert.rejects(
		lib.createPaymentSession(owner.tenantId, "wallet-payments", {
			connectionId: "khong-ton-tai",
			amount: 100_000,
			reference: ref("FE-WALLET-404"),
		}),
		(error: any) => error.status === 404,
	);
});
