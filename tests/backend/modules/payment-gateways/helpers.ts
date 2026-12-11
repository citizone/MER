import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";

/**
 * Shared fixtures for the payments backend tests: self-made sandbox
 * credentials and independent re-implementations of each provider's
 * documented signature scheme, so webhook tests sign payloads the way
 * the real provider would (never by calling the code under test).
 */

export const MOMO = {
	partnerCode: "MOMO-TEST-PARTNER",
	accessKey: "momo-access-key-test-0001",
	secretKey: "momo-secret-key-test-0001",
};
export const ZALO = {
	appId: "2553",
	key1: "zalo-key1-test-0001",
	key2: "zalo-key2-test-0001",
};
export const VNPAY = {
	tmnCode: "TESTTMN1",
	hashSecret: "vnpay-hash-secret-test-0001",
};
export const SEPAY = { webhookApiKey: "sepay-webhook-apikey-test-0001" };
export const PAYOS = {
	clientId: "payos-client-test-0001",
	apiKey: "payos-api-key-test-0001",
	checksumKey: "payos-checksum-key-test-0001",
};
export const BANK = {
	bankBin: "970436",
	accountNo: "1234567890",
	accountName: "NGUYEN VAN A",
};

export const ALL_SECRETS = [
	MOMO.accessKey,
	MOMO.secretKey,
	ZALO.key1,
	ZALO.key2,
	VNPAY.hashSecret,
	SEPAY.webhookApiKey,
	PAYOS.apiKey,
	PAYOS.checksumKey,
];

const URL_CONFIG = {
	returnUrl: "https://shop.example.com/checkout/return",
	cancelUrl: "https://shop.example.com/checkout/cancel",
	webhookBaseUrl: "https://api.example.com",
};

export function connectionInput(
	provider: string,
	overrides: Record<string, unknown> = {},
): Record<string, unknown> {
	const base: Record<string, unknown> = {
		provider,
		environment: "sandbox",
		displayName: `${provider} sandbox chính`,
		enabled: true,
		credentials: {},
		config: { ...URL_CONFIG },
	};
	switch (provider) {
		case "momo":
			base.credentials = { ...MOMO };
			break;
		case "zalopay":
			base.credentials = { ...ZALO };
			break;
		case "shopeepay":
			base.credentials = {
				partnerId: "shopee-partner-test",
				secretKey: "shopee-secret-test-0001",
			};
			break;
		case "vnpay":
			base.credentials = { ...VNPAY };
			break;
		case "vietqr":
			base.config = { ...URL_CONFIG, ...BANK };
			break;
		case "sepay":
			base.credentials = { ...SEPAY };
			base.config = { ...URL_CONFIG, ...BANK };
			break;
		case "payos":
			base.credentials = { ...PAYOS };
			break;
	}
	return { ...base, ...overrides };
}

let counter = 0;
/** Unique reference matching ^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$ */
export function ref(prefix: string): string {
	counter += 1;
	return `${prefix}-${Date.now().toString(36).toUpperCase()}${counter}${randomUUID().slice(0, 4).toUpperCase()}`;
}
/** Unique all-digit reference (payOS orderCode must be numeric). */
export function numericRef(): string {
	counter += 1;
	return `${Date.now()}${String(counter).padStart(3, "0")}`;
}

export function assertNoSecrets(body: unknown, label = "response"): void {
	const text = JSON.stringify(body) ?? "";
	for (const secret of ALL_SECRETS) {
		assert.ok(!text.includes(secret), `${label} must not leak ${secret}`);
	}
	assert.ok(
		!text.includes("credentialsCiphertext"),
		`${label}: no ciphertext field`,
	);
	assert.ok(
		!/v1\.[A-Za-z0-9_-]{8,}\./.test(text),
		`${label}: no ciphertext value`,
	);
}

/* ---------------- VietQR EMVCo (independent CRC16-CCITT) ---------------- */

export function crc16Ccitt(input: string): string {
	let crc = 0xffff;
	for (let i = 0; i < input.length; i++) {
		crc ^= input.charCodeAt(i) << 8;
		for (let bit = 0; bit < 8; bit++) {
			crc =
				crc & 0x8000
					? ((crc << 1) ^ 0x1021) & 0xffff
					: (crc << 1) & 0xffff;
		}
	}
	return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parseTlv(payload: string): Map<string, string> {
	const out = new Map<string, string>();
	let i = 0;
	while (i + 4 <= payload.length) {
		const id = payload.slice(i, i + 2);
		const length = Number(payload.slice(i + 2, i + 4));
		assert.ok(Number.isInteger(length), `TLV ${id} length`);
		out.set(id, payload.slice(i + 4, i + 4 + length));
		i += 4 + length;
	}
	assert.equal(i, payload.length, "TLV consumes the whole payload");
	return out;
}

export function assertVietQrPayload(
	payload: string,
	expected: {
		bankBin: string;
		accountNo: string;
		amount: number;
		reference: string;
	},
): void {
	assert.equal(typeof payload, "string");
	assert.ok(payload.length > 40, "qrPayload present");
	// CRC: last 4 chars are CRC16 over everything before them (incl. 6304).
	assert.equal(payload.slice(-8, -4), "6304");
	assert.equal(
		crc16Ccitt(payload.slice(0, -4)),
		payload.slice(-4),
		"VietQR CRC",
	);
	const tags = parseTlv(payload);
	assert.equal(tags.get("00"), "01");
	assert.equal(tags.get("01"), "12", "dynamic QR");
	assert.equal(tags.get("53"), "704", "VND currency");
	assert.equal(tags.get("54"), String(expected.amount));
	assert.equal(tags.get("58"), "VN");
	const merchant = parseTlv(tags.get("38")!);
	assert.equal(merchant.get("00"), "A000000727", "NAPAS GUID");
	const beneficiary = parseTlv(merchant.get("01")!);
	assert.equal(beneficiary.get("00"), expected.bankBin, "bank BIN in QR");
	assert.equal(beneficiary.get("01"), expected.accountNo, "account in QR");
	assert.equal(merchant.get("02"), "QRIBFTTA");
	const additional = parseTlv(tags.get("62")!);
	// EMVCo additional info keeps only [A-Za-z0-9 ] (hyphens stripped).
	assert.equal(
		additional.get("08"),
		expected.reference.replace(/[^A-Za-z0-9 ]+/g, "").slice(0, 25),
		"reference in QR",
	);
}

/* ---------------- Provider webhook signers ---------------- */

function hmac(
	algorithm: "sha256" | "sha512",
	key: string,
	data: string,
): string {
	return createHmac(algorithm, key).update(data, "utf8").digest("hex");
}

export function momoIpn(input: {
	reference: string;
	amount: number;
	transId: number;
	resultCode?: number;
	secretKey?: string;
}): Record<string, unknown> {
	const payload: Record<string, unknown> = {
		partnerCode: MOMO.partnerCode,
		orderId: input.reference,
		requestId: `${input.reference}-req`,
		amount: input.amount,
		orderInfo: `Payment ${input.reference}`,
		orderType: "momo_wallet",
		transId: input.transId,
		resultCode: input.resultCode ?? 0,
		message: (input.resultCode ?? 0) === 0 ? "Successful." : "Failed.",
		payType: "qr",
		responseTime: Date.now(),
		extraData: "",
	};
	const raw =
		`accessKey=${MOMO.accessKey}&amount=${payload.amount}` +
		`&extraData=${payload.extraData}&message=${payload.message}` +
		`&orderId=${payload.orderId}&orderInfo=${payload.orderInfo}` +
		`&orderType=${payload.orderType}&partnerCode=${payload.partnerCode}` +
		`&payType=${payload.payType}&requestId=${payload.requestId}` +
		`&responseTime=${payload.responseTime}&resultCode=${payload.resultCode}` +
		`&transId=${payload.transId}`;
	payload.signature = hmac("sha256", input.secretKey ?? MOMO.secretKey, raw);
	return payload;
}

export function zaloCallback(input: {
	appTransId: string;
	amount: number;
	zpTransId: number;
	key2?: string;
}): Record<string, unknown> {
	const data = JSON.stringify({
		app_id: Number(ZALO.appId),
		app_trans_id: input.appTransId,
		app_time: Date.now(),
		app_user: "mer-test",
		amount: input.amount,
		embed_data: "{}",
		item: "[]",
		zp_trans_id: input.zpTransId,
		server_time: Date.now(),
		channel: 38,
		merchant_user_id: "mer-test",
		user_fee_amount: 0,
		discount_amount: 0,
	});
	return {
		data,
		mac: hmac("sha256", input.key2 ?? ZALO.key2, data),
		type: 1,
	};
}

export function vnpaySignData(params: Record<string, string>): string {
	return Object.keys(params)
		.sort()
		.map(
			(key) =>
				`${key}=${encodeURIComponent(params[key]!).replace(/%20/g, "+")}`,
		)
		.join("&");
}

export function vnpayIpnQuery(input: {
	reference: string;
	amount: number;
	transactionNo?: string;
	responseCode?: string;
	hashSecret?: string;
}): string {
	const params: Record<string, string> = {
		vnp_Amount: String(input.amount * 100),
		vnp_BankCode: "NCB",
		vnp_BankTranNo: `VNP${input.transactionNo ?? "14000001"}`,
		vnp_CardType: "ATM",
		vnp_OrderInfo: `Payment ${input.reference}`,
		vnp_PayDate: "20261211091524",
		vnp_ResponseCode: input.responseCode ?? "00",
		vnp_TmnCode: VNPAY.tmnCode,
		vnp_TransactionNo: input.transactionNo ?? "14000001",
		vnp_TransactionStatus: input.responseCode ?? "00",
		vnp_TxnRef: input.reference,
	};
	const signData = vnpaySignData(params);
	const hash = hmac("sha512", input.hashSecret ?? VNPAY.hashSecret, signData);
	return `${signData}&vnp_SecureHash=${hash}`;
}

export function payosWebhook(input: {
	orderCode: number;
	amount: number;
	reference?: string;
	paymentLinkId?: string;
	checksumKey?: string;
}): Record<string, unknown> {
	const data: Record<string, unknown> = {
		orderCode: input.orderCode,
		amount: input.amount,
		description: "PAYMENT",
		accountNumber: BANK.accountNo,
		reference: input.reference ?? `FT${input.orderCode}`,
		transactionDateTime: "2026-12-11 09:15:24",
		currency: "VND",
		paymentLinkId: input.paymentLinkId ?? `link-${input.orderCode}`,
		code: "00",
		desc: "success",
	};
	const signatureData = Object.keys(data)
		.sort()
		.map((key) => `${key}=${String(data[key])}`)
		.join("&");
	return {
		code: "00",
		desc: "success",
		success: true,
		data,
		signature: hmac(
			"sha256",
			input.checksumKey ?? PAYOS.checksumKey,
			signatureData,
		),
	};
}

export function sepayPayload(input: {
	id: number;
	amount: number;
	reference: string;
	accountNumber?: string;
	transferType?: string;
}): Record<string, unknown> {
	return {
		id: input.id,
		gateway: "Vietcombank",
		transactionDate: "2026-12-11 09:15:24",
		accountNumber: input.accountNumber ?? BANK.accountNo,
		code: input.reference,
		content: `Thanh toan ${input.reference}`,
		transferType: input.transferType ?? "in",
		transferAmount: input.amount,
		accumulated: 10_000_000,
		subAccount: null,
		referenceCode: `SEPAY${input.id}`,
		description: `Thanh toan ${input.reference}`,
	};
}

export function sepayHeaders(
	apiKey: string = SEPAY.webhookApiKey,
): Record<string, string> {
	return { authorization: `Apikey ${apiKey}` };
}
