/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/ai.js");

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/ai.js");
});

test("ai client: extraction seam + proposal approve/reject mapping", async () => {
	// OCR is a deterministic local adapter seam — no external service call.
	const extraction = await lib.extractDocument(owner.tenantId, {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-FE-1",
		supplierName: "NCC Biển",
		supplierTaxCode: "0101234567",
		lines: [
			{ description: "Chả cá thu", sku: "CHA-CA", quantity: 10, unitPrice: 50000 },
			{ description: "Phí vận chuyển", quantity: 1, unitPrice: 100000 },
		],
		vatRate: 0.1,
	});
	assert.equal(extraction.totalAmount, 660000);
	assert.equal(typeof extraction.adapterName, "string");
	assert.equal((await lib.getExtraction(owner.tenantId, extraction.id)).id, extraction.id);

	const proposal = await lib.createProposal(owner.tenantId, extraction.id);
	assert.equal(proposal.status, "pending");
	assert.equal(proposal.totalDebit, proposal.totalCredit);
	await assert.rejects(
		lib.decideProposal(owner.tenantId, proposal.id, "approve"),
		(error: any) => error.code === "AI_MANUAL_CONFIRMATION_REQUIRED",
	);
	const approved = await lib.decideProposal(owner.tenantId, proposal.id, "approve", {
		manualConfirmed: true,
	});
	assert.equal(approved.status, "approved");
	assert.equal(approved.decidedBy, owner.accountId);

	const extraction2 = await lib.extractDocument(owner.tenantId, {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-FE-2",
		supplierName: "NCC Biển",
		supplierTaxCode: "0101234567",
		lines: [{ description: "Chả cá", sku: "CHA-CA", quantity: 1, unitPrice: 50000 }],
		vatRate: 0.1,
	});
	const proposal2 = await lib.createProposal(owner.tenantId, extraction2.id);
	const rejected = await lib.decideProposal(owner.tenantId, proposal2.id, "reject", {
		note: "Giá chưa khớp",
	});
	assert.equal(rejected.status, "rejected");
});

test("ai client: ask, suggestions, forecast, anomalies, audit log", async () => {
	const answer = await lib.askAi(
		owner.tenantId,
		"Doanh thu 7 ngày gần nhất là bao nhiêu?",
	);
	assert.equal(typeof answer.figures?.revenue, "number");
	// Sensitive scope cannot be self-granted through the client either.
	await assert.rejects(
		lib.askAi(owner.tenantId, "Tổng lương tháng này là bao nhiêu?", ["payroll"]),
		(error: any) => error.status === 403 && error.code === "AI_SCOPE_FORBIDDEN",
	);

	assert.ok(Array.isArray(await lib.listSuggestions(owner.tenantId)));
	const run = await lib.runForecast(owner.tenantId, { horizonDays: 7 });
	assert.equal(run.forecast.length, 7);
	assert.equal((await lib.getForecast(owner.tenantId, run.id)).id, run.id);
	assert.ok(Array.isArray(await lib.listAnomalies(owner.tenantId)));

	const logs = await lib.listAiAuditLog(owner.tenantId, { kind: "ask" }, 1, 20);
	assert.ok(logs.total >= 2);
	assert.ok(logs.items.some((l) => l.blocked && l.scope === "payroll"));
});

test("ai client: drafts lifecycle + error mapping", async () => {
	const draft = await lib.createDraft(owner.tenantId, {
		kind: "debt-reminder",
		context: { customerName: "Chị Lan", amount: 250000, dueDate: "2026-12-10" },
	});
	assert.equal(draft.status, "draft");
	const listed = await lib.listDrafts(owner.tenantId, "debt-reminder");
	assert.ok(listed.some((d) => d.id === draft.id));
	assert.ok(listed.every((d) => d.kind === "debt-reminder"));

	const orderDraft = await lib.createDraft(owner.tenantId, {
		kind: "sales-order",
		context: {
			shiftId: "shift-1",
			customerId: "customer-1",
			warehouseId: randomUUID(),
			lines: [{ sku: "CHA-CA", quantity: 2, unitPrice: 100000 }],
			vatRate: 0.1,
			paymentMethod: "bank-transfer",
		},
	});
	const approved = await lib.approveDraft(owner.tenantId, orderDraft.id);
	assert.equal(approved.alreadyApproved, false);
	assert.equal(approved.draft.status, "approved");
	const again = await lib.approveDraft(owner.tenantId, orderDraft.id);
	assert.equal(again.alreadyApproved, true);

	await assert.rejects(
		lib.createDraft(owner.tenantId, {
			kind: "sales-order",
			context: { lines: [{ quantity: 0, unitPrice: -1 }] },
		}),
		(error: any) => error.status === 400 && error.code === "VALIDATION_FAILED",
	);
	await assert.rejects(
		lib.getExtraction(owner.tenantId, randomUUID()),
		(error: any) => error.status === 404,
	);
});
