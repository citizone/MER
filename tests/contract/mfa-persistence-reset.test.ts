import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { generateTotp } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/totp";
import { assertMfaResetEnv } from "../../apps/api/src/operator/mfa-reset";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const PASSWORD = "Str0ng!Passw0rd";

function activeStaff(
	service: UserAccountsService,
	tenant = TENANT,
	email = "staff@mer.example",
): string {
	const { account, inviteToken } = service.inviteStaff(tenant, {
		email,
		displayName: "Staff One",
		invitedBy: "owner-1",
	});
	service.acceptInvite(tenant, inviteToken, PASSWORD);
	return account.id;
}

function withEnv(
	vars: Record<string, string | undefined>,
	fn: () => void,
): void {
	const saved = new Map<string, string | undefined>();
	for (const [key, value] of Object.entries(vars)) {
		saved.set(key, process.env[key]);
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	try {
		fn();
	} finally {
		for (const [key, value] of saved) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
}

test("MFA enrolment survives restart: new service over same store verifies TOTP", () => {
	withEnv(
		{ MER_MFA_SECRET_KEY: randomBytes(32).toString("base64") },
		() => {
			const store = new InMemoryAccountStore();
			const service = new UserAccountsService(store, new AuditStore());
			const accountId = activeStaff(service);
			const { secret } = service.enrollMfa(TENANT, accountId);
			service.verifyMfaEnrollment(TENANT, accountId, generateTotp(secret));

			// The persisted record holds ciphertext, never the raw secret.
			const record = store.getAccountById(accountId)!;
			assert.ok(record.mfa.secretCiphertext?.startsWith("v1."));
			assert.ok(!JSON.stringify(record).includes(secret));

			// Simulated API restart: brand-new service instance, same
			// persisted store state (what snapshot hydration restores).
			const restarted = new UserAccountsService(store, new AuditStore());
			assert.equal(
				restarted.verifyMfaChallenge(
					TENANT,
					accountId,
					generateTotp(secret),
				),
				true,
				"TOTP still verifies after restart",
			);
		},
	);
});

test("production enrolment refuses without MER_MFA_SECRET_KEY; wrong key cannot verify", () => {
	withEnv(
		{ NODE_ENV: "production", MER_MFA_SECRET_KEY: undefined },
		() => {
			const service = new UserAccountsService(
				new InMemoryAccountStore(),
				new AuditStore(),
			);
			const accountId = activeStaff(service);
			assert.throws(
				() => service.enrollMfa(TENANT, accountId),
				(error: unknown) =>
					(error as { code?: string }).code ===
					"MFA_SECRET_KEY_NOT_CONFIGURED",
			);
		},
	);

	const store = new InMemoryAccountStore();
	let secret = "";
	withEnv(
		{ MER_MFA_SECRET_KEY: randomBytes(32).toString("base64") },
		() => {
			const service = new UserAccountsService(store, new AuditStore());
			const accountId = activeStaff(service);
			secret = service.enrollMfa(TENANT, accountId).secret;
			service.verifyMfaEnrollment(TENANT, accountId, generateTotp(secret));
			// Rotate to a different key: stored secret no longer decrypts.
			withEnv(
				{ MER_MFA_SECRET_KEY: randomBytes(32).toString("base64") },
				() => {
					assert.equal(
						service.verifyMfaChallenge(
							TENANT,
							accountId,
							generateTotp(secret),
						),
						false,
					);
				},
			);
		},
	);
});

test("operator reset disables lost-secret MFA, is idempotent and audited", () => {
	const store = new InMemoryAccountStore();
	const audit = new AuditStore();
	const service = new UserAccountsService(store, audit);
	const accountId = activeStaff(service, TENANT, "owner@mer.example");
	const { secret } = service.enrollMfa(TENANT, accountId);
	service.verifyMfaEnrollment(TENANT, accountId, generateTotp(secret));

	// Simulate the pre-fix record: enabled, but secret never persisted.
	const record = store.getAccountById(accountId)!;
	record.mfa.secretCiphertext = undefined;
	store.saveAccount(record);
	assert.equal(
		service.verifyMfaChallenge(TENANT, accountId, generateTotp(secret)),
		false,
		"lost secret can never verify (the lockout)",
	);

	const reset = service.resetMfaByEmail("Owner@mer.example");
	assert.equal(reset.changed, true);
	assert.equal(service.getAccount(TENANT, accountId).mfaEnabled, false);
	assert.equal(record.mfa.secretHash, undefined);
	assert.deepEqual(record.mfa.recoveryCodeHashes, []);

	const again = service.resetMfaByEmail("owner@mer.example");
	assert.equal(again.changed, false, "idempotent");

	assert.throws(
		() => service.resetMfaByEmail("nobody@mer.example"),
		(error: unknown) => (error as { code?: string }).code === "NOT_FOUND",
	);
});

test("operator reset refuses ambiguous email across tenants without org id", () => {
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
	);
	activeStaff(service, TENANT, "same@mer.example");
	activeStaff(service, TENANT_B, "same@mer.example");
	assert.throws(
		() => service.resetMfaByEmail("same@mer.example"),
		(error: unknown) =>
			(error as { code?: string }).code === "MFA_RESET_AMBIGUOUS",
	);
	const reset = service.resetMfaByEmail("same@mer.example", {
		tenantId: TENANT_B,
	});
	assert.equal(reset.tenantId, TENANT_B);
});

test("disableMfa requires a valid code once enabled", () => {
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
	);
	const accountId = activeStaff(service);
	const { secret } = service.enrollMfa(TENANT, accountId);
	service.verifyMfaEnrollment(TENANT, accountId, generateTotp(secret));
	const wrong = generateTotp(secret) === "000000" ? "111111" : "000000";
	assert.throws(
		() => service.disableMfa(TENANT, accountId, wrong),
		(error: unknown) =>
			(error as { code?: string }).code === "MFA_CODE_INVALID",
	);
	const view = service.disableMfa(TENANT, accountId, generateTotp(secret));
	assert.equal(view.mfaEnabled, false);
});

test("mfa:reset env guard refuses without email + explicit confirm", () => {
	assert.throws(() => assertMfaResetEnv({}), /DATABASE_URL/);
	assert.throws(
		() => assertMfaResetEnv({ DATABASE_URL: "postgres://x" }),
		/MER_MFA_RESET_EMAIL/,
	);
	assert.throws(
		() =>
			assertMfaResetEnv({
				DATABASE_URL: "postgres://x",
				MER_MFA_RESET_EMAIL: "owner@mer.example",
			}),
		/MER_MFA_RESET_CONFIRM=reset-mfa/,
	);
	assert.deepEqual(
		assertMfaResetEnv({
			DATABASE_URL: "postgres://x",
			MER_MFA_RESET_EMAIL: " owner@mer.example ",
			MER_MFA_RESET_CONFIRM: "reset-mfa",
		}),
		{ email: "owner@mer.example", orgId: undefined },
	);
});
