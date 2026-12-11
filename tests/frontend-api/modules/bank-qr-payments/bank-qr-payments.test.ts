import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import {
	BANK,
	assertNoSecrets,
	assertVietQrPayload,
	connectionInput,
	ref,
	sepayHeaders,
	sepayPayload,
} from "../../../backend/modules/payment-gateways/helpers";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/payments.js");
let vietqrConnection: any;
let sepayConnection: any;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/payments.js");
	vietqrConnection = await lib.createPaymentConnection(
		owner.tenantId,
		connectionInput("vietqr") as any,
	);
	sepayConnection = await lib.createPaymentConnection(
		owner.tenantId,
		connectionInput("sepay") as any,
	);
});
after(async () => {
	await api.close();
});

test("bank dashboard/providers/banks/connections/settings via lib", async () => {
	const providers = await lib.paymentsProviders(
		owner.tenantId,
		"bank-qr-payments",
	);
	assert.deepEqual(
		providers.map((p) => p.code),
		["vnpay", "vietqr", "sepay", "payos"],
	);

	const banks = await lib.paymentBanks(owner.tenantId);
	assert.ok(banks.length >= 10);
	assert.equal(banks.find((b) => b.code === "VCB")?.bin, "970436");

	const connections = await lib.paymentsConnections(
		owner.tenantId,
		"bank-qr-payments",
	);
	assert.ok(connections.items.some((c) => c.id === vietqrConnection.id));
	assert.ok(connections.items.every((c) => c.provider !== "momo"));
	assertNoSecrets(connections, "bank frontend connections");

	const dashboard = await lib.paymentsDashboard(
		owner.tenantId,
		"bank-qr-payments",
	);
	assert.ok(dashboard.totals);
	assertNoSecrets(dashboard, "bank frontend dashboard");

	const settings = await lib.paymentsSettings(
		owner.tenantId,
		"bank-qr-payments",
	);
	assert.equal(typeof settings.simulatorEnabled, "boolean");
});

test("VietQR session via lib: QR payload + CRC, query never pays, cancel", async () => {
	const reference = ref("FE-BANK-VIETQR");
	const tx = await lib.createPaymentSession(
		owner.tenantId,
		"bank-qr-payments",
		{
			connectionId: vietqrConnection.id,
			amount: 250_000,
			reference,
			description: "Chuyển khoản frontend",
		},
	);
	assert.equal(tx.status, "pending");
	assertVietQrPayload(tx.qrPayload!, {
		bankBin: BANK.bankBin,
		accountNo: BANK.accountNo,
		amount: 250_000,
		reference,
	});

	const list = await lib.paymentsTransactions(
		owner.tenantId,
		"bank-qr-payments",
		{
			provider: "vietqr",
		},
	);
	assert.ok(list.items.some((row) => row.id === tx.id));
	const got = await lib.paymentTransaction(
		owner.tenantId,
		"bank-qr-payments",
		tx.id,
	);
	assert.equal(got.id, tx.id);
	const queried = await lib.queryPaymentTransaction(
		owner.tenantId,
		"bank-qr-payments",
		tx.id,
	);
	assert.equal(queried.status, "pending");
	const cancelled = await lib.cancelPaymentTransaction(
		owner.tenantId,
		"bank-qr-payments",
		tx.id,
	);
	assert.equal(cancelled.status, "cancelled");
});

test("SePay session paid by webhook, refund + reconciliation via lib", async () => {
	const reference = ref("FE-BANK-SEPAY");
	const tx = await lib.createPaymentSession(
		owner.tenantId,
		"bank-qr-payments",
		{
			connectionId: sepayConnection.id,
			amount: 260_000,
			reference,
		},
	);
	assert.equal(tx.status, "pending");
	const webhook = await api.request(
		"POST",
		`/orgs/${owner.tenantId}/bank-qr-payments/webhooks/sepay`,
		{
			body: sepayPayload({ id: 970001, amount: 260_000, reference }),
			headers: sepayHeaders(),
		},
	);
	assert.ok(
		[200, 201].includes(webhook.status),
		JSON.stringify(webhook.body),
	);
	const paid = await lib.paymentTransaction(
		owner.tenantId,
		"bank-qr-payments",
		tx.id,
	);
	assert.equal(paid.status, "paid");

	const refund = await lib.refundPaymentTransaction(
		owner.tenantId,
		"bank-qr-payments",
		tx.id,
		{ amount: 260_000, reason: "Hoàn ngân hàng frontend" },
	);
	assert.equal(refund.status, "pending", "bank refund is manual");
	const refunds = await lib.paymentsRefunds(
		owner.tenantId,
		"bank-qr-payments",
	);
	assert.ok(refunds.items.some((r) => r.id === refund.id));
	const completed = await lib.completePaymentRefund(
		owner.tenantId,
		refund.id,
	);
	assert.equal(completed.status, "succeeded");

	// Unmatched transfer -> bank reconciliation -> resolve through the lib
	// (resolvePaymentReconciliation posts to the core module).
	await api.request(
		"POST",
		`/orgs/${owner.tenantId}/bank-qr-payments/webhooks/sepay`,
		{
			body: sepayPayload({
				id: 970002,
				amount: 270_000,
				reference: ref("FE-BANK-UNKNOWN"),
			}),
			headers: sepayHeaders(),
		},
	);
	const recon = await lib.paymentsReconciliation(
		owner.tenantId,
		"bank-qr-payments",
		{
			status: "open",
		},
	);
	const item = recon.items.find((row) => row.amount === 270_000);
	assert.ok(item, "unmatched item in bank reconciliation");
	const resolved = await lib.resolvePaymentReconciliation(
		owner.tenantId,
		item!.id,
		{
			action: "ignored",
			note: "Không khớp đơn hàng",
		},
	);
	assert.equal(resolved.status, "ignored");
});

test("bank error mapping: duplicate reference and validation", async () => {
	const reference = ref("FE-BANK-DUP");
	await lib.createPaymentSession(owner.tenantId, "bank-qr-payments", {
		connectionId: vietqrConnection.id,
		amount: 100_000,
		reference,
	});
	await assert.rejects(
		lib.createPaymentSession(owner.tenantId, "bank-qr-payments", {
			connectionId: vietqrConnection.id,
			amount: 100_000,
			reference,
		}),
		(error: any) =>
			error.status === 409 && error.code === "REFERENCE_CONFLICT",
	);
	await assert.rejects(
		lib.createPaymentSession(owner.tenantId, "bank-qr-payments", {
			connectionId: vietqrConnection.id,
			amount: 0,
			reference: ref("FE-BANK-BAD"),
		}),
		(error: any) =>
			error.status === 400 && error.code === "VALIDATION_FAILED",
	);
});
