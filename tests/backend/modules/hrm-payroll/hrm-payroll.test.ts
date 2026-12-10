import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
let department: any;
let position: any;
let employee: any;
let contract: any;
const base = () => `/orgs/${tenant}/hrm`;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
});
after(async () => {
	await api.close();
});

async function post(path: string, body: Record<string, unknown>, status = 201) {
	const res = await api.request("POST", `${base()}${path}`, {
		token: owner.token,
		body,
	});
	assert.equal(res.status, status, `${path} ${JSON.stringify(res.body)}`);
	assertEnvelope(res.body, path);
	return res.body.data;
}

test("route matrix: auth, cross-tenant, staff permission, owner probes", async () => {
	const routes = await runRouteMatrix(api, "hrm-payroll", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 49);
});

test("store org config: default, update, invalid model", async () => {
	const initial = await api.request("GET", `${base()}/store-org-config`, {
		token: owner.token,
	});
	assert.equal(initial.body.data.model, "specialist");
	const updated = await api.request("PUT", `${base()}/store-org-config`, {
		token: owner.token,
		body: { model: "all-in-one", actorId: staff.accountId },
	});
	assert.equal(updated.body.data.model, "all-in-one");
	const invalid = await api.request("PUT", `${base()}/store-org-config`, {
		token: owner.token,
		body: { model: "alien" },
	});
	assert.equal(invalid.status, 400);
	const nullBody = await api.request("PUT", `${base()}/store-org-config`, {
		token: owner.token,
		rawBody: "null",
	});
	assert.equal(nullBody.status, 400);
});

test("departments and positions: CRUD, duplicate code, parent cycle", async () => {
	department = await post("/departments", { code: "kd", name: "Kinh doanh" });
	assert.equal(department.code, "KD");
	const child = await post("/departments", {
		code: "KD-ONLINE",
		name: "Kinh doanh online",
		parentId: department.id,
	});
	const duplicate = await api.request("POST", `${base()}/departments`, {
		token: owner.token,
		body: { code: "KD", name: "Trung" },
	});
	assert.equal(duplicate.status, 409);
	const orphan = await api.request("POST", `${base()}/departments`, {
		token: owner.token,
		body: { code: "XX", name: "X", parentId: randomUUID() },
	});
	assert.equal(orphan.status, 404);
	const cycle = await api.request(
		"PATCH",
		`${base()}/departments/${department.id}`,
		{ token: owner.token, body: { parentId: child.id } },
	);
	assert.equal(cycle.status, 400);
	assert.equal(cycle.body.error.code, "DEPARTMENT_PARENT_CYCLE");
	const selfParent = await api.request(
		"PATCH",
		`${base()}/departments/${department.id}`,
		{ token: owner.token, body: { parentId: department.id } },
	);
	assert.equal(selfParent.status, 400);
	const renamed = await api.request(
		"PATCH",
		`${base()}/departments/${child.id}`,
		{ token: owner.token, body: { name: "Online" } },
	);
	assert.equal(renamed.body.data.name, "Online");
	const list = await api.request("GET", `${base()}/departments`, {
		token: owner.token,
	});
	assert.equal(list.body.data[0].id, child.id, "newest first");
	const got = await api.request(
		"GET",
		`${base()}/departments/${department.id}`,
		{ token: owner.token },
	);
	assert.equal(got.body.data.code, "KD");

	position = await post("/positions", {
		code: "nvkd",
		title: "Nhan vien kinh doanh",
		departmentId: department.id,
	});
	assert.equal(position.code, "NVKD");
	const dupPosition = await api.request("POST", `${base()}/positions`, {
		token: owner.token,
		body: { code: "NVKD", title: "Trung" },
	});
	assert.equal(dupPosition.status, 409);
	const positions = await api.request(
		"GET",
		`${base()}/positions?departmentId=${department.id}`,
		{ token: owner.token },
	);
	assert.equal(positions.body.data.length, 1);
	const gotPosition = await api.request(
		"GET",
		`${base()}/positions/${position.id}`,
		{ token: owner.token },
	);
	assert.equal(gotPosition.body.data.id, position.id);
});

test("employees and contracts: CRUD, validation, duplicates, search, pagination", async () => {
	employee = await post("/employees", {
		code: "nv-001",
		fullName: "Nguyen Van A",
		email: "a@example.com",
		phone: "0903333001",
		departmentId: department.id,
		positionId: position.id,
	});
	assert.equal(employee.code, "NV-001");
	assert.equal(employee.status, "active");
	const second = await post("/employees", {
		code: "NV-002",
		fullName: "Tran Thi B",
		departmentId: department.id,
	});
	for (const body of [
		{},
		{ code: "NV-001", fullName: "Trung ma" },
		{ code: "NV-003", fullName: "" },
		{ code: "NV-003", fullName: "X", email: "bad" },
		{ code: "NV-003", fullName: "X", phone: "123" },
		{ code: "NV-003", fullName: "X", departmentId: randomUUID() },
		{ code: "NV-003", fullName: "X", hiredAt: "yesterday" },
		{ code: "NV-003", fullName: "X", userId: { id: 1 } },
		{ code: "x".repeat(10_001), fullName: "X" },
	]) {
		const res = await api.request("POST", `${base()}/employees`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${res.status}`);
		assertEnvelope(res.body, "employee validation");
	}
	const page = await api.request(
		"GET",
		`${base()}/employees?search=nguyen&page=1&pageSize=1`,
		{ token: owner.token },
	);
	assert.equal(page.body.data.total, 1);
	assert.equal(page.body.data.items[0].id, employee.id);
	const all = await api.request("GET", `${base()}/employees?pageSize=1`, {
		token: owner.token,
	});
	assert.equal(all.body.data.items[0].id, second.id, "newest first");
	const badStatusFilter = await api.request(
		"GET",
		`${base()}/employees?status=alien`,
		{ token: owner.token },
	);
	assert.equal(badStatusFilter.status, 400);
	const injection = await api.request(
		"GET",
		`${base()}/employees?search=${encodeURIComponent("' OR 1=1 --")}`,
		{ token: owner.token },
	);
	assert.equal(injection.body.data.total, 0);
	const badPatch = await api.request(
		"PATCH",
		`${base()}/employees/${employee.id}`,
		{ token: owner.token, body: { status: "alien" } },
	);
	assert.equal(badPatch.status, 400);
	const patched = await api.request(
		"PATCH",
		`${base()}/employees/${employee.id}`,
		{ token: owner.token, body: { phone: "0903333009" } },
	);
	assert.equal(patched.body.data.phone, "0903333009");

	for (const body of [
		{ employeeId: employee.id, type: "alien", baseSalary: 1000 },
		{ employeeId: employee.id, type: "fixed-term", baseSalary: -1 },
		{ employeeId: employee.id, type: "fixed-term", baseSalary: 1.5 },
		{ employeeId: employee.id, type: "fixed-term", baseSalary: "1000" },
		{
			employeeId: employee.id,
			type: "fixed-term",
			baseSalary: 1000,
			startDate: 2000,
			endDate: 1000,
		},
		{ employeeId: randomUUID(), type: "fixed-term", baseSalary: 1000 },
	]) {
		const res = await api.request("POST", `${base()}/contracts`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
	}
	contract = await post("/contracts", {
		employeeId: employee.id,
		type: "fixed-term",
		baseSalary: 20_000_000,
		allowances: 1_000_000,
		overtimeRatePerHour: 100_000,
	});
	assert.equal(contract.status, "active");
	const secondContract = await api.request("POST", `${base()}/contracts`, {
		token: owner.token,
		body: { employeeId: employee.id, type: "indefinite", baseSalary: 1 },
	});
	assert.equal(secondContract.status, 409);
	const contracts = await api.request(
		"GET",
		`${base()}/contracts?employeeId=${employee.id}`,
		{ token: owner.token },
	);
	assert.equal(contracts.body.data.length, 1);
	const gotContract = await api.request(
		"GET",
		`${base()}/contracts/${contract.id}`,
		{ token: owner.token },
	);
	assert.equal(gotContract.body.data.id, contract.id);
});

test("attendance and leave lifecycle with actor spoofing guard", async () => {
	const day = "2026-02-02";
	const at = (hour: number) => Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`);
	const outFirst = await api.request("POST", `${base()}/attendance/check-out`, {
		token: owner.token,
		body: { employeeId: employee.id, date: day, at: at(17) },
	});
	assert.equal(outFirst.status, 409);
	const checkedIn = await post("/attendance/check-in", {
		employeeId: employee.id,
		date: day,
		at: at(8),
	});
	assert.equal(checkedIn.checkInAt, at(8));
	const duplicateIn = await api.request("POST", `${base()}/attendance/check-in`, {
		token: owner.token,
		body: { employeeId: employee.id, date: day, at: at(9) },
	});
	assert.equal(duplicateIn.status, 409);
	const earlyOut = await api.request("POST", `${base()}/attendance/check-out`, {
		token: owner.token,
		body: { employeeId: employee.id, date: day, at: at(7) },
	});
	assert.equal(earlyOut.status, 400);
	const checkedOut = await post("/attendance/check-out", {
		employeeId: employee.id,
		date: day,
		at: at(17),
	});
	assert.equal(checkedOut.workedMinutes, 540);
	const duplicateOut = await api.request("POST", `${base()}/attendance/check-out`, {
		token: owner.token,
		body: { employeeId: employee.id, date: day, at: at(18) },
	});
	assert.equal(duplicateOut.status, 409);
	for (const body of [
		{ employeeId: employee.id, date: "2026-02-30" },
		{ employeeId: employee.id, date: "02/02/2026" },
		{ employeeId: employee.id, date: "2026-02-03", at: "8am" },
		{ employeeId: randomUUID(), date: "2026-02-03" },
	]) {
		const res = await api.request("POST", `${base()}/attendance/check-in`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
	}
	const attendance = await api.request(
		"GET",
		`${base()}/attendance?employeeId=${employee.id}&from=2026-02-01&to=2026-02-28`,
		{ token: owner.token },
	);
	assert.equal(attendance.body.data.length, 1);
	const badRange = await api.request("GET", `${base()}/attendance?from=bad`, {
		token: owner.token,
	});
	assert.equal(badRange.status, 400);

	for (const body of [
		{ employeeId: employee.id, type: "alien", startDate: "2026-02-10", endDate: "2026-02-11" },
		{ employeeId: employee.id, type: "annual", startDate: "2026-02-11", endDate: "2026-02-10" },
		{ employeeId: employee.id, type: "annual", startDate: "2026-02-30", endDate: "2026-03-01" },
		{ employeeId: employee.id, type: "annual", paid: "yes", startDate: "2026-02-10", endDate: "2026-02-11" },
	]) {
		const res = await api.request("POST", `${base()}/leave-requests`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const unpaid = await post("/leave-requests", {
		employeeId: employee.id,
		type: "unpaid",
		startDate: "2026-02-10",
		endDate: "2026-02-11",
		reason: "Viec rieng",
	});
	assert.equal(unpaid.days, 2);
	assert.equal(unpaid.paid, false);
	assert.equal(unpaid.status, "draft");
	const badDecision = await api.request(
		"POST",
		`${base()}/leave-requests/${unpaid.id}/decide`,
		{ token: owner.token, body: { decision: "maybe" } },
	);
	assert.equal(badDecision.status, 400);
	const decided = await post(`/leave-requests/${unpaid.id}/decide`, {
		decision: "approved",
		actorId: staff.accountId, // spoof: session actor must be recorded
	});
	assert.equal(decided.status, "approved");
	assert.equal(decided.decidedBy, owner.accountId);
	const decideAgain = await api.request(
		"POST",
		`${base()}/leave-requests/${unpaid.id}/decide`,
		{ token: owner.token, body: { decision: "rejected" } },
	);
	assert.equal(decideAgain.status, 409);
	const leaveList = await api.request(
		"GET",
		`${base()}/leave-requests?employeeId=${employee.id}&status=approved`,
		{ token: owner.token },
	);
	assert.equal(leaveList.body.data.total, 1);
	const gotLeave = await api.request(
		"GET",
		`${base()}/leave-requests/${unpaid.id}`,
		{ token: owner.token },
	);
	assert.equal(gotLeave.body.data.id, unpaid.id);

	const eligible = await api.request(
		"GET",
		`${base()}/employees/${employee.id}/shift-eligibility?date=2026-02-12`,
		{ token: owner.token },
	);
	assert.equal(eligible.body.data.eligible, true);
	const onLeave = await api.request(
		"GET",
		`${base()}/employees/${employee.id}/shift-eligibility?date=2026-02-10`,
		{ token: owner.token },
	);
	assert.equal(onLeave.body.data.eligible, false);
	assert.deepEqual(onLeave.body.data.reasons, ["on-approved-leave"]);
	const badDate = await api.request(
		"GET",
		`${base()}/employees/${employee.id}/shift-eligibility?date=2026-02-30`,
		{ token: owner.token },
	);
	assert.equal(badDate.status, 400);
});

test("payroll run lifecycle: create, commissions, post, pay, explanation, flow", async () => {
	for (const body of [
		{},
		{ period: "2026-13" },
		{ period: "02-2026" },
		{ period: "2026-02", workingDays: 0 },
		{ period: "2026-02", workingDays: 1.5 },
		{ period: "2026-02", adjustments: "none" },
		{ period: "2026-02", adjustments: [null] },
		{ period: "2026-02", adjustments: [{ employeeId: employee.id, overtimeHours: -1 }] },
		{ period: "2026-02", adjustments: [{ employeeId: employee.id, otherDeductions: -5 }] },
	]) {
		const res = await api.request("POST", `${base()}/payroll-runs`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const run = await post("/payroll-runs", {
		period: "2026-02",
		workingDays: 22,
		adjustments: [{ employeeId: employee.id, overtimeHours: 4 }],
	});
	assert.equal(run.status, "draft");
	assert.equal(run.payslips.length, 1);
	const payslip = run.payslips[0];
	assert.equal(payslip.employeeId, employee.id);
	assert.equal(payslip.unpaidLeaveDays, 2);
	assert.equal(payslip.overtimeHours, 4);
	assert.ok(payslip.grossPay > 0 && payslip.netPay > 0);
	assert.equal(run.totals.netTotal, payslip.netPay);
	const duplicate = await api.request("POST", `${base()}/payroll-runs`, {
		token: owner.token,
		body: { period: "2026-02" },
	});
	assert.equal(duplicate.status, 409);
	const payDraft = await api.request(
		"POST",
		`${base()}/payroll-runs/${run.id}/pay`,
		{ token: owner.token, body: {} },
	);
	assert.equal(payDraft.status, 409);
	const commissions = await post(`/payroll-runs/${run.id}/include-commissions`, {});
	assert.deepEqual(commissions.includedAccrualIds, []);
	assert.equal(commissions.totalCommission, 0);
	assert.equal(commissions.run.id, run.id);

	const flowDraft = await api.request(
		"GET",
		`${base()}/payroll-runs/${run.id}/flow`,
		{ token: owner.token },
	);
	assert.equal(flowDraft.body.data.nextStep, "post");
	assert.equal(flowDraft.body.data.netPayableToEmployees, run.totals.netTotal);

	const posted = await post(`/payroll-runs/${run.id}/post`, {
		actorId: staff.accountId,
	});
	assert.equal(posted.status, "posted");
	assert.ok(posted.journalEntryId);
	const postedAgain = await post(`/payroll-runs/${run.id}/post`, {});
	assert.equal(postedAgain.journalEntryId, posted.journalEntryId);
	const includeLate = await api.request(
		"POST",
		`${base()}/payroll-runs/${run.id}/include-commissions`,
		{ token: owner.token, body: {} },
	);
	assert.equal(includeLate.status, 409);
	const paid = await post(`/payroll-runs/${run.id}/pay`, {});
	assert.equal(paid.status, "paid");
	assert.ok(paid.paymentJournalEntryId);
	const paidAgain = await post(`/payroll-runs/${run.id}/pay`, {});
	assert.equal(paidAgain.paymentJournalEntryId, paid.paymentJournalEntryId);
	const postPaid = await api.request(
		"POST",
		`${base()}/payroll-runs/${run.id}/post`,
		{ token: owner.token, body: {} },
	);
	assert.equal(postPaid.status, 409);

	const runs = await api.request("GET", `${base()}/payroll-runs`, {
		token: owner.token,
	});
	assert.equal(runs.body.data[0].id, run.id);
	const gotRun = await api.request("GET", `${base()}/payroll-runs/${run.id}`, {
		token: owner.token,
	});
	assert.equal(gotRun.body.data.status, "paid");
	const payslips = await api.request(
		"GET",
		`${base()}/payroll-runs/${run.id}/payslips`,
		{ token: owner.token },
	);
	assert.equal(payslips.body.data.length, 1);

	const nextRun = await post("/payroll-runs", { period: "2026-03", workingDays: 22 });
	const explanation = await api.request(
		"GET",
		`${base()}/payroll-runs/${nextRun.id}/payslips/${employee.id}/explanation`,
		{ token: owner.token },
	);
	assert.equal(explanation.status, 200);
	assert.equal(explanation.body.data.previousPeriod, "2026-02");
	assert.ok(explanation.body.data.differences.length > 0);
	assert.ok(explanation.body.data.reasons.length > 0);
	const missingPayslip = await api.request(
		"GET",
		`${base()}/payroll-runs/${nextRun.id}/payslips/${randomUUID()}/explanation`,
		{ token: owner.token },
	);
	assert.equal(missingPayslip.status, 404);
	const flow = await api.request(
		"GET",
		`${base()}/payroll-runs/${run.id}/flow`,
		{ token: owner.token },
	);
	assert.equal(flow.body.data.nextStep, "done");
	assert.equal(flow.body.data.accounting.posted, true);
});

test("contract end and terminated employee guards", async () => {
	const ended = await post(`/contracts/${contract.id}/end`, {});
	assert.equal(ended.status, "ended");
	const endAgain = await api.request(
		"POST",
		`${base()}/contracts/${contract.id}/end`,
		{ token: owner.token, body: {} },
	);
	assert.equal(endAgain.status, 409);
	const eligibility = await api.request(
		"GET",
		`${base()}/employees/${employee.id}/shift-eligibility?date=2026-04-01`,
		{ token: owner.token },
	);
	assert.deepEqual(eligibility.body.data.reasons, ["no-active-contract"]);
	const terminated = await api.request(
		"PATCH",
		`${base()}/employees/${employee.id}`,
		{ token: owner.token, body: { status: "terminated" } },
	);
	assert.equal(terminated.body.data.status, "terminated");
	const contractForTerminated = await api.request("POST", `${base()}/contracts`, {
		token: owner.token,
		body: { employeeId: employee.id, type: "indefinite", baseSalary: 1000 },
	});
	assert.equal(contractForTerminated.status, 409);
	// Restore for later suites in this file.
	await api.request("PATCH", `${base()}/employees/${employee.id}`, {
		token: owner.token,
		body: { status: "active" },
	});
	contract = await post("/contracts", {
		employeeId: employee.id,
		type: "indefinite",
		baseSalary: 20_000_000,
	});
});

test("recruitment pipeline: posting, candidate stages, conversion idempotency", async () => {
	const posting = await post("/job-postings", {
		code: "job-01",
		title: "Nhan vien kinh doanh",
		departmentId: department.id,
		positionId: position.id,
		openings: 2,
	});
	assert.equal(posting.code, "JOB-01");
	assert.equal(posting.status, "open");
	const duplicate = await api.request("POST", `${base()}/job-postings`, {
		token: owner.token,
		body: { code: "JOB-01", title: "Trung" },
	});
	assert.equal(duplicate.status, 409);
	const badOpenings = await api.request("POST", `${base()}/job-postings`, {
		token: owner.token,
		body: { code: "JOB-02", title: "X", openings: 0 },
	});
	assert.equal(badOpenings.status, 400);
	const badStatus = await api.request(
		"PATCH",
		`${base()}/job-postings/${posting.id}`,
		{ token: owner.token, body: { status: "alien" } },
	);
	assert.equal(badStatus.status, 400);
	const badFilter = await api.request("GET", `${base()}/job-postings?status=alien`, {
		token: owner.token,
	});
	assert.equal(badFilter.status, 400);
	const postings = await api.request("GET", `${base()}/job-postings?status=open`, {
		token: owner.token,
	});
	assert.equal(postings.body.data[0].id, posting.id);
	const gotPosting = await api.request(
		"GET",
		`${base()}/job-postings/${posting.id}`,
		{ token: owner.token },
	);
	assert.equal(gotPosting.body.data.id, posting.id);

	for (const body of [
		{ postingId: posting.id, fullName: "" },
		{ postingId: posting.id, fullName: "X", email: "bad" },
		{ postingId: posting.id, fullName: "X", phone: "123" },
		{ postingId: randomUUID(), fullName: "X" },
	]) {
		const res = await api.request("POST", `${base()}/candidates`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500);
	}
	const candidate = await post("/candidates", {
		postingId: posting.id,
		fullName: "Ung Vien A",
		email: "uv@example.com",
		phone: "0903333002",
	});
	assert.equal(candidate.stage, "applied");
	const convertEarly = await api.request(
		"POST",
		`${base()}/candidates/${candidate.id}/convert-to-employee`,
		{ token: owner.token, body: {} },
	);
	assert.equal(convertEarly.status, 409);
	const backward = await api.request(
		"POST",
		`${base()}/candidates/${candidate.id}/stage`,
		{ token: owner.token, body: { stage: "applied" } },
	);
	assert.equal(backward.status, 409);
	const alienStage = await api.request(
		"POST",
		`${base()}/candidates/${candidate.id}/stage`,
		{ token: owner.token, body: { stage: "alien" } },
	);
	assert.equal(alienStage.status, 400);
	for (const stage of ["screening", "interview", "offer", "hired"]) {
		const moved = await post(`/candidates/${candidate.id}/stage`, { stage });
		assert.equal(moved.stage, stage);
	}
	const terminal = await api.request(
		"POST",
		`${base()}/candidates/${candidate.id}/stage`,
		{ token: owner.token, body: { stage: "rejected", rejectionReason: "x" } },
	);
	assert.equal(terminal.status, 409);
	const converted = await post(`/candidates/${candidate.id}/convert-to-employee`, {});
	assert.equal(converted.fullName, "Ung Vien A");
	assert.equal(converted.departmentId, department.id);
	const convertedAgain = await post(
		`/candidates/${candidate.id}/convert-to-employee`,
		{},
	);
	assert.equal(convertedAgain.id, converted.id);

	const rejected = await post("/candidates", {
		postingId: posting.id,
		fullName: "Ung Vien B",
	});
	const noReason = await api.request(
		"POST",
		`${base()}/candidates/${rejected.id}/stage`,
		{ token: owner.token, body: { stage: "rejected" } },
	);
	assert.equal(noReason.status, 400);
	const rejectedDone = await post(`/candidates/${rejected.id}/stage`, {
		stage: "rejected",
		rejectionReason: "Chua phu hop",
	});
	assert.equal(rejectedDone.stage, "rejected");
	const candidates = await api.request(
		"GET",
		`${base()}/candidates?postingId=${posting.id}&stage=hired`,
		{ token: owner.token },
	);
	assert.equal(candidates.body.data.total, 1);
	const gotCandidate = await api.request(
		"GET",
		`${base()}/candidates/${candidate.id}`,
		{ token: owner.token },
	);
	assert.equal(gotCandidate.body.data.employeeId, converted.id);

	const closed = await api.request("PATCH", `${base()}/job-postings/${posting.id}`, {
		token: owner.token,
		body: { status: "closed" },
	});
	assert.equal(closed.body.data.status, "closed");
	const lateCandidate = await api.request("POST", `${base()}/candidates`, {
		token: owner.token,
		body: { postingId: posting.id, fullName: "Muon" },
	});
	assert.equal(lateCandidate.status, 409);
});

test("UP26 attendance sites, QR/GPS/face punch, shift-day computation", async () => {
	for (const body of [
		{},
		{ name: "HQ", latitude: 91, longitude: 106 },
		{ name: "HQ", latitude: "10", longitude: 106 },
		{ name: "HQ", latitude: 10, longitude: 106, radiusMeters: 1 },
	]) {
		const res = await api.request("POST", `${base()}/attendance/sites`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const site = await post("/attendance/sites", {
		name: "Van phong",
		latitude: 10.7769,
		longitude: 106.7009,
		radiusMeters: 200,
	});
	assert.equal(site.qrSecret, undefined, "secret never exposed");
	const sites = await api.request("GET", `${base()}/attendance/sites`, {
		token: owner.token,
	});
	assert.equal(sites.body.data[0].id, site.id);
	const qr = await api.request(
		"GET",
		`${base()}/attendance/sites/${site.id}/qr-token`,
		{ token: owner.token },
	);
	assert.equal(typeof qr.body.data.token, "string");
	assert.ok(qr.body.data.expiresAt > Date.now());

	const badQr = await api.request("POST", `${base()}/attendance/punch`, {
		token: owner.token,
		body: {
			employeeId: employee.id,
			date: "2026-02-03",
			direction: "check-in",
			method: "qr",
			siteId: site.id,
			qrToken: "forged",
		},
	});
	assert.equal(badQr.status, 403);
	const qrPunch = await post("/attendance/punch", {
		employeeId: employee.id,
		date: "2026-02-03",
		direction: "check-in",
		method: "qr",
		siteId: site.id,
		qrToken: qr.body.data.token,
	});
	assert.equal(qrPunch.status, "recorded");
	const gpsFar = await api.request("POST", `${base()}/attendance/punch`, {
		token: owner.token,
		body: {
			employeeId: employee.id,
			date: "2026-02-03",
			direction: "check-out",
			method: "gps",
			siteId: site.id,
			latitude: 21.0285,
			longitude: 105.8542,
		},
	});
	assert.equal(gpsFar.status, 403);
	assert.equal(gpsFar.body.error.code, "GPS_OUT_OF_RANGE");
	const gpsPunch = await post("/attendance/punch", {
		employeeId: employee.id,
		date: "2026-02-03",
		direction: "check-out",
		method: "gps",
		siteId: site.id,
		latitude: 10.7769,
		longitude: 106.7009,
		at: Date.now() + 60_000,
	});
	assert.equal(gpsPunch.status, "recorded");

	const face = await post("/attendance/punch", {
		employeeId: employee.id,
		date: "2026-02-04",
		direction: "check-in",
		method: "face",
	});
	assert.equal(face.status, "awaiting-verification");
	const badVerified = await api.request(
		"POST",
		`${base()}/attendance/face-punches/${face.punchId}/provider-result`,
		{ token: owner.token, body: { verified: "yes" } },
	);
	assert.equal(badVerified.status, 400);
	const verified = await post(
		`/attendance/face-punches/${face.punchId}/provider-result`,
		{ verified: true, providerRef: "provider-1" },
	);
	assert.equal(verified.punch.status, "verified");
	assert.ok(verified.record.checkInAt);
	const finished = await api.request(
		"POST",
		`${base()}/attendance/face-punches/${face.punchId}/provider-result`,
		{ token: owner.token, body: { verified: true } },
	);
	assert.equal(finished.status, 409);
	const faceRejected = await post("/attendance/punch", {
		employeeId: employee.id,
		date: "2026-02-05",
		direction: "check-in",
		method: "face",
	});
	const rejected = await post(
		`/attendance/face-punches/${faceRejected.punchId}/provider-result`,
		{ verified: false },
	);
	assert.equal(rejected.punch.status, "rejected");
	assert.equal(rejected.record, undefined);
	const badFaceDate = await api.request("POST", `${base()}/attendance/punch`, {
		token: owner.token,
		body: {
			employeeId: employee.id,
			date: "2026-02-30",
			direction: "check-in",
			method: "face",
		},
	});
	assert.equal(badFaceDate.status, 400);

	const shiftDay = await post("/attendance/shift-day", {
		segments: [
			{ start: "08:00", end: "12:00" },
			{ start: "13:00", end: "18:00" },
		],
	});
	assert.equal(shiftDay.workedMinutes, 540);
	assert.equal(shiftDay.breakGapMinutes, 60);
	assert.equal(shiftDay.overtimeMinutes, 60);
	assert.equal(shiftDay.isSplitShift, true);
	for (const body of [
		{},
		{ segments: [] },
		{ segments: [null] },
		{ segments: [{ start: "25:00", end: "26:00" }] },
		{ segments: [{ start: "12:00", end: "08:00" }] },
		{
			segments: [
				{ start: "08:00", end: "12:00" },
				{ start: "11:00", end: "13:00" },
			],
		},
	]) {
		const res = await api.request("POST", `${base()}/attendance/shift-day`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
});
