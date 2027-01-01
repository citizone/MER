import { ApiError } from "@mer/backend-platform";

/**
 * Shared chart bucketing for admin report/dashboard components
 * (template_admin ApexCharts line/bar/area/sparkline/heatmap and the
 * ALL/1M/6M/1Y period switcher + Flatpickr range picker).
 *
 * One contract feeds every component: the API returns aligned
 * `categories` (bucket key + label + start) and plain `number[]`
 * series, zero-filled, oldest first — the exact shape ApexCharts
 * `options.xaxis.categories` + `series[{name,data}]` consumes, so the
 * frontend never hardcodes month/year labels again.
 *
 * Buckets are UTC calendar buckets, matching the existing
 * reporting `metrics/time-series` day keys. Ranges are [from, to).
 * A date-only `to` (YYYY-MM-DD) is inclusive of that whole day, the
 * way a date-range picker user means it.
 */

export type ChartGranularity = "day" | "week" | "month" | "quarter" | "year";

export type ChartCompare = "none" | "previous" | "previousYear";

export const CHART_GRANULARITIES: readonly ChartGranularity[] = [
	"day",
	"week",
	"month",
	"quarter",
	"year",
];

/** Hard caps so one request can never fan out into an unbounded series. */
const MAX_BUCKETS: Readonly<Record<ChartGranularity, number>> = {
	day: 366,
	week: 260,
	month: 120,
	quarter: 80,
	year: 50,
};

/** Default window per granularity when the caller gives no range. */
const DEFAULT_BUCKETS: Readonly<Record<ChartGranularity, number>> = {
	day: 30,
	week: 12,
	month: 12,
	quarter: 8,
	year: 5,
};

const DAY_MS = 86_400_000;

export interface ChartBucket {
	/** Stable bucket key: YYYY-MM-DD (day/week), YYYY-MM, YYYY-Qn, YYYY. */
	key: string;
	/** Display label for the axis: dd/MM, dd/MM, MM/yyyy, Qn/yyyy, yyyy. */
	label: string;
	/** Bucket start (inclusive), epoch milliseconds (UTC). */
	start: number;
	/** Bucket end (exclusive), epoch milliseconds (UTC). */
	end: number;
}

export function assertChartGranularity(value: unknown): ChartGranularity {
	if (value === undefined || value === null || value === "") return "day";
	if (
		typeof value === "string" &&
		(CHART_GRANULARITIES as readonly string[]).includes(value)
	) {
		return value as ChartGranularity;
	}
	throw new ApiError(
		"INVALID_GRANULARITY",
		`granularity must be one of ${CHART_GRANULARITIES.join("|")}`,
		400,
	);
}

export function assertChartCompare(value: unknown): ChartCompare {
	if (value === undefined || value === null || value === "") return "none";
	if (value === "none" || value === "previous" || value === "previousYear") {
		return value;
	}
	throw new ApiError(
		"INVALID_COMPARE",
		"compare must be one of none|previous|previousYear",
		400,
	);
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse a range bound: epoch milliseconds (number or digit string),
 * a YYYY-MM-DD date, or an ISO datetime. Returns epoch ms, or
 * undefined when absent. Anything else is a 400, never a silent NaN.
 */
export function parseChartDate(
	value: unknown,
	field: "from" | "to",
): number | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	if (typeof value === "number") {
		if (!Number.isFinite(value) || value < 0) throw invalidDate(field);
		return Math.trunc(value);
	}
	if (typeof value !== "string") throw invalidDate(field);
	const text = value.trim();
	if (/^\d+$/.test(text)) return Number(text);
	if (DATE_ONLY.test(text)) {
		const ms = Date.parse(`${text}T00:00:00.000Z`);
		if (!Number.isFinite(ms)) throw invalidDate(field);
		// Reject overflow dates Date.parse would roll over (2027-02-31).
		if (new Date(ms).toISOString().slice(0, 10) !== text) {
			throw invalidDate(field);
		}
		return field === "to" ? ms + DAY_MS : ms;
	}
	const ms = Date.parse(text);
	if (!Number.isFinite(ms)) throw invalidDate(field);
	return ms;
}

function invalidDate(field: string): ApiError {
	return new ApiError(
		"INVALID_DATE",
		`${field} must be a YYYY-MM-DD date, an ISO datetime, or epoch milliseconds`,
		400,
	);
}

/** UTC start of the bucket containing `ms`. Weeks start on Monday. */
export function chartBucketStart(
	ms: number,
	granularity: ChartGranularity,
): number {
	const date = new Date(ms);
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth();
	switch (granularity) {
		case "day":
			return Date.UTC(year, month, date.getUTCDate());
		case "week": {
			const dayStart = Date.UTC(year, month, date.getUTCDate());
			const weekday = new Date(dayStart).getUTCDay(); // 0 = Sunday
			return dayStart - ((weekday + 6) % 7) * DAY_MS;
		}
		case "month":
			return Date.UTC(year, month, 1);
		case "quarter":
			return Date.UTC(year, Math.floor(month / 3) * 3, 1);
		case "year":
			return Date.UTC(year, 0, 1);
	}
}

/** Start of the bucket after the one starting at `start`. */
export function nextChartBucketStart(
	start: number,
	granularity: ChartGranularity,
): number {
	const date = new Date(start);
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth();
	switch (granularity) {
		case "day":
			return start + DAY_MS;
		case "week":
			return start + 7 * DAY_MS;
		case "month":
			return Date.UTC(year, month + 1, 1);
		case "quarter":
			return Date.UTC(year, month + 3, 1);
		case "year":
			return Date.UTC(year + 1, 0, 1);
	}
}

function bucketKey(start: number, granularity: ChartGranularity): string {
	const iso = new Date(start).toISOString();
	switch (granularity) {
		case "day":
		case "week":
			return iso.slice(0, 10);
		case "month":
			return iso.slice(0, 7);
		case "quarter": {
			const month = new Date(start).getUTCMonth();
			return `${iso.slice(0, 4)}-Q${Math.floor(month / 3) + 1}`;
		}
		case "year":
			return iso.slice(0, 4);
	}
}

function bucketLabel(start: number, granularity: ChartGranularity): string {
	const date = new Date(start);
	const dd = String(date.getUTCDate()).padStart(2, "0");
	const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
	const yyyy = date.getUTCFullYear();
	switch (granularity) {
		case "day":
		case "week":
			return `${dd}/${mm}`;
		case "month":
			return `${mm}/${yyyy}`;
		case "quarter":
			return `Q${Math.floor(date.getUTCMonth() / 3) + 1}/${yyyy}`;
		case "year":
			return `${yyyy}`;
	}
}

/**
 * Resolve [from, to) for a chart request: explicit bounds win, a
 * missing bound is derived from the granularity's default window
 * ending with the current bucket. The range is aligned outward to
 * whole buckets so categories never show a partial first/last label
 * that silently drops data.
 */
export function resolveChartRange(input: {
	from?: unknown;
	to?: unknown;
	granularity: ChartGranularity;
	now?: number;
}): { from: number; to: number } {
	const { granularity } = input;
	const now = input.now ?? Date.now();
	let from = parseChartDate(input.from, "from");
	let to = parseChartDate(input.to, "to");
	if (to === undefined) {
		to = nextChartBucketStart(
			chartBucketStart(now, granularity),
			granularity,
		);
	}
	if (from === undefined) {
		from = to;
		for (let i = 0; i < DEFAULT_BUCKETS[granularity]; i++) {
			from = previousBucketStart(from, granularity);
		}
	}
	if (from >= to) {
		throw new ApiError("INVALID_RANGE", "from must be before to", 400);
	}
	return {
		from: chartBucketStart(from, granularity),
		to:
			chartBucketStart(to - 1, granularity) === to
				? to
				: nextChartBucketStart(
						chartBucketStart(to - 1, granularity),
						granularity,
					),
	};
}

function previousBucketStart(
	start: number,
	granularity: ChartGranularity,
): number {
	const date = new Date(start);
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth();
	switch (granularity) {
		case "day":
			return start - DAY_MS;
		case "week":
			return start - 7 * DAY_MS;
		case "month":
			return Date.UTC(year, month - 1, 1);
		case "quarter":
			return Date.UTC(year, month - 3, 1);
		case "year":
			return Date.UTC(year - 1, 0, 1);
	}
}

/** Zero-fillable bucket list for [from, to), oldest first, capped. */
export function buildChartBuckets(
	from: number,
	to: number,
	granularity: ChartGranularity,
): ChartBucket[] {
	const buckets: ChartBucket[] = [];
	let start = chartBucketStart(from, granularity);
	while (start < to) {
		if (buckets.length >= MAX_BUCKETS[granularity]) {
			throw new ApiError(
				"INVALID_RANGE",
				`range exceeds ${MAX_BUCKETS[granularity]} ${granularity} buckets; narrow the range or use a coarser granularity`,
				400,
			);
		}
		const end = nextChartBucketStart(start, granularity);
		buckets.push({
			key: bucketKey(start, granularity),
			label: bucketLabel(start, granularity),
			start,
			end,
		});
		start = end;
	}
	return buckets;
}

/** Bucket key containing `ms` — the join key for aggregating records. */
export function chartBucketKeyFor(
	ms: number,
	granularity: ChartGranularity,
): string {
	return bucketKey(chartBucketStart(ms, granularity), granularity);
}

/**
 * Comparison window with the same bucket count: `previous` is the
 * window immediately before, `previousYear` is the same calendar
 * window one year earlier (the Current/Previous series pair the
 * template revenue chart renders).
 */
export function chartCompareRange(
	range: { from: number; to: number },
	granularity: ChartGranularity,
	compare: ChartCompare,
): { from: number; to: number } | null {
	if (compare === "none") return null;
	if (compare === "previous") {
		const length = range.to - range.from;
		return { from: range.from - length, to: range.from };
	}
	const shiftYear = (ms: number): number => {
		const date = new Date(ms);
		return Date.UTC(
			date.getUTCFullYear() - 1,
			date.getUTCMonth(),
			date.getUTCDate(),
		);
	};
	return {
		from: chartBucketStart(shiftYear(range.from), granularity),
		to:
			chartBucketStart(shiftYear(range.to - 1), granularity) ===
			shiftYear(range.to)
				? shiftYear(range.to)
				: nextChartBucketStart(
						chartBucketStart(shiftYear(range.to - 1), granularity),
						granularity,
					),
	};
}

/** Percent change vs the comparison value; null when it was zero. */
export function chartDeltaPercent(
	value: number,
	compareValue: number | null,
): number | null {
	if (compareValue === null || compareValue === 0) return null;
	return (
		Math.round(((value - compareValue) / Math.abs(compareValue)) * 10_000) /
		100
	);
}
