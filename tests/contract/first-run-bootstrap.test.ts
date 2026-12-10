import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { TenantStatusRegistry } from "../../packages/backend-platform/src/tenant";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import type { PlatformActor } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { FirstRunBootstrapService } from "../../apps/api/src/bootstrap/first-run-bootstrap.service";

const ADMIN: PlatformActor = {
	actorId: "platform-operator-1",
	permissions: ["platform.tenants.read", "platform.tenants.manage"],
};

const BOOTSTRAP_KEYS = [
	"BOOTSTRAP_ORG_NAME",
	"BOOTSTRAP_ORG_SLUG",
	"BOOTSTRAP_ADMIN_NAME",
	"BOOTSTRAP_ADMIN_EMAIL",
	"BOOTSTRAP_ADMIN_PASSWORD",
	"BOOTSTRAP_PACKAGE_TIER",
] as const;

const FULL_ENV: Record<string, string> = {
	BOOTSTRAP_ORG_NAME: "Cửa hàng MER",
	BOOTSTRAP_ADMIN_EMAIL: "owner@mer.example",
	BOOTSTRAP_ADMIN_PASSWORD: "Bootstrap#2026",
};

function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const tenantStore = new InMemoryPlatformTenantStore();
	const accounts = new UserAccountsService(new InMemoryAccountStore(), audit);
	const platform = new PlatformAdminService(tenantStore, accounts, {
		audit,
		outbox,
		statusRegistry: new TenantStatusRegistry(),
	});
	const bootstrap = new FirstRunBootstrapService(
		platform,
		accounts,
		tenantStore,
	);
	const logLines: string[] = [];
	const capture = {
		log: (message: unknown) => logLines.push(String(message)),
		error: (message: unknown) => logLines.push(String(message)),
		warn: (message: unknown) => logLines.push(String(message)),
	};
	(bootstrap as unknown as { logger: unknown }).logger = capture;
	return { accounts, platform, tenantStore, bootstrap, logLines };
}

function withEnv(
	values: Record<string, string>,
	run: () => void,
): void {
	const saved = new Map<string, string | undefined>();
	for (const key of BOOTSTRAP_KEYS) {
		saved.set(key, process.env[key]);
		const value = values[key];
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	try {
		run();
	} finally {
		for (const key of BOOTSTRAP_KEYS) {
			const value = saved.get(key);
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
}

test("bootstrap: creates the first org and owner; the env password signs in (USR-09)", () => {
	const s = makeStack();
	withEnv(FULL_ENV, () => s.bootstrap.onApplicationBootstrap());
	const tenants = s.tenantStore.listTenants();
	assert.equal(tenants.length, 1);
	const tenant = tenants[0];
	assert.ok(tenant);
	assert.equal(tenant.slug, "cua-hang-mer");
	assert.equal(tenant.status, "active");
	assert.equal(tenant.ownerEmail, "owner@mer.example");
	assert.match(
		tenant.id,
		/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
	);
	// The operator-chosen password — not the generated one — is the
	// credential that verifies, and the owner carries the owner role.
	const verified = s.accounts.verifyCredentials(tenant.id, {
		email: "owner@mer.example",
		password: "Bootstrap#2026",
	});
	assert.equal(verified.credentialsVerified, true);
	assert.deepEqual(verified.roles, ["owner"]);
	assert.equal(verified.mfaRequired, false);
	// Output carries the org id and the admin email — never a password.
	const output = s.logLines.join("\n");
	assert.ok(output.includes(tenant.id));
	assert.ok(output.includes("owner@mer.example"));
	assert.ok(!output.includes("Bootstrap#2026"));
});

test("bootstrap: a fresh process reproduces the same org id (restart stability)", () => {
	const first = makeStack();
	withEnv(FULL_ENV, () => first.bootstrap.onApplicationBootstrap());
	const second = makeStack();
	withEnv(FULL_ENV, () => second.bootstrap.onApplicationBootstrap());
	assert.equal(
		second.tenantStore.listTenants()[0]?.id,
		first.tenantStore.listTenants()[0]?.id,
	);
});

test("bootstrap: a second run in the same process is refused", () => {
	const s = makeStack();
	withEnv(FULL_ENV, () => {
		s.bootstrap.onApplicationBootstrap();
		s.bootstrap.onApplicationBootstrap();
	});
	assert.equal(s.tenantStore.listTenants().length, 1);
});

test("bootstrap: refuses when a tenant already exists", () => {
	const s = makeStack();
	s.platform.provisionTenant(ADMIN, {
		name: "Existing",
		slug: "existing",
		ownerEmail: "boss@existing.example",
		ownerName: "Boss",
		requestKey: "pre-existing-tenant",
	});
	withEnv(FULL_ENV, () => s.bootstrap.onApplicationBootstrap());
	const tenants = s.tenantStore.listTenants();
	assert.equal(tenants.length, 1);
	assert.equal(tenants[0]?.slug, "existing");
});

test("bootstrap: no-op without env, and no-op with partial env", () => {
	const bare = makeStack();
	withEnv({}, () => bare.bootstrap.onApplicationBootstrap());
	assert.equal(bare.tenantStore.listTenants().length, 0);
	const partial = makeStack();
	withEnv(
		{ BOOTSTRAP_ADMIN_EMAIL: FULL_ENV.BOOTSTRAP_ADMIN_EMAIL ?? "" },
		() => partial.bootstrap.onApplicationBootstrap(),
	);
	assert.equal(partial.tenantStore.listTenants().length, 0);
});

test("CORE-01: provisionTenant honours a caller-chosen tenant id and rejects bad or taken ids", () => {
	const s = makeStack();
	const chosen = "123e4567-e89b-42d3-a456-426614174000";
	const result = s.platform.provisionTenant(ADMIN, {
		name: "Chosen Id",
		slug: "chosen-id",
		tenantId: chosen,
		ownerEmail: "owner@chosen.example",
		ownerName: "Owner",
		requestKey: "chosen-id-key-0001",
	});
	assert.equal(result.tenant.id, chosen);
	assert.throws(
		() =>
			s.platform.provisionTenant(ADMIN, {
				name: "Bad Id",
				slug: "bad-id",
				tenantId: "not-a-uuid",
				ownerEmail: "owner@bad.example",
				ownerName: "Owner",
				requestKey: "bad-id-key-0000001",
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "INVALID_TENANT_ID",
	);
	assert.throws(
		() =>
			s.platform.provisionTenant(ADMIN, {
				name: "Taken Id",
				slug: "taken-id",
				tenantId: chosen,
				ownerEmail: "owner@taken.example",
				ownerName: "Owner",
				requestKey: "taken-id-key-00001",
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "TENANT_ID_TAKEN",
	);
});
