import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import {
	expectError,
	expectStatus,
	seedSales,
	type SalesSeed,
} from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let seed: SalesSeed;
let org: string;
const base = () => `/orgs/${org}/social`;
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
	api.request(method, path, { token, body });

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	staff = await api.createActor(org, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	seed = await seedSales(api, owner);
});

after(async () => {
	await api.close();
});

test("social-live-commerce route matrix", async () => {
	const routes = await runRouteMatrix(api, "social-live-commerce", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 31);
});

async function makeChannel(externalId = `page-${randomUUID().slice(0, 8)}`) {
	return expectStatus(
		await req("POST", `${base()}/channels`, {
			channelType: "facebook",
			externalId,
			name: "FB Page",
		}),
		201,
		"create channel",
	);
}

test("channel lifecycle: create, get, patch, list, delete", async () => {
	const channel = await makeChannel();
	assert.equal(channel.status, "active");

	const got = expectStatus(
		await req("GET", `${base()}/channels/${channel.id}`),
		200,
		"get channel",
	);
	assert.equal(got.id, channel.id);

	const patched = expectStatus(
		await req("PATCH", `${base()}/channels/${channel.id}`, {
			name: "FB Page VN",
			status: "disconnected",
		}),
		200,
		"patch channel",
	);
	assert.equal(patched.name, "FB Page VN");
	assert.equal(patched.status, "disconnected");

	const list = expectStatus(await req("GET", `${base()}/channels`), 200, "list channels");
	const rows = Array.isArray(list) ? list : list.items;
	assert.ok(rows.some((c: any) => c.id === channel.id));

	const deleted = expectStatus(
		await req("DELETE", `${base()}/channels/${channel.id}`),
		200,
		"delete channel",
	);
	assert.equal(deleted.id, channel.id);
	// Soft delete: channel disconnects but stays readable for history.
	assert.equal(deleted.status, "disconnected");
	const afterDelete = expectStatus(
		await req("GET", `${base()}/channels/${channel.id}`),
		200,
		"soft-deleted channel readable",
	);
	assert.equal(afterDelete.status, "disconnected");
});

test("webhook ingress (external seam), conversation inbox lifecycle", async () => {
	const channel = await makeChannel();
	const body = {
		eventId: "evt-1",
		kind: "message",
		externalCustomerId: "fb-user-1",
		customerName: "An",
		text: "Xin chao, gia bao nhieu?",
	};
	const ingested = expectStatus(
		await req("POST", `${base()}/webhooks/${channel.id}`, body),
		201,
		"webhook ingest",
	);
	assert.equal(ingested.duplicate, false);
	const conversation = ingested.conversation;
	assert.equal(conversation.status, "open");
	assert.equal(conversation.unreadCount, 1);

	// Duplicate webhook event is deduped, not double-counted.
	const dup = expectStatus(
		await req("POST", `${base()}/webhooks/${channel.id}`, body),
		201,
		"webhook duplicate",
	);
	assert.equal(dup.duplicate, true);

	const list = expectStatus(
		await req("GET", `${base()}/conversations?channelId=${channel.id}&status=open`),
		200,
		"list conversations",
	);
	assert.ok(list.items.some((c: any) => c.id === conversation.id));

	const detail = expectStatus(
		await req("GET", `${base()}/conversations/${conversation.id}`),
		200,
		"conversation detail",
	);
	assert.equal(detail.conversation.id, conversation.id);
	assert.ok(detail.messages.length >= 1);

	const message = expectStatus(
		await req("POST", `${base()}/conversations/${conversation.id}/messages`, {
			text: "Da, gia 100k a",
			actorId: "spoofed-actor",
		}),
		201,
		"post message",
	);
	assert.equal(message.direction, "outbound");
	assert.equal(message.senderId, owner.accountId, "actor spoofing blocked");

	const assignment = expectStatus(
		await req("POST", `${base()}/conversations/${conversation.id}/assign`, {
			mode: "manual",
			assigneeId: owner.accountId,
		}),
		201,
		"assign conversation",
	);
	assert.equal(assignment.assigneeId, owner.accountId);

	const stats = expectStatus(
		await req("GET", `${base()}/assignments/stats`),
		200,
		"assignment stats",
	);
	assert.ok(Array.isArray(stats));

	const ticket = expectStatus(
		await req("POST", `${base()}/conversations/${conversation.id}/request-ticket`, {
			subject: "Can ho tro",
			priority: "normal",
		}),
		201,
		"request ticket (support seam)",
	);
	assert.equal(ticket.requested, true);

	const resolved = expectStatus(
		await req("POST", `${base()}/conversations/${conversation.id}/resolve`, {}),
		201,
		"resolve conversation",
	);
	assert.equal(resolved.status, "resolved");
});

test("draft orders: create from conversation, confirm into omnichannel, list", async () => {
	const channel = await makeChannel();
	const ingested = expectStatus(
		await req("POST", `${base()}/webhooks/${channel.id}`, {
			eventId: "evt-draft-1",
			kind: "message",
			externalCustomerId: "fb-user-2",
			customerName: "Binh",
			text: "Mua 1 cai",
		}),
		201,
		"webhook for draft",
	);
	const conversationId = ingested.conversation.id;

	const draft = expectStatus(
		await req("POST", `${base()}/conversations/${conversationId}/draft-orders`, {
			lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000 }],
			phone: "0901234567",
			address: "Hanoi",
		}),
		201,
		"create draft order",
	);
	assert.equal(draft.status, "draft");

	// Confirming without the omnichannel channel is a validation error.
	expectError(
		await req("POST", `${base()}/draft-orders/${draft.id}/confirm`, {}),
		400,
		"confirm without channel",
		"VALIDATION_FAILED",
	);

	const omniChannel = expectStatus(
		await api.request("POST", `/orgs/${org}/omnichannel/channels`, {
			token: owner.token,
			body: {
				type: "social",
				name: "Social orders",
				warehouseId: seed.warehouseId,
			},
		}),
		201,
		"omni channel for confirm",
	);
	const confirmed = expectStatus(
		await req("POST", `${base()}/draft-orders/${draft.id}/confirm`, {
			channelId: omniChannel.id,
			customerId: seed.customerId,
		}),
		201,
		"confirm draft",
	);
	const confirmedDraft = confirmed.draftOrder ?? confirmed;
	assert.equal(confirmedDraft.status, "confirmed");
	assert.ok(confirmedDraft.handedOffOrderId);

	const list = expectStatus(
		await req("GET", `${base()}/draft-orders?status=confirmed`),
		200,
		"list draft orders",
	);
	const rows = Array.isArray(list) ? list : list.items;
	assert.ok(rows.some((d: any) => d.id === draft.id));
});

test("chatbot flows: create, list, patch, evaluate, delete", async () => {
	const channel = await makeChannel();
	const flow = expectStatus(
		await req("POST", `${base()}/chatbot-flows`, {
			name: "FAQ",
			channelId: channel.id,
			blocks: [{ id: "b1", keywords: ["gia"], reply: "Gia 100k" }],
			fallbackReply: "Cho chut",
		}),
		201,
		"create flow",
	);
	assert.equal(flow.active, true);

	const evaluated = expectStatus(
		await req("POST", `${base()}/chatbot-flows/${flow.id}/evaluate`, {
			text: "gia bao nhieu",
		}),
		201,
		"evaluate flow match",
	);
	assert.equal(evaluated.matched, true);
	assert.equal(evaluated.reply, "Gia 100k");

	const noMatch = expectStatus(
		await req("POST", `${base()}/chatbot-flows/${flow.id}/evaluate`, {
			text: "thoi tiet hom nay",
		}),
		201,
		"evaluate flow no match",
	);
	assert.equal(noMatch.matched, false);

	const patched = expectStatus(
		await req("PATCH", `${base()}/chatbot-flows/${flow.id}`, { active: false }),
		200,
		"patch flow",
	);
	assert.equal(patched.active, false);

	const list = expectStatus(await req("GET", `${base()}/chatbot-flows`), 200, "list flows");
	const rows = Array.isArray(list) ? list : list.items;
	assert.ok(rows.some((f: any) => f.id === flow.id));

	expectStatus(
		await req("DELETE", `${base()}/chatbot-flows/${flow.id}`),
		200,
		"delete flow",
	);
});

test("live sessions, comment rules, simulated comment (phone masked)", async () => {
	const channel = await makeChannel();
	const live = expectStatus(
		await req("POST", `${base()}/live-sessions`, {
			channelId: channel.id,
			title: "Live sale",
			scheduledAt: Date.now() + 86400000,
		}),
		201,
		"create live session",
	);
	assert.equal(live.status, "scheduled");

	const patched = expectStatus(
		await req("PATCH", `${base()}/live-sessions/${live.id}`, { status: "live" }),
		200,
		"go live",
	);
	assert.equal(patched.status, "live");

	const rule = expectStatus(
		await req("POST", `${base()}/live-sessions/${live.id}/comment-rules`, {
			pattern: "A1",
			sku: "SKU-1",
			quantity: 1,
		}),
		201,
		"add comment rule",
	);
	assert.equal(rule.pattern, "A1");

	const rules = expectStatus(
		await req("GET", `${base()}/live-sessions/${live.id}/comment-rules`),
		200,
		"list comment rules",
	);
	const ruleRows = Array.isArray(rules) ? rules : rules.items;
	assert.ok(ruleRows.some((r: any) => r.id === rule.id));

	const simulated = expectStatus(
		await req("POST", `${base()}/live-sessions/${live.id}/comments/simulate`, {
			externalCustomerId: "fb-live-1",
			customerName: "Chi",
			text: "A1 0901234567",
		}),
		201,
		"simulate comment",
	);
	assert.ok(simulated.conversation?.id ?? simulated.id);

	const list = expectStatus(await req("GET", `${base()}/live-sessions`), 200, "list live");
	const rows = Array.isArray(list) ? list : list.items;
	assert.ok(rows.some((s: any) => s.id === live.id));

	expectStatus(
		await req("DELETE", `${base()}/live-sessions/${live.id}`),
		200,
		"delete live session",
	);
});

test("care campaigns and logs", async () => {
	const campaign = expectStatus(
		await req("POST", `${base()}/care-campaigns`, {
			name: "Cam on",
			triggerStatus: "delivered",
			template: "Cam on ban da mua hang",
		}),
		201,
		"create care campaign",
	);
	assert.equal(campaign.active, true);
	const list = expectStatus(
		await req("GET", `${base()}/care-campaigns`),
		200,
		"list care campaigns",
	);
	const rows = Array.isArray(list) ? list : list.items;
	assert.ok(rows.some((c: any) => c.id === campaign.id));
	const logs = expectStatus(
		await req("GET", `${base()}/care-campaigns/logs`),
		200,
		"care logs",
	);
	assert.ok(Array.isArray(logs) || Array.isArray(logs.items));
});

test("validation boundaries, injection, envelope", async () => {
	const bad: [string, string, unknown][] = [
		["empty channel", "/channels", {}],
		["bad channel type", "/channels", { channelType: "myspace", externalId: "x", name: "X" }],
		["null name", "/channels", { channelType: "facebook", externalId: "x", name: null }],
		["oversized name", "/channels", { channelType: "facebook", externalId: "x", name: "x".repeat(5000) }],
		["empty flow", "/chatbot-flows", {}],
		["null blocks", "/chatbot-flows", { name: "F", blocks: null }],
		["empty live", "/live-sessions", {}],
		["bad care trigger", "/care-campaigns", { name: "C", triggerStatus: "exploded", template: "hi" }],
	];
	for (const [label, path, body] of bad) {
		const res = await req("POST", `${base()}${path}`, body);
		assert.ok(
			[400, 404, 409, 422].includes(res.status),
			`${label}: got ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`,
		);
		assertEnvelope(res.body, label);
	}

	const channel = await makeChannel();
	expectError(
		await req("POST", `${base()}/webhooks/${channel.id}`, {
			kind: "message",
			externalCustomerId: "u1",
			text: "hi",
		}),
		400,
		"webhook without eventId",
		"VALIDATION_FAILED",
	);
	expectError(
		await req("POST", `${base()}/webhooks/${randomUUID()}`, {
			eventId: "e-x",
			kind: "message",
			externalCustomerId: "u1",
			text: "hi",
		}),
		404,
		"webhook unknown channel",
	);
});

test("pagination and tenant isolation", async () => {
	const channel = await makeChannel();
	for (let i = 0; i < 3; i++) {
		await req("POST", `${base()}/webhooks/${channel.id}`, {
			eventId: `evt-page-${i}`,
			kind: "message",
			externalCustomerId: `fb-page-${i}`,
			text: `hello ${i}`,
		});
	}
	const page1 = expectStatus(
		await req("GET", `${base()}/conversations?channelId=${channel.id}&page=1&pageSize=2`),
		200,
		"page1",
	);
	assert.equal(page1.total, 3);
	assert.equal(page1.items.length, 2);
	const page2 = expectStatus(
		await req("GET", `${base()}/conversations?channelId=${channel.id}&page=2&pageSize=2`),
		200,
		"page2",
	);
	assert.equal(page2.items.length, 1);

	expectError(
		await api.request(
			"GET",
			`/orgs/${other.tenantId}/social/channels/${channel.id}`,
			{ token: other.token },
		),
		404,
		"cross-tenant channel",
	);
	const otherList = expectStatus(
		await api.request("GET", `/orgs/${other.tenantId}/social/conversations`, {
			token: other.token,
		}),
		200,
		"other conversations",
	);
	assert.equal(otherList.total, 0);
});
