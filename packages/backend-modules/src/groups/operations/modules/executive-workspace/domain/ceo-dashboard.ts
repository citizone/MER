/**
 * CEO dashboard aggregate (executive-workspace): one server-side
 * aggregation over ALL of the tenant's orders in the requested date
 * range — POS sales, website storefront orders, omnichannel imported orders (marketplace/social channels) and B2B orders —
 * never a latest-100/200 sample. Money is integer VND as stored on
 * the order records; ratios/deltas are percentages rounded to 2dp.
 *
 * Formula definitions (binding; the frontend renders these as-is):
 * - grossRevenue      = Σ order.total over every order in range,
 *                       all statuses (completed, cancelled, returned…).
 * - cancelledRevenue  = Σ order.total over cancelled orders.
 * - refundAmount      = Σ refunded amount of returned orders
 *                       (POS return records' refundTotal; a fully
 *                       returned order without return records refunds
 *                       its total; an explicit refundAmount field on
 *                       the order record wins when present).
 * - netRevenue        = grossRevenue − cancelledRevenue − refundAmount.
 * - totalOrders       = count of all orders in range.
 * - cancelledOrders   = count of cancelled orders.
 * - returnedOrders    = count of fully returned orders (a partially
 *                       returned POS order stays an actual order; its
 *                       refund still reduces netRevenue).
 * - actualOrders      = totalOrders − cancelledOrders − returnedOrders.
 * - cancelRefundRate  = (cancelledRevenue + refundAmount) /
 *                       grossRevenue × 100 (0 when gross is 0).
 * - aov               = netRevenue / actualOrders (0 when none).
 * - expenses          = platformFees + affiliateCommission + adsCost
 *                       + shippingCost (COGS excluded; fees are
 *                       recognised on actual + returned orders,
 *                       cancelled orders contribute no fees/COGS).
 * - cogs              = Σ line cost of actual orders (see fee/cost
 *                       sourcing below; partially returned orders
 *                       contribute their full line cost).
 * - grossProfit       = netRevenue − cogs.
 * - previous period   = the same number of days immediately before
 *                       `from`; deltas compare current vs previous
 *                       (percent change; cancelRefundRate delta is in
 *                       percentage points). A zero previous value
 *                       yields 0 when current is also 0, else 100.
 * - Channel/branch filters apply identically to the current and the
 *   previous period. `channel` matches the order's channel key
 *   ("pos", "b2b", or the omnichannel channel name/type/id);
 *   `branchId` matches the order's warehouse/store id.
 * - byChannel/byStore revenue is NET revenue per group (gross −
 *   cancelled − refunds of that group); sharePct is its share of
 *   total netRevenue (0 when net is 0). orders counts actual orders.
 * - timeSeries has one row per calendar day in range (zero-filled):
 *   grossRevenue and total order count of that day.
 *
 * Fee/cost sourcing (honest derivation): the POS/omnichannel/B2B
 * order entities carry no fee or cost columns today, and the catalog
 * carries no cost price. The aggregate therefore reads the optional
 * extension fields when a record carries them (seeded/imported
 * records may): order-level `affiliateCommission`,
 * `platformFees`/`platformFee`, `adsCost`, `shippingCost`/
 * `shippingFee`, `cogs`/`costTotal`, `refundAmount`; line-level
 * `unitCost`/`costPrice`/`cost` (× quantity). Absent fields count as
 * 0 — never invented — and actual-order SKUs without any line cost
 * are counted in actionQueue.skuMissingCost so the gap is visible
 * instead of silently understating COGS.
 */

export interface CeoDashboardQuery {
	/** Inclusive start date, YYYY-MM-DD. */
	from: string;
	/** Inclusive end date, YYYY-MM-DD. */
	to: string;
	channel?: string;
	branchId?: string;
}

export interface CeoDashboard {
	range: { from: string; to: string };
	previousRange: { from: string; to: string };
	filters: {
		channels: string[];
		branches: { id: string; name: string }[];
	};
	kpis: {
		grossRevenue: number;
		grossProfit: number;
		expenses: number;
		netRevenue: number;
		totalOrders: number;
		actualOrders: number;
		cancelledOrders: number;
		returnedOrders: number;
		cancelRefundRate: number;
		aov: number;
		deltas: {
			grossRevenuePct: number;
			grossProfitPct: number;
			expensesPct: number;
			netRevenuePct: number;
			cancelRefundRatePoints: number;
			totalOrdersPct: number;
			actualOrdersPct: number;
			cancelledOrdersPct: number;
		};
	};
	composition: {
		netRevenue: number;
		cancelledRevenue: number;
		refundAmount: number;
	};
	timeSeries: { date: string; grossRevenue: number; orders: number }[];
	byChannel: {
		channel: string;
		revenue: number;
		orders: number;
		sharePct: number;
	}[];
	byStore: {
		store: string;
		revenue: number;
		orders: number;
		sharePct: number;
	}[];
	costStructure: {
		affiliateCommission: number;
		platformFees: number;
		adsCost: number;
		cogs: number;
		shippingCost: number;
	};
	orderSummary: {
		total: number;
		actual: number;
		cancelled: number;
		returned: number;
		aov: number;
	};
	actionQueue: {
		cancelledRevenue: number;
		cancelledOrders: number;
		unsettledOrders: number;
		skuMissingCost: number;
		refundAmount: number;
		adsUnassigned: number;
	};
	ratios: {
		grossProfitOnNetPct: number;
		expensesOnNetPct: number;
		platformFeePct: number;
		cancelRefundRate: number;
		affiliatePct: number;
		cogsPct: number;
	};
}
