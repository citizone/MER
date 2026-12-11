import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import {
	InMemoryPaymentGatewaysStore,
	PaymentGatewaysService,
	buildVietQrPayload,
} from "../../packages/backend-modules/src/groups/finance/modules/payment-gateways/public";
import {
	assertAllowedProviderUrl,
	type PaymentTransport,
	type TransportRequest,
} from "../../packages/backend-modules/src/groups/finance/modules/payment-gateways/application/adapters";
import {
	BANK,
	MOMO,
	PAYOS,
	VNPAY,
	ZALO,
	assertNoSecrets,
	assertVietQrPayload,
	connectionInput,
	momoIpn,
	ref,
	vnpaySignData,
} from "../backend/modules/payment-gateways/helpers";

/**
 * Adapter contract tests: the real PaymentGatewaysService with an
 * injectable fake transport — no network. Asserts each provider's
 * official host/path, request signature (recomputed independently),
 * response mapping, and that timeout/5xx/malformed provider answers
 * become 502s that never leak a secret.
 */

const ORG = randomUUID();

interface Harness {
	service: PaymentGatewaysService;
	store: InMemoryPaymentGatewaysStore;
	requests: TransportRequest[];
	respond: (
		handler: (req: TransportRequest) => { status: number; body: unknown },
	) => void;
	failWith: (error: Error) => void;
}

function makeHarness(): Harness {
	const store = new InMemoryPaymentGatewaysStore();
	const requests: TransportRequest[] = [];
	let handler: (req: TransportRequest) => {
		status: number;
		body: unknown;
	} = () => {
		throw new Error("no fake transport handler installed");
	};
	let failure: Error | undefined;
	const transport: PaymentTransport = async (request) => {
		requests.push(request);
		if (failure) throw failure;
		return handler(request);
	};
	return {
		service: new PaymentGatewaysService(store, { transport }),
		store,
		requests,
		respond(next) {
			failure = undefined;
			handler = next;
		},
		failWith(error) {
			failure = error;
		},
	};
}

function hmac(
	algorithm: "sha256" | "sha512",
	key: string,
	data: string,
): string {
	return createHmac(algorithm, key).update(data, "utf8").digest("hex");
}
function bodyOf(request: TransportRequest): any {
	return JSON.parse(request.body ?? "{}");
}
async function expectApiError(
	promise: Promise<unknown>,
	status: number,
	code: string,
): Promise<ApiError> {
	try {
		await promise;
	} catch (error) {
		assert.ok(error instanceof ApiError, `expected ApiError, got ${error}`);
		assert.equal((error as ApiError).status, status);
		assert.equal((error as ApiError).code, code);
		return error as ApiError;
	}
	assert.fail(`expected ${code} (${status})`);
}

test("MoMo adapter: create/query/refund host, path, signatures, payUrl/qr/deeplink mapping", async () => {
	const h = makeHarness();
	const connection = h.service.createConnection(ORG, connectionInput("momo"));
	const reference = ref("CONTRACT-MOMO");
	h.respond(() => ({
		status: 200,
		body: {
			resultCode: 0,
			payUrl: "https://test-payment.momo.vn/pay/abc",
			qrCodeUrl: "https://test-payment.momo.vn/qr/abc",
			deeplink: "momo://pay/abc",
		},
	}));
	const tx = await h.service.createTransaction(ORG, {
		connectionId: connection.id,
		amount: 150_000,
		reference,
		description: "Payment contract momo",
	});
	assert.equal(tx.status, "pending");
	assert.equal(tx.checkoutUrl, "https://test-payment.momo.vn/pay/abc");
	assert.equal(tx.qrPayload, "https://test-payment.momo.vn/qr/abc");
	assert.equal(tx.deeplink, "momo://pay/abc");
	assert.equal(tx.providerReference, reference);

	const createReq = h.requests.at(-1)!;
	assert.equal(createReq.method, "POST");
	assert.equal(
		createReq.url,
		"https://test-payment.momo.vn/v2/gateway/api/create",
	);
	const createBody = bodyOf(createReq);
	const createRaw =
		`accessKey=${MOMO.accessKey}&amount=150000&extraData=${createBody.extraData}` +
		`&ipnUrl=${createBody.ipnUrl}&orderId=${reference}&orderInfo=${createBody.orderInfo}` +
		`&partnerCode=${MOMO.partnerCode}&redirectUrl=${createBody.redirectUrl}` +
		`&requestId=${createBody.requestId}&requestType=captureWallet`;
	assert.equal(
		createBody.signature,
		hmac("sha256", MOMO.secretKey, createRaw),
	);
	assert.ok(
		createBody.ipnUrl.endsWith(
			`/orgs/${ORG}/payment-gateways/webhooks/momo`,
		),
		createBody.ipnUrl,
	);

	h.respond(() => ({
		status: 200,
		body: { resultCode: 0, amount: 150_000, transId: 123456789 },
	}));
	const queried = await h.service.queryTransaction(ORG, tx.id);
	assert.equal(queried.status, "paid");
	assert.equal(queried.providerTransactionId, "123456789");
	const queryReq = h.requests.at(-1)!;
	assert.equal(
		queryReq.url,
		"https://test-payment.momo.vn/v2/gateway/api/query",
	);
	const queryBody = bodyOf(queryReq);
	assert.equal(
		queryBody.signature,
		hmac(
			"sha256",
			MOMO.secretKey,
			`accessKey=${MOMO.accessKey}&orderId=${reference}&partnerCode=${MOMO.partnerCode}&requestId=${queryBody.requestId}`,
		),
	);

	h.respond(() => ({
		status: 200,
		body: { resultCode: 0, transId: 987654321 },
	}));
	const refund = await h.service.createRefund(ORG, tx.id, {
		amount: 150_000,
		reason: "Refund contract",
	});
	assert.equal(refund.status, "succeeded");
	assert.equal(h.service.getTransaction(ORG, tx.id).status, "refunded");
	const refundReq = h.requests.at(-1)!;
	assert.equal(
		refundReq.url,
		"https://test-payment.momo.vn/v2/gateway/api/refund",
	);
	const refundBody = bodyOf(refundReq);
	assert.equal(refundBody.transId, 123456789);
	assert.equal(
		refundBody.signature,
		hmac(
			"sha256",
			MOMO.secretKey,
			`accessKey=${MOMO.accessKey}&amount=150000&description=Refund contract&orderId=${refundBody.orderId}&partnerCode=${MOMO.partnerCode}&requestId=${refundBody.requestId}&transId=123456789`,
		),
	);
});

test("ZaloPay adapter: create/query/refund mac (key1) and order_url mapping", async () => {
	const h = makeHarness();
	const connection = h.service.createConnection(
		ORG,
		connectionInput("zalopay"),
	);
	const reference = ref("CONTRACTZALO");
	h.respond(() => ({
		status: 200,
		body: {
			return_code: 1,
			order_url: "https://sb-openapi.zalopay.vn/order/abc",
			qr_code: "zalopay-qr-payload",
		},
	}));
	const tx = await h.service.createTransaction(ORG, {
		connectionId: connection.id,
		amount: 160_000,
		reference,
		description: "Payment contract zalo",
	});
	assert.equal(tx.status, "pending");
	assert.equal(tx.checkoutUrl, "https://sb-openapi.zalopay.vn/order/abc");
	assert.match(
		tx.providerReference!,
		/^\d{6}_/,
		"app_trans_id yyMMdd_ prefix",
	);

	const createReq = h.requests.at(-1)!;
	assert.equal(createReq.url, "https://sb-openapi.zalopay.vn/v2/create");
	const createBody = bodyOf(createReq);
	assert.equal(createBody.app_id, Number(ZALO.appId));
	assert.equal(createBody.app_trans_id, tx.providerReference);
	assert.equal(
		createBody.mac,
		hmac(
			"sha256",
			ZALO.key1,
			`${ZALO.appId}|${createBody.app_trans_id}|${createBody.app_user}|160000|${createBody.app_time}|${createBody.embed_data}|${createBody.item}`,
		),
	);

	h.respond(() => ({
		status: 200,
		body: { return_code: 1, amount: 160_000, zp_trans_id: 555000111 },
	}));
	const queried = await h.service.queryTransaction(ORG, tx.id);
	assert.equal(queried.status, "paid");
	const queryReq = h.requests.at(-1)!;
	assert.equal(queryReq.url, "https://sb-openapi.zalopay.vn/v2/query");
	assert.equal(
		bodyOf(queryReq).mac,
		hmac(
			"sha256",
			ZALO.key1,
			`${ZALO.appId}|${tx.providerReference}|${ZALO.key1}`,
		),
	);

	h.respond(() => ({ status: 200, body: { return_code: 1 } }));
	const refund = await h.service.createRefund(ORG, tx.id, {
		amount: 60_000,
		reason: "Refund zalo",
	});
	assert.equal(refund.status, "succeeded");
	assert.equal(
		h.service.getTransaction(ORG, tx.id).status,
		"partially-refunded",
	);
	const refundReq = h.requests.at(-1)!;
	assert.equal(refundReq.url, "https://sb-openapi.zalopay.vn/v2/refund");
	const refundBody = bodyOf(refundReq);
	assert.equal(refundBody.zp_trans_id, 555000111);
	assert.equal(
		refundBody.mac,
		hmac(
			"sha256",
			ZALO.key1,
			`${ZALO.appId}|555000111|60000|Refund zalo|${refundBody.timestamp}`,
		),
	);
});

test("VNPay adapter: signed checkout URL, querydr + refund checksums", async () => {
	const h = makeHarness();
	const connection = h.service.createConnection(
		ORG,
		connectionInput("vnpay"),
	);
	const reference = ref("CONTRACT-VNPAY");
	const tx = await h.service.createTransaction(ORG, {
		connectionId: connection.id,
		amount: 170_000,
		reference,
		description: "Payment contract vnpay",
	});
	assert.equal(tx.status, "pending");
	assert.equal(h.requests.length, 0, "VNPay create is an offline signed URL");
	const url = new URL(tx.checkoutUrl!);
	assert.equal(
		url.origin + url.pathname,
		"https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
	);
	const params = Object.fromEntries(url.searchParams);
	assert.equal(params.vnp_TmnCode, VNPAY.tmnCode);
	assert.equal(params.vnp_TxnRef, reference);
	assert.equal(params.vnp_Amount, String(170_000 * 100));
	const { vnp_SecureHash, ...signed } = params;
	assert.equal(
		vnp_SecureHash,
		hmac("sha512", VNPAY.hashSecret, vnpaySignData(signed)),
		"checkout URL signature",
	);

	h.respond(() => ({
		status: 200,
		body: {
			vnp_ResponseCode: "00",
			vnp_TransactionStatus: "00",
			vnp_Amount: String(170_000 * 100),
			vnp_TransactionNo: "14000099",
		},
	}));
	const queried = await h.service.queryTransaction(ORG, tx.id);
	assert.equal(queried.status, "paid");
	const queryReq = h.requests.at(-1)!;
	assert.equal(
		queryReq.url,
		"https://sandbox.vnpayment.vn/merchant_webapi/api/transaction",
	);
	const queryBody = bodyOf(queryReq);
	assert.equal(queryBody.vnp_Command, "querydr");
	assert.equal(
		queryBody.vnp_SecureHash,
		hmac(
			"sha512",
			VNPAY.hashSecret,
			[
				queryBody.vnp_RequestId,
				"2.1.0",
				"querydr",
				VNPAY.tmnCode,
				reference,
				queryBody.vnp_TransactionDate,
				queryBody.vnp_CreateDate,
				queryBody.vnp_IpAddr,
				queryBody.vnp_OrderInfo,
			].join("|"),
		),
	);

	h.respond(() => ({
		status: 200,
		body: { vnp_ResponseCode: "00", vnp_TransactionNo: "14000100" },
	}));
	const refund = await h.service.createRefund(ORG, tx.id, {
		amount: 170_000,
		reason: "Refund vnpay",
	});
	assert.equal(refund.status, "succeeded");
	const refundBody = bodyOf(h.requests.at(-1)!);
	assert.equal(refundBody.vnp_Command, "refund");
	assert.equal(refundBody.vnp_TransactionType, "02", "full refund type");
	assert.equal(refundBody.vnp_Amount, String(170_000 * 100));
	assert.equal(
		refundBody.vnp_SecureHash,
		hmac(
			"sha512",
			VNPAY.hashSecret,
			[
				refundBody.vnp_RequestId,
				"2.1.0",
				"refund",
				VNPAY.tmnCode,
				"02",
				reference,
				refundBody.vnp_Amount,
				refundBody.vnp_TransactionNo,
				refundBody.vnp_TransactionDate,
				refundBody.vnp_CreateBy,
				refundBody.vnp_CreateDate,
				refundBody.vnp_IpAddr,
				refundBody.vnp_OrderInfo,
			].join("|"),
		),
	);
});

test("payOS adapter: create/query/cancel headers + signature, manual refund", async () => {
	const h = makeHarness();
	const connection = h.service.createConnection(
		ORG,
		connectionInput("payos"),
	);
	h.respond(() => ({
		status: 200,
		body: {
			code: "00",
			desc: "success",
			data: {
				checkoutUrl: "https://pay.payos.vn/web/abc",
				qrCode: "payos-qr-payload",
				paymentLinkId: "link-abc",
				bin: BANK.bankBin,
				accountNumber: BANK.accountNo,
				accountName: BANK.accountName,
			},
		},
	}));
	const tx = await h.service.createTransaction(ORG, {
		connectionId: connection.id,
		amount: 180_000,
		reference: ref("CONTRACT-PAYOS"),
		description: "Payment payos",
	});
	assert.equal(tx.status, "pending");
	assert.equal(tx.checkoutUrl, "https://pay.payos.vn/web/abc");
	assert.equal(tx.qrPayload, "payos-qr-payload");
	assert.match(tx.providerReference!, /^\d+$/, "numeric orderCode");

	const createReq = h.requests.at(-1)!;
	assert.equal(
		createReq.url,
		"https://api-merchant.payos.vn/v2/payment-requests",
	);
	assert.equal(createReq.headers["x-client-id"], PAYOS.clientId);
	assert.equal(createReq.headers["x-api-key"], PAYOS.apiKey);
	const createBody = bodyOf(createReq);
	assert.equal(createBody.orderCode, Number(tx.providerReference));
	assert.equal(
		createBody.signature,
		hmac(
			"sha256",
			PAYOS.checksumKey,
			`amount=180000&cancelUrl=${createBody.cancelUrl}&description=${createBody.description}&orderCode=${createBody.orderCode}&returnUrl=${createBody.returnUrl}`,
		),
	);

	h.respond(() => ({
		status: 200,
		body: {
			code: "00",
			data: { status: "PAID", amountPaid: 180_000, id: "link-abc" },
		},
	}));
	const queried = await h.service.queryTransaction(ORG, tx.id);
	assert.equal(queried.status, "paid");
	const queryReq = h.requests.at(-1)!;
	assert.equal(queryReq.method, "GET");
	assert.equal(
		queryReq.url,
		`https://api-merchant.payos.vn/v2/payment-requests/${tx.providerReference}`,
	);
	assert.equal(queryReq.headers["x-api-key"], PAYOS.apiKey);

	// payOS has no refund API: refund stays pending until completed manually.
	const refund = await h.service.createRefund(ORG, tx.id, {
		amount: 180_000,
	});
	assert.equal(refund.status, "pending");
	assert.equal(h.service.completeRefund(ORG, refund.id).status, "succeeded");
	assert.equal(h.service.getTransaction(ORG, tx.id).status, "refunded");

	// Cancel calls the provider cancel endpoint.
	h.respond(() => ({
		status: 200,
		body: {
			code: "00",
			data: {
				checkoutUrl: "https://pay.payos.vn/web/def",
				paymentLinkId: "link-def",
			},
		},
	}));
	const second = await h.service.createTransaction(ORG, {
		connectionId: connection.id,
		amount: 190_000,
		reference: ref("CONTRACT-PAYOS-2"),
	});
	h.respond(() => ({ status: 200, body: { code: "00", desc: "success" } }));
	const cancelled = await h.service.cancelTransaction(ORG, second.id);
	assert.equal(cancelled.status, "cancelled");
	const cancelReq = h.requests.at(-1)!;
	assert.equal(
		cancelReq.url,
		`https://api-merchant.payos.vn/v2/payment-requests/${second.providerReference}/cancel`,
	);
	assert.equal(cancelReq.headers["x-client-id"], PAYOS.clientId);
});

test("provider timeout / 5xx / malformed body become 502 without leaking secrets", async () => {
	const h = makeHarness();
	const connection = h.service.createConnection(ORG, connectionInput("momo"));

	h.failWith(new Error(`socket timeout while using ${MOMO.secretKey}`));
	const timeout = await expectApiError(
		h.service.createTransaction(ORG, {
			connectionId: connection.id,
			amount: 100_000,
			reference: ref("CONTRACT-TIMEOUT"),
		}),
		502,
		"PROVIDER_UNAVAILABLE",
	);
	assert.ok(!timeout.message.includes(MOMO.secretKey));

	h.respond(() => ({ status: 503, body: { message: MOMO.secretKey } }));
	const fivexx = await expectApiError(
		h.service.createTransaction(ORG, {
			connectionId: connection.id,
			amount: 100_000,
			reference: ref("CONTRACT-5XX"),
		}),
		502,
		"PROVIDER_UNAVAILABLE",
	);
	assert.ok(!fivexx.message.includes(MOMO.secretKey));

	h.respond(() => ({ status: 200, body: "<html>not json</html>" }));
	await expectApiError(
		h.service.createTransaction(ORG, {
			connectionId: connection.id,
			amount: 100_000,
			reference: ref("CONTRACT-MALFORMED"),
		}),
		502,
		"PROVIDER_BAD_RESPONSE",
	);
});

test("VietQR CRC: builder payload verifies, tampering breaks the checksum", () => {
	const payload = buildVietQrPayload({
		bankBin: BANK.bankBin,
		accountNo: BANK.accountNo,
		amount: 123_000,
		addInfo: "CONTRACTQR1",
	});
	assertVietQrPayload(payload, {
		bankBin: BANK.bankBin,
		accountNo: BANK.accountNo,
		amount: 123_000,
		reference: "CONTRACTQR1",
	});
	const tampered = payload.replace("123000", "999000");
	assert.notEqual(tampered, payload);
	assert.throws(() =>
		assertVietQrPayload(tampered, {
			bankBin: BANK.bankBin,
			accountNo: BANK.accountNo,
			amount: 999_000,
			reference: "CONTRACTQR1",
		}),
	);
});

test("secret encryption roundtrip: ciphertext at rest, masked view, webhook decrypts, tamper fails closed", async () => {
	const h = makeHarness();
	const connection = h.service.createConnection(ORG, connectionInput("momo"));
	const stored = h.store
		.listConnections(ORG)
		.find((row) => row.id === connection.id)!;
	const ciphertext = stored.credentialsCiphertext.secretKey!;
	assert.ok(ciphertext.startsWith("v1."), "AES-GCM versioned ciphertext");
	assert.ok(!ciphertext.includes(MOMO.secretKey));
	assertNoSecrets(connection, "connection view");
	assert.equal(
		connection.credentialFields.find((f: any) => f.key === "secretKey")!
			.maskedValue,
		`****${MOMO.secretKey.slice(-4)}`,
	);

	// A webhook signed with the original secret verifies => decrypt works.
	const sim = h.service.runSimulatorScenario(ORG, {
		connectionId: connection.id,
		scenario: "pending",
		amount: 200_000,
		reference: ref("CONTRACT-ENCRYPT"),
	});
	const ack = await h.service.handleWebhook(
		ORG,
		"momo",
		momoIpn({
			reference: sim.transaction.reference,
			amount: 200_000,
			transId: 424242,
		}),
	);
	assert.equal(ack.resultCode, 0);
	assert.equal(
		h.service.getTransaction(ORG, sim.transaction.id).status,
		"paid",
	);

	// Tampered ciphertext decrypts to nothing: view shows unconfigured
	// and a correctly-signed webhook is rejected rather than trusted.
	stored.credentialsCiphertext.secretKey =
		"v1.dGFtcGVyZWQ.dGFtcGVyZWQ.dGFtcGVyZWQ";
	const view = h.service.getConnection(ORG, connection.id);
	assert.equal(
		view.credentialFields.find((f: any) => f.key === "secretKey")!
			.configured,
		false,
	);
	const sim2 = h.service.runSimulatorScenario(ORG, {
		connectionId: connection.id,
		scenario: "pending",
		amount: 210_000,
		reference: ref("CONTRACT-TAMPER"),
	});
	await expectApiError(
		h.service.handleWebhook(
			ORG,
			"momo",
			momoIpn({
				reference: sim2.transaction.reference,
				amount: 210_000,
				transId: 424243,
			}),
		),
		400,
		"INVALID_SIGNATURE",
	);
	assert.equal(
		h.service.getTransaction(ORG, sim2.transaction.id).status,
		"pending",
	);
});

test("SSRF guard: only official provider hosts per environment are callable", () => {
	assertAllowedProviderUrl(
		"momo",
		"sandbox",
		"https://test-payment.momo.vn/v2/gateway/api/create",
	);
	assertAllowedProviderUrl(
		"payos",
		"production",
		"https://api-merchant.payos.vn/v2/payment-requests",
	);
	for (const [provider, environment, url] of [
		["momo", "sandbox", "https://169.254.169.254/latest/meta-data"],
		[
			"momo",
			"sandbox",
			"http://test-payment.momo.vn/v2/gateway/api/create",
		],
		[
			"momo",
			"production",
			"https://test-payment.momo.vn/v2/gateway/api/create",
		],
		["zalopay", "sandbox", "https://openapi.zalopay.vn/v2/create"],
		["vnpay", "sandbox", "https://pay.vnpay.vn/vpcpay.html"],
		["payos", "sandbox", "https://api.payos.vn/v2/payment-requests"],
	] as const) {
		assert.throws(
			() => assertAllowedProviderUrl(provider, environment, url),
			(error: unknown) =>
				error instanceof ApiError && (error as ApiError).status === 502,
			url,
		);
	}
});
