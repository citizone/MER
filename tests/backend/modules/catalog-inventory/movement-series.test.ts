import assert from "node:assert/strict";
import test from "node:test";
import { CatalogInventoryService } from "../../../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import type { StockMovement } from "../../../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/domain/inventory";

/**
 * Stock in/out/net chart series folded from the movement ledger,
 * bucketed by day/week/month/quarter/year with real zero buckets.
 */

const T = "org-movement-series";
const at = (iso: string) => Date.parse(`${iso}T09:00:00.000Z`);

function movement(partial: Partial<StockMovement>): StockMovement {
	return {
		id: `m-${partial.createdAt}-${partial.quantityDelta}`,
		tenantId: T,
		warehouseId: "wh-1",
		sku: "SKU-1",
		type: "receipt",
		quantityDelta: 0,
		reservedDelta: 0,
		createdAt: at("2026-01-01"),
		...partial,
	};
}

function makeService(): CatalogInventoryService {
	const store = new InMemoryInventoryStore();
	store.appendMovement(
		movement({ createdAt: at("2026-01-05"), quantityDelta: 100 }),
	);
	store.appendMovement(
		movement({
			createdAt: at("2026-01-20"),
			type: "issue",
			quantityDelta: -30,
		}),
	);
	store.appendMovement(
		movement({
			createdAt: at("2026-03-02"),
			warehouseId: "wh-2",
			quantityDelta: 50,
		}),
	);
	store.appendMovement(
		movement({
			createdAt: at("2026-03-03"),
			type: "reserve",
			quantityDelta: 0,
			reservedDelta: 10,
		}),
	);
	return new CatalogInventoryService(store);
}

test("movement series by month: in/out/net/movements with zero-fill", () => {
	const result = makeService().getMovementTimeSeries(T, {
		granularity: "month",
		from: "2026-01-01",
		to: "2026-03-31",
	});
	assert.deepEqual(
		result.categories.map((c) => c.key),
		["2026-01", "2026-02", "2026-03"],
	);
	const byKey = Object.fromEntries(result.series.map((s) => [s.key, s.data]));
	assert.deepEqual(byKey.in, [100, 0, 50]);
	assert.deepEqual(byKey.out, [30, 0, 0]);
	assert.deepEqual(byKey.net, [70, 0, 50]);
	assert.deepEqual(byKey.movements, [2, 0, 2]);
	assert.deepEqual(result.totals, { in: 150, out: 30, net: 120, movements: 4 });
});

test("movement series filters by warehouse and type; year buckets", () => {
	const service = makeService();
	const wh2 = service.getMovementTimeSeries(T, {
		granularity: "year",
		from: "2026-01-01",
		to: "2026-12-31",
		warehouseId: "wh-2",
	});
	assert.deepEqual(
		wh2.categories.map((c) => c.label),
		["2026"],
	);
	assert.equal(wh2.totals.in, 50);
	const issues = service.getMovementTimeSeries(T, {
		granularity: "day",
		from: "2026-01-19",
		to: "2026-01-20",
		type: "issue",
	});
	assert.deepEqual(
		issues.series.find((s) => s.key === "out")?.data,
		[0, 30],
	);
});

test("movement series validation rejects bogus granularity/type/range", () => {
	const service = makeService();
	const bad = (fn: () => unknown) =>
		assert.throws(fn, (error: unknown) => {
			assert.equal((error as { status?: number }).status, 400);
			return true;
		});
	bad(() => service.getMovementTimeSeries(T, { granularity: "hour" }));
	bad(() => service.getMovementTimeSeries(T, { type: "bogus" }));
	bad(() =>
		service.getMovementTimeSeries(T, { from: "2026-02-01", to: "2026-01-01" }),
	);
	bad(() =>
		service.getMovementTimeSeries(T, {
			granularity: "day",
			from: "2020-01-01",
			to: "2026-01-01",
		}),
	);
	bad(() => service.getMovementTimeSeries(T, { from: "2027-02-31" }));
});
