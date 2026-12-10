import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { SessionGuard } from "../../apps/api/src/session.guard";
import { PUBLIC_ROUTE } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { PRODUCT_LIST_PERMISSION } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/presentation/http/permission";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { MockAccountMailer } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-mail";
import {
	API_SESSION_TTL_MS,
	ApiSessionBridge,
} from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/api-session-bridge";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";

type GuardContext = Parameters<SessionGuard["canActivate"]>[0];

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const PASSWORD = "Str0ng!Passw0rd";
const PASSWORD_2 = "An0ther!Secret9";

/** Assert a thrown ApiError by its stable code + HTTP status. */
function hasCode(code: string, status: number) {
	return (error: unknown) =>
		typeof error === "object" &&
		error !== null &&
		(error as { code?: unknown }).code === code &&
		(error as { status?: unknown }).status === status;
}

/** Nest HTTP exceptions answer getStatus(); assert on the status code. */
function hasStatus(status: number) {
	return (error: unknown) =>
		typeof error === "object" &&
		error !== null &&
		typeof (error as { getStatus?: unknown }).getStatus === "function" &&
		(error as { getStatus: () => number }).getStatus() === status;
}

interface ApiSessionRow {
	token_hash: string;
	tenant_id: string;
	account_id: string;
	permissions: string[];
	expires_at: Date;
}

/**
 * In-memory stand-in for Postgres, implementing exactly the SQL
 * shapes the bridge and the session guard issue against
 * `api_sessions` (same fake as the auth-session-bridge test).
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

const readHandler = () => undefined;
const reflectorStub = {
	get: (key: string, target: object) => {
		if (key === PUBLIC_ROUTE) return undefined;
		if (key === PRODUCT_LIST_PERMISSION && target === readHandler)
			return "user-accounts.read";
		return undefined;
	},
};

function makeGuard(db: FakeApiSessionDatabase): SessionGuard {
	return new SessionGuard(db as never, reflectorStub as never);
}

function guardContext(input: {
	authorization?: string;
	orgId?: string;
}): GuardContext {
	return {
		getClass: () => class AnonymousController {},
		getHandler: () => readHandler,
		switchToHttp: () => ({
			getRequest: () => ({
				headers: { authorization: input.authorization },
				params: { orgId: input.orgId },
			}),
		}),
	} as unknown as GuardContext;
}

function makeStack() {
	let now = Date.now();
	const store = new InMemoryAccountStore();
	const audit = new AuditStore();
	const db = new FakeApiSessionDatabase();
	const bridge = new ApiSessionBridge(db);
	const mailer = new MockAccountMailer();
	const service = new UserAccountsService(
		store,
		audit,
		() => now,
		bridge,
		mailer,
	);
	return {
		store,
		audit,
		db,
		mailer,
		service,
		advanceClock: (ms: number) => {
			now += ms;
		},
	};
}

/** Register + owner-activate a staff account; returns its id. */
function activeRegisteredStaff(
	service: UserAccountsService,
	email = "nhanvien@mer.example",
): string {
	const account = service.registerStaff(TENANT, {
		email,
		displayName: "Nhan Vien",
		password: PASSWORD,
	});
	service.activate(TENANT, account.id, "owner-1");
	return account.id;
}

test("self-registration stays pending until the owner activates it, then login works end to end", async () => {
	const { service, db } = makeStack();
	const pending = service.registerStaff(TENANT, {
		email: "nhanvien@mer.example",
		displayName: "Nhan Vien",
		password: PASSWORD,
	});
	assert.equal(pending.status, "invited");
	assert.equal(pending.kind, "staff");
	assert.deepEqual(pending.roles, ["staff"]);

	// Pending accounts cannot sign in: the failure is the same uniform
	// 401 an unknown email gets (USR-09), and session issuance refuses.
	assert.throws(
		() =>
			service.verifyCredentials(TENANT, {
				email: "nhanvien@mer.example",
				password: PASSWORD,
			}),
		hasCode("INVALID_CREDENTIALS", 401),
	);
	assert.throws(
		() => service.createSession(TENANT, pending.id, { deviceLabel: "x" }),
		hasCode("ACCOUNT_NOT_ACTIVE", 403),
	);

	// The owner activates from the admin user list; login now verifies
	// (staff role: no MFA branch) and the bridged session passes the
	// real session guard.
	service.activate(TENANT, pending.id, "owner-1");
	const verification = service.verifyCredentials(TENANT, {
		email: "nhanvien@mer.example",
		password: PASSWORD,
	});
	assert.equal(verification.credentialsVerified, true);
	assert.equal(verification.mfaRequired, false);
	const session = await service.openSession(TENANT, pending.id, {
		deviceLabel: "Chrome",
	});
	assert.ok(session.apiToken);
	assert.equal(db.rows.size, 1);
	const guard = makeGuard(db);
	assert.equal(
		await guard.canActivate(
			guardContext({
				authorization: `Bearer ${session.apiToken}`,
				orgId: TENANT,
			}),
		),
		true,
	);
	assert.ok(API_SESSION_TTL_MS > 0);
});

test("self-registration rejects duplicate emails per tenant and weak passwords", () => {
	const { service } = makeStack();
	service.registerStaff(TENANT, {
		email: "trung@mer.example",
		displayName: "Trung Lap",
		password: PASSWORD,
	});
	assert.throws(
		() =>
			service.registerStaff(TENANT, {
				email: "TRUNG@mer.example",
				displayName: "Trung Lap 2",
				password: PASSWORD,
			}),
		hasCode("ACCOUNT_EMAIL_TAKEN", 409),
	);
	// The same email in another tenant is a different account space.
	const other = service.registerStaff(OTHER_TENANT, {
		email: "trung@mer.example",
		displayName: "Trung Lap",
		password: PASSWORD,
	});
	assert.equal(other.tenantId, OTHER_TENANT.toLowerCase());
	assert.throws(
		() =>
			service.registerStaff(TENANT, {
				email: "yeu@mer.example",
				displayName: "Yeu",
				password: "weak",
			}),
		hasCode("PASSWORD_POLICY_VIOLATION", 400),
	);
});

test("forgot password: unknown or unusable accounts mint nothing and the mailer stays silent", () => {
	const { service, mailer, store } = makeStack();
	// Unknown email: uniform no-op.
	service.requestPasswordReset(TENANT, "khongco@mer.example");
	assert.equal(mailer.sent.length, 0);

	// Pending (never activated) account: no token either.
	const pending = service.registerStaff(TENANT, {
		email: "choduyet@mer.example",
		displayName: "Cho Duyet",
		password: PASSWORD,
	});
	service.requestPasswordReset(TENANT, "choduyet@mer.example");
	assert.equal(mailer.sent.length, 0);
	assert.equal(
		store.getAccountById(pending.id)?.passwordResetTokenHash,
		undefined,
	);

	// Suspended account: no token.
	const suspendedId = activeRegisteredStaff(service, "tamnghi@mer.example");
	service.suspend(TENANT, suspendedId, "owner-1");
	service.requestPasswordReset(TENANT, "tamnghi@mer.example");
	assert.equal(mailer.sent.length, 0);
});

test("forgot password: an active account gets one hashed, expiring token through the mail seam", () => {
	const { service, mailer, store } = makeStack();
	const accountId = activeRegisteredStaff(service);
	service.requestPasswordReset(TENANT, "nhanvien@mer.example");
	assert.equal(mailer.sent.length, 1);
	const message = mailer.sent[0]!;
	assert.equal(message.kind, "password-reset");
	assert.equal(message.to, "nhanvien@mer.example");
	assert.ok(message.resetToken.length >= 32);

	// Only the SHA-256 hash is stored; the raw token never lands on
	// the account record, and the expiry is one hour out.
	const record = store.getAccountById(accountId);
	assert.notEqual(record?.passwordResetTokenHash, message.resetToken);
	assert.equal(
		record?.passwordResetTokenHash,
		createHash("sha256").update(message.resetToken).digest("hex"),
	);
	assert.ok((record?.passwordResetExpiresAt ?? 0) > Date.now());
	assert.ok(
		(record?.passwordResetExpiresAt ?? 0) <= Date.now() + 60 * 60 * 1000,
	);

	// A second request replaces the token: the first one dies.
	service.requestPasswordReset(TENANT, "nhanvien@mer.example");
	assert.equal(mailer.sent.length, 2);
	assert.throws(
		() =>
			service.confirmPasswordReset(
				TENANT,
				mailer.sent[0]!.resetToken,
				PASSWORD_2,
			),
		hasCode("PASSWORD_RESET_INVALID", 400),
	);
});

test("reset confirm: new password logs in, old password and token are dead, sessions are purged", async () => {
	const { service, mailer, db } = makeStack();
	const accountId = activeRegisteredStaff(service);

	// A live bridged session exists before the reset.
	const before = await service.openSession(TENANT, accountId, {
		deviceLabel: "Chrome",
	});
	const guard = makeGuard(db);
	assert.equal(
		await guard.canActivate(
			guardContext({
				authorization: `Bearer ${before.apiToken}`,
				orgId: TENANT,
			}),
		),
		true,
	);

	service.requestPasswordReset(TENANT, "nhanvien@mer.example");
	const token = mailer.sent[0]!.resetToken;
	const reset = service.confirmPasswordReset(TENANT, token, PASSWORD_2);
	assert.equal(reset.id, accountId);
	// The controller purges bridged API sessions right after the
	// service call (suspend/close pattern) — mirror that here.
	await service.purgeApiSessions(TENANT, accountId);

	// Old password dead, new password verifies.
	assert.throws(
		() =>
			service.verifyCredentials(TENANT, {
				email: "nhanvien@mer.example",
				password: PASSWORD,
			}),
		hasCode("INVALID_CREDENTIALS", 401),
	);
	assert.equal(
		service.verifyCredentials(TENANT, {
			email: "nhanvien@mer.example",
			password: PASSWORD_2,
		}).credentialsVerified,
		true,
	);

	// The token is single-use.
	assert.throws(
		() => service.confirmPasswordReset(TENANT, token, PASSWORD),
		hasCode("PASSWORD_RESET_INVALID", 400),
	);

	// Every prior session is gone: in-memory list empty, bridged row
	// deleted, and the guard refuses the old token with 401.
	assert.equal(service.listSessions(TENANT, accountId).length, 0);
	assert.equal(db.rows.size, 0);
	await assert.rejects(
		() =>
			guard.canActivate(
				guardContext({
					authorization: `Bearer ${before.apiToken}`,
					orgId: TENANT,
				}),
			),
		hasStatus(401),
	);
});

test("reset confirm: expired tokens and password reuse are refused", () => {
	const { service, mailer, advanceClock } = makeStack();
	activeRegisteredStaff(service);
	service.requestPasswordReset(TENANT, "nhanvien@mer.example");
	const token = mailer.sent[0]!.resetToken;

	// Reusing the current password violates the USR-04 history rule,
	// and the failed attempt must not consume the token.
	assert.throws(
		() => service.confirmPasswordReset(TENANT, token, PASSWORD),
		hasCode("PASSWORD_REUSED", 400),
	);

	// Past the one-hour TTL the token is refused.
	advanceClock(61 * 60 * 1000);
	assert.throws(
		() => service.confirmPasswordReset(TENANT, token, PASSWORD_2),
		hasCode("PASSWORD_RESET_INVALID", 400),
	);
});

test("registration and reset land on the audit trail", () => {
	const { service, audit, mailer } = makeStack();
	const accountId = activeRegisteredStaff(service);
	service.requestPasswordReset(TENANT, "nhanvien@mer.example");
	service.confirmPasswordReset(
		TENANT,
		mailer.sent[0]!.resetToken,
		PASSWORD_2,
	);
	const actions = audit
		.query(TENANT, {}, { pageSize: 50 })
		.items.map((event) => event.action);
	assert.ok(actions.includes("user-account.registered"));
	assert.ok(actions.includes("user-account.password_reset_requested"));
	assert.ok(actions.includes("user-account.password_reset"));
	assert.ok(actions.includes("user-account.activated"));
	assert.equal(accountId.length > 0, true);
});
