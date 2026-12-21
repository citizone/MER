import { ApiError } from "@mer/backend-platform";
import type { CeoDashboard, CeoDashboardQuery } from "../domain/ceo-dashboard";

/**
 * CEO dashboard aggregation (see domain/ceo-dashboard.ts for the
 * binding formula definitions). Reads every order of the tenant from
 * the owning modules' services — paging through listOrders until the
 * reported total is exhausted, so the aggregate covers ALL records
 * in range, not a latest-100/200 sample — and folds them in memory.
 * Tenant isolation is structural: every read is scoped by tenantId
 * (the HTTP guard additionally binds :orgId to the session tenant).
 *
 * Source mapping:
 * - POS orders        → channel "pos", store = warehouseId;
 *                       status returned = returned order,
 *                       partially-returned = actual order whose
 *                       refund (POS return records) reduces net.
 * - Omnichannel       → channel = sales-channel name (fallback type,
 *   imported orders     then channelId), store = warehouseId;
 *                       status "imported" is an actual order.
 * - B2B orders        → channel "b2b", store = warehouseId;
 *                       status cancelled = cancelled order;
 *                       confirmed/delivered/invoiced not yet paid
 *                       count as unsettled in the action queue.
 * Any record may additionally carry a cancelled/returned status or
 * the optional fee/cost extension fields documented in the domain
 * file; both are honoured generically so seeded/imported records
 * aggregate consistently.
 */

interface Page<T> {
	items: T[];
	total: number;
}

type AnyRecord = Record<string, unknown>;

export interface CeoDashboardDeps {
	posSales?: {
		listOrders(
			tenantId: string,
			filter: Record<string, unknown>,
			page: { page: number; pageSize: number },
		): Page<unknown>;
		listReturns(tenantId: string, orderId: string): unknown[];
	};
	omnichannel?: {
		listOrders(
			tenantId: string,
			filter: Record<string, unknown>,
			page: { page: number; pageSize: number },
		): Page<unknown>;
		listChannels(
			tenantId: string,
			filter: Record<string, unknown>,
			page: { page: number; pageSize: number },
		): Page<unknown>;
	};
	b2bSales?: {
		listOrders(
			tenantId: string,
			filter: Record<string, unknown>,
			page: { page: number; pageSize: number },
		): Page<unknown>;
	};
	/** Website storefront orders (commerce-orders) → channel "website". */
	commerceOrders?: {
		listOrders(
			tenantId: string,
			filter: Record<string, unknown>,
			page: { page: number; pageSize: number },
		): Page<unknown>;
	};
	inventory?: {
		listWarehouses(
			tenantId: string,
		): { id: string; name: string; code?: string }[];
	};
}

const DAY_MS = 86_400_000;
const MAX_RANGE_DAYS = 366;
const PAGE_SIZE = 200;

interface NormalizedOrder {
	createdAt: number;
	total: number;
	channel: string;
	channelKeys: string[];
	storeId: string;
	kind: "actual" | "cancelled" | "returned";
	refundAmount: number;
	affiliateCommission: number;
	platformFees: number;
	adsCost: number;
	shippingCost: number;
	cogs: number;
	skusMissingCost: string[];
	unsettled: boolean;
	adsUnassigned: boolean;
}

function num(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function firstNum(record: AnyRecord, keys: string[]): number | undefined {
	for (const key of keys) {
		const value = record[key];
		if (typeof value === "number" && Number.isFinite(value)) return value;
	}
	return undefined;
}

function str(value: unknown): string {
	return typeof value === "string" ? value : "";
}

/** Page through a listOrders-style service until ALL records are read. */
function readAll<T>(
	read: (page: { page: number; pageSize: number }) => Page<T>,
): T[] {
	const out: T[] = [];
	for (let page = 1; ; page += 1) {
		const result = read({ page, pageSize: PAGE_SIZE });
		out.push(...result.items);
		if (result.items.length === 0 || out.length >= result.total) break;
	}
	return out;
}

function parseDate(value: string | undefined, field: string): number {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		throw new ApiError(
			"INVALID_DATE_RANGE",
			`${field} must be a YYYY-MM-DD date`,
			400,
		);
	}
	const [year, month, day] = value.split("-").map(Number);
	const ms = Date.UTC(year!, month! - 1, day!);
	const check = new Date(ms);
	if (
		check.getUTCFullYear() !== year ||
		check.getUTCMonth() !== month! - 1 ||
		check.getUTCDate() !== day
	) {
		throw new ApiError(
			"INVALID_DATE_RANGE",
			`${field} must be a real calendar date`,
			400,
		);
	}
	return ms;
}

function isoDate(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

function round2(value: number): number {
	return Math.round(value * 100) / 100;
}

function pct(part: number, whole: number): number {
	return whole === 0 ? 0 : round2((part / whole) * 100);
}

function deltaPct(current: number, previous: number): number {
	if (previous === 0) return current === 0 ? 0 : 100;
	return round2(((current - previous) / Math.abs(previous)) * 100);
}

function lineCost(order: AnyRecord): { cogs: number; missing: string[] } {
	const explicit = firstNum(order, ["cogs", "costTotal", "totalCost"]);
	const lines = Array.isArray(order.lines) ? order.lines : [];
	let cogs = 0;
	const missing: string[] = [];
	for (const rawLine of lines) {
		const line = (rawLine ?? {}) as AnyRecord;
		const unitCost = firstNum(line, ["unitCost", "costPrice", "cost"]);
		if (unitCost === undefined) {
			const sku = str(line.sku);
			if (sku) missing.push(sku);
		} else {
			cogs += unitCost * num(line.quantity);
		}
	}
	// An explicit order-level COGS wins over the line fold.
	return {
		cogs: explicit ?? cogs,
		missing: explicit === undefined ? missing : [],
	};
}

function normalize(
	order: AnyRecord,
	channel: string,
	channelKeys: string[],
	refundOverride?: number,
): NormalizedOrder {
	const status = str(order.status).toLowerCase();
	const kind: NormalizedOrder["kind"] =
		status === "cancelled" || status === "canceled"
			? "cancelled"
			: status === "returned" || status === "refunded"
				? "returned"
				: "actual";
	const total = num(order.total);
	const explicitRefund = firstNum(order, ["refundAmount", "refundTotal"]);
	const refundAmount =
		explicitRefund ?? refundOverride ?? (kind === "returned" ? total : 0);
	const { cogs, missing } = lineCost(order);
	const adsCost = firstNum(order, ["adsCost", "adCost"]) ?? 0;
	return {
		createdAt: num(order.createdAt),
		total,
		channel,
		channelKeys,
		storeId:
			str(order.warehouseId) || str(order.storeId) || str(order.branchId),
		kind,
		refundAmount,
		affiliateCommission:
			firstNum(order, ["affiliateCommission", "affiliateFee"]) ?? 0,
		platformFees: firstNum(order, ["platformFees", "platformFee"]) ?? 0,
		adsCost,
		shippingCost: firstNum(order, ["shippingCost", "shippingFee"]) ?? 0,
		cogs,
		skusMissingCost: missing,
		// B2B orders not yet paid (confirmed → invoiced/partially-paid)
		// and any record explicitly flagged unsettled.
		unsettled:
			kind === "actual" &&
			(order.settled === false ||
				(channel === "website" &&
					["unpaid", "partially-paid"].includes(
						str(order.paymentStatus).toLowerCase(),
					)) ||
				(channel === "b2b" &&
					[
						"confirmed",
						"delivered",
						"invoiced",
						"partially-paid",
					].includes(status))),
		// Ads spend booked on an order with no campaign attribution.
		adsUnassigned:
			adsCost > 0 &&
			!str(order.adsCampaignId) &&
			!str(order.campaignId) &&
			!str(order.adCampaignId),
	};
}

interface PeriodTotals {
	grossRevenue: number;
	cancelledRevenue: number;
	refundAmount: number;
	netRevenue: number;
	totalOrders: number;
	actualOrders: number;
	cancelledOrders: number;
	returnedOrders: number;
	affiliateCommission: number;
	platformFees: number;
	adsCost: number;
	shippingCost: number;
	cogs: number;
	expenses: number;
	grossProfit: number;
	cancelRefundRate: number;
	aov: number;
}

function totals(orders: NormalizedOrder[]): PeriodTotals {
	const t: PeriodTotals = {
		grossRevenue: 0,
		cancelledRevenue: 0,
		refundAmount: 0,
		netRevenue: 0,
		totalOrders: orders.length,
		actualOrders: 0,
		cancelledOrders: 0,
		returnedOrders: 0,
		affiliateCommission: 0,
		platformFees: 0,
		adsCost: 0,
		shippingCost: 0,
		cogs: 0,
		expenses: 0,
		grossProfit: 0,
		cancelRefundRate: 0,
		aov: 0,
	};
	for (const order of orders) {
		t.grossRevenue += order.total;
		if (order.kind === "cancelled") {
			t.cancelledOrders += 1;
			t.cancelledRevenue += order.total;
			continue;
		}
		if (order.kind === "returned") t.returnedOrders += 1;
		else t.actualOrders += 1;
		t.refundAmount += order.refundAmount;
		// Fees/COGS are recognised on orders that actually traded
		// (actual + returned); cancelled orders contribute neither.
		t.affiliateCommission += order.affiliateCommission;
		t.platformFees += order.platformFees;
		t.adsCost += order.adsCost;
		t.shippingCost += order.shippingCost;
		if (order.kind === "actual") t.cogs += order.cogs;
	}
	t.netRevenue = t.grossRevenue - t.cancelledRevenue - t.refundAmount;
	t.expenses =
		t.platformFees + t.affiliateCommission + t.adsCost + t.shippingCost;
	t.grossProfit = t.netRevenue - t.cogs;
	t.cancelRefundRate = pct(
		t.cancelledRevenue + t.refundAmount,
		t.grossRevenue,
	);
	t.aov = t.actualOrders === 0 ? 0 : round2(t.netRevenue / t.actualOrders);
	return t;
}

export function buildCeoDashboard(
	deps: CeoDashboardDeps,
	tenantId: string,
	query: CeoDashboardQuery,
): CeoDashboard {
	const fromMs = parseDate(query.from, "from");
	const toMs = parseDate(query.to, "to");
	if (fromMs > toMs) {
		throw new ApiError(
			"INVALID_DATE_RANGE",
			"from must not be after to",
			400,
		);
	}
	const days = Math.round((toMs - fromMs) / DAY_MS) + 1;
	if (days > MAX_RANGE_DAYS) {
		throw new ApiError(
			"INVALID_DATE_RANGE",
			`date range must not exceed ${MAX_RANGE_DAYS} days`,
			400,
		);
	}
	const rangeStart = fromMs;
	const rangeEnd = toMs + DAY_MS; // exclusive
	const prevStart = fromMs - days * DAY_MS;
	const prevEnd = fromMs; // exclusive

	// ── Collect every order of the tenant from the owning modules ──
	const orders: NormalizedOrder[] = [];
	const channelNames = new Set<string>();

	if (deps.posSales) {
		const pos = deps.posSales;
		for (const raw of readAll((page) =>
			pos.listOrders(tenantId, {}, page),
		)) {
			const order = raw as AnyRecord;
			const status = str(order.status).toLowerCase();
			let refund: number | undefined;
			if (status === "returned" || status === "partially-returned") {
				const returns = pos.listReturns(
					tenantId,
					str(order.id),
				) as AnyRecord[];
				if (returns.length > 0) {
					refund = returns.reduce(
						(sum, r) => sum + num(r.refundTotal),
						0,
					);
				}
			}
			orders.push(normalize(order, "pos", ["pos"], refund));
			channelNames.add("pos");
		}
	}

	if (deps.omnichannel) {
		const omni = deps.omnichannel;
		const channels = readAll((page) =>
			omni.listChannels(tenantId, {}, page),
		) as AnyRecord[];
		const byId = new Map(channels.map((c) => [str(c.id), c]));
		for (const channel of channels) {
			const name = str(channel.name) || str(channel.type);
			if (name) channelNames.add(name);
		}
		for (const raw of readAll((page) =>
			omni.listOrders(tenantId, {}, page),
		)) {
			const order = raw as AnyRecord;
			const channel = byId.get(str(order.channelId));
			const name =
				str(channel?.name) ||
				str(order.channel) ||
				str(channel?.type) ||
				str(order.channelId) ||
				"omnichannel";
			const keys = [
				name,
				str(channel?.type),
				str(order.channelId),
				str(order.channel),
			].filter(Boolean);
			orders.push(normalize(order, name, keys));
			channelNames.add(name);
		}
	}

	if (deps.b2bSales) {
		const b2b = deps.b2bSales;
		for (const raw of readAll((page) =>
			b2b.listOrders(tenantId, {}, page),
		)) {
			const order = raw as AnyRecord;
			orders.push(normalize(order, "b2b", ["b2b"]));
			channelNames.add("b2b");
		}
	}

	if (deps.commerceOrders) {
		const commerce = deps.commerceOrders;
		for (const raw of readAll((page) =>
			commerce.listOrders(tenantId, {}, page),
		)) {
			const order = raw as AnyRecord;
			const totalsRec = (order.totals ?? {}) as AnyRecord;
			orders.push(
				normalize(
					{
						...order,
						total:
							firstNum(order, ["total"]) ??
							num(totalsRec.grandTotalVnd),
						lines: Array.isArray(order.items) ? order.items : order.lines,
						refundAmount:
							firstNum(order, ["refundAmount", "refundTotal"]) ??
							num(order.refundedAmountVnd),
					},
					"website",
					["website", "web"],
				),
			);
			channelNames.add("website");
		}
	}

	const warehouses = deps.inventory?.listWarehouses(tenantId) ?? [];
	const warehouseName = new Map(
		warehouses.map((w) => [w.id, w.name || w.code || w.id]),
	);
	const branchIds = new Set<string>(warehouses.map((w) => w.id));
	for (const order of orders) {
		if (order.storeId) branchIds.add(order.storeId);
	}

	// ── Filters apply identically to current and previous period ───
	const channelFilter = query.channel?.trim() || undefined;
	// A known channel vocabulary is valid even when the tenant has no
	// orders on it yet (empty dashboard, not a 400); only truly
	// unknown channel names are rejected.
	const KNOWN_CHANNELS = new Set([
		"pos", "b2b", "website", "web", "omnichannel", "marketplace",
		"shopee", "tiktok", "tiktok-shop", "lazada", "facebook", "social",
	]);
	if (
		channelFilter !== undefined &&
		!KNOWN_CHANNELS.has(channelFilter.toLowerCase()) &&
		!orders.some((o) => o.channelKeys.includes(channelFilter)) &&
		!channelNames.has(channelFilter)
	) {
		throw new ApiError(
			"INVALID_CHANNEL",
			`unknown sales channel: ${channelFilter}`,
			400,
		);
	}
	const branchFilter = query.branchId?.trim() || undefined;
	const matches = (order: NormalizedOrder): boolean =>
		(channelFilter === undefined ||
			order.channelKeys.includes(channelFilter)) &&
		(branchFilter === undefined || order.storeId === branchFilter);
	const current = orders.filter(
		(o) =>
			o.createdAt >= rangeStart && o.createdAt < rangeEnd && matches(o),
	);
	const previous = orders.filter(
		(o) => o.createdAt >= prevStart && o.createdAt < prevEnd && matches(o),
	);
	const cur = totals(current);
	const prev = totals(previous);

	// ── Breakdowns (net revenue per group) ─────────────────────────
	const group = (
		pick: (order: NormalizedOrder) => string,
	): { key: string; revenue: number; orders: number; sharePct: number }[] => {
		const rows = new Map<string, { revenue: number; orders: number }>();
		for (const order of current) {
			const key = pick(order);
			if (!key) continue;
			const row = rows.get(key) ?? { revenue: 0, orders: 0 };
			row.revenue +=
				order.total -
				(order.kind === "cancelled" ? order.total : order.refundAmount);
			if (order.kind === "actual") row.orders += 1;
			rows.set(key, row);
		}
		return [...rows.entries()]
			.map(([key, row]) => ({
				key,
				revenue: row.revenue,
				orders: row.orders,
				sharePct: pct(row.revenue, cur.netRevenue),
			}))
			.sort(
				(a, b) => b.revenue - a.revenue || a.key.localeCompare(b.key),
			);
	};

	const timeSeries = Array.from({ length: days }, (_, i) => ({
		date: isoDate(fromMs + i * DAY_MS),
		grossRevenue: 0,
		orders: 0,
	}));
	for (const order of current) {
		const index = Math.floor((order.createdAt - rangeStart) / DAY_MS);
		const row = timeSeries[index];
		if (row) {
			row.grossRevenue += order.total;
			row.orders += 1;
		}
	}

	const skuMissingCost = new Set<string>();
	let unsettledOrders = 0;
	let adsUnassigned = 0;
	for (const order of current) {
		if (order.kind === "actual") {
			for (const sku of order.skusMissingCost) skuMissingCost.add(sku);
		}
		if (order.unsettled) unsettledOrders += 1;
		if (order.adsUnassigned) adsUnassigned += order.adsCost;
	}

	return {
		range: { from: query.from, to: query.to },
		previousRange: {
			from: isoDate(prevStart),
			to: isoDate(prevEnd - DAY_MS),
		},
		filters: {
			channels: [...channelNames].sort((a, b) => a.localeCompare(b)),
			branches: [...branchIds]
				.sort((a, b) => a.localeCompare(b))
				.map((id) => ({ id, name: warehouseName.get(id) ?? id })),
		},
		kpis: {
			grossRevenue: cur.grossRevenue,
			grossProfit: cur.grossProfit,
			expenses: cur.expenses,
			netRevenue: cur.netRevenue,
			totalOrders: cur.totalOrders,
			actualOrders: cur.actualOrders,
			cancelledOrders: cur.cancelledOrders,
			returnedOrders: cur.returnedOrders,
			cancelRefundRate: cur.cancelRefundRate,
			aov: cur.aov,
			deltas: {
				grossRevenuePct: deltaPct(cur.grossRevenue, prev.grossRevenue),
				grossProfitPct: deltaPct(cur.grossProfit, prev.grossProfit),
				expensesPct: deltaPct(cur.expenses, prev.expenses),
				netRevenuePct: deltaPct(cur.netRevenue, prev.netRevenue),
				cancelRefundRatePoints: round2(
					cur.cancelRefundRate - prev.cancelRefundRate,
				),
				totalOrdersPct: deltaPct(cur.totalOrders, prev.totalOrders),
				actualOrdersPct: deltaPct(cur.actualOrders, prev.actualOrders),
				cancelledOrdersPct: deltaPct(
					cur.cancelledOrders,
					prev.cancelledOrders,
				),
			},
		},
		composition: {
			netRevenue: cur.netRevenue,
			cancelledRevenue: cur.cancelledRevenue,
			refundAmount: cur.refundAmount,
		},
		timeSeries,
		byChannel: group((o) => o.channel).map((row) => ({
			channel: row.key,
			revenue: row.revenue,
			orders: row.orders,
			sharePct: row.sharePct,
		})),
		byStore: group((o) => o.storeId).map((row) => ({
			store: warehouseName.get(row.key) ?? row.key,
			revenue: row.revenue,
			orders: row.orders,
			sharePct: row.sharePct,
		})),
		costStructure: {
			affiliateCommission: cur.affiliateCommission,
			platformFees: cur.platformFees,
			adsCost: cur.adsCost,
			cogs: cur.cogs,
			shippingCost: cur.shippingCost,
		},
		orderSummary: {
			total: cur.totalOrders,
			actual: cur.actualOrders,
			cancelled: cur.cancelledOrders,
			returned: cur.returnedOrders,
			aov: cur.aov,
		},
		actionQueue: {
			cancelledRevenue: cur.cancelledRevenue,
			cancelledOrders: cur.cancelledOrders,
			unsettledOrders,
			skuMissingCost: skuMissingCost.size,
			refundAmount: cur.refundAmount,
			adsUnassigned,
		},
		ratios: {
			grossProfitOnNetPct: pct(cur.grossProfit, cur.netRevenue),
			expensesOnNetPct: pct(cur.expenses, cur.netRevenue),
			platformFeePct: pct(cur.platformFees, cur.netRevenue),
			cancelRefundRate: cur.cancelRefundRate,
			affiliatePct: pct(cur.affiliateCommission, cur.netRevenue),
			cogsPct: pct(cur.cogs, cur.netRevenue),
		},
	};
}
