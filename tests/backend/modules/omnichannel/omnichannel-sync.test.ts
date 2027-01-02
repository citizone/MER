import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../../../../packages/backend-platform/src/api-standard";
import { CatalogMasterPriceLookup } from "../../../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/catalog-master-price-lookup";
import { InMemoryOmnichannelStore } from "../../../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";
import { OmnichannelService } from "../../../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";

/**
 * OMNI sync guards (Muse 026): stock sync must not truncate, paused
 * channels sell nothing, expired lots never oversell, webhook-style
 * replays stay idempotent, and price sync never writes a malformed
 * master price or accepts an unvalidated tolerance override.
 */

const TENANT = "org-1";
const WAREHOUSE = "wh-1";

function makeService(overrides: Record<string, unknown> = {}) {
	const balances = new Map<string, any>();
	const calls: string[] = [];
	const inventory = {
		getWarehouse: (_t: string, id: string) => ({ id }),
		listBalances: (_t: string, _f: unknown, pageInput: any) => {
			const all = [...balances.values()];
			const start = (pageInput.page - 1) * pageInput.pageSize;
			return {
				items: all.slice(start, start + pageInput.pageSize),
				page: pageInput.page,
				pageSize: pageInput.pageSize,
				total: all.length,
				totalPages: Math.ceil(all.length / pageInput.pageSize),
			};
		},
		getBalance: (_t: string, _w: string, sku: string) =>
			balances.get(sku) ?? { sku, onHand: 0, available: 0, reserved: 0 },
		assertSellable: (_t: string, _w: string, sku: string, qty: number) => {
			const balance = inventory.getBalance(_t, _w, sku);
			if (qty > balance.available - (balance.expired ?? 0)) {
				throw new ApiError("STOCK_EXPIRED", "expired", 409, { sku });
			}
			return balance;
		},
		issueStock: (_t: string, input: any) => {
			calls.push(`issue:${input.sku}:${input.quantity}`);
			const b = balances.get(input.sku);
			if (!b || b.available < input.quantity)
				throw new ApiError("INSUFFICIENT_STOCK", "short", 409);
			b.available -= input.quantity;
			b.onHand -= input.quantity;
		},
		returnStock: (_t: string, input: any) => {
			calls.push(`return:${input.sku}:${input.quantity}`);
			const b = balances.get(input.sku);
			if (b) {
				b.available += input.quantity;
				b.onHand += input.quantity;
			}
		},
		reserveStock: (_t: string, input: any) => {
			calls.push(`reserve:${input.sku}:${input.quantity}`);
			const b = balances.get(input.sku);
			b.available -= input.quantity;
			b.reserved += input.quantity;
		},
		releaseStock: (_t: string, input: any) => {
			calls.push(`release:${input.sku}:${input.quantity}`);
			const b = balances.get(input.sku);
			if (!b || b.reserved < input.quantity)
				throw new ApiError("INVALID_RELEASE", "release", 409);
			b.available += input.quantity;
			b.reserved -= input.quantity;
		},
	};
	const service = new OmnichannelService(new InMemoryOmnichannelStore(), {
		inventory: inventory as never,
		accounting: {
			postSalesRevenue: () => calls.push("revenue"),
		} as never,
		crm: {
			resolveCustomer: (_t: string, id: string) => ({ id }),
			createCustomer: () => {
				calls.push("create-customer");
				return { id: "cust-new" };
			},
			getOrCreateWalkIn: () => ({ id: "walk-in" }),
			recordPurchase: () => calls.push("purchase"),
		} as never,
		...overrides,
	} as never);
	return { service, balances, calls };
}

function seedBalance(
	balances: Map<string, any>,
	sku: string,
	available: number,
	expired = 0,
) {
	balances.set(sku, {
		sku,
		onHand: available,
		available,
		reserved: 0,
		expired,
	});
}

test("availability sync folds every page and paused channel sells 0", () => {
	const { service, balances } = makeService();
	for (let i = 0; i < 250; i += 1)
		seedBalance(balances, `SKU-${i}`, 10);
	const channel = service.createChannel(TENANT, {
		type: "marketplace",
		name: "Shopee",
		warehouseId: WAREHOUSE,
		stockBuffer: 3,
	});
	const rows = service.getChannelAvailability(TENANT, channel.id);
	assert.equal(rows.length, 250, "no SKU dropped past page 1");
	assert.ok(rows.every((row) => row.channelAvailable === 7));

	service.updateChannel(TENANT, channel.id, { active: false });
	const paused = service.getChannelAvailability(TENANT, channel.id);
	assert.ok(paused.every((row) => row.channelAvailable === 0));
});

test("order import replay is idempotent and expired lots fail before side effects", () => {
	const { service, balances, calls } = makeService();
	seedBalance(balances, "SKU-1", 5);
	const channel = service.createChannel(TENANT, {
		type: "marketplace",
		name: "Lazada",
		warehouseId: WAREHOUSE,
		stockBuffer: 1,
	});
	const body = {
		channelId: channel.id,
		externalOrderId: "EXT-1",
		customer: { name: "Buyer" },
		lines: [{ sku: "sku-1", quantity: 2, unitPrice: 100_000, vatRate: 0 }],
	};
	const first = service.importOrder(TENANT, body);
	const replay = service.importOrder(TENANT, body);
	assert.equal(first.duplicated, false);
	assert.equal(replay.duplicated, true);
	assert.equal(replay.order.id, first.order.id);
	assert.equal(balances.get("SKU-1").available, 3, "stock issued once");
	assert.equal(calls.filter((c) => c === "revenue").length, 1);

	// All remaining units expired: reject before creating a customer.
	seedBalance(balances, "SKU-2", 4, 4);
	assert.throws(
		() =>
			service.importOrder(TENANT, {
				channelId: channel.id,
				externalOrderId: "EXT-2",
				customer: { name: "Buyer 2" },
				lines: [
					{ sku: "SKU-2", quantity: 1, unitPrice: 1, vatRate: 0 },
				],
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "STOCK_EXPIRED",
	);
	assert.equal(
		calls.filter((c) => c === "create-customer").length,
		1,
		"no orphan customer for the rejected import",
	);
});

test("pre-order respects channel buffer, inactive channel and expiry", () => {
	const { service, balances } = makeService();
	seedBalance(balances, "SKU-1", 3);
	const channel = service.createChannel(TENANT, {
		type: "social",
		name: "TikTok",
		warehouseId: WAREHOUSE,
		stockBuffer: 2,
	});
	// Only 1 unit above the buffer: a 2-unit channel pre-order waits.
	const waiting = service.createPreOrder(TENANT, {
		customerId: "cust-1",
		channelId: channel.id,
		sku: "SKU-1",
		quantity: 2,
		unitPrice: 100_000,
	});
	assert.equal(waiting.status, "pending");
	assert.equal(balances.get("SKU-1").reserved, 0);

	seedBalance(balances, "SKU-9", 5, 5);
	const expiredOnly = service.createPreOrder(TENANT, {
		customerId: "cust-1",
		warehouseId: WAREHOUSE,
		sku: "SKU-9",
		quantity: 1,
		unitPrice: 100_000,
	});
	assert.equal(expiredOnly.status, "pending", "expired stock not held");

	service.updateChannel(TENANT, channel.id, { active: false });
	assert.throws(
		() =>
			service.createPreOrder(TENANT, {
				customerId: "cust-1",
				channelId: channel.id,
				sku: "SKU-1",
				quantity: 1,
				unitPrice: 100_000,
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "CHANNEL_INACTIVE",
	);
});

test("pickup issue failure restores the hold for retry", () => {
	const { service, balances, calls } = makeService();
	seedBalance(balances, "SKU-1", 2);
	const pre = service.createPreOrder(TENANT, {
		customerId: "cust-1",
		warehouseId: WAREHOUSE,
		sku: "SKU-1",
		quantity: 2,
		unitPrice: 100_000,
	});
	assert.equal(pre.status, "ready-for-pickup");
	// Stock vanishes behind the hold (damage write-off): issue fails.
	balances.get("SKU-1").onHand = 0;
	const originalIssue = balances.get("SKU-1");
	assert.equal(originalIssue.reserved, 2);
	// Simulate issueStock refusing by draining available after release:
	// release adds 2 back, so force failure via expired flag is not in
	// the fake; instead shrink reserved through a second release path.
	// Direct approach: make available negative after release.
	balances.get("SKU-1").available = -2;
	assert.throws(
		() =>
			service.confirmPickup(TENANT, pre.id, {
				pickupCode: pre.pickupCode,
			}),
		(error: unknown) => error instanceof ApiError,
	);
	assert.equal(
		balances.get("SKU-1").reserved,
		2,
		"hold restored after failed pickup",
	);
	assert.ok(calls.includes("reserve:SKU-1:2"));
	assert.equal(service.getPreOrder(TENANT, pre.id).status, "ready-for-pickup");
});

test("price sync validates override, channel and master price", async () => {
	const { service } = makeService({
		masterPrices: {
			resolveMasterPrice: async (_t: string, sku: string) =>
				sku === "SKU-BAD" ? -50 : 100_000,
		},
	});
	const channel = service.createChannel(TENANT, {
		type: "web-storefront",
		name: "Web",
		warehouseId: WAREHOUSE,
	});
	service.setChannelPrice(TENANT, channel.id, {
		sku: "SKU-1",
		price: 90_000,
	});
	service.setChannelPrice(TENANT, channel.id, {
		sku: "SKU-BAD",
		price: 90_000,
	});

	await assert.rejects(
		() =>
			service.runPriceSync(TENANT, {
				policy: { mode: "apply-master", driftThresholdPercent: Number.NaN },
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "INVALID_DRIFT_THRESHOLD",
	);
	await assert.rejects(
		() => service.runPriceSync(TENANT, { channelId: "missing" }),
		(error: unknown) =>
			error instanceof ApiError && error.code === "CHANNEL_NOT_FOUND",
	);

	const run = await service.runPriceSync(TENANT, {
		channelId: channel.id,
		policy: { mode: "apply-master", driftThresholdPercent: 0 },
	});
	assert.equal(run.corrected, 1, "only the valid master price applied");
	const bad = run.entries.find((entry) => entry.sku === "SKU-BAD");
	assert.equal(bad?.status, "no-master-price");
	const prices = service.listChannelPrices(TENANT, {
		channelId: channel.id,
	});
	assert.equal(
		prices.items.find((entry) => entry.sku === "SKU-BAD")?.price,
		90_000,
		"malformed master price never written",
	);
	// Change-log SKU filter is case-insensitive like every other SKU.
	assert.equal(
		service.listPriceChangeLog(TENANT, { sku: " sku-1 " }).total >= 1,
		true,
	);
});

test("master price lookup walks past the first search page", async () => {
	const catalog = {
		list: async (_t: string, _f: unknown, pageInput: any) => {
			const items =
				pageInput.page === 1
					? Array.from({ length: 100 }, (_, i) => ({
							id: `p-${i}`,
							sku: `SKU-1-${i}`,
						}))
					: [{ id: "p-exact", sku: "SKU-1" }];
			return {
				items,
				page: pageInput.page,
				pageSize: 100,
				total: 101,
				totalPages: 2,
			};
		},
		listVariants: async () => [{ sku: "SKU-1", price: 123_000 }],
	};
	const lookup = new CatalogMasterPriceLookup(catalog as never);
	assert.equal(await lookup.resolveMasterPrice(TENANT, " sku-1 "), 123_000);
});
