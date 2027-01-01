import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { diffObjects } from "../../packages/backend-platform/src/audit/diff";
import { redactText } from "../../packages/backend-platform/src/observability/redaction";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { MockAccountMailer } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-mail";
import { Up26AccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/up26-accounts.service";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";

const TENANT = "11111111-1111-4111-8111-111111111111";

test("diff changes deep-redact nested secrets, not only top-level fields", () => {
	const changes = diffObjects(
		{
			settings: { apiKey: "old-key", region: "vn" },
			items: [{ token: "old-token", qty: 1 }],
			signingKey: "old-signing",
			credentials: { user: "u", pass: "p" },
		},
		{
			settings: { apiKey: "new-key", region: "vn" },
			items: [{ token: "new-token", qty: 2 }],
			signingKey: "new-signing",
			credentials: { user: "u", pass: "p2" },
		},
	);
	const serialized = JSON.stringify(changes);
	for (const secret of [
		"old-key",
		"new-key",
		"old-token",
		"new-token",
		"old-signing",
		"new-signing",
	]) {
		assert.ok(!serialized.includes(secret), `leaked ${secret}`);
	}
	assert.ok(serialized.includes("[REDACTED]"));
	assert.ok(serialized.includes("vn"));
});

test("redactText masks JWT, Basic auth and secret query params", () => {
	const jwt =
		"eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signaturepart123";
	const out = redactText(
		`cb https://x.test/hook?token=abc123&ok=1 Authorization: Basic dXNlcjpwYXNz ${jwt}`,
	);
	assert.ok(!out.includes("abc123"));
	assert.ok(!out.includes("dXNlcjpwYXNz"));
	assert.ok(!out.includes(jwt));
	assert.ok(out.includes("ok=1"));
});

test("login_failed audited (denied) for unknown email without storing it", () => {
	const audit = new AuditStore();
	const accounts = new UserAccountsService(new InMemoryAccountStore(), audit);
	assert.throws(
		() =>
			accounts.verifyCredentials(TENANT, {
				email: "ghost@example.com",
				password: "Wrong!Pass123",
			}),
		/Invalid email or password/,
	);
	const denied = audit.query(TENANT, { result: "denied" }).items;
	assert.equal(denied.length, 1);
	assert.equal(denied[0]?.action, "user-account.login_failed");
	assert.equal(denied[0]?.actorId, "unknown");
	assert.ok(!JSON.stringify(denied[0]).includes("ghost@example.com"));
	assert.ok(!JSON.stringify(denied[0]).includes("Wrong!Pass123"));
});

test("OTP login failure + data-scope change audited with before/after and granter", async () => {
	const audit = new AuditStore();
	const store = new InMemoryAccountStore();
	const mailer = new MockAccountMailer();
	const accounts = new UserAccountsService(store, audit);
	const up26 = new Up26AccountsService(store, accounts, mailer, audit);
	const { account, verificationToken } = accounts.registerCustomer(TENANT, {
		email: "buyer@example.com",
		displayName: "Buyer",
		password: "Buy3r!Passw0rd",
	});
	accounts.verifyEmail(TENANT, verificationToken);

	up26.requestLoginOtp(TENANT, "buyer@example.com");
	assert.equal(mailer.sentOtp.length, 1);
	await assert.rejects(
		() =>
			up26.verifyLoginOtp(TENANT, {
				email: "buyer@example.com",
				code: "000000-wrong",
				deviceLabel: "Phone",
			}),
		/OTP/,
	);
	const otpDenied = audit
		.query(TENANT, { result: "denied" }, { pageSize: 50 })
		.items.filter(
			(event) => event.action === "user-account.otp_login_failed",
		);
	assert.equal(otpDenied.length, 1);
	assert.ok(
		!JSON.stringify(otpDenied[0]).includes(mailer.sentOtp[0]!.otpCode),
	);

	up26.setDataScope(TENANT, account.id, {
		branchIds: ["branch-1"],
		actorId: "admin-1",
	});
	const scopeEvent = audit
		.query(TENANT, {}, { pageSize: 50 })
		.items.find(
			(event) => event.action === "permission.data_scope_changed",
		);
	assert.equal(scopeEvent?.grantedById, "admin-1");
	assert.deepEqual(scopeEvent?.before?.branchIds, []);
	assert.deepEqual(scopeEvent?.after?.branchIds, ["branch-1"]);
	assert.ok(
		scopeEvent?.changes.some((change) => change.field === "branchIds"),
	);
	assert.equal(audit.verifyChain(TENANT), true);
});
