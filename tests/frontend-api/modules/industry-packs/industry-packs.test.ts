import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let lib: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	// Variable specifier keeps the frontend graph (outside root tsconfig,
	// untyped js-cookie) out of root tsc; the real module still loads.
	const spec: string = "../../../../frontend/src/lib/mer/industryPacks.js";
	lib = await import(spec);
});
after(async () => {
	await api.close();
});

async function rejects(
	promise: Promise<unknown>,
	status: number,
	code?: string,
): Promise<any> {
	try {
		await promise;
	} catch (e: any) {
		assert.equal(e.status, status, `${e.status} ${e.code} ${e.message}`);
		if (code) assert.equal(e.code, code);
		assert.equal(typeof e.message, "string");
		return e;
	}
	assert.fail(`expected rejection with status ${status}`);
}
async function raw(method: string, path: string, body?: unknown): Promise<any> {
	const r = await api.request(method, `/orgs/${tenant}${path}`, {
		token: owner.token,
		body,
	});
	assert.ok(
		r.status >= 200 && r.status < 300,
		`${method} ${path} ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`,
	);
	return r.body.data;
}

test("frontend industry-packs client: catalogue, apply, import, features", async () => {
	assert.equal(lib.industryPacksOrgId(), tenant);
	const packs = await lib.listPacks(tenant);
	assert.ok(packs.length >= 2);
	const code = packs[0].code;
	assert.equal((await lib.getPack(tenant, code)).code, code);
	await rejects(lib.getPack(tenant, "no-such-pack"), 404, "PACK_NOT_FOUND");
	const cmp = await lib.comparePacks(tenant, code, packs[1].code);
	assert.equal(cmp.a, code);
	const applied = await lib.applyPack(tenant, code);
	assert.equal(applied.packCode, code);
	assert.equal((await lib.applyPack(tenant, code)).id, applied.id);
	const config = await lib.getConfiguration(tenant);
	assert.ok(config.enabledModules.length > 0);
	assert.ok(
		(await lib.listApplications(tenant, 1, 10)).items.some(
			(a: any) => a.id === applied.id,
		),
	);
	const kit = await lib.starterKit(tenant, code);
	assert.equal(kit.packCode, code);
	const templates = await lib.packTemplates(tenant, code);
	assert.ok(Array.isArray(templates.reports));
	const preview = await lib.previewImport(tenant, {
		entity: "product",
		rows: [
			{ sku: "IMP-1", name: "Imported", price: 10000 },
			{ name: "missing" },
		],
	});
	assert.equal(preview.totalRows, 2);
	assert.ok(await lib.commitImport(tenant, preview.id));
	await rejects(lib.commitImport(tenant, preview.id), 409);
	await rejects(
		lib.previewImport(tenant, { entity: "product", rows: [] }),
		400,
	);
	const suggestions = await lib.upgradeSuggestions(tenant, {
		ordersPerMonth: 10000,
		products: 5000,
	});
	assert.ok(Array.isArray(suggestions.suggestions));
	const feature = kit.features[0];
	const toggled = await lib.setFeature(tenant, {
		storeId: "store-1",
		packCode: code,
		feature,
		enabled: true,
	});
	assert.equal(toggled.enabled, true);
	assert.ok(
		(await lib.listFeatures(tenant, "store-1")).some(
			(f: any) => f.feature === feature,
		),
	);
	await rejects(
		lib.setFeature(tenant, {
			storeId: "s",
			packCode: code,
			feature: "nope",
			enabled: true,
		}),
		400,
	);
});
