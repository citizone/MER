import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";

/**
 * CONT-3MANG-2112 public solution composer: visitors compose a real
 * configuration (industry pack + scale + extras -> modules, tier,
 * quotas, waves) through the published site key, then the lead form
 * saves an estimate submission that captures a CRM lead. No price is
 * ever invented and no tenant identity leaks.
 */

let api: TestApi;
let owner: TestActor;
let base: string;
const siteKey = `composer-${randomUUID().slice(0, 8)}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	base = `/orgs/${tenant}`;
	const put = await api.request("PUT", `${base}/mer-platform/settings`, {
		token: owner.token,
		body: { siteKey },
	});
	assert.equal(put.status, 200, JSON.stringify(put.body));
	const publish = await api.request(
		"POST",
		`${base}/mer-platform/settings/publish`,
		{ token: owner.token, body: {} },
	);
	assert.equal(publish.status, 201, JSON.stringify(publish.body));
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

test("public composer options: packs, scales, modules, packages; wrong site key 404", async () => {
	const options = await req(
		"GET",
		`/public/mer-platform/${siteKey}/composer/options`,
	);
	assert.equal(options.status, 200, JSON.stringify(options.body));
	assert.ok(options.body.data.industryPacks.length >= 8);
	assert.ok(
		options.body.data.industryPacks.some(
			(pack: { code: string }) => pack.code === "retail-electronics",
		),
	);
	assert.equal(options.body.data.scales.length, 4);
	assert.ok(options.body.data.modules.length >= 60);
	assert.equal(options.body.data.packages.length, 4);
	assert.equal(JSON.stringify(options.body).includes(owner.tenantId), false);

	const wrong = await req(
		"GET",
		"/public/mer-platform/wrong-key/composer/options",
	);
	assert.equal(wrong.status, 404);
});

test("public compose: pack + scale + extras -> config, tier, waves, no price", async () => {
	const composed = await req(
		"POST",
		`/public/mer-platform/${siteKey}/composer/compose`,
		{
			industryPackCode: "retail-electronics",
			scale: "small-chain",
			branches: 3,
			users: 10,
			extraModules: ["commerce-promotions"],
		},
	);
	assert.equal(composed.status, 201, JSON.stringify(composed.body));
	const data = composed.body.data;
	assert.ok(data.modules.includes("platform-core"), "CORE included");
	assert.ok(data.modules.includes("catalog"));
	assert.ok(data.modules.includes("commerce-promotions"));
	assert.ok(
		["growth", "business", "enterprise"].includes(data.recommendedTier),
		`tier ${data.recommendedTier}`,
	);
	assert.ok(data.estimate.complexityPoints > 0);
	assert.ok(data.estimate.rolloutWaves.length >= 2);
	assert.equal(JSON.stringify(data).includes("Vnd"), false);
	assert.equal(JSON.stringify(data).includes("price"), false);
	assert.equal(JSON.stringify(composed.body).includes(owner.tenantId), false);
});

test("public compose validation: unknown pack/module and CORE exclusion rejected together", async () => {
	const bad = await req(
		"POST",
		`/public/mer-platform/${siteKey}/composer/compose`,
		{
			industryPackCode: "khong-co-nganh-nay",
			scale: "huge",
			branches: 0,
			extraModules: ["module-khong-ton-tai"],
			excludeModules: ["platform-core"],
		},
	);
	assert.ok(bad.status >= 400 && bad.status < 500, JSON.stringify(bad.body));
});

test("composer lead: estimate submission is stored and captures a CRM lead", async () => {
	const phone = "0901234567";
	const saved = await req(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		{
			kind: "estimate",
			name: "Khách cấu hình giải pháp",
			phone,
			subject: "Cấu hình giải pháp MER Platform",
			message: "Ngành bán lẻ điện máy, chuỗi nhỏ 3 chi nhánh",
			sourcePath: "/cau-hinh-giai-phap",
			locale: "vi",
			channel: "web",
			payload: {
				source: "solution-composer",
				industryPackCode: "retail-electronics",
				scale: "small-chain",
				branches: 3,
				users: 10,
				recommendedTier: "growth",
				modules: ["platform-core", "catalog"],
			},
		},
	);
	assert.equal(saved.status, 201, JSON.stringify(saved.body));
	assert.ok(saved.body.data.id);
	assert.ok(saved.body.data.crmLeadId, "CRM lead captured");

	const inbox = await req(
		"GET",
		`${base}/mer-platform/submissions?kind=estimate`,
		undefined,
		owner.token,
	);
	assert.equal(inbox.status, 200, JSON.stringify(inbox.body));
	const row = inbox.body.data.items.find(
		(item: { id: string }) => item.id === saved.body.data.id,
	);
	assert.ok(row, "submission visible in admin inbox");
	assert.equal(row.payload.source, "solution-composer");
	assert.equal(row.crmLeadId, saved.body.data.crmLeadId);
});
