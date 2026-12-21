import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import type { PosOrder } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/domain/order";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { AiCopilotService } from "../../packages/backend-modules/src/groups/system/modules/ai-copilot/application/ai-copilot.service";
import { InMemoryAiCopilotStore } from "../../packages/backend-modules/src/groups/system/modules/ai-copilot/application/ai-copilot-store";
import { GrowthAiService } from "../../packages/backend-modules/src/groups/system/modules/growth-ai/application/growth-ai.service";
import { GrowthCommerceService } from "../../packages/backend-modules/src/groups/system/modules/growth-ai/application/growth-commerce.service";
import { InMemoryGrowthAiStore } from "../../packages/backend-modules/src/groups/system/modules/growth-ai/application/growth-ai-store";
import { DEFAULT_SEASONAL_EVENTS } from "../../packages/backend-modules/src/groups/system/modules/growth-ai/domain/growth-ai";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY_MS = 86_400_000;
const ACTOR = { actorId: "owner-1" };

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

/**
 * Phase-2 Batch 16 stack: growth-ai wired exactly as its Nest module
 * wires it — the real host services (accounting, POS, inventory,
 * purchasing, CRM, ai-copilot) on the shared audit + outbox backbone,
 * one shared growth store for the core + commerce services. POS
 * history is seeded through the POS store with explicit business
 * dates (the service stamps new orders with the current time).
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
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const aiCopilot = new AiCopilotService(new InMemoryAiCopilotStore(), {
		audit,
		outbox,
		accounting,
		posSales: pos,
		inventory,
		purchasing,
	});
	const whA = inventory.createWarehouse(TENANT, {
		code: "WH-A",
		name: "Kho chính",
	}).id;
	const whB = inventory.createWarehouse(TENANT, {
		code: "WH-B",
		name: "Kho chi nhánh",
	}).id;
	const growthStore = new InMemoryGrowthAiStore();
	const growth = new GrowthAiService(growthStore, {
		audit,
		outbox,
		accounting,
		posSales: pos,
		inventory,
		purchasing,
		customerCrm: crm,
	});
	const commerce = new GrowthCommerceService(growthStore, {
		core: growth,
		aiCopilot,
		accounting,
		purchasing,
	});
	return {
		whA,
		whB,
		audit,
		outbox,
		accounting,
		posStore,
		pos,
		inventory,
		purchasing,
		crm,
		aiCopilot,
		growth,
		commerce,
	};
}

let orderSequence = 0;

function seedOrder(
	stack: ReturnType<typeof makeStack>,
	input: {
		tenantId?: string;
		customerId?: string;
		warehouseId: string;
		sku: string;
		quantity: number;
		unitPrice: number;
		createdAt: number;
	},
): PosOrder {
	orderSequence += 1;
	const total = input.quantity * input.unitPrice;
	const order: PosOrder = {
		id: `00000000-0000-4000-8000-${String(orderSequence).padStart(12, "0")}`,
		tenantId: input.tenantId ?? TENANT,
		shiftId: "shift-1",
		customerId: input.customerId ?? "customer-walk-in",
		warehouseId: input.warehouseId,
		lines: [
			{
				sku: input.sku,
				quantity: input.quantity,
				unitPrice: input.unitPrice,
				discountAmount: 0,
				lineTotal: total,
			},
		],
		subtotal: total,
		discountTotal: 0,
		vatRate: 0,
		vatAmount: 0,
		total,
		paymentMethod: "cash",
		status: "completed",
		correlationId: `seed-${orderSequence}`,
		createdAt: input.createdAt,
	};
	stack.posStore.insertOrder(order);
	return order;
}

/** Supplier + one purchase order, so purchase context exists for a SKU. */
function seedPurchaseHistory(
	stack: ReturnType<typeof makeStack>,
	input: { sku: string; unitCost: number; taxCode?: string },
) {
	const supplier = stack.purchasing.createSupplier(TENANT, {
		code: `SUP-${input.sku}`,
		name: `Supplier ${input.sku}`,
		taxCode: input.taxCode,
	});
	const order = stack.purchasing.createPurchaseOrder(TENANT, {
		supplierId: supplier.id,
		warehouseId: stack.whA,
		lines: [{ sku: input.sku, quantity: 100, unitCost: input.unitCost }],
	});
	return { supplier, order };
}

// ── GRW-NC01: registry, prompt governance, cost metering ────────────

test("NC01: model registry seeds defaults, prompts version, usage is metered per tenant", () => {
	const s = makeStack();
	const models = s.growth.listModels(TENANT);
	assert.equal(models.length, 5);
	assert.ok(models.every((m) => m.provider === "deterministic-mock"));

	const v1 = s.growth.registerPrompt(
		TENANT,
		{ key: "inbox.reply", template: "Trả lời khách: {text}" },
		ACTOR,
	);
	const v2 = s.growth.registerPrompt(
		TENANT,
		{ key: "inbox.reply", template: "Trả lời lịch sự: {text}" },
		ACTOR,
	);
	assert.equal(v1.version, 1);
	assert.equal(v2.version, 2);

	s.growth.recordUsage(TENANT, {
		modelKey: "mer-nl-executor",
		operation: "command.parse",
		inputText: "nhập 50 cái CA-CHA-01",
		outputText: "{}",
	});
	const summary = s.growth.usageSummary(TENANT);
	assert.equal(summary.totalCalls, 1);
	assert.ok(summary.totalCost > 0);
	assert.equal(
		summary.byModel.find((m) => m.modelKey === "mer-nl-executor")?.calls,
		1,
	);
	// Tenant B has its own (empty) meter.
	assert.equal(s.growth.usageSummary(TENANT_B).totalCalls, 0);
});

// ── GRW-NC03: safety policy gates ───────────────────────────────────

test("NC03: kill switch, blocked kinds and the confidence threshold gate execution", () => {
	const s = makeStack();
	const draft = {
		kind: "price.change" as const,
		source: "pricing" as const,
		title: "Đổi giá",
		explanation: "test",
		payload: { sku: "X", newPrice: 100 },
		confidence: 0.9,
	};
	// Below-threshold confidence → suggestion only, approval refused.
	const suggested = s.growth.createAction(
		TENANT,
		{ ...draft, confidence: 0.3 },
		ACTOR,
	);
	assert.equal(suggested.status, "suggested");
	assert.equal(suggested.executable, false);
	throwsCode(
		() => s.growth.approveAction(TENANT, suggested.id, ACTOR),
		"ACTION_NOT_PENDING",
	);
	// Blocked kind cannot even draft.
	s.growth.updatePolicy(TENANT, { blockedKinds: ["price.change"] }, ACTOR);
	throwsCode(
		() => s.growth.createAction(TENANT, draft, ACTOR),
		"ACTION_KIND_BLOCKED",
	);
	// Kill switch stops drafting entirely and is recorded as an incident.
	s.growth.updatePolicy(
		TENANT,
		{ blockedKinds: [], killSwitch: true },
		ACTOR,
	);
	throwsCode(
		() => s.growth.createAction(TENANT, draft, ACTOR),
		"AI_DISABLED_FOR_TENANT",
	);
	const incidents = s.growth.listIncidents(TENANT, {});
	assert.ok(incidents.total >= 2);
	assert.ok(incidents.items.some((i) => i.kind === "kill-switch-blocked"));
	assert.ok(incidents.items.some((i) => i.kind === "low-confidence-blocked"));
});

// ── GRW-01 + NC02: forecast → proposal → approve → real PO ──────────

test("GRW-01/NC02: forecast drafts a reorder proposal; approval executes a real purchase order", () => {
	const s = makeStack();
	const sku = "CA-CHA-01";
	seedPurchaseHistory(s, { sku, unitCost: 40_000 });
	s.inventory.receiveStock(TENANT, {
		warehouseId: s.whA,
		sku,
		quantity: 25,
	});
	const now = Date.now();
	// 14 consecutive days of sales, 5 units/day → dense history.
	for (let d = 1; d <= 14; d += 1) {
		seedOrder(s, {
			warehouseId: s.whA,
			sku,
			quantity: 5,
			unitPrice: 55_000,
			createdAt: now - d * DAY_MS,
		});
	}
	const run = s.growth.runForecast(
		TENANT,
		{ windowDays: 14, horizonDays: 14 },
		ACTOR,
	);
	const forecast = run.skus.find((f) => f.sku === sku);
	assert.ok(forecast, "forecast covers the stocked SKU");
	assert.ok(forecast.suggestedOrderQuantity > 0);
	assert.ok(forecast.confidence >= 0.6);
	assert.equal(
		s.outbox.list(TENANT, { type: "growth.forecast-completed" }).length,
		1,
	);

	const poCountBefore = s.purchasing.listPurchaseOrders(
		TENANT,
		{},
		{ page: 1, pageSize: 50 },
	).total;
	const { created, skipped } = s.growth.createReorderProposals(
		TENANT,
		run.id,
		ACTOR,
	);
	assert.equal(skipped.length, 0);
	assert.equal(created.length, 1);
	const action = created[0]!;
	assert.equal(action.kind, "purchase-order.create");
	assert.equal(action.status, "pending");
	assert.equal(
		s.outbox.list(TENANT, { type: "growth.reorder-proposed" }).length,
		1,
	);
	// Nothing has executed yet — the PO does not exist before approval.
	assert.equal(
		s.purchasing.listPurchaseOrders(TENANT, {}, { page: 1, pageSize: 50 })
			.total,
		poCountBefore,
	);
	const executed = s.growth.approveAction(TENANT, action.id, ACTOR);
	assert.equal(executed.status, "executed");
	assert.equal(executed.execution?.hostModule, "purchasing");
	const orders = s.purchasing.listPurchaseOrders(
		TENANT,
		{},
		{ page: 1, pageSize: 50 },
	);
	assert.equal(orders.total, poCountBefore + 1);
	assert.equal(
		s.outbox.list(TENANT, { type: "growth.action-executed" }).length,
		1,
	);
	// A rejected action executes nothing.
	const manual = s.growth.createAction(
		TENANT,
		{
			kind: "purchase-order.create",
			source: "command",
			title: "Nhập tay",
			explanation: "test",
			payload: {
				supplierId: "n/a",
				warehouseId: s.whA,
				lines: [{ sku, quantity: 1, unitCost: 1 }],
			},
			confidence: 0.9,
		},
		ACTOR,
	);
	const rejected = s.growth.rejectAction(TENANT, manual.id, {
		...ACTOR,
		note: "không cần",
	});
	assert.equal(rejected.status, "rejected");
	assert.equal(
		s.purchasing.listPurchaseOrders(TENANT, {}, { page: 1, pageSize: 50 })
			.total,
		poCountBefore + 1,
	);
});

// ── GRW-02: natural-language executor ───────────────────────────────

test("GRW-02: a Vietnamese purchase command drafts an action; an ambiguous one is clarified, never guessed", () => {
	const s = makeStack();
	const sku = "CA-CHA-01";
	seedPurchaseHistory(s, { sku, unitCost: 40_000 });
	s.inventory.receiveStock(TENANT, {
		warehouseId: s.whA,
		sku,
		quantity: 10,
	});
	const drafted = s.growth.submitCommand(
		TENANT,
		{ text: "nhập 50 cái CA-CHA-01" },
		ACTOR,
	);
	assert.equal(drafted.status, "drafted");
	assert.equal(drafted.action?.kind, "purchase-order.create");
	const lines = drafted.action?.payload.lines as {
		sku: string;
		quantity: number;
		unitCost: number;
	}[];
	assert.equal(lines[0]?.sku, sku);
	assert.equal(lines[0]?.quantity, 50);
	assert.equal(lines[0]?.unitCost, 40_000);

	const ambiguous = s.growth.submitCommand(
		TENANT,
		{ text: "nhập thêm hàng đi shop" },
		ACTOR,
	);
	assert.equal(ambiguous.status, "clarification-needed");
	assert.ok(ambiguous.missing.includes("sku"));
	assert.equal(ambiguous.action, undefined);
	// Only the drafted command produced an action.
	assert.equal(s.growth.listActions(TENANT, {}, {}).total, 1);
});

// ── GRW-03: AI inbox ────────────────────────────────────────────────

test("GRW-03: inbox classifies, drafts and never auto-sends sensitive messages", () => {
	const s = makeStack();
	// Default level "suggest": drafted only, no action queued.
	const greeting = s.growth.ingestInboxMessage(
		TENANT,
		{ channel: "zalo", conversationId: "conv-1", text: "xin chào shop" },
		ACTOR,
	);
	assert.equal(greeting.intent, "greeting");
	assert.equal(greeting.status, "drafted");
	assert.ok(greeting.draftReply.length > 0);

	// Level "draft": replies queue as approval actions.
	s.growth.updatePolicy(TENANT, { inboxAutomationLevel: "draft" }, ACTOR);
	const complaint = s.growth.ingestInboxMessage(
		TENANT,
		{
			channel: "zalo",
			conversationId: "conv-2",
			text: "hàng bị hỏng, tôi muốn khiếu nại hoàn tiền",
		},
		ACTOR,
	);
	assert.equal(complaint.intent, "complaint");
	assert.equal(complaint.sensitive, true);
	assert.equal(complaint.status, "queued");
	assert.ok(complaint.actionId);

	// Level "auto" + lowered threshold: a greeting may auto-send, a
	// complaint still queues for a human.
	s.growth.updatePolicy(
		TENANT,
		{ inboxAutomationLevel: "auto", inboxAutoSendMinConfidence: 0.8 },
		ACTOR,
	);
	const auto = s.growth.ingestInboxMessage(
		TENANT,
		{ channel: "facebook", conversationId: "conv-3", text: "chào shop" },
		ACTOR,
	);
	assert.equal(auto.status, "auto-sent");
	const complaint2 = s.growth.ingestInboxMessage(
		TENANT,
		{
			channel: "facebook",
			conversationId: "conv-4",
			text: "sản phẩm kém chất lượng quá",
		},
		ACTOR,
	);
	assert.equal(complaint2.status, "queued");
	const stats = s.growth.inboxStats(TENANT);
	assert.equal(stats.total, 4);
	assert.equal(stats.autoSent, 1);
	assert.equal(
		s.outbox.list(TENANT, {
			type: "growth.inbox-message-classified",
		}).length,
		4,
	);
});

// ── GRW-09: CDP churn insights ──────────────────────────────────────

test("GRW-09: churn refresh flags the dormant customer and emits the CRM-facing event", () => {
	const s = makeStack();
	const dormant = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Khách Vắng Lâu",
	});
	const active = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Khách Thân Thiết",
	});
	const now = Date.now();
	for (let d = 1; d <= 5; d += 1) {
		seedOrder(s, {
			customerId: active.id,
			warehouseId: s.whA,
			sku: "CA-CHA-01",
			quantity: 2,
			unitPrice: 55_000,
			createdAt: now - d * DAY_MS,
		});
	}
	const refreshed = s.growth.refreshInsights(TENANT, {}, ACTOR);
	assert.equal(refreshed.length, 2);
	assert.equal(refreshed.filter((i) => i.churnRisk >= 0.7).length, 1);
	const insights = s.growth.listInsights(TENANT, {}, {});
	const dormantInsight = insights.items.find(
		(i) => i.customerId === dormant.id,
	);
	assert.ok(dormantInsight);
	assert.equal(dormantInsight.churnRisk, 1);
	const flagged = s.outbox.list(TENANT, { type: "growth.churn-flagged" });
	assert.equal(flagged.length, 1);
	assert.equal(
		(flagged[0]?.envelope.payload as { customerId: string }).customerId,
		dormant.id,
	);
	const segments = s.growth.segmentSummary(TENANT);
	assert.ok(segments.length >= 1);
});

// ── GRW-04: document intake on the ai-copilot foundation ────────────

test("GRW-04: document intake drafts a booking action; approval creates the purchase order", () => {
	const s = makeStack();
	const sku = "CA-CHA-01";
	const { supplier } = seedPurchaseHistory(s, {
		sku,
		unitCost: 40_000,
		taxCode: "0312345678",
	});
	const poCountBefore = s.purchasing.listPurchaseOrders(
		TENANT,
		{},
		{ page: 1, pageSize: 50 },
	).total;
	const draft = s.commerce.intakeDocument(
		TENANT,
		{
			document: {
				documentType: "purchase-invoice",
				invoiceNumber: "HD-1001",
				supplierName: "Supplier CA-CHA-01",
				supplierTaxCode: "0312345678",
				lines: [
					{
						description: "Chả cá thác lác",
						sku,
						quantity: 10,
						unitPrice: 40_000,
					},
				],
			},
			warehouseId: s.whA,
		},
		ACTOR,
	);
	assert.equal(draft.supplierId, supplier.id);
	assert.equal(draft.status, "draft");
	assert.ok(draft.actionId);
	const executed = s.growth.approveAction(TENANT, draft.actionId!, ACTOR);
	assert.equal(executed.status, "executed");
	assert.equal(executed.execution?.hostModule, "purchasing");
	assert.equal(
		s.purchasing.listPurchaseOrders(TENANT, {}, { page: 1, pageSize: 50 })
			.total,
		poCountBefore + 1,
	);
	assert.equal(
		s.commerce.getDocumentDraft(TENANT, draft.id).status,
		"approved",
	);
});

// ── GRW-05: smart pricing with the loss guard ───────────────────────

test("GRW-05: pricing simulation blocks loss-making promotions", () => {
	const s = makeStack();
	const loss = s.commerce.simulatePricing(TENANT, {
		sku: "CA-CHA-01",
		currentPrice: 55_000,
		costPrice: 40_000,
		discountPercent: 30,
	});
	assert.equal(loss.lossBlocked, true);
	const healthy = s.commerce.simulatePricing(TENANT, {
		sku: "CA-CHA-01",
		currentPrice: 55_000,
		costPrice: 40_000,
		discountPercent: 10,
	});
	assert.equal(healthy.lossBlocked, false);
	// A healthy-margin recommendation drafts a price.change action
	// (the loss guard itself is exercised via simulatePricing above:
	// a recommendation is priced at cost / (1 - margin) >= cost, so
	// only an explicit below-cost candidate can ever be blocked).
	const recommended = s.commerce.recommendPricing(TENANT, {
		sku: "CA-CHA-01",
		costPrice: 40_000,
		currentPrice: 55_000,
		targetMarginPct: 0.25,
	});
	assert.equal(recommended.simulation.lossBlocked, false);
	assert.equal(recommended.action.kind, "price.change");
	assert.equal(recommended.action.status, "pending");
});

// ── GRW-06: offline-first POS sync ──────────────────────────────────

test("GRW-06: offline sync dedupes by client transaction id and queues oversell conflicts", () => {
	const s = makeStack();
	const sku = "CA-CHA-01";
	s.inventory.receiveStock(TENANT, {
		warehouseId: s.whA,
		sku,
		quantity: 10,
	});
	const batch = s.commerce.syncOfflineBatch(
		TENANT,
		{
			deviceId: "POS-TILL-1",
			transactions: [
				{
					clientTxId: "tx-1",
					warehouseId: s.whA,
					lines: [{ sku, quantity: 3, unitPrice: 55_000 }],
					total: 165_000,
					createdOfflineAt: Date.now(),
				},
				{
					clientTxId: "tx-2",
					warehouseId: s.whA,
					lines: [{ sku, quantity: 50, unitPrice: 55_000 }],
					total: 2_750_000,
					createdOfflineAt: Date.now(),
				},
			],
		},
		ACTOR,
	);
	assert.equal(batch.acceptedTxIds.length, 1);
	assert.equal(batch.conflictIds.length, 1);
	// Re-syncing the same batch is a no-op: both ids are duplicates.
	const again = s.commerce.syncOfflineBatch(
		TENANT,
		{
			deviceId: "POS-TILL-1",
			transactions: [
				{
					clientTxId: "tx-1",
					warehouseId: s.whA,
					lines: [{ sku, quantity: 3, unitPrice: 55_000 }],
					total: 165_000,
					createdOfflineAt: Date.now(),
				},
			],
		},
		ACTOR,
	);
	assert.equal(again.duplicateTxIds.length, 1);
	assert.equal(again.acceptedTxIds.length, 0);
	const conflicts = s.commerce.listOfflineConflicts(TENANT, {
		status: "open",
	});
	assert.equal(conflicts.length, 1);
	const resolved = s.commerce.resolveOfflineConflict(
		TENANT,
		conflicts[0]!.id,
		{ resolution: "discard" },
		ACTOR,
	);
	assert.equal(resolved.status, "discarded");
});

// ── GRW-07: transfer + route optimisation ───────────────────────────

test("GRW-07: transfer recommendation moves surplus to the starving warehouse; route plan beats the naive order", () => {
	const s = makeStack();
	const sku = "CA-CHA-02";
	seedPurchaseHistory(s, { sku, unitCost: 40_000 });
	s.inventory.receiveStock(TENANT, {
		warehouseId: s.whA,
		sku,
		quantity: 200,
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: s.whB,
		sku,
		quantity: 5,
	});
	const now = Date.now();
	// WH-A sells slowly (0.5/day), WH-B sells fast (5/day).
	for (let d = 1; d <= 7; d += 1) {
		seedOrder(s, {
			warehouseId: s.whA,
			sku,
			quantity: 2,
			unitPrice: 55_000,
			createdAt: now - d * DAY_MS,
		});
	}
	for (let d = 1; d <= 14; d += 1) {
		seedOrder(s, {
			warehouseId: s.whB,
			sku,
			quantity: 10,
			unitPrice: 55_000,
			createdAt: now - d * DAY_MS,
		});
	}
	const recs = s.commerce.recommendTransfers(TENANT, {}, ACTOR);
	assert.equal(recs.length, 1);
	assert.equal(recs[0]?.fromWarehouseId, s.whA);
	assert.equal(recs[0]?.toWarehouseId, s.whB);
	assert.ok((recs[0]?.quantity ?? 0) > 0);
	assert.ok((recs[0]?.estimatedSaving ?? 0) > 0);
	// The transfer is only a proposal: an approval action exists.
	assert.ok(recs[0]?.actionId);

	const plan = s.commerce.planRoute(TENANT, {
		depotZone: "Z0",
		stops: [
			{ id: "S1", zone: "Z1" },
			{ id: "S2", zone: "Z2" },
			{ id: "S3", zone: "Z3" },
		],
		zoneDistances: [
			{ from: "Z0", to: "Z1", km: 2, minutes: 6 },
			{ from: "Z0", to: "Z2", km: 9, minutes: 20 },
			{ from: "Z0", to: "Z3", km: 5, minutes: 12 },
			{ from: "Z1", to: "Z2", km: 3, minutes: 8 },
			{ from: "Z1", to: "Z3", km: 8, minutes: 18 },
			{ from: "Z2", to: "Z3", km: 4, minutes: 10 },
		],
	});
	assert.deepEqual([...plan.orderedStopIds].sort(), ["S1", "S2", "S3"]);
	assert.ok(plan.totalCost <= plan.baselineCost);
});

// ── GRW-08: reconciliation + tax checks ─────────────────────────────

test("GRW-08: reconciliation matches statement lines and drafts postings for the rest; approval posts a balanced entry", () => {
	const s = makeStack();
	s.accounting.postEntry(TENANT, {
		memo: "Thu tiền đơn TT-001",
		lines: [
			{ accountCode: "112", debit: 5_000_000, credit: 0 },
			{ accountCode: "131", debit: 0, credit: 5_000_000 },
		],
	});
	const now = Date.now();
	const run = s.commerce.runReconciliation(
		TENANT,
		{
			statementLines: [
				{ reference: "TT-001", date: now, amount: 5_000_000 },
				{ reference: "TT-002", date: now, amount: 7_000_000 },
			],
		},
		ACTOR,
	);
	assert.equal(run.matches.length, 1);
	assert.deepEqual(run.unmatchedStatementIndexes, [1]);
	assert.equal(run.suggestionActionIds.length, 1);
	const entriesBefore = s.accounting.listEntries(
		TENANT,
		{},
		{ page: 1, pageSize: 50 },
	).total;
	const executed = s.growth.approveAction(
		TENANT,
		run.suggestionActionIds[0]!,
		ACTOR,
	);
	assert.equal(executed.status, "executed");
	assert.equal(executed.execution?.hostModule, "accounting");
	const entries = s.accounting.listEntries(
		TENANT,
		{},
		{ page: 1, pageSize: 50 },
	);
	assert.equal(entries.total, entriesBefore + 1);
	const posted = entries.items.find(
		(e) => e.id === executed.execution?.hostReferenceId,
	);
	assert.ok(posted);
	assert.equal(posted.totalDebit, posted.totalCredit);
	assert.equal(posted.totalDebit, 7_000_000);

	// Tax: VAT arithmetic that does not add up raises an alert.
	const bad = s.commerce.checkTaxInvoice(TENANT, {
		invoiceNumber: "VAT-1",
		supplierTaxCode: "0312345678",
		totalAmount: 1_100_000,
		vatAmount: 150_000,
		vatRate: 0.1,
	});
	assert.equal(bad.valid, false);
	assert.ok(bad.alerts.some((a) => a.kind === "vat-mismatch"));
	const good = s.commerce.checkTaxInvoice(TENANT, {
		invoiceNumber: "VAT-2",
		supplierTaxCode: "0312345678",
		totalAmount: 1_100_000,
		vatAmount: 100_000,
		vatRate: 0.1,
	});
	assert.equal(good.valid, true);
	assert.equal(s.commerce.listTaxAlerts(TENANT).length, 1);
});

// ── GRW-10: partner marketplace ─────────────────────────────────────

test("GRW-10: partner apps are reviewed before keys issue; access is scoped and logged", () => {
	const s = makeStack();
	const app = s.commerce.registerPartnerApp(TENANT, {
		name: "Đối tác giao vận",
		scopes: ["orders.read"],
	});
	assert.equal(app.status, "pending");
	throwsCode(
		() => s.commerce.issuePartnerKey(TENANT, app.id, ACTOR),
		"PARTNER_APP_NOT_ACTIVE",
	);
	s.commerce.reviewPartnerApp(TENANT, app.id, { decision: "approve" }, ACTOR);
	const issued = s.commerce.issuePartnerKey(TENANT, app.id, ACTOR);
	assert.ok(issued.apiKey.startsWith("mer_live_"));
	const allowed = s.commerce.checkPartnerAccess(TENANT, {
		apiKey: issued.apiKey,
		scope: "orders.read",
	});
	assert.equal(allowed.allowed, true);
	const denied = s.commerce.checkPartnerAccess(TENANT, {
		apiKey: issued.apiKey,
		scope: "payments.write",
	});
	assert.equal(denied.allowed, false);
	assert.equal(s.commerce.listPartnerAccessLogs(TENANT).length, 2);
	s.commerce.revokePartnerApp(TENANT, app.id, ACTOR);
	const afterRevoke = s.commerce.checkPartnerAccess(TENANT, {
		apiKey: issued.apiKey,
		scope: "orders.read",
	});
	assert.equal(afterRevoke.allowed, false);
});

// ── GRW-11: anonymised benchmarks ───────────────────────────────────

test("GRW-11: benchmarks refuse a small cohort and never expose tenant ids", () => {
	const s = makeStack();
	const tenants = [
		TENANT,
		TENANT_B,
		"33333333-3333-4333-8333-333333333333",
		"44444444-4444-4444-8444-444444444444",
		"55555555-5555-4555-8555-555555555555",
	];
	for (const t of tenants.slice(0, 4)) {
		s.commerce.optInBenchmark(
			t,
			{ industry: "fnb", sizeBand: "small" },
			ACTOR,
		);
		s.commerce.submitBenchmarkSnapshot(t, {
			period: "2026-11",
			revenue: 100_000_000,
			grossMarginPct: 30,
			inventoryTurnover: 6,
		});
	}
	throwsCode(
		() => s.commerce.benchmarkReport(TENANT, "2026-11"),
		"BENCHMARK_COHORT_TOO_SMALL",
	);
	const fifth = tenants[4]!;
	s.commerce.optInBenchmark(
		fifth,
		{ industry: "fnb", sizeBand: "small" },
		ACTOR,
	);
	s.commerce.submitBenchmarkSnapshot(fifth, {
		period: "2026-11",
		revenue: 300_000_000,
		grossMarginPct: 40,
		inventoryTurnover: 9,
	});
	const report = s.commerce.benchmarkReport(TENANT, "2026-11");
	assert.equal(report.cohortSize, 5);
	assert.equal(report.averageRevenue, 140_000_000);
	const serialized = JSON.stringify(report);
	for (const t of tenants) {
		assert.ok(
			!serialized.includes(t),
			"no tenant id leaks into the report",
		);
	}
	// A tenant that never opted in cannot read a report at all.
	throwsCode(
		() =>
			s.commerce.benchmarkReport(
				"66666666-6666-4666-8666-666666666666",
				"2026-11",
			),
		"BENCHMARK_NOT_OPTED_IN",
	);
});

// ── GRW-12: owner app support surface ───────────────────────────────

test("GRW-12: owner overview aggregates the day and threshold rules raise alerts", () => {
	const s = makeStack();
	seedOrder(s, {
		warehouseId: s.whA,
		sku: "CA-CHA-01",
		quantity: 4,
		unitPrice: 55_000,
		createdAt: Date.now(),
	});
	const overview = s.commerce.ownerOverview(TENANT);
	assert.equal(overview.ordersToday, 1);
	assert.equal(overview.revenueToday, 220_000);
	s.commerce.createOwnerAlertRule(
		TENANT,
		{ metric: "revenue-today", threshold: 100_000, direction: "above" },
		ACTOR,
	);
	const alerts = s.commerce.evaluateOwnerAlerts(TENANT, ACTOR);
	assert.equal(alerts.length, 1);
	assert.equal(s.commerce.listOwnerAlerts(TENANT).length, 1);
	// One alert per rule per day: re-evaluating does not duplicate.
	assert.equal(s.commerce.evaluateOwnerAlerts(TENANT, ACTOR).length, 0);
});

// ── GRW-13: social commerce ─────────────────────────────────────────

test("GRW-13: content variants need human approval before publishing; sales attribute to listings", () => {
	const s = makeStack();
	const listing = s.commerce.createSocialListing(TENANT, {
		sessionId: "LIVE-1",
		channel: "tiktok",
		sku: "CA-CHA-01",
		title: "Chả cá thác lác chiên giòn",
	});
	const variants = s.commerce.draftSocialVariants(
		TENANT,
		listing.id,
		{ count: 2 },
		ACTOR,
	);
	assert.equal(variants.length, 2);
	throwsCode(
		() => s.commerce.publishSocialVariant(TENANT, variants[0]!.id, ACTOR),
		"SOCIAL_VARIANT_NOT_APPROVED",
	);
	s.commerce.approveSocialVariant(TENANT, variants[0]!.id, ACTOR);
	const { action } = s.commerce.publishSocialVariant(
		TENANT,
		variants[0]!.id,
		ACTOR,
	);
	assert.ok(action);
	const executed = s.growth.approveAction(TENANT, action!.id, ACTOR);
	assert.equal(executed.status, "executed");
	const order = seedOrder(s, {
		warehouseId: s.whA,
		sku: "CA-CHA-01",
		quantity: 2,
		unitPrice: 55_000,
		createdAt: Date.now(),
	});
	s.commerce.recordSocialAttribution(TENANT, {
		listingId: listing.id,
		orderId: order.id,
		amount: 110_000,
	});
	const performance = s.commerce.socialPerformance(TENANT);
	assert.equal(performance.length, 1);
	assert.equal(performance[0]?.attributedRevenue, 110_000);
	assert.equal(performance[0]?.attributedOrders, 1);
});

// ── GRW-14: embedded payments ───────────────────────────────────────

test("GRW-14: QR intents, installment quotes and reconciliation; card data is refused", () => {
	const s = makeStack();
	const intent = s.commerce.createPaymentQr(
		TENANT,
		{ orderId: "ORD-1", amount: 500_000 },
		ACTOR,
	);
	assert.ok(intent.qrPayload.includes("ORD-1"));
	assert.equal(intent.status, "pending");
	throwsCode(
		() =>
			s.commerce.createPaymentQr(
				TENANT,
				{
					orderId: "ORD-2",
					amount: 100_000,
					cardNumber: "4111111111111111",
				},
				ACTOR,
			),
		"SENSITIVE_PAYMENT_DATA",
	);
	const quote = s.commerce.quoteInstallment(TENANT, {
		amount: 12_000_000,
		months: 12,
	});
	assert.equal(quote.months, 12);
	assert.ok(quote.totalPayable > 12_000_000);
	assert.ok(Math.abs(quote.monthlyPayment * 12 - quote.totalPayable) <= 12);
	const rec = s.commerce.reconcilePayments(
		TENANT,
		{
			statement: [
				{ reference: intent.id, amount: 500_000 },
				{ reference: "UNKNOWN-REF", amount: 1_000 },
			],
		},
		ACTOR,
	);
	assert.deepEqual(rec.matchedIntentIds, [intent.id]);
	assert.deepEqual(rec.unknownReferences, ["UNKNOWN-REF"]);
});

// ── Tenant isolation ────────────────────────────────────────────────

test("growth-ai artefacts are tenant-isolated", () => {
	const s = makeStack();
	s.growth.createAction(
		TENANT,
		{
			kind: "price.change",
			source: "pricing",
			title: "A only",
			explanation: "test",
			payload: { sku: "X", newPrice: 1 },
			confidence: 0.9,
		},
		ACTOR,
	);
	s.growth.ingestInboxMessage(
		TENANT,
		{ channel: "zalo", conversationId: "conv-a", text: "xin chào shop" },
		ACTOR,
	);
	s.commerce.registerPartnerApp(TENANT, {
		name: "App A",
		scopes: ["orders.read"],
	});
	assert.equal(s.growth.listActions(TENANT_B, {}, {}).total, 0);
	assert.equal(s.growth.listInboxMessages(TENANT_B, {}, {}).total, 0);
	assert.equal(s.commerce.listPartnerApps(TENANT_B).length, 0);
	throwsCode(
		() =>
			s.growth.getAction(
				TENANT_B,
				s.growth.listActions(TENANT, {}, {}).items[0]!.id,
			),
		"GROWTH_ACTION_NOT_FOUND",
	);
});

test("GRW-UP26: winback offer drafts a pending action sized by CLV/risk and only executes after approval", () => {
	const s = makeStack();
	const churn = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Khách Vắng Lâu",
	});
	const customer = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Khách Thân Thiết",
	});
	const now = Date.now();
	for (let d = 1; d <= 5; d += 1) {
		seedOrder(s, {
			customerId: customer.id,
			warehouseId: s.whA,
			sku: "CA-CHA-01",
			quantity: 2,
			unitPrice: 55_000,
			createdAt: now - d * DAY_MS,
		});
	}
	s.growth.refreshInsights(TENANT, {}, ACTOR);
	const result = s.growth.createWinbackOffer(TENANT, churn.id, {
		channel: "zalo",
	});
	assert.equal(result.sent, false);
	assert.equal(result.action.status, "pending");
	assert.equal(result.action.kind, "customer.winback-offer");
	assert.equal(result.action.source, "cdp");
	assert.ok(result.offer.discountPercent >= 10);
	assert.ok(result.offer.maxDiscountAmount >= 50_000);
	assert.ok(result.offer.maxDiscountAmount <= 500_000);
	assert.ok(result.offer.messageDraft.includes(result.offer.voucherCode));
	assert.equal(
		s.growth.listActions(TENANT, { status: "pending" }).total,
		1,
	);
	// Nothing has executed/sent before approval: no execution record
	// and no growth.action-executed event yet.
	assert.equal(result.action.execution, undefined);
	assert.equal(
		s.outbox.list(TENANT, { type: "growth.action-executed" }).length,
		0,
	);
	const executed = s.growth.approveAction(TENANT, result.action.id, {
		actorId: "owner-1",
	});
	assert.equal(executed.status, "executed");
	assert.equal(executed.execution?.hostModule, "marketing-automation");
	assert.equal(executed.execution?.hostReferenceId, churn.id);
	// A loyal customer gets a smaller, still-pending offer.
	const loyal = s.growth.createWinbackOffer(TENANT, customer.id, {});
	assert.equal(loyal.action.status, "pending");
	assert.ok(loyal.offer.discountPercent <= result.offer.discountPercent);
	throwsCode(
		() => s.growth.createWinbackOffer(TENANT, "missing-customer", {}),
		"CUSTOMER_INSIGHT_NOT_FOUND",
	);
	throwsCode(
		() =>
			s.growth.createWinbackOffer(TENANT, churn.id, {
				channel: "pigeon" as never,
			}),
		"VALIDATION_FAILED",
	);
});

test("GRW-UP26: Tết seasonal window follows the exact lunar date per year", () => {
	const tet = DEFAULT_SEASONAL_EVENTS.find(
		(event) => event.name === "Tết Nguyên Đán",
	);
	assert.ok(tet);
	assert.deepEqual(tet.exactDatesByYear?.[2025], {
		monthDayStart: "01-15",
		monthDayEnd: "02-01",
	});
	assert.deepEqual(tet.exactDatesByYear?.[2026], {
		monthDayStart: "02-03",
		monthDayEnd: "02-20",
	});
	assert.deepEqual(tet.exactDatesByYear?.[2027], {
		monthDayStart: "01-23",
		monthDayEnd: "02-09",
	});
	assert.deepEqual(tet.exactDatesByYear?.[2028], {
		monthDayStart: "01-12",
		monthDayEnd: "01-29",
	});
	// The seeded window for the current/next year contains that
	// year's Tết day (when the year is in the table).
	const s = makeStack();
	const events = s.growth
		.listSeasonalEvents(TENANT)
		.filter((event) => event.name === "Tết Nguyên Đán");
	assert.ok(events.length >= 2);
	const tetDayByYear: Record<string, string> = {
		"2025": "2025-01-29",
		"2026": "2026-02-17",
		"2027": "2027-02-06",
		"2028": "2028-01-26",
	};
	for (const event of events) {
		const tetDay = tetDayByYear[event.startDate.slice(0, 4)];
		if (tetDay) {
			assert.ok(event.startDate <= tetDay && tetDay <= event.endDate);
			assert.notEqual(
				`${event.startDate.slice(5)}..${event.endDate.slice(5)}`,
				"01-20..02-10",
			);
		}
	}
});

test("GRW-UP26: automatic pricing drafts a pending discount for overstock and keeps price otherwise", () => {
	const s = makeStack();
	const overstock = s.commerce.autoPricingRecommendation(TENANT, {
		sku: "CHA-CA",
		currentPrice: 100000,
		costPrice: 60000,
		availableStock: 1000,
		monthlyVolume: 100,
	});
	// 1000 units at 100/month ≈ 300 days of cover → 15% tier.
	assert.equal(overstock.discountPercent, 15);
	assert.equal(overstock.simulation?.candidatePrice, 85000);
	assert.equal(overstock.action?.status, "pending");
	assert.equal(overstock.action?.kind, "price.change");
	assert.equal(overstock.action?.payload.auto, true);
	const healthy = s.commerce.autoPricingRecommendation(TENANT, {
		sku: "CHA-CA",
		currentPrice: 100000,
		costPrice: 60000,
		availableStock: 50,
		monthlyVolume: 100,
	});
	assert.equal(healthy.action, null);
	assert.equal(healthy.discountPercent, 0);
	// The cost+5% floor caps the discount: never below 63000 here.
	const floored = s.commerce.autoPricingRecommendation(TENANT, {
		sku: "CHA-CA",
		currentPrice: 70000,
		costPrice: 60000,
		availableStock: 1000,
		monthlyVolume: 100,
	});
	assert.equal(floored.simulation?.candidatePrice, 63000);
	assert.equal(floored.simulation?.lossBlocked, false);
	throwsCode(
		() =>
			s.commerce.autoPricingRecommendation(TENANT, {
				sku: "",
				currentPrice: -1,
				costPrice: -2,
			}),
		"VALIDATION_FAILED",
	);
});
