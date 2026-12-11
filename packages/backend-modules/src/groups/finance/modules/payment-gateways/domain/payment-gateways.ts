/**
 * Payment gateways domain (group C): the shared engine behind the
 * payment-gateways module and its wallet-payments / bank-qr-payments
 * facades. Provider protocols follow each provider's official public
 * documentation; ShopeePay is registered partner-required only (no
 * public self-serve merchant API, so no fake adapter is shipped).
 */

export type PaymentProviderCode =
	| "momo"
	| "zalopay"
	| "shopeepay"
	| "vnpay"
	| "vietqr"
	| "sepay"
	| "payos";
export type PaymentCategory = "wallet" | "bank";
export type PaymentEnvironment = "sandbox" | "production";
export type ConnectionStatus =
	| "not-configured"
	| "ready"
	| "disabled"
	| "error";
export type TransactionStatus =
	| "pending"
	| "paid"
	| "failed"
	| "expired"
	| "cancelled"
	| "partially-refunded"
	| "refunded";
export type RefundStatus = "pending" | "succeeded" | "failed";
export type WebhookEventStatus =
	| "received"
	| "processed"
	| "duplicate"
	| "rejected"
	| "unmatched"
	| "amount-mismatch";
export type ReconciliationType =
	| "unmatched"
	| "amount-mismatch"
	| "late-payment"
	| "manual-review";
export type ReconciliationStatus = "open" | "resolved" | "ignored";
export type PaymentChannel =
	| "checkout"
	| "pos"
	| "order"
	| "invoice"
	| "manual";

export interface CredentialField {
	key: string;
	label: string;
	secret: boolean;
	required: boolean;
}

export interface ProviderCapabilities {
	create: boolean;
	query: boolean;
	refund: boolean;
	webhook: boolean;
	qr: boolean;
	redirect: boolean;
}

export interface PaymentProvider {
	code: PaymentProviderCode;
	name: string;
	category: PaymentCategory;
	environments: readonly PaymentEnvironment[];
	credentialFields: readonly CredentialField[];
	capabilities: ProviderCapabilities;
	sandboxAvailable: boolean;
	docsUrl: string;
	status: "ready" | "partner-required";
}

const BOTH: readonly PaymentEnvironment[] = ["sandbox", "production"];

export const PAYMENT_PROVIDERS: readonly PaymentProvider[] = [
	{
		code: "momo",
		name: "MoMo",
		category: "wallet",
		environments: BOTH,
		credentialFields: [
			{ key: "partnerCode", label: "Partner code", secret: false, required: true },
			{ key: "accessKey", label: "Access key", secret: true, required: true },
			{ key: "secretKey", label: "Secret key", secret: true, required: true },
		],
		capabilities: { create: true, query: true, refund: true, webhook: true, qr: true, redirect: true },
		sandboxAvailable: true,
		docsUrl: "https://developers.momo.vn/v3/docs/payment/guides/home/",
		status: "ready",
	},
	{
		code: "zalopay",
		name: "ZaloPay",
		category: "wallet",
		environments: BOTH,
		credentialFields: [
			{ key: "appId", label: "App ID", secret: false, required: true },
			{ key: "key1", label: "Key 1", secret: true, required: true },
			{ key: "key2", label: "Key 2", secret: true, required: true },
		],
		capabilities: { create: true, query: true, refund: true, webhook: true, qr: true, redirect: true },
		sandboxAvailable: true,
		docsUrl: "https://docs.zalopay.vn/v2/",
		status: "ready",
	},
	{
		code: "shopeepay",
		name: "ShopeePay",
		category: "wallet",
		environments: BOTH,
		credentialFields: [
			{ key: "partnerId", label: "Partner ID", secret: false, required: true },
			{ key: "secretKey", label: "Secret key", secret: true, required: true },
		],
		// Partner-required: no public self-serve merchant onboarding/API,
		// so connections and sessions are refused (422) instead of faked.
		capabilities: { create: false, query: false, refund: false, webhook: false, qr: false, redirect: false },
		sandboxAvailable: false,
		docsUrl: "https://shopeepay.vn/",
		status: "partner-required",
	},
	{
		code: "vnpay",
		name: "VNPay",
		category: "bank",
		environments: BOTH,
		credentialFields: [
			{ key: "tmnCode", label: "Terminal code (vnp_TmnCode)", secret: false, required: true },
			{ key: "hashSecret", label: "Hash secret", secret: true, required: true },
		],
		capabilities: { create: true, query: true, refund: true, webhook: true, qr: true, redirect: true },
		sandboxAvailable: true,
		docsUrl: "https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html",
		status: "ready",
	},
	{
		code: "vietqr",
		name: "VietQR",
		category: "bank",
		environments: BOTH,
		credentialFields: [],
		// Offline EMVCo payload generation only: no webhook, no query,
		// never self-marks paid; confirmation is manual/reconciled.
		capabilities: { create: true, query: false, refund: false, webhook: false, qr: true, redirect: false },
		sandboxAvailable: true,
		docsUrl: "https://vietqr.net/portal-service/download/documents/QR_Format_T&C_v1.0_VN_092020.pdf",
		status: "ready",
	},
	{
		code: "sepay",
		name: "SePay",
		category: "bank",
		environments: BOTH,
		credentialFields: [
			{ key: "webhookApiKey", label: "Webhook API key", secret: true, required: true },
			{ key: "apiToken", label: "API token", secret: true, required: false },
		],
		capabilities: { create: true, query: false, refund: false, webhook: true, qr: true, redirect: false },
		sandboxAvailable: true,
		docsUrl: "https://docs.sepay.vn/",
		status: "ready",
	},
	{
		code: "payos",
		name: "payOS",
		category: "bank",
		environments: BOTH,
		credentialFields: [
			{ key: "clientId", label: "Client ID", secret: false, required: true },
			{ key: "apiKey", label: "API key", secret: true, required: true },
			{ key: "checksumKey", label: "Checksum key", secret: true, required: true },
		],
		// payOS has no refund API: refunds stay manual/pending.
		capabilities: { create: true, query: true, refund: false, webhook: true, qr: true, redirect: true },
		sandboxAvailable: true,
		docsUrl: "https://payos.vn/docs/",
		status: "ready",
	},
];

export function getProvider(code: string): PaymentProvider | undefined {
	return PAYMENT_PROVIDERS.find((provider) => provider.code === code);
}

export interface BankInfo {
	bin: string;
	code: string;
	name: string;
}

/** Major Vietnamese banks with their VietQR/NAPAS BIN (only certain BINs). */
export const BANKS: readonly BankInfo[] = [
	{ bin: "970436", code: "VCB", name: "Vietcombank" },
	{ bin: "970415", code: "ICB", name: "VietinBank" },
	{ bin: "970418", code: "BIDV", name: "BIDV" },
	{ bin: "970405", code: "VBA", name: "Agribank" },
	{ bin: "970407", code: "TCB", name: "Techcombank" },
	{ bin: "970422", code: "MB", name: "MB Bank" },
	{ bin: "970416", code: "ACB", name: "ACB" },
	{ bin: "970432", code: "VPB", name: "VPBank" },
	{ bin: "970423", code: "TPB", name: "TPBank" },
	{ bin: "970403", code: "STB", name: "Sacombank" },
	{ bin: "970437", code: "HDB", name: "HDBank" },
	{ bin: "970441", code: "VIB", name: "VIB" },
	{ bin: "970443", code: "SHB", name: "SHB" },
	{ bin: "970431", code: "EIB", name: "Eximbank" },
	{ bin: "970426", code: "MSB", name: "MSB" },
	{ bin: "970448", code: "OCB", name: "OCB" },
	{ bin: "970449", code: "LPB", name: "LPBank" },
	{ bin: "970440", code: "SEAB", name: "SeABank" },
];

export function bankByBin(bin: string): BankInfo | undefined {
	return BANKS.find((bank) => bank.bin === bin);
}
export function bankByCode(code: string): BankInfo | undefined {
	return BANKS.find(
		(bank) => bank.code.toLowerCase() === code.trim().toLowerCase(),
	);
}

/** Strip Vietnamese diacritics and uppercase (bank account names). */
export function normalizeAccountName(value: string): string {
	return value
		.replace(/[đĐ]/g, "D")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toUpperCase()
		.replace(/[^A-Z0-9 ]+/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function tlv(id: string, value: string): string {
	return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** CRC16-CCITT (0xFFFF, poly 0x1021) as used by EMVCo/VietQR tag 63. */
export function crc16Ccitt(input: string): string {
	let crc = 0xffff;
	for (let i = 0; i < input.length; i++) {
		crc ^= input.charCodeAt(i) << 8;
		for (let bit = 0; bit < 8; bit++) {
			crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
		}
	}
	return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Dynamic VietQR EMVCo payload: 00=01, 01=12 (dynamic), 38 merchant
 * account (A000000727 + BIN/account + QRIBFTTA), 53=704 (VND),
 * 54 amount, 58=VN, 62/08 additional info (reference), 63 CRC.
 */
export function buildVietQrPayload(input: {
	bankBin: string;
	accountNo: string;
	amount: number;
	addInfo: string;
}): string {
	const merchant = tlv(
		"38",
		tlv("00", "A000000727") +
			tlv("01", tlv("00", input.bankBin) + tlv("01", input.accountNo)) +
			tlv("02", "QRIBFTTA"),
	);
	const addInfo = input.addInfo.replace(/[^A-Za-z0-9 ]+/g, "").slice(0, 25);
	const body =
		tlv("00", "01") +
		tlv("01", "12") +
		merchant +
		tlv("53", "704") +
		tlv("54", String(input.amount)) +
		tlv("58", "VN") +
		(addInfo ? tlv("62", tlv("08", addInfo)) : "") +
		"6304";
	return body + crc16Ccitt(body);
}

/* ------------------------------------------------------------------ */
/* Stored records (internal; views are built by the service).          */
/* ------------------------------------------------------------------ */

export interface ConnectionConfig {
	returnUrl?: string;
	cancelUrl?: string;
	webhookBaseUrl?: string;
	storeId?: string;
	bankBin?: string;
	bankCode?: string;
	accountNo?: string;
	accountName?: string;
	ipAddr?: string;
}

export interface PaymentConnection {
	id: string;
	orgId: string;
	provider: PaymentProviderCode;
	environment: PaymentEnvironment;
	displayName: string;
	enabled: boolean;
	config: ConnectionConfig;
	/** AES-256-GCM ciphertext per credential key; never plaintext. */
	credentialsCiphertext: Record<string, string>;
	lastTestedAt?: string;
	lastTestStatus?: "ready" | "error";
	lastTestMessage?: string;
	createdAt: string;
	updatedAt: string;
}

export interface PaymentTransaction {
	id: string;
	orgId: string;
	reference: string;
	provider: PaymentProviderCode;
	providerReference?: string;
	connectionId: string;
	environment: PaymentEnvironment;
	amount: number;
	currency: "VND";
	description: string;
	status: TransactionStatus;
	channel: PaymentChannel;
	orderId?: string;
	invoiceId?: string;
	customerId?: string;
	customerName?: string;
	customerPhone?: string;
	customerEmail?: string;
	method?: string;
	checkoutUrl?: string;
	qrPayload?: string;
	deeplink?: string;
	bank?: { bin: string; code: string; accountNo: string; accountName: string };
	expiresAt?: string;
	paidAt?: string;
	refundedAmount: number;
	providerTransactionId?: string;
	failureCode?: string;
	failureMessage?: string;
	simulated: boolean;
	/** Internal bookkeeping, never exposed in views. */
	idempotencyKey?: string;
	idempotencyFingerprint?: string;
	providerCreatedDate?: string;
	createdAt: string;
	updatedAt: string;
}

export interface PaymentRefund {
	id: string;
	orgId: string;
	transactionId: string;
	amount: number;
	reason?: string;
	status: RefundStatus;
	providerRefundId?: string;
	failureCode?: string;
	failureMessage?: string;
	idempotencyKey?: string;
	idempotencyFingerprint?: string;
	createdAt: string;
	updatedAt: string;
}

export interface WebhookEvent {
	id: string;
	orgId: string;
	provider: PaymentProviderCode;
	providerEventId?: string;
	transactionId?: string;
	status: WebhookEventStatus;
	reference?: string;
	amount?: number;
	detail?: string;
	payloadHash: string;
	createdAt: string;
	processedAt?: string;
}

export interface ReconciliationItem {
	id: string;
	orgId: string;
	type: ReconciliationType;
	provider: PaymentProviderCode;
	reference?: string;
	amount?: number;
	expectedAmount?: number;
	transactionId?: string;
	status: ReconciliationStatus;
	detail?: string;
	resolution?: string;
	createdAt: string;
	resolvedAt?: string;
}

export interface PaymentSettings {
	simulatorEnabled: boolean;
	autoExpireMinutes: number;
	requireManualReviewOnMismatch: boolean;
	defaultEnvironment: PaymentEnvironment;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
	simulatorEnabled: true,
	autoExpireMinutes: 30,
	requireManualReviewOnMismatch: true,
	defaultEnvironment: "sandbox",
};

export const SIMULATOR_SCENARIOS = [
	"paid",
	"failed",
	"pending",
	"expired",
	"cancelled",
	"refund-pending",
	"refund-partial",
	"refund-full",
	"duplicate-webhook",
	"forged-webhook",
	"unmatched",
	"amount-mismatch",
] as const;
export type SimulatorScenario = (typeof SIMULATOR_SCENARIOS)[number];
