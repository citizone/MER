import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const suffix = randomUUID().slice(0, 8);
let siteId: string;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
	const site: any = await lib.platformCreate(
		owner.tenantId,
		"site-builder",
		"/sites",
		{
			code: `fe-headless-${suffix}`,
			name: "Headless FE",
			domains: [`fe-headless-${suffix}.example.vn`],
			locale: "vi",
		},
	);
	siteId = site.id;
});
after(async () => {
	await api.close();
});

test("key create/list/revoke through the frontend client", async () => {
	const created: any = await lib.platformCreate(
		owner.tenantId,
		"headless-api",
		"/keys",
		{
			siteId,
			name: "Frontend FE",
			environment: "live",
			scopes: ["content:read", "site:read"],
			rateLimitPerMinute: 60,
		},
	);
	assert.ok(created.rawKey.startsWith("mer_live_"));
	assert.equal(created.key.name, "Frontend FE");

	const keys = await lib.platformList(
		owner.tenantId,
		"headless-api",
		"/keys",
	);
	const mine = keys.find((k) => k.id === created.key.id);
	assert.ok(mine);
	assert.ok(!JSON.stringify(keys).includes(created.rawKey));
	assert.ok(!("keyHash" in (mine as object)));

	const revoked: any = await lib.platformAction(
		owner.tenantId,
		"headless-api",
		`/keys/${created.key.id}/revoke`,
	);
	assert.ok(revoked.revokedAt);
});

test("errors: validation maps, query-string list path filters by site", async () => {
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "headless-api", "/keys", {
			environment: "prod",
			scopes: ["content:write"],
			rateLimitPerMinute: 0,
		}),
		(error: any) =>
			error.status === 400 &&
			error.code === "VALIDATION_FAILED" &&
			error.details.fields.length >= 4,
	);
	const filtered: any = await lib.platformList(
		owner.tenantId,
		"headless-api",
		`/keys?siteId=${siteId}`,
	);
	assert.ok(Array.isArray(filtered));
	assert.ok(filtered.every((k: any) => k.siteId === siteId));
	await assert.rejects(
		lib.platformDelete(owner.tenantId, "headless-api", "/keys/abc"),
		/chưa được khai báo/,
	);
});
