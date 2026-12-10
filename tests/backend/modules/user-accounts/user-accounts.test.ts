import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import { MockAccountMailer } from "../../../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-mail";
import { InMemoryAccountStore } from "../../../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import {
	decryptTotpSecret,
	generateTotp,
} from "../../../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/totp";

const PASSWORD = "Test-Password-123!";
const NEW_PASSWORD = "New-Password-456!";
let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let mailer: MockAccountMailer;
const suffix = randomUUID().slice(0, 8);
const state: Record<string, any> = {};

const base = () => `/orgs/${tenant}/user-accounts`;
const email = (name: string) => `${name}-${suffix}@mer.test`;

async function req(
	method: string,
	path: string,
	options: {
		token?: string;
		body?: unknown;
		headers?: Record<string, string>;
		rawBody?: string;
	} = {},
) {
	const res = await api.request(method, path, options);
	assertEnvelope(res.body, `${method} ${path}`);
	return res;
}

function expectError(res: any, status: number, code?: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assert.equal(typeof res.body.error.code, "string");
	assert.equal(typeof res.body.error.message, "string");
	if (code) assert.equal(res.body.error.code, code);
}

async function inviteAndAccept(name: string, displayName = name) {
	const invited = await req("POST", `${base()}/invite`, {
		token: owner.token,
		body: { email: email(name), displayName },
	});
	assert.equal(invited.status, 201, JSON.stringify(invited.body));
	const accepted = await req("POST", `${base()}/accept-invite`, {
		body: { token: invited.body.data.inviteToken, password: PASSWORD },
	});
	assert.equal(accepted.status, 201, JSON.stringify(accepted.body));
	return accepted.body.data;
}

async function verify(emailAddress: string, password = PASSWORD) {
	return req("POST", `${base()}/auth/verify-credentials`, {
		body: { email: emailAddress, password },
	});
}

before(async () => {
	process.env.MER_MFA_SECRET_KEY = randomBytes(32).toString("base64");
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	mailer = api.get(MockAccountMailer);
});

after(async () => {
	await api.close();
});

test("route matrix: 51 routes, auth, tenant isolation, staff denial, owner never forbidden", async () => {
	const routes = await runRouteMatrix(api, "user-accounts", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 51);
});

test("owner holds full tenant catalog and no platform scope", async () => {
	const effective = await req(
		"GET",
		`${base()}/${owner.accountId}/effective-permissions`,
		{ token: owner.token },
	);
	assert.equal(effective.status, 200);
	for (const permission of [
		"user-accounts.manage",
		"platform-seo.manage",
		"platform-admin.branding.read",
		"platform-admin.support.consent",
	]) {
		assert.ok(
			effective.body.data.permissions.includes(permission),
			permission,
		);
	}
	assert.ok(
		effective.body.data.permissions.every(
			(p: string) => !p.startsWith("platform."),
		),
	);

	const roles = await req("GET", `${base()}/roles`, { token: owner.token });
	assert.equal(roles.status, 200);
	const ownerRole = roles.body.data.find((r: any) => r.role === "owner");
	assert.deepEqual(
		[...ownerRole.permissions].sort(),
		[...effective.body.data.permissions].sort(),
	);
	const staffRole = roles.body.data.find((r: any) => r.role === "staff");
	assert.ok(staffRole.permissions.includes("user-accounts.self.read"));
	assert.ok(!staffRole.permissions.includes("user-accounts.manage"));

	const jobRoles = await req("GET", `${base()}/job-roles`, {
		token: owner.token,
	});
	assert.ok(jobRoles.body.data.some((r: any) => r.jobRole === "cashier"));
});

test("invite, accept, customer verify, self-register pending lifecycle", async () => {
	const invited = await req("POST", `${base()}/invite`, {
		token: owner.token,
		headers: { "x-actor-id": other.accountId },
		body: {
			email: email("invitee"),
			displayName: "Invitee <script>alert(1)</script>",
			actorId: other.accountId,
			invitedBy: other.accountId,
		},
	});
	assert.equal(invited.status, 201);
	assert.equal(invited.body.data.account.status, "invited");
	assert.ok(invited.body.data.inviteToken);
	state.invitee = invited.body.data.account;

	const duplicate = await req("POST", `${base()}/invite`, {
		token: owner.token,
		body: { email: email("invitee"), displayName: "Duplicate" },
	});
	expectError(duplicate, 409, "ACCOUNT_EMAIL_TAKEN");

	const wrongToken = await req("POST", `${base()}/accept-invite`, {
		body: { token: "not-a-token", password: PASSWORD },
	});
	expectError(wrongToken, 400, "INVITE_INVALID");
	const weak = await req("POST", `${base()}/accept-invite`, {
		body: { token: invited.body.data.inviteToken, password: "weak" },
	});
	expectError(weak, 400, "PASSWORD_POLICY_VIOLATION");
	const accepted = await req("POST", `${base()}/accept-invite`, {
		body: { token: invited.body.data.inviteToken, password: PASSWORD },
	});
	assert.equal(accepted.status, 201);
	assert.equal(accepted.body.data.status, "active");
	const reused = await req("POST", `${base()}/accept-invite`, {
		body: { token: invited.body.data.inviteToken, password: NEW_PASSWORD },
	});
	expectError(reused, 400, "INVITE_INVALID");

	const customer = await req("POST", `${base()}/register`, {
		token: owner.token,
		body: {
			email: email("customer"),
			displayName: "Customer",
			password: PASSWORD,
		},
	});
	assert.equal(customer.status, 201);
	assert.equal(customer.body.data.account.kind, "customer");
	assert.equal(customer.body.data.account.status, "invited");
	const badVerify = await req("POST", `${base()}/verify-email`, {
		body: { token: "' OR 1=1 --" },
	});
	expectError(badVerify, 400, "VERIFICATION_INVALID");
	const verified = await req("POST", `${base()}/verify-email`, {
		body: { token: customer.body.data.verificationToken },
	});
	assert.equal(verified.body.data.status, "active");
	const verifyReuse = await req("POST", `${base()}/verify-email`, {
		body: { token: customer.body.data.verificationToken },
	});
	expectError(verifyReuse, 400, "VERIFICATION_INVALID");

	const pending = await req("POST", `${base()}/auth/register`, {
		body: {
			email: email("pending"),
			displayName: "Pending",
			password: PASSWORD,
		},
	});
	assert.equal(pending.status, 201);
	assert.equal(pending.body.data.status, "invited");
	expectError(await verify(email("pending")), 401, "INVALID_CREDENTIALS");
	const activated = await req(
		"POST",
		`${base()}/${pending.body.data.id}/activate`,
		{ token: owner.token, body: {} },
	);
	assert.equal(activated.body.data.status, "active");
	assert.equal((await verify(email("pending"))).status, 201);
});

test("validation boundaries, wrong types, oversized and injection-shaped input", async () => {
	for (const body of [
		{},
		{ email: null, displayName: "X" },
		{ email: 42, displayName: "X" },
		{ email: "not-an-email", displayName: "X" },
		{ email: email("badrole"), displayName: "X", role: "platform" },
		{ email: email("longname"), displayName: "x".repeat(121) },
	]) {
		const res = await req("POST", `${base()}/invite`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(res.body));
	}
	const nullBody = await req("POST", `${base()}/invite`, {
		token: owner.token,
		rawBody: "null",
	});
	assert.ok(nullBody.status >= 400 && nullBody.status < 500);
	const malformed = await api.request("POST", `${base()}/invite`, {
		token: owner.token,
		rawBody: "{",
	});
	assert.ok(malformed.status >= 400 && malformed.status < 500);

	const oversizedPassword = await req("POST", `${base()}/auth/register`, {
		body: {
			email: email("oversized"),
			displayName: "Oversized",
			password: `Aa1!${"x".repeat(300)}`,
		},
	});
	expectError(oversizedPassword, 400, "PASSWORD_POLICY_VIOLATION");

	const injectionSearch = await req(
		"GET",
		`${base()}?q=${encodeURIComponent("' OR 1=1 --")}`,
		{ token: owner.token },
	);
	assert.equal(injectionSearch.status, 200);
	assert.equal(injectionSearch.body.data.total, 0);
});

test("list search, filters, pagination and newest-first ordering", async () => {
	const created: any[] = [];
	for (const name of ["alpha", "beta", "gamma"]) {
		const res = await req("POST", `${base()}/invite`, {
			token: owner.token,
			body: {
				email: email(`search-${name}`),
				displayName: `Searchable ${name}`,
			},
		});
		assert.equal(res.status, 201);
		created.push(res.body.data.account);
	}
	const page1 = await req(
		"GET",
		`${base()}?q=searchable&kind=staff&status=invited&page=1&pageSize=2`,
		{ token: owner.token },
	);
	assert.equal(page1.body.data.total, 3);
	assert.deepEqual(
		page1.body.data.items.map((a: any) => a.id),
		[created[2].id, created[1].id],
	);
	const page2 = await req(
		"GET",
		`${base()}?q=${suffix}&page=2&pageSize=2`,
		{ token: owner.token },
	);
	assert.ok(page2.body.data.items.length <= 2);
	assert.equal(page2.body.data.page, 2);
	expectError(
		await req("GET", `${base()}?kind=robot`, { token: owner.token }),
		400,
		"VALIDATION_ERROR",
	);
	expectError(
		await req("GET", `${base()}?status=deleted`, { token: owner.token }),
		400,
		"VALIDATION_ERROR",
	);

	const crossGet = await req("GET", `${base()}/${other.accountId}`, {
		token: owner.token,
	});
	expectError(crossGet, 404, "NOT_FOUND");
	const crossTenant = await req("GET", `${base()}`, { token: other.token });
	expectError(crossTenant, 403);
});

test("self profile cannot be spoofed; profile validation and identity fields", async () => {
	const me = await req("GET", `${base()}/me/profile`, {
		token: staff.token,
		headers: { "x-actor-id": owner.accountId },
	});
	assert.equal(me.body.data.id, staff.accountId);

	const badLocale = await req("PATCH", `${base()}/me/profile`, {
		token: staff.token,
		body: { locale: "fr" },
	});
	expectError(badLocale, 400, "VALIDATION_ERROR");
	const updatedMe = await req("PATCH", `${base()}/me/profile`, {
		token: staff.token,
		headers: { "x-actor-id": owner.accountId },
		body: { displayName: "Staff Self", locale: "vi" },
	});
	assert.equal(updatedMe.body.data.id, staff.accountId);
	assert.equal(updatedMe.body.data.profile.locale, "vi");

	for (const body of [
		{ displayName: 42 },
		{ displayName: "x".repeat(121) },
		{ avatarUrl: "x".repeat(2049) },
		{ locale: "de" },
		{ notificationPreferences: null },
		{ notificationPreferences: { email: "yes" } },
	]) {
		const res = await req("PATCH", `${base()}/${staff.accountId}/profile`, {
			token: owner.token,
			body,
		});
		expectError(res, 400, "VALIDATION_ERROR");
	}
	const patched = await req("PATCH", `${base()}/${staff.accountId}/profile`, {
		token: owner.token,
		body: {
			displayName: "Staff Patched",
			email: email("spoofed"),
			roles: ["owner"],
			status: "closed",
			notificationPreferences: { email: true },
		},
	});
	assert.equal(patched.body.data.email, staff.email);
	assert.deepEqual(patched.body.data.roles, ["staff"]);
	assert.equal(patched.body.data.status, "active");
});

test("roles, job roles, context, templates, simulation and data scope", async () => {
	const target = await inviteAndAccept("role-target", "Role Target");
	state.roleTarget = target;

	expectError(
		await req("POST", `${base()}/${target.id}/assign-role`, {
			token: owner.token,
			body: { role: "superuser" },
		}),
		400,
		"INVALID_ROLE",
	);
	expectError(
		await req("POST", `${base()}/${target.id}/job-roles`, {
			token: owner.token,
			body: { jobRole: "root" },
		}),
		400,
		"INVALID_JOB_ROLE",
	);
	for (const jobRole of ["cashier", "warehouse"]) {
		const res = await req("POST", `${base()}/${target.id}/job-roles`, {
			token: owner.token,
			body: { jobRole },
		});
		assert.equal(res.status, 201);
	}
	const context = await req("POST", `${base()}/${target.id}/role-context`, {
		token: owner.token,
		body: { activeJobRoles: ["cashier"] },
	});
	assert.deepEqual(context.body.data.activeJobRoles, ["cashier"]);
	const effective = await req(
		"GET",
		`${base()}/${target.id}/effective-permissions`,
		{ token: owner.token },
	);
	assert.ok(effective.body.data.permissions.includes("pos-sales.manage"));
	assert.ok(
		!effective.body.data.permissions.includes("catalog-inventory.manage"),
	);
	assert.ok(
		effective.body.data.allHeldPermissions.includes(
			"catalog-inventory.manage",
		),
	);
	expectError(
		await req("POST", `${base()}/${target.id}/role-context`, {
			token: owner.token,
			body: { activeJobRoles: "cashier" },
		}),
		400,
		"VALIDATION_ERROR",
	);
	expectError(
		await req("POST", `${base()}/${target.id}/role-context`, {
			token: owner.token,
			body: { activeJobRoles: ["accountant"] },
		}),
		400,
		"JOB_ROLE_NOT_HELD",
	);
	const removed = await req(
		"DELETE",
		`${base()}/${target.id}/job-roles/warehouse`,
		{ token: owner.token, body: {} },
	);
	assert.deepEqual(removed.body.data.jobRoles, ["cashier"]);

	const templates = await req("GET", `${base()}/role-templates`, {
		token: owner.token,
	});
	assert.ok(templates.body.data.some((t: any) => t.id === "retail-cashier"));
	const applied = await req(
		"POST",
		`${base()}/${target.id}/apply-role-template`,
		{ token: owner.token, body: { templateId: "retail-cashier" } },
	);
	assert.equal(applied.status, 201);
	assert.deepEqual(applied.body.data.account.jobRoles, ["cashier"]);
	expectError(
		await req("POST", `${base()}/${target.id}/apply-role-template`, {
			token: owner.token,
			body: { templateId: "missing" },
		}),
		404,
		"ROLE_TEMPLATE_NOT_FOUND",
	);

	const sim = await req("POST", `${base()}/permissions/simulate`, {
		token: owner.token,
		body: {
			templateId: "retail-cashier",
			dataScope: { branchIds: ["HN"] },
			checks: [
				{ permission: "pos-sales.manage", branchId: "HN" },
				{ permission: "pos-sales.manage", branchId: "HCM" },
				{ permission: "accounting.manage", branchId: "HN" },
			],
		},
	});
	assert.deepEqual(
		sim.body.data.checks.map((c: any) => c.allowed),
		[true, false, false],
	);
	for (const body of [
		{ roles: ["root"] },
		{ jobRoles: ["root"] },
		{ checks: [{ permission: 42 }] },
		{ dataScope: { branchIds: "HN" } },
	]) {
		const res = await req("POST", `${base()}/permissions/simulate`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500);
	}

	const scope = await req("PUT", `${base()}/${target.id}/data-scope`, {
		token: owner.token,
		body: {
			branchIds: ["HN", "HN", " HCM "],
			channelIds: ["pos"],
			recordIds: ["cus-1"],
			actorId: other.accountId,
		},
	});
	assert.deepEqual(scope.body.data.branchIds, ["HN", "HCM"]);
	assert.equal(scope.body.data.updatedBy, owner.accountId);
	const gotScope = await req("GET", `${base()}/${target.id}/data-scope`, {
		token: owner.token,
	});
	assert.deepEqual(gotScope.body.data.channelIds, ["pos"]);
	expectError(
		await req("PUT", `${base()}/${target.id}/data-scope`, {
			token: owner.token,
			body: { branchIds: [42] },
		}),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await req("GET", `${base()}/${other.accountId}/data-scope`, {
			token: owner.token,
		}),
		404,
		"NOT_FOUND",
	);
});

test("lifecycle: password change, suspend, merge and anonymized close", async () => {
	const primary = await inviteAndAccept("primary", "Primary");
	const duplicate = await inviteAndAccept("duplicate", "Duplicate");

	expectError(
		await req("POST", `${base()}/${primary.id}/change-password`, {
			token: owner.token,
			body: { password: PASSWORD },
		}),
		400,
		"PASSWORD_REUSED",
	);
	const changed = await req(
		"POST",
		`${base()}/${primary.id}/change-password`,
		{ token: owner.token, body: { password: NEW_PASSWORD } },
	);
	assert.equal(changed.status, 201);
	expectError(await verify(email("primary"), PASSWORD), 401);
	assert.equal((await verify(email("primary"), NEW_PASSWORD)).status, 201);

	const suspended = await req("POST", `${base()}/${primary.id}/suspend`, {
		token: owner.token,
		body: {},
	});
	assert.equal(suspended.body.data.status, "suspended");
	expectError(await verify(email("primary"), NEW_PASSWORD), 401);
	const activated = await req("POST", `${base()}/${primary.id}/activate`, {
		token: owner.token,
		body: {},
	});
	assert.equal(activated.body.data.status, "active");

	expectError(
		await req("POST", `${base()}/${primary.id}/merge`, {
			token: owner.token,
			body: { duplicateId: primary.id },
		}),
		400,
		"MERGE_SELF",
	);
	const merged = await req("POST", `${base()}/${primary.id}/merge`, {
		token: owner.token,
		body: { duplicateId: duplicate.id },
	});
	assert.equal(merged.body.data.id, primary.id);
	const duplicateAfter = await req("GET", `${base()}/${duplicate.id}`, {
		token: owner.token,
	});
	assert.equal(duplicateAfter.body.data.status, "closed");
	assert.equal(duplicateAfter.body.data.mergedIntoId, primary.id);

	const closed = await req("POST", `${base()}/${primary.id}/close`, {
		token: owner.token,
		body: { anonymize: true },
	});
	assert.equal(closed.body.data.status, "closed");
	assert.match(closed.body.data.email, /^anonymized-/);
	assert.equal(closed.body.data.displayName, "Anonymized user");
	expectError(
		await req("POST", `${base()}/${primary.id}/activate`, {
			token: owner.token,
			body: {},
		}),
		409,
		"ACCOUNT_CLOSED",
	);
	expectError(
		await req("PATCH", `${base()}/${primary.id}/profile`, {
			token: owner.token,
			body: { displayName: "Nope" },
		}),
		409,
		"ACCOUNT_CLOSED",
	);
});

test("loginProof is required, account-bound and single-use; sessions revoke", async () => {
	const target = await inviteAndAccept("session-target", "Session Target");
	const unknown = await verify(email("missing-user"));
	const wrong = await verify(email("session-target"), "Wrong-Password-123!");
	expectError(unknown, 401, "INVALID_CREDENTIALS");
	expectError(wrong, 401, "INVALID_CREDENTIALS");
	assert.equal(unknown.body.error.message, wrong.body.error.message);

	const verified = await verify(email("session-target"));
	assert.equal(verified.status, 201);
	assert.equal(verified.body.data.credentialsVerified, true);
	assert.equal(verified.body.data.mfaRequired, false);
	assert.ok(verified.body.data.loginProof);

	for (const body of [
		{ deviceLabel: "No proof" },
		{ deviceLabel: "Bad proof", loginProof: "bad" },
	]) {
		expectError(
			await req("POST", `${base()}/${target.id}/sessions`, { body }),
			401,
			"LOGIN_PROOF_INVALID",
		);
	}
	expectError(
		await req("POST", `${base()}/${owner.accountId}/sessions`, {
			body: {
				deviceLabel: "Wrong account",
				loginProof: verified.body.data.loginProof,
			},
		}),
		401,
		"LOGIN_PROOF_INVALID",
	);

	const issued = await req("POST", `${base()}/${target.id}/sessions`, {
		body: {
			deviceLabel: "Browser",
			loginProof: verified.body.data.loginProof,
		},
	});
	assert.equal(issued.status, 201);
	assert.ok(issued.body.data.apiToken);
	assert.equal(issued.body.data.apiTokenHash, undefined);
	expectError(
		await req("POST", `${base()}/${target.id}/sessions`, {
			body: {
				deviceLabel: "Replay",
				loginProof: verified.body.data.loginProof,
			},
		}),
		401,
		"LOGIN_PROOF_INVALID",
	);

	const me = await req("GET", `${base()}/me/profile`, {
		token: issued.body.data.apiToken,
	});
	assert.equal(me.body.data.id, target.id);
	const sessions = await req("GET", `${base()}/${target.id}/sessions`, {
		token: owner.token,
	});
	assert.ok(sessions.body.data.length >= 1);
	assert.ok(sessions.body.data.every((s: any) => !s.apiTokenHash));
	const trusted = await req(
		"POST",
		`${base()}/${target.id}/sessions/${issued.body.data.id}/trust`,
		{ token: owner.token, body: {} },
	);
	assert.equal(trusted.body.data.trustedDevice, true);
	const devices = await req("GET", `${base()}/${target.id}/devices`, {
		token: owner.token,
	});
	assert.ok(devices.body.data.some((d: any) => d.deviceLabel === "Browser"));

	const revoked = await req(
		"DELETE",
		`${base()}/${target.id}/sessions/${issued.body.data.id}`,
		{ token: owner.token },
	);
	assert.deepEqual(revoked.body.data, { revoked: true });
	expectError(
		await req("GET", `${base()}/me/profile`, {
			token: issued.body.data.apiToken,
		}),
		401,
	);

	const verified2 = await verify(email("session-target"));
	const issued2 = await req("POST", `${base()}/${target.id}/sessions`, {
		body: {
			deviceLabel: "Phone",
			loginProof: verified2.body.data.loginProof,
		},
	});
	const revokeAll = await req(
		"POST",
		`${base()}/${target.id}/sessions/revoke-all`,
		{ token: owner.token, body: {} },
	);
	assert.ok(revokeAll.body.data.revoked >= 1);
	expectError(
		await req("GET", `${base()}/me/profile`, {
			token: issued2.body.data.apiToken,
		}),
		401,
	);
});

test("credential lockout after repeated failures", async () => {
	await inviteAndAccept("lockout", "Lockout");
	for (let i = 0; i < 5; i += 1) {
		expectError(
			await verify(email("lockout"), "Wrong-Password-123!"),
			401,
			"INVALID_CREDENTIALS",
		);
	}
	expectError(await verify(email("lockout")), 423, "ACCOUNT_LOCKED");
});

test("MFA persistence, challenge, recovery, disable and operator reset", async () => {
	const target = await inviteAndAccept("mfa-target", "MFA Target");
	const enrolled = await req("POST", `${base()}/${target.id}/mfa/enroll`, {
		token: owner.token,
		body: {},
	});
	assert.equal(enrolled.status, 201);
	assert.ok(enrolled.body.data.secret);
	assert.match(enrolled.body.data.otpauthUrl, /^otpauth:\/\/totp\//);

	const store = api.get(InMemoryAccountStore);
	const stored = store.getAccountById(target.id)!;
	assert.match(stored.mfa.secretCiphertext!, /^v1\./);
	assert.ok(!stored.mfa.secretCiphertext!.includes(enrolled.body.data.secret));
	assert.equal(
		decryptTotpSecret(stored.mfa.secretCiphertext, target.id),
		enrolled.body.data.secret,
	);
	const view = await req("GET", `${base()}/${target.id}`, {
		token: owner.token,
	});
	assert.equal(view.body.data.mfaEnabled, false);
	assert.equal(JSON.stringify(view.body).includes(enrolled.body.data.secret), false);
	assert.equal(JSON.stringify(view.body).includes("secretCiphertext"), false);

	expectError(
		await req("POST", `${base()}/${target.id}/mfa/verify`, {
			token: owner.token,
			body: { code: "000000" },
		}),
		400,
		"MFA_CODE_INVALID",
	);
	const code = generateTotp(enrolled.body.data.secret);
	const verified = await req("POST", `${base()}/${target.id}/mfa/verify`, {
		token: owner.token,
		body: { code },
	});
	assert.equal(verified.status, 201);
	assert.ok(verified.body.data.recoveryCodes.length >= 1);
	expectError(
		await req("POST", `${base()}/${target.id}/mfa/enroll`, {
			token: owner.token,
			body: {},
		}),
		409,
		"MFA_ALREADY_ENABLED",
	);

	const credentials = await verify(email("mfa-target"));
	assert.equal(credentials.body.data.mfaEnabled, true);
	assert.equal(credentials.body.data.mfaRequired, false);
	const badChallenge = await req(
		"POST",
		`${base()}/${target.id}/mfa/challenge`,
		{ body: { code: "000000" } },
	);
	assert.deepEqual(badChallenge.body.data, { verified: false });
	const goodChallenge = await req(
		"POST",
		`${base()}/${target.id}/mfa/challenge`,
		{ body: { code: generateTotp(enrolled.body.data.secret) } },
	);
	assert.deepEqual(goodChallenge.body.data, { verified: true });
	const recovery = verified.body.data.recoveryCodes[0];
	const recoveryChallenge = await req(
		"POST",
		`${base()}/${target.id}/mfa/challenge`,
		{ body: { code: recovery } },
	);
	assert.deepEqual(recoveryChallenge.body.data, { verified: true });
	const recoveryReuse = await req(
		"POST",
		`${base()}/${target.id}/mfa/challenge`,
		{ body: { code: recovery } },
	);
	assert.deepEqual(recoveryReuse.body.data, { verified: false });

	expectError(
		await req("POST", `${base()}/${target.id}/mfa/disable`, {
			token: owner.token,
			body: { code: "000000" },
		}),
		400,
		"MFA_CODE_INVALID",
	);
	const disabled = await req("POST", `${base()}/${target.id}/mfa/disable`, {
		token: owner.token,
		body: { code: generateTotp(enrolled.body.data.secret) },
	});
	assert.equal(disabled.body.data.mfaEnabled, false);

	// Re-enrol, then operator reset (service-only, never HTTP).
	const enrolled2 = await req("POST", `${base()}/${target.id}/mfa/enroll`, {
		token: owner.token,
		body: {},
	});
	await req("POST", `${base()}/${target.id}/mfa/verify`, {
		token: owner.token,
		body: { code: generateTotp(enrolled2.body.data.secret) },
	});
	const service = api.get(UserAccountsService);
	const reset = service.resetMfaByEmail(email("mfa-target"), {
		tenantId: tenant,
	});
	assert.equal(reset.changed, true);
	assert.equal(
		service.resetMfaByEmail(email("mfa-target"), { tenantId: tenant }).changed,
		false,
	);
	const afterReset = await req("GET", `${base()}/${target.id}`, {
		token: owner.token,
	});
	assert.equal(afterReset.body.data.mfaEnabled, false);
});

test("production MFA enrolment refuses without encryption key", async () => {
	const target = await inviteAndAccept("mfa-prod", "MFA Prod");
	const previousNodeEnv = process.env.NODE_ENV;
	const previousKey = process.env.MER_MFA_SECRET_KEY;
	try {
		process.env.NODE_ENV = "production";
		delete process.env.MER_MFA_SECRET_KEY;
		const res = await req("POST", `${base()}/${target.id}/mfa/enroll`, {
			token: owner.token,
			body: {},
		});
		expectError(res, 500, "INTERNAL_ERROR");
	} finally {
		if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = previousNodeEnv;
		process.env.MER_MFA_SECRET_KEY = previousKey;
	}
});

test("password reset is uniform, single-use and revokes sessions", async () => {
	const target = await inviteAndAccept("reset-target", "Reset Target");
	const verified = await verify(email("reset-target"));
	const issued = await req("POST", `${base()}/${target.id}/sessions`, {
		body: { deviceLabel: "Before reset", loginProof: verified.body.data.loginProof },
	});
	assert.ok(issued.body.data.apiToken);

	const beforeCount = mailer.sent.length;
	const unknown = await req("POST", `${base()}/auth/forgot-password`, {
		body: { email: email("no-such-user") },
	});
	assert.deepEqual(unknown.body.data, { accepted: true });
	assert.equal(mailer.sent.length, beforeCount);
	const known = await req("POST", `${base()}/auth/forgot-password`, {
		body: { email: email("reset-target") },
	});
	assert.deepEqual(known.body.data, { accepted: true });
	assert.equal(mailer.sent.length, beforeCount + 1);
	const token = mailer.sent.at(-1)!.resetToken;

	expectError(
		await req("POST", `${base()}/auth/reset-password`, {
			body: { token: "bad", password: NEW_PASSWORD },
		}),
		400,
		"PASSWORD_RESET_INVALID",
	);
	expectError(
		await req("POST", `${base()}/auth/reset-password`, {
			body: { token, password: PASSWORD },
		}),
		400,
		"PASSWORD_REUSED",
	);
	const reset = await req("POST", `${base()}/auth/reset-password`, {
		body: { token, password: NEW_PASSWORD },
	});
	assert.equal(reset.status, 201);
	expectError(
		await req("POST", `${base()}/auth/reset-password`, {
			body: { token, password: "Another-Password-789!" },
		}),
		400,
		"PASSWORD_RESET_INVALID",
	);
	expectError(
		await req("GET", `${base()}/me/profile`, {
			token: issued.body.data.apiToken,
		}),
		401,
	);
	expectError(await verify(email("reset-target"), PASSWORD), 401);
	assert.equal((await verify(email("reset-target"), NEW_PASSWORD)).status, 201);
});

test("OTP login and device change issue bridged sessions; passkey seam is honest", async () => {
	const target = await inviteAndAccept("otp-target", "OTP Target");
	const beforeOtp = mailer.sentOtp.length;
	const unknown = await req("POST", `${base()}/auth/otp/request`, {
		body: { email: email("missing-otp") },
	});
	assert.deepEqual(unknown.body.data, { accepted: true });
	assert.equal(mailer.sentOtp.length, beforeOtp);
	await req("POST", `${base()}/auth/otp/request`, {
		body: { email: email("otp-target") },
	});
	const otp = mailer.sentOtp.at(-1)!;
	assert.equal(otp.kind, "login-otp");
	expectError(
		await req("POST", `${base()}/auth/otp/verify`, {
			body: { email: email("otp-target"), code: "000000", deviceLabel: "Phone" },
		}),
		400,
		"OTP_INVALID",
	);
	const loggedIn = await req("POST", `${base()}/auth/otp/verify`, {
		body: { email: email("otp-target"), code: otp.otpCode, deviceLabel: "Phone" },
	});
	assert.equal(loggedIn.status, 201);
	assert.ok(loggedIn.body.data.session.apiToken);
	assert.equal(loggedIn.body.data.session.apiTokenHash, undefined);
	assert.equal(
		(
			await req("GET", `${base()}/me/profile`, {
				token: loggedIn.body.data.session.apiToken,
			})
		).body.data.id,
		target.id,
	);
	expectError(
		await req("POST", `${base()}/auth/otp/verify`, {
			body: { email: email("otp-target"), code: otp.otpCode, deviceLabel: "Phone" },
		}),
		400,
		"OTP_INVALID",
	);

	const requested = await req(
		"POST",
		`${base()}/${target.id}/device-change/request`,
		{ token: owner.token, body: { newDeviceLabel: "New Phone" } },
	);
	assert.deepEqual(requested.body.data, {
		accepted: true,
		expiresInSeconds: 300,
	});
	const deviceOtp = mailer.sentOtp.at(-1)!;
	assert.equal(deviceOtp.kind, "device-change-otp");
	expectError(
		await req("POST", `${base()}/${target.id}/device-change/confirm`, {
			token: owner.token,
			body: { code: "000000" },
		}),
		400,
		"OTP_INVALID",
	);
	const changed = await req(
		"POST",
		`${base()}/${target.id}/device-change/confirm`,
		{ token: owner.token, body: { code: deviceOtp.otpCode } },
	);
	assert.equal(changed.body.data.session.deviceLabel, "New Phone");
	assert.ok(changed.body.data.session.apiToken);
	expectError(
		await req("GET", `${base()}/me/profile`, {
			token: loggedIn.body.data.session.apiToken,
		}),
		401,
	);

	const challenge = await req(
		"POST",
		`${base()}/${target.id}/passkeys/challenge`,
		{ token: owner.token, body: {} },
	);
	assert.equal(challenge.body.data.status, "awaiting-verifier");
	const passkey = await req("POST", `${base()}/${target.id}/passkeys`, {
		token: owner.token,
		body: {
			challengeId: challenge.body.data.challengeId,
			credentialId: `cred-${suffix}`,
			label: "Face ID",
			transports: ["internal"],
		},
	});
	assert.equal(passkey.status, 201);
	assert.equal(passkey.body.data.status, "awaiting-verifier");
	expectError(
		await req("POST", `${base()}/${target.id}/passkeys`, {
			token: owner.token,
			body: {
				challengeId: challenge.body.data.challengeId,
				credentialId: `cred2-${suffix}`,
			},
		}),
		400,
		"PASSKEY_CHALLENGE_INVALID",
	);
	const challenge2 = await req(
		"POST",
		`${base()}/${target.id}/passkeys/challenge`,
		{ token: owner.token, body: {} },
	);
	expectError(
		await req("POST", `${base()}/${target.id}/passkeys`, {
			token: owner.token,
			body: {
				challengeId: challenge2.body.data.challengeId,
				credentialId: `cred-${suffix}`,
			},
		}),
		409,
		"PASSKEY_CREDENTIAL_TAKEN",
	);
	const listed = await req("GET", `${base()}/${target.id}/passkeys`, {
		token: owner.token,
	});
	assert.equal(listed.body.data.length, 1);
	const revokeDevice = await req(
		"POST",
		`${base()}/${target.id}/devices/revoke`,
		{ token: owner.token, body: { deviceLabel: "New Phone" } },
	);
	assert.ok(revokeDevice.body.data.revoked >= 1);
});

test("onboarding progress is per-user, idempotent and validated", async () => {
	const onboarding = `/orgs/${tenant}/onboarding`;
	const saved = await req("PUT", `${onboarding}/progress/setup`, {
		token: staff.token,
		headers: { "x-actor-id": owner.accountId },
		body: { currentStepCode: "SETUP-02", draftRef: "draft-1" },
	});
	assert.equal(saved.status, 200);
	assert.equal(saved.body.data.currentStepCode, "SETUP-02");
	const savedAgain = await req("PUT", `${onboarding}/progress/setup`, {
		token: staff.token,
		body: { currentStepCode: "SETUP-02", draftRef: "draft-1" },
	});
	assert.equal(savedAgain.body.data.flowId, "setup");
	const listed = await req("GET", `${onboarding}/progress`, {
		token: staff.token,
	});
	assert.equal(listed.body.data.flows.length, 1);
	const ownerListed = await req("GET", `${onboarding}/progress`, {
		token: owner.token,
	});
	assert.equal(ownerListed.body.data.flows.length, 0);

	expectError(
		await req("PUT", `${onboarding}/progress/unknown`, {
			token: staff.token,
			body: { currentStepCode: "SETUP-01" },
		}),
		400,
		"ONBOARDING_FLOW_INVALID",
	);
	expectError(
		await req("PUT", `${onboarding}/progress/setup`, {
			token: staff.token,
			body: { currentStepCode: "SALE-01" },
		}),
		400,
		"ONBOARDING_STEP_INVALID",
	);
	expectError(
		await req("PUT", `${onboarding}/progress/setup`, {
			token: staff.token,
			body: { currentStepCode: "SETUP-01", draftRef: 42 },
		}),
		400,
		"ONBOARDING_DRAFT_REF_INVALID",
	);
	expectError(
		await req("PUT", `${onboarding}/progress/setup`, {
			token: staff.token,
			body: { currentStepCode: "SETUP-01", draftRef: "x".repeat(201) },
		}),
		400,
		"ONBOARDING_DRAFT_REF_INVALID",
	);

	const cleared = await req("DELETE", `${onboarding}/progress/setup`, {
		token: staff.token,
	});
	assert.deepEqual(cleared.body.data, { flowId: "setup", cleared: true });
	const clearedAgain = await req("DELETE", `${onboarding}/progress/setup`, {
		token: staff.token,
	});
	assert.deepEqual(clearedAgain.body.data, { flowId: "setup", cleared: false });
});
