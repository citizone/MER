/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let hrm: any;
let department: any;
let position: any;
let employee: any;
let contract: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	hrm = await import("../../../../frontend/src/lib/mer/hrm.js");
});
after(async () => {
	await api.close();
});

test("departments, positions, employees, contracts", async () => {
	assert.equal(hrm.hrmOrgId(), tenant);
	department = await hrm.createDepartment(tenant, {
		code: "FE-KD",
		name: "Kinh doanh FE",
	});
	assert.equal((await hrm.listDepartments(tenant))[0]!.id, department.id);
	assert.equal((await hrm.getDepartment(tenant, department.id)).code, "FE-KD");
	const renamed = await hrm.updateDepartment(tenant, department.id, {
		name: "Kinh doanh FE 2",
	});
	assert.equal(renamed.name, "Kinh doanh FE 2");
	position = await hrm.createPosition(tenant, {
		code: "FE-NV",
		title: "Nhan vien",
		departmentId: department.id,
	});
	assert.equal((await hrm.listPositions(tenant))[0]!.id, position.id);
	assert.equal((await hrm.getPosition(tenant, position.id)).title, "Nhan vien");
	employee = await hrm.createEmployee(tenant, {
		code: "FE-E1",
		fullName: "Nhan Vien FE",
		departmentId: department.id,
		positionId: position.id,
		email: "e1@example.com",
	});
	assert.equal((await hrm.getEmployee(tenant, employee.id)).code, "FE-E1");
	const employees = await hrm.listEmployees(tenant, { search: "FE-E1" });
	assert.equal(employees.total, 1);
	const updated = await hrm.updateEmployee(tenant, employee.id, {
		phone: "0906666001",
	});
	assert.equal(updated.phone, "0906666001");
	contract = await hrm.createContract(tenant, {
		employeeId: employee.id,
		type: "indefinite",
		baseSalary: 20_000_000,
		startDate: Date.UTC(2026, 0, 1),
	});
	assert.equal((await hrm.listContracts(tenant))[0]!.id, contract.id);
	assert.equal((await hrm.getContract(tenant, contract.id)).baseSalary, 20_000_000);
	const eligibility = await hrm.getShiftEligibility(
		tenant,
		employee.id,
		"2026-12-01",
	);
	assert.equal(eligibility.eligible, true);
	await assert.rejects(
		() => hrm.createEmployee(tenant, { code: "FE-E1", fullName: "Trung" }),
		(error: any) => error.status === 409,
	);
});

test("attendance, leave, store-org config", async () => {
	const checkedIn = await hrm.checkIn(tenant, {
		employeeId: employee.id,
		date: "2026-12-01",
		at: Date.UTC(2026, 11, 1, 1),
	});
	assert.equal(checkedIn.date, "2026-12-01");
	const checkedOut = await hrm.checkOut(tenant, {
		employeeId: employee.id,
		date: "2026-12-01",
		at: Date.UTC(2026, 11, 1, 10),
	});
	assert.ok(checkedOut.checkOutAt);
	const attendance = await hrm.listAttendance(tenant, {
		employeeId: employee.id,
	});
	assert.equal(attendance.length, 1);

	const leave = await hrm.createLeaveRequest(tenant, {
		employeeId: employee.id,
		type: "annual",
		startDate: "2026-12-10",
		endDate: "2026-12-11",
	});
	assert.equal((await hrm.getLeaveRequest(tenant, leave.id)).id, leave.id);
	const decided = await hrm.decideLeaveRequest(tenant, leave.id, "approved");
	assert.equal(decided.status, "approved");
	const leaves = await hrm.listLeaveRequests(tenant, { status: "approved" });
	assert.equal(leaves.total, 1);

	const config = await hrm.getStoreOrgConfig(tenant);
	assert.equal(config.model, "specialist");
	const changed = await hrm.updateStoreOrgConfig(tenant, "all-in-one");
	assert.equal(changed.model, "all-in-one");
});

test("payroll run lifecycle, explanation and flow", async () => {
	const run = await hrm.createPayrollRun(tenant, {
		period: "2026-11",
		workingDays: 22,
	});
	assert.equal(run.status, "draft");
	assert.equal((await hrm.listPayrollRuns(tenant))[0]!.id, run.id);
	assert.equal((await hrm.getPayrollRun(tenant, run.id)).period, "2026-11");
	const payslips = await hrm.listPayslips(tenant, run.id);
	assert.equal(payslips.length, 1);
	const included = await hrm.includeCommissions(tenant, run.id);
	assert.equal(included.run.id, run.id);
	assert.deepEqual(included.includedAccrualIds, []);
	const posted = await hrm.postPayrollRun(tenant, run.id);
	assert.equal(posted.status, "posted");
	const paid = await hrm.payPayrollRun(tenant, run.id);
	assert.equal(paid.status, "paid");
	const explanation = await hrm.getPayslipExplanation(
		tenant,
		run.id,
		employee.id,
	);
	assert.equal(explanation.period, "2026-11");
	assert.ok(explanation.differences.length > 0);
	const flow = await hrm.getPayrollFlow(tenant, run.id);
	assert.equal(flow.status, "paid");
	assert.equal(flow.nextStep, "done");
	await assert.rejects(
		() => hrm.createPayrollRun(tenant, { period: "2026-11" }),
		(error: any) => error.status === 409,
	);
});

test("recruitment pipeline and conversion", async () => {
	const posting = await hrm.createJobPosting(tenant, {
		code: "FE-JOB",
		title: "Tuyen FE",
		openings: 1,
	});
	assert.equal((await hrm.listJobPostings(tenant))[0]!.id, posting.id);
	assert.equal((await hrm.getJobPosting(tenant, posting.id)).code, "FE-JOB");
	const updated = await hrm.updateJobPosting(tenant, posting.id, {
		openings: 2,
	});
	assert.equal(updated.openings, 2);
	const candidate = await hrm.createCandidate(tenant, {
		postingId: posting.id,
		fullName: "Ung Vien FE",
		email: "uv@example.com",
	});
	assert.equal((await hrm.getCandidate(tenant, candidate.id)).id, candidate.id);
	const candidates = await hrm.listCandidates(tenant, {
		postingId: posting.id,
	});
	assert.equal(candidates.total, 1);
	for (const stage of ["screening", "interview", "offer", "hired"] as const) {
		await hrm.moveCandidateStage(tenant, candidate.id, { stage });
	}
	const converted = await hrm.convertCandidateToEmployee(tenant, candidate.id, {
		employeeCode: "FE-E2",
	});
	assert.equal(converted.code, "FE-E2");
});

test("UP26 attendance sites, punch, face result, shift days", async () => {
	const site = await hrm.registerAttendanceSite(tenant, {
		name: "Van phong FE",
		latitude: 10.7769,
		longitude: 106.7009,
		radiusMeters: 150,
	});
	assert.equal((await hrm.listAttendanceSites(tenant))[0]!.id, site.id);
	const qr = await hrm.getAttendanceSiteQr(tenant, site.id);
	assert.ok(qr.token.length >= 16);
	const punch = await hrm.attendancePunch(tenant, {
		employeeId: employee.id,
		date: "2026-12-02",
		method: "qr",
		direction: "check-in",
		siteId: site.id,
		qrToken: qr.token,
	});
	assert.equal(punch.status, "recorded");
	const face = await hrm.attendancePunch(tenant, {
		employeeId: employee.id,
		date: "2026-12-03",
		method: "face",
		direction: "check-in",
	});
	assert.equal(face.status, "awaiting-verification");
	assert.ok(face.punchId);
	const resolved = await hrm.submitFaceResult(tenant, face.punchId as string, {
		verified: true,
		providerRef: "fe-face-1",
	});
	assert.equal(resolved.punch.status, "verified");
	const shiftDay = await hrm.computeShiftDay(tenant, {
		segments: [
			{ start: "08:00", end: "12:00" },
			{ start: "13:00", end: "17:00" },
		],
	});
	assert.equal(shiftDay.workedMinutes, 480);
	assert.equal(shiftDay.isSplitShift, true);
});

test("end contract", async () => {
	const ended = await hrm.endContract(tenant, contract.id);
	assert.equal(ended.status, "ended");
});
