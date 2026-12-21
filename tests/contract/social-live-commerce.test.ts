import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { MarketingAutomationService } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation.service";
import { InMemoryMarketingAutomationStore } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation-store";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { SocialLiveCommerceService } from "../../packages/backend-modules/src/groups/sales/modules/social-live-commerce/application/social-live-commerce.service";
import { InMemorySocialLiveCommerceStore } from "../../packages/backend-modules/src/groups/sales/modules/social-live-commerce/application/social-live-commerce-store";
import {
	extractPhone,
	maskPhones,
} from "../../packages/backend-modules/src/groups/sales/modules/social-live-commerce/public";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";

const TENANT = "11111111-1111-4111-8111-111111111111";

/**
 * Phase-2 Batch 3 stack: social-live-commerce on the shared backbone —
 * conversations and draft orders in sales, support tickets opened in
 * support-warranty from the `social.ticket-requested` event, and the
 * marketing-automation leftovers (abandoned carts, campaign budget
 * cap) — wired exactly as the Nest modules wire them.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const social = new SocialLiveCommerceService(
		new InMemorySocialLiveCommerceStore(),
		{ audit, outbox },
	);
	const support = new SupportWarrantyService(
		new InMemorySupportWarrantyStore(),
		{ audit, outbox },
	);
	const marketing = new MarketingAutomationService(
		new InMemoryMarketingAutomationStore(),
		{ audit, outbox },
	);
	social.registerOutboxHandlers(outbox);
	support.registerOutboxHandlers(outbox);
	marketing.registerOutboxHandlers(outbox);
	return { audit, outbox, social, support, marketing };
}

test("webhook replay is idempotent: no duplicate conversation or message", () => {
	const s = makeStack();
	const channel = s.social.createChannel(TENANT, {
		channelType: "facebook",
		externalId: "page-1",
		name: "Fanpage MER",
	});
	const event = {
		eventId: "evt-1",
		kind: "message" as const,
		externalCustomerId: "fb-user-1",
		customerName: "Chị Lan",
		text: "Cho mình hỏi giá chả cá",
	};
	const first = s.social.ingestWebhook(TENANT, channel.id, event);
	const replay = s.social.ingestWebhook(TENANT, channel.id, event);
	assert.equal(first.duplicate, false);
	assert.equal(replay.duplicate, true);
	assert.equal(replay.conversation.id, first.conversation.id);
	assert.equal(s.social.listConversations(TENANT, {}).total, 1);
	assert.equal(
		s.social.listMessages(TENANT, first.conversation.id).length,
		1,
	);
});

test("chat becomes a draft order with the phone auto-captured from the text", async () => {
	const s = makeStack();
	const channel = s.social.createChannel(TENANT, {
		channelType: "zalo",
		externalId: "oa-1",
		name: "Zalo OA",
	});
	const inbound = s.social.ingestWebhook(TENANT, channel.id, {
		eventId: "evt-10",
		kind: "message",
		externalCustomerId: "zl-user-1",
		text: "Lấy em 2kg chả cá, gọi 0901 234 567 nhé",
	});
	// The phone was lifted onto the conversation by the ingress.
	assert.equal(inbound.conversation.phone, "0901234567");
	const draft = s.social.createDraftOrder(TENANT, inbound.conversation.id, {
		lines: [{ sku: "CHA-CA", quantity: 2, unitPrice: 250000 }],
		sourceMessageId: inbound.message?.id,
	});
	assert.equal(draft.status, "draft");
	assert.equal(draft.number, "DO-0001");
	assert.equal(draft.phone, "0901234567");
	// Re-submitting the same source message returns the same order.
	const again = s.social.createDraftOrder(TENANT, inbound.conversation.id, {
		lines: [{ sku: "CHA-CA", quantity: 2, unitPrice: 250000 }],
		sourceMessageId: inbound.message?.id,
	});
	assert.equal(again.id, draft.id);
	await s.outbox.dispatchPending();
	const emitted = s.outbox
		.list(TENANT, { type: "social.draft-order-created" })
		.filter((record) => record.status === "dispatched");
	assert.equal(emitted.length, 1);
	// A conversation without a phone lands in the needs-info queue.
	const bare = s.social.ingestWebhook(TENANT, channel.id, {
		eventId: "evt-11",
		kind: "message",
		externalCustomerId: "zl-user-2",
		text: "Shop còn hàng không?",
	});
	const incomplete = s.social.createDraftOrder(TENANT, bare.conversation.id, {
		lines: [{ sku: "CHA-CA", quantity: 1, unitPrice: 250000 }],
	});
	assert.equal(incomplete.status, "needs-info");
});

test("live comments hide phone numbers and a keyword rule drafts the order", () => {
	const s = makeStack();
	const channel = s.social.createChannel(TENANT, {
		channelType: "facebook",
		externalId: "page-1",
		name: "Fanpage MER",
	});
	const session = s.social.createLiveSession(TENANT, {
		channelId: channel.id,
		title: "Livestream tối nay",
		scheduledAt: Date.now(),
	});
	s.social.addCommentRule(TENANT, session.id, {
		pattern: "chốt",
		sku: "CHA-CA",
		quantity: 1,
	});
	const result = s.social.simulateLiveComment(TENANT, session.id, {
		externalCustomerId: "fb-fan-1",
		customerName: "Anh Tuấn",
		text: "chốt 1kg, sđt 0912345678",
	});
	assert.equal(result.message.hidden, true);
	assert.equal(result.message.phoneMasked, true);
	assert.ok(result.message.text.includes("091****78"));
	assert.ok(!result.message.text.includes("0912345678"));
	assert.equal(result.matched, true);
	assert.ok(result.draftOrder);
	assert.equal(result.draftOrder?.lines[0]?.sku, "CHA-CA");
	assert.equal(result.draftOrder?.phone, "0912345678");
	// The helpers behave on their own too.
	assert.equal(extractPhone("gọi 0901.234.567 giúp em"), "0901234567");
	assert.deepEqual(maskPhones("sđt 0901234567"), {
		text: "sđt 090****67",
		found: true,
	});
});

test("round-robin assignment is fair across the candidate pool", () => {
	const s = makeStack();
	const channel = s.social.createChannel(TENANT, {
		channelType: "facebook",
		externalId: "page-1",
		name: "Fanpage MER",
	});
	const candidates = [{ agentId: "agent-a" }, { agentId: "agent-b" }];
	const assignees: string[] = [];
	for (let i = 0; i < 3; i += 1) {
		const inbound = s.social.ingestWebhook(TENANT, channel.id, {
			eventId: `evt-rr-${i}`,
			kind: "message",
			externalCustomerId: `fb-user-rr-${i}`,
			text: "Tư vấn giúp mình",
		});
		const assignment = s.social.assignConversation(
			TENANT,
			inbound.conversation.id,
			{ mode: "round-robin", candidates },
		);
		assignees.push(assignment.assigneeId);
	}
	assert.deepEqual(assignees, ["agent-a", "agent-b", "agent-a"]);
	const stats = s.social.getAssignmentStats(TENANT);
	assert.equal(stats.find((row) => row.agentId === "agent-a")?.assigned, 2);
	assert.equal(stats.find((row) => row.agentId === "agent-b")?.assigned, 1);
});

test("chatbot answers in-flow keywords and hands off outside the flow", () => {
	const s = makeStack();
	const flow = s.social.createChatbotFlow(TENANT, {
		name: "FAQ chả cá",
		blocks: [
			{
				id: "price",
				keywords: ["giá", "price"],
				reply: "Chả cá 250k/kg ạ",
			},
		],
		fallbackReply: "Dạ em chuyển nhân viên ạ",
	});
	const answered = s.social.evaluateChatbotFlow(TENANT, flow.id, {
		text: "Cho hỏi giá cá hôm nay",
	});
	assert.equal(answered.matched, true);
	assert.equal(answered.blockId, "price");
	assert.equal(answered.handoffToHuman, false);
	assert.equal(answered.reply, "Chả cá 250k/kg ạ");
	const handoff = s.social.evaluateChatbotFlow(TENANT, flow.id, {
		text: "Em muốn khiếu nại đơn hôm qua",
	});
	assert.equal(handoff.matched, false);
	assert.equal(handoff.handoffToHuman, true);
});

test("a conversation escalation opens exactly one SLA-stamped support ticket", async () => {
	const s = makeStack();
	const channel = s.social.createChannel(TENANT, {
		channelType: "facebook",
		externalId: "page-1",
		name: "Fanpage MER",
	});
	const inbound = s.social.ingestWebhook(TENANT, channel.id, {
		eventId: "evt-ticket-1",
		kind: "message",
		externalCustomerId: "fb-user-ticket",
		text: "Cá hôm qua bị hỏng rồi shop ơi",
	});
	const request = s.social.requestTicket(TENANT, inbound.conversation.id, {
		subject: "Khiếu nại chất lượng",
		priority: "high",
	});
	assert.equal(request.conversationId, inbound.conversation.id);
	assert.equal(request.requested, true);
	await s.outbox.dispatchPending();
	const tickets = s.support.listTickets(TENANT, {});
	assert.equal(tickets.total, 1);
	const ticket = tickets.items[0];
	assert.ok(ticket);
	assert.equal(ticket.number, "ST-0001");
	assert.equal(ticket.conversationId, inbound.conversation.id);
	assert.equal(ticket.priority, "high");
	assert.equal(ticket.slaDueAt - ticket.createdAt, 8 * 3_600_000);
	// Escalating again does not open a second ticket.
	s.social.requestTicket(TENANT, inbound.conversation.id, {
		subject: "Khiếu nại chất lượng",
		priority: "high",
	});
	await s.outbox.dispatchPending();
	assert.equal(s.support.listTickets(TENANT, {}).total, 1);
});

test("care campaign messages follow the order once, not on replay", async () => {
	const s = makeStack();
	s.social.createCareCampaign(TENANT, {
		name: "Chăm sóc sau bán",
		triggerStatus: "order-created",
		template: "Đơn {orderId} đã được xác nhận ạ",
	});
	const appendOrder = (eventId: string) =>
		s.outbox.append({
			eventId,
			type: "omni.order-imported",
			tenantId: TENANT,
			correlationId: "test-correlation",
			payload: {
				orderId: "order-care-1",
				externalOrderId: "ext-1",
				channelId: "page-1",
				channelType: "facebook",
				customerId: "cust-care",
				warehouseId: "wh-1",
				subtotal: 250000,
				vatAmount: 0,
				total: 250000,
				lineCount: 1,
				lines: [{ sku: "CHA-CA", quantity: 1 }],
			},
		});
	appendOrder("care-event-1");
	await s.outbox.dispatchPending();
	appendOrder("care-event-2");
	await s.outbox.dispatchPending();
	const logs = s.social.listCareLogs(TENANT);
	assert.equal(logs.length, 1);
	assert.equal(logs[0]?.orderId, "order-care-1");
	assert.ok(logs[0]?.text.includes("order-care-1"));
});

test("abandoned-cart reminders are capped and stop at the purchase", async () => {
	const s = makeStack();
	const t0 = 1_700_000_000_000;
	s.marketing.recordCartActivity(TENANT, {
		customerId: "cust-cart",
		channel: "web",
		lines: [{ sku: "CHA-CA", quantity: 1, unitPrice: 250000 }],
		at: t0,
	});
	const sweep = {
		idleMs: 30 * 60_000,
		maxReminders: 2,
		minIntervalMs: 60 * 60_000,
	};
	const first = s.marketing.runAbandonedCartReminders(TENANT, {
		...sweep,
		at: t0 + 31 * 60_000,
	});
	assert.equal(first.sent.length, 1);
	// Too soon for a second reminder.
	const tooSoon = s.marketing.runAbandonedCartReminders(TENANT, {
		...sweep,
		at: t0 + 40 * 60_000,
	});
	assert.equal(tooSoon.sent.length, 0);
	// After the interval the second (and last) reminder goes out.
	const second = s.marketing.runAbandonedCartReminders(TENANT, {
		...sweep,
		at: t0 + 100 * 60_000,
	});
	assert.equal(second.sent.length, 1);
	const capped = s.marketing.runAbandonedCartReminders(TENANT, {
		...sweep,
		at: t0 + 200 * 60_000,
	});
	assert.equal(capped.sent.length, 0);
	// A purchase converts the cart and ends the journey.
	s.marketing.recordCartActivity(TENANT, {
		customerId: "cust-buyer",
		channel: "web",
		lines: [{ sku: "CHA-CA", quantity: 1, unitPrice: 250000 }],
		at: t0,
	});
	s.outbox.append({
		eventId: "pos-done-1",
		type: "pos.order-completed",
		tenantId: TENANT,
		correlationId: "test-correlation",
		payload: {
			orderId: "order-pos-1",
			shiftId: "shift-1",
			customerId: "cust-buyer",
			warehouseId: "wh-1",
			subtotal: 250000,
			discountTotal: 0,
			vatRate: 0,
			vatAmount: 0,
			total: 250000,
			paymentMethod: "cash",
			lineCount: 1,
		},
	});
	await s.outbox.dispatchPending();
	const carts = s.marketing.listCarts(TENANT, { customerId: "cust-buyer" });
	assert.equal(carts.items[0]?.status, "converted");
	const afterPurchase = s.marketing.runAbandonedCartReminders(TENANT, {
		...sweep,
		at: t0 + 300 * 60_000,
	});
	assert.equal(
		afterPurchase.sent.filter((r) => r.customerId === "cust-buyer").length,
		0,
	);
});

test("promo stacking honours priority and the budget cap stops the campaign", () => {
	const s = makeStack();
	const window = { startsAt: 1, endsAt: Number.MAX_SAFE_INTEGER };
	const head = s.marketing.createCampaign(TENANT, {
		name: "Ưu tiên 1",
		...window,
		priority: 1,
		stackable: false,
		budgetCap: 150_000,
		rules: [{ kind: "percent", percentOff: 10 }],
	});
	const tail = s.marketing.createCampaign(TENANT, {
		name: "Ưu tiên 2",
		...window,
		priority: 2,
		stackable: true,
		rules: [{ kind: "percent", percentOff: 20 }],
	});
	s.marketing.activateCampaign(TENANT, head.id);
	s.marketing.activateCampaign(TENANT, tail.id);
	const basket = [{ sku: "CHA-CA", quantity: 4, unitPrice: 250000 }];
	// The non-stackable head campaign wins; the tail never evaluates.
	const firstEval = s.marketing.evaluatePromotions(TENANT, basket, {});
	assert.deepEqual(
		firstEval.discounts.map((d) => d.campaignId),
		[head.id],
	);
	assert.equal(firstEval.totalDiscount, 100_000);
	// Record the grants of two sales; the second crosses the cap.
	const sale1 = s.marketing.recordPromotionUsage(TENANT, {
		orderReference: "order-1",
		usages: [{ campaignId: head.id, amount: 100_000 }],
	});
	assert.deepEqual(sale1.stoppedCampaignIds, []);
	const sale2 = s.marketing.recordPromotionUsage(TENANT, {
		orderReference: "order-2",
		usages: [{ campaignId: head.id, amount: 60_000 }],
	});
	assert.deepEqual(sale2.stoppedCampaignIds, [head.id]);
	// Recording is idempotent per order: no double spend.
	s.marketing.recordPromotionUsage(TENANT, {
		orderReference: "order-2",
		usages: [{ campaignId: head.id, amount: 60_000 }],
	});
	const log = s.marketing.getCampaignBudgetLog(TENANT, head.id);
	assert.equal(log.budgetSpent, 160_000);
	assert.equal(log.usages.length, 2);
	assert.ok(log.budgetExhaustedAt);
	// With the head campaign exhausted, the tail campaign now applies.
	const afterCap = s.marketing.evaluatePromotions(TENANT, basket, {});
	assert.deepEqual(
		afterCap.discounts.map((d) => d.campaignId),
		[tail.id],
	);
	assert.equal(afterCap.totalDiscount, 200_000);
});

test("SLC-UP26: confirming a draft opens a real omnichannel order once, stats show conversion", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(new InMemoryInventoryStore(), {
		audit,
		outbox,
	});
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const omni = new OmnichannelService(new InMemoryOmnichannelStore(), {
		audit,
		outbox,
		inventory,
		accounting,
		crm,
	});
	const social = new SocialLiveCommerceService(
		new InMemorySocialLiveCommerceStore(),
		{ audit, outbox, orders: omni },
	);
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "CHA-CA",
		quantity: 10,
	});
	const omniChannel = omni.createChannel(TENANT, {
		type: "social",
		name: "Facebook shop",
		warehouseId: warehouse.id,
	});
	const channel = social.createChannel(TENANT, {
		channelType: "facebook",
		externalId: "page-up26",
		name: "Fanpage MER",
	});
	const inbound = social.ingestWebhook(TENANT, channel.id, {
		eventId: "evt-up26",
		kind: "message",
		externalCustomerId: "fb-user-up26",
		customerName: "Chị Lan",
		text: "Lấy em 2kg chả cá, gọi 0901 234 567 nhé",
	});
	social.assignConversation(TENANT, inbound.conversation.id, {
		mode: "manual",
		assigneeId: "agent-a",
	});
	const draft = social.createDraftOrder(TENANT, inbound.conversation.id, {
		lines: [{ sku: "CHA-CA", quantity: 2, unitPrice: 250_000 }],
	});
	assert.equal(draft.assigneeId, "agent-a", "draft inherits conversation assignee");
	const confirmed = social.confirmDraftOrder(TENANT, draft.id, {
		channelId: omniChannel.id,
		customerName: "Chị Lan",
	});
	assert.equal(confirmed.duplicated, false);
	assert.equal(confirmed.draftOrder.status, "confirmed");
	assert.equal(confirmed.draftOrder.handedOffOrderId, confirmed.order.id);
	assert.equal(confirmed.order.total, 550_000);
	const again = social.confirmDraftOrder(TENANT, draft.id, {
		channelId: omniChannel.id,
		customerName: "Chị Lan",
	});
	assert.equal(again.duplicated, true);
	assert.equal(again.order.id, confirmed.order.id);
	assert.equal(omni.listOrders(TENANT).total, 1, "no second order");
	assert.equal(
		inventory.getBalance(TENANT, warehouse.id, "CHA-CA").onHand,
		8,
		"stock issued exactly once",
	);
	const stats = social
		.getAssignmentStats(TENANT)
		.find((row) => row.agentId === "agent-a")!;
	assert.equal(stats.draft, 0);
	assert.equal(stats.confirmed, 1);
	assert.equal(stats.conversionRate, 1);
});
