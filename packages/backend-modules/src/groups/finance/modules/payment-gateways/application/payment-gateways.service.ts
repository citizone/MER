import { randomBytes, randomUUID } from "node:crypto";
import {
	mockProvidersAllowed,
	ApiError,
	FieldValidator,
	assertSafeObject,
	isValidEmail,
	matchesSearch,
	sanitizeText,
	type AuditStore,
} from "@mer/backend-platform";
import {
	BANKS,
	DEFAULT_PAYMENT_SETTINGS,
	PAYMENT_PROVIDERS,
	SIMULATOR_SCENARIOS,
	bankByBin,
	bankByCode,
	getProvider,
	normalizeAccountName,
	type ConnectionConfig,
	type PaymentCategory,
	type PaymentChannel,
	type PaymentConnection,
	type PaymentEnvironment,
	type PaymentProvider,
	type PaymentProviderCode,
	type PaymentRefund,
	type PaymentSettings,
	type PaymentTransaction,
	type ReconciliationItem,
	type SimulatorScenario,
	type TransactionStatus,
	type WebhookEvent,
} from "../domain/payment-gateways";
import {
	adapterCancel,
	adapterCreate,
	adapterQuery,
	adapterRefund,
	defaultTransport,
	momoAck,
	momoStatus,
	sanitizeProviderMessage,
	verifyMomoIpn,
	verifyPayosWebhook,
	verifyVnpayIpn,
	verifyZaloCallback,
	type AdapterContext,
	type PaymentTransport,
} from "./adapters";
import {
	decryptCredential,
	encryptCredential,
	sha256Hex,
	timingSafeStringEqual,
} from "./crypto";
import type { PaymentGatewaysStore } from "./payment-gateways-store";

export interface PaymentGatewaysServiceDeps {
	transport?: PaymentTransport;
	now?: () => number;
	audit?: AuditStore;
}
export interface CallOptions {
	actorId?: string;
}

export type ConnectionInput = Record<string, unknown>;
export type TransactionInput = Record<string, unknown>;
export type ListQuery = Record<string, unknown>;

const ENVIRONMENTS = ["sandbox", "production"] as const;
const CHANNELS = ["checkout", "pos", "order", "invoice", "manual"] as const;
const TX_STATUSES = [
	"pending", "paid", "failed", "expired", "cancelled",
	"partially-refunded", "refunded",
] as const;
const CONFIG_KEYS = [
	"returnUrl", "cancelUrl", "webhookBaseUrl", "storeId", "bankBin",
	"bankCode", "accountNo", "accountName", "ipAddr",
] as const;
const REFERENCE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}
function cleanText(value: unknown, max = 255): string {
	return sanitizeText(value, max).replace(/[<>]/g, "").trim();
}
function stableStringify(value: unknown): string {
	if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
	if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
	return `{${Object.entries(value as Record<string, unknown>)
		.filter(([, v]) => v !== undefined)
		.sort(([a], [b]) => (a < b ? -1 : 1))
		.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
		.join(",")}}`;
}
function notFound(what: string): ApiError {
	return new ApiError("NOT_FOUND", `${what} not found`, 404);
}

/**
 * Payment gateways engine: connections with encrypted credentials,
 * transactions, refunds, webhook inbox, reconciliation, settings,
 * dashboard and a sandbox-only simulator. Wallet/bank facades call
 * the same service with a category filter — one shared store.
 *
 * Money rule: a transaction becomes paid only from a signature-verified
 * webhook or provider query that matches org/provider/connection/
 * amount/currency/reference. Verified paid wins over
 * pending/expired/cancelled/failed (money already arrived) and records
 * a late-payment reconciliation item; paid never regresses to failed.
 */
export class PaymentGatewaysService {
	constructor(
		private readonly store: PaymentGatewaysStore,
		private readonly deps: PaymentGatewaysServiceDeps = {},
	) {}

	private nowMs(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}
	private nowIso(): string {
		return new Date(this.nowMs()).toISOString();
	}
	private transport(): PaymentTransport {
		return this.deps.transport ?? defaultTransport;
	}
	private audit(
		orgId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		try {
			this.deps.audit?.append({
				tenantId: orgId,
				actorId: options.actorId ?? "system",
				action,
				objectType: "payment-gateways",
				objectId,
				timestamp: this.nowMs(),
				before,
				after,
			});
		} catch {
			/* audit must never break a payment flow */
		}
	}

	/** Status-transition audit with the previous status (money trail). */
	private auditTxStatus(
		before: PaymentTransaction,
		after: PaymentTransaction,
		options: CallOptions,
		source: string,
	): void {
		if (before.status === after.status) return;
		this.audit(
			after.orgId,
			options,
			`payment-gateways.transaction.${after.status}`,
			after.id,
			{
				provider: after.provider,
				reference: after.reference,
				amount: after.amount,
				status: after.status,
				failureCode: after.failureCode ?? null,
				source,
			},
			{ status: before.status, failureCode: before.failureCode ?? null },
		);
	}

	/* ---------------- providers / banks ---------------- */

	listProviders(category?: PaymentCategory): PaymentProvider[] {
		return PAYMENT_PROVIDERS.filter(
			(provider) => !category || provider.category === category,
		).map((provider) => ({
			...provider,
			credentialFields: provider.credentialFields.map((f) => ({ ...f })),
			capabilities: { ...provider.capabilities },
		}));
	}

	listBanks() {
		return BANKS.map((bank) => ({ ...bank }));
	}

	/* ---------------- validation helpers ---------------- */

	private bodyObject(input: unknown, field = "body"): Record<string, unknown> {
		if (!isRecord(input)) {
			const v = new FieldValidator();
			v.add(field, "INVALID_OBJECT", `${field} must be an object`);
			v.throwIfInvalid();
		}
		return assertSafeObject(input as Record<string, unknown>, field);
	}

	private validateUrl(
		v: FieldValidator,
		value: unknown,
		field: string,
		environment: PaymentEnvironment,
	): string | undefined {
		if (value === undefined || value === null || value === "") return undefined;
		if (typeof value !== "string" || value.length > 2048 || /\s/.test(value)) {
			v.add(field, "INVALID_URL", `${field} must be a valid URL`);
			return undefined;
		}
		let url: URL;
		try {
			url = new URL(value.trim());
		} catch {
			v.add(field, "INVALID_URL", `${field} must be a valid URL`);
			return undefined;
		}
		const localhost =
			url.hostname === "localhost" || url.hostname === "127.0.0.1";
		if (url.username || url.password) {
			v.add(field, "INVALID_URL", `${field} must not contain credentials`);
			return undefined;
		}
		if (
			url.protocol !== "https:" &&
			!(url.protocol === "http:" && localhost && environment === "sandbox")
		) {
			v.add(
				field,
				"INVALID_URL",
				`${field} must use HTTPS (http://localhost is allowed in sandbox)`,
			);
			return undefined;
		}
		return url.href.replace(/\/$/, "");
	}

	private validateConfig(
		raw: Record<string, unknown>,
		base: ConnectionConfig,
		environment: PaymentEnvironment,
		provider: PaymentProviderCode,
	): ConnectionConfig {
		const v = new FieldValidator();
		const config: ConnectionConfig = { ...base };
		for (const key of Object.keys(raw)) {
			if (!(CONFIG_KEYS as readonly string[]).includes(key)) {
				v.add(`config.${key}`, "UNKNOWN_FIELD", `config.${key} is not supported`);
			}
		}
		for (const field of ["returnUrl", "cancelUrl", "webhookBaseUrl"] as const) {
			if (field in raw) {
				if (raw[field] === null || raw[field] === "") delete config[field];
				else {
					const url = this.validateUrl(v, raw[field], `config.${field}`, environment);
					if (url) config[field] = url;
				}
			}
		}
		if ("storeId" in raw) {
			if (raw.storeId === null || raw.storeId === "") delete config.storeId;
			else if (typeof raw.storeId === "string" && raw.storeId.trim().length <= 64)
				config.storeId = raw.storeId.trim();
			else v.add("config.storeId", "INVALID", "config.storeId must be a short string");
		}
		if ("ipAddr" in raw) {
			if (raw.ipAddr === null || raw.ipAddr === "") delete config.ipAddr;
			else if (
				typeof raw.ipAddr === "string" &&
				/^(\d{1,3}\.){3}\d{1,3}$/.test(raw.ipAddr.trim())
			)
				config.ipAddr = raw.ipAddr.trim();
			else v.add("config.ipAddr", "INVALID_IP", "config.ipAddr must be an IPv4 address");
		}
		if ("bankCode" in raw && raw.bankCode !== null && raw.bankCode !== "") {
			if (typeof raw.bankCode === "string" && bankByCode(raw.bankCode)) {
				const bank = bankByCode(raw.bankCode)!;
				config.bankCode = bank.code;
				if (!("bankBin" in raw)) config.bankBin = bank.bin;
			} else {
				v.add("config.bankCode", "UNKNOWN_BANK", "config.bankCode is not a supported bank");
			}
		} else if (raw.bankCode === null || raw.bankCode === "") {
			delete config.bankCode;
		}
		if ("bankBin" in raw) {
			if (raw.bankBin === null || raw.bankBin === "") {
				delete config.bankBin;
				delete config.bankCode;
			} else if (typeof raw.bankBin === "string" && /^\d{6}$/.test(raw.bankBin.trim())) {
				const bank = bankByBin(raw.bankBin.trim());
				if (!bank) {
					v.add("config.bankBin", "UNKNOWN_BANK", "config.bankBin is not a supported bank BIN");
				} else {
					config.bankBin = bank.bin;
					config.bankCode = bank.code;
				}
			} else {
				v.add("config.bankBin", "INVALID_BIN", "config.bankBin must be a 6-digit bank BIN");
			}
		}
		if ("accountNo" in raw) {
			if (raw.accountNo === null || raw.accountNo === "") delete config.accountNo;
			else if (typeof raw.accountNo === "string" && /^\d{6,19}$/.test(raw.accountNo.trim()))
				config.accountNo = raw.accountNo.trim();
			else v.add("config.accountNo", "INVALID_ACCOUNT", "config.accountNo must be 6-19 digits");
		}
		if ("accountName" in raw) {
			if (raw.accountName === null || raw.accountName === "") delete config.accountName;
			else if (typeof raw.accountName === "string" && raw.accountName.trim()) {
				const name = normalizeAccountName(raw.accountName);
				if (name.length < 2 || name.length > 100)
					v.add("config.accountName", "INVALID", "config.accountName is invalid");
				else config.accountName = name;
			} else v.add("config.accountName", "INVALID", "config.accountName is required");
		}
		if (provider !== "vietqr" && provider !== "sepay") {
			// Bank config is only meaningful for QR bank providers.
			delete config.bankBin;
			delete config.bankCode;
			delete config.accountNo;
			delete config.accountName;
		}
		v.throwIfInvalid();
		return config;
	}

	/** Merge credential input: missing/empty keeps, null deletes. */
	private mergeCredentials(
		provider: PaymentProvider,
		raw: Record<string, unknown>,
		existingPlain: Record<string, string>,
	): Record<string, string> {
		const v = new FieldValidator();
		const merged = { ...existingPlain };
		const known = new Set(provider.credentialFields.map((f) => f.key));
		for (const [key, value] of Object.entries(raw)) {
			if (!known.has(key)) {
				v.add(`credentials.${key}`, "UNKNOWN_FIELD", `credentials.${key} is not supported for ${provider.code}`);
				continue;
			}
			if (value === null) {
				delete merged[key];
			} else if (value === undefined || value === "") {
				/* keep existing */
			} else if (typeof value === "string" && value.trim().length <= 512) {
				merged[key] = value.trim();
			} else {
				v.add(`credentials.${key}`, "INVALID", `credentials.${key} must be a string`);
			}
		}
		if (provider.code === "zalopay" && merged.appId && !/^\d+$/.test(merged.appId)) {
			v.add("credentials.appId", "INVALID", "credentials.appId must be numeric");
		}
		v.throwIfInvalid();
		return merged;
	}

	private decryptAll(connection: PaymentConnection): Record<string, string> {
		const plain: Record<string, string> = {};
		for (const [key, ciphertext] of Object.entries(connection.credentialsCiphertext)) {
			const value = decryptCredential(
				ciphertext,
				connection.orgId,
				connection.id,
				connection.provider,
			);
			if (value !== undefined) plain[key] = value;
		}
		return plain;
	}

	private encryptAll(
		orgId: string,
		connectionId: string,
		provider: PaymentProviderCode,
		plain: Record<string, string>,
	): Record<string, string> {
		const out: Record<string, string> = {};
		for (const [key, value] of Object.entries(plain)) {
			out[key] = encryptCredential(value, orgId, connectionId, provider);
		}
		return out;
	}

	private missingRequirements(connection: PaymentConnection): string[] {
		const provider = getProvider(connection.provider)!;
		const missing: string[] = [];
		for (const field of provider.credentialFields) {
			if (field.required && !connection.credentialsCiphertext[field.key]) {
				missing.push(`credentials.${field.key}`);
			}
		}
		if (connection.provider === "vietqr" || connection.provider === "sepay") {
			if (!connection.config.bankBin) missing.push("config.bankBin");
			if (!connection.config.accountNo) missing.push("config.accountNo");
			if (!connection.config.accountName) missing.push("config.accountName");
		}
		return missing;
	}

	private connectionStatus(connection: PaymentConnection) {
		if (!connection.enabled) return "disabled" as const;
		if (this.missingRequirements(connection).length > 0)
			return "not-configured" as const;
		if (connection.lastTestStatus === "error") return "error" as const;
		return "ready" as const;
	}

	private webhookUrl(connection: PaymentConnection): string | undefined {
		const base = connection.config.webhookBaseUrl;
		if (!base) return undefined;
		const trimmed = base.replace(/\/$/, "");
		const path = trimmed.endsWith("/api/v1")
			? `/orgs/${connection.orgId}/payment-gateways/webhooks/${connection.provider}`
			: `/api/v1/orgs/${connection.orgId}/payment-gateways/webhooks/${connection.provider}`;
		return `${trimmed}${path}`;
	}

	connectionView(connection: PaymentConnection) {
		const provider = getProvider(connection.provider)!;
		const plain = this.decryptAll(connection);
		return {
			id: connection.id,
			provider: connection.provider,
			environment: connection.environment,
			displayName: connection.displayName,
			enabled: connection.enabled,
			status: this.connectionStatus(connection),
			config: { ...connection.config },
			credentialFields: provider.credentialFields.map((field) => {
				const value = plain[field.key];
				return {
					key: field.key,
					label: field.label,
					secret: field.secret,
					required: field.required,
					configured: value !== undefined,
					maskedValue: value
						? value.length <= 4
							? "****"
							: `****${value.slice(-4)}`
						: null,
				};
			}),
			webhookUrl: this.webhookUrl(connection) ?? null,
			lastTestedAt: connection.lastTestedAt ?? null,
			lastTestStatus: connection.lastTestStatus ?? null,
			createdAt: connection.createdAt,
			updatedAt: connection.updatedAt,
		};
	}

	/* ---------------- connections ---------------- */

	listConnections(orgId: string, query: ListQuery = {}, category?: PaymentCategory) {
		const v = new FieldValidator();
		const page = this.pageParams(v, query);
		const provider = this.enumQuery(v, query, "provider", PAYMENT_PROVIDERS.map((p) => p.code));
		const environment = this.enumQuery(v, query, "environment", ENVIRONMENTS);
		const status = this.enumQuery(v, query, "status", [
			"not-configured", "ready", "disabled", "error",
		] as const);
		v.throwIfInvalid();
		let rows = this.store.listConnections(orgId);
		if (category)
			rows = rows.filter((r) => getProvider(r.provider)?.category === category);
		if (provider) rows = rows.filter((r) => r.provider === provider);
		if (environment) rows = rows.filter((r) => r.environment === environment);
		if (status) rows = rows.filter((r) => this.connectionStatus(r) === status);
		if (typeof query.q === "string" && query.q.trim())
			rows = rows.filter((r) =>
				matchesSearch(query.q, r.displayName, r.provider, r.environment),
			);
		rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		return this.paginate(rows.map((r) => this.connectionView(r)), page);
	}

	createConnection(orgId: string, input: ConnectionInput, options: CallOptions = {}) {
		const body = this.bodyObject(input);
		const v = new FieldValidator();
		const providerCode = typeof body.provider === "string" ? body.provider : "";
		const provider = getProvider(providerCode);
		if (!provider) v.add("provider", "INVALID_PROVIDER", "provider is not supported");
		const environment =
			body.environment === undefined
				? this.getSettings(orgId).defaultEnvironment
				: (body.environment as PaymentEnvironment);
		if (!ENVIRONMENTS.includes(environment))
			v.add("environment", "INVALID_ENUM", "environment must be sandbox or production");
		const displayName =
			typeof body.displayName === "string" && body.displayName.trim()
				? cleanText(body.displayName, 120)
				: provider
					? `${provider.name} ${environment}`
					: "";
		if (body.displayName !== undefined && !displayName)
			v.add("displayName", "INVALID", "displayName must be a non-empty string");
		if (body.enabled !== undefined && typeof body.enabled !== "boolean")
			v.add("enabled", "INVALID_BOOLEAN", "enabled must be a boolean");
		v.throwIfInvalid();
		if (provider!.status === "partner-required") {
			throw new ApiError(
				"PROVIDER_PARTNER_REQUIRED",
				`${provider!.name} requires a partner agreement and cannot be connected self-serve`,
				422,
			);
		}
		// Accept nested config/credentials and flat known fields.
		const rawConfig: Record<string, unknown> = {
			...(isRecord(body.config) ? body.config : {}),
		};
		const rawCredentials: Record<string, unknown> = {
			...(isRecord(body.credentials) ? body.credentials : {}),
		};
		for (const key of CONFIG_KEYS) if (key in body) rawConfig[key] = body[key];
		for (const field of provider!.credentialFields)
			if (field.key in body) rawCredentials[field.key] = body[field.key];
		if (body.config !== undefined && !isRecord(body.config)) {
			const vv = new FieldValidator();
			vv.add("config", "INVALID_OBJECT", "config must be an object");
			vv.throwIfInvalid();
		}
		if (body.credentials !== undefined && !isRecord(body.credentials)) {
			const vv = new FieldValidator();
			vv.add("credentials", "INVALID_OBJECT", "credentials must be an object");
			vv.throwIfInvalid();
		}
		const config = this.validateConfig(rawConfig, {}, environment, provider!.code);
		const plain = this.mergeCredentials(provider!, rawCredentials, {});
		const id = randomUUID();
		const now = this.nowIso();
		const connection: PaymentConnection = {
			id,
			orgId,
			provider: provider!.code,
			environment,
			displayName,
			enabled: body.enabled === undefined ? true : (body.enabled as boolean),
			config,
			credentialsCiphertext: this.encryptAll(orgId, id, provider!.code, plain),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertConnection(connection);
		this.audit(orgId, options, "payment-gateways.connection.created", id, {
			provider: connection.provider,
			environment,
			status: this.connectionStatus(connection),
		});
		return this.connectionView(connection);
	}

	private findConnectionOr404(
		orgId: string,
		connectionId: string,
		category?: PaymentCategory,
	): PaymentConnection {
		const connection = this.store.findConnection(orgId, connectionId);
		if (
			!connection ||
			(category && getProvider(connection.provider)?.category !== category)
		) {
			throw notFound("Payment connection");
		}
		return connection;
	}

	getConnection(orgId: string, connectionId: string, category?: PaymentCategory) {
		return this.connectionView(
			this.findConnectionOr404(orgId, connectionId, category),
		);
	}

	updateConnection(
		orgId: string,
		connectionId: string,
		input: ConnectionInput,
		options: CallOptions = {},
	) {
		const connection = this.findConnectionOr404(orgId, connectionId);
		const body = this.bodyObject(input);
		const v = new FieldValidator();
		if (body.provider !== undefined && body.provider !== connection.provider)
			v.add("provider", "IMMUTABLE", "provider cannot be changed");
		if (body.environment !== undefined && body.environment !== connection.environment)
			v.add("environment", "IMMUTABLE", "environment cannot be changed");
		if (body.enabled !== undefined && typeof body.enabled !== "boolean")
			v.add("enabled", "INVALID_BOOLEAN", "enabled must be a boolean");
		let displayName = connection.displayName;
		if (body.displayName !== undefined) {
			displayName = cleanText(body.displayName, 120);
			if (!displayName) v.add("displayName", "INVALID", "displayName must be non-empty");
		}
		v.throwIfInvalid();
		const provider = getProvider(connection.provider)!;
		const rawConfig: Record<string, unknown> = {
			...(isRecord(body.config) ? body.config : {}),
		};
		const rawCredentials: Record<string, unknown> = {
			...(isRecord(body.credentials) ? body.credentials : {}),
		};
		for (const key of CONFIG_KEYS) if (key in body) rawConfig[key] = body[key];
		for (const field of provider.credentialFields)
			if (field.key in body) rawCredentials[field.key] = body[field.key];
		const config = this.validateConfig(
			rawConfig,
			connection.config,
			connection.environment,
			connection.provider,
		);
		const plain = this.mergeCredentials(
			provider,
			rawCredentials,
			this.decryptAll(connection),
		);
		const updated: PaymentConnection = {
			...connection,
			displayName,
			enabled:
				body.enabled === undefined ? connection.enabled : (body.enabled as boolean),
			config,
			credentialsCiphertext: this.encryptAll(
				orgId,
				connection.id,
				connection.provider,
				plain,
			),
			lastTestStatus: undefined,
			lastTestMessage: undefined,
			updatedAt: this.nowIso(),
		};
		this.store.updateConnection(updated);
		this.audit(
			orgId,
			options,
			"payment-gateways.connection.updated",
			connection.id,
			{
				provider: updated.provider,
				environment: updated.environment,
				displayName: updated.displayName,
				enabled: updated.enabled,
				status: this.connectionStatus(updated),
			},
			{
				provider: connection.provider,
				environment: connection.environment,
				displayName: connection.displayName,
				enabled: connection.enabled,
				status: this.connectionStatus(connection),
			},
		);
		return this.connectionView(updated);
	}

	deleteConnection(orgId: string, connectionId: string, options: CallOptions = {}) {
		const connection = this.findConnectionOr404(orgId, connectionId);
		// Transactions keep referencing the connection for webhook
		// signature verification, provider query and refunds; deleting
		// it would orphan them (a pending payment could never settle).
		// Disable instead — deletion is only for unused connections.
		const inUse = this.store
			.listTransactions(orgId)
			.some((tx) => tx.connectionId === connectionId);
		if (inUse) {
			throw new ApiError(
				"CONNECTION_IN_USE",
				"Connection has transactions and cannot be deleted; disable it instead",
				409,
				{ connectionId },
			);
		}
		this.store.deleteConnection(orgId, connectionId);
		this.audit(
			orgId,
			options,
			"payment-gateways.connection.deleted",
			connectionId,
			{ provider: connection.provider, deleted: true },
			{
				provider: connection.provider,
				environment: connection.environment,
				displayName: connection.displayName,
				enabled: connection.enabled,
			},
		);
		return { id: connectionId, deleted: true };
	}

	testConnection(orgId: string, connectionId: string, options: CallOptions = {}) {
		const connection = this.findConnectionOr404(orgId, connectionId);
		const missing = this.missingRequirements(connection);
		const checkedAt = this.nowIso();
		const offline = ["vietqr", "sepay", "vnpay"].includes(connection.provider);
		const message =
			missing.length > 0
				? `Missing required configuration: ${missing.join(", ")}`
				: offline
					? "Offline configuration check passed; no live provider call was made"
					: "Credential format and official endpoint allowlist check passed; no live provider call was made";
		const updated: PaymentConnection = {
			...connection,
			lastTestedAt: checkedAt,
			lastTestStatus: missing.length > 0 ? "error" : "ready",
			lastTestMessage: message,
			updatedAt: checkedAt,
		};
		this.store.updateConnection(updated);
		this.audit(orgId, options, "payment-gateways.connection.tested", connectionId, {
			provider: connection.provider,
			result: updated.lastTestStatus,
		});
		return {
			...this.connectionView(updated),
			test: {
				status: updated.lastTestStatus,
				message,
				checkedAt,
				live: false,
				missing,
			},
		};
	}

	setConnectionEnabled(
		orgId: string,
		connectionId: string,
		enabled: boolean,
		options: CallOptions = {},
	) {
		const connection = this.findConnectionOr404(orgId, connectionId);
		if (enabled && this.missingRequirements(connection).length > 0) {
			throw new ApiError(
				"CONNECTION_NOT_CONFIGURED",
				`Connection is missing required configuration: ${this.missingRequirements(connection).join(", ")}`,
				422,
			);
		}
		const updated = {
			...connection,
			enabled,
			updatedAt: this.nowIso(),
		};
		this.store.updateConnection(updated);
		this.audit(
			orgId,
			options,
			enabled
				? "payment-gateways.connection.enabled"
				: "payment-gateways.connection.disabled",
			connectionId,
			{ provider: connection.provider, enabled },
			{ provider: connection.provider, enabled: connection.enabled },
		);
		return this.connectionView(updated);
	}

	/* ---------------- pagination / query helpers ---------------- */

	private pageParams(v: FieldValidator, query: ListQuery) {
		const parse = (value: unknown, field: string, fallback: number) => {
			if (value === undefined || value === "") return fallback;
			const text = String(value);
			if (!/^\d+$/.test(text) || Number(text) < 1) {
				v.add(field, "INVALID_PAGE", `${field} must be a positive integer`);
				return fallback;
			}
			return Number(text);
		};
		const page = parse(query.page, "page", 1);
		const pageSize = Math.min(parse(query.pageSize, "pageSize", 50), 200);
		return { page, pageSize };
	}

	private enumQuery<T extends string>(
		v: FieldValidator,
		query: ListQuery,
		field: string,
		allowed: readonly T[],
	): T | undefined {
		const value = query[field];
		if (value === undefined || value === "") return undefined;
		if (typeof value !== "string" || !allowed.includes(value as T)) {
			v.add(field, "INVALID_ENUM", `${field} must be one of: ${allowed.join(", ")}`);
			return undefined;
		}
		return value as T;
	}

	private paginate<T>(items: T[], page: { page: number; pageSize: number }) {
		const total = items.length;
		const start = (page.page - 1) * page.pageSize;
		return {
			items: items.slice(start, start + page.pageSize),
			total,
			page: page.page,
			pageSize: page.pageSize,
		};
	}

	/* ---------------- transactions ---------------- */

	transactionView(tx: PaymentTransaction) {
		return {
			id: tx.id,
			reference: tx.reference,
			provider: tx.provider,
			providerReference: tx.providerReference ?? null,
			connectionId: tx.connectionId,
			environment: tx.environment,
			amount: tx.amount,
			currency: tx.currency,
			description: tx.description,
			status: tx.status,
			channel: tx.channel,
			orderId: tx.orderId ?? null,
			invoiceId: tx.invoiceId ?? null,
			customerId: tx.customerId ?? null,
			checkoutUrl: tx.checkoutUrl ?? null,
			qrPayload: tx.qrPayload ?? null,
			deeplink: tx.deeplink ?? null,
			bank: tx.bank ?? null,
			expiresAt: tx.expiresAt ?? null,
			paidAt: tx.paidAt ?? null,
			refundedAmount: tx.refundedAmount,
			refundableAmount: Math.max(0, tx.amount - tx.refundedAmount),
			providerTransactionId: tx.providerTransactionId ?? null,
			failureCode: tx.failureCode ?? null,
			failureMessage: tx.failureMessage ?? null,
			simulated: tx.simulated,
			createdAt: tx.createdAt,
			updatedAt: tx.updatedAt,
		};
	}

	private applyExpiry(tx: PaymentTransaction): PaymentTransaction {
		if (
			tx.status === "pending" &&
			tx.expiresAt &&
			Date.parse(tx.expiresAt) < this.nowMs()
		) {
			const updated = { ...tx, status: "expired" as const, updatedAt: this.nowIso() };
			this.store.updateTransaction(updated);
			this.auditTxStatus(tx, updated, {}, "expiry");
			return updated;
		}
		return tx;
	}

	private resolveConnection(
		orgId: string,
		body: Record<string, unknown>,
		category?: PaymentCategory,
	): PaymentConnection {
		if (typeof body.connectionId === "string" && body.connectionId) {
			return this.findConnectionOr404(orgId, body.connectionId, category);
		}
		const providerCode = typeof body.provider === "string" ? body.provider : "";
		const provider = getProvider(providerCode);
		if (!provider) {
			const v = new FieldValidator();
			v.add("provider", "REQUIRED", "connectionId or provider is required");
			v.throwIfInvalid();
		}
		if (provider!.status === "partner-required") {
			throw new ApiError(
				"PROVIDER_PARTNER_REQUIRED",
				`${provider!.name} requires a partner agreement and cannot create sessions`,
				422,
			);
		}
		if (category && provider!.category !== category) throw notFound("Payment provider");
		const environment =
			body.environment === undefined
				? this.getSettings(orgId).defaultEnvironment
				: (body.environment as PaymentEnvironment);
		const candidates = this.store
			.listConnections(orgId)
			.filter(
				(c) =>
					c.provider === provider!.code &&
					c.environment === environment &&
					this.connectionStatus(c) === "ready",
			)
			.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
		if (candidates.length === 0) {
			throw new ApiError(
				"CONNECTION_NOT_CONFIGURED",
				`No ready ${provider!.name} connection for ${environment}`,
				422,
			);
		}
		return candidates[0]!;
	}

	private adapterContext(
		connection: PaymentConnection,
		tx: PaymentTransaction,
		body: Record<string, unknown>,
		options: CallOptions,
	): AdapterContext {
		const v = new FieldValidator();
		const returnUrl =
			this.validateUrl(v, body.returnUrl, "returnUrl", connection.environment) ??
			connection.config.returnUrl;
		const cancelUrl =
			this.validateUrl(v, body.cancelUrl, "cancelUrl", connection.environment) ??
			connection.config.cancelUrl;
		v.throwIfInvalid();
		return {
			transport: this.transport(),
			connection,
			credentials: this.decryptAll(connection),
			transaction: tx,
			returnUrl,
			cancelUrl,
			ipnUrl: this.webhookUrl(connection),
			ipAddr:
				(typeof body.ipAddress === "string" &&
				/^(\d{1,3}\.){3}\d{1,3}$/.test(body.ipAddress)
					? body.ipAddress
					: connection.config.ipAddr) ?? "127.0.0.1",
			nowMs: this.nowMs(),
			actorId: options.actorId,
		};
	}

	async createTransaction(
		orgId: string,
		input: TransactionInput,
		options: CallOptions = {},
		category?: PaymentCategory,
	) {
		const body = this.bodyObject(input);
		const connection = this.resolveConnection(orgId, body, category);
		if (getProvider(connection.provider)?.status === "partner-required") {
			throw new ApiError(
				"PROVIDER_PARTNER_REQUIRED",
				"This provider requires a partner agreement and cannot create sessions",
				422,
			);
		}
		const v = new FieldValidator();
		const amount = body.amount;
		if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) {
			v.add("amount", "INVALID_AMOUNT", "amount must be a positive integer (VND)");
		} else if (connection.provider === "momo") {
			const min = body.method === "atm" ? 10_000 : 1_000;
			if (amount < min || amount > 50_000_000)
				v.add("amount", "OUT_OF_RANGE", `amount for MoMo must be ${min}-50000000 VND`);
		}
		if (body.currency !== undefined && body.currency !== "VND")
			v.add("currency", "UNSUPPORTED_CURRENCY", "currency must be VND");
		let reference =
			typeof body.reference === "string" ? body.reference.trim() : "";
		if (body.reference !== undefined && !REFERENCE_PATTERN.test(reference))
			v.add("reference", "INVALID_REFERENCE", "reference must be 3-64 characters of letters, digits, . _ -");
		if (!reference) {
			reference = `MER${this.nowMs().toString(36).toUpperCase()}${randomBytes(3).toString("hex").toUpperCase()}`;
		}
		const channel = (body.channel ?? "checkout") as PaymentChannel;
		if (!CHANNELS.includes(channel))
			v.add("channel", "INVALID_ENUM", `channel must be one of: ${CHANNELS.join(", ")}`);
		const settings = this.getSettings(orgId);
		const expiresInMinutes =
			body.expiresInMinutes === undefined
				? settings.autoExpireMinutes
				: body.expiresInMinutes;
		if (
			typeof expiresInMinutes !== "number" ||
			!Number.isInteger(expiresInMinutes) ||
			expiresInMinutes < 1 ||
			expiresInMinutes > 1440
		)
			v.add("expiresInMinutes", "OUT_OF_RANGE", "expiresInMinutes must be 1-1440");
		const description =
			body.description === undefined
				? `Payment ${reference}`
				: cleanText(body.description, 255);
		if (!description) v.add("description", "INVALID", "description must be non-empty text");
		for (const field of ["orderId", "invoiceId", "customerId", "customerName", "method"] as const) {
			if (body[field] !== undefined && (typeof body[field] !== "string" || (body[field] as string).length > 128))
				v.add(field, "INVALID", `${field} must be a short string`);
		}
		if (
			body.customerEmail !== undefined &&
			body.customerEmail !== "" &&
			!isValidEmail(body.customerEmail)
		)
			v.add("customerEmail", "INVALID_EMAIL", "customerEmail is not a valid email");
		if (
			body.customerPhone !== undefined &&
			body.customerPhone !== "" &&
			(typeof body.customerPhone !== "string" ||
				!/^\+?\d{9,15}$/.test(body.customerPhone.replace(/[\s.-]/g, "")))
		)
			v.add("customerPhone", "INVALID_PHONE", "customerPhone is not a valid phone number");
		if (
			body.idempotencyKey !== undefined &&
			(typeof body.idempotencyKey !== "string" ||
				body.idempotencyKey.length < 8 ||
				body.idempotencyKey.length > 128)
		)
			v.add("idempotencyKey", "INVALID", "idempotencyKey must be 8-128 characters");
		// Validate URLs before any state is written.
		this.validateUrl(v, body.returnUrl, "returnUrl", connection.environment);
		this.validateUrl(v, body.cancelUrl, "cancelUrl", connection.environment);
		v.throwIfInvalid();

		const fingerprint = sha256Hex(
			stableStringify({
				connectionId: connection.id,
				amount,
				reference: body.reference ?? null,
				description,
				orderId: body.orderId ?? null,
				invoiceId: body.invoiceId ?? null,
				customerId: body.customerId ?? null,
				channel,
				method: body.method ?? null,
			}),
		);
		const existing = this.store.listTransactions(orgId);
		if (typeof body.idempotencyKey === "string") {
			const replay = existing.find((tx) => tx.idempotencyKey === body.idempotencyKey);
			if (replay) {
				if (replay.idempotencyFingerprint !== fingerprint) {
					throw new ApiError(
						"IDEMPOTENCY_CONFLICT",
						"idempotencyKey was already used with a different payload",
						409,
					);
				}
				return this.transactionView(this.applyExpiry(replay));
			}
		}
		if (existing.some((tx) => tx.reference === reference)) {
			throw new ApiError(
				"REFERENCE_CONFLICT",
				`reference ${reference} already exists for this organisation`,
				409,
			);
		}
		if (this.connectionStatus(connection) !== "ready") {
			throw new ApiError(
				"CONNECTION_NOT_READY",
				`Connection is ${this.connectionStatus(connection)} and cannot create transactions`,
				422,
			);
		}

		const now = this.nowIso();
		const tx: PaymentTransaction = {
			id: randomUUID(),
			orgId,
			reference,
			provider: connection.provider,
			connectionId: connection.id,
			environment: connection.environment,
			amount: amount as number,
			currency: "VND",
			description,
			status: "pending",
			channel,
			orderId: body.orderId as string | undefined,
			invoiceId: body.invoiceId as string | undefined,
			customerId: body.customerId as string | undefined,
			customerName: body.customerName as string | undefined,
			customerPhone: body.customerPhone as string | undefined,
			customerEmail: body.customerEmail as string | undefined,
			method: typeof body.method === "string" ? body.method.toLowerCase() : undefined,
			expiresAt: new Date(
				this.nowMs() + (expiresInMinutes as number) * 60_000,
			).toISOString(),
			refundedAmount: 0,
			simulated: false,
			idempotencyKey: body.idempotencyKey as string | undefined,
			idempotencyFingerprint: fingerprint,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTransaction(tx);
		try {
			const ctx = this.adapterContext(connection, tx, body, options);
			if (connection.provider === "payos") {
				let orderCode =
					Math.floor(this.nowMs() / 1000) * 1000 +
					Number.parseInt(randomBytes(2).toString("hex"), 16) % 1000;
				const used = new Set(existing.map((row) => row.providerReference));
				while (used.has(String(orderCode))) orderCode += 1;
				ctx.orderCode = orderCode;
			}
			const result = await adapterCreate(ctx);
			const updated: PaymentTransaction = {
				...tx,
				status: result.status,
				checkoutUrl: result.checkoutUrl,
				qrPayload: result.qrPayload,
				deeplink: result.deeplink,
				providerReference: result.providerReference,
				providerTransactionId: result.providerTransactionId,
				bank: result.bank,
				providerCreatedDate: result.providerCreatedDate,
				failureCode: result.failureCode,
				failureMessage: result.failureMessage,
				updatedAt: this.nowIso(),
			};
			this.store.updateTransaction(updated);
			this.audit(orgId, options, "payment-gateways.transaction.created", tx.id, {
				provider: tx.provider,
				reference,
				amount: tx.amount,
				status: updated.status,
			});
			return this.transactionView(updated);
		} catch (error) {
			const failed: PaymentTransaction = {
				...tx,
				failureCode: error instanceof ApiError ? error.code : "PROVIDER_UNAVAILABLE",
				failureMessage: sanitizeProviderMessage(
					error instanceof Error ? error.message : "Provider unavailable",
				),
				updatedAt: this.nowIso(),
			};
			this.store.updateTransaction(failed);
			throw error;
		}
	}

	listTransactions(orgId: string, query: ListQuery = {}, category?: PaymentCategory) {
		const v = new FieldValidator();
		const page = this.pageParams(v, query);
		const provider = this.enumQuery(v, query, "provider", PAYMENT_PROVIDERS.map((p) => p.code));
		const status = this.enumQuery(v, query, "status", TX_STATUSES);
		const environment = this.enumQuery(v, query, "environment", ENVIRONMENTS);
		const parseAmount = (field: string) => {
			if (query[field] === undefined || query[field] === "") return undefined;
			const value = Number(query[field]);
			if (!Number.isFinite(value) || value < 0) {
				v.add(field, "INVALID_AMOUNT", `${field} must be a non-negative number`);
				return undefined;
			}
			return value;
		};
		const minAmount = parseAmount("minAmount");
		const maxAmount = parseAmount("maxAmount");
		if (minAmount !== undefined && maxAmount !== undefined && minAmount > maxAmount)
			v.add("minAmount", "OUT_OF_RANGE", "minAmount must not exceed maxAmount");
		const parseDate = (field: string) => {
			if (query[field] === undefined || query[field] === "") return undefined;
			const raw = String(query[field]);
			const ms = /^\d+$/.test(raw) ? Number(raw) : Date.parse(raw);
			if (!Number.isFinite(ms)) {
				v.add(field, "INVALID_DATE", `${field} must be an ISO date or epoch milliseconds`);
				return undefined;
			}
			return ms;
		};
		const from = parseDate("from");
		const to = parseDate("to");
		v.throwIfInvalid();
		let rows = this.store
			.listTransactions(orgId)
			.map((tx) => this.applyExpiry(tx));
		if (category)
			rows = rows.filter((tx) => getProvider(tx.provider)?.category === category);
		if (provider) rows = rows.filter((tx) => tx.provider === provider);
		if (status) rows = rows.filter((tx) => tx.status === status);
		if (environment) rows = rows.filter((tx) => tx.environment === environment);
		if (from !== undefined) rows = rows.filter((tx) => Date.parse(tx.createdAt) >= from);
		if (to !== undefined) rows = rows.filter((tx) => Date.parse(tx.createdAt) <= to);
		if (minAmount !== undefined) rows = rows.filter((tx) => tx.amount >= minAmount);
		if (maxAmount !== undefined) rows = rows.filter((tx) => tx.amount <= maxAmount);
		if (typeof query.q === "string" && query.q.trim())
			rows = rows.filter((tx) =>
				matchesSearch(
					query.q,
					tx.reference,
					tx.description,
					tx.provider,
					tx.providerReference,
					tx.orderId,
					tx.invoiceId,
					tx.customerName,
				),
			);
		rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		return this.paginate(rows.map((tx) => this.transactionView(tx)), page);
	}

	private findTransactionOr404(
		orgId: string,
		transactionId: string,
		category?: PaymentCategory,
	): PaymentTransaction {
		const tx = this.store.findTransaction(orgId, transactionId);
		if (!tx || (category && getProvider(tx.provider)?.category !== category))
			throw notFound("Payment transaction");
		return this.applyExpiry(tx);
	}

	getTransaction(orgId: string, transactionId: string, category?: PaymentCategory) {
		return this.transactionView(
			this.findTransactionOr404(orgId, transactionId, category),
		);
	}

	async cancelTransaction(
		orgId: string,
		transactionId: string,
		options: CallOptions = {},
		category?: PaymentCategory,
	) {
		const tx = this.findTransactionOr404(orgId, transactionId, category);
		if (tx.status === "cancelled") return this.transactionView(tx);
		if (tx.status !== "pending" && tx.status !== "expired") {
			throw new ApiError(
				"INVALID_STATE",
				`A ${tx.status} transaction cannot be cancelled`,
				409,
			);
		}
		if (tx.provider === "payos" && !tx.simulated) {
			const connection = this.findConnectionOr404(orgId, tx.connectionId);
			await adapterCancel(this.adapterContext(connection, tx, {}, options));
		}
		const updated = { ...tx, status: "cancelled" as const, updatedAt: this.nowIso() };
		this.store.updateTransaction(updated);
		this.audit(
			orgId,
			options,
			"payment-gateways.transaction.cancelled",
			tx.id,
			{ provider: tx.provider, reference: tx.reference, status: "cancelled" },
			{ status: tx.status },
		);
		return this.transactionView(updated);
	}

	/** Apply a verified paid fact. Returns the (possibly updated) tx. */
	private applyVerifiedPaid(
		tx: PaymentTransaction,
		providerTransactionId: string | undefined,
		source: string,
		options: CallOptions = {},
	): PaymentTransaction {
		if (
			tx.status === "paid" ||
			tx.status === "partially-refunded" ||
			tx.status === "refunded"
		) {
			return tx;
		}
		const late = tx.status !== "pending";
		const updated: PaymentTransaction = {
			...tx,
			status: "paid",
			paidAt: this.nowIso(),
			providerTransactionId: providerTransactionId ?? tx.providerTransactionId,
			failureCode: undefined,
			failureMessage: undefined,
			updatedAt: this.nowIso(),
		};
		this.store.updateTransaction(updated);
		if (late) {
			this.insertReconciliation(tx.orgId, {
				type: "late-payment",
				provider: tx.provider,
				reference: tx.reference,
				amount: tx.amount,
				expectedAmount: tx.amount,
				transactionId: tx.id,
				detail: `Verified paid via ${source} after transaction was ${tx.status}`,
			});
		}
		this.audit(
			tx.orgId,
			options,
			"payment-gateways.transaction.paid",
			tx.id,
			{
				provider: tx.provider,
				reference: tx.reference,
				amount: tx.amount,
				status: "paid",
				source,
				late,
			},
			{ status: tx.status },
		);
		return updated;
	}

	async queryTransaction(
		orgId: string,
		transactionId: string,
		options: CallOptions = {},
		category?: PaymentCategory,
	) {
		const tx = this.findTransactionOr404(orgId, transactionId, category);
		if (
			tx.simulated ||
			tx.status === "paid" ||
			tx.status === "partially-refunded" ||
			tx.status === "refunded" ||
			tx.provider === "vietqr" ||
			tx.provider === "sepay"
		) {
			return this.transactionView(tx);
		}
		const connection = this.findConnectionOr404(orgId, tx.connectionId);
		const result = await adapterQuery(
			this.adapterContext(connection, tx, {}, options),
		);
		if (result.status === "paid") {
			if (result.amount !== undefined && result.amount !== tx.amount) {
				this.insertReconciliation(orgId, {
					type: "amount-mismatch",
					provider: tx.provider,
					reference: tx.reference,
					amount: result.amount,
					expectedAmount: tx.amount,
					transactionId: tx.id,
					detail: "Provider query reported a different amount",
				});
				return this.transactionView(tx);
			}
			return this.transactionView(
				this.applyVerifiedPaid(tx, result.providerTransactionId, "query", options),
			);
		}
		if (result.status === "pending") return this.transactionView(tx);
		const updated: PaymentTransaction = {
			...tx,
			status: result.status,
			providerTransactionId: result.providerTransactionId ?? tx.providerTransactionId,
			failureCode: result.failureCode,
			failureMessage: result.failureMessage,
			updatedAt: this.nowIso(),
		};
		this.store.updateTransaction(updated);
		this.auditTxStatus(tx, updated, options, "query");
		return this.transactionView(updated);
	}

	/* ---------------- refunds ---------------- */

	refundView(refund: PaymentRefund) {
		return {
			id: refund.id,
			transactionId: refund.transactionId,
			amount: refund.amount,
			reason: refund.reason ?? null,
			status: refund.status,
			providerRefundId: refund.providerRefundId ?? null,
			failureCode: refund.failureCode ?? null,
			failureMessage: refund.failureMessage ?? null,
			createdAt: refund.createdAt,
			updatedAt: refund.updatedAt,
		};
	}

	private applyRefundSucceeded(refund: PaymentRefund): PaymentRefund {
		if (refund.status === "succeeded") return refund;
		const tx = this.store.findTransaction(refund.orgId, refund.transactionId);
		const updatedRefund: PaymentRefund = {
			...refund,
			status: "succeeded",
			updatedAt: this.nowIso(),
		};
		this.store.updateRefund(updatedRefund);
		if (tx) {
			const refundedAmount = Math.min(tx.amount, tx.refundedAmount + refund.amount);
			const updatedTx: PaymentTransaction = {
				...tx,
				refundedAmount,
				status: refundedAmount >= tx.amount ? "refunded" : "partially-refunded",
				updatedAt: this.nowIso(),
			};
			this.store.updateTransaction(updatedTx);
			this.audit(
				tx.orgId,
				{},
				`payment-gateways.transaction.${updatedTx.status}`,
				tx.id,
				{
					provider: tx.provider,
					reference: tx.reference,
					amount: tx.amount,
					status: updatedTx.status,
					refundedAmount,
					source: "refund",
				},
				{ status: tx.status, refundedAmount: tx.refundedAmount },
			);
		}
		return updatedRefund;
	}

	async createRefund(
		orgId: string,
		transactionId: string,
		input: Record<string, unknown>,
		options: CallOptions = {},
		category?: PaymentCategory,
	) {
		const tx = this.findTransactionOr404(orgId, transactionId, category);
		const body = this.bodyObject(input ?? {});
		const v = new FieldValidator();
		const amount = body.amount === undefined ? tx.amount - tx.refundedAmount : body.amount;
		if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0)
			v.add("amount", "INVALID_AMOUNT", "amount must be a positive integer (VND)");
		const reason = body.reason === undefined ? undefined : cleanText(body.reason, 255);
		if (body.reason !== undefined && !reason)
			v.add("reason", "INVALID", "reason must be non-empty text");
		if (
			body.idempotencyKey !== undefined &&
			(typeof body.idempotencyKey !== "string" ||
				body.idempotencyKey.length < 8 ||
				body.idempotencyKey.length > 128)
		)
			v.add("idempotencyKey", "INVALID", "idempotencyKey must be 8-128 characters");
		v.throwIfInvalid();
		const fingerprint = sha256Hex(
			stableStringify({ transactionId, amount, reason: reason ?? null }),
		);
		if (typeof body.idempotencyKey === "string") {
			const replay = this.store
				.listRefunds(orgId)
				.find((r) => r.idempotencyKey === body.idempotencyKey);
			if (replay) {
				if (replay.idempotencyFingerprint !== fingerprint)
					throw new ApiError(
						"IDEMPOTENCY_CONFLICT",
						"idempotencyKey was already used with a different payload",
						409,
					);
				return this.refundView(replay);
			}
		}
		if (tx.status !== "paid" && tx.status !== "partially-refunded") {
			throw new ApiError(
				"INVALID_STATE",
				`A ${tx.status} transaction cannot be refunded`,
				409,
			);
		}
		const reserved = this.store
			.listRefunds(orgId)
			.filter(
				(r) =>
					r.transactionId === tx.id &&
					(r.status === "pending" || r.status === "succeeded"),
			)
			.reduce((sum, r) => sum + r.amount, 0);
		if (reserved + (amount as number) > tx.amount) {
			throw new ApiError(
				"REFUND_EXCEEDS_AMOUNT",
				"Total refunds must not exceed the transaction amount",
				422,
			);
		}
		// Reserve synchronously before awaiting the provider (race guard).
		const now = this.nowIso();
		const refund: PaymentRefund = {
			id: randomUUID(),
			orgId,
			transactionId: tx.id,
			amount: amount as number,
			reason,
			status: "pending",
			idempotencyKey: body.idempotencyKey as string | undefined,
			idempotencyFingerprint: fingerprint,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertRefund(refund);
		this.audit(orgId, options, "payment-gateways.refund.created", refund.id, {
			provider: tx.provider,
			reference: tx.reference,
			amount: refund.amount,
		});
		if (tx.simulated) {
			return this.refundView(this.applyRefundSucceeded(refund));
		}
		const connection = this.store.findConnection(orgId, tx.connectionId);
		if (!connection) {
			const failed = {
				...refund,
				status: "failed" as const,
				failureCode: "CONNECTION_NOT_FOUND",
				failureMessage: "The original connection no longer exists",
				updatedAt: this.nowIso(),
			};
			this.store.updateRefund(failed);
			return this.refundView(failed);
		}
		try {
			const result = await adapterRefund(
				this.adapterContext(connection, tx, {}, options),
				refund.amount,
				reason ?? `Refund ${tx.reference}`,
				`RF${refund.id.replace(/-/g, "").slice(0, 20)}`,
			);
			if (result.status === "succeeded") {
				const withProvider = {
					...refund,
					providerRefundId: result.providerRefundId,
				};
				this.store.updateRefund(withProvider);
				return this.refundView(this.applyRefundSucceeded(withProvider));
			}
			const updated: PaymentRefund = {
				...refund,
				status: result.status,
				providerRefundId: result.providerRefundId,
				failureCode: result.failureCode,
				failureMessage: result.failureMessage,
				updatedAt: this.nowIso(),
			};
			this.store.updateRefund(updated);
			return this.refundView(updated);
		} catch (error) {
			const failed: PaymentRefund = {
				...refund,
				status: "failed",
				failureCode: error instanceof ApiError ? error.code : "PROVIDER_UNAVAILABLE",
				failureMessage: sanitizeProviderMessage(
					error instanceof Error ? error.message : "Provider unavailable",
				),
				updatedAt: this.nowIso(),
			};
			this.store.updateRefund(failed);
			throw error;
		}
	}

	listRefunds(orgId: string, query: ListQuery = {}, category?: PaymentCategory) {
		const v = new FieldValidator();
		const page = this.pageParams(v, query);
		const status = this.enumQuery(v, query, "status", [
			"pending", "succeeded", "failed",
		] as const);
		v.throwIfInvalid();
		let rows = this.store.listRefunds(orgId);
		if (category) {
			const txIds = new Set(
				this.store
					.listTransactions(orgId)
					.filter((tx) => getProvider(tx.provider)?.category === category)
					.map((tx) => tx.id),
			);
			rows = rows.filter((r) => txIds.has(r.transactionId));
		}
		if (status) rows = rows.filter((r) => r.status === status);
		if (typeof query.transactionId === "string" && query.transactionId)
			rows = rows.filter((r) => r.transactionId === query.transactionId);
		if (typeof query.q === "string" && query.q.trim())
			rows = rows.filter((r) =>
				matchesSearch(query.q, r.reason, r.providerRefundId, r.transactionId),
			);
		rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		return this.paginate(rows.map((r) => this.refundView(r)), page);
	}

	completeRefund(
		orgId: string,
		refundId: string,
		options: CallOptions = {},
		category?: PaymentCategory,
	) {
		const refund = this.store.findRefund(orgId, refundId);
		if (!refund) throw notFound("Payment refund");
		if (category) {
			const tx = this.store.findTransaction(orgId, refund.transactionId);
			if (!tx || getProvider(tx.provider)?.category !== category)
				throw notFound("Payment refund");
		}
		if (refund.status === "succeeded") return this.refundView(refund);
		if (refund.status !== "pending") {
			throw new ApiError(
				"INVALID_STATE",
				`A ${refund.status} refund cannot be completed`,
				409,
			);
		}
		const completed = this.applyRefundSucceeded(refund);
		this.audit(orgId, options, "payment-gateways.refund.completed", refundId, {
			amount: refund.amount,
		});
		return this.refundView(completed);
	}

	/* ---------------- webhook inbox / reconciliation ---------------- */

	webhookEventView(event: WebhookEvent) {
		return {
			id: event.id,
			provider: event.provider,
			providerEventId: event.providerEventId ?? null,
			transactionId: event.transactionId ?? null,
			status: event.status,
			reference: event.reference ?? null,
			amount: event.amount ?? null,
			detail: event.detail ?? null,
			createdAt: event.createdAt,
			processedAt: event.processedAt ?? null,
		};
	}

	private insertWebhookEvent(
		orgId: string,
		event: Omit<WebhookEvent, "id" | "orgId" | "createdAt">,
	): WebhookEvent {
		const row: WebhookEvent = {
			...event,
			id: randomUUID(),
			orgId,
			createdAt: this.nowIso(),
			processedAt: event.processedAt ?? this.nowIso(),
		};
		this.store.insertWebhookEvent(row);
		return row;
	}

	listWebhookEvents(orgId: string, query: ListQuery = {}) {
		const v = new FieldValidator();
		const page = this.pageParams(v, query);
		const provider = this.enumQuery(v, query, "provider", PAYMENT_PROVIDERS.map((p) => p.code));
		const status = this.enumQuery(v, query, "status", [
			"received", "processed", "duplicate", "rejected", "unmatched", "amount-mismatch",
		] as const);
		v.throwIfInvalid();
		let rows = this.store.listWebhookEvents(orgId);
		if (provider) rows = rows.filter((r) => r.provider === provider);
		if (status) rows = rows.filter((r) => r.status === status);
		if (typeof query.q === "string" && query.q.trim())
			rows = rows.filter((r) =>
				matchesSearch(query.q, r.provider, r.reference, r.providerEventId, r.detail),
			);
		rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		return this.paginate(rows.map((r) => this.webhookEventView(r)), page);
	}

	reconciliationView(item: ReconciliationItem) {
		return {
			id: item.id,
			type: item.type,
			provider: item.provider,
			reference: item.reference ?? null,
			amount: item.amount ?? null,
			expectedAmount: item.expectedAmount ?? null,
			transactionId: item.transactionId ?? null,
			status: item.status,
			detail: item.detail ?? null,
			resolution: item.resolution ?? null,
			createdAt: item.createdAt,
			resolvedAt: item.resolvedAt ?? null,
		};
	}

	private insertReconciliation(
		orgId: string,
		item: Omit<ReconciliationItem, "id" | "orgId" | "status" | "createdAt">,
	): ReconciliationItem {
		const row: ReconciliationItem = {
			...item,
			detail: item.detail ? cleanText(item.detail, 500) : undefined,
			id: randomUUID(),
			orgId,
			status: "open",
			createdAt: this.nowIso(),
		};
		this.store.insertReconciliation(row);
		return row;
	}

	listReconciliation(orgId: string, query: ListQuery = {}, category?: PaymentCategory) {
		const v = new FieldValidator();
		const page = this.pageParams(v, query);
		const provider = this.enumQuery(v, query, "provider", PAYMENT_PROVIDERS.map((p) => p.code));
		const status = this.enumQuery(v, query, "status", [
			"open", "resolved", "ignored",
		] as const);
		const type = this.enumQuery(v, query, "type", [
			"unmatched", "amount-mismatch", "late-payment", "manual-review",
		] as const);
		v.throwIfInvalid();
		let rows = this.store.listReconciliation(orgId);
		if (category)
			rows = rows.filter((r) => getProvider(r.provider)?.category === category);
		if (provider) rows = rows.filter((r) => r.provider === provider);
		if (status) rows = rows.filter((r) => r.status === status);
		if (type) rows = rows.filter((r) => r.type === type);
		if (typeof query.q === "string" && query.q.trim())
			rows = rows.filter((r) =>
				matchesSearch(query.q, r.provider, r.reference, r.detail, r.type),
			);
		rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		return this.paginate(rows.map((r) => this.reconciliationView(r)), page);
	}

	resolveReconciliation(
		orgId: string,
		itemId: string,
		input: Record<string, unknown>,
		options: CallOptions = {},
		category?: PaymentCategory,
	) {
		const item = this.store.findReconciliation(orgId, itemId);
		if (!item || (category && getProvider(item.provider)?.category !== category))
			throw notFound("Reconciliation item");
		const body = this.bodyObject(input ?? {});
		const v = new FieldValidator();
		const action = body.action;
		if (action !== "resolved" && action !== "ignored" && action !== "match")
			v.add("action", "INVALID_ENUM", "action must be resolved, ignored or match");
		const note = body.note === undefined ? undefined : cleanText(body.note, 500);
		if (body.note !== undefined && !note)
			v.add("note", "INVALID", "note must be non-empty text");
		if (action === "match" && typeof body.transactionId !== "string")
			v.add("transactionId", "REQUIRED", "transactionId is required when action is match");
		v.throwIfInvalid();
		if (item.status !== "open") {
			throw new ApiError(
				"INVALID_STATE",
				`Reconciliation item is already ${item.status}`,
				409,
			);
		}
		if (action === "match") {
			const tx = this.findTransactionOr404(orgId, body.transactionId as string);
			if (item.amount !== undefined && item.amount !== tx.amount) {
				throw new ApiError(
					"AMOUNT_MISMATCH",
					"Reconciliation amount does not match the transaction amount",
					422,
				);
			}
			if (tx.status === "paid" || tx.status === "refunded" || tx.status === "partially-refunded") {
				throw new ApiError(
					"INVALID_STATE",
					"Transaction is already paid",
					409,
				);
			}
			this.applyVerifiedPaid(tx, tx.providerTransactionId, "reconciliation-match", options);
		}
		const updated: ReconciliationItem = {
			...item,
			status: action === "ignored" ? "ignored" : "resolved",
			transactionId:
				action === "match" ? (body.transactionId as string) : item.transactionId,
			resolution: note ?? (action === "match" ? "Matched to transaction" : undefined),
			resolvedAt: this.nowIso(),
		};
		this.store.updateReconciliation(updated);
		this.audit(orgId, options, "payment-gateways.reconciliation.resolved", itemId, {
			action: String(action),
			provider: item.provider,
		});
		return this.reconciliationView(updated);
	}

	/* ---------------- settings / dashboard ---------------- */

	getSettings(orgId: string, category?: PaymentCategory): PaymentSettings & {
		providers?: unknown;
	} {
		const settings = {
			...DEFAULT_PAYMENT_SETTINGS,
			...(this.store.getSettings(orgId) ?? {}),
		};
		// Muse 009: the simulator is a mock provider — production
		// forces it off regardless of stored settings.
		if (!mockProvidersAllowed()) settings.simulatorEnabled = false;
		if (!category) return settings;
		const connections = this.store.listConnections(orgId);
		return {
			...settings,
			providers: this.listProviders(category).map((provider) => {
				const own = connections.filter((c) => c.provider === provider.code);
				return {
					provider: provider.code,
					name: provider.name,
					status: provider.status,
					connections: own.length,
					enabled: own.filter((c) => c.enabled).length,
				};
			}),
		};
	}

	updateSettings(
		orgId: string,
		input: Record<string, unknown>,
		options: CallOptions = {},
	) {
		const body = this.bodyObject(input);
		const v = new FieldValidator();
		const allowed = [
			"simulatorEnabled", "autoExpireMinutes",
			"requireManualReviewOnMismatch", "defaultEnvironment",
		];
		for (const key of Object.keys(body)) {
			if (!allowed.includes(key) && key !== "actorId")
				v.add(key, "UNKNOWN_FIELD", `${key} is not a payment setting`);
		}
		const current = this.getSettings(orgId);
		const next: PaymentSettings = { ...current };
		if (body.simulatorEnabled !== undefined) {
			if (typeof body.simulatorEnabled !== "boolean")
				v.add("simulatorEnabled", "INVALID_BOOLEAN", "simulatorEnabled must be a boolean");
			else if (body.simulatorEnabled && !mockProvidersAllowed())
				v.add("simulatorEnabled", "SIMULATOR_DISABLED_IN_PRODUCTION", "The payment simulator cannot be enabled in production");
			else next.simulatorEnabled = body.simulatorEnabled;
		}
		if (body.requireManualReviewOnMismatch !== undefined) {
			if (typeof body.requireManualReviewOnMismatch !== "boolean")
				v.add("requireManualReviewOnMismatch", "INVALID_BOOLEAN", "requireManualReviewOnMismatch must be a boolean");
			else next.requireManualReviewOnMismatch = body.requireManualReviewOnMismatch;
		}
		if (body.autoExpireMinutes !== undefined) {
			if (
				typeof body.autoExpireMinutes !== "number" ||
				!Number.isInteger(body.autoExpireMinutes) ||
				body.autoExpireMinutes < 1 ||
				body.autoExpireMinutes > 1440
			)
				v.add("autoExpireMinutes", "OUT_OF_RANGE", "autoExpireMinutes must be 1-1440");
			else next.autoExpireMinutes = body.autoExpireMinutes;
		}
		if (body.defaultEnvironment !== undefined) {
			if (!ENVIRONMENTS.includes(body.defaultEnvironment as PaymentEnvironment))
				v.add("defaultEnvironment", "INVALID_ENUM", "defaultEnvironment must be sandbox or production");
			else next.defaultEnvironment = body.defaultEnvironment as PaymentEnvironment;
		}
		v.throwIfInvalid();
		this.store.setSettings(orgId, next);
		this.audit(
			orgId,
			options,
			"payment-gateways.settings.updated",
			orgId,
			{ ...next },
			{ ...current },
		);
		return next;
	}

	getDashboard(orgId: string, category?: PaymentCategory) {
		let transactions = this.store
			.listTransactions(orgId)
			.map((tx) => this.applyExpiry(tx));
		let connections = this.store.listConnections(orgId);
		let reconciliation = this.store.listReconciliation(orgId);
		if (category) {
			const inCategory = (code: PaymentProviderCode) =>
				getProvider(code)?.category === category;
			transactions = transactions.filter((tx) => inCategory(tx.provider));
			connections = connections.filter((c) => inCategory(c.provider));
			reconciliation = reconciliation.filter((r) => inCategory(r.provider));
		}
		const paidLike = transactions.filter((tx) =>
			["paid", "partially-refunded", "refunded"].includes(tx.status),
		);
		const byStatus: Record<string, number> = {};
		for (const status of TX_STATUSES) byStatus[status] = 0;
		for (const tx of transactions) byStatus[tx.status] = (byStatus[tx.status] ?? 0) + 1;
		const byProviderMap = new Map<string, { provider: string; count: number; paidAmount: number }>();
		for (const tx of transactions) {
			const row = byProviderMap.get(tx.provider) ?? {
				provider: tx.provider,
				count: 0,
				paidAmount: 0,
			};
			row.count += 1;
			if (paidLike.includes(tx)) row.paidAmount += tx.amount;
			byProviderMap.set(tx.provider, row);
		}
		const byDay: { date: string; count: number; paidAmount: number }[] = [];
		for (let i = 13; i >= 0; i--) {
			const date = new Date(this.nowMs() - i * 86_400_000)
				.toISOString()
				.slice(0, 10);
			const dayTx = transactions.filter((tx) => tx.createdAt.slice(0, 10) === date);
			byDay.push({
				date,
				count: dayTx.length,
				paidAmount: dayTx
					.filter((tx) => paidLike.includes(tx))
					.reduce((sum, tx) => sum + tx.amount, 0),
			});
		}
		const recent = [...transactions]
			.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
			.slice(0, 10);
		return {
			totals: {
				transactions: transactions.length,
				paidAmount: paidLike.reduce((sum, tx) => sum + tx.amount, 0),
				pending: byStatus.pending ?? 0,
				failed: byStatus.failed ?? 0,
				refundedAmount: transactions.reduce(
					(sum, tx) => sum + tx.refundedAmount,
					0,
				),
				openReconciliation: reconciliation.filter((r) => r.status === "open").length,
			},
			byStatus,
			byProvider: [...byProviderMap.values()],
			byDay,
			recentTransactions: recent.map((tx) => this.transactionView(tx)),
			connections: {
				total: connections.length,
				enabled: connections.filter((c) => c.enabled).length,
				sandbox: connections.filter((c) => c.environment === "sandbox").length,
				production: connections.filter((c) => c.environment === "production").length,
				error: connections.filter((c) => this.connectionStatus(c) === "error").length,
			},
		};
	}

	/* ---------------- simulator (sandbox only) ---------------- */

	runSimulatorScenario(
		orgId: string,
		input: Record<string, unknown>,
		options: CallOptions = {},
	) {
		if (process.env.NODE_ENV === "production") {
			throw new ApiError(
				"SIMULATOR_DISABLED",
				"The payment simulator is disabled in production",
				403,
			);
		}
		const body = this.bodyObject(input);
		const v = new FieldValidator();
		const scenario = body.scenario as SimulatorScenario;
		if (!SIMULATOR_SCENARIOS.includes(scenario))
			v.add("scenario", "INVALID_ENUM", `scenario must be one of: ${SIMULATOR_SCENARIOS.join(", ")}`);
		const amount = body.amount === undefined ? 100_000 : body.amount;
		if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0)
			v.add("amount", "INVALID_AMOUNT", "amount must be a positive integer (VND)");
		let reference =
			typeof body.reference === "string" ? body.reference.trim() : "";
		if (body.reference !== undefined && !REFERENCE_PATTERN.test(reference))
			v.add("reference", "INVALID_REFERENCE", "reference must be 3-64 characters of letters, digits, . _ -");
		v.throwIfInvalid();
		const connection = this.findConnectionOr404(
			orgId,
			typeof body.connectionId === "string" ? body.connectionId : "",
		);
		if (connection.environment === "production") {
			throw new ApiError(
				"SIMULATOR_DISABLED",
				"The payment simulator cannot run on a production connection",
				403,
			);
		}
		if (!this.getSettings(orgId).simulatorEnabled) {
			throw new ApiError(
				"SIMULATOR_DISABLED",
				"The payment simulator is disabled in payment settings",
				403,
			);
		}
		if (!reference) {
			reference = `SIM${this.nowMs().toString(36).toUpperCase()}${randomBytes(3).toString("hex").toUpperCase()}`;
		}
		if (
			this.store.listTransactions(orgId).some((tx) => tx.reference === reference)
		) {
			throw new ApiError(
				"REFERENCE_CONFLICT",
				`reference ${reference} already exists for this organisation`,
				409,
			);
		}
		const now = this.nowIso();
		let tx: PaymentTransaction = {
			id: randomUUID(),
			orgId,
			reference,
			provider: connection.provider,
			providerReference: reference,
			connectionId: connection.id,
			environment: connection.environment,
			amount: amount as number,
			currency: "VND",
			description:
				cleanText(body.description, 255) || `Simulator ${scenario} ${reference}`,
			status: "pending",
			channel: "manual",
			expiresAt: new Date(this.nowMs() + 30 * 60_000).toISOString(),
			refundedAmount: 0,
			simulated: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTransaction(tx);
		let webhookEvent: WebhookEvent | undefined;
		let reconciliationItem: ReconciliationItem | undefined;
		let refund: PaymentRefund | undefined;
		const event = (
			status: WebhookEvent["status"],
			detail: string,
			eventAmount = tx.amount,
			eventReference = reference,
		) =>
			this.insertWebhookEvent(orgId, {
				provider: tx.provider,
				providerEventId: `sim-${tx.id}`,
				transactionId: tx.id,
				status,
				reference: eventReference,
				amount: eventAmount,
				detail,
				payloadHash: sha256Hex(`simulator:${tx.id}:${scenario}:${status}`),
			});
		const setStatus = (status: TransactionStatus) => {
			tx = { ...tx, status, updatedAt: this.nowIso() };
			this.store.updateTransaction(tx);
		};
		switch (scenario) {
			case "paid":
				webhookEvent = event("processed", "Simulator verified paid webhook");
				tx = this.applyVerifiedPaid(tx, `sim-${tx.id}`, "simulator", options);
				break;
			case "failed":
				setStatus("failed");
				webhookEvent = event("processed", "Simulator failed webhook");
				break;
			case "pending":
				break;
			case "expired":
				tx = {
					...tx,
					status: "expired",
					expiresAt: new Date(this.nowMs() - 60_000).toISOString(),
					updatedAt: this.nowIso(),
				};
				this.store.updateTransaction(tx);
				break;
			case "cancelled":
				setStatus("cancelled");
				break;
			case "refund-pending":
			case "refund-partial":
			case "refund-full": {
				tx = this.applyVerifiedPaid(tx, `sim-${tx.id}`, "simulator", options);
				const refundAmount =
					scenario === "refund-partial"
						? Math.max(1, Math.floor(tx.amount / 2))
						: tx.amount;
				refund = {
					id: randomUUID(),
					orgId,
					transactionId: tx.id,
					amount: refundAmount,
					reason: `Simulator ${scenario}`,
					status: "pending",
					createdAt: now,
					updatedAt: now,
				};
				this.store.insertRefund(refund);
				if (scenario !== "refund-pending") {
					refund = this.applyRefundSucceeded(refund);
					tx = this.store.findTransaction(orgId, tx.id) ?? tx;
				}
				break;
			}
			case "duplicate-webhook":
				webhookEvent = event("processed", "Simulator verified paid webhook");
				tx = this.applyVerifiedPaid(tx, `sim-${tx.id}`, "simulator", options);
				webhookEvent = event("duplicate", "Simulator duplicate webhook ignored");
				break;
			case "forged-webhook":
				webhookEvent = event("rejected", "Simulator forged webhook rejected: invalid signature");
				break;
			case "unmatched": {
				const unknownReference = `${reference}-UNKNOWN`;
				webhookEvent = event(
					"unmatched",
					"Simulator webhook with unknown reference",
					tx.amount,
					unknownReference,
				);
				reconciliationItem = this.insertReconciliation(orgId, {
					type: "unmatched",
					provider: tx.provider,
					reference: unknownReference,
					amount: tx.amount,
					detail: "Simulator unmatched payment",
				});
				break;
			}
			case "amount-mismatch": {
				const wrongAmount = tx.amount + 1_000;
				webhookEvent = event(
					"amount-mismatch",
					"Simulator webhook amount mismatch",
					wrongAmount,
				);
				reconciliationItem = this.insertReconciliation(orgId, {
					type: "amount-mismatch",
					provider: tx.provider,
					reference,
					amount: wrongAmount,
					expectedAmount: tx.amount,
					transactionId: tx.id,
					detail: "Simulator amount mismatch",
				});
				break;
			}
		}
		this.audit(orgId, options, "payment-gateways.simulator.scenario", tx.id, {
			scenario,
			provider: tx.provider,
			reference,
		});
		return {
			transaction: this.transactionView(tx),
			webhookEvent: webhookEvent ? this.webhookEventView(webhookEvent) : null,
			reconciliationItem: reconciliationItem
				? this.reconciliationView(reconciliationItem)
				: null,
			refund: refund ? this.refundView(refund) : null,
		};
	}

	/* ---------------- webhooks (public, raw provider ack) ---------------- */

	private isDuplicateEvent(
		orgId: string,
		provider: PaymentProviderCode,
		providerEventId: string | undefined,
		payloadHash: string,
	): boolean {
		return this.store
			.listWebhookEvents(orgId)
			.some(
				(event) =>
					event.provider === provider &&
					event.status !== "rejected" &&
					((providerEventId !== undefined &&
						event.providerEventId === providerEventId) ||
						event.payloadHash === payloadHash),
			);
	}

	/**
	 * Handle a provider webhook/IPN. Returns the raw provider ack (no
	 * envelope). Only signature-verified facts that match
	 * org/provider/connection/amount/reference can mark a transaction
	 * paid; duplicates ack idempotently without double credit.
	 */
	async handleWebhook(
		orgId: string,
		providerCode: string,
		payload: unknown,
		headers: Record<string, unknown> = {},
	): Promise<Record<string, unknown>> {
		const provider = getProvider(providerCode);
		if (!provider) throw notFound("Payment provider");
		if (provider.code === "vietqr") {
			// VietQR is offline payload generation; it has no webhook.
			throw new ApiError(
				"WEBHOOK_NOT_SUPPORTED",
				"VietQR does not send webhooks",
				404,
			);
		}
		if (provider.status === "partner-required") {
			throw new ApiError(
				"PROVIDER_PARTNER_REQUIRED",
				`${provider.name} requires a partner agreement`,
				422,
			);
		}
		if (!isRecord(payload)) {
			throw new ApiError("INVALID_WEBHOOK", "Webhook payload must be an object", 400);
		}
		const payloadHash = sha256Hex(stableStringify(payload));
		const connections = this.store
			.listConnections(orgId)
			.filter((c) => c.provider === provider.code);
		const findTx = (predicate: (tx: PaymentTransaction) => boolean) =>
			this.store
				.listTransactions(orgId)
				.find((tx) => tx.provider === provider.code && predicate(tx));

		if (provider.code === "sepay") {
			return this.handleSepayWebhook(orgId, payload, headers, connections, payloadHash);
		}

		if (provider.code === "vnpay") {
			const params: Record<string, string> = {};
			for (const [key, value] of Object.entries(payload)) {
				if (value !== undefined && value !== null) params[key] = String(value);
			}
			const reference = params.vnp_TxnRef ?? "";
			const tx = findTx((row) => row.reference === reference);
			const candidates = tx
				? connections.filter((c) => c.id === tx.connectionId)
				: connections;
			const verified = candidates.some((connection) => {
				const credentials = this.decryptAll(connection);
				return (
					credentials.hashSecret &&
					params.vnp_TmnCode === credentials.tmnCode &&
					verifyVnpayIpn(params, credentials)
				);
			});
			if (!verified) {
				this.insertWebhookEvent(orgId, {
					provider: "vnpay",
					transactionId: tx?.id,
					status: "rejected",
					reference,
					payloadHash,
					detail: "Invalid VNPay IPN signature",
				});
				return { RspCode: "97", Message: "Invalid signature" };
			}
			if (!tx) {
				this.insertWebhookEvent(orgId, {
					provider: "vnpay",
					status: "unmatched",
					reference,
					amount: params.vnp_Amount ? Number(params.vnp_Amount) / 100 : undefined,
					payloadHash,
					detail: "VNPay IPN for unknown reference",
				});
				this.insertReconciliation(orgId, {
					type: "unmatched",
					provider: "vnpay",
					reference,
					amount: params.vnp_Amount ? Number(params.vnp_Amount) / 100 : undefined,
					detail: "VNPay IPN for unknown reference",
				});
				return { RspCode: "01", Message: "Order not found" };
			}
			const amount = Number(params.vnp_Amount) / 100;
			if (amount !== tx.amount) {
				this.insertWebhookEvent(orgId, {
					provider: "vnpay",
					providerEventId: params.vnp_TransactionNo,
					transactionId: tx.id,
					status: "amount-mismatch",
					reference,
					amount,
					payloadHash,
					detail: "VNPay IPN amount mismatch",
				});
				this.insertReconciliation(orgId, {
					type: "amount-mismatch",
					provider: "vnpay",
					reference,
					amount,
					expectedAmount: tx.amount,
					transactionId: tx.id,
					detail: "VNPay IPN amount mismatch",
				});
				return { RspCode: "04", Message: "Invalid amount" };
			}
			if (tx.status === "paid" || tx.status === "partially-refunded" || tx.status === "refunded") {
				this.insertWebhookEvent(orgId, {
					provider: "vnpay",
					providerEventId: params.vnp_TransactionNo,
					transactionId: tx.id,
					status: "duplicate",
					reference,
					amount,
					payloadHash,
					detail: "VNPay IPN already confirmed",
				});
				return { RspCode: "02", Message: "Order already confirmed" };
			}
			const success =
				params.vnp_ResponseCode === "00" &&
				(params.vnp_TransactionStatus === undefined ||
					params.vnp_TransactionStatus === "00");
			this.insertWebhookEvent(orgId, {
				provider: "vnpay",
				providerEventId: params.vnp_TransactionNo,
				transactionId: tx.id,
				status: "processed",
				reference,
				amount,
				payloadHash,
				detail: success ? "VNPay IPN paid" : `VNPay IPN response ${params.vnp_ResponseCode}`,
			});
			if (success) {
				this.applyVerifiedPaid(tx, params.vnp_TransactionNo, "webhook");
			} else if (tx.status === "pending") {
				const updated: PaymentTransaction = {
					...tx,
					status: params.vnp_ResponseCode === "24" ? "cancelled" : "failed",
					failureCode: params.vnp_ResponseCode,
					updatedAt: this.nowIso(),
				};
				this.store.updateTransaction(updated);
				this.auditTxStatus(tx, updated, {}, "webhook");
			}
			return { RspCode: "00", Message: "Confirm Success" };
		}

		if (provider.code === "momo") {
			const reference = String(payload.orderId ?? "");
			const tx = findTx((row) => row.reference === reference);
			const candidates = tx
				? connections.filter((c) => c.id === tx.connectionId)
				: connections;
			let matched: PaymentConnection | undefined;
			for (const connection of candidates) {
				const credentials = this.decryptAll(connection);
				if (
					credentials.secretKey &&
					payload.partnerCode === credentials.partnerCode &&
					verifyMomoIpn(payload, credentials)
				) {
					matched = connection;
					break;
				}
			}
			if (!matched) {
				this.insertWebhookEvent(orgId, {
					provider: "momo",
					transactionId: tx?.id,
					status: "rejected",
					reference,
					payloadHash,
					detail: "Invalid MoMo IPN signature or partnerCode",
				});
				throw new ApiError("INVALID_SIGNATURE", "Invalid MoMo IPN signature", 400);
			}
			const credentials = this.decryptAll(matched);
			const amount = Number(payload.amount);
			const providerEventId =
				payload.transId !== undefined ? String(payload.transId) : undefined;
			if (!tx) {
				this.insertWebhookEvent(orgId, {
					provider: "momo",
					providerEventId,
					status: "unmatched",
					reference,
					amount,
					payloadHash,
					detail: "MoMo IPN for unknown reference",
				});
				this.insertReconciliation(orgId, {
					type: "unmatched",
					provider: "momo",
					reference,
					amount,
					detail: "MoMo IPN for unknown reference",
				});
				return momoAck(payload, credentials, 0, "Success", this.nowMs());
			}
			if (this.isDuplicateEvent(orgId, "momo", providerEventId, payloadHash)) {
				this.insertWebhookEvent(orgId, {
					provider: "momo",
					providerEventId,
					transactionId: tx.id,
					status: "duplicate",
					reference,
					amount,
					payloadHash: `${payloadHash}:dup:${randomUUID()}`,
					detail: "Duplicate MoMo IPN ignored",
				});
				return momoAck(payload, credentials, 0, "Success", this.nowMs());
			}
			if (amount !== tx.amount) {
				this.insertWebhookEvent(orgId, {
					provider: "momo",
					providerEventId,
					transactionId: tx.id,
					status: "amount-mismatch",
					reference,
					amount,
					payloadHash,
					detail: "MoMo IPN amount mismatch",
				});
				this.insertReconciliation(orgId, {
					type: "amount-mismatch",
					provider: "momo",
					reference,
					amount,
					expectedAmount: tx.amount,
					transactionId: tx.id,
					detail: "MoMo IPN amount mismatch",
				});
				return momoAck(payload, credentials, 0, "Success", this.nowMs());
			}
			const resultCode = Number(payload.resultCode);
			const status = momoStatus(resultCode);
			this.insertWebhookEvent(orgId, {
				provider: "momo",
				providerEventId,
				transactionId: tx.id,
				status: "processed",
				reference,
				amount,
				payloadHash,
				detail: `MoMo IPN resultCode ${resultCode}`,
			});
			if (status === "paid") {
				this.applyVerifiedPaid(tx, providerEventId, "webhook");
			} else if (status !== "pending" && tx.status === "pending") {
				const updated: PaymentTransaction = {
					...tx,
					status,
					providerTransactionId: providerEventId,
					failureCode: String(resultCode),
					failureMessage: sanitizeProviderMessage(payload.message),
					updatedAt: this.nowIso(),
				};
				this.store.updateTransaction(updated);
				this.auditTxStatus(tx, updated, {}, "webhook");
			}
			return momoAck(payload, credentials, 0, "Success", this.nowMs());
		}

		if (provider.code === "zalopay") {
			let data: Record<string, unknown> | undefined;
			let matched: PaymentConnection | undefined;
			for (const connection of connections) {
				const credentials = this.decryptAll(connection);
				if (!credentials.key2) continue;
				const parsed = verifyZaloCallback(payload, credentials);
				if (parsed && String(parsed.app_id) === credentials.appId) {
					data = parsed;
					matched = connection;
					break;
				}
			}
			if (!data || !matched) {
				this.insertWebhookEvent(orgId, {
					provider: "zalopay",
					status: "rejected",
					payloadHash,
					detail: "Invalid ZaloPay callback mac",
				});
				return { return_code: 0, return_message: "invalid mac" };
			}
			const appTransId = String(data.app_trans_id ?? "");
			const amount = Number(data.amount);
			const providerEventId =
				data.zp_trans_id !== undefined ? String(data.zp_trans_id) : undefined;
			const tx = findTx(
				(row) =>
					row.providerReference === appTransId &&
					row.connectionId === matched!.id,
			);
			if (!tx) {
				this.insertWebhookEvent(orgId, {
					provider: "zalopay",
					providerEventId,
					status: "unmatched",
					reference: appTransId,
					amount,
					payloadHash,
					detail: "ZaloPay callback for unknown app_trans_id",
				});
				this.insertReconciliation(orgId, {
					type: "unmatched",
					provider: "zalopay",
					reference: appTransId,
					amount,
					detail: "ZaloPay callback for unknown app_trans_id",
				});
				return { return_code: 1, return_message: "success" };
			}
			if (this.isDuplicateEvent(orgId, "zalopay", providerEventId, payloadHash)) {
				this.insertWebhookEvent(orgId, {
					provider: "zalopay",
					providerEventId,
					transactionId: tx.id,
					status: "duplicate",
					reference: tx.reference,
					amount,
					payloadHash: `${payloadHash}:dup:${randomUUID()}`,
					detail: "Duplicate ZaloPay callback ignored",
				});
				return { return_code: 1, return_message: "success" };
			}
			if (amount !== tx.amount) {
				this.insertWebhookEvent(orgId, {
					provider: "zalopay",
					providerEventId,
					transactionId: tx.id,
					status: "amount-mismatch",
					reference: tx.reference,
					amount,
					payloadHash,
					detail: "ZaloPay callback amount mismatch",
				});
				this.insertReconciliation(orgId, {
					type: "amount-mismatch",
					provider: "zalopay",
					reference: tx.reference,
					amount,
					expectedAmount: tx.amount,
					transactionId: tx.id,
					detail: "ZaloPay callback amount mismatch",
				});
				return { return_code: 1, return_message: "success" };
			}
			this.insertWebhookEvent(orgId, {
				provider: "zalopay",
				providerEventId,
				transactionId: tx.id,
				status: "processed",
				reference: tx.reference,
				amount,
				payloadHash,
				detail: "ZaloPay callback paid",
			});
			this.applyVerifiedPaid(tx, providerEventId, "webhook");
			return { return_code: 1, return_message: "success" };
		}

		// payOS
		let data: Record<string, unknown> | undefined;
		let matched: PaymentConnection | undefined;
		for (const connection of connections) {
			const credentials = this.decryptAll(connection);
			if (!credentials.checksumKey) continue;
			const parsed = verifyPayosWebhook(payload, credentials);
			if (parsed) {
				data = parsed;
				matched = connection;
				break;
			}
		}
		if (!data || !matched) {
			this.insertWebhookEvent(orgId, {
				provider: "payos",
				status: "rejected",
				payloadHash,
				detail: "Invalid payOS webhook signature",
			});
			throw new ApiError("INVALID_SIGNATURE", "Invalid payOS webhook signature", 400);
		}
		const orderCode = String(data.orderCode ?? "");
		const amount = Number(data.amount);
		const providerEventId =
			data.reference !== undefined
				? String(data.reference)
				: data.paymentLinkId !== undefined
					? String(data.paymentLinkId)
					: undefined;
		const tx = findTx(
			(row) =>
				row.providerReference === orderCode && row.connectionId === matched!.id,
		);
		if (!tx) {
			this.insertWebhookEvent(orgId, {
				provider: "payos",
				providerEventId,
				status: "unmatched",
				reference: orderCode,
				amount,
				payloadHash,
				detail: "payOS webhook for unknown orderCode",
			});
			this.insertReconciliation(orgId, {
				type: "unmatched",
				provider: "payos",
				reference: orderCode,
				amount,
				detail: "payOS webhook for unknown orderCode",
			});
			return { success: true };
		}
		if (this.isDuplicateEvent(orgId, "payos", providerEventId, payloadHash)) {
			this.insertWebhookEvent(orgId, {
				provider: "payos",
				providerEventId,
				transactionId: tx.id,
				status: "duplicate",
				reference: tx.reference,
				amount,
				payloadHash: `${payloadHash}:dup:${randomUUID()}`,
				detail: "Duplicate payOS webhook ignored",
			});
			return { success: true };
		}
		const currencyOk =
			data.currency === undefined || String(data.currency).toUpperCase() === "VND";
		if (amount !== tx.amount || !currencyOk) {
			this.insertWebhookEvent(orgId, {
				provider: "payos",
				providerEventId,
				transactionId: tx.id,
				status: "amount-mismatch",
				reference: tx.reference,
				amount,
				payloadHash,
				detail: "payOS webhook amount/currency mismatch",
			});
			this.insertReconciliation(orgId, {
				type: "amount-mismatch",
				provider: "payos",
				reference: tx.reference,
				amount,
				expectedAmount: tx.amount,
				transactionId: tx.id,
				detail: "payOS webhook amount/currency mismatch",
			});
			return { success: true };
		}
		this.insertWebhookEvent(orgId, {
			provider: "payos",
			providerEventId,
			transactionId: tx.id,
			status: "processed",
			reference: tx.reference,
			amount,
			payloadHash,
			detail: "payOS webhook paid",
		});
		if (String(data.code ?? "00") === "00") {
			this.applyVerifiedPaid(
				tx,
				data.paymentLinkId !== undefined
					? String(data.paymentLinkId)
					: providerEventId,
				"webhook",
			);
		}
		return { success: true };
	}

	private handleSepayWebhook(
		orgId: string,
		payload: Record<string, unknown>,
		headers: Record<string, unknown>,
		connections: PaymentConnection[],
		payloadHash: string,
	): Record<string, unknown> {
		const headerValue = Object.entries(headers).find(
			([key]) => key.toLowerCase() === "authorization",
		)?.[1];
		const presented =
			typeof headerValue === "string" && headerValue.startsWith("Apikey ")
				? headerValue.slice("Apikey ".length).trim()
				: "";
		const matched = connections.find((connection) => {
			const key = this.decryptAll(connection).webhookApiKey;
			return key !== undefined && presented !== "" && timingSafeStringEqual(key, presented);
		});
		if (!matched) {
			this.insertWebhookEvent(orgId, {
				provider: "sepay",
				status: "rejected",
				payloadHash,
				detail: "Invalid SePay webhook API key",
			});
			throw new ApiError("UNAUTHORIZED", "Invalid SePay webhook API key", 401);
		}
		const providerEventId =
			payload.id !== undefined ? String(payload.id) : undefined;
		const amount = Number(payload.transferAmount);
		const content = `${String(payload.code ?? "")} ${String(payload.content ?? "")}`;
		const compactContent = content.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
		if (this.isDuplicateEvent(orgId, "sepay", providerEventId, payloadHash)) {
			this.insertWebhookEvent(orgId, {
				provider: "sepay",
				providerEventId,
				status: "duplicate",
				amount: Number.isFinite(amount) ? amount : undefined,
				payloadHash: `${payloadHash}:dup:${randomUUID()}`,
				detail: "Duplicate SePay webhook ignored",
			});
			return { success: true };
		}
		if (payload.transferType !== "in") {
			this.insertWebhookEvent(orgId, {
				provider: "sepay",
				providerEventId,
				status: "rejected",
				amount: Number.isFinite(amount) ? amount : undefined,
				payloadHash,
				detail: "SePay webhook is not an incoming transfer",
			});
			return { success: true };
		}
		const accountMatches =
			String(payload.accountNumber ?? "") === (matched.config.accountNo ?? "");
		const candidates = this.store
			.listTransactions(orgId)
			.filter(
				(tx) =>
					tx.provider === "sepay" &&
					tx.connectionId === matched.id &&
					compactContent.includes(
						tx.reference.replace(/[^A-Za-z0-9]/g, "").toUpperCase(),
					),
			);
		const tx =
			candidates.find((row) => row.amount === amount) ?? candidates[0];
		if (!accountMatches || !tx) {
			this.insertWebhookEvent(orgId, {
				provider: "sepay",
				providerEventId,
				status: "unmatched",
				amount: Number.isFinite(amount) ? amount : undefined,
				payloadHash,
				detail: accountMatches
					? "SePay webhook reference not found"
					: "SePay webhook account does not match the connection",
			});
			this.insertReconciliation(orgId, {
				type: "unmatched",
				provider: "sepay",
				reference:
					typeof payload.code === "string" ? payload.code : undefined,
				amount: Number.isFinite(amount) ? amount : undefined,
				detail: "SePay incoming transfer could not be matched",
			});
			return { success: true };
		}
		if (amount !== tx.amount) {
			this.insertWebhookEvent(orgId, {
				provider: "sepay",
				providerEventId,
				transactionId: tx.id,
				status: "amount-mismatch",
				reference: tx.reference,
				amount,
				payloadHash,
				detail: "SePay webhook amount mismatch",
			});
			this.insertReconciliation(orgId, {
				type: "amount-mismatch",
				provider: "sepay",
				reference: tx.reference,
				amount,
				expectedAmount: tx.amount,
				transactionId: tx.id,
				detail: "SePay webhook amount mismatch",
			});
			return { success: true };
		}
		this.insertWebhookEvent(orgId, {
			provider: "sepay",
			providerEventId,
			transactionId: tx.id,
			status: "processed",
			reference: tx.reference,
			amount,
			payloadHash,
			detail: "SePay webhook paid",
		});
		this.applyVerifiedPaid(
			tx,
			payload.referenceCode !== undefined
				? String(payload.referenceCode)
				: providerEventId,
			"webhook",
		);
		return { success: true };
	}
}
