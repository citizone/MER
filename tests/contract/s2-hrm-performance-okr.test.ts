import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { PerformanceService } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";
import { InMemoryPerformanceStore } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance-store";
import { StrategyOkrService } from "../../packages/backend-modules/src/groups/operations/modules/strategy-okr/application/strategy-okr.service";
import { InMemoryStrategyOkrStore } from "../../packages/backend-modules/src/groups/operations/modules/strategy-okr/application/strategy-okr-store";

// Sprint 2 group 5 (HRM + performance + OKR admin): list endpoints
// behind the Velzon admin tables must return newest first, and the
// employee create path the popup form uses must reject malformed
// phone/email server-side as well as in the UI.

const TENANT = "11111111-1111-4111-8111-111111111111";

/** Run fn with a monotonically increasing Date.now so createdAt differs. */
function withTickingClock(fn: () => void) {
	const original = Date.now;
	let tick = 1_700_000_000_000;
	Date.now = () => (tick += 1000);
	try {
		fn();
	} finally {
		Date.now = original;
	}
}

function makeHrm() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	return new HrmPayrollService(new InMemoryHrmPayrollStore(), {
		audit,
		outbox,
		accounting,
	});
}

test("s2 hrm: departments, employees, postings, candidates list newest first", () => {
	withTickingClock(() => {
		const hrm = makeHrm();
		hrm.createDepartment(TENANT, { code: "ENG", name: "Engineering" });
		hrm.createDepartment(TENANT, { code: "SAL", name: "Sales" });
		assert.deepEqual(
			hrm.listDepartments(TENANT).map((d) => d.code),
			["SAL", "ENG"],
		);

		hrm.createEmployee(TENANT, {
			code: "NV-001",
			fullName: "Nguyen Van A",
		});
		hrm.createEmployee(TENANT, { code: "NV-002", fullName: "Tran Thi B" });
		assert.deepEqual(
			hrm.listEmployees(TENANT).items.map((e) => e.code),
			["NV-002", "NV-001"],
		);

		hrm.createJobPosting(TENANT, { code: "JOB-1", title: "Developer" });
		const posting = hrm.createJobPosting(TENANT, {
			code: "JOB-2",
			title: "Designer",
		});
		assert.deepEqual(
			hrm.listJobPostings(TENANT).map((p) => p.code),
			["JOB-2", "JOB-1"],
		);

		hrm.createCandidate(TENANT, {
			postingId: posting.id,
			fullName: "Candidate One",
		});
		hrm.createCandidate(TENANT, {
			postingId: posting.id,
			fullName: "Candidate Two",
		});
		assert.deepEqual(
			hrm.listCandidates(TENANT).items.map((c) => c.fullName),
			["Candidate Two", "Candidate One"],
		);
	});
});

test("s2 hrm: attendance lists latest date first", () => {
	withTickingClock(() => {
		const hrm = makeHrm();
		const employee = hrm.createEmployee(TENANT, {
			code: "NV-001",
			fullName: "Nguyen Van A",
		});
		hrm.checkIn(TENANT, { employeeId: employee.id, date: "2026-12-08" });
		hrm.checkIn(TENANT, { employeeId: employee.id, date: "2026-12-10" });
		hrm.checkIn(TENANT, { employeeId: employee.id, date: "2026-12-09" });
		assert.deepEqual(
			hrm.listAttendance(TENANT).map((r) => r.date),
			["2026-12-10", "2026-12-09", "2026-12-08"],
		);
	});
});

test("s2 hrm: employee phone/email validated on create and update", () => {
	const hrm = makeHrm();
	assert.throws(() =>
		hrm.createEmployee(TENANT, {
			code: "NV-001",
			fullName: "Nguyen Van A",
			phone: "abc123",
		}),
	);
	assert.throws(() =>
		hrm.createEmployee(TENANT, {
			code: "NV-001",
			fullName: "Nguyen Van A",
			email: "not-an-email",
		}),
	);
	const employee = hrm.createEmployee(TENANT, {
		code: "NV-001",
		fullName: "Nguyen Van A",
		email: "a@congty.vn",
		phone: "0901234567",
	});
	assert.equal(employee.phone, "0901234567");
	assert.throws(() =>
		hrm.updateEmployee(TENANT, employee.id, { phone: "123" }),
	);
});

test("s2 performance: goals and commission rules list newest first", () => {
	withTickingClock(() => {
		const audit = new AuditStore();
		const outbox = new OutboxStore();
		const perf = new PerformanceService(new InMemoryPerformanceStore(), {
			audit,
			outbox,
		});
		const cycle = perf.createCycle(TENANT, {
			name: "Q4 review",
			period: "2026-Q4",
		});
		perf.addGoal(TENANT, {
			cycleId: cycle.id,
			employeeId: "emp-1",
			title: "First goal",
		});
		perf.addGoal(TENANT, {
			cycleId: cycle.id,
			employeeId: "emp-1",
			title: "Second goal",
		});
		assert.deepEqual(
			perf.listGoals(TENANT).map((g) => g.title),
			["Second goal", "First goal"],
		);

		perf.createCommissionRule(TENANT, { name: "Rule A", ratePercent: 2 });
		perf.createCommissionRule(TENANT, { name: "Rule B", ratePercent: 3 });
		assert.deepEqual(
			perf.listCommissionRules(TENANT).map((r) => r.name),
			["Rule B", "Rule A"],
		);
	});
});

test("s2 okr: objectives, key results, decisions list newest first", () => {
	withTickingClock(() => {
		const audit = new AuditStore();
		const outbox = new OutboxStore();
		const okr = new StrategyOkrService(new InMemoryStrategyOkrStore(), {
			audit,
			outbox,
		});
		okr.createObjective(TENANT, {
			cycleId: "2026-Q4",
			title: "First objective",
			ownerId: "owner-1",
		});
		const objective = okr.createObjective(TENANT, {
			cycleId: "2026-Q4",
			title: "Second objective",
			ownerId: "owner-1",
		});
		assert.deepEqual(
			okr.listObjectives(TENANT).map((o) => o.title),
			["Second objective", "First objective"],
		);

		okr.createKeyResult(TENANT, objective.id, {
			title: "First KR",
			unit: "%",
			baseline: 0,
			target: 100,
		});
		okr.createKeyResult(TENANT, objective.id, {
			title: "Second KR",
			unit: "%",
			baseline: 0,
			target: 100,
		});
		assert.deepEqual(
			okr.listKeyResults(TENANT, objective.id).map((kr) => kr.title),
			["Second KR", "First KR"],
		);

		okr.createDecision(TENANT, {
			title: "First decision",
			ownerId: "owner-1",
			reviewCycle: "2026-Q4",
			kpiMetric: "revenue",
		});
		okr.createDecision(TENANT, {
			title: "Second decision",
			ownerId: "owner-1",
			reviewCycle: "2026-Q4",
			kpiMetric: "revenue",
		});
		assert.deepEqual(
			okr.listDecisions(TENANT).map((d) => d.title),
			["Second decision", "First decision"],
		);
	});
});
