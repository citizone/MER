import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import {
	TenantStatusRegistry,
	assertTenantActive,
} from "../../packages/backend-platform/src/tenant";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import type { PlatformActor } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";

const ADMIN: PlatformActor = {
	actorId: "platform-operator-1",
	permissions: ["platform.tenants.read", "platform.tenants.manage"],
};
const READONLY: PlatformActor = {
	actorId: "platform-auditor-1",
	permissions: ["platform.tenants.read"],
};
const TENANT_USER: PlatformActor = {
	actorId: "tenant-user-1",
	permissions: ["user-accounts.read", "user-accounts.manage"],
};

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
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

function provisionInput(requestKey: string, slug = "cua-hang-abc") {
	return {
		name: "Cua hang ABC",
		slug,
		ownerEmail: "owner@abc.example",
		ownerName: "Owner ABC",
		requestKey,
	};
}

test("CORE-01: provisioning creates the tenant, seeds branding, and the owner can sign in", () => {
	const s = makeStack();
	const result = s.platform.provisionTenant(
		ADMIN,
		provisionInput("b12-provision-key-0001"),
	);
	assert.equal(result.replayed, false);
	assert.equal(result.tenant.status, "active");
	assert.equal(result.tenant.slug, "cua-hang-abc");
	assert.equal(result.tenant.packageTier, "starter");
	assert.ok(result.initialCredentials);
	assert.equal(result.initialCredentials.email, "owner@abc.example");
	assert.ok(result.initialCredentials.password.length >= 10);
	// The generated credentials work through the USR-09 sign-in check,
	// and the first owner carries the owner role (MFA enrolment optional).
	const verified = s.accounts.verifyCredentials(result.tenant.id, {
		email: "owner@abc.example",
		password: result.initialCredentials.password,
	});
	assert.equal(verified.credentialsVerified, true);
	assert.deepEqual(verified.roles, ["owner"]);
	assert.equal(verified.mfaRequired, false);
	// Seeded default branding/settings are readable from both sides.
	const branding = s.platform.getBranding(ADMIN, result.tenant.id);
	assert.equal(branding.appName, "Cua hang ABC");
	assert.equal(branding.primaryColor, "#6F4E37");
	assert.equal(branding.timezone, "Asia/Ho_Chi_Minh");
	assert.equal(branding.locale, "vi-VN");
	assert.equal(branding.version, 1);
	assert.equal(
		s.platform.getTenantBranding(result.tenant.id).appName,
		"Cua hang ABC",
	);
	// Audit + outbox carry the provisioning, keyed to the new tenant.
	const audits = s.audit.query(result.tenant.id, {
		action: "platform.tenant-provisioned",
	});
	assert.equal(audits.total, 1);
	const events = s.outbox.list(result.tenant.id, {
		type: "platform.tenant-provisioned",
	});
	assert.equal(events.length, 1);
	assert.equal(
		(events[0]?.envelope.payload as { slug?: string }).slug,
		"cua-hang-abc",
	);
	// The tenancy layer treats the new tenant as active.
	assert.equal(s.statusRegistry.getStatus(result.tenant.id), "active");
	assert.doesNotThrow(() =>
		assertTenantActive(result.tenant.id, s.statusRegistry),
	);
});

test("CORE-01: replaying a provisioning request key returns the same tenant, never a second one", () => {
	const s = makeStack();
	const first = s.platform.provisionTenant(
		ADMIN,
		provisionInput("b12-provision-key-0002"),
	);
	const replay = s.platform.provisionTenant(ADMIN, {
		...provisionInput("b12-provision-key-0002", "slug-khac"),
		name: "Ten khac",
	});
	assert.equal(replay.replayed, true);
	assert.equal(replay.tenant.id, first.tenant.id);
	assert.equal(replay.tenant.slug, "cua-hang-abc");
	// The one-time credentials are not — and cannot be — re-issued.
	assert.equal(replay.initialCredentials, undefined);
	assert.equal(s.platform.listTenants(ADMIN).total, 1);
	assert.equal(s.accounts.listAccountsPage(first.tenant.id, {}, {}).total, 1);
});

test("CORE-01: a taken slug and malformed input are refused", () => {
	const s = makeStack();
	s.platform.provisionTenant(ADMIN, provisionInput("b12-provision-key-0003"));
	throwsCode(
		() =>
			s.platform.provisionTenant(
				ADMIN,
				provisionInput("b12-provision-key-0004"),
			),
		"TENANT_SLUG_TAKEN",
	);
	throwsCode(
		() =>
			s.platform.provisionTenant(
				ADMIN,
				provisionInput("b12-provision-key-0005", "Bad Slug!"),
			),
		"INVALID_TENANT_SLUG",
	);
	assert.throws(
		() => s.platform.provisionTenant(ADMIN, provisionInput("short")),
		/Idempotency-Key/,
	);
	assert.equal(s.platform.listTenants(ADMIN).total, 1);
});

test("CORE-01: suspension blocks the tenant at the tenancy layer; activation restores it", () => {
	const s = makeStack();
	const { tenant } = s.platform.provisionTenant(
		ADMIN,
		provisionInput("b12-provision-key-0006", "beta-shop"),
	);
	assert.doesNotThrow(() => assertTenantActive(tenant.id, s.statusRegistry));
	const suspended = s.platform.suspendTenant(ADMIN, tenant.id);
	assert.equal(suspended.status, "suspended");
	assert.equal(s.statusRegistry.isSuspended(tenant.id), true);
	assert.throws(
		() => assertTenantActive(tenant.id, s.statusRegistry),
		(error: unknown) =>
			error instanceof ApiError &&
			error.code === "TENANT_SUSPENDED" &&
			error.status === 403,
	);
	// Suspending twice is a no-op: still one audit entry.
	s.platform.suspendTenant(ADMIN, tenant.id);
	assert.equal(
		s.audit.query(tenant.id, { action: "platform.tenant-suspended" }).total,
		1,
	);
	const activated = s.platform.activateTenant(ADMIN, tenant.id);
	assert.equal(activated.status, "active");
	assert.doesNotThrow(() => assertTenantActive(tenant.id, s.statusRegistry));
	assert.equal(
		s.audit.query(tenant.id, { action: "platform.tenant-activated" }).total,
		1,
	);
});

test("CORE-06: branding validates hex and URL, normalizes, versions and emits the change event", () => {
	const s = makeStack();
	const { tenant } = s.platform.provisionTenant(
		ADMIN,
		provisionInput("b12-provision-key-0007", "gamma-shop"),
	);
	throwsCode(
		() =>
			s.platform.updateBranding(ADMIN, tenant.id, {
				primaryColor: "#12",
			}),
		"INVALID_COLOR",
	);
	throwsCode(
		() =>
			s.platform.updateBranding(ADMIN, tenant.id, {
				accentColor: "red",
			}),
		"INVALID_COLOR",
	);
	throwsCode(
		() =>
			s.platform.updateBranding(ADMIN, tenant.id, {
				logoUrl: "not-a-url",
			}),
		"INVALID_LOGO_URL",
	);
	throwsCode(
		() =>
			s.platform.updateBranding(ADMIN, tenant.id, {
				logoUrl: "ftp://cdn.example.com/logo.png",
			}),
		"INVALID_LOGO_URL",
	);
	throwsCode(
		() =>
			s.platform.updateBranding(ADMIN, tenant.id, {
				timezone: "Mars/Olympus_Mons",
			}),
		"INVALID_TIMEZONE",
	);
	const updated = s.platform.updateBranding(ADMIN, tenant.id, {
		appName: "Gamma Store",
		logoUrl: "https://cdn.example.com/logo.png",
		primaryColor: "#abc",
	});
	assert.equal(updated.appName, "Gamma Store");
	assert.equal(updated.primaryColor, "#AABBCC");
	assert.equal(updated.logoUrl, "https://cdn.example.com/logo.png");
	assert.equal(updated.version, 2);
	// A PUT that changes nothing is a no-op: no bump, no second event.
	const noop = s.platform.updateBranding(ADMIN, tenant.id, {
		appName: "Gamma Store",
	});
	assert.equal(noop.version, 2);
	const events = s.outbox.list(tenant.id, {
		type: "platform.tenant-branding-changed",
	});
	assert.equal(events.length, 1);
	const payload = events[0]?.envelope.payload as {
		version?: number;
		changedFields?: string[];
	};
	assert.equal(payload.version, 2);
	assert.deepEqual([...(payload.changedFields ?? [])].sort(), [
		"appName",
		"logoUrl",
		"primaryColor",
	]);
	assert.equal(
		s.audit.query(tenant.id, { action: "platform.branding-updated" }).total,
		1,
	);
	// The tenant-facing read sees the same record.
	const tenantView = s.platform.getTenantBranding(tenant.id);
	assert.equal(tenantView.version, 2);
	assert.equal(tenantView.primaryColor, "#AABBCC");
});

test("CORE-01/06: a caller without platform permissions is refused on every platform operation", () => {
	const s = makeStack();
	const { tenant } = s.platform.provisionTenant(
		ADMIN,
		provisionInput("b12-provision-key-0008", "delta-shop"),
	);
	const attempts: (() => unknown)[] = [
		() =>
			s.platform.provisionTenant(
				TENANT_USER,
				provisionInput("b12-provision-key-0009", "epsilon-shop"),
			),
		() => s.platform.listTenants(TENANT_USER),
		() => s.platform.getTenant(TENANT_USER, tenant.id),
		() => s.platform.suspendTenant(TENANT_USER, tenant.id),
		() => s.platform.activateTenant(TENANT_USER, tenant.id),
		() => s.platform.getBranding(TENANT_USER, tenant.id),
		() =>
			s.platform.updateBranding(TENANT_USER, tenant.id, {
				appName: "Hijacked",
			}),
	];
	for (const attempt of attempts) throwsCode(attempt, "PERMISSION_DENIED");
	// A read-only platform auditor may look but never mutate.
	assert.equal(s.platform.listTenants(READONLY).total, 1);
	assert.equal(s.platform.getTenant(READONLY, tenant.id).slug, "delta-shop");
	throwsCode(
		() => s.platform.suspendTenant(READONLY, tenant.id),
		"PERMISSION_DENIED",
	);
	throwsCode(
		() =>
			s.platform.updateBranding(READONLY, tenant.id, {
				appName: "Hijacked",
			}),
		"PERMISSION_DENIED",
	);
	// Nothing was mutated by any refused call.
	assert.equal(s.platform.getTenant(ADMIN, tenant.id).status, "active");
	assert.equal(
		s.platform.getBranding(ADMIN, tenant.id).appName,
		"Cua hang ABC",
	);
});
