import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import { PRICE_TOOL_DEFAULT_DATA } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/domain/price-tool-default";
import { DEFAULT_FLEX_PRICING_CONFIG } from "../../apps/web/components/site/price-tool-data";
import { resolveFlexPricingConfig } from "../../apps/web/components/site/mer-platform";

/**
 * MER-010 price-tool seed: seedDefaults (run by the API bootstrap on
 * every start) creates + publishes the price-tool item (slug
 * flex-pricing, vi + en) with exactly the shipped web default config,
 * so /bang-gia reads from the database. Idempotent, and an
 * admin-edited/re-published item is never overwritten.
 */

function service() {
	return new MerPlatformService(new InMemoryMerPlatformStore());
}

test("backend seed default deep-equals the web default config", () => {
	assert.deepEqual(
		PRICE_TOOL_DEFAULT_DATA,
		JSON.parse(JSON.stringify(DEFAULT_FLEX_PRICING_CONFIG)),
	);
});

test("seedDefaults publishes flex-pricing vi+en and public config resolves from DB", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });

	for (const locale of ["vi", "en"] as const) {
		const content = svc.publicContent("mercms", locale);
		const items = content.items["price-tool"];
		assert.equal(items.length, 1, `${locale} price-tool published`);
		assert.equal(items[0]?.slug, "flex-pricing");
		assert.equal(items[0]?.status, "published");
		const resolved = resolveFlexPricingConfig(content as never);
		assert.deepEqual(
			JSON.parse(JSON.stringify(resolved)),
			JSON.parse(JSON.stringify(DEFAULT_FLEX_PRICING_CONFIG)),
		);
	}

	// Idempotent: a second bootstrap seed creates nothing new.
	assert.equal(svc.seedDefaults(org).created, 0);
});

test("admin-edited price-tool is never overwritten by re-seed", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	const items = svc.listItems(org, { kind: "price-tool" } as never) as {
		items?: { id: string; locale: string }[];
	};
	const vi = (items.items ?? []).find((item) => item.locale === "vi");
	assert.ok(vi, "seeded vi item listed for admin");

	svc.updateItem(
		org,
		vi.id,
		{
			data: {
				...PRICE_TOOL_DEFAULT_DATA,
				budgetDefaultMillion: 123,
			},
		} as never,
		{ actorId: "owner-1" },
	);
	svc.seedDefaults(org, { actorId: "mer-platform-bootstrap" });

	const content = svc.publicContent("mercms", "vi");
	const resolved = resolveFlexPricingConfig(content as never);
	assert.equal(resolved.budgetDefaultMillion, 123);
});
