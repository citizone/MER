/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

// Notifications screens talk to the API through the shared frontend
// transport (merGet/merPost/merPatch/merDelete); this layer proves the
// contract shapes the UI consumes: list envelope, summary counters,
// changes delta, preferences and own-mutations.
let api: TestApi;
let owner: TestActor;
let lib: {
	merGet: (path: string) => Promise<unknown>;
	merPost: (path: string, body?: unknown) => Promise<unknown>;
	merPatch: (path: string, body?: unknown) => Promise<unknown>;
	merDelete: (path: string) => Promise<unknown>;
};
const base = () => `/orgs/${owner.tenantId}/notifications`;

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = (await import("../../../../frontend/src/lib/mer/api.js")) as typeof lib;
});

test("frontend transport: compose, list, summary, changes, preferences, lifecycle", async () => {
	const composed: any = await lib.merPost(base(), {
		recipientUserIds: [owner.accountId],
		tab: "messages",
		category: "mention",
		severity: "info",
		title: "Bạn được nhắc trong ghi chú",
		body: "Đồng nghiệp đã nhắc bạn kiểm tra đơn hàng.",
		actionUrl: "/dashboard",
		dedupeKey: "frontend-api-fixture-1",
	});
	assert.equal(composed.created, 1);
	const id = composed.items[0].id;

	const list: any = await lib.merGet(`${base()}?tab=messages&status=unread`);
	assert.ok(list.items.some((n: any) => n.id === id));
	assert.equal(typeof list.total, "number");

	const summary: any = await lib.merGet(`${base()}/summary`);
	assert.ok(summary.unread >= 1);
	assert.ok(summary.messages >= 1);
	assert.ok("mention" in summary.byCategory);

	const since = new Date(Date.now() - 60_000).toISOString();
	const changes: any = await lib.merGet(
		`${base()}/changes?since=${encodeURIComponent(since)}`,
	);
	assert.equal(changes.changed, true);
	assert.ok(changes.items.some((n: any) => n.id === id));

	const prefs: any = await lib.merPatch(`${base()}/preferences`, {
		categories: { mention: { push: true } },
	});
	assert.equal(prefs.categories.mention.push, true);
	const readPrefs: any = await lib.merGet(`${base()}/preferences`);
	assert.equal(readPrefs.categories.mention.push, true);

	const read: any = await lib.merPatch(`${base()}/${id}`, { read: true });
	assert.ok(read.readAt);
	const bulk: any = await lib.merPost(`${base()}/bulk`, {
		ids: [id],
		action: "archive",
	});
	assert.equal(bulk.updated, 1);
	const markAll: any = await lib.merPost(`${base()}/mark-all-read`, {});
	assert.equal(markAll.unread, 0);
	const deleted: any = await lib.merDelete(`${base()}/${id}`);
	assert.equal(deleted.deleted, true);
});

test("frontend lib client: every notifications.ts call against the real API", async () => {
	const client: any = await import(
		"../../../../frontend/src/lib/mer/notifications.js"
	);
	const orgId = owner.tenantId;
	assert.equal(client.notificationsOrgId(), orgId);
	const composed = await client.composeNotification(orgId, {
		recipientUserIds: [owner.accountId],
		tab: "alerts",
		category: "inventory",
		severity: "warning",
		title: "Tồn kho thấp",
		body: "Sản phẩm sắp hết hàng.",
		actionUrl: "/modules/catalog-inventory/inventory",
		dedupeKey: "frontend-lib-fixture-1",
	});
	assert.equal(composed.created, 1);
	const id = composed.items[0].id;

	const page = await client.listNotifications(orgId, {
		tab: "alerts",
		status: "unread",
		q: "ton kho",
		page: 1,
		pageSize: 10,
	});
	assert.ok(page.items.some((n: any) => n.id === id));
	assert.ok(page.total >= 1);

	const summary = await client.getNotificationSummary(orgId);
	assert.ok(summary.unread >= 1 && summary.alerts >= 1);

	const changes = await client.getNotificationChanges(
		orgId,
		new Date(Date.now() - 60_000).toISOString(),
	);
	assert.equal(changes.changed, true);

	const prefs = await client.updateNotificationPreferences(orgId, {
		inventory: { inApp: true, email: true, push: false },
	});
	assert.equal(prefs.categories.inventory.email, true);
	const readPrefs = await client.getNotificationPreferences(orgId);
	assert.equal(readPrefs.categories.inventory.email, true);

	const detail = await client.getNotification(orgId, id);
	assert.equal(detail.id, id);
	const updated = await client.updateNotification(orgId, id, { read: true });
	assert.ok(updated.readAt);
	const bulk = await client.bulkUpdateNotifications(orgId, [id], "archive");
	assert.equal(bulk.updated, 1);
	const markAll = await client.markAllNotificationsRead(orgId, "alerts");
	assert.equal(typeof markAll.updated, "number");
	await client.deleteNotification(orgId, id);

	assert.equal(client.safeNotificationActionUrl("/dashboard"), "/dashboard");
	assert.equal(client.safeNotificationActionUrl("//evil.example"), null);
	assert.equal(client.safeNotificationActionUrl("https://evil.example"), null);
	assert.ok(client.notificationTimeMs(new Date().toISOString()) > 0);
});
