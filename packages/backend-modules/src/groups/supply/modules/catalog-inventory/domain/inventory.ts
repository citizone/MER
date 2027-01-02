/**
 * Inventory domain model (INV): an immutable stock ledger per tenant.
 *
 * Stock is never edited in place. Every change is a StockMovement row in
 * an append-only ledger; balances are folds over that ledger, so the
 * current stock of any SKU in any warehouse can always be re-derived and
 * audited. `available` is what sales may promise: onHand - reserved.
 */

export interface Warehouse {
	id: string;
	tenantId: string;
	code: string;
	name: string;
	active: boolean;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export type StockMovementType =
	| "receipt"
	| "issue"
	| "adjustment"
	| "transfer-out"
	| "transfer-in"
	| "return"
	| "reserve"
	| "release";

/**
 * One immutable ledger entry. `quantityDelta` moves on-hand stock,
 * `reservedDelta` moves the reserved portion (reservations do not change
 * on-hand). Movements are frozen at creation and the store exposes no
 * update or delete operation for them.
 */
export interface StockMovement {
	id: string;
	tenantId: string;
	warehouseId: string;
	sku: string;
	type: StockMovementType;
	quantityDelta: number;
	reservedDelta: number;
	referenceType?: string;
	referenceId?: string;
	reason?: string;
	actorId?: string;
	correlationId?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/**
 * Movement chart feed for admin report/dashboard components
 * (ApexCharts line/bar/area): stock in/out/net per day/week/month/
 * quarter/year bucket, folded from the immutable movement ledger.
 * `in` sums positive quantityDelta, `out` the absolute negative,
 * `net` is in - out; reservations (quantityDelta 0) count only in
 * `movements`. Categories + series plug straight into the chart.
 */
export type MovementGranularity = "day" | "week" | "month" | "quarter" | "year";

export interface MovementTimeSeries {
	granularity: MovementGranularity;
	timezone: "UTC";
	range: { from: number; to: number };
	categories: { key: string; label: string; bucketStart: number }[];
	series: {
		key: "in" | "out" | "net" | "movements";
		unit: "units" | "count";
		data: number[];
	}[];
	totals: { in: number; out: number; net: number; movements: number };
}

export interface StockBalance {
	tenantId: string;
	warehouseId: string;
	sku: string;
	onHand: number;
	reserved: number;
	available: number;
	lowStockThreshold?: number;
}

/**
 * GAP-13: stock split by goods condition. The catalog owns the
 * condition of a SKU (product/variant `condition` field); SKUs the
 * catalog does not know follow the trade-in convention — the
 * `USED-` prefix GAP-03 buy-ins receive stock under.
 */
export type StockCondition = "new" | "used";

export interface ConditionStockRow extends StockBalance {
	condition: StockCondition;
	/** Used-goods grading (A–D) when the catalog record carries one. */
	grading?: string;
}

export interface ConditionStockReport {
	rows: ConditionStockRow[];
	totals: Record<
		StockCondition,
		{ onHand: number; reserved: number; available: number }
	>;
}

// ── INV-EXPIRY-01: stock lots & expiry (Phase-2 Batch 10) ───────────

/**
 * A dated batch of stock received into one warehouse. The movement
 * ledger stays the source of truth for aggregate quantities; lots add
 * the expiry dimension on top of it. A lot's remaining quantity is
 * `receivedQuantity - consumedQuantity`, where consumption is recorded
 * when stock leaves for a sale (issue) or a transfer, always in FEFO
 * order (earliest expiry first, expired lots never consumed by a
 * sale). Receipts that carry no lot information simply have no lot —
 * their quantity is untracked stock alongside the lots.
 */
export interface StockLot {
	id: string;
	tenantId: string;
	warehouseId: string;
	sku: string;
	lotCode: string;
	/** Epoch milliseconds; the lot is expired once `now` passes it. */
	expiryDate: number;
	receivedQuantity: number;
	consumedQuantity: number;
	/** Originating document (goods receipt...), by ID only. */
	referenceType?: string;
	referenceId?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/**
 * Warning window for one product category: lots expiring within
 * `warningDays` are reported as "expiring". `categoryId` is the
 * catalog category id, or `"*"` for the tenant-wide default rule.
 * Rules are read at report/scan time, so a change takes effect
 * immediately (the card's acceptance criterion).
 */
export interface ExpiryThresholdRule {
	id: string;
	tenantId: string;
	categoryId: string;
	warningDays: number;
	createdAt: number;
	updatedAt: number;
}

export type ExpiryBucket = "expired" | "expiring";

/** One lot row of the expiry report (only warning rows are listed). */
export interface ExpiryReportRow {
	lotId: string;
	warehouseId: string;
	sku: string;
	lotCode: string;
	categoryId?: string;
	expiryDate: number;
	/** Whole days until expiry; negative once expired. */
	daysToExpiry: number;
	bucket: ExpiryBucket;
	remainingQuantity: number;
	/** Warning window (days) applied to this lot. */
	thresholdDays: number;
}

export interface ExpiryReport {
	/** Epoch milliseconds the report was generated at. */
	generatedAt: number;
	/** Nearest expiry first — the most urgent lot is always on top. */
	rows: ExpiryReportRow[];
	counts: Record<ExpiryBucket, number>;
}

// ── INV-UP26: replenishment suggestions ─────────────────────────────

/** One SKU projected to run out before a replenishment can arrive. */
export interface ReplenishmentSuggestion {
	warehouseId: string;
	sku: string;
	onHand: number;
	reserved: number;
	available: number;
	/** Units issued (issue + transfer-out) in the trailing 28 days. */
	issuedLast28Days: number;
	/** issuedLast28Days / 28, rounded to 4 decimals. */
	dailyUsage: number;
	/** available / dailyUsage; negative once already out of stock. */
	daysUntilStockout: number;
	/** Epoch milliseconds when available stock is projected to hit 0. */
	estimatedStockoutAt: number;
	/**
	 * Units to order so stock covers leadTimeDays + coverDays of
	 * usage at the current rate: ceil(dailyUsage * (lead + cover)
	 * - available), always positive for listed rows.
	 */
	suggestedQuantity: number;
	lowStockThreshold?: number;
}

export interface ReplenishmentReport {
	/** Epoch milliseconds the report was generated at. */
	generatedAt: number;
	/** Trailing usage window the daily rate is derived from. */
	windowDays: number;
	leadTimeDays: number;
	coverDays: number;
	/** Soonest stockout first; only SKUs running out within lead time. */
	rows: ReplenishmentSuggestion[];
}

/** One lot slice of a FEFO allocation suggestion. */
export interface FefoAllocation {
	lotId: string;
	lotCode: string;
	expiryDate: number;
	quantity: number;
}

export interface FefoSuggestion {
	warehouseId: string;
	sku: string;
	requested: number;
	/** Earliest-expiry lots first; expired lots are never suggested. */
	allocations: FefoAllocation[];
	/** Requested quantity no live lot can cover (untracked or missing). */
	shortfall: number;
	/** Expired quantity deliberately skipped over. */
	expiredSkipped: number;
}
