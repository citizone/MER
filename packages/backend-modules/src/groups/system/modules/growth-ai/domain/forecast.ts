/**
 * Demand forecasting & stock movement optimisation (GRW-01, GRW-07).
 *
 * GRW-01 method, documented and deterministic — no randomness and no
 * external model: for each (warehouse, SKU) the baseline is the mean
 * daily sales velocity over the trailing window (read from POS orders
 * through the POS service); each forecast day scales the baseline by
 * that weekday's seasonality factor (the weekday's own mean divided
 * by the overall mean, 1 when the weekday has no history) and by the
 * uplift of any tenant seasonal event covering the date (Tết,
 * holidays, payday windows — see domain/growth-ai.ts). Confidence
 * reflects history density: how much of the window actually carried
 * sales for the SKU.
 *
 * Every run also backtests itself when history allows (GRW-NC04):
 * the last days of the window are forecast from the earlier part and
 * compared with what really sold; the run stores the MAPE and
 * whether it passes the module threshold, so forecast quality is
 * measured on the tenant's own data, not asserted.
 */

export interface ForecastDayQuantity {
	/** UTC date, YYYY-MM-DD. */
	date: string;
	quantity: number;
}

export interface SkuForecast {
	sku: string;
	warehouseId: string;
	/** Mean units sold per day over the analysis window. */
	baselineDailySales: number;
	days: ForecastDayQuantity[];
	/** Sum of the forecast days, units. */
	totalForecast: number;
	/** Live available stock at run time (inventory service). */
	available: number;
	/** available / baselineDailySales (null = no sales in window). */
	daysOfCover: number | null;
	/** Supplier lead time in days (purchasing history, default 7). */
	leadTimeDays: number;
	/** Last known supplier for the SKU, when purchasing history exists. */
	supplierId?: string;
	/** Last known unit cost for the SKU (VND), from purchasing history. */
	lastUnitCost?: number;
	/**
	 * Units to order so cover survives the horizon plus one lead
	 * time: ceil(totalForecast + leadTime demand − available),
	 * floored at 0.
	 */
	suggestedOrderQuantity: number;
	/** 0..1, from history density over the window. */
	confidence: number;
	/** Human-readable factors behind the numbers (for the approver). */
	explanation: string[];
}

export interface ForecastBacktest {
	/** Days of history held out and re-forecast for the check. */
	holdoutDays: number;
	/** Mean absolute percentage error across SKUs, 0..1+. */
	mape: number;
	/** Module acceptance threshold for MAPE (GRW-NC04). */
	threshold: number;
	passed: boolean;
}

/** One demand forecast run (GRW-01). */
export interface DemandForecastRun {
	id: string;
	tenantId: string;
	windowDays: number;
	horizonDays: number;
	method: string;
	skus: SkuForecast[];
	/** SKUs whose cover ends inside the horizon. */
	stockRisks: { sku: string; warehouseId: string; daysOfCover: number }[];
	backtest?: ForecastBacktest;
	createdBy?: string;
	createdAt: number;
}

/** MAPE at or below this passes the module accuracy gate (GRW-NC04). */
export const FORECAST_MAPE_THRESHOLD = 0.35;

/**
 * A proposed inter-branch stock transfer (GRW-07): move surplus from
 * a warehouse whose cover is long to one whose cover ends before the
 * lead time, when the avoided purchase beats the transfer cost. The
 * proposal becomes a pending action; the warehouse host executes the
 * physical move after approval.
 */
export interface TransferRecommendation {
	id: string;
	tenantId: string;
	sku: string;
	fromWarehouseId: string;
	toWarehouseId: string;
	quantity: number;
	/** Cover at the source after the move, days. */
	sourceCoverAfterDays: number;
	/** Cover at the destination after the move, days. */
	targetCoverAfterDays: number;
	/** Avoided purchase cost minus transfer cost, integer VND. */
	estimatedSaving: number;
	/** Pending action carrying this recommendation, once drafted. */
	actionId?: string;
	createdAt: number;
}

export interface RouteStopInput {
	id: string;
	zone: string;
	/** Load of the stop, same unit as the vehicle capacity. */
	weight?: number;
}

export interface RouteLeg {
	fromStopId: string;
	toStopId: string;
	km: number;
	minutes: number;
}

/**
 * A deterministic delivery route plan (GRW-07): nearest-neighbour
 * ordering over the tenant-supplied zone distance matrix (the
 * tenant's real distance/cost data), compared against the order the
 * stops were submitted in so the saving is explicit.
 */
export interface RoutePlan {
	id: string;
	tenantId: string;
	/** Stop ids in optimised visit order (depot excluded). */
	orderedStopIds: string[];
	legs: RouteLeg[];
	totalKm: number;
	totalMinutes: number;
	/** totalKm * costPerKm, integer VND. */
	totalCost: number;
	/** Cost of visiting the stops in the submitted order, VND. */
	baselineCost: number;
	/** baselineCost − totalCost (may be 0, never negative-clamped). */
	estimatedSaving: number;
	/** Total load vs vehicle capacity check. */
	totalWeight: number;
	vehicleCapacity?: number;
	overCapacity: boolean;
	createdAt: number;
}
