import assert from "node:assert/strict";
import test from "node:test";
import { InMemoryMerPlatformStore } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store";
import { MerPlatformService } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service";
import { resolveFlexPricingConfig } from "../../apps/web/components/site/mer-platform";
import {
	API_ROUTE_COUNT,
	MODULE_COUNT,
	MODULE_ROUTE_COUNT,
} from "../../apps/web/components/site/platform-stats";
import { PRODUCTS } from "../../apps/web/components/site/products";

const ORG = "11111111-1111-4111-8111-111111111111";

test("wave3: platform stats derive from PRODUCTS, no hand-typed totals", () => {
	assert.equal(MODULE_COUNT, PRODUCTS.length);
	assert.equal(
		MODULE_ROUTE_COUNT,
		PRODUCTS.reduce((sum, product) => sum + product.routes, 0),
	);
	assert.equal(API_ROUTE_COUNT, MODULE_ROUTE_COUNT + 1);
	const platformCore = PRODUCTS.find((p) => p.slug === "platform-core");
	assert.equal(platformCore?.routes, 34);
});

test("wave3: price-tool item publishes flex pricing to public content", () => {
	const service = new MerPlatformService(new InMemoryMerPlatformStore());
	service.seedDefaults(ORG);
	// seedDefaults already publishes the price-tool (010 work 002);
	// edit that item instead of creating a duplicate slug.
	const seeded = service
		.listItems(ORG, { kind: "price-tool", locale: "vi" })
		.items.find((row) => row.slug === "flex-pricing");
	assert.ok(seeded, "seeded price-tool exists");
	const item = service.updateItem(ORG, seeded.id, {
		kind: "price-tool",
		slug: "flex-pricing",
		locale: "vi",
		title: "Bảng giá linh hoạt",
		data: {
			version: 2,
			budgetDefaultMillion: 80,
			budgetPresetsMillion: [10, 50, 100],
			types: [
				{
					id: "ecom",
					icon: "cart",
					name: { vi: "TMĐT", en: "E-commerce" },
					desc: { vi: "Bán hàng", en: "Selling" },
					budget: [20, 150],
					weeks: [4, 12],
					recommended: ["payment"],
					core: { vi: "Giỏ hàng", en: "Cart" },
				},
			],
		},
	} as never);
	if (item.status !== "published")
		service.transitionItem(ORG, item.id, "published");
	const content = service.publicContent("mercms", "vi");
	const config = resolveFlexPricingConfig(content as never);
	assert.equal(config.version, 2);
	assert.equal(config.budgetDefaultMillion, 80);
	assert.deepEqual(config.budgetPresetsMillion, [10, 50, 100]);
	assert.equal(config.types[0]?.budget[0], 20);
	// Untouched fields keep built-in defaults.
	assert.ok(config.features.length > 0);
	assert.ok(config.runningCosts.length > 0);
});

test("wave3: price-tool item rejects scripts and unknown fields", () => {
	const service = new MerPlatformService(new InMemoryMerPlatformStore());
	assert.throws(
		() =>
			service.createItem(ORG, {
				kind: "price-tool",
				slug: "flex-pricing",
				locale: "vi",
				title: "x",
				data: { types: [{ name: "<script>alert(1)</script>" }] },
			} as never),
		/without scripts|INVALID/,
	);
	assert.throws(
		() =>
			service.createItem(ORG, {
				kind: "price-tool",
				slug: "flex-pricing",
				locale: "vi",
				title: "x",
				data: { secretKey: "nope" },
			} as never),
		/not a price-tool field|UNKNOWN/,
	);
});

test("wave3: missing price-tool content falls back to defaults", () => {
	const config = resolveFlexPricingConfig(null);
	assert.equal(config.budgetDefaultMillion, 50);
	assert.ok(config.types.length > 0);
});
