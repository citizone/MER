import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope } from "../../../support/route-matrix";

/**
 * Backend HTTP contract for mer-platform: auth/permission gates,
 * settings draft/publish, item CRUD + transition, public read-only
 * delivery without a session, and cross-tenant isolation.
 */

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
const siteKey = `mp-${randomUUID().slice(0, 8)}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/mer-platform`;
});
after(async () => {
	await api.close();
});

function req(
	method: string,
	path: string,
	body?: unknown,
	token?: string,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}

test("admin routes require a session with mer-platform permissions", async () => {
	const anonymous = await req("GET", `${base}/dashboard`);
	assert.equal(anonymous.status, 401, JSON.stringify(anonymous.body));
	const staffRes = await req("GET", `${base}/dashboard`, undefined, staff.token);
	assert.equal(staffRes.status, 403, JSON.stringify(staffRes.body));
	const ownerRes = await req("GET", `${base}/dashboard`, undefined, owner.token);
	assert.equal(ownerRes.status, 200, JSON.stringify(ownerRes.body));
	assertEnvelope(ownerRes.body, "dashboard");
});

test("settings draft/publish + seed + public content loop", async () => {
	const put = await req(
		"PUT",
		`${base}/settings`,
		{
			siteKey,
			home: { heroTitleVi: "Hero từ HTTP test" },
			operations: { announcementEnabled: true, announcementVi: "Thông báo mới" },
		},
		owner.token,
	);
	assert.equal(put.status, 200, JSON.stringify(put.body));

	const beforePublish = await req("GET", `/public/mer-platform/${siteKey}/content`);
	assert.equal(beforePublish.status, 404, "draft settings are not public");

	const seed = await req("POST", `${base}/seed-defaults`, {}, owner.token);
	assert.equal(seed.status, 201, JSON.stringify(seed.body));
	assert.ok(seed.body.data.created >= 20);

	const publish = await req("POST", `${base}/settings/publish`, {}, owner.token);
	assert.equal(publish.status, 201, JSON.stringify(publish.body));
	assert.ok(publish.body.data.publishedVersion >= 1);

	const publicRes = await req(
		"GET",
		`/public/mer-platform/${siteKey}/content?locale=vi`,
	);
	assert.equal(publicRes.status, 200, JSON.stringify(publicRes.body));
	assert.equal(publicRes.body.data.settings.home.heroTitleVi, "Hero từ HTTP test");
	assert.ok(publicRes.body.data.items.faq.length >= 4);
	assert.ok(publicRes.body.data.items["pricing-plan"].length >= 3);
	// Tenant identity never leaks through the public API.
	assert.equal(JSON.stringify(publicRes.body).includes(owner.tenantId), false);

	const seo = await req("GET", `/public/mer-platform/${siteKey}/seo?path=/`);
	assert.equal(seo.status, 200, JSON.stringify(seo.body));
	assert.ok(String(seo.body.data.title).length > 0);
});

test("item CRUD, transition, validation and tenant isolation", async () => {
	const created = await req(
		"POST",
		`${base}/items`,
		{
			kind: "faq",
			slug: "cau-hoi-http",
			locale: "vi",
			title: "Câu hỏi HTTP?",
			body: "Trả lời HTTP.",
			data: { group: "home" },
		},
		owner.token,
	);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const id = created.body.data.id as string;
	assert.equal(created.body.data.status, "draft");

	const duplicate = await req(
		"POST",
		`${base}/items`,
		{ kind: "faq", slug: "cau-hoi-http", locale: "vi", title: "Trùng", body: "Trùng" },
		owner.token,
	);
	assert.equal(duplicate.status, 409, JSON.stringify(duplicate.body));

	const invalid = await req(
		"POST",
		`${base}/items`,
		{ kind: "faq", slug: "Bad Slug", title: "<script>x</script>", body: "" },
		owner.token,
	);
	assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
	assert.equal(invalid.body.error.code, "VALIDATION_FAILED");

	const crossTenant = await req(
		"GET",
		`/orgs/${other.tenantId}/mer-platform/items/${id}`,
		undefined,
		other.token,
	);
	assert.equal(crossTenant.status, 404, JSON.stringify(crossTenant.body));

	const published = await req(
		"POST",
		`${base}/items/${id}/transition`,
		{ to: "published" },
		owner.token,
	);
	assert.equal(published.status, 201, JSON.stringify(published.body));

	const list = await req(
		"GET",
		`${base}/items?kind=faq&search=cau%20hoi%20http`,
		undefined,
		owner.token,
	);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	assert.ok(
		list.body.data.items.some((row: { id: string }) => row.id === id),
		"accent-insensitive search finds the item",
	);

	const history = await req("GET", `${base}/history`, undefined, owner.token);
	assert.equal(history.status, 200, JSON.stringify(history.body));
	assert.ok(history.body.data.length >= 3);

	const deleted = await req("DELETE", `${base}/items/${id}`, undefined, owner.token);
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
});
