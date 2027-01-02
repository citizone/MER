import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { PUBLIC_ROUTE } from "../../packages/backend-platform/src/api-standard";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { ApiSessionBridge } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/api-session-bridge";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { PLATFORM_OPERATOR_PERMISSIONS } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/account";
import { PlatformOperatorBootstrapService } from "../../apps/api/src/bootstrap/platform-operator-bootstrap.service";
import { SessionGuard } from "../../apps/api/src/session.guard";

/**
 * Platform operator bootstrap (Dev Console entry): the platform
 * surfaces accept only a session in the reserved `platform` scope
 * carrying platform.tenants.read/manage, and before this path no
 * sign-in-able account could hold that scope. These tests pin the
 * fail-closed env gate, the exact two-permission grant with its
 * audit trail, restart idempotency + password rotation, and the
 * guard boundary a tenant session can never cross.
 */

const TENANT = "11111111-1111-4111-8111-111111111111";
const OPERATOR_EMAIL = "operator@mer.example";
const OPERATOR_PASSWORD = "Platform#Console2027";
const ROTATED_PASSWORD = "Rotated#Console2027";
const KEYS = [
	"PLATFORM_ADMIN_EMAIL",
	"PLATFORM_ADMIN_PASSWORD",
	"PLATFORM_ADMIN_NAME",
] as const;

function withEnv(values: Record<string, string>, run: () => void): void {
	const saved = new Map<string, string | undefined>();
	for (const key of KEYS) {
		saved.set(key, process.env[key]);
		const value = values[key];
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	try {
		run();
	} finally {
		for (const key of KEYS) {
			const value = saved.get(key);
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
}

function makeStack() {
	const audit = new AuditStore();
	const accounts = new UserAccountsService(
		new InMemoryAccountStore(),
		audit,
	);
	const bootstrap = new PlatformOperatorBootstrapService(accounts);
	const logLines: string[] = [];
	const capture = {
		log: (message: unknown) => logLines.push(String(message)),
		error: (message: unknown) => logLines.push(String(message)),
		warn: (message: unknown) => logLines.push(String(message)),
	};
	(bootstrap as unknown as { logger: unknown }).logger = capture;
	return { audit, accounts, bootstrap, logLines };
}

const FULL_ENV = {
	PLATFORM_ADMIN_EMAIL: OPERATOR_EMAIL,
	PLATFORM_ADMIN_PASSWORD: OPERATOR_PASSWORD,
};

test("platform operator: no env and partial env create nothing (fail-closed)", () => {
	const bare = makeStack();
	withEnv({}, () => bare.bootstrap.onApplicationBootstrap());
	assert.equal(bare.accounts.listAccounts("platform").length, 0);
	const partial = makeStack();
	withEnv({ PLATFORM_ADMIN_EMAIL: OPERATOR_EMAIL }, () =>
		partial.bootstrap.onApplicationBootstrap(),
	);
	assert.equal(partial.accounts.listAccounts("platform").length, 0);
	assert.ok(partial.logLines.join("\n").includes("must both be set"));
});

test("platform operator: env creates the account with exactly the two platform permissions, audit-logged, no secret logged", () => {
	const s = makeStack();
	withEnv(FULL_ENV, () => s.bootstrap.onApplicationBootstrap());
	const listed = s.accounts.listAccounts("platform");
	assert.equal(listed.length, 1);
	assert.equal(listed[0]?.email, OPERATOR_EMAIL);
	assert.deepEqual(listed[0]?.roles, ["platform-operator"]);
	assert.deepEqual(
		[...(listed[0]?.permissions ?? [])].sort(),
		[...PLATFORM_OPERATOR_PERMISSIONS].sort(),
	);
	// The env password signs in against the platform scope and the
	// effective set is exactly the two platform permissions.
	const verified = s.accounts.verifyCredentials("platform", {
		email: OPERATOR_EMAIL,
		password: OPERATOR_PASSWORD,
	});
	assert.equal(verified.credentialsVerified, true);
	assert.deepEqual(
		[...verified.effectivePermissions].sort(),
		["platform.tenants.manage", "platform.tenants.read"],
	);
	// The grant is in the append-only trail, granted by the bootstrap.
	const grants = s.audit.query("platform", {
		action: "permission.change",
	}).items;
	assert.equal(grants.length, 1);
	assert.equal(grants[0]?.actorId, "platform-operator-bootstrap");
	assert.equal(
		grants[0]?.metadata?.grantedBy,
		"platform-operator-bootstrap",
	);
	assert.ok(!JSON.stringify(grants).includes(OPERATOR_PASSWORD));
	assert.ok(!s.logLines.join("\n").includes(OPERATOR_PASSWORD));
});

test("platform operator: restart is idempotent; env password rotation takes effect", () => {
	const s = makeStack();
	withEnv(FULL_ENV, () => {
		s.bootstrap.onApplicationBootstrap();
		s.bootstrap.onApplicationBootstrap();
	});
	assert.equal(s.accounts.listAccounts("platform").length, 1);
	// Unchanged re-assert adds no second grant to the trail.
	assert.equal(
		s.audit.query("platform", { action: "permission.change" }).items
			.length,
		1,
	);
	withEnv(
		{
			PLATFORM_ADMIN_EMAIL: OPERATOR_EMAIL,
			PLATFORM_ADMIN_PASSWORD: ROTATED_PASSWORD,
		},
		() => s.bootstrap.onApplicationBootstrap(),
	);
	assert.throws(() =>
		s.accounts.verifyCredentials("platform", {
			email: OPERATOR_EMAIL,
			password: OPERATOR_PASSWORD,
		}),
	);
	const verified = s.accounts.verifyCredentials("platform", {
		email: OPERATOR_EMAIL,
		password: ROTATED_PASSWORD,
	});
	assert.equal(verified.credentialsVerified, true);
});

test("platform operator: tenant API cannot grant or widen the role", () => {
	const s = makeStack();
	const { account, inviteToken } = s.accounts.inviteStaff(TENANT, {
		email: "owner@mer.example",
		displayName: "Owner",
		role: "owner",
	});
	s.accounts.acceptInvite(TENANT, inviteToken, "Tenant#Console2027");
	// Tenant owner holds no platform scope…
	const owner = s.accounts.verifyCredentials(TENANT, {
		email: "owner@mer.example",
		password: "Tenant#Console2027",
	});
	assert.ok(
		owner.effectivePermissions.every(
			(permission) => !permission.startsWith("platform."),
		),
	);
	// …cannot be assigned the operator role from inside the tenant…
	assert.throws(
		() =>
			s.accounts.assignRole(
				TENANT,
				account.id,
				"platform-operator",
				account.id,
			),
		(error: unknown) =>
			typeof error === "object" &&
			error !== null &&
			(error as { code?: string }).code === "INVALID_ROLE",
	);
	assert.throws(() =>
		s.accounts.inviteStaff(TENANT, {
			email: "sneaky@mer.example",
			displayName: "Sneaky",
			role: "platform-operator",
		}),
	);
	// …and the role is not offered in the tenant role preview.
	assert.ok(
		s.accounts
			.listRolePermissions()
			.every((preview) => preview.role !== "platform-operator"),
	);
	// The operator account itself refuses tenant-API role changes.
	withEnv(FULL_ENV, () => s.bootstrap.onApplicationBootstrap());
	const operator = s.accounts.listAccounts("platform")[0];
	assert.ok(operator);
	assert.throws(
		() =>
			s.accounts.assignRole("platform", operator.id, "owner", account.id),
		(error: unknown) =>
			typeof error === "object" &&
			error !== null &&
			(error as { code?: string }).code ===
				"PLATFORM_OPERATOR_READ_ONLY",
	);
	assert.throws(() =>
		s.accounts.assignJobRole("platform", operator.id, "cashier", account.id),
	);
});

// ── Session guard boundary ──────────────────────────────────────────

interface ApiSessionRow {
	token_hash: string;
	tenant_id: string;
	account_id: string;
	permissions: string[];
	expires_at: Date;
}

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

const devConsoleHandler = () => undefined;
const reflectorStub = {
	get: (key: string, target: object) => {
		if (target !== devConsoleHandler) return undefined;
		return key === PUBLIC_ROUTE ? undefined : "platform.tenants.read";
	},
};

type GuardContext = Parameters<SessionGuard["canActivate"]>[0];

function makeContext(authorization: string): GuardContext {
	return {
		getClass: () => class AnonymousController {},
		getHandler: () => devConsoleHandler,
		switchToHttp: () => ({
			getRequest: () => ({
				headers: { authorization },
				params: {},
				method: "GET",
				url: "/api/v1/platform/dev-console/status",
			}),
		}),
	} as unknown as GuardContext;
}

test("platform operator: guard admits the platform session and refuses the tenant session on platform routes", async () => {
	const db = new FakeApiSessionDatabase();
	const bridge = new ApiSessionBridge(db);
	const accounts = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
		undefined,
		bridge,
	);
	const guard = new SessionGuard(db as never, reflectorStub as never);

	// Tenant owner session: refused even though it is a super-admin
	// inside its own tenant.
	const { account: owner, inviteToken } = accounts.inviteStaff(TENANT, {
		email: "owner@mer.example",
		displayName: "Owner",
		role: "owner",
	});
	accounts.acceptInvite(TENANT, inviteToken, "Tenant#Console2027");
	const ownerVerified = accounts.verifyCredentials(TENANT, {
		email: "owner@mer.example",
		password: "Tenant#Console2027",
	});
	const ownerSession = await accounts.openSession(TENANT, owner.id, {
		deviceLabel: "test",
		loginProof: ownerVerified.loginProof,
		requireLoginProof: true,
	});
	await assert.rejects(
		() =>
			guard.canActivate(
				makeContext(`Bearer ${ownerSession.apiToken}`),
			),
		(error: unknown) =>
			typeof error === "object" &&
			error !== null &&
			(error as { getStatus?: () => number }).getStatus?.() === 403,
	);

	// Platform operator session: admitted, carrying exactly the two
	// platform permissions in the bridged session row.
	const ensured = accounts.ensurePlatformOperatorAccount({
		email: OPERATOR_EMAIL,
		displayName: "Platform Operator",
		password: OPERATOR_PASSWORD,
	});
	const verified = accounts.verifyCredentials("platform", {
		email: OPERATOR_EMAIL,
		password: OPERATOR_PASSWORD,
	});
	const session = await accounts.openSession(
		"platform",
		ensured.account.id,
		{
			deviceLabel: "test",
			loginProof: verified.loginProof,
			requireLoginProof: true,
		},
	);
	const row = [...db.rows.values()].find(
		(candidate) => candidate.tenant_id === "platform",
	);
	assert.deepEqual(
		[...(row?.permissions ?? [])].sort(),
		["platform.tenants.manage", "platform.tenants.read"],
	);
	assert.equal(
		await guard.canActivate(makeContext(`Bearer ${session.apiToken}`)),
		true,
	);
});
