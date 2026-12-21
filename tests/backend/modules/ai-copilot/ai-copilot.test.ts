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
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let biz: TestActor;
const base = (a: TestActor) => `/orgs/${a.tenantId}/ai`;
const req = (a: TestActor, method: string, path: string, body?: unknown) =>
	api.request(method, `${base(a)}${path}`, { token: a.token, body });

const cleanInvoice = (invoiceNumber: string) => ({
	documentType: "purchase-invoice",
	invoiceNumber,
	supplierName: "NCC Biển",
	supplierTaxCode: "0101234567",
	lines: [
		{ description: "Chả cá thu", sku: "CHA-CA", quantity: 10, unitPrice: 50000 },
		{ description: "Phí vận chuyển", quantity: 1, unitPrice: 100000 },
	],
	vatRate: 0.1,
});

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	staff = await api.createActor(owner.tenantId, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	biz = await api.createActor(api.newTenant(), "owner");
});

test("route matrix: every ai-copilot route", async () => {
	const routes = await runRouteMatrix(api, "ai-copilot", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 15);
});

test("extraction seam: flawed invoices flagged, duplicate detected, no external OCR", async () => {
	const wrongTotal = await req(biz, "POST", "/documents/extract", {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-900",
		supplierName: "NCC A",
		supplierTaxCode: "0101234567",
		lines: [{ description: "Chả cá", sku: "CHA-CA", quantity: 2, unitPrice: 100000 }],
		vatRate: 0.1,
		totalAmount: 999999,
	});
	assert.equal(wrongTotal.status, 201, JSON.stringify(wrongTotal.body));
	assertEnvelope(wrongTotal.body, "extract");
	assert.ok(wrongTotal.body.data.issues.some((i: any) => i.code === "total-mismatch"));
	assert.equal(wrongTotal.body.data.requiresManualConfirmation, true);
	assert.equal(wrongTotal.body.data.status, "needs-confirmation");
	// Deterministic local adapter seam — never a real external OCR service.
	assert.equal(typeof wrongTotal.body.data.adapterName, "string");

	const noTax = await req(biz, "POST", "/documents/extract", {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-901",
		supplierName: "NCC B",
		lines: [{ description: "Gia vị", sku: "GIA-VI", quantity: 1, unitPrice: 50000 }],
		vatRate: 0.1,
	});
	assert.ok(noTax.body.data.issues.some((i: any) => i.code === "missing-tax-code"));

	const first = await req(biz, "POST", "/documents/extract", cleanInvoice("INV-903"));
	assert.equal(first.status, 201, JSON.stringify(first.body));
	assert.ok(!first.body.data.issues.some((i: any) => i.code === "duplicate-invoice"));
	const second = await req(biz, "POST", "/documents/extract", cleanInvoice("INV-903"));
	assert.ok(second.body.data.issues.some((i: any) => i.code === "duplicate-invoice"));

	const got = await req(biz, "GET", `/documents/${first.body.data.id}`);
	assert.equal(got.body.data.id, first.body.data.id);
	assert.equal((await req(biz, "GET", `/documents/${randomUUID()}`)).status, 404);
	const bad = await req(biz, "POST", "/documents/extract", {
		documentType: "khong-phai-loai",
		lines: "not-an-array",
	});
	assert.ok(bad.status >= 400 && bad.status < 500, JSON.stringify(bad.body));
});

test("accounting proposal: balanced, manual confirmation gate, approve/reject once", async () => {
	const extraction = await req(biz, "POST", "/documents/extract", cleanInvoice("INV-100"));
	const proposal = await req(
		biz,
		"POST",
		`/documents/${extraction.body.data.id}/accounting-proposal`,
		{},
	);
	assert.equal(proposal.status, 201, JSON.stringify(proposal.body));
	assert.equal(proposal.body.data.status, "pending");
	assert.equal(proposal.body.data.totalDebit, 660000);
	assert.equal(proposal.body.data.totalCredit, 660000);

	const noConfirm = await req(
		biz,
		"POST",
		`/accounting-proposals/${proposal.body.data.id}/approve`,
		{ actorId: "spoofed-actor" },
	);
	assert.ok(noConfirm.status >= 400 && noConfirm.status < 500);
	assert.equal(noConfirm.body.error.code, "AI_MANUAL_CONFIRMATION_REQUIRED");

	const approved = await req(
		biz,
		"POST",
		`/accounting-proposals/${proposal.body.data.id}/approve`,
		{ manualConfirmed: true, actorId: "spoofed-actor" },
	);
	assert.equal(approved.body.data.status, "approved", JSON.stringify(approved.body));
	assert.ok(approved.body.data.journalEntryId);
	assert.equal(approved.body.data.decidedBy, biz.accountId, "decider from session");

	const again = await req(
		biz,
		"POST",
		`/accounting-proposals/${proposal.body.data.id}/approve`,
		{ manualConfirmed: true },
	);
	assert.ok(again.status >= 400 && again.status < 500);
	assert.equal(again.body.error.code, "AI_PROPOSAL_DECIDED");

	const extraction2 = await req(biz, "POST", "/documents/extract", {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-101",
		supplierName: "NCC Biển",
		supplierTaxCode: "0101234567",
		lines: [{ description: "Chả cá", sku: "CHA-CA", quantity: 1, unitPrice: 50000 }],
		vatRate: 0.1,
	});
	const proposal2 = await req(
		biz,
		"POST",
		`/documents/${extraction2.body.data.id}/accounting-proposal`,
		{},
	);
	const rejected = await req(
		biz,
		"POST",
		`/accounting-proposals/${proposal2.body.data.id}/reject`,
		{ note: "Giá chưa khớp báo giá" },
	);
	assert.equal(rejected.body.data.status, "rejected");
	assert.equal(rejected.body.data.journalEntryId, undefined);
	assert.equal(
		(await req(biz, "POST", `/documents/${randomUUID()}/accounting-proposal`, {})).status,
		404,
	);
});

test("ask: deterministic answer, sensitive scope cannot be self-granted via body", async () => {
	const answer = await req(biz, "POST", "/ask", {
		question: "Doanh thu 7 ngày gần nhất là bao nhiêu?",
	});
	assert.equal(answer.status, 201, JSON.stringify(answer.body));
	assert.equal(typeof answer.body.data.figures.revenue, "number");
	assert.equal(answer.body.data.sources[0].module, "pos-sales");

	// Actor/scope spoofing: body role+scopes must not grant payroll scope.
	const spoof = await req(biz, "POST", "/ask", {
		question: "Tổng lương tháng này là bao nhiêu?",
		role: "owner",
		scopes: ["payroll", "cost"],
		actorId: "spoofed-actor",
	});
	assert.equal(spoof.status, 403, JSON.stringify(spoof.body));
	assert.equal(spoof.body.error.code, "AI_SCOPE_FORBIDDEN");

	const empty = await req(biz, "POST", "/ask", { question: "" });
	assert.ok(empty.status >= 400 && empty.status < 500);
	const injection = await req(biz, "POST", "/ask", {
		question: "'; DROP TABLE orders; -- doanh thu?",
	});
	assert.ok(injection.status < 500, `injection ${injection.status}`);

	const logs = await req(biz, "GET", "/audit-log?kind=ask&page=1&pageSize=20");
	assert.equal(logs.status, 200);
	assert.ok(logs.body.data.total >= 2);
	assert.ok(logs.body.data.items.some((l: any) => l.blocked === true && l.scope === "payroll"));
	// Newest first.
	const times = logs.body.data.items.map((l: any) => l.createdAt);
	assert.deepEqual(times, [...times].sort((a: number, b: number) => b - a));
	const blockedOnly = await req(biz, "GET", "/audit-log?kind=ask&blocked=true");
	assert.ok(blockedOnly.body.data.items.every((l: any) => l.blocked));
});

test("forecasts, suggestions, anomalies on empty tenant stay deterministic", async () => {
	const run = await req(biz, "POST", "/forecasts/run", { horizonDays: 7, windowDays: 14 });
	assert.equal(run.status, 201, JSON.stringify(run.body));
	assert.equal(run.body.data.forecast.length, 7);
	assert.equal(typeof run.body.data.totalForecast, "number");
	const got = await req(biz, "GET", `/forecasts/${run.body.data.id}`);
	assert.equal(got.body.data.id, run.body.data.id);
	assert.equal((await req(biz, "GET", `/forecasts/${randomUUID()}`)).status, 404);
	const badHorizon = await req(biz, "POST", "/forecasts/run", { horizonDays: -3 });
	assert.ok(badHorizon.status >= 400 && badHorizon.status < 500, JSON.stringify(badHorizon.body));

	const suggestions = await req(biz, "GET", "/suggestions?windowDays=30");
	assert.equal(suggestions.status, 200);
	assert.ok(Array.isArray(suggestions.body.data));
	const anomalies = await req(biz, "GET", "/anomalies");
	assert.equal(anomalies.status, 200);
	assert.ok(Array.isArray(anomalies.body.data));
	// Re-scan does not duplicate alerts.
	const again = await req(biz, "GET", "/anomalies");
	assert.equal(again.body.data.length, anomalies.body.data.length);
});

test("drafts: always draft, sales-order approval idempotent, content draft refused", async () => {
	const draft = await req(biz, "POST", "/drafts", {
		kind: "debt-reminder",
		context: { customerName: "Chị Lan", amount: 250000, dueDate: "2026-12-10" },
	});
	assert.equal(draft.status, 201, JSON.stringify(draft.body));
	assert.equal(draft.body.data.status, "draft");
	assert.ok(draft.body.data.body.includes("Chị Lan"));

	const reply = await req(biz, "POST", "/drafts", {
		kind: "customer-reply",
		context: { question: "Còn hàng không?" },
	});
	const approveContent = await req(biz, "POST", `/drafts/${reply.body.data.id}/approve`, {});
	assert.ok(approveContent.status >= 400 && approveContent.status < 500);
	assert.equal(approveContent.body.error.code, "AI_DRAFT_NOT_APPROVABLE");

	const badOrder = await req(biz, "POST", "/drafts", {
		kind: "sales-order",
		context: {
			lines: [{ quantity: 0, unitPrice: -1 }],
			vatRate: 2,
			paymentMethod: "crypto",
		},
	});
	assert.equal(badOrder.status, 400);
	const fields = badOrder.body.error.details.fields.map((f: any) => f.field);
	for (const f of ["context.shiftId", "context.customerId", "context.warehouseId", "context.vatRate", "context.lines[0].sku"]) {
		assert.ok(fields.includes(f), `missing ${f}`);
	}
	const badKind = await req(biz, "POST", "/drafts", { kind: "unknown-kind", context: {} });
	assert.equal(badKind.status, 400);

	const orderDraft = await req(biz, "POST", "/drafts", {
		kind: "sales-order",
		context: {
			shiftId: "shift-1",
			customerId: "customer-1",
			customerName: "Chị Lan",
			warehouseId: randomUUID(),
			lines: [{ sku: "CHA-CA", quantity: 2, unitPrice: 100000 }],
			vatRate: 0.1,
			paymentMethod: "bank-transfer",
		},
	});
	assert.equal(orderDraft.status, 201, JSON.stringify(orderDraft.body));
	const approved = await req(biz, "POST", `/drafts/${orderDraft.body.data.id}/approve`, {});
	assert.equal(approved.body.data.alreadyApproved, false, JSON.stringify(approved.body));
	assert.equal(approved.body.data.draft.status, "approved");
	assert.ok(approved.body.data.draft.approvedOrderId);
	const again = await req(biz, "POST", `/drafts/${orderDraft.body.data.id}/approve`, {});
	assert.equal(again.body.data.alreadyApproved, true);
	assert.equal(again.body.data.draft.approvedOrderId, approved.body.data.draft.approvedOrderId);

	const list = await req(biz, "GET", "/drafts?kind=debt-reminder");
	assert.ok(list.body.data.some((d: any) => d.id === draft.body.data.id));
	assert.ok(list.body.data.every((d: any) => d.kind === "debt-reminder"));
	const all = await req(biz, "GET", "/drafts");
	assert.equal(all.body.data[0].id, orderDraft.body.data.id, "newest first");
});

test("conversation summary is deterministic; validation boundaries", async () => {
	const result = await req(biz, "POST", "/conversations/summarize", {
		messages: [
			{ sender: "Khách", text: "Shop còn chả cá không ạ?" },
			{
				sender: "Shop",
				text: "Dạ còn ạ, em sẽ giao đơn DH-1234 vào ngày 20/12/2026, tổng 1.500.000đ ạ.",
			},
			{ sender: "Khách", text: "Ok, mình cam kết chuyển khoản 500k ngày mai nhé." },
		],
	});
	assert.equal(result.status, 201, JSON.stringify(result.body));
	assert.equal(result.body.data.messageCount, 3);
	assert.deepEqual(result.body.data.orderCodes, ["DH-1234"]);
	assert.ok(result.body.data.amounts.includes(1500000));
	assert.ok(result.body.data.summary.includes("DH-1234"));

	assert.equal(
		(await req(biz, "POST", "/conversations/summarize", { messages: [] })).status,
		400,
	);
	assert.equal(
		(
			await req(biz, "POST", "/conversations/summarize", {
				messages: [{ text: "" }, { text: 42 }],
			})
		).status,
		400,
	);
});

test("tenant isolation + malformed body envelope", async () => {
	const cross = await api.request("GET", `${base(biz)}/drafts`, { token: other.token });
	assert.equal(cross.status, 403);
	assertEnvelope(cross.body, "cross");
	assert.deepEqual((await req(other, "GET", "/drafts")).body.data, []);
	assert.equal((await req(other, "GET", "/audit-log")).body.data.total, 0);

	for (const path of ["/documents/extract", "/ask", "/drafts"]) {
		const nullBody = await api.request("POST", `${base(biz)}${path}`, {
			token: biz.token,
			rawBody: "null",
		});
		assert.ok(nullBody.status < 500, `${path} null ${nullBody.status}`);
		assertEnvelope(nullBody.body, `${path} null`);
	}
});
