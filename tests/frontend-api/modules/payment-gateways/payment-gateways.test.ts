import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import {
	MOMO,
	assertNoSecrets,
	connectionInput,
	ref,
	sepayHeaders,
	sepayPayload,
} from "../../../backend/modules/payment-gateways/helpers";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/payments.js");
let momoConnection: any;
let sepayConnection: any;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/payments.js");
});
after(async () => {
	await api.close();
});

test("dashboard/providers/connections through the frontend client", async () => {
	const providers = await lib.paymentsProviders(
		owner.tenantId,
		"payment-gateways",
	);
	assert.equal(providers.length, 7);
	assert.equal(
		providers.find((p) => p.code === "shopeepay")?.status,
		"partner-required",
	);

	const created = await lib.createPaymentConnection(
		owner.tenantId,
		connectionInput("momo") as any,
	);
	momoConnection = created;
	assert.equal(created.status, "ready");
	assertNoSecrets(created, "frontend create connection");
	const secretField = created.credentialFields.find(
		(f) => f.key === "secretKey",
	);
	assert.equal(secretField?.configured, true);
	assert.equal(secretField?.maskedValue, `****${MOMO.secretKey.slice(-4)}`);

	sepayConnection = await lib.createPaymentConnection(
		owner.tenantId,
		connectionInput("sepay") as any,
	);

	const connections = await lib.paymentsConnections(
		owner.tenantId,
		"payment-gateways",
		{
			page: 1,
			pageSize: 20,
		},
	);
	assert.ok(connections.items.some((c) => c.id === momoConnection.id));
	assert.ok(connections.total >= 2);
	assertNoSecrets(connections, "frontend connections list");

	const dashboard = await lib.paymentsDashboard(
		owner.tenantId,
		"payment-gateways",
	);
	assert.ok(dashboard.totals);
	assert.equal(dashboard.byDay.length, 14);
	assertNoSecrets(dashboard, "frontend dashboard");
});

test("connection update/test/enable/disable/delete through the frontend client", async () => {
	const updated = await lib.updatePaymentConnection(
		owner.tenantId,
		momoConnection.id,
		{
			displayName: "Ví MoMo frontend",
		},
	);
	assert.equal(updated.displayName, "Ví MoMo frontend");
	assert.equal(
		updated.credentialFields.find((f) => f.key === "secretKey")
			?.maskedValue,
		`****${MOMO.secretKey.slice(-4)}`,
		"PATCH without credentials keeps the secret",
	);

	const tested: any = await lib.testPaymentConnection(
		owner.tenantId,
		momoConnection.id,
	);
	assert.equal(tested.test.status, "ready");

	const disabled = await lib.setPaymentConnectionEnabled(
		owner.tenantId,
		momoConnection.id,
		false,
	);
	assert.equal(disabled.enabled, false);
	const enabled = await lib.setPaymentConnectionEnabled(
		owner.tenantId,
		momoConnection.id,
		true,
	);
	assert.equal(enabled.enabled, true);
	assert.equal(enabled.status, "ready");

	const throwaway = await lib.createPaymentConnection(
		owner.tenantId,
		connectionInput("vnpay", { displayName: "VNPay frontend tạm" }) as any,
	);
	await lib.deletePaymentConnection(owner.tenantId, throwaway.id);
	const connections = await lib.paymentsConnections(
		owner.tenantId,
		"payment-gateways",
	);
	assert.ok(!connections.items.some((c) => c.id === throwaway.id));
});

test("simulator paid + transactions/refund/webhook-events/reconciliation/settings via lib", async () => {
	const reference = ref("FE-SIM-PAID");
	const tx = await lib.runPaymentSimulator(owner.tenantId, {
		connectionId: momoConnection.id,
		scenario: "paid",
		amount: 200_000,
		reference,
	});
	assert.equal(tx.status, "paid");
	assert.equal(tx.reference, reference);

	const list = await lib.paymentsTransactions(
		owner.tenantId,
		"payment-gateways",
		{
			provider: "momo",
			status: "paid",
		},
	);
	assert.ok(list.items.some((row) => row.id === tx.id));
	const got = await lib.paymentTransaction(
		owner.tenantId,
		"payment-gateways",
		tx.id,
	);
	assert.equal(got.status, "paid");

	const refund = await lib.refundPaymentTransaction(
		owner.tenantId,
		"payment-gateways",
		tx.id,
		{ amount: 50_000, reason: "Hoàn frontend" },
	);
	assert.equal(refund.status, "succeeded");
	const refunds = await lib.paymentsRefunds(
		owner.tenantId,
		"payment-gateways",
	);
	assert.ok(refunds.items.some((r) => r.id === refund.id));
	const afterRefund = await lib.paymentTransaction(
		owner.tenantId,
		"payment-gateways",
		tx.id,
	);
	assert.equal(afterRefund.status, "partially-refunded");

	const events = await lib.paymentsWebhookEvents(owner.tenantId, {
		provider: "momo",
	});
	assert.ok(events.total >= 1);

	// Reconciliation: unmatched simulator item resolved through the lib.
	await lib.runPaymentSimulator(owner.tenantId, {
		connectionId: momoConnection.id,
		scenario: "unmatched",
		amount: 100_000,
		reference: ref("FE-SIM-UNMATCHED"),
	});
	const recon = await lib.paymentsReconciliation(
		owner.tenantId,
		"payment-gateways",
		{
			status: "open",
		},
	);
	assert.ok(recon.items.length >= 1);
	const resolved = await lib.resolvePaymentReconciliation(
		owner.tenantId,
		recon.items[0]!.id,
		{ action: "resolved", note: "Đã xử lý từ frontend test" },
	);
	assert.equal(resolved.status, "resolved");

	const settings = await lib.paymentsSettings(
		owner.tenantId,
		"payment-gateways",
	);
	assert.equal(typeof settings.simulatorEnabled, "boolean");
	const updatedSettings = await lib.updatePaymentsSettings(owner.tenantId, {
		autoExpireMinutes: 45,
	});
	assert.equal(updatedSettings.autoExpireMinutes, 45);
});

test("manual refund completion through the frontend client (SePay paid via webhook)", async () => {
	const reference = ref("FE-SEPAY");
	const tx = await lib.createPaymentSession(
		owner.tenantId,
		"payment-gateways",
		{
			connectionId: sepayConnection.id,
			amount: 210_000,
			reference,
		},
	);
	assert.equal(tx.status, "pending");
	assert.ok(tx.qrPayload);
	const queried = await lib.queryPaymentTransaction(
		owner.tenantId,
		"payment-gateways",
		tx.id,
	);
	assert.equal(queried.status, "pending", "query never marks SePay paid");

	const webhook = await api.request(
		"POST",
		`/orgs/${owner.tenantId}/payment-gateways/webhooks/sepay`,
		{
			body: sepayPayload({ id: 960001, amount: 210_000, reference }),
			headers: sepayHeaders(),
		},
	);
	assert.ok(
		[200, 201].includes(webhook.status),
		JSON.stringify(webhook.body),
	);
	const paid = await lib.paymentTransaction(
		owner.tenantId,
		"payment-gateways",
		tx.id,
	);
	assert.equal(paid.status, "paid");

	const refund = await lib.refundPaymentTransaction(
		owner.tenantId,
		"payment-gateways",
		tx.id,
		{ amount: 210_000, reason: "Hoàn thủ công frontend" },
	);
	assert.equal(refund.status, "pending");
	const completed = await lib.completePaymentRefund(
		owner.tenantId,
		refund.id,
	);
	assert.equal(completed.status, "succeeded");
	const refunded = await lib.paymentTransaction(
		owner.tenantId,
		"payment-gateways",
		tx.id,
	);
	assert.equal(refunded.status, "refunded");

	// Cancel a pending session through the lib.
	const pending = await lib.createPaymentSession(
		owner.tenantId,
		"payment-gateways",
		{
			connectionId: sepayConnection.id,
			amount: 220_000,
			reference: ref("FE-SEPAY-CANCEL"),
		},
	);
	const cancelled = await lib.cancelPaymentTransaction(
		owner.tenantId,
		"payment-gateways",
		pending.id,
	);
	assert.equal(cancelled.status, "cancelled");
});

test("error mapping: duplicate reference, validation, partner-required", async () => {
	const reference = ref("FE-DUP");
	await lib.createPaymentSession(owner.tenantId, "payment-gateways", {
		connectionId: sepayConnection.id,
		amount: 100_000,
		reference,
	});
	await assert.rejects(
		lib.createPaymentSession(owner.tenantId, "payment-gateways", {
			connectionId: sepayConnection.id,
			amount: 100_000,
			reference,
		}),
		(error: any) =>
			error.status === 409 && error.code === "REFERENCE_CONFLICT",
	);
	await assert.rejects(
		lib.createPaymentSession(owner.tenantId, "payment-gateways", {
			connectionId: sepayConnection.id,
			amount: 100.5,
			reference: ref("FE-BADAMT"),
		}),
		(error: any) =>
			error.status === 400 && error.code === "VALIDATION_FAILED",
	);
	await assert.rejects(
		lib.createPaymentConnection(
			owner.tenantId,
			connectionInput("shopeepay") as any,
		),
		(error: any) =>
			error.status === 422 && error.code === "PROVIDER_PARTNER_REQUIRED",
	);
});
