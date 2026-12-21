/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let lib: typeof import("../../../../frontend/src/lib/mer/pim.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;
const productId = randomUUID();

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/pim.js");
});

describe("product-pim frontend-api", () => {
	test("attribute sets + profile workflow + versions", async () => {
		assert.equal(lib.pimOrgId(), tenant);
		assert.ok(Array.isArray(lib.PUBLISHABLE_FIELDS) && lib.PUBLISHABLE_FIELDS.length > 0);
		const set = await lib.createAttributeSet(tenant, {
			name: `Phones ${suffix}`, category: "phones",
			attributes: [
				{ key: "color", label: "Color", type: "select", required: true, options: ["black", "white"] } as any,
				{ key: "ram", label: "RAM", type: "number", required: false } as any,
			],
		});
		assert.equal(set.attributes.length, 2);
		assert.equal((await lib.getAttributeSet(tenant, set.id)).id, set.id);
		assert.ok((await lib.listAttributeSets(tenant, 1, 20)).items.some((s) => s.id === set.id));
		assert.equal((await lib.updateAttributeSet(tenant, set.id, { name: `Phones2 ${suffix}` })).name, `Phones2 ${suffix}`);
		await assert.rejects(
			() => lib.createAttributeSet(tenant, {
				name: "x",
				attributes: [{ key: "a", label: "A", type: "weird", required: true } as any],
			}),
			(e: any) => e.status === 400,
		);

		const profile = await lib.upsertProfile(tenant, {
			productId, attributeSetId: set.id,
			shortDescription: "Short", longDescription: "Long description",
			attributes: { color: "black" },
			media: [{ kind: "image", url: "https://example.com/a.jpg", alt: "A" } as any],
		});
		assert.equal(profile.status, "draft");
		const upserted = await lib.upsertProfile(tenant, { productId, shortDescription: "Short v2" });
		assert.equal(upserted.id, profile.id, "upsert updates in place");
		assert.equal((await lib.getProfileByProduct(tenant, productId)).id, profile.id);
		assert.equal((await lib.getProfile(tenant, profile.id)).id, profile.id);
		assert.ok((await lib.listProfiles(tenant, { status: "draft" as any }, 1, 20)).items.some((p) => p.id === profile.id));
		assert.equal((await lib.updateProfile(tenant, profile.id, { shortDescription: "Short v3" })).shortDescription, "Short v3");
		await assert.rejects(
			() => lib.updateProfile(tenant, profile.id, { attributes: { color: "purple" } }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		assert.equal((await lib.submitProfile(tenant, profile.id)).status, "in-review");
		assert.equal((await lib.rejectProfile(tenant, profile.id, "needs work")).status, "rejected");
		await assert.rejects(() => lib.reopenProfile(tenant, profile.id), (e: any) => e.status === 409);
		await lib.submitProfile(tenant, profile.id);
		assert.equal((await lib.approveProfile(tenant, profile.id)).status, "approved");
		assert.equal((await lib.reopenProfile(tenant, profile.id)).status, "draft");
		await lib.submitProfile(tenant, profile.id);
		await lib.approveProfile(tenant, profile.id);
		const versions = await lib.listProfileVersions(tenant, profile.id);
		assert.ok(versions.length >= 1);
	});

	test("channel profile, sku mapping, rule sets", async () => {
		const profile = await lib.getProfileByProduct(tenant, productId);
		const channel = await lib.upsertChannelProfile(tenant, profile.id, "shopee", {
			title: `Shopee title ${suffix}`, shortDescription: "Channel short",
		});
		assert.equal(channel.channel, "shopee");
		const effective: any = await lib.getChannelProfile(tenant, profile.id, "shopee");
		assert.equal(effective.effective.title, `Shopee title ${suffix}`);
		const mapping = await lib.setChannelSkuMapping(tenant, {
			productId, channel: "shopee", channelSku: sku("SHOP"), externalSku: sku("PIM"),
		});
		assert.equal(mapping.channelSku, sku("SHOP"));
		const mappings = await lib.listChannelSkuMappings(tenant, { channel: "shopee", productId }, 1, 20);
		assert.ok(mappings.items.some((m) => m.id === mapping.id));
		const ruleSet = await lib.upsertChannelRuleSet(tenant, "shopee", {
			requiredFields: ["title", "media"] as any, minMedia: 1, requiredAttributes: ["color"],
		});
		assert.equal(ruleSet.channel, "shopee");
		assert.equal((await lib.getChannelRuleSet(tenant, "shopee")).channel, "shopee");
		assert.ok((await lib.listChannelRuleSets(tenant)).some((r) => r.channel === "shopee"));
		await assert.rejects(
			() => lib.upsertChannelRuleSet(tenant, "shopee", { requiredFields: ["nonsense"] as any }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
	});

	test("price lists + resolution + delete", async () => {
		const list1 = await lib.createPriceList(tenant, {
			name: `Base ${suffix}`, priority: 1,
			entries: [{ sku: sku("PRICE"), unitPrice: 100000, compareAtPrice: 120000 } as any],
		});
		const list2 = await lib.createPriceList(tenant, {
			name: `Promo ${suffix}`, scope: { channel: "shopee" } as any, priority: 10,
			entries: [{ sku: sku("PRICE"), unitPrice: 80000 } as any],
		});
		const lists = await lib.listPriceLists(tenant, 1, 20);
		assert.ok(lists.items.findIndex((l) => l.id === list2.id) < lists.items.findIndex((l) => l.id === list1.id), "newest first");
		assert.equal((await lib.getPriceList(tenant, list1.id)).id, list1.id);
		assert.equal((await lib.updatePriceList(tenant, list1.id, { priority: 2 })).priority, 2);
		const resolved: any = await lib.resolvePrice(tenant, { sku: sku("PRICE"), channel: "shopee" });
		assert.equal(resolved.unitPrice, 80000);
		await assert.rejects(
			() => lib.resolvePrice(tenant, { sku: sku("NOPE") }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		assert.equal((await lib.deletePriceList(tenant, list2.id)).deleted, true);
		await assert.rejects(() => lib.getPriceList(tenant, list2.id), (e: any) => e.status === 404);
	});

	test("publish preview/batch/publish/resend (mock channel publisher seam)", async () => {
		const item = { productId, sku: sku("PIM"), channel: "shopee" };
		const preview: any = await lib.previewPublish(tenant, [item]);
		assert.ok(Array.isArray(preview.items));
		const batch = await lib.createPublishBatch(tenant, { items: [item] });
		assert.ok(batch.id);
		assert.ok((await lib.listPublishBatches(tenant, 1, 20)).items.some((b) => b.id === batch.id));
		assert.equal((await lib.getPublishBatch(tenant, batch.id)).id, batch.id);
		const published = await lib.publishBatch(tenant, batch.id);
		assert.ok(["published", "partially-published", "previewed"].includes(published.status), published.status);
		const resent = await lib.resendPublishBatch(tenant, batch.id, [productId]);
		assert.ok(resent.id === batch.id);
		await assert.rejects(
			() => lib.createPublishBatch(tenant, { items: [] }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
	});
});
