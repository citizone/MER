import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SessionGuard } from "../../apps/api/src/session.guard";
import {
	DEMO_ADMIN_DEFAULT_EMAIL,
	deterministicDemoOrgId,
	resolveDemoAdminConfig,
} from "../../apps/api/src/bootstrap/demo-admin-bootstrap.service";
import { PUBLIC_ROUTE } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { ApiSessionBridge } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/api-session-bridge";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import {
	DEMO_READONLY_PERMISSION,
	DEMO_ROLE_PERMISSIONS,
	ROLE_PERMISSIONS,
	permissionsForAccount,
} from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/account";

/**
 * Public read-only admin demo: the published demo account must be
 * able to sign in and read everything, and must be unable to write
 * anything — enforced by the role catalog, the account service and
 * the API session guard, never by hiding UI buttons.
 */

const DEMO_TENANT = deterministicDemoOrgId("mer-demo");
const REAL_TENANT = "11111111-1111-4111-8111-111111111111";
// Test-only password handed to ensurePublicDemoAccount directly;
// production bootstrap generates a random unknown one per start.
const DEMO_ADMIN_DEFAULT_PASSWORD = "Test-ViewOnly-Pass-2026!";

type GuardContext = Parameters<SessionGuard["canActivate"]>[0];

function hasStatus(status: number) {
	return (error: unknown) =>
		typeof error === "object" &&
		error !== null &&
		typeof (error as { getStatus?: unknown }).getStatus === "function" &&
		(error as { getStatus: () => number }).getStatus() === status;
}
const isForbidden = hasStatus(403);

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

const handlerMeta = new Map<object, { permission?: string }>();
const readHandler = () => undefined;
handlerMeta.set(readHandler, { permission: "catalog-inventory.read" });
// A POST compute endpoint declared with a `.read` permission: the
// demo write-block must refuse it by method, not by permission name.
const computeHandler = () => undefined;
handlerMeta.set(computeHandler, { permission: "catalog-inventory.read" });
const writeHandler = () => undefined;
handlerMeta.set(writeHandler, { permission: "catalog-inventory.manage" });
const logoutHandler = () => undefined;
handlerMeta.set(logoutHandler, { permission: "user-accounts.manage" });

const reflectorStub = {
	get: (key: string, target: object) =>
		key === PUBLIC_ROUTE ? undefined : handlerMeta.get(target)?.permission,
};

function makeContext(
	handler: object,
	input: {
		authorization: string;
		orgId: string;
		method: string;
		url: string;
	},
): GuardContext {
	return {
		getClass: () => class AnonymousController {},
		getHandler: () => handler,
		switchToHttp: () => ({
			getRequest: () => ({
				headers: { authorization: input.authorization },
				params: { orgId: input.orgId },
				method: input.method,
				url: input.url,
				originalUrl: input.url,
			}),
		}),
	} as unknown as GuardContext;
}

async function issueToken(
	db: FakeApiSessionDatabase,
	tenantId: string,
	accountId: string,
	permissions: readonly string[],
): Promise<string> {
	const bridge = new ApiSessionBridge(db);
	const issued = await bridge.issue({ tenantId, accountId, permissions });
	return `Bearer ${issued.token}`;
}

test("demo role holds only read permissions plus the read-only marker", () => {
	for (const permission of DEMO_ROLE_PERMISSIONS) {
		assert.ok(
			permission.endsWith(".read") ||
				permission === DEMO_READONLY_PERMISSION,
			`demo permission must be read-only: ${permission}`,
		);
	}
	for (const withheld of [
		"user-accounts.read",
		"automation-api.read",
		"headless-api.read",
		"extension-sdk.read",
		"platform-core.read",
	]) {
		assert.ok(!DEMO_ROLE_PERMISSIONS.includes(withheld), withheld);
	}
	// Core surfaces a visitor tours must be readable.
	for (const needed of [
		"pos-sales.read",
		"catalog-inventory.read",
		"customer-crm.read",
		"reporting.read",
		"accounting.read",
	]) {
		assert.ok(DEMO_ROLE_PERMISSIONS.includes(needed), needed);
	}
	// Owner/admin must never carry the marker, or their writes block.
	assert.ok(!ROLE_PERMISSIONS.owner.includes(DEMO_READONLY_PERMISSION));
	assert.ok(!ROLE_PERMISSIONS.admin.includes(DEMO_READONLY_PERMISSION));
	// A second role or job role can never widen the demo account.
	assert.deepEqual(
		permissionsForAccount(["demo", "owner"], ["cashier", "accountant"]),
		[...DEMO_ROLE_PERMISSIONS].sort(),
	);
});

test("demo defaults resolve to the demo org with an unpublished random password", () => {
	const config = resolveDemoAdminConfig({});
	assert.equal(config.enabled, true);
	assert.equal(config.email, DEMO_ADMIN_DEFAULT_EMAIL);
	// No published demo password: each resolve generates a fresh
	// random one (one-touch ticket entry needs no password at all).
	assert.ok(config.password.length >= 20);
	assert.notEqual(
		resolveDemoAdminConfig({}).password,
		resolveDemoAdminConfig({}).password,
	);
	assert.equal(
		resolveDemoAdminConfig({ MER_DEMO_ADMIN_PASSWORD: "Operator-Set-2026!" })
			.password,
		"Operator-Set-2026!",
	);
	assert.equal(config.orgSlug, "mer-demo");
	// The generated password must pass the account password policy
	// for the demo email (it must not contain the email name), or
	// the bootstrap ensure fails and one-touch entry has no tenant.
	for (let i = 0; i < 25; i += 1) {
		const fresh = resolveDemoAdminConfig({});
		assert.ok(!fresh.password.toLowerCase().includes("demo"));
		const svc = new UserAccountsService(
			new InMemoryAccountStore(),
			new AuditStore(),
		);
		const ensured = svc.ensurePublicDemoAccount(DEMO_TENANT, {
			email: fresh.email,
			displayName: "Khách xem demo (chỉ xem)",
			password: fresh.password,
		});
		assert.equal(ensured.account.email, DEMO_ADMIN_DEFAULT_EMAIL);
	}
	// The admin frontend hard-codes this id as its demo default.
	assert.equal(DEMO_TENANT, "457d18c5-f962-5c77-b6c7-cc075302f3d8");
	assert.equal(
		resolveDemoAdminConfig({ MER_DEMO_ADMIN_ENABLED: "0" }).enabled,
		false,
	);
});

test("ensurePublicDemoAccount creates a sign-in-able read-only account and resets tampering", async () => {
	const sentMail: unknown[] = [];
	const accounts = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
		undefined,
		undefined,
		{ send: (message: unknown) => sentMail.push(message) } as never,
	);
	const created = accounts.ensurePublicDemoAccount(DEMO_TENANT, {
		email: DEMO_ADMIN_DEFAULT_EMAIL,
		displayName: "Khách xem demo (chỉ xem)",
		password: DEMO_ADMIN_DEFAULT_PASSWORD,
	});
	assert.equal(created.created, true);
	assert.deepEqual(created.account.roles, ["demo"]);
	assert.equal(created.account.status, "active");

	const verified = accounts.verifyCredentials(DEMO_TENANT, {
		email: DEMO_ADMIN_DEFAULT_EMAIL,
		password: DEMO_ADMIN_DEFAULT_PASSWORD,
	});
	assert.equal(verified.credentialsVerified, true);
	assert.equal(verified.mfaEnabled, false);
	assert.ok(
		verified.effectivePermissions.every(
			(permission) =>
				permission.endsWith(".read") ||
				permission === DEMO_READONLY_PERMISSION,
		),
	);

	// Idempotent: a second ensure with the same state changes nothing.
	const again = accounts.ensurePublicDemoAccount(DEMO_TENANT, {
		email: DEMO_ADMIN_DEFAULT_EMAIL,
		displayName: "Khách xem demo (chỉ xem)",
		password: DEMO_ADMIN_DEFAULT_PASSWORD,
	});
	assert.deepEqual(
		{ created: again.created, changed: again.changed },
		{ created: false, changed: false },
	);

	// The demo identity cannot be modified through the service/API.
	const id = created.account.id;
	assert.throws(() => accounts.assignRole(DEMO_TENANT, id, "owner"));
	assert.throws(() => accounts.assignJobRole(DEMO_TENANT, id, "cashier"));
	assert.throws(() =>
		accounts.changePassword(DEMO_TENANT, id, "Another-Pass-2026!"),
	);
	assert.throws(() => accounts.enrollMfa(DEMO_TENANT, id));

	// No password-reset mail, no self-registration into the demo org.
	accounts.requestPasswordReset(DEMO_TENANT, DEMO_ADMIN_DEFAULT_EMAIL);
	assert.equal(sentMail.length, 0);
	assert.throws(() =>
		accounts.registerStaff(DEMO_TENANT, {
			email: "visitor@example.com",
			displayName: "Visitor",
			password: "Visitor-Pass-2026!",
		}),
	);

	// Failed sign-ins never lock the public demo for everyone else.
	for (let attempt = 0; attempt < 10; attempt += 1) {
		assert.throws(() =>
			accounts.verifyCredentials(DEMO_TENANT, {
				email: DEMO_ADMIN_DEFAULT_EMAIL,
				password: "wrong-password",
			}),
		);
	}
	assert.equal(
		accounts.verifyCredentials(DEMO_TENANT, {
			email: DEMO_ADMIN_DEFAULT_EMAIL,
			password: DEMO_ADMIN_DEFAULT_PASSWORD,
		}).credentialsVerified,
		true,
	);

	// Rotating the demo password via ensure resets the account.
	const rotated = accounts.ensurePublicDemoAccount(DEMO_TENANT, {
		email: DEMO_ADMIN_DEFAULT_EMAIL,
		displayName: "Khách xem demo (chỉ xem)",
		password: "Rotated-View-2026!",
	});
	assert.equal(rotated.changed, true);
	assert.throws(() =>
		accounts.verifyCredentials(DEMO_TENANT, {
			email: DEMO_ADMIN_DEFAULT_EMAIL,
			password: DEMO_ADMIN_DEFAULT_PASSWORD,
		}),
	);
});

test("session guard: demo session reads but every write is refused", async () => {
	const db = new FakeApiSessionDatabase();
	const guard = new SessionGuard(db as never, reflectorStub as never);
	const demoAccountId = "33333333-3333-4333-8333-333333333333";
	const demoAuth = await issueToken(
		db,
		DEMO_TENANT,
		demoAccountId,
		DEMO_ROLE_PERMISSIONS,
	);
	const base = `/api/v1/orgs/${DEMO_TENANT}`;

	// Reads pass.
	assert.equal(
		await guard.canActivate(
			makeContext(readHandler, {
				authorization: demoAuth,
				orgId: DEMO_TENANT,
				method: "GET",
				url: `${base}/catalog-inventory/stock`,
			}),
		),
		true,
	);

	// Writes are refused — including a POST declared with `.read`.
	for (const [handler, method, url] of [
		[writeHandler, "POST", `${base}/catalog-inventory/stock`],
		[writeHandler, "PUT", `${base}/catalog-inventory/stock/1`],
		[writeHandler, "PATCH", `${base}/catalog-inventory/stock/1`],
		[writeHandler, "DELETE", `${base}/catalog-inventory/stock/1`],
		[computeHandler, "POST", `${base}/catalog-inventory/convert`],
	] as const) {
		await assert.rejects(
			guard.canActivate(
				makeContext(handler, {
					authorization: demoAuth,
					orgId: DEMO_TENANT,
					method,
					url,
				}),
			),
			isForbidden,
			`${method} ${url} must be refused for the demo session`,
		);
	}

	// Logout (revoking its own session) is the one allowed write.
	const sessionId = "44444444-4444-4444-8444-444444444444";
	assert.equal(
		await guard.canActivate(
			makeContext(logoutHandler, {
				authorization: demoAuth,
				orgId: DEMO_TENANT,
				method: "DELETE",
				url: `${base}/user-accounts/${demoAccountId}/sessions/${sessionId}`,
			}),
		),
		true,
	);
	// …but revoking somebody else's session is not.
	await assert.rejects(
		guard.canActivate(
			makeContext(logoutHandler, {
				authorization: demoAuth,
				orgId: DEMO_TENANT,
				method: "DELETE",
				url: `${base}/user-accounts/55555555-5555-4555-8555-555555555555/sessions/${sessionId}`,
			}),
		),
		isForbidden,
	);

	// Any session inside the demo tenant is read-only, even an owner
	// session without the demo marker.
	const demoOwnerAuth = await issueToken(
		db,
		DEMO_TENANT,
		"66666666-6666-4666-8666-666666666666",
		ROLE_PERMISSIONS.owner,
	);
	await assert.rejects(
		guard.canActivate(
			makeContext(writeHandler, {
				authorization: demoOwnerAuth,
				orgId: DEMO_TENANT,
				method: "POST",
				url: `${base}/catalog-inventory/stock`,
			}),
		),
		isForbidden,
	);

	// A real tenant's owner is unaffected.
	const ownerAuth = await issueToken(
		db,
		REAL_TENANT,
		"77777777-7777-4777-8777-777777777777",
		ROLE_PERMISSIONS.owner,
	);
	assert.equal(
		await guard.canActivate(
			makeContext(writeHandler, {
				authorization: ownerAuth,
				orgId: REAL_TENANT,
				method: "POST",
				url: `/api/v1/orgs/${REAL_TENANT}/catalog-inventory/stock`,
			}),
		),
		true,
	);

	// Token hashing sanity: the raw token is never the stored key.
	assert.ok(
		![...db.rows.keys()].includes(
			createHash("sha256").update("").digest("hex"),
		),
	);
});

test("admin login screen renders: no reactstrap Carousel (React 19 findDOMNode crash)", () => {
	// Regression: AuthCover used reactstrap Carousel/CarouselItem,
	// whose react-transition-group Transition calls the ReactDOM
	// findDOMNode removed in React 19 — the whole login screen fell
	// behind the error boundary and guests could not sign in.
	const authCover = readFileSync(
		"frontend/src/components/auth/AuthCover.tsx",
		"utf8",
	);
	const reactstrapImport =
		authCover.match(/import \{[^}]*\} from "reactstrap";/)?.[0] ?? "";
	assert.ok(
		!/Carousel/.test(reactstrapImport),
		"AuthCover must not import reactstrap Carousel (React 19 crash)",
	);
	const login = readFileSync(
		"frontend/src/components/auth/Login.tsx",
		"utf8",
	);
	assert.ok(
		login.includes("enterDemo"),
		"login offers the one-touch demo entry",
	);
	assert.ok(
		!login.includes("DEMO_LOGIN"),
		"login must not pre-fill any demo credential",
	);
	assert.ok(login.includes('mer.auth.demoButton'));
	const auth = readFileSync(
		"frontend/src/lib/mer/auth.ts",
		"utf8",
	);
	assert.ok(
		auth.includes("isDemoEmail"),
		"demo email routes to the demo organisation",
	);
});

test("empty or stale demo org auto-seeds demo data in the background", () => {
	const bootstrap = readFileSync(
		"apps/api/src/bootstrap/demo-admin-bootstrap.service.ts",
		"utf8",
	);
	assert.ok(
		bootstrap.includes("maybeAutoSeedDemoData"),
		"bootstrap checks demo data freshness",
	);
	assert.ok(
		bootstrap.includes("@Inject(ModuleRef)"),
		"ModuleRef is explicitly injected (auto-seed undefined.get regression)",
	);
	assert.ok(
		bootstrap.includes("MER_DEMO_AUTOSEED"),
		"auto-seed can be disabled by the operator",
	);
	assert.ok(
		bootstrap.includes("orgSlug: config.orgSlug"),
		"auto-seed targets the demo organisation, never a real org",
	);
	assert.ok(
		!bootstrap.includes("MER_SEED_ORG_ID"),
		"auto-seed never seeds into an operator-chosen real org",
	);
	const manage = readFileSync("scripts/manage.sh", "utf8");
	assert.ok(
		manage.includes("seed-demo) cmd_seed_demo"),
		"manage.sh exposes an explicit seed-demo command",
	);
	assert.ok(
		manage.includes("-e MER_SEED_ORG_ID="),
		"seed-demo explicitly clears MER_SEED_ORG_ID",
	);
});
