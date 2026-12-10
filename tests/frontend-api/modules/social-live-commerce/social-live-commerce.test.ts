import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { seedSales, type SalesSeed } from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let seed: SalesSeed;
let org: string;
let social: any;

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	seed = await seedSales(api, owner);
	wireFrontendClient(api, owner);
	social = await import("../../../../frontend/src/lib/mer/social.js");
});

after(async () => {
	await api.close();
});

test("socialOrgId resolves the wired tenant", () => {
	assert.equal(social.socialOrgId(), org);
});

test("channels and inbox through the frontend client (webhook seeded via API)", async () => {
	const channel = await social.createChannel(org, {
		channelType: "facebook",
		externalId: "page-fe-1",
		name: "FB FE",
	});
	assert.equal(channel.status, "active");
	const channels = await social.listChannels(org);
	assert.ok(channels.some((c: any) => c.id === channel.id));
	const updated = await social.updateChannel(org, channel.id, {
		name: "FB FE VN",
	});
	assert.equal(updated.name, "FB FE VN");

	// Webhook ingress has no frontend function (external provider seam);
	// seed the conversation through the backend API, then drive the inbox.
	const ingested = await api.request(
		"POST",
		`/orgs/${org}/social/webhooks/${channel.id}`,
		{
			token: owner.token,
			body: {
				eventId: "evt-fe-1",
				kind: "message",
				externalCustomerId: "fb-fe-1",
				customerName: "An",
				text: "Gia bao nhieu?",
			},
		},
	);
	assert.equal(ingested.status, 201);
	const conversationId = ingested.body.data.conversation.id;

	const conversations = await social.listConversations(
		org,
		{ channelId: channel.id },
		1,
		10,
	);
	assert.ok(conversations.items.some((c: any) => c.id === conversationId));

	const detail = await social.getConversation(org, conversationId);
	assert.equal(detail.conversation.id, conversationId);
	assert.ok(detail.messages.length >= 1);

	const message = await social.postMessage(org, conversationId, "Gia 100k a");
	assert.equal(message.direction, "outbound");
	assert.equal(message.senderId, owner.accountId);

	const assignment = await social.assignConversation(org, conversationId, {
		mode: "manual",
		assigneeId: owner.accountId,
	});
	assert.equal(assignment.assigneeId, owner.accountId);

	const stats = await social.getAssignmentStats(org);
	assert.ok(Array.isArray(stats));

	const ticket = await social.requestTicket(org, conversationId, {
		subject: "Ho tro",
		priority: "normal",
	});
	assert.equal(ticket.requested, true);

	const draft = await social.createDraftOrder(org, conversationId, {
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000 }],
		phone: "0901234567",
		address: "Hanoi",
	});
	assert.equal(draft.status, "draft");

	const omniChannel = await api.request(
		"POST",
		`/orgs/${org}/omnichannel/channels`,
		{
			token: owner.token,
			body: { type: "social", name: "Social FE", warehouseId: seed.warehouseId },
		},
	);
	assert.equal(omniChannel.status, 201);
	const confirmed = await social.confirmDraftOrder(org, draft.id, {
		channelId: omniChannel.body.data.id,
		customerId: seed.customerId,
	});
	assert.equal((confirmed.draftOrder ?? confirmed).status, "confirmed");

	const drafts = await social.listDraftOrders(org, { status: "confirmed" });
	assert.ok(drafts.some((d: any) => d.id === draft.id));

	const resolved = await social.resolveConversation(org, conversationId);
	assert.equal(resolved.status, "resolved");

	const deleted = await social.deleteChannel(org, channel.id);
	assert.equal(deleted.status, "disconnected");
});

test("chatbot, live, care through the frontend client", async () => {
	const channel = await social.createChannel(org, {
		channelType: "zalo",
		externalId: "zalo-fe-1",
		name: "Zalo FE",
	});
	const flow = await social.createChatbotFlow(org, {
		name: "FAQ FE",
		channelId: channel.id,
		blocks: [{ id: "b1", keywords: ["gia"], reply: "Gia 100k" }],
		fallbackReply: "Cho chut",
	});
	const flows = await social.listChatbotFlows(org);
	assert.ok(flows.some((f: any) => f.id === flow.id));
	const patchedFlow = await social.updateChatbotFlow(org, flow.id, {
		name: "FAQ FE 2",
	});
	assert.equal(patchedFlow.name, "FAQ FE 2");
	const evaluated = await social.evaluateChatbotFlow(org, flow.id, "gia?");
	assert.equal(evaluated.matched, true);
	await social.deleteChatbotFlow(org, flow.id);

	const live = await social.createLiveSession(org, {
		channelId: channel.id,
		title: "Live FE",
		scheduledAt: Date.now() + 86400000,
	});
	const sessions = await social.listLiveSessions(org);
	assert.ok(sessions.some((s: any) => s.id === live.id));
	const liveNow = await social.updateLiveSession(org, live.id, {
		status: "live",
	});
	assert.equal(liveNow.status, "live");

	const rule = await social.addCommentRule(org, live.id, {
		pattern: "A1",
		sku: "SKU-1",
		quantity: 1,
	});
	assert.equal(rule.pattern, "A1");
	const rules = await social.listCommentRules(org, live.id);
	assert.ok(rules.some((r: any) => r.id === rule.id));

	const simulated = await social.simulateLiveComment(org, live.id, {
		externalCustomerId: "fb-live-fe",
		customerName: "Chi",
		text: "A1 0901234567",
	});
	assert.ok(simulated.conversation?.id ?? simulated.id);
	await social.deleteLiveSession(org, live.id);

	const campaign = await social.createCareCampaign(org, {
		name: "Cam on FE",
		triggerStatus: "delivered",
		template: "Cam on ban",
	});
	const campaigns = await social.listCareCampaigns(org);
	assert.ok(campaigns.some((c: any) => c.id === campaign.id));
	const logs = await social.listCareLogs(org);
	assert.ok(Array.isArray(logs));
});

test("frontend client surfaces backend errors", async () => {
	await assert.rejects(
		() => social.getConversation(org, randomUUID()),
		(error: any) => error.status === 404,
	);
	await assert.rejects(
		() =>
			social.createChannel(org, {
				channelType: "facebook",
				externalId: "x",
				name: "",
			}),
		(error: any) => error.status === 400,
	);
});
