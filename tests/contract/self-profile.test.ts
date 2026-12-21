import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { ROLE_PERMISSIONS } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/account";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const PASSWORD = "Str0ng!Passw0rd";

function hasCode(code: string) {
	return (error: unknown) =>
		typeof error === "object" &&
		error !== null &&
		(error as { code?: string }).code === code;
}

function activeStaff(service: UserAccountsService, email: string) {
	const { account, inviteToken } = service.inviteStaff(TENANT_A, {
		email,
		displayName: "Staff One",
		invitedBy: "owner-1",
	});
	service.acceptInvite(TENANT_A, inviteToken, PASSWORD);
	return account.id;
}

// Staff self-service profile: identity is the session-stamped actor,
// so a staff member reads/updates only their own profile without the
// user-accounts.manage permission the admin profile route requires.
test("own profile resolves from the session actor only", () => {
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
	);
	const staffId = activeStaff(service, "staff@mer.example");
	const otherId = activeStaff(service, "other@mer.example");

	const own = service.getOwnProfile(TENANT_A, staffId);
	assert.equal(own.id, staffId);
	assert.equal(own.email, "staff@mer.example");

	const updated = service.updateOwnProfile(TENANT_A, staffId, {
		displayName: "Nhân viên Một",
		locale: "vi",
	});
	assert.equal(updated.displayName, "Nhân viên Một");
	// The other account is untouched.
	assert.equal(service.getAccount(TENANT_A, otherId).displayName, "Staff One");

	// Cross-tenant actor is invisible, same 404 as a missing account.
	assert.throws(
		() => service.getOwnProfile(TENANT_B, staffId),
		hasCode("NOT_FOUND"),
	);
});

test("own profile requires a session actor and vi/en locale", () => {
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
	);
	const staffId = activeStaff(service, "staff@mer.example");

	for (const actor of [undefined, "", "   "]) {
		assert.throws(
			() => service.getOwnProfile(TENANT_A, actor),
			hasCode("SELF_PROFILE_ACTOR_REQUIRED"),
		);
		assert.throws(
			() => service.updateOwnProfile(TENANT_A, actor, { displayName: "X" }),
			hasCode("SELF_PROFILE_ACTOR_REQUIRED"),
		);
	}
	assert.throws(
		() => service.updateOwnProfile(TENANT_A, staffId, { locale: "fr" }),
		hasCode("VALIDATION_ERROR"),
	);
	assert.equal(
		service.updateOwnProfile(TENANT_A, staffId, { locale: "en" }).id,
		staffId,
	);
});

test("staff role carries self-profile permissions; customer does not", () => {
	assert.ok(ROLE_PERMISSIONS.staff.includes("user-accounts.self.read"));
	assert.ok(ROLE_PERMISSIONS.staff.includes("user-accounts.self.write"));
	assert.ok(ROLE_PERMISSIONS.owner.includes("user-accounts.self.read"));
	assert.deepEqual(ROLE_PERMISSIONS.customer, []);
});
