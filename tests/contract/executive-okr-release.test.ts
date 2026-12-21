import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { DocumentsApprovalsService } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals.service";
import { InMemoryDocumentsApprovalsStore } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals-store";
import { ReportingAlertsService } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import { MockReportingNotifier } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-notifier";
import { StrategyOkrService } from "../../packages/backend-modules/src/groups/operations/modules/strategy-okr/application/strategy-okr.service";
import { InMemoryStrategyOkrStore } from "../../packages/backend-modules/src/groups/operations/modules/strategy-okr/application/strategy-okr-store";
import { ExecutiveWorkspaceService } from "../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace.service";
import { InMemoryExecutiveWorkspaceStore } from "../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace-store";
import { ReleaseProgressService } from "../../packages/backend-modules/src/groups/operations/modules/release-progress/application/release-progress.service";
import { InMemoryReleaseProgressStore } from "../../packages/backend-modules/src/groups/operations/modules/release-progress/application/release-progress-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";

const DAY_MS = 86_400_000;

function tenant(n: number): string {
	return `88888888-8888-4888-8888-8888888888${String(n).padStart(2, "0")}`;
}

/**
 * Phase-2 Batch 8 stack: strategy-okr, executive-workspace and
 * release-progress wired exactly as their Nest modules wire them —
 * the executive layer composes reporting-alerts, finance-receivables,
 * documents-approvals and strategy-okr through their public
 * services on the shared audit + outbox backbone, and user-accounts
 * gains the USR-09 credential verification endpoint.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const purchasing = new PurchasingService(new InMemoryPurchasingStore(), {
		audit,
		outbox,
		inventory,
	});
	const reporting = new ReportingAlertsService(
		new InMemoryReportingAlertsStore(),
		{
			audit,
			outbox,
			posSales: pos,
			inventory,
			purchasing,
			accounting,
			notifier: new MockReportingNotifier(),
		},
	);
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting },
	);
	const documents = new DocumentsApprovalsService(
		new InMemoryDocumentsApprovalsStore(),
		{ audit, outbox },
	);
	const okr = new StrategyOkrService(new InMemoryStrategyOkrStore(), {
		audit,
		outbox,
	});
	const executive = new ExecutiveWorkspaceService(
		new InMemoryExecutiveWorkspaceStore(),
		{ audit, reporting, finance, documents, okr },
	);
	const release = new ReleaseProgressService(
		new InMemoryReleaseProgressStore(),
		{ audit, outbox },
	);
	const accounts = new UserAccountsService(new InMemoryAccountStore(), audit);
	return {
		audit,
		outbox,
		accounting,
		inventory,
		pos,
		reporting,
		finance,
		documents,
		okr,
		executive,
		release,
		accounts,
	};
}

type Stack = ReturnType<typeof makeStack>;

function eventCount(s: Stack, tenantId: string, type: string): number {
	return s.outbox.list(tenantId, { type: type as never }).length;
}

function errorCode(fn: () => unknown): string {
	try {
		fn();
	} catch (error) {
		return (error as { code?: string }).code ?? String(error);
	}
	throw new Error("expected the call to throw");
}

test("OKR rollup math is exact and cascade allocation leaves the remainder visible (STR-01/02/03)", () => {
	const s = makeStack();
	const T = tenant(1);
	const parent = s.okr.createObjective(T, {
		cycleId: "2026-Q1",
		title: "Revenue 1B",
		ownerId: "ceo-1",
		unit: "VND",
		allocationTarget: 1_000_000_000,
		weight: 1,
	});
	const childA = s.okr.createObjective(T, {
		cycleId: "2026-Q1",
		title: "Team A",
		ownerId: "lead-a",
		parentObjectiveId: parent.id,
		allocationTarget: 600_000_000,
	});
	s.okr.createObjective(T, {
		cycleId: "2026-Q1",
		title: "Team B",
		ownerId: "lead-b",
		parentObjectiveId: parent.id,
		allocationTarget: 300_000_000,
	});
	// STR-02 acceptance: 1,000,000,000 - 600,000,000 - 300,000,000 = 100,000,000 unallocated.
	const parentView = s.okr.getObjective(T, parent.id);
	assert.equal(parentView.allocation.target, 1_000_000_000);
	assert.equal(parentView.allocation.allocated, 900_000_000);
	assert.equal(parentView.allocation.remaining, 100_000_000);
	assert.equal(parentView.children.length, 2);

	const kr1 = s.okr.createKeyResult(T, childA.id, {
		title: "Sales",
		unit: "VND",
		baseline: 0,
		target: 100,
		currentValue: 50,
		weight: 2,
	});
	const kr2 = s.okr.createKeyResult(T, childA.id, {
		title: "Churn reduction",
		unit: "%",
		direction: "decrease",
		baseline: 100,
		target: 20,
		currentValue: 60,
		weight: 1,
	});
	assert.equal(s.okr.getKeyResult(T, kr1.id).progress, 0.5);
	assert.equal(s.okr.getKeyResult(T, kr2.id).progress, 0.5);
	// Objective rollup: (0.5*2 + 0.5*1) / 3 = 0.5
	assert.equal(s.okr.getObjective(T, childA.id).progress, 0.5);

	const other = s.okr.createObjective(T, {
		cycleId: "2026-Q1",
		title: "Fully done",
		ownerId: "lead-c",
		weight: 3,
	});
	s.okr.createKeyResult(T, other.id, {
		title: "Done KR",
		unit: "tasks",
		baseline: 0,
		target: 10,
		currentValue: 10,
	});
	// Cycle rollup: objectives are parent (0 KRs -> 0, weight 1),
	// childA (0.5, weight 1), childB (0, weight 1), other (1, weight 3)
	// => (0 + 0.5 + 0 + 3) / 6 = 0.5833
	const scorecard = s.okr.getCycleScorecard(T, "2026-Q1");
	assert.equal(scorecard.progress, 0.5833);

	// STR-01: alignment must stay acyclic.
	assert.equal(
		errorCode(() =>
			s.okr.updateObjective(T, parent.id, {
				parentObjectiveId: childA.id,
			}),
		),
		"OBJECTIVE_ALIGNMENT_CYCLE",
	);
});

test("check-ins snapshot the target in force and target changes are versioned (STR-03)", () => {
	const s = makeStack();
	const T = tenant(2);
	const objective = s.okr.createObjective(T, {
		cycleId: "2026-Q1",
		title: "Growth",
		ownerId: "ceo-1",
	});
	const kr = s.okr.createKeyResult(T, objective.id, {
		title: "New customers",
		unit: "customers",
		baseline: 0,
		target: 100,
	});
	const first = s.okr.recordCheckIn(
		T,
		kr.id,
		{ value: 40, confidence: 0.6 },
		{ actorId: "lead-1" },
	);
	assert.equal(first.targetAtTime, 100);
	// A mid-cycle target change without a reason is refused.
	assert.equal(
		errorCode(() => s.okr.updateKeyResult(T, kr.id, { target: 120 })),
		"TARGET_CHANGE_REASON_REQUIRED",
	);
	const updated = s.okr.updateKeyResult(
		T,
		kr.id,
		{ target: 120, targetChangeReason: "Board raised the bar" },
		{ actorId: "ceo-1" },
	);
	assert.equal(updated.target, 120);
	assert.equal(updated.targetHistory.length, 2);
	assert.equal(updated.targetHistory[0]!.target, 100);
	assert.equal(updated.targetHistory[1]!.target, 120);
	assert.equal(updated.targetHistory[1]!.reason, "Board raised the bar");
	const second = s.okr.recordCheckIn(T, kr.id, {
		value: 60,
		confidence: 0.5,
	});
	assert.equal(second.targetAtTime, 120);
	// History is never rewritten: the first check-in still shows 100.
	// Lists are newest-first (admin principle), so 120 precedes 100.
	const checkIns = s.okr.listCheckIns(T, kr.id);
	assert.deepEqual(
		checkIns.map((entry) => entry.targetAtTime),
		[120, 100],
	);
	assert.equal(eventCount(s, T, "okr.check-in-recorded"), 2);
});

test("decision log requires measure, owner and review cycle; a missed decision spawns its follow-up (STR-06-T1/T2)", () => {
	const s = makeStack();
	const T = tenant(3);
	const objective = s.okr.createObjective(T, {
		cycleId: "2026-Q1",
		title: "Growth",
		ownerId: "ceo-1",
	});
	const kr = s.okr.createKeyResult(T, objective.id, {
		title: "Revenue",
		unit: "VND",
		baseline: 0,
		target: 500,
	});
	assert.equal(
		errorCode(() =>
			s.okr.createDecision(T, {
				title: "Raise prices",
				keyResultId: kr.id,
				ownerId: "",
				reviewCycle: "2026-Q2",
			}),
		),
		"DECISION_OWNER_REQUIRED",
	);
	assert.equal(
		errorCode(() =>
			s.okr.createDecision(T, {
				title: "Raise prices",
				ownerId: "ceo-1",
				reviewCycle: "2026-Q2",
			}),
		),
		"DECISION_MEASURE_REQUIRED",
	);
	const decision = s.okr.createDecision(T, {
		title: "Raise prices 5%",
		keyResultId: kr.id,
		ownerId: "ceo-1",
		reviewCycle: "2026-Q2",
		hypothesis: "Revenue grows without churn",
	});
	// The target snapshot is taken from the KR at decision time.
	assert.equal(decision.targetSnapshot, 500);
	const reviewed = s.okr.reviewDecision(T, decision.id, {
		outcome: "missed",
		action: "adjust",
		nextReviewCycle: "2026-Q3",
	});
	assert.equal(reviewed.decision.status, "adjusted");
	assert.equal(reviewed.decision.outcome, "missed");
	assert.ok(reviewed.followUp);
	assert.equal(reviewed.followUp?.previousDecisionId, decision.id);
	assert.equal(reviewed.followUp?.reviewCycle, "2026-Q3");
	assert.equal(reviewed.decision.followUpDecisionId, reviewed.followUp?.id);
	// A reviewed decision cannot be reviewed twice.
	assert.equal(
		errorCode(() =>
			s.okr.reviewDecision(T, decision.id, { outcome: "achieved" }),
		),
		"DECISION_ALREADY_REVIEWED",
	);
});

test("executive overview and briefing match the seeded module data (WS-03)", () => {
	const s = makeStack();
	const T = tenant(4);
	const warehouse = s.inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	s.pos.recordCompletedOrder(T, {
		shiftId: "shift-1",
		customerId: "customer-1",
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-A", quantity: 1, unitPrice: 1_000_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-batch8",
	});
	s.pos.recordCompletedOrder(T, {
		shiftId: "shift-1",
		customerId: "customer-1",
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-B", quantity: 1, unitPrice: 500_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-batch8",
	});
	const now = Date.now();
	s.finance.createReceivable(T, {
		sourceType: "test",
		sourceId: "ar-overdue",
		counterpartyId: "customer-1",
		dueDate: now - 10 * DAY_MS,
		subtotal: 1_000_000,
		vatAmount: 100_000,
	});
	s.finance.createReceivable(T, {
		sourceType: "test",
		sourceId: "ar-current",
		counterpartyId: "customer-2",
		dueDate: now + 10 * DAY_MS,
		subtotal: 500_000,
		vatAmount: 50_000,
	});
	const objective = s.okr.createObjective(T, {
		cycleId: "2026-Q1",
		title: "Growth",
		ownerId: "ceo-1",
	});
	s.okr.createKeyResult(T, objective.id, {
		title: "Revenue",
		unit: "VND",
		baseline: 0,
		target: 200,
		currentValue: 100,
	});
	const overview = s.executive.getOverview(T, { cycleId: "2026-Q1" });
	assert.equal(overview.revenue.value, 1_650_000);
	assert.equal(overview.orders.value, 2);
	assert.equal(overview.receivables.total, 1_650_000);
	assert.equal(overview.receivables.overdue, 1_100_000);
	assert.equal(overview.okrProgress?.progress, 0.5);
	const briefing = s.executive.getBriefing(T, { cycleId: "2026-Q1" });
	assert.ok(briefing.lines.some((line) => line.includes("1650000")));
	assert.ok(briefing.lines.some((line) => line.includes("50%")));
	// Workspace registry (WS-01/02): one layout per role.
	const workspace = s.executive.createWorkspace(T, {
		role: "owner",
		title: "Owner cockpit",
		widgetKeys: ["revenue", "alerts"],
		menuRoutes: ["/executive"],
		actions: ["executive.act"],
	});
	assert.equal(s.executive.listWorkspaces(T, { role: "owner" }).length, 1);
	assert.equal(
		errorCode(() =>
			s.executive.createWorkspace(T, { role: "owner", title: "Dupe" }),
		),
		"WORKSPACE_ROLE_TAKEN",
	);
	assert.equal(workspace.widgetKeys.length, 2);
});

test("approval decisions delegate to documents-approvals and change state only there (WS-05)", () => {
	const s = makeStack();
	const T = tenant(5);
	const document = s.documents.createDocument(T, {
		title: "PO approval",
		documentType: "purchase-order",
		sourceType: "purchasing",
		sourceId: "po-1",
		content: "approve me",
	});
	const workflow = s.documents.startApproval(T, document.id, {
		steps: [{ approverId: "boss-1" }],
	});
	const inbox = s.executive.listApprovals(T, { approverId: "boss-1" });
	assert.equal(inbox.length, 1);
	assert.equal(inbox[0]!.documentTitle, "PO approval");
	assert.ok(inbox[0]!.deeplink.includes(document.id));
	// Reading the inbox does not change the source document.
	assert.equal(s.documents.getDocument(T, document.id).status, "in-approval");
	// Another person cannot decide boss-1's step (enforced by the owner module).
	assert.equal(
		errorCode(() =>
			s.executive.decideApproval(
				T,
				workflow.id,
				{ decision: "approved" },
				{ actorId: "intruder-1" },
			),
		),
		"NOT_STEP_APPROVER",
	);
	const decided = s.executive.decideApproval(
		T,
		workflow.id,
		{ decision: "approved" },
		{ actorId: "boss-1" },
	);
	assert.equal(decided.status, "approved");
	// The state changed in documents-approvals, including its signature record.
	assert.equal(s.documents.getDocument(T, document.id).status, "approved");
	assert.equal(s.documents.listSignatures(T, document.id).length, 1);
	assert.equal(s.executive.listApprovals(T).length, 0);
	// The action inbox dedupes by source object.
	const items = s.executive.listActionItems(T, { actorId: "boss-1" });
	assert.equal(new Set(items.map((item) => item.key)).size, items.length);
});

test("release gates: deviation blocks a pass, progress rolls up, release waits for required gates (REL-01..06, REL-02-T2)", () => {
	const s = makeStack();
	const T = tenant(6);
	assert.equal(s.release.listGateTemplates().length, 6);
	const release = s.release.createRelease(T, {
		version: "2026.12",
		title: "December release",
		withStandardGates: true,
	});
	let progress = s.release.getProgress(T, release.id);
	assert.equal(progress.totalGates, 6);
	assert.equal(progress.progressPct, 0);
	assert.equal(progress.readyToRelease, false);
	// Cannot mark released while required gates are open.
	assert.equal(
		errorCode(() =>
			s.release.updateRelease(T, release.id, { status: "released" }),
		),
		"RELEASE_GATES_OPEN",
	);
	const gates = s.release.listGates(T, release.id);
	const e2e = gates.find((gate) => gate.gateKey === "e2e-transactions");
	assert.ok(e2e);
	// REL-02-T2: one unit of drift in the expected snapshot blocks the
	// pass and names the differing field; the deviation is stored.
	assert.equal(
		errorCode(() =>
			s.release.signOffGate(
				T,
				release.id,
				e2e.id,
				{
					decision: "passed",
					expectedSnapshot: { netRevenue: 420_000, stockUnits: 12 },
					actualSnapshot: { netRevenue: 419_999, stockUnits: 12 },
				},
				{ actorId: "qa-1" },
			),
		),
		"GATE_SNAPSHOT_DEVIATION",
	);
	const stored = s.release
		.listGates(T, release.id)
		.find((gate) => gate.id === e2e.id);
	assert.equal(stored?.status, "pending");
	assert.deepEqual(
		stored?.deviations.map((deviation) => deviation.field),
		["netRevenue"],
	);
	// With matching evidence the gate passes and emits the event.
	const passed = s.release.signOffGate(
		T,
		release.id,
		e2e.id,
		{
			decision: "passed",
			evidenceRef: "ci://run/42",
			expectedSnapshot: { netRevenue: 420_000, stockUnits: 12 },
			actualSnapshot: { netRevenue: 420_000, stockUnits: 12 },
		},
		{ actorId: "qa-1" },
	);
	assert.equal(passed.status, "passed");
	assert.equal(passed.deviations.length, 0);
	for (const gate of gates) {
		if (gate.id === e2e.id) continue;
		s.release.signOffGate(
			T,
			release.id,
			gate.id,
			{ decision: "passed", evidenceRef: "evidence://ok" },
			{ actorId: "qa-1" },
		);
	}
	progress = s.release.getProgress(T, release.id);
	assert.equal(progress.progressPct, 100);
	assert.equal(progress.readyToRelease, true);
	assert.equal(eventCount(s, T, "release.gate-passed"), 6);
	const released = s.release.updateRelease(T, release.id, {
		status: "released",
	});
	assert.equal(released.status, "released");
	const notes = s.release.getReleaseNotes(T, release.id);
	assert.ok(notes.notes.includes("2026.12"));
	assert.ok(notes.notes.includes("e2e-transactions"));
	assert.ok(notes.notes.includes("ready to release"));
});

test("USR-09 verify-credentials: success, constant-shape failure, lockout and audit (USR-09, CORE-02/10-T1)", () => {
	const s = makeStack();
	const T = tenant(7);
	const { account: customer, verificationToken } =
		s.accounts.registerCustomer(T, {
			email: "buyer@example.com",
			displayName: "Buyer",
			password: "Str0ng!Pass",
		});
	s.accounts.verifyEmail(T, verificationToken);
	assert.equal(customer.status, "invited");
	const ok = s.accounts.verifyCredentials(T, {
		email: "buyer@example.com",
		password: "Str0ng!Pass",
	});
	assert.equal(ok.credentialsVerified, true);
	assert.equal(ok.account.email, "buyer@example.com");
	assert.equal(ok.mfaRequired, false);

	// Owner accounts are never forced to enrol MFA.
	const invited = s.accounts.inviteStaff(T, {
		email: "owner@example.com",
		displayName: "Owner",
		role: "owner",
	});
	s.accounts.acceptInvite(T, invited.inviteToken, "Own3r!Passw0rd");
	const ownerOk = s.accounts.verifyCredentials(T, {
		email: "owner@example.com",
		password: "Own3r!Passw0rd",
	});
	assert.equal(ownerOk.mfaRequired, false);
	assert.equal(ownerOk.mfaEnabled, false);

	// Wrong password and unknown email are indistinguishable.
	const wrongPassword = errorCode(() =>
		s.accounts.verifyCredentials(T, {
			email: "buyer@example.com",
			password: "Wr0ng!Passw0rd",
		}),
	);
	const unknownEmail = errorCode(() =>
		s.accounts.verifyCredentials(T, {
			email: "ghost@example.com",
			password: "Wr0ng!Passw0rd",
		}),
	);
	assert.equal(wrongPassword, "INVALID_CREDENTIALS");
	assert.equal(unknownEmail, "INVALID_CREDENTIALS");

	// Lockout: 4 more failures on the customer account reach the
	// 5-attempt policy (1 already recorded above), then even the
	// correct password is refused while locked.
	for (let attempt = 0; attempt < 4; attempt += 1) {
		assert.equal(
			errorCode(() =>
				s.accounts.verifyCredentials(T, {
					email: "buyer@example.com",
					password: "Wr0ng!Passw0rd",
				}),
			),
			"INVALID_CREDENTIALS",
		);
	}
	assert.equal(
		errorCode(() =>
			s.accounts.verifyCredentials(T, {
				email: "buyer@example.com",
				password: "Str0ng!Pass",
			}),
		),
		"ACCOUNT_LOCKED",
	);

	// Both outcomes are in the audit trail.
	const actions = s.audit
		.query(T, {}, { pageSize: 100 })
		.items.map((event) => event.action);
	assert.ok(actions.includes("user-account.login_succeeded"));
	assert.ok(actions.includes("user-account.login_failed"));

	// CORE-10-T1: the role preview shows the real permission set
	// before any assignment happens; no role forces MFA.
	const roles = s.accounts.listRolePermissions();
	const owner = roles.find((entry) => entry.role === "owner");
	assert.ok(owner?.permissions.includes("user-accounts.manage"));
	assert.equal(owner?.mfaRequired, false);
	const customerRole = roles.find((entry) => entry.role === "customer");
	assert.deepEqual(customerRole?.permissions, []);
});
