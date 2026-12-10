import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
const suffix = randomUUID().slice(0, 8);

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/site-operations`;
});
after(async () => {
	await api.close();
});
function req(
	method: string,
	path: string,
	body?: unknown,
	token: string | undefined = owner.token,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}
function expectError(res: ApiResponse, status: number, code: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assertEnvelope(res.body, code);
	assert.equal(res.body.error.code, code);
}
async function provision(code: string) {
	const res = await req("POST", `${base}/provision`, {
		blueprintCode: "news",
		siteCode: code,
		siteName: "Tin tức",
		domains: [`${code}.example.vn`],
		customerName: "Công ty ABC",
		contactEmail: "lienhe@abc.vn",
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

test("route matrix: every site-operations route", async () => {
	const routes = await runRouteMatrix(api, "site-operations", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 11);
});

test("provision -> checklist -> handover -> go-live -> suspend/resume syncs site", async () => {
	const { operation, provision: report } = await provision(`ops-${suffix}`);
	assert.equal(operation.status, "provisioning");
	assert.equal(operation.customerName, "Công ty ABC");
	assert.ok(operation.checklist.length >= 8);
	assert.ok(operation.checklist.every((i: any) => !i.done));
	assert.ok(report.createdContentTypes.includes("bai-viet"));

	// Go-live before the checklist is complete is blocked with the missing keys.
	const early = await req(
		"POST",
		`${base}/operations/${operation.id}/go-live`,
		{},
	);
	expectError(early, 409, "HANDOVER_INCOMPLETE");
	assert.ok(early.body.error.details.missing.length >= 8);
	expectError(
		await req(
			"POST",
			`${base}/operations/${operation.id}/checklist/khong-co/complete`,
			{},
		),
		404,
		"CHECKLIST_ITEM_NOT_FOUND",
	);

	let current = operation;
	for (const item of operation.checklist) {
		const res = await req(
			"POST",
			`${base}/operations/${operation.id}/checklist/${item.key}/complete`,
			{ note: "đã xong", actorId: other.accountId },
		);
		assert.equal(res.status, 201, JSON.stringify(res.body));
		current = res.body.data;
	}
	assert.equal(current.status, "handover");
	// Checklist attribution is the session actor, not the spoofed body value.
	assert.ok(
		current.checklist.every(
			(i: any) => i.done && i.doneBy === owner.accountId,
		),
	);

	const live = await req(
		"POST",
		`${base}/operations/${operation.id}/go-live`,
		{},
	);
	assert.equal(live.body.data.status, "live");
	assert.ok(live.body.data.liveAt);
	let site = await req(
		"GET",
		`/orgs/${owner.tenantId}/site-builder/sites/${operation.siteId}`,
	);
	assert.equal(site.body.data.status, "published");

	const suspended = await req(
		"POST",
		`${base}/operations/${operation.id}/suspend`,
		{},
	);
	assert.equal(suspended.body.data.status, "suspended");
	site = await req(
		"GET",
		`/orgs/${owner.tenantId}/site-builder/sites/${operation.siteId}`,
	);
	assert.equal(site.body.data.status, "suspended");
	const resumed = await req(
		"POST",
		`${base}/operations/${operation.id}/resume`,
		{},
	);
	assert.equal(resumed.body.data.status, "live");
	site = await req(
		"GET",
		`/orgs/${owner.tenantId}/site-builder/sites/${operation.siteId}`,
	);
	assert.equal(site.body.data.status, "published");

	const got = await req("GET", `${base}/operations/${operation.id}`);
	assert.equal(got.body.data.id, operation.id);
});

test("provision validation: bad email creates nothing, bad input fields together", async () => {
	const before = await req("GET", `${base}/operations`);
	const badEmail = await req("POST", `${base}/provision`, {
		blueprintCode: "news",
		siteCode: `sai-email-${suffix}`,
		siteName: "Tin tức",
		domains: [`sai-email-${suffix}.example.vn`],
		contactEmail: "khong-phai-email",
	});
	expectError(badEmail, 400, "VALIDATION_FAILED");
	assert.deepEqual(
		badEmail.body.error.details.fields.map((f: any) => f.field),
		["contactEmail"],
	);
	const afterBad = await req("GET", `${base}/operations`);
	assert.equal(afterBad.body.data.length, before.body.data.length);

	for (const body of [
		{},
		{ blueprintCode: null, siteCode: null, siteName: null, domains: null },
		{
			blueprintCode: 42,
			siteCode: [],
			siteName: {},
			domains: "x",
			contactEmail: 42,
		},
	]) {
		expectError(
			await req("POST", `${base}/provision`, body),
			400,
			"VALIDATION_FAILED",
		);
	}
	expectError(
		await req("POST", `${base}/provision`, {
			blueprintCode: `khong-co-${suffix}`,
			siteCode: `x-${suffix}`,
			siteName: "X",
			domains: [`x-${suffix}.example.vn`],
		}),
		404,
		"BLUEPRINT_NOT_FOUND",
	);
});

test("upgrade waves: conflict vs clean site, customizations intact, rerun blocked, newest first", async () => {
	const first = (await provision(`wave1-${suffix}`)).operation;
	const second = (await provision(`wave2-${suffix}`)).operation;

	// Customer customization that a core default would collide with.
	const custBase = `/orgs/${owner.tenantId}/customization-engine`;
	await req("POST", `${custBase}/fields`, {
		objectType: "product",
		key: "diem-thuong",
		label: "Điểm thưởng (khách)",
		type: "text",
	});
	await req("PUT", `${custBase}/values/product/sp-1`, {
		values: { "diem-thuong": "VIP" },
	});

	const waveRes = await req("POST", `${base}/upgrade-waves`, {
		name: "Nâng cấp CORE 2.1",
		targetVersion: "2.1.0",
		siteIds: [first.siteId, second.siteId],
		coreDefaults: [
			{
				objectType: "product",
				key: "han-su-dung",
				label: "Hạn sử dụng",
				type: "date",
			},
		],
		siteDefaults: {
			[first.siteId]: [
				{
					objectType: "product",
					key: "diem-thuong",
					label: "Điểm thưởng",
					type: "number",
				},
			],
		},
	});
	assert.equal(waveRes.status, 201, JSON.stringify(waveRes.body));
	const wave = waveRes.body.data;
	assert.equal(wave.status, "planned");
	assert.ok(wave.sites.every((s: any) => s.status === "pending"));

	const ran = await req("POST", `${base}/upgrade-waves/${wave.id}/run`, {});
	assert.equal(ran.status, 201, JSON.stringify(ran.body));
	assert.equal(ran.body.data.status, "completed_with_conflicts");
	assert.equal(ran.body.data.sites[0].status, "conflict");
	assert.equal(ran.body.data.sites[0].conflicts[0].coreType, "number");
	assert.equal(ran.body.data.sites[0].conflicts[0].customerType, "text");
	assert.equal(ran.body.data.sites[0].customizationsIntact, true);
	assert.equal(ran.body.data.sites[1].status, "upgraded");

	const values = await req("GET", `${custBase}/values/product/sp-1`);
	assert.equal(values.body.data.values["diem-thuong"], "VIP");

	expectError(
		await req("POST", `${base}/upgrade-waves/${wave.id}/run`, {}),
		409,
		"UPGRADE_WAVE_ALREADY_RUN",
	);
	const got = await req("GET", `${base}/upgrade-waves/${wave.id}`);
	assert.equal(got.body.data.id, wave.id);

	// A second wave lists newest first.
	const wave2 = await req("POST", `${base}/upgrade-waves`, {
		name: "Đợt 2.2",
		targetVersion: "2.2.0",
		siteIds: [first.siteId],
	});
	assert.equal(wave2.status, 201);
	const waves = await req("GET", `${base}/upgrade-waves`);
	assert.equal(waves.body.data[0].id, wave2.body.data.id);
	const operations = await req("GET", `${base}/operations`);
	const stamps = operations.body.data.map((o: any) => o.createdAt);
	assert.deepEqual(
		stamps,
		[...stamps].sort((a: number, b: number) => b - a),
	);
});

test("upgrade wave validation + tenant isolation", async () => {
	const bad = await req("POST", `${base}/upgrade-waves`, {
		name: "",
		targetVersion: "khong-phai-semver",
		siteIds: [],
		coreDefaults: "khong-phai-mang",
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	assert.deepEqual(
		bad.body.error.details.fields.map((f: any) => f.field).sort(),
		["coreDefaults", "name", "siteIds", "targetVersion"],
	);
	for (const body of [
		{},
		{ name: null, targetVersion: null, siteIds: null },
	]) {
		expectError(
			await req("POST", `${base}/upgrade-waves`, body),
			400,
			"VALIDATION_FAILED",
		);
	}

	const operations = await req("GET", `${base}/operations`);
	const mine = operations.body.data[0];
	const otherBase = `/orgs/${other.tenantId}/site-operations`;
	assert.deepEqual(
		(await req("GET", `${otherBase}/operations`, undefined, other.token))
			.body.data,
		[],
	);
	assert.deepEqual(
		(await req("GET", `${otherBase}/upgrade-waves`, undefined, other.token))
			.body.data,
		[],
	);
	expectError(
		await req(
			"GET",
			`${otherBase}/operations/${mine.id}`,
			undefined,
			other.token,
		),
		404,
		"SITE_OPERATION_NOT_FOUND",
	);
	expectError(
		await req(
			"POST",
			`${otherBase}/operations/${mine.id}/go-live`,
			{},
			other.token,
		),
		404,
		"SITE_OPERATION_NOT_FOUND",
	);
	// A site belonging to another tenant cannot join this tenant's wave.
	expectError(
		await req(
			"POST",
			`${otherBase}/upgrade-waves`,
			{ name: "Đợt lạ", targetVersion: "2.1.0", siteIds: [mine.siteId] },
			other.token,
		),
		404,
		"SITE_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/operations/${randomUUID()}`),
		404,
		"SITE_OPERATION_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/upgrade-waves/${randomUUID()}`),
		404,
		"UPGRADE_WAVE_NOT_FOUND",
	);
});
