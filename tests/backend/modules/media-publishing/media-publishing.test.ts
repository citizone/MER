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
let biz: TestActor; // bespoke tenant owner, unpolluted by matrix probes
const base = (a: TestActor) => `/orgs/${a.tenantId}/media-publishing`;
const req = (
	a: TestActor,
	method: string,
	path: string,
	body?: unknown,
) => api.request(method, `${base(a)}${path}`, { token: a.token, body });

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

test("route matrix: every media-publishing route", async () => {
	const routes = await runRouteMatrix(api, "media-publishing", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 19);
});

test("categories: CRUD, ordering, duplicate conflict, validation-all-fields", async () => {
	const a = await req(biz, "POST", "/categories", {
		code: "thoi-su",
		name: "Thời sự",
		order: 2,
	});
	assert.equal(a.status, 201, JSON.stringify(a.body));
	assertEnvelope(a.body, "create category");
	assert.equal(a.body.data.code, "thoi-su");
	await req(biz, "POST", "/categories", { code: "kinh-te", name: "Kinh tế", order: 1 });
	const child = await req(biz, "POST", "/categories", {
		code: "chung-khoan",
		name: "Chứng khoán",
		parentCode: "kinh-te",
		order: 1,
	});
	assert.equal(child.body.data.parentCode, "kinh-te");

	const list = await req(biz, "GET", "/categories");
	assert.deepEqual(
		list.body.data.map((c: any) => c.code),
		["chung-khoan", "kinh-te", "thoi-su"],
	);

	const dup = await req(biz, "POST", "/categories", { code: "thoi-su", name: "Trùng" });
	assert.equal(dup.status, 409);
	assert.equal(dup.body.error.code, "CATEGORY_EXISTS");
	assertEnvelope(dup.body, "duplicate");

	const bad = await req(biz, "POST", "/categories", {
		code: "Bad Code!",
		name: "",
		parentCode: "khong-ton-tai",
		order: "cao",
		active: "yes",
	});
	assert.equal(bad.status, 400);
	assert.equal(bad.body.error.code, "VALIDATION_FAILED");
	const fields = bad.body.error.details.fields.map((f: any) => f.field).sort();
	assert.deepEqual(fields, ["active", "code", "name", "order", "parentCode"]);

	// Cycle via update is refused; deactivation hides from default list.
	const cycle = await req(biz, "PATCH", "/categories/kinh-te", {
		parentCode: "chung-khoan",
	});
	assert.equal(cycle.status, 400);
	const off = await req(biz, "PATCH", "/categories/thoi-su", { active: false });
	assert.equal(off.body.data.active, false);
	assert.deepEqual(
		(await req(biz, "GET", "/categories")).body.data.map((c: any) => c.code),
		["chung-khoan", "kinh-te"],
	);
	assert.equal(
		(await req(biz, "GET", "/categories?includeInactive=true")).body.data.length,
		3,
	);
	const got = await req(biz, "GET", "/categories/kinh-te");
	assert.equal(got.body.data.name, "Kinh tế");
	const missing = await req(biz, "GET", "/categories/khong-co");
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "CATEGORY_NOT_FOUND");
});

test("breaking + homepage slots lifecycle, idempotent re-mark", async () => {
	await req(biz, "POST", "/breaking", { articleRef: "tin-thuong", priority: 2, ttlMinutes: 60 });
	await req(biz, "POST", "/breaking", {
		articleRef: "tin-khan",
		priority: 5,
		expiresAt: Date.now() + 7_200_000,
	});
	// Re-mark updates instead of duplicating.
	await req(biz, "POST", "/breaking", { articleRef: "tin-thuong", priority: 4, ttlMinutes: 30 });
	const breaking = await req(biz, "GET", "/breaking");
	assert.deepEqual(
		breaking.body.data.map((b: any) => b.articleRef),
		["tin-khan", "tin-thuong"],
	);

	const bad = await req(biz, "POST", "/breaking", {
		articleRef: "",
		priority: 9,
		expiresAt: Date.now() - 1000,
	});
	assert.equal(bad.status, 400);
	assert.deepEqual(
		bad.body.error.details.fields.map((f: any) => f.field).sort(),
		["articleRef", "expiresAt", "priority"],
	);

	await req(biz, "PUT", "/homepage/slots/hero", { items: ["bai-mot", "bai-hai"] });
	await req(biz, "POST", "/homepage/slots/hero/items", { articleRef: "bai-ba", position: 0 });
	await req(biz, "POST", "/homepage/slots/hero/move", { articleRef: "bai-hai", toIndex: 0 });
	const removed = await req(biz, "DELETE", "/homepage/slots/hero/items/bai-mot");
	assert.equal(removed.status, 200);
	const home = await req(biz, "GET", "/homepage");
	assert.deepEqual(home.body.data.slots[0].items, ["bai-hai", "bai-ba"]);
	assert.deepEqual(
		home.body.data.breaking.map((b: any) => b.articleRef),
		["tin-khan", "tin-thuong"],
	);

	const badSlot = await req(biz, "PUT", "/homepage/slots/sidebar", {
		items: ["a", "a", ""],
	});
	assert.equal(badSlot.status, 400);
	const gone = await req(biz, "DELETE", "/homepage/slots/hero/items/khong-co");
	assert.equal(gone.status, 404);
	assert.equal(gone.body.error.code, "SLOT_ITEM_NOT_FOUND");

	assert.equal((await req(biz, "DELETE", "/breaking/tin-khan")).status, 200);
	assert.deepEqual(
		(await req(biz, "GET", "/breaking")).body.data.map((b: any) => b.articleRef),
		["tin-thuong"],
	);
	assert.equal((await req(biz, "DELETE", "/breaking/tin-khan")).status, 404);
});

test("assignments: workflow, scheduling, publish-due exactly once, reject/reassign", async () => {
	const created = await req(biz, "POST", "/assignments", {
		articleRef: "bai-dieu-tra",
		authorId: "phong-vien-1",
		editorId: "bien-tap-1",
		dueAt: Date.now() + 86_400_000,
		actorId: "spoofed-actor",
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const id = created.body.data.id;
	assert.equal(created.body.data.status, "assigned");
	// Actor spoofing: history must carry the session account, not the body.
	assert.notEqual(created.body.data.history?.[0]?.actorId, "spoofed-actor");

	const jump = await req(biz, "POST", `/assignments/${id}/transition`, { to: "published" });
	assert.ok(jump.status >= 400 && jump.status < 500, `jump ${jump.status}`);
	assert.equal(jump.body.error.code, "INVALID_TRANSITION");

	const invalid = await req(biz, "POST", "/assignments", {
		articleRef: "",
		authorId: "",
		dueAt: "khong-phai-ngay",
	});
	assert.equal(invalid.status, 400);
	assert.deepEqual(
		invalid.body.error.details.fields.map((f: any) => f.field).sort(),
		["articleRef", "authorId", "dueAt"],
	);

	for (const to of ["writing", "editing", "approved"]) {
		const r = await req(biz, "POST", `/assignments/${id}/transition`, { to });
		assert.equal(r.body.data.status, to, JSON.stringify(r.body));
	}
	const noTime = await req(biz, "POST", `/assignments/${id}/transition`, { to: "scheduled" });
	assert.equal(noTime.status, 400);
	const past = await req(biz, "POST", `/assignments/${id}/transition`, {
		to: "scheduled",
		scheduledAt: Date.now() - 1000,
	});
	assert.equal(past.status, 400);
	const when = Date.now() + 3_600_000;
	const sched = await req(biz, "POST", `/assignments/${id}/transition`, {
		to: "scheduled",
		scheduledAt: when,
	});
	assert.equal(sched.body.data.status, "scheduled");

	assert.deepEqual((await req(biz, "POST", "/assignments/publish-due", {})).body.data, []);
	const due = await req(biz, "POST", "/assignments/publish-due", { now: when + 1 });
	assert.equal(due.body.data.length, 1);
	assert.equal(due.body.data[0].status, "published");
	// Idempotent: second sweep publishes nothing.
	assert.deepEqual(
		(await req(biz, "POST", "/assignments/publish-due", { now: when + 2 })).body.data,
		[],
	);
	const got = await req(biz, "GET", `/assignments/${id}`);
	assert.deepEqual(
		got.body.data.history.map((h: any) => h.to),
		["assigned", "writing", "editing", "approved", "scheduled", "published"],
	);

	const second = await req(biz, "POST", "/assignments", {
		articleRef: "bai-bi-tra",
		authorId: "phong-vien-2",
	});
	const sid = second.body.data.id;
	await req(biz, "POST", `/assignments/${sid}/transition`, { to: "writing" });
	assert.equal(
		(await req(biz, "POST", `/assignments/${sid}/transition`, { to: "rejected" })).status,
		400,
	);
	const rejected = await req(biz, "POST", `/assignments/${sid}/transition`, {
		to: "rejected",
		reason: "Thiếu nguồn kiểm chứng",
	});
	assert.equal(rejected.body.data.rejectionReason, "Thiếu nguồn kiểm chứng");
	const reassigned = await req(biz, "POST", `/assignments/${sid}/transition`, { to: "assigned" });
	assert.equal(reassigned.body.data.status, "assigned");

	// Filters + newest-first ordering.
	const third = await req(biz, "POST", "/assignments", {
		articleRef: "bai-moi-nhat",
		authorId: "phong-vien-2",
	});
	const byAuthor = await req(biz, "GET", "/assignments?authorId=phong-vien-2");
	assert.deepEqual(
		byAuthor.body.data.map((a: any) => a.id),
		[third.body.data.id, sid],
		"assignments must be newest-first",
	);
	const published = await req(biz, "GET", "/assignments?status=published");
	assert.deepEqual(published.body.data.map((a: any) => a.id), [id]);
	assert.equal((await req(biz, "GET", `/assignments/${randomUUID()}`)).status, 404);
});

test("blueprint read + register is idempotent", async () => {
	const bp = await req(biz, "GET", "/blueprint");
	assert.equal(bp.status, 200);
	assert.equal(bp.body.data.code, "news-pro");
	const first = await req(biz, "POST", "/blueprint/register", {});
	assert.equal(first.status, 201, JSON.stringify(first.body));
	assert.equal(first.body.data.code, "news-pro");
	const again = await req(biz, "POST", "/blueprint/register", {});
	assert.ok(again.status < 300);
	assert.equal(again.body.data.skipped, true);
});

test("tenant isolation, injection-shaped input, malformed body envelope", async () => {
	// Cross-tenant token on biz paths is forbidden by the guard.
	const cross = await api.request("GET", `${base(biz)}/categories`, {
		token: other.token,
	});
	assert.equal(cross.status, 403);
	assertEnvelope(cross.body, "cross tenant");
	// Same code is free in the other tenant and does not leak biz data.
	const own = await req(other, "POST", "/categories", { code: "thoi-su", name: "Khác" });
	assert.equal(own.status, 201);
	assert.deepEqual(
		(await req(other, "GET", "/categories")).body.data.map((c: any) => c.name),
		["Khác"],
	);
	assert.deepEqual((await req(other, "GET", "/assignments")).body.data, []);

	const inj = await req(biz, "GET", `/categories/${encodeURIComponent("' OR 1=1 --")}`);
	assert.equal(inj.status, 404);
	const injCreate = await req(biz, "POST", "/categories", {
		code: "x'; DROP TABLE categories;--",
		name: "<script>alert(1)</script>",
	});
	assert.equal(injCreate.status, 400);
	const nullBody = await api.request("POST", `${base(biz)}/categories`, {
		token: biz.token,
		rawBody: "null",
	});
	assert.ok(nullBody.status < 500, `null body ${nullBody.status}`);
	assertEnvelope(nullBody.body, "null body");
	const badJson = await api.request("POST", `${base(biz)}/categories`, {
		token: biz.token,
		rawBody: "{not-json",
	});
	assert.ok(badJson.status >= 400 && badJson.status < 500);
});
