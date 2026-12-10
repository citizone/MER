import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import type { PosOrder } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/domain/order";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { AiCopilotService } from "../../packages/backend-modules/src/groups/system/modules/ai-copilot/application/ai-copilot.service";
import { InMemoryAiCopilotStore } from "../../packages/backend-modules/src/groups/system/modules/ai-copilot/application/ai-copilot-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const DAY_MS = 86_400_000;

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

/**
 * Phase-2 Batch 4 stack: the AI copilot wired exactly as its Nest
 * module wires it — accounting, POS, inventory and purchasing are the
 * real services on the shared audit + outbox backbone. POS history is
 * seeded through the POS store (the service stamps orders with the
 * current time; history needs explicit business dates).
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const posStore = new InMemoryPosStore();
	const pos = new PosSalesService(posStore, { audit, outbox });
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const purchasing = new PurchasingService(new InMemoryPurchasingStore(), {
		audit,
		outbox,
		inventory,
	});
	const ai = new AiCopilotService(new InMemoryAiCopilotStore(), {
		audit,
		outbox,
		accounting,
		posSales: pos,
		inventory,
		purchasing,
	});
	return {
		audit,
		outbox,
		accounting,
		posStore,
		pos,
		inventory,
		purchasing,
		ai,
	};
}

let orderSequence = 0;

function seedOrder(
	stack: ReturnType<typeof makeStack>,
	input: {
		warehouseId: string;
		sku: string;
		quantity: number;
		total: number;
		createdAt: number;
	},
): PosOrder {
	orderSequence += 1;
	const order: PosOrder = {
		id: `00000000-0000-4000-8000-${String(orderSequence).padStart(12, "0")}`,
		tenantId: TENANT,
		shiftId: "shift-1",
		customerId: "customer-1",
		warehouseId: input.warehouseId,
		lines: [
			{
				sku: input.sku,
				quantity: input.quantity,
				unitPrice: Math.round(input.total / input.quantity),
				discountAmount: 0,
				lineTotal: input.total,
			},
		],
		subtotal: input.total,
		discountTotal: 0,
		vatRate: 0,
		vatAmount: 0,
		total: input.total,
		paymentMethod: "cash",
		status: "completed",
		correlationId: `seed-${orderSequence}`,
		createdAt: input.createdAt,
	};
	stack.posStore.insertOrder(order);
	return order;
}

test("extraction flags a deliberately flawed invoice set (AIC-02/AIC-09)", () => {
	const s = makeStack();
	// Wrong total: lines + VAT compute 220000, the document claims 999999.
	const wrongTotal = s.ai.extractDocument(TENANT, {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-900",
		supplierName: "NCC A",
		supplierTaxCode: "0101234567",
		lines: [
			{
				description: "Chả cá",
				sku: "CHA-CA",
				quantity: 2,
				unitPrice: 100000,
			},
		],
		vatRate: 0.1,
		totalAmount: 999999,
	});
	assert.ok(
		wrongTotal.issues.some((issue) => issue.code === "total-mismatch"),
	);
	assert.equal(wrongTotal.requiresManualConfirmation, true);
	assert.equal(wrongTotal.status, "needs-confirmation");
	// Missing tax code on a tax invoice.
	const noTaxCode = s.ai.extractDocument(TENANT, {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-901",
		supplierName: "NCC B",
		lines: [
			{
				description: "Gia vị",
				sku: "GIA-VI",
				quantity: 1,
				unitPrice: 50000,
			},
		],
		vatRate: 0.1,
	});
	assert.ok(
		noTaxCode.issues.some((issue) => issue.code === "missing-tax-code"),
	);
	// A line without a SKU is unmatched and low-confidence.
	const unmatched = s.ai.extractDocument(TENANT, {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-902",
		supplierName: "NCC C",
		supplierTaxCode: "0101234567",
		lines: [{ description: "Dịch vụ lạ", quantity: 1, unitPrice: 80000 }],
		vatRate: 0,
	});
	assert.ok(
		unmatched.issues.some((issue) => issue.code === "unmatched-line"),
	);
	assert.ok(
		unmatched.issues.some((issue) => issue.code === "low-confidence"),
	);
	// The same invoice extracted twice is flagged as a duplicate.
	const clean = {
		documentType: "purchase-invoice" as const,
		invoiceNumber: "INV-903",
		supplierName: "NCC D",
		supplierTaxCode: "0309876543",
		lines: [
			{
				description: "Chả cá",
				sku: "CHA-CA",
				quantity: 1,
				unitPrice: 100000,
			},
		],
		vatRate: 0.1,
	};
	const first = s.ai.extractDocument(TENANT, clean);
	assert.equal(
		first.issues.some((issue) => issue.code === "duplicate-invoice"),
		false,
	);
	const second = s.ai.extractDocument(TENANT, clean);
	assert.ok(
		second.issues.some((issue) => issue.code === "duplicate-invoice"),
	);
});

test("ACC-EINVOICE-01 validation blocks duplicates, bad tax codes and risk-listed suppliers", () => {
	const s = makeStack();
	const invoice = {
		invoiceNumber: "HD-001",
		supplierTaxCode: "0101234567",
		supplierName: "NCC A",
		totalAmount: 1100000,
	};
	const first = s.accounting.validateInputInvoice(TENANT, invoice);
	assert.equal(first.valid, true);
	assert.deepEqual(first.issues, []);
	const duplicate = s.accounting.validateInputInvoice(TENANT, invoice);
	assert.equal(duplicate.valid, false);
	assert.ok(
		duplicate.issues.some((issue) => issue.code === "duplicate-invoice"),
	);
	const badTaxCode = s.accounting.validateInputInvoice(TENANT, {
		invoiceNumber: "HD-002",
		supplierTaxCode: "123",
	});
	assert.equal(badTaxCode.valid, false);
	assert.ok(
		badTaxCode.issues.some((issue) => issue.code === "invalid-tax-code"),
	);
	s.accounting.flagRiskSupplier(TENANT, "0999888777");
	const risky = s.accounting.validateInputInvoice(TENANT, {
		invoiceNumber: "HD-003",
		supplierTaxCode: "0999888777",
	});
	assert.equal(risky.valid, false);
	assert.ok(
		risky.issues.some((issue) => issue.code === "supplier-on-risk-list"),
	);
});

test("proposal approval posts a balanced journal through accounting; rejection posts nothing (AIC-03)", () => {
	const s = makeStack();
	const extraction = s.ai.extractDocument(TENANT, {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-100",
		supplierName: "NCC Biển",
		supplierTaxCode: "0101234567",
		lines: [
			{
				description: "Chả cá thu",
				sku: "CHA-CA",
				quantity: 10,
				unitPrice: 50000,
			},
			{ description: "Phí vận chuyển", quantity: 1, unitPrice: 100000 },
		],
		vatRate: 0.1,
	});
	// The unmatched freight line flags the extraction (AIC-08).
	assert.equal(extraction.requiresManualConfirmation, true);
	const proposal = s.ai.createAccountingProposal(TENANT, extraction.id);
	assert.equal(proposal.status, "pending");
	assert.equal(proposal.totalDebit, 660000);
	assert.equal(proposal.totalCredit, 660000);
	throwsCode(
		() => s.ai.approveProposal(TENANT, proposal.id, { actorId: "acc-1" }),
		"AI_MANUAL_CONFIRMATION_REQUIRED",
	);
	const approved = s.ai.approveProposal(TENANT, proposal.id, {
		actorId: "acc-1",
		manualConfirmed: true,
	});
	assert.equal(approved.status, "approved");
	assert.ok(approved.journalEntryId);
	const entry = s.accounting.getEntry(TENANT, approved.journalEntryId!);
	assert.equal(entry.totalDebit, 660000);
	assert.equal(entry.totalCredit, 660000);
	assert.equal(entry.referenceType, "ai-accounting-proposal");
	const trial = s.accounting.getTrialBalance(TENANT, {});
	assert.equal(trial.totalDebit, trial.totalCredit);
	throwsCode(
		() =>
			s.ai.approveProposal(TENANT, proposal.id, {
				actorId: "acc-1",
				manualConfirmed: true,
			}),
		"AI_PROPOSAL_DECIDED",
	);
	// Rejection path: a second proposal is rejected and posts nothing.
	const extraction2 = s.ai.extractDocument(TENANT, {
		documentType: "purchase-invoice",
		invoiceNumber: "INV-101",
		supplierName: "NCC Biển",
		supplierTaxCode: "0101234567",
		lines: [
			{
				description: "Chả cá",
				sku: "CHA-CA",
				quantity: 1,
				unitPrice: 50000,
			},
		],
		vatRate: 0.1,
	});
	const proposal2 = s.ai.createAccountingProposal(TENANT, extraction2.id);
	const entriesBefore = s.accounting.listEntries(TENANT, {}).total;
	const rejected = s.ai.rejectProposal(TENANT, proposal2.id, {
		actorId: "acc-1",
		note: "Giá chưa khớp báo giá",
	});
	assert.equal(rejected.status, "rejected");
	assert.equal(s.accounting.listEntries(TENANT, {}).total, entriesBefore);
	// The approval published its backbone event.
	assert.equal(
		s.outbox.list(TENANT, { type: "ai.proposal-approved" }).length,
		1,
	);
});

test("ask answers from POS figures and logs the query; payroll scope is blocked for a sales role (AIC-01/AIC-04/AIC-08)", () => {
	const s = makeStack();
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	seedOrder(s, {
		warehouseId: warehouse.id,
		sku: "CHA-CA",
		quantity: 3,
		total: 300000,
		createdAt: Date.now(),
	});
	seedOrder(s, {
		warehouseId: warehouse.id,
		sku: "CHA-CA",
		quantity: 1,
		total: 250000,
		createdAt: Date.now() - DAY_MS,
	});
	seedOrder(s, {
		warehouseId: warehouse.id,
		sku: "CHA-CA",
		quantity: 9,
		total: 900000,
		createdAt: Date.now() - 30 * DAY_MS,
	});
	const answer = s.ai.ask(TENANT, {
		question: "Doanh thu 7 ngày gần nhất là bao nhiêu?",
		role: "sales",
	});
	assert.equal(answer.figures.revenue, 550000);
	assert.equal(answer.figures.orderCount, 2);
	assert.equal(answer.sources[0]!.module, "pos-sales");
	const logs = s.ai.listAuditLog(TENANT, { kind: "ask" });
	assert.equal(logs.total, 1);
	assert.equal(logs.items[0]!.blocked, false);
	throwsCode(
		() =>
			s.ai.ask(TENANT, {
				question: "Tổng lương tháng này là bao nhiêu?",
				role: "sales",
				scopes: [],
			}),
		"AI_SCOPE_FORBIDDEN",
	);
	const blockedLogs = s.ai.listAuditLog(TENANT, {
		kind: "ask",
		blocked: true,
	});
	assert.equal(blockedLogs.total, 1);
	assert.equal(blockedLogs.items[0]!.scope, "payroll");
});

test("anomaly scan fires on a planted revenue drop and publishes the event (AIC-06)", () => {
	const s = makeStack();
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	for (let daysAgo = 2; daysAgo <= 15; daysAgo++) {
		seedOrder(s, {
			warehouseId: warehouse.id,
			sku: "SKU-REV",
			quantity: 10,
			total: 1000000,
			createdAt: Date.now() - daysAgo * DAY_MS,
		});
	}
	seedOrder(s, {
		warehouseId: warehouse.id,
		sku: "SKU-REV",
		quantity: 2,
		total: 200000,
		createdAt: Date.now() - DAY_MS,
	});
	const alerts = s.ai.scanAnomalies(TENANT);
	const drop = alerts.find((alert) => alert.kind === "revenue-drop");
	assert.ok(drop, "expected a revenue-drop alert");
	assert.equal(drop.observedValue, 200000);
	assert.equal(drop.baselineValue, 1000000);
	assert.equal(
		s.outbox.list(TENANT, { type: "ai.anomaly-detected" }).length >= 1,
		true,
	);
	// A re-scan does not duplicate the alert.
	const again = s.ai.scanAnomalies(TENANT);
	assert.equal(
		again.filter((alert) => alert.kind === "revenue-drop").length,
		1,
	);
	// The forecast runs deterministically on the same history.
	const run = s.ai.runForecast(TENANT, { horizonDays: 7 });
	assert.equal(run.forecast.length, 7);
	assert.equal(run.baselineDailyAverage, 507143);
	assert.ok(run.totalForecast > 0);
});

test("suggestions flag a SKU that runs out before the lead time (AIC-05)", () => {
	const s = makeStack();
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "CHA-CA",
		quantity: 5,
	});
	seedOrder(s, {
		warehouseId: warehouse.id,
		sku: "CHA-CA",
		quantity: 30,
		total: 1500000,
		createdAt: Date.now(),
	});
	const suggestions = s.ai.getSuggestions(TENANT, { windowDays: 30 });
	const purchase = suggestions.find(
		(row) => row.kind === "purchase" && row.sku === "CHA-CA",
	);
	assert.ok(purchase, "expected a purchase suggestion");
	assert.equal(purchase.daysOfCover, 5);
	assert.equal(purchase.leadTimeDays, 7);
	assert.equal(purchase.suggestedQuantity, 12);
});

test("draft content is always created as a draft (AIC-07)", () => {
	const s = makeStack();
	const draft = s.ai.createDraft(TENANT, {
		kind: "debt-reminder",
		context: {
			customerName: "Chị Lan",
			amount: 250000,
			dueDate: "2026-12-10",
		},
	});
	assert.equal(draft.status, "draft");
	assert.ok(draft.body.includes("Chị Lan"));
	assert.equal(s.ai.listDrafts(TENANT, { kind: "debt-reminder" }).length, 1);
});

test("AIC-UP26: sales-order draft approval creates one real POS order; re-approval does not duplicate", () => {
	const s = makeStack();
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	const draft = s.ai.createDraft(TENANT, {
		kind: "sales-order",
		context: {
			shiftId: "shift-1",
			customerId: "customer-1",
			customerName: "Chị Lan",
			warehouseId: warehouse.id,
			lines: [
				{ sku: "CHA-CA", quantity: 2, unitPrice: 100000 },
				{
					sku: "GIA-VI",
					quantity: 1,
					unitPrice: 50000,
					discountAmount: 10000,
				},
			],
			vatRate: 0.1,
			paymentMethod: "bank-transfer",
		},
	});
	assert.equal(draft.status, "draft");
	assert.ok(draft.body.includes("264000"));
	const approved = s.ai.approveDraft(TENANT, draft.id, {
		actorId: "owner-1",
	});
	assert.equal(approved.alreadyApproved, false);
	assert.equal(approved.draft.status, "approved");
	assert.equal(approved.draft.approvedOrderId, approved.order.id);
	assert.equal(approved.order.total, 264000);
	assert.equal(approved.order.customerId, "customer-1");
	assert.equal(approved.order.correlationId, `ai-draft:${draft.id}`);
	const again = s.ai.approveDraft(TENANT, draft.id, {
		actorId: "owner-1",
	});
	assert.equal(again.alreadyApproved, true);
	assert.equal(again.order.id, approved.order.id);
	assert.equal(s.pos.listOrders(TENANT, {}, { page: 1, pageSize: 50 }).total, 1);
});

test("AIC-UP26: approving a content draft fails clearly; invalid sales-order context reports all fields", () => {
	const s = makeStack();
	const reply = s.ai.createDraft(TENANT, {
		kind: "customer-reply",
		context: { question: "Còn hàng không?" },
	});
	throwsCode(
		() => s.ai.approveDraft(TENANT, reply.id, { actorId: "owner-1" }),
		"AI_DRAFT_NOT_APPROVABLE",
	);
	assert.throws(
		() =>
			s.ai.createDraft(TENANT, {
				kind: "sales-order",
				context: {
					lines: [{ quantity: 0, unitPrice: -1 }],
					vatRate: 2,
					paymentMethod: "crypto",
				},
			}),
		(error: unknown) => {
			if (!(error instanceof ApiError)) return false;
			const fields = (
				error.details as { fields: { field: string }[] }
			).fields.map((f) => f.field);
			return (
				error.code === "VALIDATION_FAILED" &&
				fields.includes("context.shiftId") &&
				fields.includes("context.customerId") &&
				fields.includes("context.warehouseId") &&
				fields.includes("context.vatRate") &&
				fields.includes("context.paymentMethod") &&
				fields.includes("context.lines[0].sku") &&
				fields.includes("context.lines[0].quantity") &&
				fields.includes("context.lines[0].unitPrice")
			);
		},
	);
	throwsCode(
		() =>
			s.ai.createDraft(TENANT, {
				kind: "unknown-kind" as never,
				context: {},
			}),
		"VALIDATION_FAILED",
	);
});

test("AIC-UP26: conversation summary extracts commitments, amounts, dates and order codes deterministically", () => {
	const s = makeStack();
	const result = s.ai.summarizeConversation(TENANT, {
		messages: [
			{ sender: "Khách", text: "Shop còn chả cá không ạ?" },
			{
				sender: "Shop",
				text: "Dạ còn ạ, em sẽ giao đơn DH-1234 vào ngày 20/12/2026, tổng 1.500.000đ ạ.",
			},
			{
				sender: "Khách",
				text: "Ok, mình cam kết chuyển khoản 500k ngày mai nhé.",
			},
			{
				sender: "Shop",
				text: "Em xác nhận giữ hàng, hẹn thanh toán phần còn lại 2,5 triệu tuần sau.",
			},
		],
	});
	assert.equal(result.messageCount, 4);
	assert.deepEqual(result.participants, ["Khách", "Shop"]);
	assert.equal(result.commitments.length, 3);
	assert.deepEqual(result.amounts, [1500000, 500000, 2500000]);
	assert.deepEqual(result.orderCodes, ["DH-1234"]);
	assert.equal(result.commitments[0]!.dueDate, "2026-12-20");
	assert.equal(result.nextActions.length, 3);
	assert.ok(result.nextActions.every((action) => action.dueDate));
	assert.equal(result.nextActions[0]!.orderCode, "DH-1234");
	assert.ok(result.summary.includes("DH-1234"));
	assert.throws(
		() =>
			s.ai.summarizeConversation(TENANT, {
				messages: [{ text: "" }, { text: 42 as never }],
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "VALIDATION_FAILED",
	);
	throwsCode(
		() => s.ai.summarizeConversation(TENANT, { messages: [] }),
		"VALIDATION_FAILED",
	);
});
