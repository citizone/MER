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
const base = (a: TestActor) => `/orgs/${a.tenantId}/real-estate`;
const req = (a: TestActor, method: string, path: string, body?: unknown) =>
	api.request(method, `${base(a)}${path}`, { token: a.token, body });

const propertyBody = (over: Record<string, unknown> = {}) => ({
	code: "CH-001",
	title: "Căn hộ 2PN view sông",
	type: "can-ho",
	province: "Hồ Chí Minh",
	district: "Thủ Đức",
	ward: "Thảo Điền",
	lat: 10.8,
	lng: 106.73,
	areaM2: 72,
	bedrooms: 2,
	bathrooms: 2,
	legalStatus: "so-hong",
	direction: "dong-nam",
	media: ["https://cdn.example.vn/ch-001/1.jpg"],
	priceVnd: 4_500_000_000,
	...over,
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

test("route matrix: every real-estate route", async () => {
	const routes = await runRouteMatrix(api, "real-estate", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 23);
});

test("projects + properties: CRUD, duplicates, all-field validation", async () => {
	const project = await req(biz, "POST", "/projects", {
		code: "DA-01",
		name: "Khu đô thị ven sông",
		developer: "Chủ đầu tư mẫu",
		province: "Hồ Chí Minh",
		district: "Thủ Đức",
	});
	assert.equal(project.status, 201, JSON.stringify(project.body));
	assertEnvelope(project.body, "project");
	assert.equal(project.body.data.status, "dang-mo-ban");
	assert.equal((await req(biz, "GET", "/projects/DA-01")).body.data.name, "Khu đô thị ven sông");
	assert.equal((await req(biz, "GET", "/projects")).body.data.length, 1);
	const dupProject = await req(biz, "POST", "/projects", {
		code: "DA-01",
		name: "Trùng",
		province: "Hồ Chí Minh",
		district: "Thủ Đức",
	});
	assert.equal(dupProject.status, 409);
	assert.equal(dupProject.body.error.code, "PROJECT_EXISTS");

	const property = await req(biz, "POST", "/properties", propertyBody({ projectCode: "DA-01" }));
	assert.equal(property.status, 201, JSON.stringify(property.body));
	assert.equal((await req(biz, "GET", "/properties/CH-001")).body.data.title, property.body.data.title);
	const dup = await req(biz, "POST", "/properties", propertyBody());
	assert.equal(dup.status, 409);
	assert.equal(dup.body.error.code, "PROPERTY_EXISTS");
	const unknownProject = await req(
		biz,
		"POST",
		"/properties",
		propertyBody({ code: "CH-002", projectCode: "KHONG-CO" }),
	);
	assert.equal(unknownProject.status, 404);
	assert.equal(unknownProject.body.error.code, "PROJECT_NOT_FOUND");

	const bad = await req(biz, "POST", "/properties", {
		code: "mã sai!",
		title: "",
		type: "lau-dai",
		province: "Hồ Chí Minh",
		lat: 91,
		areaM2: 0,
		bedrooms: -1,
		bathrooms: 1.5,
		legalStatus: "giay-tay",
		direction: "tren-troi",
		media: ["khong-phai-url", 42],
		priceVnd: -100,
	});
	assert.equal(bad.status, 400);
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const f of ["code", "title", "type", "district", "lat", "lng", "areaM2", "bedrooms", "legalStatus", "media[0]", "priceVnd"]) {
		assert.ok(fields.includes(f), `missing ${f}: ${fields}`);
	}
	// Nothing stored from the invalid payload.
	const listed = await req(biz, "GET", "/properties?type=can-ho&page=1&pageSize=10");
	assert.equal(listed.body.data.total, 1);
	assert.equal((await req(biz, "GET", "/properties/KHONG-CO")).status, 404);
	assert.equal((await req(biz, "GET", "/projects/KHONG-CO")).status, 404);
});

test("listings: moderation lifecycle, featured, hide/unhide/renew", async () => {
	const created = await req(biz, "POST", "/listings", { propertyCode: "CH-001", kind: "ban" });
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const listing = created.body.data;
	assert.equal(listing.status, "draft");
	assert.equal(listing.priceVnd, 4_500_000_000);
	assert.ok(listing.expiresAt > Date.now());

	const badStatus = await req(biz, "POST", "/listings", {
		propertyCode: "CH-001",
		kind: "ban",
		status: "approved",
	});
	assert.equal(badStatus.status, 400);
	const unknown = await req(biz, "POST", "/listings", { propertyCode: "KHONG-CO", kind: "ban" });
	assert.equal(unknown.status, 404);

	const approveDraft = await req(biz, "POST", `/listings/${listing.id}/approve`, {});
	assert.ok(approveDraft.status >= 400 && approveDraft.status < 500);
	assert.equal(approveDraft.body.error.code, "INVALID_TRANSITION");

	await req(biz, "POST", `/listings/${listing.id}/submit`, {});
	const noReason = await req(biz, "POST", `/listings/${listing.id}/reject`, {});
	assert.equal(noReason.status, 400);
	const rejected = await req(biz, "POST", `/listings/${listing.id}/reject`, {
		rejectReason: "Ảnh mờ, thiếu pháp lý",
	});
	assert.equal(rejected.body.data.status, "rejected");

	await req(biz, "POST", `/listings/${listing.id}/submit`, {});
	const approved = await req(biz, "POST", `/listings/${listing.id}/approve`, {
		actorId: "spoofed-actor",
	});
	assert.equal(approved.body.data.status, "approved");
	assert.equal(approved.body.data.approvedBy, biz.accountId, "actor from session, not body");
	assert.equal(approved.body.data.rejectReason, undefined);

	const featured = await req(biz, "POST", `/listings/${listing.id}/featured`, { days: 7 });
	assert.ok(featured.body.data.featuredUntil > Date.now());
	const cleared = await req(biz, "POST", `/listings/${listing.id}/featured`, {
		featuredUntil: null,
	});
	assert.equal(cleared.body.data.featuredUntil, undefined);
	const badFeatured = await req(biz, "POST", `/listings/${listing.id}/featured`, { days: -1 });
	assert.ok(badFeatured.status >= 400 && badFeatured.status < 500);

	assert.equal((await req(biz, "POST", `/listings/${listing.id}/hide`, {})).body.data.status, "hidden");
	assert.equal((await req(biz, "POST", `/listings/${listing.id}/unhide`, {})).body.data.status, "approved");
	const renewed = await req(biz, "POST", `/listings/${listing.id}/renew`, { days: 30 });
	assert.equal(renewed.body.data.status, "approved");
	assert.ok(renewed.body.data.expiresAt > Date.now());
	assert.equal((await req(biz, "GET", `/listings/${listing.id}`)).body.data.id, listing.id);
	assert.equal((await req(biz, "GET", `/listings/${randomUUID()}`)).status, 404);
});

test("search: filters, featured-first, pagination, bad ranges", async () => {
	await req(biz, "POST", "/properties", propertyBody({
		code: "CH-002", title: "Căn hộ 3PN", areaM2: 95, bedrooms: 3, priceVnd: 6_000_000_000,
	}));
	await req(biz, "POST", "/properties", propertyBody({
		code: "NP-001", title: "Nhà phố quận 7", type: "nha-pho", district: "Quận 7",
		areaM2: 80, bedrooms: 4, priceVnd: 9_000_000_000,
	}));
	const approve = async (propertyCode: string, over: Record<string, unknown> = {}) => {
		const l = await req(biz, "POST", "/listings", { propertyCode, kind: "ban", status: "pending", ...over });
		assert.equal(l.status, 201, JSON.stringify(l.body));
		const a = await req(biz, "POST", `/listings/${l.body.data.id}/approve`, {});
		assert.equal(a.body.data.status, "approved", JSON.stringify(a.body));
		return a.body.data;
	};
	const newer = await approve("CH-002");
	const featured = await approve("NP-001");
	await req(biz, "POST", `/listings/${featured.id}/featured`, { days: 3 });
	await approve("CH-002", { kind: "cho-thue", priceVnd: 15_000_000 });

	const search = await req(biz, "GET", "/listings/search?kind=ban&page=1&pageSize=10");
	assert.equal(search.status, 200, JSON.stringify(search.body));
	assert.equal(search.body.data.items[0].id, featured.id, "featured first");
	assert.equal(search.body.data.items[0].featured, true);
	assert.equal(search.body.data.items[0].property.code, "NP-001");
	assert.ok(search.body.data.items.some((i: any) => i.id === newer.id));
	assert.ok(search.body.data.items.every((i: any) => i.kind === "ban"));

	const filtered = await req(
		biz,
		"GET",
		"/listings/search?kind=ban&type=can-ho&priceMin=5000000000&areaMin=90&bedrooms=3",
	);
	assert.deepEqual(
		filtered.body.data.items.map((i: any) => i.propertyCode),
		["CH-002"],
	);
	const page1 = await req(biz, "GET", "/listings/search?kind=ban&page=1&pageSize=2");
	assert.equal(page1.body.data.items.length, 2);
	assert.ok(page1.body.data.total >= 3);
	assert.ok(page1.body.data.totalPages >= 2);

	const badRange = await req(biz, "GET", "/listings/search?priceMin=abc&areaMin=100&areaMax=10");
	assert.equal(badRange.status, 400);
	const list = await req(biz, "GET", "/listings?status=approved&page=1&pageSize=2");
	assert.equal(list.body.data.items.length, 2);
	assert.ok(list.body.data.total >= 3);
});

test("leads: validation, workflow, CRM seam patch, newest-first", async () => {
	const search = await req(biz, "GET", "/listings/search?kind=ban&pageSize=1");
	const listingId = search.body.data.items[0].id;
	const lead = await req(biz, "POST", "/leads", {
		listingId,
		name: "Nguyễn Văn A",
		phone: "+84 901 234 567",
		email: "A@Example.vn",
		message: "Muốn xem nhà cuối tuần",
	});
	assert.equal(lead.status, 201, JSON.stringify(lead.body));
	assert.equal(lead.body.data.phone, "0901234567");
	assert.equal(lead.body.data.email, "a@example.vn");
	assert.equal(lead.body.data.status, "new");
	const id = lead.body.data.id;

	const bad = await req(biz, "POST", "/leads", {
		name: "",
		phone: "12345",
		email: "khong-phai-email",
	});
	assert.equal(bad.status, 400);
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const f of ["listingId", "name", "phone", "email"]) assert.ok(fields.includes(f), f);

	const jump = await req(biz, "POST", `/leads/${id}/transition`, { to: "closed" });
	assert.ok(jump.status >= 400 && jump.status < 500);
	for (const to of ["contacted", "viewing", "negotiating", "closed"]) {
		const r = await req(biz, "POST", `/leads/${id}/transition`, { to });
		assert.equal(r.body.data.status, to, JSON.stringify(r.body));
	}
	assert.ok((await req(biz, "POST", `/leads/${id}/transition`, { to: "new" })).status >= 400);

	const linked = await req(biz, "PATCH", `/leads/${id}`, { crmLeadId: "crm-123" });
	assert.equal(linked.body.data.crmLeadId, "crm-123");
	const unlinked = await req(biz, "PATCH", `/leads/${id}`, { crmLeadId: null });
	assert.equal(unlinked.body.data.crmLeadId, undefined);

	const second = await req(biz, "POST", "/leads", {
		propertyCode: "CH-001",
		name: "Trần B",
		phone: "0912345678",
	});
	assert.equal(second.status, 201, JSON.stringify(second.body));
	const leads = await req(biz, "GET", "/leads?page=1&pageSize=10");
	assert.equal(leads.body.data.items[0].id, second.body.data.id, "newest first");
	const closed = await req(biz, "GET", "/leads?status=closed");
	assert.deepEqual(closed.body.data.items.map((l: any) => l.id), [id]);
	assert.equal((await req(biz, "GET", `/leads/${id}`)).body.data.id, id);
	assert.equal((await req(biz, "GET", `/leads/${randomUUID()}`)).status, 404);
});

test("blueprint, tenant isolation, injection, malformed body", async () => {
	const bp = await req(biz, "GET", "/blueprint");
	assert.equal(bp.status, 200);
	assert.equal(bp.body.data.blueprint?.code ?? bp.body.data.code, "real-estate");

	const cross = await api.request("GET", `${base(biz)}/properties`, { token: other.token });
	assert.equal(cross.status, 403);
	assertEnvelope(cross.body, "cross");
	assert.equal((await req(other, "GET", "/projects")).body.data.length, 0);
	assert.equal((await req(other, "GET", "/listings/search")).body.data.total, 0);
	// Same property code free in other tenant.
	const own = await req(other, "POST", "/properties", propertyBody({
		title: "Căn hộ tenant khác", province: "Hà Nội", district: "Cầu Giấy",
		areaM2: 60, legalStatus: "so-do", priceVnd: 3_000_000_000, lat: undefined, lng: undefined,
	}));
	assert.equal(own.status, 201, JSON.stringify(own.body));

	const inj = await req(biz, "GET", `/properties/${encodeURIComponent("' OR 1=1 --")}`);
	assert.equal(inj.status, 404);
	const injCreate = await req(biz, "POST", "/properties", propertyBody({
		code: "CH-666", title: "<script>alert(1)</script>", priceVnd: "1; DROP TABLE",
	}));
	assert.equal(injCreate.status, 400);
	const nullBody = await api.request("POST", `${base(biz)}/properties`, {
		token: biz.token,
		rawBody: "null",
	});
	assert.ok(nullBody.status < 500, `null ${nullBody.status}`);
	assertEnvelope(nullBody.body, "null body");
});
