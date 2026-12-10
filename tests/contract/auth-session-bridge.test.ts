import assert from "node:assert/strict";
import test from "node:test";
import { SessionGuard } from "../../apps/api/src/session.guard";

type GuardContext = Parameters<SessionGuard["canActivate"]>[0];

/** Nest HTTP exceptions answer getStatus(); assert on the status code. */
function hasStatus(status: number) {
	return (error: unknown) =>
		typeof error === "object" &&
		error !== null &&
		typeof (error as { getStatus?: unknown }).getStatus === "function" &&
		(error as { getStatus: () => number }).getStatus() === status;
}
const isForbidden = hasStatus(403);
const isUnauthorized = hasStatus(401);
import { PUBLIC_ROUTE } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { PRODUCT_LIST_PERMISSION } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/presentation/http/permission";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import {
	API_SESSION_TTL_MS,
	ApiSessionBridge,
} from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/api-session-bridge";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { generateTotp } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/totp";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const PASSWORD = "Mer-Admin-2026!x";

interface ApiSessionRow {
	token_hash: string;
	tenant_id: string;
	account_id: string;
	permissions: string[];
	expires_at: Date;
}

/**
 * In-memory stand-in for Postgres, implementing exactly the three
 * SQL shapes the bridge and the session guard issue against
 * `api_sessions` (bridge INSERT / DELETE, guard SELECT with the
 * expiry predicate evaluated against the real clock).
 */
class FakeApiSessionDatabase {
	readonly rows = new Map<string, ApiSessionRow>();

	async query(sql: string, params: unknown[] = []): Promise<unknown> {
		if (sql.startsWith("INSERT INTO api_sessions")) {
			const [tokenHash, tenantId, accountId, permissions, expiresAt] =
				params as [string, string, string, string[], Date];
			this.rows.set(tokenHash, {
				token_hash: tokenHash,
				tenant_id: tenantId,
				account_id: accountId,
				permissions: [...permissions],
				expires_at: expiresAt,
			});
			return [];
		}
		if (sql.startsWith("DELETE FROM api_sessions")) {
			this.rows.delete(params[0] as string);
			return [];
		}
		if (
			sql.startsWith(
				"SELECT tenant_id, account_id, permissions FROM api_sessions",
			)
		) {
			const row = this.rows.get(params[0] as string);
			if (!row || row.expires_at.getTime() <= Date.now()) return [];
			return [
				{
					tenant_id: row.tenant_id,
					account_id: row.account_id,
					permissions: [...row.permissions],
				},
			];
		}
		throw new Error(`Unexpected SQL: ${sql}`);
	}
}

const handlerMeta = new Map<
	object,
	{ permission?: string; publicRoute?: boolean }
>();
const readHandler = () => undefined;
handlerMeta.set(readHandler, { permission: "user-accounts.read" });
const accountingHandler = () => undefined;
// Owner holds the full tenant catalog (accounting.read included);
// platform scope is what a tenant owner must never hold.
handlerMeta.set(accountingHandler, { permission: "platform.tenants.read" });
const preAuthHandler = () => undefined;
handlerMeta.set(preAuthHandler, { publicRoute: true });

const reflectorStub = {
	get: (key: string, target: object) => {
		const meta = handlerMeta.get(target);
		if (!meta) return undefined;
		return key === PUBLIC_ROUTE ? meta.publicRoute : meta.permission;
	},
};

function makeContext(
	handler: object,
	input: { authorization?: string; orgId?: string },
): GuardContext {
	return {
		getClass: () => class AnonymousController {},
		getHandler: () => handler,
		switchToHttp: () => ({
			getRequest: () => ({
				headers: { authorization: input.authorization },
				params: { orgId: input.orgId },
			}),
		}),
	} as unknown as GuardContext;
}

function makeStack(bridgeNow?: () => number) {
	const db = new FakeApiSessionDatabase();
	const bridge = new ApiSessionBridge(db, bridgeNow);
	const accounts = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
		undefined,
		bridge,
	);
	const guard = new SessionGuard(db as never, reflectorStub as never);
	return { db, bridge, accounts, guard };
}

/** Invite + activate an owner; returns the account id. */
function makeOwner(accounts: UserAccountsService): string {
	const { account, inviteToken } = accounts.inviteStaff(TENANT, {
		email: "owner@mer.example",
		displayName: "Owner",
		role: "owner",
	});
	accounts.acceptInvite(TENANT, inviteToken, PASSWORD);
	return account.id;
}

test("auth bridge: login chain issues a guard-accepted API token; logout revokes it", async () => {
	const { db, accounts, guard } = makeStack();
	const accountId = makeOwner(accounts);

	// Credentials verify; MFA enrolment is optional by default, so the
	// unenrolled owner is not forced into the enrolment step.
	const first = accounts.verifyCredentials(TENANT, {
		email: "owner@mer.example",
		password: PASSWORD,
	});
	assert.equal(first.credentialsVerified, true);
	assert.equal(first.mfaRequired, false);
	assert.equal(first.mfaEnabled, false);

	// Skipping enrolment still opens a session (enrol later instead).
	const skipped = await accounts.openSession(TENANT, accountId, {
		deviceLabel: "web",
	});
	assert.ok(skipped.apiToken);

	// Enrol + confirm TOTP, then verify credentials again.
	const { secret } = accounts.enrollMfa(TENANT, accountId);
	const { recoveryCodes } = accounts.verifyMfaEnrollment(
		TENANT,
		accountId,
		generateTotp(secret),
	);
	assert.equal(recoveryCodes.length, 8);
	const second = accounts.verifyCredentials(TENANT, {
		email: "owner@mer.example",
		password: PASSWORD,
	});
	assert.equal(second.mfaRequired, false);
	assert.equal(second.mfaEnabled, true);

	// MFA challenge passes with a fresh TOTP code.
	assert.equal(
		accounts.verifyMfaChallenge(TENANT, accountId, generateTotp(secret)),
		true,
	);

	// Open the session through the bridge: a 64-hex API token comes back
	// and only its SHA-256 lands in the session table.
	const session = await accounts.openSession(TENANT, accountId, {
		deviceLabel: "web",
	});
	assert.match(session.apiToken, /^[0-9a-f]{64}$/);
	// Two bridged rows: the skipped-enrolment session plus this one.
	assert.equal(db.rows.size, 2);
	const row = [...db.rows.values()].find(
		(candidate) => candidate.token_hash === session.apiTokenHash,
	);
	assert.equal(row?.tenant_id, TENANT);
	assert.ok(row?.permissions.includes("user-accounts.read"));
	assert.ok(session.apiTokenHash !== undefined);
	assert.equal(row?.token_hash, session.apiTokenHash);
	assert.ok(!JSON.stringify(row).includes(session.apiToken));

	const bearer = `Bearer ${session.apiToken}`;
	// The real guard accepts the token on its own tenant's route…
	assert.equal(
		await guard.canActivate(
			makeContext(readHandler, { authorization: bearer, orgId: TENANT }),
		),
		true,
	);
	// …refuses it on another tenant's route…
	await assert.rejects(
		guard.canActivate(
			makeContext(readHandler, {
				authorization: bearer,
				orgId: OTHER_TENANT,
			}),
		),
		isForbidden,
	);
	// …refuses it for a platform-scope permission the owner does not hold…
	await assert.rejects(
		guard.canActivate(
			makeContext(accountingHandler, {
				authorization: bearer,
				orgId: TENANT,
			}),
		),
		isForbidden,
	);
	// …and refuses a well-formed but unknown token.
	await assert.rejects(
		guard.canActivate(
			makeContext(readHandler, {
				authorization: `Bearer ${"f".repeat(64)}`,
				orgId: TENANT,
			}),
		),
		isUnauthorized,
	);

	// Logout deletes this session's bridged row (the earlier
	// skipped-enrolment session remains); the token is now rejected.
	await accounts.closeSession(TENANT, accountId, session.id);
	assert.equal(db.rows.size, 1);
	await assert.rejects(
		guard.canActivate(
			makeContext(readHandler, { authorization: bearer, orgId: TENANT }),
		),
		isUnauthorized,
	);
});

test("auth bridge: pre-auth handlers pass the guard without any token", async () => {
	const { guard } = makeStack();
	assert.equal(
		await guard.canActivate(makeContext(preAuthHandler, {})),
		true,
	);
	// A guarded handler without a token is still refused.
	await assert.rejects(
		guard.canActivate(makeContext(readHandler, { orgId: TENANT })),
		isUnauthorized,
	);
});

test("auth bridge: purgeApiSessions kills a live token (suspend/close/merge path)", async () => {
	const { db, accounts, guard } = makeStack();
	const accountId = makeOwner(accounts);
	const { secret } = accounts.enrollMfa(TENANT, accountId);
	accounts.verifyMfaEnrollment(TENANT, accountId, generateTotp(secret));
	const session = await accounts.openSession(TENANT, accountId, {
		deviceLabel: "web",
	});
	const bearer = `Bearer ${session.apiToken}`;
	assert.equal(
		await guard.canActivate(
			makeContext(readHandler, { authorization: bearer, orgId: TENANT }),
		),
		true,
	);
	await accounts.purgeApiSessions(TENANT, accountId);
	assert.equal(db.rows.size, 0);
	await assert.rejects(
		guard.canActivate(
			makeContext(readHandler, { authorization: bearer, orgId: TENANT }),
		),
		isUnauthorized,
	);
});

test("auth bridge: an already-expired bridged row is rejected by the guard", async () => {
	// Bridge clock shifted past the TTL: the row it writes is born expired.
	const { accounts, guard } = makeStack(
		() => Date.now() - API_SESSION_TTL_MS - 60_000,
	);
	const accountId = makeOwner(accounts);
	const { secret } = accounts.enrollMfa(TENANT, accountId);
	accounts.verifyMfaEnrollment(TENANT, accountId, generateTotp(secret));
	const session = await accounts.openSession(TENANT, accountId, {
		deviceLabel: "web",
	});
	await assert.rejects(
		guard.canActivate(
			makeContext(readHandler, {
				authorization: `Bearer ${session.apiToken}`,
				orgId: TENANT,
			}),
		),
		isUnauthorized,
	);
});
