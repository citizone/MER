import { ApiError, sanitizeText } from "@mer/backend-platform";
import {
	buildVietQrPayload,
	normalizeAccountName,
	type PaymentConnection,
	type PaymentEnvironment,
	type PaymentProviderCode,
	type PaymentTransaction,
} from "../domain/payment-gateways";
import { hmacHex, timingSafeStringEqual } from "./crypto";

/**
 * Provider adapters: official protocol implementations for MoMo,
 * ZaloPay, VNPay, VietQR (offline EMVCo), SePay (VietQR + webhook)
 * and payOS. Transport is injectable for tests; the default transport
 * is fetch with a timeout, manual redirects, a response-size cap and
 * a strict per-provider/per-environment host allowlist (SSRF guard).
 * Secrets and raw provider bodies are never echoed in errors.
 */

export interface TransportRequest {
	url: string;
	method: "GET" | "POST";
	headers: Record<string, string>;
	body?: string;
	timeoutMs: number;
}
export interface TransportResponse {
	status: number;
	body: unknown;
}
export type PaymentTransport = (
	request: TransportRequest,
) => Promise<TransportResponse>;

const MAX_RESPONSE_BYTES = 1_000_000;

export const defaultTransport: PaymentTransport = async (request) => {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), request.timeoutMs);
	try {
		const response = await fetch(request.url, {
			method: request.method,
			headers: request.headers,
			body: request.body,
			redirect: "manual",
			signal: controller.signal,
		});
		const text = await response.text();
		if (text.length > MAX_RESPONSE_BYTES) {
			throw new ApiError(
				"PROVIDER_BAD_RESPONSE",
				"Payment provider response was too large",
				502,
			);
		}
		let body: unknown = text;
		try {
			body = text ? JSON.parse(text) : {};
		} catch {
			/* keep raw text; caller maps malformed JSON */
		}
		return { status: response.status, body };
	} finally {
		clearTimeout(timer);
	}
};

/**
 * Official hosts per provider + environment. VNPay production host
 * pay.vnpay.vn is the documented live gateway host; sandbox is
 * sandbox.vnpayment.vn. payOS serves both environments from
 * api-merchant.payos.vn. VietQR/SePay sessions are offline.
 */
const ALLOWED_HOSTS: Record<
	string,
	Partial<Record<PaymentEnvironment, readonly string[]>>
> = {
	momo: {
		sandbox: ["test-payment.momo.vn"],
		production: ["payment.momo.vn"],
	},
	zalopay: {
		sandbox: ["sb-openapi.zalopay.vn"],
		production: ["openapi.zalopay.vn"],
	},
	vnpay: {
		sandbox: ["sandbox.vnpayment.vn"],
		production: ["pay.vnpay.vn"],
	},
	payos: {
		sandbox: ["api-merchant.payos.vn"],
		production: ["api-merchant.payos.vn"],
	},
};

export function providerBaseUrl(
	provider: PaymentProviderCode,
	environment: PaymentEnvironment,
): string {
	switch (provider) {
		case "momo":
			return environment === "sandbox"
				? "https://test-payment.momo.vn"
				: "https://payment.momo.vn";
		case "zalopay":
			return environment === "sandbox"
				? "https://sb-openapi.zalopay.vn"
				: "https://openapi.zalopay.vn";
		case "vnpay":
			return environment === "sandbox"
				? "https://sandbox.vnpayment.vn"
				: "https://pay.vnpay.vn";
		case "payos":
			return "https://api-merchant.payos.vn";
		default:
			return "";
	}
}

export function assertAllowedProviderUrl(
	provider: PaymentProviderCode,
	environment: PaymentEnvironment,
	url: string,
): void {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		throw new ApiError("PROVIDER_UNAVAILABLE", "Invalid provider URL", 502);
	}
	const hosts = ALLOWED_HOSTS[provider]?.[environment] ?? [];
	if (parsed.protocol !== "https:" || !hosts.includes(parsed.hostname)) {
		throw new ApiError(
			"PROVIDER_UNAVAILABLE",
			"Provider URL is not on the official allowlist",
			502,
		);
	}
}

export function sanitizeProviderMessage(
	value: unknown,
	secrets: readonly string[] = [],
): string {
	let text = sanitizeText(value, 300).replace(/[<>]/g, "");
	for (const secret of secrets) {
		if (secret && secret.length >= 4) text = text.split(secret).join("***");
	}
	return text.trim();
}

type Json = Record<string, unknown>;
function asJson(value: unknown): Json | undefined {
	return value !== null && typeof value === "object" && !Array.isArray(value)
		? (value as Json)
		: undefined;
}

async function callProvider(
	transport: PaymentTransport,
	provider: PaymentProviderCode,
	environment: PaymentEnvironment,
	url: string,
	init: { method: "GET" | "POST"; headers?: Record<string, string>; body?: unknown },
): Promise<{ status: number; json: Json }> {
	assertAllowedProviderUrl(provider, environment, url);
	let response: TransportResponse;
	try {
		response = await transport({
			url,
			method: init.method,
			headers: { "content-type": "application/json", ...(init.headers ?? {}) },
			body: init.body === undefined ? undefined : JSON.stringify(init.body),
			timeoutMs: provider === "momo" ? 30_000 : 15_000,
		});
	} catch (error) {
		if (error instanceof ApiError) throw error;
		throw new ApiError(
			"PROVIDER_UNAVAILABLE",
			"Payment provider could not be reached",
			502,
		);
	}
	if (response.status >= 500 || response.status === 429) {
		throw new ApiError(
			"PROVIDER_UNAVAILABLE",
			"Payment provider is temporarily unavailable",
			502,
		);
	}
	const json = asJson(response.body);
	if (!json) {
		throw new ApiError(
			"PROVIDER_BAD_RESPONSE",
			"Payment provider returned a malformed response",
			502,
		);
	}
	return { status: response.status, json };
}

/* GMT+7 helpers (Vietnam has no DST). */
export function gmt7Parts(nowMs: number): {
	yy: string;
	yyyy: string;
	MM: string;
	dd: string;
	HH: string;
	mm: string;
	ss: string;
} {
	const d = new Date(nowMs + 7 * 3_600_000);
	const pad = (n: number) => String(n).padStart(2, "0");
	return {
		yy: String(d.getUTCFullYear()).slice(2),
		yyyy: String(d.getUTCFullYear()),
		MM: pad(d.getUTCMonth() + 1),
		dd: pad(d.getUTCDate()),
		HH: pad(d.getUTCHours()),
		mm: pad(d.getUTCMinutes()),
		ss: pad(d.getUTCSeconds()),
	};
}
export function gmt7DateTime(nowMs: number): string {
	const p = gmt7Parts(nowMs);
	return `${p.yyyy}${p.MM}${p.dd}${p.HH}${p.mm}${p.ss}`;
}

export interface AdapterContext {
	transport: PaymentTransport;
	connection: PaymentConnection;
	credentials: Record<string, string>;
	transaction: PaymentTransaction;
	returnUrl?: string;
	cancelUrl?: string;
	ipnUrl?: string;
	ipAddr: string;
	nowMs: number;
	/** payOS numeric order code, allocated uniquely by the service. */
	orderCode?: number;
	actorId?: string;
}

export interface CreateResult {
	status: "pending" | "failed";
	checkoutUrl?: string;
	qrPayload?: string;
	deeplink?: string;
	providerReference?: string;
	providerTransactionId?: string;
	bank?: PaymentTransaction["bank"];
	providerCreatedDate?: string;
	failureCode?: string;
	failureMessage?: string;
}
export interface QueryResult {
	status: "paid" | "pending" | "failed" | "cancelled" | "expired";
	amount?: number;
	providerTransactionId?: string;
	failureCode?: string;
	failureMessage?: string;
}
export interface RefundResult {
	status: "pending" | "succeeded" | "failed";
	providerRefundId?: string;
	failureCode?: string;
	failureMessage?: string;
}

function secretsOf(ctx: AdapterContext): string[] {
	return Object.values(ctx.credentials);
}

function momoStatus(resultCode: number): QueryResult["status"] {
	if (resultCode === 0) return "paid";
	// 1006 user cancelled; 99 unknown/other often user abort.
	if (resultCode === 1006 || resultCode === 99) return "cancelled";
	// Known in-progress codes stay pending.
	if ([1000, 7000, 7002, 9000].includes(resultCode)) return "pending";
	return "failed";
}

async function momoCreate(ctx: AdapterContext): Promise<CreateResult> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const requestType =
		tx.method === "atm"
			? "payWithATM"
			: tx.method === "card"
				? "payWithCC"
				: "captureWallet";
	const requestId = `${tx.reference}-${ctx.nowMs}`.slice(0, 50);
	const extraData = Buffer.from(
		JSON.stringify({ reference: tx.reference }),
		"utf8",
	).toString("base64");
	const redirectUrl = ctx.returnUrl ?? "";
	const ipnUrl = ctx.ipnUrl ?? "";
	const raw =
		`accessKey=${c.accessKey}&amount=${tx.amount}&extraData=${extraData}` +
		`&ipnUrl=${ipnUrl}&orderId=${tx.reference}&orderInfo=${tx.description}` +
		`&partnerCode=${c.partnerCode}&redirectUrl=${redirectUrl}` +
		`&requestId=${requestId}&requestType=${requestType}`;
	const body: Json = {
		partnerCode: c.partnerCode,
		requestType,
		ipnUrl,
		redirectUrl,
		orderId: tx.reference,
		amount: tx.amount,
		orderInfo: tx.description,
		requestId,
		extraData,
		lang: "vi",
		signature: hmacHex("sha256", c.secretKey!, raw),
	};
	if (connection.config.storeId) body.storeId = connection.config.storeId;
	const { json } = await callProvider(
		ctx.transport,
		"momo",
		connection.environment,
		`${providerBaseUrl("momo", connection.environment)}/v2/gateway/api/create`,
		{ method: "POST", body },
	);
	const resultCode = Number(json.resultCode);
	if (resultCode !== 0) {
		return {
			status: "failed",
			providerReference: tx.reference,
			failureCode: String(json.resultCode ?? "PROVIDER_REJECTED"),
			failureMessage:
				sanitizeProviderMessage(json.message, secretsOf(ctx)) ||
				"MoMo rejected the payment",
		};
	}
	return {
		status: "pending",
		providerReference: tx.reference,
		checkoutUrl: typeof json.payUrl === "string" ? json.payUrl : undefined,
		qrPayload: typeof json.qrCodeUrl === "string" ? json.qrCodeUrl : undefined,
		deeplink: typeof json.deeplink === "string" ? json.deeplink : undefined,
	};
}

async function momoQuery(ctx: AdapterContext): Promise<QueryResult> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const requestId = `${tx.reference}-q${ctx.nowMs}`.slice(0, 50);
	const raw = `accessKey=${c.accessKey}&orderId=${tx.reference}&partnerCode=${c.partnerCode}&requestId=${requestId}`;
	const { json } = await callProvider(
		ctx.transport,
		"momo",
		connection.environment,
		`${providerBaseUrl("momo", connection.environment)}/v2/gateway/api/query`,
		{
			method: "POST",
			body: {
				partnerCode: c.partnerCode,
				requestId,
				orderId: tx.reference,
				lang: "vi",
				signature: hmacHex("sha256", c.secretKey!, raw),
			},
		},
	);
	const resultCode = Number(json.resultCode);
	return {
		status: momoStatus(resultCode),
		amount: typeof json.amount === "number" ? json.amount : undefined,
		providerTransactionId:
			json.transId !== undefined ? String(json.transId) : undefined,
		failureCode: resultCode === 0 ? undefined : String(json.resultCode ?? ""),
		failureMessage:
			resultCode === 0
				? undefined
				: sanitizeProviderMessage(json.message, secretsOf(ctx)),
	};
}

async function momoRefund(
	ctx: AdapterContext,
	amount: number,
	reason: string,
	refundReference: string,
): Promise<RefundResult> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const requestId = `${refundReference}-${ctx.nowMs}`.slice(0, 50);
	const transId = Number(tx.providerTransactionId);
	const raw =
		`accessKey=${c.accessKey}&amount=${amount}&description=${reason}` +
		`&orderId=${refundReference}&partnerCode=${c.partnerCode}` +
		`&requestId=${requestId}&transId=${transId}`;
	const { json } = await callProvider(
		ctx.transport,
		"momo",
		connection.environment,
		`${providerBaseUrl("momo", connection.environment)}/v2/gateway/api/refund`,
		{
			method: "POST",
			body: {
				partnerCode: c.partnerCode,
				orderId: refundReference,
				requestId,
				amount,
				transId,
				description: reason,
				lang: "vi",
				signature: hmacHex("sha256", c.secretKey!, raw),
			},
		},
	);
	const resultCode = Number(json.resultCode);
	if (resultCode === 0) {
		return {
			status: "succeeded",
			providerRefundId:
				json.transId !== undefined ? String(json.transId) : refundReference,
		};
	}
	return {
		status: "failed",
		failureCode: String(json.resultCode ?? "PROVIDER_REJECTED"),
		failureMessage:
			sanitizeProviderMessage(json.message, secretsOf(ctx)) ||
			"MoMo rejected the refund",
	};
}

export function zaloAppTransId(reference: string, nowMs: number): string {
	const p = gmt7Parts(nowMs);
	const suffix = reference.replace(/[^A-Za-z0-9]/g, "").slice(0, 33);
	return `${p.yy}${p.MM}${p.dd}_${suffix}`.slice(0, 40);
}

async function zaloCreate(ctx: AdapterContext): Promise<CreateResult> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const appTransId = zaloAppTransId(tx.reference, ctx.nowMs);
	const appUser = (tx.customerId ?? tx.customerName ?? "mer").slice(0, 50);
	const embedData = JSON.stringify(
		ctx.returnUrl ? { redirecturl: ctx.returnUrl } : {},
	);
	const item = "[]";
	const macData = `${c.appId}|${appTransId}|${appUser}|${tx.amount}|${ctx.nowMs}|${embedData}|${item}`;
	const body: Json = {
		app_id: Number(c.appId),
		app_user: appUser,
		app_time: ctx.nowMs,
		amount: tx.amount,
		app_trans_id: appTransId,
		embed_data: embedData,
		item,
		description: tx.description.slice(0, 256),
		bank_code: tx.method === "atm" ? "" : "zalopayapp",
		callback_url: ctx.ipnUrl ?? "",
		mac: hmacHex("sha256", c.key1!, macData),
	};
	const { json } = await callProvider(
		ctx.transport,
		"zalopay",
		connection.environment,
		`${providerBaseUrl("zalopay", connection.environment)}/v2/create`,
		{ method: "POST", body },
	);
	if (Number(json.return_code) !== 1) {
		return {
			status: "failed",
			providerReference: appTransId,
			failureCode: String(json.return_code ?? "PROVIDER_REJECTED"),
			failureMessage:
				sanitizeProviderMessage(
					json.return_message ?? json.sub_return_message,
					secretsOf(ctx),
				) || "ZaloPay rejected the payment",
		};
	}
	return {
		status: "pending",
		providerReference: appTransId,
		checkoutUrl: typeof json.order_url === "string" ? json.order_url : undefined,
		qrPayload: typeof json.qr_code === "string" ? json.qr_code : undefined,
	};
}

async function zaloQuery(ctx: AdapterContext): Promise<QueryResult> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const appTransId = tx.providerReference ?? zaloAppTransId(tx.reference, ctx.nowMs);
	const mac = hmacHex("sha256", c.key1!, `${c.appId}|${appTransId}|${c.key1}`);
	const { json } = await callProvider(
		ctx.transport,
		"zalopay",
		connection.environment,
		`${providerBaseUrl("zalopay", connection.environment)}/v2/query`,
		{
			method: "POST",
			body: { app_id: Number(c.appId), app_trans_id: appTransId, mac },
		},
	);
	const code = Number(json.return_code);
	// Official: 1 success, 2 failed, 3 processing/pending.
	return {
		status: code === 1 ? "paid" : code === 3 ? "pending" : "failed",
		amount: typeof json.amount === "number" ? json.amount : undefined,
		providerTransactionId:
			json.zp_trans_id !== undefined ? String(json.zp_trans_id) : undefined,
		failureCode: code === 1 ? undefined : String(json.return_code ?? ""),
		failureMessage:
			code === 1
				? undefined
				: sanitizeProviderMessage(json.return_message, secretsOf(ctx)),
	};
}

async function zaloRefund(
	ctx: AdapterContext,
	amount: number,
	reason: string,
	refundReference: string,
): Promise<RefundResult> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const p = gmt7Parts(ctx.nowMs);
	const mRefundId =
		`${p.yy}${p.MM}${p.dd}_${c.appId}_${refundReference.replace(/[^A-Za-z0-9]/g, "")}`.slice(0, 64);
	const timestamp = ctx.nowMs;
	const macData = `${c.appId}|${tx.providerTransactionId}|${amount}|${reason}|${timestamp}`;
	const { json } = await callProvider(
		ctx.transport,
		"zalopay",
		connection.environment,
		`${providerBaseUrl("zalopay", connection.environment)}/v2/refund`,
		{
			method: "POST",
			body: {
				app_id: Number(c.appId),
				zp_trans_id: Number(tx.providerTransactionId),
				amount,
				description: reason.slice(0, 256),
				timestamp,
				m_refund_id: mRefundId,
				mac: hmacHex("sha256", c.key1!, macData),
			},
		},
	);
	const code = Number(json.return_code);
	if (code === 1) return { status: "succeeded", providerRefundId: mRefundId };
	if (code === 3) return { status: "pending", providerRefundId: mRefundId };
	return {
		status: "failed",
		failureCode: String(json.return_code ?? "PROVIDER_REJECTED"),
		failureMessage:
			sanitizeProviderMessage(json.return_message, secretsOf(ctx)) ||
			"ZaloPay rejected the refund",
	};
}

/** VNPay signed parameter string: sorted keys, urlencoded values. */
export function vnpaySignData(params: Record<string, string>): string {
	return Object.keys(params)
		.sort()
		.map(
			(key) =>
				`${key}=${encodeURIComponent(params[key]!).replace(/%20/g, "+")}`,
		)
		.join("&");
}

function vnpayCreate(ctx: AdapterContext): CreateResult {
	const { credentials: c, transaction: tx, connection } = ctx;
	const createDate = gmt7DateTime(ctx.nowMs);
	const expireMs = tx.expiresAt
		? Date.parse(tx.expiresAt)
		: ctx.nowMs + 15 * 60_000;
	const params: Record<string, string> = {
		vnp_Version: "2.1.0",
		vnp_Command: "pay",
		vnp_TmnCode: c.tmnCode!,
		vnp_Amount: String(tx.amount * 100),
		vnp_CurrCode: "VND",
		vnp_TxnRef: tx.reference,
		vnp_OrderInfo: normalizeAccountName(tx.description).slice(0, 255) || tx.reference,
		vnp_OrderType: "other",
		vnp_Locale: "vn",
		vnp_ReturnUrl: ctx.returnUrl ?? "",
		vnp_IpAddr: ctx.ipAddr,
		vnp_CreateDate: createDate,
		vnp_ExpireDate: gmt7DateTime(expireMs),
	};
	const bankCode =
		tx.method === "qr"
			? "VNPAYQR"
			: tx.method === "atm" || tx.method === "bank"
				? "VNBANK"
				: tx.method === "card" || tx.method === "international"
					? "INTCARD"
					: undefined;
	if (bankCode) params.vnp_BankCode = bankCode;
	const signData = vnpaySignData(params);
	const secureHash = hmacHex("sha512", c.hashSecret!, signData);
	const base =
		connection.environment === "sandbox"
			? "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"
			: "https://pay.vnpay.vn/vpcpay.html";
	return {
		status: "pending",
		providerReference: tx.reference,
		providerCreatedDate: createDate,
		checkoutUrl: `${base}?${signData}&vnp_SecureHash=${secureHash}`,
	};
}

async function vnpayMerchantApi(
	ctx: AdapterContext,
	command: "querydr" | "refund",
	extra: { amount?: number; transactionType?: string; reason?: string },
): Promise<Json> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const requestId = `${tx.reference}-${ctx.nowMs}`.slice(0, 32);
	const createDate = gmt7DateTime(ctx.nowMs);
	const transactionDate =
		tx.providerCreatedDate ?? gmt7DateTime(Date.parse(tx.createdAt) || ctx.nowMs);
	const orderInfo =
		normalizeAccountName(extra.reason ?? tx.description).slice(0, 255) ||
		tx.reference;
	const body: Json = {
		vnp_RequestId: requestId,
		vnp_Version: "2.1.0",
		vnp_Command: command,
		vnp_TmnCode: c.tmnCode,
		vnp_TxnRef: tx.reference,
		vnp_OrderInfo: orderInfo,
		vnp_TransactionDate: transactionDate,
		vnp_CreateDate: createDate,
		vnp_IpAddr: ctx.ipAddr,
	};
	let checksumData: string;
	if (command === "querydr") {
		checksumData = [
			requestId, "2.1.0", command, c.tmnCode, tx.reference,
			transactionDate, createDate, ctx.ipAddr, orderInfo,
		].join("|");
	} else {
		const amount = String((extra.amount ?? 0) * 100);
		const transactionNo = tx.providerTransactionId ?? "";
		const createBy = (ctx.actorId ?? "mer").slice(0, 50);
		body.vnp_TransactionType = extra.transactionType;
		body.vnp_Amount = amount;
		body.vnp_TransactionNo = transactionNo;
		body.vnp_CreateBy = createBy;
		checksumData = [
			requestId, "2.1.0", command, c.tmnCode, extra.transactionType,
			tx.reference, amount, transactionNo, transactionDate, createBy,
			createDate, ctx.ipAddr, orderInfo,
		].join("|");
	}
	body.vnp_SecureHash = hmacHex("sha512", c.hashSecret!, checksumData);
	const { json } = await callProvider(
		ctx.transport,
		"vnpay",
		connection.environment,
		`${providerBaseUrl("vnpay", connection.environment)}/merchant_webapi/api/transaction`,
		{ method: "POST", body },
	);
	return json;
}

async function vnpayQuery(ctx: AdapterContext): Promise<QueryResult> {
	const json = await vnpayMerchantApi(ctx, "querydr", {});
	const responseCode = String(json.vnp_ResponseCode ?? "");
	const txStatus = String(json.vnp_TransactionStatus ?? "");
	const amount =
		json.vnp_Amount !== undefined ? Number(json.vnp_Amount) / 100 : undefined;
	if (responseCode === "00" && txStatus === "00") {
		return {
			status: "paid",
			amount,
			providerTransactionId:
				json.vnp_TransactionNo !== undefined
					? String(json.vnp_TransactionNo)
					: undefined,
		};
	}
	if (responseCode === "91" || txStatus === "01") {
		return { status: "pending", amount };
	}
	return {
		status: "failed",
		amount,
		failureCode: responseCode || txStatus,
		failureMessage: sanitizeProviderMessage(json.vnp_Message, secretsOf(ctx)),
	};
}

async function vnpayRefund(
	ctx: AdapterContext,
	amount: number,
	reason: string,
): Promise<RefundResult> {
	const full = amount >= ctx.transaction.amount - ctx.transaction.refundedAmount && ctx.transaction.refundedAmount === 0;
	const json = await vnpayMerchantApi(ctx, "refund", {
		amount,
		transactionType: full ? "02" : "03",
		reason,
	});
	if (String(json.vnp_ResponseCode ?? "") === "00") {
		return {
			status: "succeeded",
			providerRefundId:
				json.vnp_TransactionNo !== undefined
					? String(json.vnp_TransactionNo)
					: undefined,
		};
	}
	return {
		status: "failed",
		failureCode: String(json.vnp_ResponseCode ?? "PROVIDER_REJECTED"),
		failureMessage:
			sanitizeProviderMessage(json.vnp_Message, secretsOf(ctx)) ||
			"VNPay rejected the refund",
	};
}

function bankQrCreate(ctx: AdapterContext): CreateResult {
	const { connection, transaction: tx } = ctx;
	const config = connection.config;
	const bank = {
		bin: config.bankBin!,
		code: config.bankCode ?? "",
		accountNo: config.accountNo!,
		accountName: config.accountName!,
	};
	return {
		status: "pending",
		providerReference: tx.reference,
		bank,
		qrPayload: buildVietQrPayload({
			bankBin: bank.bin,
			accountNo: bank.accountNo,
			amount: tx.amount,
			addInfo: tx.reference,
		}),
	};
}

function payosHeaders(ctx: AdapterContext): Record<string, string> {
	return {
		"x-client-id": ctx.credentials.clientId!,
		"x-api-key": ctx.credentials.apiKey!,
	};
}

export function payosCreateSignatureData(input: {
	amount: number;
	cancelUrl: string;
	description: string;
	orderCode: number;
	returnUrl: string;
}): string {
	return `amount=${input.amount}&cancelUrl=${input.cancelUrl}&description=${input.description}&orderCode=${input.orderCode}&returnUrl=${input.returnUrl}`;
}

async function payosCreate(ctx: AdapterContext): Promise<CreateResult> {
	const { credentials: c, transaction: tx, connection } = ctx;
	const orderCode = ctx.orderCode!;
	const description = (
		normalizeAccountName(tx.description) || tx.reference
	).slice(0, 25);
	const returnUrl = ctx.returnUrl ?? "";
	const cancelUrl = ctx.cancelUrl ?? returnUrl;
	const signature = hmacHex(
		"sha256",
		c.checksumKey!,
		payosCreateSignatureData({
			amount: tx.amount,
			cancelUrl,
			description,
			orderCode,
			returnUrl,
		}),
	);
	const body: Json = {
		orderCode,
		amount: tx.amount,
		description,
		returnUrl,
		cancelUrl,
		signature,
		items: [{ name: description, quantity: 1, price: tx.amount }],
	};
	if (tx.expiresAt) body.expiredAt = Math.floor(Date.parse(tx.expiresAt) / 1000);
	if (tx.customerName) body.buyerName = tx.customerName;
	if (tx.customerEmail) body.buyerEmail = tx.customerEmail;
	if (tx.customerPhone) body.buyerPhone = tx.customerPhone;
	const { json } = await callProvider(
		ctx.transport,
		"payos",
		connection.environment,
		`${providerBaseUrl("payos", connection.environment)}/v2/payment-requests`,
		{ method: "POST", headers: payosHeaders(ctx), body },
	);
	const data = asJson(json.data);
	if (String(json.code ?? "") !== "00" || !data) {
		return {
			status: "failed",
			providerReference: String(orderCode),
			failureCode: String(json.code ?? "PROVIDER_REJECTED"),
			failureMessage:
				sanitizeProviderMessage(json.desc, secretsOf(ctx)) ||
				"payOS rejected the payment",
		};
	}
	return {
		status: "pending",
		providerReference: String(orderCode),
		providerTransactionId:
			data.paymentLinkId !== undefined ? String(data.paymentLinkId) : undefined,
		checkoutUrl: typeof data.checkoutUrl === "string" ? data.checkoutUrl : undefined,
		qrPayload: typeof data.qrCode === "string" ? data.qrCode : undefined,
		bank:
			typeof data.bin === "string" && typeof data.accountNumber === "string"
				? {
						bin: data.bin,
						code: "",
						accountNo: data.accountNumber,
						accountName:
							typeof data.accountName === "string" ? data.accountName : "",
					}
				: undefined,
	};
}

async function payosQuery(ctx: AdapterContext): Promise<QueryResult> {
	const { transaction: tx, connection } = ctx;
	const id = tx.providerReference ?? tx.providerTransactionId ?? "";
	const { json } = await callProvider(
		ctx.transport,
		"payos",
		connection.environment,
		`${providerBaseUrl("payos", connection.environment)}/v2/payment-requests/${encodeURIComponent(id)}`,
		{ method: "GET", headers: payosHeaders(ctx) },
	);
	const data = asJson(json.data);
	if (String(json.code ?? "") !== "00" || !data) {
		throw new ApiError(
			"PROVIDER_REJECTED",
			sanitizeProviderMessage(json.desc, secretsOf(ctx)) ||
				"payOS rejected the query",
			422,
		);
	}
	const status = String(data.status ?? "").toUpperCase();
	const amountPaid =
		typeof data.amountPaid === "number" ? data.amountPaid : undefined;
	const mapped: QueryResult["status"] =
		status === "PAID"
			? "paid"
			: status === "CANCELLED"
				? "cancelled"
				: status === "EXPIRED"
					? "expired"
					: status === "UNDERPAID"
						? "pending"
						: "pending";
	return {
		status: mapped,
		amount: status === "PAID" ? (amountPaid ?? tx.amount) : amountPaid,
		providerTransactionId:
			data.id !== undefined ? String(data.id) : tx.providerTransactionId,
	};
}

export async function adapterCreate(ctx: AdapterContext): Promise<CreateResult> {
	switch (ctx.connection.provider) {
		case "momo":
			return momoCreate(ctx);
		case "zalopay":
			return zaloCreate(ctx);
		case "vnpay":
			return vnpayCreate(ctx);
		case "vietqr":
		case "sepay":
			return bankQrCreate(ctx);
		case "payos":
			return payosCreate(ctx);
		default:
			throw new ApiError(
				"PROVIDER_PARTNER_REQUIRED",
				"This provider requires a partner agreement and has no self-serve adapter",
				422,
			);
	}
}

export async function adapterQuery(ctx: AdapterContext): Promise<QueryResult> {
	switch (ctx.connection.provider) {
		case "momo":
			return momoQuery(ctx);
		case "zalopay":
			return zaloQuery(ctx);
		case "vnpay":
			return vnpayQuery(ctx);
		case "payos":
			return payosQuery(ctx);
		default:
			// Offline providers have no query API; status is unchanged.
			return { status: "pending" };
	}
}

export async function adapterRefund(
	ctx: AdapterContext,
	amount: number,
	reason: string,
	refundReference: string,
): Promise<RefundResult> {
	switch (ctx.connection.provider) {
		case "momo":
			return momoRefund(ctx, amount, reason, refundReference);
		case "zalopay":
			return zaloRefund(ctx, amount, reason, refundReference);
		case "vnpay":
			return vnpayRefund(ctx, amount, reason);
		default:
			// vietqr/sepay/payos: no refund API — manual pending refund.
			return { status: "pending" };
	}
}

export async function adapterCancel(ctx: AdapterContext): Promise<void> {
	if (ctx.connection.provider !== "payos") return;
	const id = ctx.transaction.providerReference ?? "";
	const { json } = await callProvider(
		ctx.transport,
		"payos",
		ctx.connection.environment,
		`${providerBaseUrl("payos", ctx.connection.environment)}/v2/payment-requests/${encodeURIComponent(id)}/cancel`,
		{
			method: "POST",
			headers: payosHeaders(ctx),
			body: { cancellationReason: "Cancelled by merchant" },
		},
	);
	if (String(json.code ?? "") !== "00") {
		throw new ApiError(
			"PROVIDER_REJECTED",
			sanitizeProviderMessage(json.desc, secretsOf(ctx)) ||
				"payOS rejected the cancellation",
			422,
		);
	}
}

/* ------------------------------------------------------------------ */
/* Webhook verification helpers (used by the service).                 */
/* ------------------------------------------------------------------ */

export function verifyMomoIpn(
	payload: Json,
	credentials: Record<string, string>,
): boolean {
	const raw =
		`accessKey=${credentials.accessKey}&amount=${payload.amount}` +
		`&extraData=${payload.extraData ?? ""}&message=${payload.message ?? ""}` +
		`&orderId=${payload.orderId}&orderInfo=${payload.orderInfo ?? ""}` +
		`&orderType=${payload.orderType ?? ""}&partnerCode=${payload.partnerCode}` +
		`&payType=${payload.payType ?? ""}&requestId=${payload.requestId}` +
		`&responseTime=${payload.responseTime}&resultCode=${payload.resultCode}` +
		`&transId=${payload.transId}`;
	const expected = hmacHex("sha256", credentials.secretKey!, raw);
	return (
		typeof payload.signature === "string" &&
		timingSafeStringEqual(expected, payload.signature.toLowerCase())
	);
}

export function momoAck(
	payload: Json,
	credentials: Record<string, string> | undefined,
	resultCode: number,
	message: string,
	nowMs: number,
): Json {
	const ack: Json = {
		partnerCode: payload.partnerCode ?? credentials?.partnerCode ?? "",
		requestId: payload.requestId ?? "",
		orderId: payload.orderId ?? "",
		resultCode,
		message,
		responseTime: nowMs,
		extraData: payload.extraData ?? "",
	};
	if (credentials?.secretKey && credentials.accessKey) {
		const raw =
			`accessKey=${credentials.accessKey}&message=${message}` +
			`&orderId=${ack.orderId}&partnerCode=${ack.partnerCode}` +
			`&requestId=${ack.requestId}&resultCode=${resultCode}`;
		ack.signature = hmacHex("sha256", credentials.secretKey, raw);
	}
	return ack;
}

export function verifyZaloCallback(
	payload: Json,
	credentials: Record<string, string>,
): Json | undefined {
	if (typeof payload.data !== "string" || typeof payload.mac !== "string") {
		return undefined;
	}
	const expected = hmacHex("sha256", credentials.key2!, payload.data);
	if (!timingSafeStringEqual(expected, payload.mac.toLowerCase())) {
		return undefined;
	}
	try {
		return asJson(JSON.parse(payload.data));
	} catch {
		return undefined;
	}
}

export function verifyVnpayIpn(
	params: Record<string, string>,
	credentials: Record<string, string>,
): boolean {
	const { vnp_SecureHash, vnp_SecureHashType: _ignored, ...rest } = params;
	if (!vnp_SecureHash) return false;
	const expected = hmacHex("sha512", credentials.hashSecret!, vnpaySignData(rest));
	return timingSafeStringEqual(expected, vnp_SecureHash.toLowerCase());
}

export function payosWebhookSignatureData(data: Json): string {
	return Object.keys(data)
		.sort()
		.filter((key) => data[key] !== null && data[key] !== undefined)
		.map((key) => {
			const value = data[key];
			const text =
				typeof value === "object" ? JSON.stringify(value) : String(value);
			return `${key}=${text}`;
		})
		.join("&");
}

export function verifyPayosWebhook(
	payload: Json,
	credentials: Record<string, string>,
): Json | undefined {
	const data = asJson(payload.data);
	if (!data || typeof payload.signature !== "string") return undefined;
	const expected = hmacHex(
		"sha256",
		credentials.checksumKey!,
		payosWebhookSignatureData(data),
	);
	return timingSafeStringEqual(expected, payload.signature.toLowerCase())
		? data
		: undefined;
}

export { momoStatus };
