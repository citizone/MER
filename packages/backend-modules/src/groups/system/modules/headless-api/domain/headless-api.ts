/**
 * Headless Delivery API domain (HEAD-01/02).
 *
 * The public read surface for customer website frontends built from
 * Figma: a frontend never touches the database or builds its own
 * backend, it calls this API with a per-site API key. Keys are scoped
 * (content:read, site:read), rate-limited per minute, and only their
 * SHA-256 hash is stored — the raw key is shown exactly once at
 * creation. Delivery serves published content only, through ports the
 * content-cms and site-builder modules implement.
 */
import { createHash } from "node:crypto";

export type ApiKeyEnvironment = "live" | "test";

export const HEADLESS_SCOPES = ["content:read", "site:read"] as const;
export type HeadlessScope = (typeof HEADLESS_SCOPES)[number];

export const DEFAULT_RATE_LIMIT_PER_MINUTE = 120;
export const MAX_RATE_LIMIT_PER_MINUTE = 10_000;

/** Stored key record. `keyHash` never leaves the service layer. */
export interface ApiKeyRecord {
	id: string;
	tenantId: string;
	siteId: string;
	name: string;
	environment: ApiKeyEnvironment;
	scopes: HeadlessScope[];
	rateLimitPerMinute: number;
	/** SHA-256 hex of the raw key. The raw key is never stored. */
	keyHash: string;
	/** Display prefix, e.g. "mer_live_ab12cd34" — safe to show. */
	prefix: string;
	createdBy?: string;
	createdAt: number;
	lastUsedAt?: number;
	revokedAt?: number;
	revokedBy?: string;
}

/** Key shape safe for admin lists: no hash, no raw key. */
export interface PublicApiKey {
	id: string;
	tenantId: string;
	siteId: string;
	name: string;
	environment: ApiKeyEnvironment;
	scopes: HeadlessScope[];
	rateLimitPerMinute: number;
	prefix: string;
	createdAt: number;
	lastUsedAt?: number;
	revokedAt?: number;
}

export function toPublicApiKey(record: ApiKeyRecord): PublicApiKey {
	return {
		id: record.id,
		tenantId: record.tenantId,
		siteId: record.siteId,
		name: record.name,
		environment: record.environment,
		scopes: [...record.scopes],
		rateLimitPerMinute: record.rateLimitPerMinute,
		prefix: record.prefix,
		createdAt: record.createdAt,
		lastUsedAt: record.lastUsedAt,
		revokedAt: record.revokedAt,
	};
}

export function hashApiKey(rawKey: string): string {
	return createHash("sha256").update(rawKey, "utf8").digest("hex");
}

export function apiKeyPrefix(environment: ApiKeyEnvironment): string {
	return environment === "live" ? "mer_live_" : "mer_test_";
}
