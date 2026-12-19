import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import {
	bootTestApi,
	type TestApi,
	type TestActor,
} from "../../../support/api-harness";
import { assertEnvelope } from "../../../support/route-matrix";
import { buildCeoDashboard } from "../../../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/ceo-dashboard";

// Fabricated orders across POS / omnichannel / B2B. Range
// 2026-12-01..2026-12-07 (7 days); previous 2026-11-24..2026-11-30.
const at = (iso: string) => Date.parse(`${iso}T10:00:00Z`);
const TENANT = "tenant-a";

function fakeDeps() {
	const seenTenants: string[] = [];
	const page =
		(items: unknown[]) =>
		(
			tenantId: string,
			_f: unknown,
			p: { page: number; pageSize: number },
		) => {
			seenTenants.push(tenantId);
			const all = tenantId === TENANT ? items : [];
			return {
				items: all.slice(
					(p.page - 1) * p.pageSize,
					p.page * p.pageSize,
				),
				total: all.length,
			};
		};
	const posOrders = [
		{
			id: "p0",
			status: "completed",
			total: 800_000,
			warehouseId: "wh-1",
			createdAt: at("2026-11-25"),
			lines: [{ sku: "A", quantity: 2, unitCost: 200_000 }],
			platformFees: 10_000,
		},
		{
			id: "p1",
			status: "completed",
			total: 1_000_000,
			warehouseId: "wh-1",
			createdAt: at("2026-12-01"),
			lines: [
				{ sku: "A", quantity: 2, unitCost: 200_000 },
				{ sku: "B", quantity: 1 },
			],
			affiliateCommission: 10_000,
			platformFees: 20_000,
			adsCost: 30_000,
			shippingCost: 15_000,
		},
		{
			id: "p2",
			status: "partially-returned",
			total: 500_000,
			warehouseId: "wh-1",
			createdAt: at("2026-12-02"),
			lines: [{ sku: "A", quantity: 1, unitCost: 200_000 }],
		},
		{
			id: "p3",
			status: "returned",
			total: 400_000,
			warehouseId: "wh-1",
			createdAt: at("2026-12-03"),
			lines: [{ sku: "A", quantity: 1, unitCost: 200_000 }],
		},
	];
	const returns: Record<string, { refundTotal: number }[]> = {
		p2: [{ refundTotal: 100_000 }],
		p3: [{ refundTotal: 400_000 }],
	};
	const omniOrders = [
		{
			id: "o1",
			status: "imported",
			total: 2_000_000,
			warehouseId: "wh-2",
			channelId: "ch-1",
			createdAt: at("2026-12-04"),
			lines: [{ sku: "C", quantity: 1, costPrice: 900_000 }],
			platformFees: 100_000,
			affiliateCommission: 50_000,
			shippingFee: 25_000,
			adsCost: 40_000,
			campaignId: "cmp-1",
		},
		{
			id: "o2",
			status: "cancelled",
			total: 300_000,
			warehouseId: "wh-2",
			channelId: "ch-1",
			createdAt: at("2026-12-05"),
			lines: [{ sku: "C", quantity: 1, costPrice: 900_000 }],
		},
	];
	const b2bOrders = [
		{
			id: "b0",
			status: "paid",
			total: 1_200_000,
			warehouseId: "wh-1",
			createdAt: at("2026-11-28"),
			lines: [{ sku: "D", quantity: 1, unitCost: 500_000 }],
		},
		{
			id: "b1",
			status: "invoiced",
			total: 3_000_000,
			warehouseId: "wh-1",
			createdAt: at("2026-12-06"),
			lines: [{ sku: "D", quantity: 3, unitCost: 500_000 }],
			shippingCost: 60_000,
		},
		{
			id: "b2",
			status: "cancelled",
			total: 700_000,
			warehouseId: "wh-1",
			createdAt: at("2026-12-07"),
			lines: [{ sku: "D", quantity: 1, unitCost: 500_000 }],
		},
	];
	return {
		seenTenants,
		deps: {
			posSales: {
				listOrders: page(posOrders),
				listReturns: (tenantId: string, orderId: string) =>
					tenantId === TENANT ? (returns[orderId] ?? []) : [],
			},
			omnichannel: {
				listOrders: page(omniOrders),
				listChannels: page([
					{
						id: "ch-1",
						name: "Shopee",
						type: "marketplace",
						warehouseId: "wh-2",
					},
				]),
			},
			b2bSales: { listOrders: page(b2bOrders) },
			inventory: {
				listWarehouses: (tenantId: string) =>
					tenantId === TENANT
						? [
								{ id: "wh-1", name: "Store One" },
								{ id: "wh-2", name: "Store Two" },
							]
						: [],
			},
		},
	};
}

const RANGE = { from: "2026-12-01", to: "2026-12-07" };

describe("ceo-dashboard aggregate", { concurrency: false }, () => {
	test("formula reconciliation on fabricated orders", () => {
		const { deps } = fakeDeps();
		const d = buildCeoDashboard(deps as any, TENANT, RANGE);
		assert.deepEqual(d.range, RANGE);
		assert.deepEqual(d.previousRange, {
			from: "2026-11-24",
			to: "2026-11-30",
		});
		// gross 7.9M = net 6.4M + cancelled 1.0M + refunds 0.5M
		assert.equal(d.kpis.grossRevenue, 7_900_000);
		assert.equal(d.kpis.netRevenue, 6_400_000);
		assert.deepEqual(d.composition, {
			netRevenue: 6_400_000,
			cancelledRevenue: 1_000_000,
			refundAmount: 500_000,
		});
		assert.equal(d.kpis.totalOrders, 7);
		assert.equal(d.kpis.actualOrders, 4);
		assert.equal(d.kpis.cancelledOrders, 2);
		assert.equal(d.kpis.returnedOrders, 1);
		assert.equal(d.kpis.aov, 1_600_000);
		assert.equal(d.kpis.cancelRefundRate, 18.99);
		// cogs 3.0M (actual orders only); grossProfit = net - cogs
		assert.equal(d.costStructure.cogs, 3_000_000);
		assert.equal(d.kpis.grossProfit, 3_400_000);
		assert.deepEqual(d.costStructure, {
			affiliateCommission: 60_000,
			platformFees: 120_000,
			adsCost: 70_000,
			cogs: 3_000_000,
			shippingCost: 100_000,
		});
		assert.equal(d.kpis.expenses, 350_000);
		// previous period: gross/net 2.0M, profit 1.1M, expenses 10k, rate 0
		assert.deepEqual(d.kpis.deltas, {
			grossRevenuePct: 295,
			grossProfitPct: 209.09,
			expensesPct: 3400,
			netRevenuePct: 220,
			cancelRefundRatePoints: 18.99,
			totalOrdersPct: 250,
			actualOrdersPct: 100,
			cancelledOrdersPct: 100,
		});
		assert.deepEqual(d.orderSummary, {
			total: 7,
			actual: 4,
			cancelled: 2,
			returned: 1,
			aov: 1_600_000,
		});
		assert.deepEqual(d.actionQueue, {
			cancelledRevenue: 1_000_000,
			cancelledOrders: 2,
			unsettledOrders: 1,
			skuMissingCost: 1,
			refundAmount: 500_000,
			adsUnassigned: 30_000,
		});
		assert.deepEqual(d.ratios, {
			grossProfitOnNetPct: 53.13,
			expensesOnNetPct: 5.47,
			platformFeePct: 1.88,
			cancelRefundRate: 18.99,
			affiliatePct: 0.94,
			cogsPct: 46.88,
		});
		assert.deepEqual(d.byChannel, [
			{ channel: "b2b", revenue: 3_000_000, orders: 1, sharePct: 46.88 },
			{
				channel: "Shopee",
				revenue: 2_000_000,
				orders: 1,
				sharePct: 31.25,
			},
			{ channel: "pos", revenue: 1_400_000, orders: 2, sharePct: 21.88 },
		]);
		assert.deepEqual(d.byStore, [
			{
				store: "Store One",
				revenue: 4_400_000,
				orders: 3,
				sharePct: 68.75,
			},
			{
				store: "Store Two",
				revenue: 2_000_000,
				orders: 1,
				sharePct: 31.25,
			},
		]);
		assert.equal(d.timeSeries.length, 7);
		assert.deepEqual(d.timeSeries[0], {
			date: "2026-12-01",
			grossRevenue: 1_000_000,
			orders: 1,
		});
		assert.deepEqual(d.timeSeries[6], {
			date: "2026-12-07",
			grossRevenue: 700_000,
			orders: 1,
		});
		assert.deepEqual(d.filters.channels, ["b2b", "pos", "Shopee"]);
		assert.deepEqual(d.filters.branches, [
			{ id: "wh-1", name: "Store One" },
			{ id: "wh-2", name: "Store Two" },
		]);
	});

	test("channel and branch filters apply to current and previous period", () => {
		const { deps } = fakeDeps();
		const byChannel = buildCeoDashboard(deps as any, TENANT, {
			...RANGE,
			channel: "Shopee",
		});
		assert.equal(byChannel.kpis.grossRevenue, 2_300_000);
		assert.equal(byChannel.kpis.netRevenue, 2_000_000);
		assert.equal(byChannel.kpis.totalOrders, 2);
		assert.equal(byChannel.kpis.actualOrders, 1);
		assert.equal(byChannel.kpis.deltas.grossRevenuePct, 100); // previous empty
		const byBranch = buildCeoDashboard(deps as any, TENANT, {
			...RANGE,
			branchId: "wh-1",
		});
		assert.equal(byBranch.kpis.grossRevenue, 5_600_000);
		assert.equal(byBranch.kpis.netRevenue, 4_400_000);
		assert.equal(byBranch.kpis.deltas.grossRevenuePct, 180); // prev wh-1 gross 2.0M
		assert.throws(
			() =>
				buildCeoDashboard(deps as any, TENANT, {
					...RANGE,
					channel: "nope",
				}),
			/unknown sales channel/,
		);
	});

	test("website commerce orders join the aggregate", () => {
		const deps = {
			commerceOrders: {
				listOrders: (
					tenantId: string,
					_f: unknown,
					p: { page: number; pageSize: number },
				) => {
					const items =
						tenantId === TENANT
							? [
									{
										id: "w1",
										status: "delivered",
										paymentStatus: "unpaid",
										totals: { grandTotalVnd: 900_000 },
										items: [{ sku: "A", quantity: 1 }],
										refundedAmountVnd: 0,
										createdAt: at("2026-12-02"),
									},
									{
										id: "w2",
										status: "cancelled",
										paymentStatus: "unpaid",
										totals: { grandTotalVnd: 100_000 },
										items: [],
										refundedAmountVnd: 0,
										createdAt: at("2026-12-03"),
									},
								]
							: [];
					return {
						items: items.slice(
							(p.page - 1) * p.pageSize,
							p.page * p.pageSize,
						),
						total: items.length,
					};
				},
			},
		};
		const d = buildCeoDashboard(deps as any, TENANT, RANGE);
		assert.equal(d.kpis.grossRevenue, 1_000_000);
		assert.equal(d.kpis.netRevenue, 900_000);
		assert.equal(d.actionQueue.unsettledOrders, 1);
		assert.deepEqual(d.byChannel, [
			{ channel: "website", revenue: 900_000, orders: 1, sharePct: 100 },
		]);
		const filtered = buildCeoDashboard(deps as any, TENANT, {
			...RANGE,
			channel: "website",
		});
		assert.equal(filtered.kpis.totalOrders, 2);
	});

	test("tenant isolation and empty tenant yield zeros", () => {
		const { deps, seenTenants } = fakeDeps();
		const other = buildCeoDashboard(deps as any, "tenant-b", RANGE);
		assert.equal(other.kpis.grossRevenue, 0);
		assert.equal(other.kpis.aov, 0);
		assert.deepEqual(other.byChannel, []);
		assert.deepEqual(other.byStore, []);
		assert.deepEqual(other.filters, { channels: [], branches: [] });
		assert.ok(seenTenants.every((t) => t === "tenant-b"));
		const empty = buildCeoDashboard({}, TENANT, RANGE);
		assert.equal(empty.kpis.netRevenue, 0);
		assert.equal(empty.timeSeries.length, 7);
		assert.ok(
			empty.timeSeries.every(
				(r) => r.grossRevenue === 0 && r.orders === 0,
			),
		);
	});

	test("invalid ranges are 400", () => {
		const { deps } = fakeDeps();
		for (const query of [
			{ from: "2026-12-07", to: "2026-12-01" },
			{ from: "2026-02-30", to: "2026-03-01" },
			{ from: "01/12/2026", to: "2026-12-07" },
			{ from: "2025-01-01", to: "2026-12-31" },
			{ from: "", to: "2026-12-07" },
			{ from: "2026-12-01", to: undefined as any },
		]) {
			assert.throws(
				() => buildCeoDashboard(deps as any, TENANT, query),
				(e: any) => e.status === 400 || e.statusCode === 400,
				JSON.stringify(query),
			);
		}
	});

	describe("http", { concurrency: false }, () => {
		let api: TestApi;
		let tenant: string;
		let owner: TestActor;
		let staff: TestActor;
		let other: TestActor;
		before(async () => {
			api = await bootTestApi();
			tenant = api.newTenant();
			owner = await api.createActor(tenant, "owner");
			staff = await api.createActor(tenant, "staff");
			other = await api.createActor(api.newTenant(), "owner");
		});
		after(async () => {
			await api.close();
		});
		const path = (t = tenant) =>
			`/orgs/${t}/executive/ceo-dashboard?from=2026-12-01&to=2026-12-07`;

		test("owner reads empty-tenant zeros; permission + tenant guard enforced", async () => {
			const ok = await api.request("GET", path(), { token: owner.token });
			assert.equal(ok.status, 200);
			assert.equal(ok.body.data.kpis.grossRevenue, 0);
			assert.equal(ok.body.data.kpis.netRevenue, 0);
			assert.deepEqual(ok.body.data.byChannel, []);
			assert.deepEqual(ok.body.data.filters, {
				channels: [],
				branches: [],
			});
			assert.equal(ok.body.data.timeSeries.length, 7);
			assert.equal(
				(await api.request("GET", path(), { token: staff.token }))
					.status,
				403,
			);
			assert.equal(
				(await api.request("GET", path(), { token: other.token }))
					.status,
				403,
			);
			assert.equal((await api.request("GET", path())).status, 401);
		});

		test("invalid range over http is 400 envelope", async () => {
			for (const q of [
				"from=2026-12-07&to=2026-12-01",
				"from=bad&to=2026-12-01",
				"from=2025-01-01&to=2026-12-31",
				"",
			]) {
				const r = await api.request(
					"GET",
					`/orgs/${tenant}/executive/ceo-dashboard?${q}`,
					{ token: owner.token },
				);
				assert.equal(r.status, 400, q);
				assertEnvelope(r.body, "invalid range");
			}
		});
	});
});
