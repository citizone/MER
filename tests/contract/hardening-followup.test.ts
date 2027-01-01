import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { requireSessionActor } from "../../packages/backend-modules/src/shared/session-actor";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { DocumentsApprovalsService } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals.service";
import { InMemoryDocumentsApprovalsStore } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals-store";
import { DocumentsUp26Service } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/up26-p1.service";
import { DocumentsApprovalsController } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/presentation/http/documents-approvals.controller";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { generateTotp } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/totp";

const TENANT = "11111111-1111-4111-8111-111111111111";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
		`expected ApiError ${code}`,
	);
}

test("requireSessionActor: stamped header wins, missing stamp is 401 (no legacy fallback)", () => {
	assert.equal(requireSessionActor("account-1"), "account-1");
	assert.equal(requireSessionActor("  account-1  "), "account-1");
	throwsCode(() => requireSessionActor(undefined), "ACTOR_REQUIRED");
	throwsCode(() => requireSessionActor(""), "ACTOR_REQUIRED");
	throwsCode(() => requireSessionActor("   "), "ACTOR_REQUIRED");
});

test("approval decide: body actorId cannot impersonate the named approver without a session stamp", async () => {
	const store = new InMemoryDocumentsApprovalsStore();
	const documents = new DocumentsApprovalsService(store, {
		audit: new AuditStore(),
		outbox: new OutboxStore(),
	});
	const controller = new DocumentsApprovalsController(
		documents,
		new DocumentsUp26Service(store, documents),
	);
	const document = documents.createDocument(TENANT, {
		title: "PO approval",
		documentType: "purchase-order-approval",
		content: "Approve PO-0001",
	});
	const workflow = documents.startApproval(TENANT, document.id, {
		steps: [{ approverId: "director-1" }],
	});

	// Legacy account-less session: no stamped header, body claims to
	// be the director. Must be refused, not decided.
	await assert.rejects(
		controller.decide(TENANT, workflow.id, undefined, {
			decision: "approved",
			actorId: "director-1",
		}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "ACTOR_REQUIRED",
	);
	// Stamped as someone else: body claim is ignored, service refuses.
	await assert.rejects(
		controller.decide(TENANT, workflow.id, "staff-9", {
			decision: "approved",
			actorId: "director-1",
		}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "NOT_STEP_APPROVER",
	);
	// Stamped as the named approver: succeeds regardless of body.
	const decided = await controller.decide(TENANT, workflow.id, "director-1", {
		decision: "approved",
		actorId: "staff-9",
	});
	assert.equal(decided.data.status, "approved");
});

test("MFA challenge locks after five failures, even for the correct code", () => {
	let now = Date.UTC(2026, 0, 1);
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
		() => now,
	);
	const { account, inviteToken } = service.inviteStaff(TENANT, {
		email: "mfa@mer.example",
		displayName: "MFA User",
		invitedBy: "owner-1",
	});
	service.acceptInvite(TENANT, inviteToken, "Str0ng!Passw0rd");
	const { secret } = service.enrollMfa(TENANT, account.id);
	service.verifyMfaEnrollment(TENANT, account.id, generateTotp(secret, now));

	const wrong = generateTotp(secret, now) === "000000" ? "111111" : "000000";
	for (let attempt = 0; attempt < 5; attempt += 1) {
		assert.equal(
			service.verifyMfaChallenge(TENANT, account.id, wrong),
			false,
		);
	}
	// Locked: the correct code is refused during the lockout window.
	assert.equal(
		service.verifyMfaChallenge(
			TENANT,
			account.id,
			generateTotp(secret, now),
		),
		false,
	);
	// After the window the correct code works again.
	now += 16 * 60_000;
	assert.equal(
		service.verifyMfaChallenge(
			TENANT,
			account.id,
			generateTotp(secret, now),
		),
		true,
	);
});

test("null array elements in financial payloads are 400s, not TypeError 500s", () => {
	const accounting = new AccountingService(new InMemoryAccountingStore());
	throwsCode(
		() =>
			accounting.postEntry(TENANT, {
				memo: "null line",
				lines: [
					null,
					{ accountCode: "111", debit: 0, credit: 100 },
				] as never,
			}),
		"JOURNAL_LINE_INVALID",
	);

	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit: new AuditStore(), outbox: new OutboxStore(), accounting },
	);
	throwsCode(
		() =>
			finance.recordPayment(TENANT, {
				direction: "in",
				counterpartyId: "cust-1",
				method: "cash",
				amount: 100,
				allocations: [null] as never,
			}),
		"ALLOCATION_INVALID",
	);

	const store = new InMemoryDocumentsApprovalsStore();
	const documents = new DocumentsApprovalsService(store, {
		audit: new AuditStore(),
		outbox: new OutboxStore(),
	});
	const document = documents.createDocument(TENANT, {
		title: "Steps",
		documentType: "memo",
		content: "body",
	});
	throwsCode(
		() =>
			documents.startApproval(TENANT, document.id, {
				steps: [null] as never,
			}),
		"APPROVAL_STEP_APPROVER_REQUIRED",
	);
});

test("high-risk controllers require the session actor (source scan)", () => {
	const root = join(process.cwd(), "packages/backend-modules/src/groups");
	const expectations: Array<[string, string[]]> = [
		[
			"operations/modules/documents-approvals/presentation/http/documents-approvals.controller.ts",
			["up26DecideOneTap", "up26BulkSigning", "decide"],
		],
		[
			"operations/modules/executive-workspace/presentation/http/executive-workspace.controller.ts",
			["decideApproval"],
		],
		[
			"people/modules/hrm-payroll/presentation/http/hrm-payroll.controller.ts",
			["decideLeave", "postPayrollRun", "payPayrollRun"],
		],
		[
			"supply/modules/purchasing/presentation/http/purchasing.controller.ts",
			["approveOrder"],
		],
		[
			"finance/modules/finance-receivables/presentation/http/finance-receivables.controller.ts",
			[
				"recordPayment",
				"approveInstallmentContract",
				"rejectInstallmentContract",
			],
		],
		[
			"finance/modules/accounting/presentation/http/accounting.controller.ts",
			["postEntry"],
		],
	];
	for (const [relative, methods] of expectations) {
		const source = readFileSync(join(root, relative), "utf8");
		assert.ok(
			source.includes("requireSessionActor"),
			`${relative} must use requireSessionActor`,
		);
		const calls =
			source.split("requireSessionActor(actorHeader)").length - 1;
		assert.ok(
			calls >= methods.length,
			`${relative}: expected >= ${methods.length} guarded actions (${methods.join(", ")}), found ${calls}`,
		);
	}
});

test("public routes stay within the audited allowlist", () => {
	const root = join(process.cwd(), "packages/backend-modules/src");
	// Audited public surface: storefront SEO, headless (api-key),
	// site resolve, pre-auth chain, payment webhooks/IPN
	// (signature-verified before any state change), mer-platform
	// published-content delivery (no drafts/tenant identity) and
	// guest commerce (cart/checkout/order-tracking, access-token
	// scoped and per-IP rate limited — see http-hardening
	// GUEST_COMMERCE_SEGMENT).
	const allowed = new Set([
		"groups/ecommerce/modules/commerce-cart/presentation/http/commerce-cart.controller.ts",
		"groups/ecommerce/modules/commerce-checkout/presentation/http/commerce-checkout.controller.ts",
		"groups/ecommerce/modules/commerce-orders/presentation/http/commerce-orders.controller.ts",
		// Multivendor public shopfront: GET-only, fail-closed allowlist.
		"groups/ecommerce/modules/multivendor/presentation/http/multivendor.controller.ts",
		"groups/ecommerce/modules/product-seo/presentation/http/public-seo.controller.ts",
		"groups/finance/modules/bank-qr-payments/presentation/http/bank-qr-payments.controller.ts",
		"groups/finance/modules/payment-gateways/presentation/http/payment-gateways.controller.ts",
		"groups/finance/modules/wallet-payments/presentation/http/wallet-payments.controller.ts",
		"groups/system/modules/mer-platform/presentation/http/mer-platform-public.controller.ts",
		"groups/system/modules/headless-api/presentation/http/headless-public.controller.ts",
		"groups/system/modules/site-builder/presentation/http/public-site.controller.ts",
		"groups/system/modules/user-accounts/presentation/http/user-accounts.controller.ts",
	]);
	const found: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name.endsWith(".controller.ts")) {
				const source = readFileSync(path, "utf8");
				if (source.includes("PUBLIC_ROUTE, true")) {
					found.push(path.slice(root.length + 1));
				}
			}
		}
	};
	walk(root);
	assert.deepEqual(found.sort(), [...allowed].sort());
});
