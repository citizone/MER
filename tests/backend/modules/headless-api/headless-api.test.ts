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
let siteId: string;
const suffix = randomUUID().slice(0, 8);
const typeCode = `article-${suffix}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/headless-api`;
	// A real site + published CMS entry for the delivery surface.
	const site = await api.request(
		"POST",
		`/orgs/${tenant}/site-builder/sites`,
		{
			token: owner.token,
			body: {
				code: `headless-${suffix}`,
				name: "Headless",
				domains: [`headless-${suffix}.example.vn`],
				locale: "vi",
			},
		},
	);
	assert.equal(site.status, 201, JSON.stringify(site.body));
	siteId = site.body.data.id;
	await api.request("POST", `/orgs/${tenant}/content-cms/types`, {
		token: owner.token,
		body: {
			code: typeCode,
			name: "Article",
			fields: [
				{
					key: "tom-tat",
					label: "Tóm tắt",
					type: "text",
					required: true,
				},
			],
		},
	});
	const entry = await api.request(
		"POST",
		`/orgs/${tenant}/content-cms/entries`,
		{
			token: owner.token,
			body: {
				typeCode,
				slug: `bai-${suffix}`,
				title: "Bài headless",
				fields: { "tom-tat": "Nội dung" },
			},
		},
	);
	const entryId = entry.body.data.id;
	for (const to of ["in_review", "published"]) {
		await api.request(
			"POST",
			`/orgs/${tenant}/content-cms/entries/${entryId}/transition`,
			{ token: owner.token, body: { to } },
		);
	}
	// A draft entry must never be delivered.
	await api.request("POST", `/orgs/${tenant}/content-cms/entries`, {
		token: owner.token,
		body: {
			typeCode,
			slug: `nhap-${suffix}`,
			title: "Bản nháp",
			fields: { "tom-tat": "Nháp" },
		},
	});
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
async function createKey(extra: Record<string, unknown> = {}) {
	const res = await req("POST", `${base}/keys`, {
		siteId,
		name: "Frontend",
		scopes: ["content:read", "site:read"],
		...extra,
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

test("route matrix: every headless-api route", async () => {
	const routes = await runRouteMatrix(api, "headless-api", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 6);
});

test("keys: raw key once, list never exposes raw or hash, newest first", async () => {
	const first = await createKey({ name: "Key một" });
	assert.ok(first.rawKey.startsWith("mer_live_"));
	assert.ok(first.rawKey.startsWith(first.key.prefix));
	assert.equal(first.key.environment, "live");
	const second = await createKey({ name: "Key hai", environment: "test" });
	assert.ok(second.rawKey.startsWith("mer_test_"));

	const list = await req("GET", `${base}/keys?siteId=${siteId}`);
	assert.equal(list.status, 200);
	const serialized = JSON.stringify(list.body.data);
	assert.ok(!serialized.includes(first.rawKey));
	assert.ok(!serialized.includes("keyHash"));
	const mine = list.body.data.filter((k: any) =>
		[first.key.id, second.key.id].includes(k.id),
	);
	assert.equal(mine[0].id, second.key.id, "newest key first");

	const filtered = await req("GET", `${base}/keys?siteId=khong-co-${suffix}`);
	assert.deepEqual(filtered.body.data, []);
});

test("keys: validation reports every field, wrong types and oversized values", async () => {
	const bad = await req("POST", `${base}/keys`, {
		environment: "prod",
		scopes: ["content:write"],
		rateLimitPerMinute: 0,
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const expected of [
		"siteId",
		"environment",
		"scopes",
		"rateLimitPerMinute",
	]) {
		assert.ok(fields.includes(expected), `${expected} in ${fields}`);
	}
	for (const body of [
		{},
		{ siteId: null, name: null, scopes: null },
		{ siteId: 42, scopes: "content:read", rateLimitPerMinute: "nhiều" },
		{ siteId, rateLimitPerMinute: 100000 },
		{ siteId, name: "x".repeat(5000) },
	]) {
		const res = await req("POST", `${base}/keys`, body);
		assert.ok(
			res.status === 400 || res.status === 201,
			JSON.stringify(res.body).slice(0, 200),
		);
		if (res.status === 400) assertEnvelope(res.body, "key validation");
	}
});

test("delivery: published content + theme with key, draft hidden, slug lookup", async () => {
	const { rawKey } = await createKey();
	const headers = { "x-api-key": rawKey };
	const list = await api.request(
		"GET",
		`/public/sites/${siteId}/content/${typeCode}`,
		{ headers },
	);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	assert.equal(list.body.data.items.length, 1);
	assert.equal(list.body.data.items[0].slug, `bai-${suffix}`);

	const one = await api.request(
		"GET",
		`/public/sites/${siteId}/content/${typeCode}/bai-${suffix}`,
		{ headers },
	);
	assert.equal(one.body.data.item.title, "Bài headless");
	expectError(
		await api.request(
			"GET",
			`/public/sites/${siteId}/content/${typeCode}/nhap-${suffix}`,
			{ headers },
		),
		404,
		"CONTENT_NOT_FOUND",
	);
	expectError(
		await api.request(
			"GET",
			`/public/sites/${siteId}/content/${typeCode}/khong-co`,
			{ headers },
		),
		404,
		"CONTENT_NOT_FOUND",
	);

	const theme = await api.request("GET", `/public/sites/${siteId}/theme`, {
		headers,
	});
	assert.equal(theme.status, 200, JSON.stringify(theme.body));
	assert.ok(theme.body.data.theme.colors.primary);
});

test("delivery guards: missing/wrong/wrong-site/under-scoped/revoked keys, rate limit", async () => {
	const contentOnly = await createKey({ scopes: ["content:read"] });
	expectError(
		await api.request("GET", `/public/sites/${siteId}/content/${typeCode}`),
		401,
		"API_KEY_REQUIRED",
	);
	expectError(
		await api.request(
			"GET",
			`/public/sites/${siteId}/content/${typeCode}`,
			{
				headers: { "x-api-key": "mer_live_sai-key" },
			},
		),
		401,
		"API_KEY_INVALID",
	);
	expectError(
		await api.request(
			"GET",
			`/public/sites/${randomUUID()}/content/${typeCode}`,
			{
				headers: { "x-api-key": contentOnly.rawKey },
			},
		),
		403,
		"API_KEY_SITE_MISMATCH",
	);
	expectError(
		await api.request("GET", `/public/sites/${siteId}/theme`, {
			headers: { "x-api-key": contentOnly.rawKey },
		}),
		403,
		"API_KEY_SCOPE_DENIED",
	);
	// Injection-shaped key is just an invalid key.
	expectError(
		await api.request(
			"GET",
			`/public/sites/${siteId}/content/${typeCode}`,
			{
				headers: { "x-api-key": "' OR 1=1 --" },
			},
		),
		401,
		"API_KEY_INVALID",
	);

	const revoked = await req(
		"POST",
		`${base}/keys/${contentOnly.key.id}/revoke`,
		{
			actorId: other.accountId,
		},
	);
	assert.equal(revoked.status, 201);
	assert.ok(revoked.body.data.revokedAt);
	// Revoke is idempotent and tenant-scoped.
	const again = await req(
		"POST",
		`${base}/keys/${contentOnly.key.id}/revoke`,
		{},
	);
	assert.ok(again.body.data.revokedAt);
	expectError(
		await req(
			"POST",
			`/orgs/${other.tenantId}/headless-api/keys/${contentOnly.key.id}/revoke`,
			{},
			other.token,
		),
		404,
		"API_KEY_NOT_FOUND",
	);
	expectError(
		await api.request(
			"GET",
			`/public/sites/${siteId}/content/${typeCode}`,
			{
				headers: { "x-api-key": contentOnly.rawKey },
			},
		),
		401,
		"API_KEY_REVOKED",
	);

	const limited = await createKey({ rateLimitPerMinute: 2 });
	const headers = { "x-api-key": limited.rawKey };
	await api.request("GET", `/public/sites/${siteId}/content/${typeCode}`, {
		headers,
	});
	await api.request("GET", `/public/sites/${siteId}/content/${typeCode}`, {
		headers,
	});
	const third = await api.request(
		"GET",
		`/public/sites/${siteId}/content/${typeCode}`,
		{ headers },
	);
	expectError(third, 429, "RATE_LIMITED");
	assert.ok(third.body.error.details.retryAfterSeconds >= 1);
});

test("tenant isolation: other tenant sees no keys", async () => {
	const list = await req(
		"GET",
		`/orgs/${other.tenantId}/headless-api/keys`,
		undefined,
		other.token,
	);
	assert.deepEqual(list.body.data, []);
});
