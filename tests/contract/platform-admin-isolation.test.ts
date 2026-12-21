import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import {
	TenantStatusRegistry,
	assertTenantActive,
} from "../../packages/backend-platform/src/tenant";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import type {
	PlatformActor,
	ProvisionTenantResult,
} from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";

/**
 * PADM-NC04: dedicated cross-tenant isolation evidence for the
 * platform-admin surfaces (CORE-01/06). Two tenants, A and B, are
 * provisioned side by side; every test then drives B's data with
 * A's context — a tenant insider's permission set, which by design
 * carries no `platform.*` permission — or through the tenant-facing
 * branding read, and asserts the refusal shape (ApiError code AND
 * HTTP status) plus the absence of any mutation or data bleed.
 * The HTTP session guard's org-match for org-scoped routes is the
 * other half of the boundary (apps/api session.guard.ts); these
 * tests pin the service/data half it delegates to.
 */

const ADMIN: PlatformActor = {
	actorId: "platform-operator-1",
	permissions: ["platform.tenants.read", "platform.tenants.manage"],
};
const AUDITOR: PlatformActor = {
	actorId: "platform-auditor-1",
	permissions: ["platform.tenants.read"],
};
const NOBODY: PlatformActor = { actorId: "no-permissions", permissions: [] };

/**
 * The most privileged caller a tenant can produce: its own owner
 * account, carrying tenant permissions only. Tenant roles never
 * include the `platform.*` family — that gap is the isolation
 * boundary these tests exercise.
 */
function tenantInsider(ownerAccountId: string): PlatformActor {
	return {
		actorId: ownerAccountId,
		permissions: ["user-accounts.read", "user-accounts.manage"],
	};
}

function throwsApi(fn: () => unknown, code: string, status: number): ApiError {
	let caught: unknown;
	try {
		fn();
	} catch (error) {
		caught = error;
	}
	assert.ok(
		caught instanceof ApiError,
		`expected ApiError ${code}, got ${String(caught)}`,
	);
	assert.equal(caught.code, code);
	assert.equal(caught.status, status);
	return caught;
}

function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounts = new UserAccountsService(new InMemoryAccountStore(), audit);
	const statusRegistry = new TenantStatusRegistry();
	const platform = new PlatformAdminService(
		new InMemoryPlatformTenantStore(),
		accounts,
		{ audit, outbox, statusRegistry },
	);
	return { audit, outbox, accounts, statusRegistry, platform };
}

interface TenantPair {
	a: ProvisionTenantResult;
	b: ProvisionTenantResult;
}

/**
 * Provisions tenants A and B and gives each a distinctive branding
 * (marker app names, colours, a B-only logo URL) so any cross-tenant
 * bleed is visible as a wrong value, not just a wrong record count.
 */
function makePair(s: ReturnType<typeof makeStack>): TenantPair {
	const a = s.platform.provisionTenant(ADMIN, {
		name: "Alpha Shop",
		slug: "alpha-shop",
		ownerEmail: "owner@alpha.example",
		ownerName: "Owner Alpha",
		requestKey: "iso-provision-key-a001",
	});
	const b = s.platform.provisionTenant(ADMIN, {
		name: "Beta Shop",
		slug: "beta-shop",
		ownerEmail: "owner@beta.example",
		ownerName: "Owner Beta",
		requestKey: "iso-provision-key-b001",
	});
	s.platform.updateBranding(ADMIN, a.tenant.id, {
		appName: "Alpha A-Only",
		primaryColor: "#445566",
	});
	s.platform.updateBranding(ADMIN, b.tenant.id, {
		appName: "Beta B-Only",
		primaryColor: "#112233",
		logoUrl: "https://cdn.beta.example/logo.png",
	});
	return { a, b };
}

test("isolation: the tenant-facing branding read serves only the org named in the route", () => {
	const s = makeStack();
	const { a, b } = makePair(s);
	// A's own org read returns A's record and nothing of B's.
	const aView = s.platform.getTenantBranding(a.tenant.id);
	assert.equal(aView.tenantId, a.tenant.id);
	assert.equal(aView.appName, "Alpha A-Only");
	assert.equal(aView.primaryColor, "#445566");
	assert.equal(aView.logoUrl, undefined);
	assert.notEqual(aView.appName, "Beta B-Only");
	assert.notEqual(aView.primaryColor, "#112233");
	// B's org read returns B's record: resolution is per-org, not a
	// fixed or first-found record.
	const bView = s.platform.getTenantBranding(b.tenant.id);
	assert.equal(bView.tenantId, b.tenant.id);
	assert.equal(bView.appName, "Beta B-Only");
	assert.equal(bView.primaryColor, "#112233");
	assert.equal(bView.logoUrl, "https://cdn.beta.example/logo.png");
	// BUGFIX-2112: an org never provisioned as a platform tenant
	// (owner/demo orgs) gets MER defaults instead of a 404 on every
	// admin shell load — defaults only, no other tenant's record.
	const unknownId = randomUUID();
	const unknown = s.platform.getTenantBranding(unknownId);
	assert.equal(unknown.tenantId, unknownId);
	assert.equal(unknown.appName, "MER");
	assert.equal(unknown.version, 0);
	assert.notEqual(unknown.appName, "Alpha A-Only");
	assert.notEqual(unknown.appName, "Beta B-Only");
	// A later write on B leaves A's tenant-facing view byte-identical.
	s.platform.updateBranding(ADMIN, b.tenant.id, {
		appName: "Beta Renamed",
	});
	assert.deepEqual(s.platform.getTenantBranding(a.tenant.id), aView);
	assert.equal(
		s.platform.getTenantBranding(b.tenant.id).appName,
		"Beta Renamed",
	);
});

test("isolation: branding writes on tenant B are refused for tenant-scoped and read-only callers; B is untouched", () => {
	const s = makeStack();
	const { a, b } = makePair(s);
	const before = s.platform.getBranding(ADMIN, b.tenant.id);
	const attackers = [tenantInsider(a.adminAccount.id), AUDITOR, NOBODY];
	for (const attacker of attackers) {
		throwsApi(
			() =>
				s.platform.updateBranding(attacker, b.tenant.id, {
					appName: "Hijacked B",
					primaryColor: "#000000",
				}),
			"PERMISSION_DENIED",
			403,
		);
	}
	// B's branding is exactly as the operator left it: same version,
	// same fields, and no extra change event or audit entry.
	assert.deepEqual(s.platform.getBranding(ADMIN, b.tenant.id), before);
	assert.equal(
		s.outbox.list(b.tenant.id, {
			type: "platform.tenant-branding-changed",
		}).length,
		1,
	);
	assert.equal(
		s.audit.query(b.tenant.id, { action: "platform.branding-updated" })
			.total,
		1,
	);
});

test("isolation: tenant reads are refused for tenant-scoped callers and leak nothing in errors", () => {
	const s = makeStack();
	const { a, b } = makePair(s);
	const insider = tenantInsider(a.adminAccount.id);
	const attempts: (() => unknown)[] = [
		() => s.platform.getTenant(insider, b.tenant.id),
		() => s.platform.listTenants(insider),
		() => s.platform.getBranding(insider, b.tenant.id),
		() => s.platform.getTenant(NOBODY, b.tenant.id),
		() => s.platform.listTenants(NOBODY),
		() => s.platform.getBranding(NOBODY, b.tenant.id),
	];
	for (const attempt of attempts)
		throwsApi(attempt, "PERMISSION_DENIED", 403);
	// The refusal itself carries none of B's data: no slug, no name,
	// no owner email in the error surface.
	const error = throwsApi(
		() => s.platform.getTenant(insider, b.tenant.id),
		"PERMISSION_DENIED",
		403,
	);
	assert.ok(!error.message.includes("beta-shop"));
	assert.ok(!error.message.includes("Beta Shop"));
	assert.ok(!error.message.includes("owner@beta.example"));
	// Positive control: the record exists and the operator reads it —
	// the refusals above are about the caller, not missing data.
	assert.equal(s.platform.getTenant(ADMIN, b.tenant.id).slug, "beta-shop");
});

test("isolation: suspend/activate on tenant B are refused for tenant callers; B stays active", () => {
	const s = makeStack();
	const { a, b } = makePair(s);
	const insider = tenantInsider(a.adminAccount.id);
	const attempts: (() => unknown)[] = [
		() => s.platform.suspendTenant(insider, b.tenant.id),
		() => s.platform.activateTenant(insider, b.tenant.id),
		() => s.platform.suspendTenant(AUDITOR, b.tenant.id),
		() => s.platform.activateTenant(NOBODY, b.tenant.id),
	];
	for (const attempt of attempts)
		throwsApi(attempt, "PERMISSION_DENIED", 403);
	// B's lifecycle never moved: store, registry and audit agree.
	assert.equal(s.platform.getTenant(ADMIN, b.tenant.id).status, "active");
	assert.equal(s.statusRegistry.isSuspended(b.tenant.id), false);
	assert.doesNotThrow(() =>
		assertTenantActive(b.tenant.id, s.statusRegistry),
	);
	assert.equal(
		s.audit.query(b.tenant.id, { action: "platform.tenant-suspended" })
			.total,
		0,
	);
	assert.equal(
		s.audit.query(b.tenant.id, { action: "platform.tenant-activated" })
			.total,
		0,
	);
});

test("isolation: account list surfaces in tenant A's scope never surface tenant B", () => {
	const s = makeStack();
	const { a, b } = makePair(s);
	// A's account list contains exactly A's owner — B's owner, though
	// present in the same store, is filtered out by the tenant scope.
	const pageA = s.accounts.listAccountsPage(
		a.tenant.id,
		{},
		{ pageSize: 50 },
	);
	assert.equal(pageA.total, 1);
	assert.equal(pageA.items[0]?.tenantId, a.tenant.id);
	assert.equal(pageA.items[0]?.email, "owner@alpha.example");
	assert.ok(
		pageA.items.every(
			(item) =>
				item.tenantId === a.tenant.id &&
				item.id !== b.adminAccount.id &&
				item.email !== "owner@beta.example",
		),
	);
	// Symmetrically, B's scope holds only B's owner.
	const pageB = s.accounts.listAccountsPage(
		b.tenant.id,
		{},
		{ pageSize: 50 },
	);
	assert.equal(pageB.total, 1);
	assert.equal(pageB.items[0]?.tenantId, b.tenant.id);
	// B's owner account id does not resolve inside A's scope: the
	// same 404 as a missing account, so existence is not leaked.
	throwsApi(
		() => s.accounts.getAccount(a.tenant.id, b.adminAccount.id),
		"NOT_FOUND",
		404,
	);
	// Positive control: the same id resolves inside B's own scope.
	assert.equal(
		s.accounts.getAccount(b.tenant.id, b.adminAccount.id).email,
		"owner@beta.example",
	);
});
