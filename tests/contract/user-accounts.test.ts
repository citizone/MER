import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { generateTotp } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/totp";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const PASSWORD = "Str0ng!Passw0rd";
const PASSWORD_2 = "An0ther!Secret9";

/** Matches an ApiError by its stable machine-readable code. */
function hasCode(code: string) {
	return (error: unknown) => error instanceof ApiError && error.code === code;
}

function makeService() {
	const store = new InMemoryAccountStore();
	const audit = new AuditStore();
	const service = new UserAccountsService(store, audit);
	return { store, audit, service };
}

function activeStaff(
	service: UserAccountsService,
	email = "staff@mer.example",
) {
	const { account, inviteToken } = service.inviteStaff(TENANT_A, {
		email,
		displayName: "Staff One",
		invitedBy: "owner-1",
	});
	service.acceptInvite(TENANT_A, inviteToken, PASSWORD);
	return account.id;
}

test("staff lifecycle: invite -> accept -> active -> suspend revokes sessions -> activate", () => {
	const { service } = makeService();
	const { account, inviteToken } = service.inviteStaff(TENANT_A, {
		email: "staff@mer.example",
		displayName: "Staff One",
	});
	assert.equal(account.status, "invited");
	assert.throws(
		() => service.acceptInvite(TENANT_A, "deadbeef".repeat(8), PASSWORD),
		hasCode("INVITE_INVALID"),
	);
	const accepted = service.acceptInvite(TENANT_A, inviteToken, PASSWORD);
	assert.equal(accepted.status, "active");

	const session = service.createSession(TENANT_A, account.id, {
		deviceLabel: "Chrome / macOS",
	});
	assert.ok(session.id);
	assert.equal(service.listSessions(TENANT_A, account.id).length, 1);

	const suspended = service.suspend(TENANT_A, account.id, "owner-1");
	assert.equal(suspended.status, "suspended");
	assert.equal(
		service.listSessions(TENANT_A, account.id).length,
		0,
		"suspension revokes all sessions",
	);
	assert.throws(
		() => service.createSession(TENANT_A, account.id, { deviceLabel: "x" }),
		hasCode("ACCOUNT_NOT_ACTIVE"),
	);

	assert.equal(
		service.activate(TENANT_A, account.id, "owner-1").status,
		"active",
	);
});

test("customer registration requires email verification and a policy-compliant password", () => {
	const { service } = makeService();
	assert.throws(
		() =>
			service.registerCustomer(TENANT_A, {
				email: "khach@mer.example",
				displayName: "Khach",
				password: "password123",
			}),
		hasCode("PASSWORD_POLICY_VIOLATION"),
	);
	const { account, verificationToken } = service.registerCustomer(TENANT_A, {
		email: "khach@mer.example",
		displayName: "Khach",
		password: PASSWORD,
	});
	assert.equal(account.status, "invited");
	assert.equal(account.kind, "customer");
	assert.throws(
		() => service.verifyEmail(TENANT_A, "deadbeef".repeat(8)),
		hasCode("VERIFICATION_INVALID"),
	);
	const verified = service.verifyEmail(TENANT_A, verificationToken);
	assert.equal(verified.status, "active");
	assert.ok(verified.emailVerifiedAt !== undefined);
	assert.throws(
		() =>
			service.registerCustomer(TENANT_A, {
				email: "khach@mer.example",
				displayName: "Dup",
				password: PASSWORD,
			}),
		hasCode("ACCOUNT_EMAIL_TAKEN"),
	);
});

test("password changes enforce the last-5 reuse history", () => {
	const { service } = makeService();
	const accountId = activeStaff(service);
	service.changePassword(TENANT_A, accountId, PASSWORD_2);
	assert.throws(
		() => service.changePassword(TENANT_A, accountId, PASSWORD),
		hasCode("PASSWORD_REUSED"),
	);
	assert.throws(
		() => service.changePassword(TENANT_A, accountId, PASSWORD_2),
		hasCode("PASSWORD_REUSED"),
	);
});

test("merging a duplicate keeps the primary identity and unions roles", () => {
	const { service } = makeService();
	const primaryId = activeStaff(service, "primary@mer.example");
	const { account: duplicate, verificationToken } = service.registerCustomer(
		TENANT_A,
		{
			email: "dup@mer.example",
			displayName: "Duplicate",
			password: PASSWORD,
		},
	);
	service.verifyEmail(TENANT_A, verificationToken);
	const merged = service.mergeAccounts(
		TENANT_A,
		primaryId,
		duplicate.id,
		"owner-1",
	);
	assert.equal(merged.id, primaryId);
	assert.deepEqual([...merged.roles].sort(), ["customer", "staff"]);
	const closedDuplicate = service.getAccount(TENANT_A, duplicate.id);
	assert.equal(closedDuplicate.status, "closed");
	assert.equal(closedDuplicate.mergedIntoId, primaryId);
});

test("MFA enrolment is voluntary: no env or role can force it; TOTP and recovery codes verify correctly", () => {
	// Regression: a leftover MER_MFA_ENROLLMENT_REQUIRED=true on the
	// server must not bring back the forced first-login enrolment step.
	process.env.MER_MFA_ENROLLMENT_REQUIRED = "true";
	try {
	const { service } = makeService();
	const accountId = activeStaff(service);
	const assigned = service.assignRole(
		TENANT_A,
		accountId,
		"admin",
		"owner-1",
	);
	assert.equal(assigned.mfaRequired, false);
	assert.ok(
		service.createSession(TENANT_A, accountId, { deviceLabel: "x" }).id,
		"unenrolled admin opens a session with email + password only",
	);

	const { secret } = service.enrollMfa(TENANT_A, accountId);
	const wrongCode = generateTotp(secret) === "000000" ? "111111" : "000000";
	assert.equal(
		service.verifyMfaChallenge(TENANT_A, accountId, wrongCode),
		false,
		"MFA not enabled yet",
	);
	const { recoveryCodes } = service.verifyMfaEnrollment(
		TENANT_A,
		accountId,
		generateTotp(secret),
	);
	assert.equal(recoveryCodes.length, 8);

	const view = service.getAccount(TENANT_A, accountId);
	assert.equal(view.mfaEnabled, true);
	assert.equal(view.mfaRequired, false);
	assert.ok(
		service.createSession(TENANT_A, accountId, { deviceLabel: "x" }).id,
	);

	assert.equal(
		service.verifyMfaChallenge(TENANT_A, accountId, generateTotp(secret)),
		true,
	);
	assert.equal(
		service.verifyMfaChallenge(TENANT_A, accountId, wrongCode),
		false,
	);
	const recovery = recoveryCodes[0]!;
	assert.equal(
		service.verifyMfaChallenge(TENANT_A, accountId, recovery),
		true,
	);
	assert.equal(
		service.verifyMfaChallenge(TENANT_A, accountId, recovery),
		false,
		"recovery codes are single-use",
	);
	} finally {
		delete process.env.MER_MFA_ENROLLMENT_REQUIRED;
	}
});

test("unenrolled owner/admin signs in without any MFA step", () => {
	const { service } = makeService();
	const accountId = activeStaff(service);
	const assigned = service.assignRole(
		TENANT_A,
		accountId,
		"admin",
		"owner-1",
	);
	assert.equal(assigned.mfaRequired, false);
	assert.equal(assigned.mfaEnabled, false);
	assert.ok(
		service.createSession(TENANT_A, accountId, { deviceLabel: "x" }).id,
	);
});

test("sessions can be listed, trusted and revoked individually or all at once", () => {
	const { service } = makeService();
	const accountId = activeStaff(service);
	const first = service.createSession(TENANT_A, accountId, {
		deviceLabel: "Chrome",
	});
	const second = service.createSession(TENANT_A, accountId, {
		deviceLabel: "Safari",
		trustedDevice: true,
	});
	assert.equal(service.listSessions(TENANT_A, accountId).length, 2);
	assert.equal(
		service.trustDevice(TENANT_A, accountId, first.id).trustedDevice,
		true,
	);
	assert.equal(second.trustedDevice, true);
	service.revokeSession(TENANT_A, accountId, first.id);
	assert.deepEqual(
		service.listSessions(TENANT_A, accountId).map((session) => session.id),
		[second.id],
	);
	assert.equal(service.revokeAllSessions(TENANT_A, accountId), 1);
	assert.equal(service.listSessions(TENANT_A, accountId).length, 0);
});

test("accounts are invisible across tenants and lifecycle events reach the audit trail", () => {
	const { service, audit } = makeService();
	const accountId = activeStaff(service);
	assert.equal(service.listAccounts(TENANT_B).length, 0);
	assert.throws(
		() => service.getAccount(TENANT_B, accountId),
		/NOT_FOUND|Account not found/,
	);
	assert.throws(
		() => service.suspend(TENANT_B, accountId),
		/NOT_FOUND|Account not found/,
	);
	const actions = audit
		.query(TENANT_A, {}, { pageSize: 50 })
		.items.map((event) => event.action);
	assert.ok(actions.includes("user-account.invited"));
	assert.ok(actions.includes("user-account.activated"));
	assert.equal(audit.count(TENANT_B), 0);
});

test("closing with anonymize wipes personal data but keeps the account id", () => {
	const { service } = makeService();
	const accountId = activeStaff(service);
	const closed = service.close(TENANT_A, accountId, "owner-1", {
		anonymize: true,
	});
	assert.equal(closed.status, "closed");
	assert.equal(closed.id, accountId);
	assert.ok(closed.email.startsWith("anonymized-"));
	assert.equal(closed.displayName, "Anonymized user");
});
