import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	DEFAULT_RATE_LIMIT_PER_MINUTE,
	HEADLESS_SCOPES,
	MAX_RATE_LIMIT_PER_MINUTE,
	apiKeyPrefix,
	hashApiKey,
	toPublicApiKey,
	type ApiKeyEnvironment,
	type ApiKeyRecord,
	type HeadlessScope,
	type PublicApiKey,
} from "../domain/headless-api";
import type { HeadlessApiStore } from "./headless-api-store";

/**
 * Port implemented by content-cms: published entries only. Defined
 * here so headless-api does not import the CMS module directly; the
 * composition root wires the real service in.
 */
export interface HeadlessContentPort {
	listPublished(tenantId: string, typeCode: string): unknown[];
	getPublishedBySlug(
		tenantId: string,
		typeCode: string,
		slug: string,
	): unknown | null;
}

/** Port implemented by site-builder: site + theme resolution. */
export interface HeadlessSitesPort {
	getSite(tenantId: string, siteId: string): unknown;
}

export interface HeadlessApiServiceDeps {
	audit?: AuditStore;
	content?: HeadlessContentPort;
	sites?: HeadlessSitesPort;
	/** Clock override for tests. */
	now?: () => number;
}

export interface CreateApiKeyInput {
	siteId?: unknown;
	name?: unknown;
	environment?: unknown;
	scopes?: unknown;
	rateLimitPerMinute?: unknown;
	actorId?: string;
	correlationId?: string;
}

export interface CreatedApiKey {
	key: PublicApiKey;
	/** Raw key, returned exactly once. Never stored or logged. */
	rawKey: string;
}

interface RateWindow {
	windowStart: number;
	count: number;
}

/**
 * Headless Delivery API service (HEAD-01/02).
 *
 * Admin side: create/list/revoke per-site API keys. The raw key is
 * returned once at creation; only its SHA-256 hash and a display
 * prefix are stored, and neither raw key nor hash ever reaches audit.
 *
 * Public side: every delivery call authenticates the x-api-key
 * header (401 missing/invalid/revoked, 403 wrong site or missing
 * scope), applies a fixed-window per-minute rate limit per key
 * (429 RATE_LIMITED with retryAfterSeconds), stamps lastUsedAt, and
 * serves published content / site theme through the content and
 * sites ports. Until those ports are wired the delivery endpoints
 * answer 503 HEADLESS_NOT_WIRED instead of inventing data.
 */
export class HeadlessApiService {
	private readonly rateWindows = new Map<string, RateWindow>();

	constructor(
		private readonly store: HeadlessApiStore,
		private readonly deps: HeadlessApiServiceDeps = {},
	) {}

	private now(): number {
		return this.deps.now?.() ?? Date.now();
	}

	createKey(tenantId: string, input: CreateApiKeyInput): CreatedApiKey {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		let siteId = "";
		let name = "API key";
		let environment: ApiKeyEnvironment = "live";
		let scopes: HeadlessScope[] = ["content:read"];
		let rateLimitPerMinute = DEFAULT_RATE_LIMIT_PER_MINUTE;
		validator
			.check(() => {
				siteId = assertString(input.siteId, "siteId", {
					maxLength: 200,
				});
			})
			.check(() => {
				if (input.name !== undefined) {
					name = assertString(input.name, "name", { maxLength: 120 });
				}
			})
			.check(() => {
				if (input.environment !== undefined) {
					environment = assertEnum(input.environment, "environment", [
						"live",
						"test",
					]);
				}
			})
			.check(() => {
				if (input.rateLimitPerMinute !== undefined) {
					rateLimitPerMinute = assertNumber(
						input.rateLimitPerMinute,
						"rateLimitPerMinute",
						{
							min: 1,
							max: MAX_RATE_LIMIT_PER_MINUTE,
							integer: true,
						},
					);
				}
			});
		if (input.scopes !== undefined) {
			if (!Array.isArray(input.scopes) || input.scopes.length === 0) {
				validator.add(
					"scopes",
					"REQUIRED",
					`scopes must be a non-empty array, containing the values: ${HEADLESS_SCOPES.join(", ")}`,
				);
			} else {
				const invalid = input.scopes.filter(
					(scope) =>
						typeof scope !== "string" ||
						!(HEADLESS_SCOPES as readonly string[]).includes(scope),
				);
				if (invalid.length > 0) {
					validator.add(
						"scopes",
						"INVALID_ENUM",
						`scopes may only contain: ${HEADLESS_SCOPES.join(", ")}`,
					);
				} else {
					scopes = [...new Set(input.scopes as HeadlessScope[])];
				}
			}
		}
		validator.throwIfInvalid();

		const rawKey =
			apiKeyPrefix(environment) + randomBytes(24).toString("base64url");
		const record: ApiKeyRecord = {
			id: randomUUID(),
			tenantId: tenant,
			siteId,
			name,
			environment,
			scopes,
			rateLimitPerMinute,
			keyHash: hashApiKey(rawKey),
			prefix: rawKey.slice(0, 16),
			createdBy: input.actorId,
			createdAt: this.now(),
		};
		this.store.putKey(record);
		this.audit(tenant, input, "headless-api.key-created", record);
		return { key: toPublicApiKey(record), rawKey };
	}

	listKeys(tenantId: string, siteId?: string): PublicApiKey[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store.listKeys(tenant, siteId).map(toPublicApiKey);
	}

	revokeKey(
		tenantId: string,
		keyId: string,
		options: { actorId?: string; correlationId?: string } = {},
	): PublicApiKey {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const record = this.store.getKey(assertNonEmptyString(keyId, "keyId"));
		if (!record || record.tenantId !== tenant) {
			throw new ApiError(
				"API_KEY_NOT_FOUND",
				"API key does not exist",
				404,
				{ keyId },
			);
		}
		if (record.revokedAt === undefined) {
			const before = this.keySnapshot(record);
			record.revokedAt = this.now();
			record.revokedBy = options.actorId;
			this.store.putKey(record);
			this.audit(
				tenant,
				options,
				"headless-api.key-revoked",
				record,
				before,
			);
		}
		return toPublicApiKey(record);
	}

	/** Public delivery: published entries of one content type. */
	listContent(
		siteId: string,
		typeCode: string,
		rawKey: string | undefined,
	): { siteId: string; typeCode: string; items: unknown[] } {
		const record = this.authenticate(rawKey, siteId, "content:read");
		const type = assertNonEmptyString(typeCode, "typeCode");
		if (!this.deps.content) throw this.notWired("content");
		return {
			siteId: record.siteId,
			typeCode: type,
			items: this.deps.content.listPublished(record.tenantId, type),
		};
	}

	/** Public delivery: one published entry by slug. */
	getContent(
		siteId: string,
		typeCode: string,
		slug: string,
		rawKey: string | undefined,
	): { siteId: string; typeCode: string; item: unknown } {
		const record = this.authenticate(rawKey, siteId, "content:read");
		const type = assertNonEmptyString(typeCode, "typeCode");
		const entrySlug = assertNonEmptyString(slug, "slug");
		if (!this.deps.content) throw this.notWired("content");
		const item = this.deps.content.getPublishedBySlug(
			record.tenantId,
			type,
			entrySlug,
		);
		if (item === null || item === undefined) {
			throw new ApiError(
				"CONTENT_NOT_FOUND",
				`No published content exists for ${type}/${entrySlug}`,
				404,
				{ typeCode: type, slug: entrySlug },
			);
		}
		return { siteId: record.siteId, typeCode: type, item };
	}

	/** Public delivery: site theme for the frontend. */
	getTheme(
		siteId: string,
		rawKey: string | undefined,
	): { siteId: string; theme: unknown } {
		const record = this.authenticate(rawKey, siteId, "site:read");
		if (!this.deps.sites) throw this.notWired("sites");
		const site = this.deps.sites.getSite(record.tenantId, record.siteId);
		if (site === null || site === undefined) {
			throw new ApiError("SITE_NOT_FOUND", "Site does not exist", 404, {
				siteId: record.siteId,
			});
		}
		const theme =
			typeof site === "object" && "theme" in site
				? (site as { theme: unknown }).theme
				: site;
		return { siteId: record.siteId, theme };
	}

	private authenticate(
		rawKey: string | undefined,
		siteId: string,
		requiredScope: HeadlessScope,
	): ApiKeyRecord {
		const site = assertNonEmptyString(siteId, "siteId");
		if (!rawKey || rawKey.trim().length === 0) {
			throw new ApiError(
				"API_KEY_REQUIRED",
				"Missing header x-api-key",
				401,
			);
		}
		const presentedHash = hashApiKey(rawKey.trim());
		const record = this.store.findByHash(presentedHash);
		if (
			!record ||
			!timingSafeEqual(
				Buffer.from(record.keyHash, "hex"),
				Buffer.from(presentedHash, "hex"),
			)
		) {
			throw new ApiError("API_KEY_INVALID", "API key is invalid", 401);
		}
		if (record.revokedAt !== undefined) {
			this.audit(
				record.tenantId,
				{},
				"headless-api.key-authenticated",
				record,
				this.keySnapshot(record),
				"denied",
				"API_KEY_REVOKED",
				requiredScope,
			);
			throw new ApiError(
				"API_KEY_REVOKED",
				"API key has been revoked",
				401,
				{ keyId: record.id },
			);
		}
		if (record.siteId !== site) {
			this.audit(
				record.tenantId,
				{},
				"headless-api.key-authenticated",
				record,
				this.keySnapshot(record),
				"denied",
				"API_KEY_SITE_MISMATCH",
				requiredScope,
			);
			throw new ApiError(
				"API_KEY_SITE_MISMATCH",
				"API key does not belong to this site",
				403,
				{ keyId: record.id },
			);
		}
		if (!record.scopes.includes(requiredScope)) {
			this.audit(
				record.tenantId,
				{},
				"headless-api.key-authenticated",
				record,
				this.keySnapshot(record),
				"denied",
				"API_KEY_SCOPE_DENIED",
				requiredScope,
			);
			throw new ApiError(
				"API_KEY_SCOPE_DENIED",
				`API key is missing scope ${requiredScope}`,
				403,
				{ keyId: record.id, requiredScope, scopes: record.scopes },
			);
		}
		this.consumeRateLimit(record, requiredScope);
		record.lastUsedAt = this.now();
		this.store.putKey(record);
		return record;
	}

	private consumeRateLimit(
		record: ApiKeyRecord,
		requiredScope?: HeadlessScope,
	): void {
		const now = this.now();
		const windowStart = Math.floor(now / 60_000) * 60_000;
		const current = this.rateWindows.get(record.id);
		if (!current || current.windowStart !== windowStart) {
			this.rateWindows.set(record.id, { windowStart, count: 1 });
			return;
		}
		if (current.count >= record.rateLimitPerMinute) {
			const retryAfterSeconds = Math.max(
				1,
				Math.ceil((windowStart + 60_000 - now) / 1000),
			);
			this.audit(
				record.tenantId,
				{},
				"headless-api.key-authenticated",
				record,
				this.keySnapshot(record),
				"denied",
				"RATE_LIMITED",
				requiredScope,
			);
			throw new ApiError(
				"RATE_LIMITED",
				`Rate limit exceeded: ${record.rateLimitPerMinute} requests/minute for the API key`,
				429,
				{
					keyId: record.id,
					limit: record.rateLimitPerMinute,
					retryAfterSeconds,
				},
			);
		}
		current.count += 1;
	}

	private notWired(port: string): ApiError {
		return new ApiError(
			"HEADLESS_NOT_WIRED",
			`Headless API is not connected to module ${port}`,
			503,
			{ port },
		);
	}

	/** Never the raw key, never the hash: id + prefix identify the key. */
	private keySnapshot(record: ApiKeyRecord) {
		return {
			keyId: record.id,
			siteId: record.siteId,
			name: record.name,
			environment: record.environment,
			scopes: record.scopes,
			rateLimitPerMinute: record.rateLimitPerMinute,
			prefix: record.prefix,
			revokedAt: record.revokedAt,
			revokedBy: record.revokedBy,
		};
	}

	private audit(
		tenantId: string,
		options: { actorId?: string; correlationId?: string },
		action: string,
		record: ApiKeyRecord,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		reasonCode?: string,
		requiredScope?: HeadlessScope,
	): void {
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "headless-api",
			objectId: record.id,
			module: "headless-api",
			result,
			correlationId: options.correlationId,
			before,
			after: {
				...this.keySnapshot(record),
				...(reasonCode ? { reasonCode } : {}),
				...(requiredScope ? { requiredScope } : {}),
			},
		});
	}
}
