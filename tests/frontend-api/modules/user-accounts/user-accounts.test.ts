import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { MockAccountMailer } from "../../../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-mail";
import { generateTotp } from "../../../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/totp";

const PASSWORD = "Test-Password-123!";
const NEW_PASSWORD = "New-Password-456!";
let api: TestApi;
let tenant: string;
let owner: TestActor;
let other: TestActor;
let mailer: MockAccountMailer;
let users: typeof import("../../../../frontend/src/lib/mer/users.js");
let auth: typeof import("../../../../frontend/src/lib/mer/auth.js");
let onboarding: any;
let permissions: any;
const suffix = randomUUID().slice(0, 8);
const email = (name: string) => `${name}-${suffix}@mer.test`;

before(async () => {
	process.env.MER_MFA_SECRET_KEY = randomBytes(32).toString("base64");
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	other = await api.createActor(api.newTenant(), "owner");
	mailer = api.get(MockAccountMailer);
	wireFrontendClient(api, owner);
	users = await import("../../../../frontend/src/lib/mer/users.js");
	auth = await import("../../../../frontend/src/lib/mer/auth.js");
	onboarding = await import("../../../../frontend/src/lib/mer/onboarding.js");
	permissions = await import("../../../../frontend/src/lib/mer/permissions.js");
});

after(async () => {
	await api.close();
});

test("users client: invite/register/list/profile/roles/templates/simulation/lifecycle", async () => {
	assert.equal(users.usersOrgId(), tenant);
	assert.equal(auth.getDefaultOrgId(), tenant);

	const invited = await users.inviteStaff(tenant, {
		email: email("fe-invitee"),
		displayName: "FE Invitee",
	});
	assert.equal(invited.account.status, "invited");
	assert.ok(invited.inviteToken);
	const target = await users.acceptInvite(tenant, {
		token: invited.inviteToken,
		password: PASSWORD,
	});
	assert.equal(target.status, "active");

	const customer = await users.registerCustomer(tenant, {
		email: email("fe-customer"),
		displayName: "FE Customer",
		password: PASSWORD,
	});
	assert.equal(customer.account.kind, "customer");
	assert.ok(customer.verificationToken);
	const verifiedCustomer = await users.verifyEmail(tenant, {
		token: customer.verificationToken,
	});
	assert.equal(verifiedCustomer.status, "active");

	const page = await users.listAccounts(
		tenant,
		{ kind: "staff", status: "active", q: "FE Invitee" },
		1,
		10,
	);
	assert.equal(page.total, 1);
	assert.equal(page.items[0]?.id, target.id);
	assert.equal((await users.getAccount(tenant, target.id)).email, target.email);
	const patched = await users.updateProfile(tenant, target.id, {
		displayName: "FE Invitee Updated",
		locale: "en",
		notificationPreferences: { email: true },
	});
	assert.equal(patched.displayName, "FE Invitee Updated");
	assert.equal(patched.profile.locale, "en");

	await users.assignJobRole(tenant, target.id, "cashier");
	await users.assignJobRole(tenant, target.id, "warehouse");
	const context = await users.switchRoleContext(tenant, target.id, ["cashier"]);
	assert.deepEqual(context.activeJobRoles, ["cashier"]);
	const effective = await users.getEffectivePermissions(tenant, target.id);
	assert.ok(effective.permissions.includes("pos-sales.manage"));
	assert.ok(!effective.permissions.includes("catalog-inventory.manage"));
	assert.ok(effective.allHeldPermissions.includes("catalog-inventory.manage"));
	const removed = await users.removeJobRole(tenant, target.id, "warehouse");
	assert.deepEqual(removed.jobRoles, ["cashier"]);
	const admin = await users.assignRole(tenant, target.id, "admin");
	assert.ok(admin.roles.includes("admin"));
	assert.ok(admin.permissions.includes("platform-seo.manage"));
	assert.ok(admin.permissions.every((p) => !p.startsWith("platform.")));

	const roles = await users.listRoles(tenant);
	assert.ok(roles.some((r) => r.role === "owner"));
	const jobRoles = await users.listJobRoles(tenant);
	assert.ok(jobRoles.some((r) => r.jobRole === "cashier"));
	const templates = await users.listRoleTemplates(tenant);
	assert.ok(templates.some((t) => t.id === "retail-cashier"));
	const sim = await users.simulatePermissions(tenant, {
		templateId: "retail-cashier",
		dataScope: { branchIds: ["HN"] },
		checks: [
			{ permission: "pos-sales.manage", branchId: "HN" },
			{ permission: "pos-sales.manage", branchId: "HCM" },
		],
	});
	assert.deepEqual(
		sim.checks.map((c) => c.allowed),
		[true, false],
	);

	await users.changePassword(tenant, target.id, NEW_PASSWORD);
	const suspended = await users.suspendAccount(tenant, target.id);
	assert.equal(suspended.status, "suspended");
	const activated = await users.activateAccount(tenant, target.id);
	assert.equal(activated.status, "active");

	const duplicateInvite = await users.inviteStaff(tenant, {
		email: email("fe-duplicate"),
		displayName: "FE Duplicate",
	});
	const duplicate = await users.acceptInvite(tenant, {
		token: duplicateInvite.inviteToken,
		password: PASSWORD,
	});
	const merged = await users.mergeAccounts(tenant, target.id, duplicate.id);
	assert.equal(merged.id, target.id);
	assert.equal((await users.getAccount(tenant, duplicate.id)).status, "closed");
	const closed = await users.closeAccount(tenant, target.id, true);
	assert.equal(closed.status, "closed");
	assert.match(closed.email, /^anonymized-/);

	await assert.rejects(
		() =>
			users.inviteStaff(tenant, {
				email: email("fe-customer"),
				displayName: "Duplicate",
			}),
		(err: any) => err.status === 409 && err.code === "ACCOUNT_EMAIL_TAKEN",
	);
	await assert.rejects(
		() => users.getAccount(tenant, randomUUID()),
		(err: any) => err.status === 404,
	);
	await assert.rejects(
		() => users.getAccount(other.tenantId, target.id),
		(err: any) => err.status === 403,
	);
});

test("users client: loginProof sessions and MFA mapping", async () => {
	const invited = await users.inviteStaff(tenant, {
		email: email("fe-session"),
		displayName: "FE Session",
	});
	const target = await users.acceptInvite(tenant, {
		token: invited.inviteToken,
		password: PASSWORD,
	});
	const verified = await users.verifyCredentials(tenant, {
		email: email("fe-session"),
		password: PASSWORD,
	});
	assert.equal(verified.credentialsVerified, true);
	assert.equal(verified.mfaRequired, false);
	assert.ok(verified.loginProof);
	await assert.rejects(
		() => users.createSession(tenant, target.id, { deviceLabel: "No proof" }),
		(err: any) => err.status === 401 && err.code === "LOGIN_PROOF_INVALID",
	);
	// The API client's 401 interceptor clears the stored session.
	wireFrontendClient(api, owner);
	const issued = await users.createSession(tenant, target.id, {
		deviceLabel: "Browser",
		loginProof: verified.loginProof,
	});
	assert.ok(issued.apiToken);
	assert.equal((issued as any).apiTokenHash, undefined);
	const sessions = await users.listSessions(tenant, target.id);
	assert.ok(sessions.some((s) => s.id === issued.id));
	const trusted = await users.trustDevice(tenant, target.id, issued.id);
	assert.equal(trusted.trustedDevice, true);
	assert.deepEqual(await users.revokeSession(tenant, target.id, issued.id), {
		revoked: true,
	});

	const verified2 = await users.verifyCredentials(tenant, {
		email: email("fe-session"),
		password: PASSWORD,
	});
	await users.createSession(tenant, target.id, {
		deviceLabel: "Phone",
		loginProof: verified2.loginProof,
	});
	const revokedAll = await users.revokeAllSessions(tenant, target.id);
	assert.ok(revokedAll.revoked >= 1);

	const enrolled = await users.enrollMfa(tenant, target.id);
	assert.ok(enrolled.secret);
	assert.match(enrolled.otpauthUrl, /^otpauth:\/\/totp\//);
	const mfaVerified = await users.verifyMfa(
		tenant,
		target.id,
		generateTotp(enrolled.secret),
	);
	assert.ok(mfaVerified.recoveryCodes.length >= 1);
	assert.deepEqual(await users.challengeMfa(tenant, target.id, "000000"), {
		verified: false,
	});
	assert.deepEqual(
		await users.challengeMfa(
			tenant,
			target.id,
			generateTotp(enrolled.secret),
		),
		{ verified: true },
	);
	const disabled = await users.disableMfa(
		tenant,
		target.id,
		generateTotp(enrolled.secret),
	);
	assert.equal(disabled.mfaEnabled, false);
});

test("auth client: register pending, login, permissions, MFA session, reset, logout", async () => {
	const registered = await auth.registerAccount({
		displayName: "FE Registered",
		email: email("fe-registered"),
		password: PASSWORD,
		orgId: tenant,
	});
	assert.equal(registered.status, "invited");
	await assert.rejects(
		() =>
			auth.login({
				email: email("fe-registered"),
				password: PASSWORD,
				orgId: tenant,
			}),
		(err: any) => err.status === 401 && err.code === "INVALID_CREDENTIALS",
	);
	wireFrontendClient(api, owner);
	await users.activateAccount(tenant, registered.id);
	const login = await auth.login({
		email: email("fe-registered"),
		password: PASSWORD,
		orgId: tenant,
	});
	assert.equal(login.mfaRequired, false);
	if (!login.mfaRequired) {
		assert.ok(login.session.token);
		assert.equal(login.session.accountId, registered.id);
	}
	assert.ok(permissions.getSessionPermissions()?.includes("user-accounts.read"));
	assert.equal(permissions.hasFullAccess(["user-accounts.manage"]), true);
	assert.equal(permissions.canAccessAny(["pos-sales.read"], []), false);
	assert.equal(permissions.canAccessAny(["pos-sales.read"], null), true);
	const menus = [
		{
			id: "pos",
			submenus: [
				{ id: "orders", endpoints: [{ permission: "pos-sales.read" }] },
				{ id: "users", endpoints: [{ permission: "user-accounts.manage" }] },
			],
		},
	];
	assert.equal(
		permissions.filterModuleMenus(menus, ["pos-sales.read"])[0].submenus.length,
		1,
	);
	auth.clearPersistedSession();
	assert.equal(permissions.getSessionPermissions(), null);

	wireFrontendClient(api, owner);
	const invited = await users.inviteStaff(tenant, {
		email: email("fe-mfa-login"),
		displayName: "FE MFA Login",
	});
	const mfaTarget = await users.acceptInvite(tenant, {
		token: invited.inviteToken,
		password: PASSWORD,
	});
	const enrolled = await users.enrollMfa(tenant, mfaTarget.id);
	await users.verifyMfa(tenant, mfaTarget.id, generateTotp(enrolled.secret));
	const mfaLogin = await auth.login({
		email: email("fe-mfa-login"),
		password: PASSWORD,
		orgId: tenant,
	});
	assert.equal(mfaLogin.mfaRequired, true);
	if (mfaLogin.mfaRequired) {
		await assert.rejects(
			() =>
				auth.verifyMfaAndOpenSession({
					orgId: tenant,
					accountId: mfaLogin.accountId,
					email: mfaLogin.email,
					code: "000000",
					loginProof: mfaLogin.loginProof,
				}),
			(err: any) => err.status === 401 && err.code === "MFA_CODE_INVALID",
		);
		const session = await auth.verifyMfaAndOpenSession({
			orgId: tenant,
			accountId: mfaLogin.accountId,
			email: mfaLogin.email,
			code: generateTotp(enrolled.secret),
			loginProof: mfaLogin.loginProof,
		});
		assert.ok(session.token);
		assert.ok(session.permissions?.includes("user-accounts.read"));
		await auth.logout(session);
		assert.equal(permissions.getSessionPermissions(), null);
	}

	wireFrontendClient(api, owner);
	const beforeReset = mailer.sent.length;
	await auth.requestPasswordReset({
		email: email("fe-missing-reset"),
		orgId: tenant,
	});
	assert.equal(mailer.sent.length, beforeReset);
	await auth.requestPasswordReset({
		email: email("fe-registered"),
		orgId: tenant,
	});
	assert.equal(mailer.sent.length, beforeReset + 1);
	const resetToken = mailer.sent.at(-1)!.resetToken;
	await assert.rejects(
		() =>
			auth.confirmPasswordReset({
				token: "bad",
				password: NEW_PASSWORD,
				orgId: tenant,
			}),
		(err: any) => err.status === 400 && err.code === "PASSWORD_RESET_INVALID",
	);
	await auth.confirmPasswordReset({
		token: resetToken,
		password: NEW_PASSWORD,
		orgId: tenant,
	});
	const relogin = await auth.login({
		email: email("fe-registered"),
		password: NEW_PASSWORD,
		orgId: tenant,
	});
	assert.equal(relogin.mfaRequired, false);
	wireFrontendClient(api, owner);
});

test("onboarding client: progress, guidance, checklist and sync", async () => {
	wireFrontendClient(api, owner);
	assert.equal(onboarding.onboardingOrgId(), tenant);
	assert.ok(onboarding.ONBOARDING_FLOWS.length >= 3);
	assert.ok(onboarding.ONBOARDING_STEPS.length >= 10);
	assert.equal(onboarding.onboardingErrorGuidance("NETWORK_ERROR")?.message.length > 0, true);
	assert.equal(onboarding.onboardingErrorGuidance("UNKNOWN"), null);

	const saved = await onboarding.saveOnboardingProgress(
		tenant,
		"setup",
		"SETUP-02",
		"draft-fe",
	);
	assert.equal(saved.currentStepCode, "SETUP-02");
	const listed = await onboarding.listOnboardingProgress(tenant);
	assert.ok(listed.some((p: any) => p.flowId === "setup"));
	await assert.rejects(
		() => onboarding.saveOnboardingProgress(tenant, "setup", "SALE-01"),
		(err: any) => err.status === 400,
	);

	const checklist = await onboarding.loadOnboardingChecklist(tenant, []);
	assert.equal(checklist.flows.length, 3);
	assert.ok(
		checklist.flows.every((flow: any) =>
			flow.steps.every((step: any) => step.status === "needs-admin"),
		),
	);
	assert.deepEqual(await onboarding.syncOnboardingProgress(tenant, checklist), []);
	const afterSync = await onboarding.listOnboardingProgress(tenant);
	assert.equal(afterSync.length, 3);
	for (const flow of ["setup", "import", "sale"] as const) {
		await onboarding.clearOnboardingProgress(tenant, flow);
	}
	assert.equal((await onboarding.listOnboardingProgress(tenant)).length, 0);
});
