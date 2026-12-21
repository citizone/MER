import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import {
	assertEnvelope,
	routesForModule,
	runRouteMatrix,
} from "../../../support/route-matrix";
import { NotificationsService } from "../../../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications.service";
import { InMemoryNotificationsStore } from "../../../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications-store";

let api: TestApi;
let owner: TestActor;
let admin: TestActor;
let staff: TestActor;
let otherStaff: TestActor;
let otherTenant: TestActor;
const base = (a: TestActor) => `/orgs/${a.tenantId}/notifications`;
const req = (a: TestActor, method: string, path: string, body?: unknown) =>
	api.request(method, `${base(a)}${path}`, { token: a.token, body });

const composeBody = (over: Record<string, unknown> = {}) => ({
	recipientUserIds: [staff.accountId],
	tab: "alerts",
	category: "order",
	severity: "info",
	title: "Đơn hàng mới cần xác nhận",
	body: "Đơn hàng trực tuyến đang chờ xác nhận thanh toán.",
	actionUrl: "/dashboard",
	...over,
});

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	admin = await api.createActor(owner.tenantId, "admin");
	staff = await api.createActor(owner.tenantId, "staff");
	otherStaff = await api.createActor(owner.tenantId, "staff");
	otherTenant = await api.createActor(api.newTenant(), "owner");
});

test("route matrix: every notifications route (systematic)", async () => {
	const routes = await runRouteMatrix(api, "notifications", {
		owner,
		staff,
		otherTenantOwner: otherTenant,
	});
	assert.equal(routes.length, 12);
});

test("route matrix: 12 routes, unauth 401, cross-tenant 403, owner/admin/staff scoping", async () => {
	const routes = routesForModule("notifications");
	assert.equal(routes.length, 12);
	for (const route of routes) {
		const path = `/${route.path
			.replace(":orgId", owner.tenantId)
			.replace(":id", randomUUID())}`;
		const body = ["POST", "PATCH", "DELETE"].includes(route.method)
			? {}
			: undefined;
		const unauth = await api.request(route.method, path, { body });
		assert.equal(unauth.status, 401, `${route.method} ${path} unauth`);
		const cross = await api.request(route.method, path, {
			token: otherTenant.token,
			body,
		});
		assert.equal(cross.status, 403, `${route.method} ${path} cross-tenant`);
		for (const actor of [owner, admin]) {
			const res = await api.request(route.method, path, {
				token: actor.token,
				body,
			});
			assert.notEqual(
				res.status,
				403,
				`${route.method} ${path} must not Forbidden owner/admin`,
			);
			assert.ok(
				res.status < 500,
				`${route.method} ${path} owner/admin 5xx`,
			);
		}
		// Staff read/manage their own notifications; compose is admin-only.
		const staffRes = await api.request(route.method, path, {
			token: staff.token,
			body,
		});
		if (route.permission === "notifications.compose") {
			assert.equal(staffRes.status, 403, "staff compose must be 403");
		} else {
			assert.notEqual(
				staffRes.status,
				403,
				`${route.method} ${path} staff own-scope must not be 403`,
			);
			assert.ok(staffRes.status < 500);
		}
	}
});

test("compose: explicit recipients, roles, broadcast, dedupe idempotent", async () => {
	const created = await req(owner, "POST", "", composeBody());
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assertEnvelope(created.body, "compose");
	assert.equal(created.body.data.created, 1);
	assert.equal(created.body.data.deduped, 0);
	const item = created.body.data.items[0];
	assert.equal(item.recipientUserId, staff.accountId);
	assert.equal(item.orgId, owner.tenantId);
	assert.equal(item.readAt, null);
	assert.equal(item.archivedAt, null);
	assert.ok(item.actorName.length > 0);

	// Staff sees it; the other staff member does not (recipient isolation).
	const staffList = await req(staff, "GET", "");
	assert.ok(staffList.body.data.items.some((n: any) => n.id === item.id));
	const otherList = await req(otherStaff, "GET", "");
	assert.ok(!otherList.body.data.items.some((n: any) => n.id === item.id));
	assert.equal((await req(otherStaff, "GET", `/${item.id}`)).status, 404);
	assert.equal(
		(await req(otherStaff, "PATCH", `/${item.id}`, { read: true })).status,
		404,
	);
	assert.equal((await req(otherStaff, "DELETE", `/${item.id}`)).status, 404);

	// Client-supplied recipientUserId in query/body never widens scope.
	const spoof = await req(
		otherStaff,
		"GET",
		`?recipientUserId=${staff.accountId}`,
	);
	assert.ok(!spoof.body.data.items.some((n: any) => n.id === item.id));

	// Dedupe: same (org, recipient, dedupeKey) returns the old row.
	const first = await req(
		admin,
		"POST",
		"",
		composeBody({ dedupeKey: "order-123-created", title: "Bản gốc" }),
	);
	const replay = await req(
		admin,
		"POST",
		"",
		composeBody({ dedupeKey: "order-123-created", title: "Bản trùng" }),
	);
	assert.equal(replay.body.data.created, 0);
	assert.equal(replay.body.data.deduped, 1);
	assert.equal(replay.body.data.items[0].id, first.body.data.items[0].id);
	assert.equal(replay.body.data.items[0].title, "Bản gốc");

	// Role targeting (platform role + job role union) and broadcast.
	const byRole = await req(
		owner,
		"POST",
		"",
		composeBody({
			recipientUserIds: undefined,
			recipientRoles: ["staff"],
			tab: "messages",
			category: "message",
			title: "Thông báo cho nhân viên",
		}),
	);
	assert.equal(byRole.status, 201, JSON.stringify(byRole.body));
	const roleRecipients = byRole.body.data.items.map(
		(n: any) => n.recipientUserId,
	);
	assert.ok(roleRecipients.includes(staff.accountId));
	assert.ok(roleRecipients.includes(otherStaff.accountId));
	// Accounts keep every assigned role (owner also holds "staff"), so
	// role targeting matches any held platform/job role.
	assert.ok(roleRecipients.includes(owner.accountId));

	const broadcast = await req(
		owner,
		"POST",
		"",
		composeBody({
			recipientUserIds: undefined,
			broadcast: true,
			category: "system",
			title: "Bảo trì hệ thống",
			dedupeKey: "broadcast-maintenance-1",
		}),
	);
	assert.equal(broadcast.status, 201);
	assert.ok(broadcast.body.data.total >= 4);
	const broadcastReplay = await req(
		owner,
		"POST",
		"",
		composeBody({
			recipientUserIds: undefined,
			broadcast: true,
			category: "system",
			title: "Bảo trì hệ thống",
			dedupeKey: "broadcast-maintenance-1",
		}),
	);
	assert.equal(broadcastReplay.body.data.created, 0);
	assert.equal(broadcastReplay.body.data.deduped, broadcast.body.data.total);

	// Unknown / cross-tenant recipient ids are refused.
	const unknown = await req(
		owner,
		"POST",
		"",
		composeBody({
			recipientUserIds: [randomUUID(), otherTenant.accountId],
		}),
	);
	assert.equal(unknown.status, 400);
	assert.ok(
		unknown.body.error.details.fields.some(
			(f: any) => f.code === "RECIPIENT_NOT_FOUND",
		),
	);
});

test("list: tab/category/status filters, accent-insensitive search, pagination, newest first", async () => {
	const titles = [
		"Điện thoại mới về kho",
		"Kiểm kê kho cuối tuần",
		"Đơn hàng đã giao thành công",
	];
	for (const [index, title] of titles.entries()) {
		const res = await req(
			owner,
			"POST",
			"",
			composeBody({
				title,
				tab: index === 1 ? "messages" : "alerts",
				category: index === 0 ? "inventory" : "order",
				dedupeKey: `list-fixture-${index}`,
			}),
		);
		assert.equal(res.status, 201);
	}

	const messages = await req(staff, "GET", "?tab=messages&status=active");
	assert.ok(messages.body.data.items.every((n: any) => n.tab === "messages"));
	const inventory = await req(staff, "GET", "?category=inventory");
	assert.ok(
		inventory.body.data.items.some(
			(n: any) => n.title === "Điện thoại mới về kho",
		),
	);
	assert.ok(
		inventory.body.data.items.every((n: any) => n.category === "inventory"),
	);

	// Search ignores diacritics, case and extra whitespace.
	for (const q of ["dien thoai", "  ĐIỆN   THOẠI ", "dien-thoai"]) {
		const found = await req(staff, "GET", `?q=${encodeURIComponent(q)}`);
		assert.ok(
			found.body.data.items.some(
				(n: any) => n.title === "Điện thoại mới về kho",
			),
			`q=${q}`,
		);
	}
	const none = await req(staff, "GET", "?q=khong-ton-tai-xyz");
	assert.equal(none.body.data.total, 0);

	// Pagination shape + newest-first ordering.
	const page1 = await req(staff, "GET", "?page=1&pageSize=2");
	assert.equal(page1.body.data.page, 1);
	assert.equal(page1.body.data.pageSize, 2);
	assert.equal(page1.body.data.items.length, 2);
	assert.ok(page1.body.data.total >= 3);
	const all = await req(staff, "GET", "?page=1&pageSize=200");
	const created = all.body.data.items.map((n: any) =>
		Date.parse(n.createdAt),
	);
	assert.deepEqual(
		created,
		[...created].sort((a, b) => b - a),
	);

	// Invalid enum/pagination values are 400 with every error together.
	const bad = await req(
		staff,
		"GET",
		"?tab=wrong&category=wrong&status=wrong&page=0&pageSize=9999",
	);
	assert.equal(bad.status, 400);
	// Prototype-pollution keys are rejected at the JSON middleware
	// before service validation (global hardening 19/12/2026).
	const proto = await req(owner, "POST", "", {
		metadata: { ["__proto__"]: { polluted: true } },
	});
	assert.equal(proto.status, 400);
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const field of ["tab", "category", "status", "page", "pageSize"]) {
		assert.ok(fields.includes(field), `missing ${field}: ${fields}`);
	}
	assert.equal((await req(staff, "GET", "?page=abc")).status, 400);
	assert.equal((await req(staff, "GET", "?pageSize=1.5")).status, 400);
});

test("lifecycle: patch read/archived, summary, changes, delete tombstone", async () => {
	const created = await req(
		owner,
		"POST",
		"",
		composeBody({ title: "Vòng đời thông báo", dedupeKey: "lifecycle-1" }),
	);
	const id = created.body.data.items[0].id;
	const before = new Date(Date.now() - 1000).toISOString();

	const read = await req(staff, "PATCH", `/${id}`, { read: true });
	assert.equal(read.status, 200);
	assert.ok(read.body.data.readAt);
	const unreadAgain = await req(staff, "PATCH", `/${id}`, { read: false });
	assert.equal(unreadAgain.body.data.readAt, null);
	assert.equal((await req(staff, "PATCH", `/${id}`, {})).status, 400);
	assert.equal(
		(await req(staff, "PATCH", `/${id}`, { read: "yes" })).status,
		400,
	);

	const summary = await req(staff, "GET", "/summary");
	assert.equal(summary.status, 200);
	assert.ok(summary.body.data.unread >= 1);
	assert.ok(summary.body.data.total >= summary.body.data.active);
	assert.equal(
		summary.body.data.messages + summary.body.data.alerts,
		summary.body.data.active,
	);
	assert.ok("order" in summary.body.data.byCategory);
	assert.ok("critical" in summary.body.data.bySeverity);

	const changes = await req(
		staff,
		"GET",
		`/changes?since=${encodeURIComponent(before)}`,
	);
	assert.equal(changes.status, 200);
	assert.equal(changes.body.data.changed, true);
	assert.ok(changes.body.data.items.some((n: any) => n.id === id));
	assert.ok(changes.body.data.serverTime);
	assert.equal(typeof changes.body.data.unread, "number");
	const future = await req(
		staff,
		"GET",
		`/changes?since=${encodeURIComponent(new Date(Date.now() + 60_000).toISOString())}`,
	);
	assert.equal(future.body.data.changed, false);
	assert.equal((await req(staff, "GET", "/changes")).status, 400);
	assert.equal(
		(await req(staff, "GET", "/changes?since=not-a-date")).status,
		400,
	);

	const archived = await req(staff, "PATCH", `/${id}`, { archived: true });
	assert.ok(archived.body.data.archivedAt);
	const activeList = await req(staff, "GET", "?status=active&pageSize=200");
	assert.ok(!activeList.body.data.items.some((n: any) => n.id === id));
	const archivedList = await req(staff, "GET", "?status=archived");
	assert.ok(archivedList.body.data.items.some((n: any) => n.id === id));
	const unarchived = await req(staff, "PATCH", `/${id}`, { archived: false });
	assert.equal(unarchived.body.data.archivedAt, null);

	const deleted = await req(staff, "DELETE", `/${id}`);
	assert.equal(deleted.status, 200);
	assert.equal(deleted.body.data.deleted, true);
	assert.equal((await req(staff, "GET", `/${id}`)).status, 404);
	const afterDelete = await req(
		staff,
		"GET",
		`/changes?since=${encodeURIComponent(before)}`,
	);
	assert.ok(afterDelete.body.data.deletedIds.includes(id));
});

test("bulk + mark-all-read: dedupe ids, skip foreign/missing, unchanged counted", async () => {
	const ids: string[] = [];
	for (let i = 0; i < 3; i += 1) {
		const res = await req(
			owner,
			"POST",
			"",
			composeBody({
				title: `Bulk ${i}`,
				tab: i === 0 ? "messages" : "alerts",
				category: i === 0 ? "message" : "alert",
				dedupeKey: `bulk-fixture-${i}`,
			}),
		);
		ids.push(res.body.data.items[0].id);
	}
	const foreign = await req(
		owner,
		"POST",
		"",
		composeBody({
			recipientUserIds: [otherStaff.accountId],
			title: "Của người khác",
			dedupeKey: "bulk-foreign-1",
		}),
	);
	const foreignId = foreign.body.data.items[0].id;

	const bulk = await req(staff, "POST", "/bulk", {
		ids: [ids[0], ids[1], ids[1], foreignId, randomUUID()],
		action: "read",
	});
	assert.equal(bulk.status, 201, JSON.stringify(bulk.body));
	assert.equal(bulk.body.data.updated, 2);
	assert.equal(bulk.body.data.skipped, 2);
	// Foreign row untouched.
	const foreignView = await req(otherStaff, "GET", `/${foreignId}`);
	assert.equal(foreignView.body.data.readAt, null);

	const again = await req(staff, "POST", "/bulk", {
		ids: [ids[0]],
		action: "read",
	});
	assert.equal(again.body.data.updated, 0);
	assert.equal(again.body.data.unchanged, 1);

	assert.equal(
		(await req(staff, "POST", "/bulk", { ids: [], action: "read" })).status,
		400,
	);
	assert.equal(
		(
			await req(staff, "POST", "/bulk", {
				ids: [ids[2]],
				action: "explode",
			})
		).status,
		400,
	);
	assert.equal(
		(
			await req(staff, "POST", "/bulk", {
				ids: Array.from({ length: 501 }, () => randomUUID()),
				action: "read",
			})
		).status,
		400,
	);

	const archived = await req(staff, "POST", "/bulk", {
		ids: [ids[2]],
		action: "archive",
	});
	assert.equal(archived.body.data.updated, 1);
	const unarchived = await req(staff, "POST", "/bulk", {
		ids: [ids[2]],
		action: "unarchive",
	});
	assert.equal(unarchived.body.data.updated, 1);
	const deleted = await req(staff, "POST", "/bulk", {
		ids: [ids[2]],
		action: "delete",
	});
	assert.equal(deleted.body.data.updated, 1);
	assert.equal((await req(staff, "GET", `/${ids[2]}`)).status, 404);

	// mark-all-read scoped by tab, then everything.
	await req(
		owner,
		"POST",
		"",
		composeBody({
			title: "Tin nhắn chưa đọc",
			tab: "messages",
			category: "message",
			dedupeKey: "mark-all-message-1",
		}),
	);
	const byTab = await req(staff, "POST", "/mark-all-read", {
		tab: "messages",
	});
	assert.equal(byTab.status, 201);
	assert.ok(byTab.body.data.updated >= 1);
	const all = await req(staff, "POST", "/mark-all-read", {});
	assert.equal(all.body.data.unread, 0);
	assert.equal(
		(await req(staff, "POST", "/mark-all-read", { tab: "wrong" })).status,
		400,
	);
});

test("preferences: defaults, partial patch, validation, per-recipient isolation", async () => {
	const defaults = await req(otherStaff, "GET", "/preferences");
	assert.equal(defaults.status, 200);
	assert.deepEqual(defaults.body.data.categories.order, {
		inApp: true,
		email: false,
		push: false,
	});
	assert.equal(defaults.body.data.updatedAt, null);
	assert.equal(Object.keys(defaults.body.data.categories).length, 8);

	const patched = await req(otherStaff, "PATCH", "/preferences", {
		categories: {
			order: { email: true },
			alert: { push: true, inApp: false },
		},
	});
	assert.equal(patched.status, 200, JSON.stringify(patched.body));
	assert.equal(patched.body.data.categories.order.email, true);
	assert.equal(patched.body.data.categories.order.inApp, true);
	assert.equal(patched.body.data.categories.alert.push, true);
	assert.ok(patched.body.data.updatedAt);

	// Another recipient's preferences are unaffected.
	const staffPrefs = await req(staff, "GET", "/preferences");
	assert.equal(staffPrefs.body.data.categories.order.email, false);

	const bad = await req(otherStaff, "PATCH", "/preferences", {
		categories: {
			wrong: { email: true },
			order: { sms: true, email: "yes" },
		},
	});
	assert.equal(bad.status, 400);
	// Prototype-pollution keys are rejected at the JSON middleware
	// before service validation (global hardening 19/12/2026).
	const proto = await req(owner, "POST", "", {
		metadata: { ["__proto__"]: { polluted: true } },
	});
	assert.equal(proto.status, 400);
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	assert.ok(fields.includes("categories.wrong"));
	assert.ok(fields.includes("categories.order.sms"));
	assert.ok(fields.includes("categories.order.email"));
	assert.equal(
		(await req(otherStaff, "PATCH", "/preferences", {})).status,
		400,
	);
});

test("compose validation: all errors together, XSS stripped, open redirect refused", async () => {
	const bad = await req(owner, "POST", "", {
		tab: "wrong",
		category: "wrong",
		severity: "wrong",
		title: "",
		body: "x".repeat(5_000),
		actionUrl: "https://evil.example/phish",
		actorAvatarUrl: "javascript:alert(1)",
		dedupeKey: "bad key!",
	});
	assert.equal(bad.status, 400);
	// Prototype-pollution keys are rejected at the JSON middleware
	// before service validation (global hardening 19/12/2026).
	const proto = await req(owner, "POST", "", {
		metadata: { ["__proto__"]: { polluted: true } },
	});
	assert.equal(proto.status, 400);
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const field of [
		"tab",
		"category",
		"severity",
		"title",
		"body",
		"actionUrl",
		"actorAvatarUrl",
		"dedupeKey",
		"recipientUserIds",
	]) {
		assert.ok(fields.includes(field), `missing ${field}: ${fields}`);
	}
	assert.equal(({} as any).polluted, undefined);

	for (const actionUrl of [
		"//evil.example/phish",
		"javascript:alert(1)",
		"/\\evil.example",
		"/%2f%2fevil.example",
		"dashboard",
	]) {
		const res = await req(owner, "POST", "", composeBody({ actionUrl }));
		assert.equal(res.status, 400, `actionUrl=${actionUrl}`);
	}

	const xss = await req(
		owner,
		"POST",
		"",
		composeBody({
			title: "<script>alert(1)</script>Đơn <b>mới</b>",
			body: "<img src=x onerror=alert(1)>Nội dung sạch",
			actorName: "<b>Quản trị</b>",
			dedupeKey: "xss-fixture-1",
			metadata: { note: "<script>alert(2)</script>ghi chú" },
		}),
	);
	assert.equal(xss.status, 201, JSON.stringify(xss.body));
	const item = xss.body.data.items[0];
	assert.ok(!/[<>]/.test(item.title), item.title);
	assert.ok(!item.title.includes("alert(1)"));
	assert.ok(item.title.includes("Đơn"));
	assert.ok(!/[<>]/.test(item.body));
	assert.ok(!item.body.includes("onerror"));
	assert.equal(item.actorName, "Quản trị");
	assert.ok(!item.metadata.note.includes("<script>"));

	// Oversized metadata is refused.
	const bigMeta = await req(
		owner,
		"POST",
		"",
		composeBody({ metadata: { blob: "y".repeat(5_000) } }),
	);
	assert.equal(bigMeta.status, 400);
});

test("seed: rich feed for recipients, idempotent, preserves user state", () => {
	const store = new InMemoryNotificationsStore();
	const service = new NotificationsService(store);
	const orgId = randomUUID();
	const recipient = randomUUID();
	const first = service.seedForRecipients(orgId, [recipient]);
	assert.ok(first.records.length >= 12);
	assert.ok(first.records.every((r) => r.created));
	const states = new Set(first.records.map((r) => r.state));
	assert.deepEqual([...states].sort(), ["archived", "read", "unread"]);
	const tabs = new Set(first.records.map((r) => r.record.tab));
	assert.deepEqual([...tabs].sort(), ["alerts", "messages"]);
	assert.ok(
		first.records.every((r) => r.record.recipientUserId === recipient),
	);
	// Recent timestamps, newest within the last day.
	const newest = Math.max(
		...first.records.map((r) => Date.parse(r.record.createdAt)),
	);
	assert.ok(Date.now() - newest < 24 * 60 * 60 * 1000);

	// User reads one; re-seeding creates nothing and keeps the state.
	const unread = first.records.find((r) => r.state === "unread")!;
	service.update(orgId, recipient, unread.record.id, { read: true });
	const second = service.seedForRecipients(orgId, [recipient]);
	assert.ok(second.records.every((r) => !r.created));
	assert.equal(
		second.records.find((r) => r.record.id === unread.record.id)?.state,
		"read",
	);
	assert.equal(service.summary(orgId, recipient).total, first.records.length);
});
