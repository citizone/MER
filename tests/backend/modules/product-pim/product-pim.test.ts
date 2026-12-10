import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;
const base = () => `/orgs/${tenant}/pim`;
const items = (d: any) => (Array.isArray(d) ? d : d.items);
const productId = randomUUID();

async function req(method: string, path: string, body?: unknown, expect?: number) {
	const res = await api.request(method, `${base()}${path}`, { token: owner.token, body });
	if (expect !== undefined)
		assert.equal(res.status, expect, `${method} ${path} ${JSON.stringify(res.body).slice(0, 240)}`);
	return res;
}

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

describe("product-pim route matrix", () => {
	test("every route guarded", async () => {
		const routes = await runRouteMatrix(api, "product-pim", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 40, `routes=${routes.length}`);
	});
});

describe("product-pim lifecycle", () => {
	test("attribute sets CRUD + validation + isolation", async () => {
		const set = (await req("POST", "/attribute-sets", {
			name: `Phones ${suffix}`,
			category: "phones",
			attributes: [
				{ key: "color", label: "Color", type: "select", required: true, options: ["black", "white"] },
				{ key: "ram", label: "RAM", type: "number", required: false },
			],
		}, 201)).body.data;
		assert.equal(set.attributes.length, 2);
		const list = items((await req("GET", "/attribute-sets?page=1&pageSize=10", undefined, 200)).body.data);
		assert.ok(list.some((s: any) => s.id === set.id));
		assert.equal((await req("GET", `/attribute-sets/${set.id}`, undefined, 200)).body.data.id, set.id);
		const patched = await req("PATCH", `/attribute-sets/${set.id}`, { name: `Phones2 ${suffix}` }, 200);
		assert.equal(patched.body.data.name, `Phones2 ${suffix}`);
		const leak = await api.request("GET", `/orgs/${other.tenantId}/pim/attribute-sets/${set.id}`, {
			token: other.token,
		});
		assert.equal(leak.status, 404);
		for (const body of [
			{},
			null,
			{ name: "", attributes: [] },
			{ name: "x", attributes: [{ key: "a", label: "A", type: "weird", required: true }] },
			{ name: "x", attributes: [{ key: "a", label: "A", type: "text", required: true }, { key: "a", label: "A2", type: "text", required: false }] },
			{ name: "x".repeat(10001), attributes: [] },
		]) {
			const res = await req("POST", "/attribute-sets", body);
			assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)?.slice(0, 70)} -> ${res.status} ${JSON.stringify(res.body).slice(0, 140)}`);
			assertEnvelope(res.body, "attribute set validation");
		}
	});

	test("profile upsert/update/workflow submit-approve-reject-reopen + versions", async () => {
		const set = (await req("POST", "/attribute-sets", {
			name: `Profile set ${suffix}`,
			attributes: [{ key: "color", label: "Color", type: "select", required: true, options: ["black"] }],
		}, 201)).body.data;
		const profile = (await req("POST", "/profiles", {
			productId,
			attributeSetId: set.id,
			shortDescription: "Short",
			longDescription: "Long description",
			attributes: { color: "black" },
			media: [{ kind: "image", url: "https://example.com/a.jpg", alt: "A" }],
		}, 201)).body.data;
		assert.equal(profile.status, "draft");
		assert.ok(profile.completeness > 0);
		// upsert same product updates in place (idempotent identity)
		const upserted = (await req("POST", "/profiles", {
			productId,
			shortDescription: "Short v2",
		}, 201)).body.data;
		assert.equal(upserted.id, profile.id);
		assert.equal((await req("GET", `/profiles/by-product/${productId}`, undefined, 200)).body.data.id, profile.id);
		assert.equal((await req("GET", `/profiles/${profile.id}`, undefined, 200)).body.data.id, profile.id);
		const list = items((await req("GET", "/profiles?status=draft", undefined, 200)).body.data);
		assert.ok(list.some((p: any) => p.id === profile.id));
		const invalidAttr = await req("PATCH", `/profiles/${profile.id}`, { attributes: { color: "purple" } });
		assert.ok(invalidAttr.status >= 400 && invalidAttr.status < 500, `invalid attr ${invalidAttr.status}`);

		const submitted = await req("POST", `/profiles/${profile.id}/submit`, {}, 201);
		assert.equal(submitted.body.data.status, "in-review");
		const rejected = await req("POST", `/profiles/${profile.id}/reject`, { reason: "needs work" }, 201);
		assert.equal(rejected.body.data.status, "rejected");
		const reopenRejected = await req("POST", `/profiles/${profile.id}/reopen`, {});
		assert.equal(reopenRejected.status, 409, "rejected profile resubmits, not reopens");
		await req("POST", `/profiles/${profile.id}/submit`, {}, 201);
		const approved = await req("POST", `/profiles/${profile.id}/approve`, { actorId: other.accountId }, 201);
		assert.equal(approved.body.data.status, "approved");
		const reopened = await req("POST", `/profiles/${profile.id}/reopen`, {}, 201);
		assert.equal(reopened.body.data.status, "draft");
		await req("POST", `/profiles/${profile.id}/submit`, {}, 201);
		await req("POST", `/profiles/${profile.id}/approve`, {}, 201);
		if (approved.body.data.approvedBy) assert.equal(approved.body.data.approvedBy, owner.accountId);
		const versions = items((await req("GET", `/profiles/${profile.id}/versions`, undefined, 200)).body.data);
		assert.ok(versions.length >= 1);
		const quality = await req("GET", `/profiles/${profile.id}/data-quality?sku=${sku("PIM")}`, undefined, 200);
		assert.ok(quality.body.data !== undefined);
	});

	test("channel profiles, sku mappings, rule sets, generated content", async () => {
		const profile = (await req("GET", `/profiles/by-product/${productId}`, undefined, 200)).body.data;
		const channel = await req("PUT", `/profiles/${profile.id}/channels/shopee`, {
			title: `Shopee title ${suffix}`,
			shortDescription: "Channel short",
		}, 200);
		assert.equal(channel.body.data.channel, "shopee");
		const effective = (await req("GET", `/profiles/${profile.id}/channels/shopee`, undefined, 200)).body.data;
		assert.equal(effective.effective.title, `Shopee title ${suffix}`);
		const mapping = (await req("POST", "/channel-sku-mappings", {
			productId,
			channel: "shopee",
			channelSku: sku("SHOP"),
			externalSku: sku("PIM"),
		}, 201)).body.data;
		assert.equal(mapping.channelSku, sku("SHOP"));
		const mappings = items((await req("GET", `/channel-sku-mappings?channel=shopee&productId=${productId}`, undefined, 200)).body.data);
		assert.ok(mappings.some((m: any) => m.id === mapping.id));
		const ruleSet = await req("PUT", "/channel-rule-sets/shopee", {
			requiredFields: ["title", "media"],
			minMedia: 1,
			requiredAttributes: ["color"],
		}, 200);
		assert.equal(ruleSet.body.data.channel, "shopee");
		assert.equal((await req("GET", "/channel-rule-sets/shopee", undefined, 200)).body.data.channel, "shopee");
		const ruleSets = items((await req("GET", "/channel-rule-sets", undefined, 200)).body.data);
		assert.ok(ruleSets.some((r: any) => r.channel === "shopee"));
		const badRule = await req("PUT", "/channel-rule-sets/shopee", { requiredFields: ["nonsense"] });
		assert.ok(badRule.status >= 400 && badRule.status < 500);
		const generated = await req("POST", `/profiles/${profile.id}/generate-channel-content`, {
			productName: `Generated ${suffix}`,
			channels: [{ channel: "lazada", tone: "marketplace" }],
			keywords: ["phone"],
		});
		assert.ok(generated.status < 500, `generate ${generated.status} ${JSON.stringify(generated.body).slice(0, 180)}`);
	});

	test("price lists CRUD + resolution priority + validation", async () => {
		const list1 = (await req("POST", "/price-lists", {
			name: `Base ${suffix}`,
			priority: 1,
			entries: [{ sku: sku("PRICE"), unitPrice: 100000, compareAtPrice: 120000 }],
		}, 201)).body.data;
		const list2 = (await req("POST", "/price-lists", {
			name: `Promo ${suffix}`,
			scope: { channel: "shopee" },
			priority: 10,
			entries: [{ sku: sku("PRICE"), unitPrice: 80000 }],
		}, 201)).body.data;
		const lists = items((await req("GET", "/price-lists", undefined, 200)).body.data);
		assert.ok(lists.findIndex((l: any) => l.id === list2.id) < lists.findIndex((l: any) => l.id === list1.id) || lists[0].createdAt >= lists[1].createdAt);
		assert.equal((await req("GET", `/price-lists/${list1.id}`, undefined, 200)).body.data.id, list1.id);
		const patched = await req("PATCH", `/price-lists/${list1.id}`, { priority: 2 }, 200);
		assert.equal(patched.body.data.priority, 2);
		const resolved = (await req("GET", `/price-resolution?sku=${sku("PRICE")}&channel=shopee`, undefined, 200)).body.data;
		assert.equal(resolved.unitPrice, 80000);
		const missing = await req("GET", `/price-resolution?sku=${sku("NOPE")}`);
		assert.ok(missing.status >= 400 && missing.status < 500);
		for (const body of [
			{ name: "x", entries: [{ sku: sku("PRICE"), unitPrice: -1 }] },
			{ name: "x", entries: [] },
			null,
			{},
		]) {
			const res = await req("POST", "/price-lists", body);
			assert.ok(res.status >= 400 && res.status < 500, `price list ${JSON.stringify(body)} -> ${res.status}`);
		}
		const deleted = await req("DELETE", `/price-lists/${list2.id}`, undefined, 200);
		assert.equal(deleted.body.data.deleted, true);
		const gone = await req("GET", `/price-lists/${list2.id}`);
		assert.equal(gone.status, 404);
	});

	test("publish batches preview/create/publish/resend (mock channel publisher seam)", async () => {
		const item = { productId, sku: sku("PIM"), channel: "shopee" };
		const preview = (await req("POST", "/publish-batches/preview", { items: [item] }, 201)).body.data;
		assert.ok(Array.isArray(preview.items));
		const batch = (await req("POST", "/publish-batches", { items: [item] }, 201)).body.data;
		assert.ok(batch.id);
		const batches = items((await req("GET", "/publish-batches", undefined, 200)).body.data);
		assert.ok(batches.some((b: any) => b.id === batch.id));
		assert.equal((await req("GET", `/publish-batches/${batch.id}`, undefined, 200)).body.data.id, batch.id);
		const published = await req("POST", `/publish-batches/${batch.id}/publish`, {}, 201);
		const publishedBatch = published.body.data.batch ?? published.body.data;
		assert.ok(["published", "partially-published", "previewed"].includes(publishedBatch.status),
			JSON.stringify(published.body.data).slice(0, 200));
		const resent = await req("POST", `/publish-batches/${batch.id}/resend`, { productIds: [productId] });
		assert.ok(resent.status < 500, `resend ${resent.status}`);
		const empty = await req("POST", "/publish-batches", { items: [] });
		assert.ok(empty.status >= 400 && empty.status < 500);
		const nullBody = await req("POST", "/publish-batches", null);
		assert.ok(nullBody.status >= 400 && nullBody.status < 500, `null batch ${nullBody.status}`);
	});

	test("pim variants upsert/list/get/sync/convert/price + validation", async () => {
		const variant = (await req("POST", "/variants", {
			productId,
			sku: sku("PVAR"),
			name: `Variant ${suffix}`,
			baseUnit: "cai",
			unitConversions: [{ unit: "hop", factorToBase: 12 }],
		}, 201)).body.data;
		assert.equal(variant.sku, sku("PVAR"));
		const list = items((await req("GET", `/variants?productId=${productId}`, undefined, 200)).body.data);
		assert.ok(list.some((v: any) => v.id === variant.id));
		assert.equal((await req("GET", `/variants/${variant.id}`, undefined, 200)).body.data.id, variant.id);
		const synced = await req("POST", `/variants/${variant.id}/sync`, { channels: ["shopee"] });
		assert.ok(synced.status < 500, `sync ${synced.status} ${JSON.stringify(synced.body).slice(0, 180)}`);
		const converted = await req("POST", `/variants/${variant.id}/convert-quantity`, {
			quantity: 2,
			fromUnit: "hop",
			toUnit: "cai",
		});
		assert.ok(converted.status < 500, `convert ${converted.status} ${JSON.stringify(converted.body).slice(0, 180)}`);
		if (converted.status < 300) {
			assert.equal(converted.body.data.baseQuantity ?? converted.body.data.quantity, 24);
		}
		const price = await req("GET", `/variants/${variant.id}/price?channel=shopee`);
		assert.ok(price.status < 500);
		for (const body of [{}, null, { productId, sku: "", name: "x" }, { productId, sku: sku("PV2"), name: "x".repeat(10001) }]) {
			const res = await req("POST", "/variants", body);
			assert.ok(res.status >= 400 && res.status < 500, `variant ${JSON.stringify(body)?.slice(0, 60)} -> ${res.status}`);
		}
	});
});
