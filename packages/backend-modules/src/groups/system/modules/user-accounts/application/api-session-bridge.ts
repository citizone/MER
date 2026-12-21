import { createHash, randomBytes } from "node:crypto";

/**
 * Minimal database surface the bridge needs — exactly the query
 * shape the platform DATABASE (a TypeORM DataSource) already
 * exposes, so the real app injects it unchanged and tests can
 * substitute an in-memory fake.
 */
export interface ApiSessionDatabase {
	query(sql: string, params?: unknown[]): Promise<unknown>;
}

/** API session lifetime: 24h, matching the frontend session cookie. */
export const API_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export interface IssuedApiSession {
	/** Raw token, returned exactly once at issuance. */
	token: string;
	/** SHA-256 of the token — the only form ever stored. */
	tokenHash: string;
	expiresAt: Date;
}

function hashToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

/**
 * Auth session bridge: mirrors a user-accounts session into the
 * Postgres `api_sessions` table the API session guard trusts.
 * Tenant, account id and effective permissions are frozen on the
 * row at issuance, which is exactly what the guard checks (the
 * account id becomes the trusted x-actor-id for per-user surfaces
 * such as onboarding progress); revoking the
 * in-memory session deletes the row, so logout, suspension and
 * account closure take effect on the very next API call.
 */
export class ApiSessionBridge {
	constructor(
		private readonly db: ApiSessionDatabase,
		private readonly now: () => number = () => Date.now(),
	) {}

	async issue(input: {
		tenantId: string;
		accountId: string;
		permissions: readonly string[];
	}): Promise<IssuedApiSession> {
		const token = randomBytes(32).toString("hex");
		const tokenHash = hashToken(token);
		const expiresAt = new Date(this.now() + API_SESSION_TTL_MS);
		await this.db.query(
			"INSERT INTO api_sessions (token_hash, tenant_id, account_id, permissions, expires_at) VALUES ($1, $2, $3, $4, $5)",
			[
				tokenHash,
				input.tenantId.toLowerCase(),
				input.accountId.toLowerCase(),
				[...input.permissions],
				expiresAt,
			],
		);
		return { token, tokenHash, expiresAt };
	}

	async revoke(tokenHash: string): Promise<void> {
		await this.db.query("DELETE FROM api_sessions WHERE token_hash = $1", [
			tokenHash,
		]);
	}
}
