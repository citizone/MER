/**
 * Request trace ring buffer (Dev Console): the last N HTTP requests
 * that passed through the API, so a developer can watch traffic flow
 * through the server screen — method, path, status, duration — the
 * way `tail -f` shows a running server. Metadata only: never bodies,
 * query strings, headers or secrets. In-process by design (a live
 * tail, not the audit log — durable history stays in audit-activity).
 */

export interface RequestTraceEntry {
	/** Epoch milliseconds when the request finished. */
	at: number;
	requestId: string;
	method: string;
	/** Path without query string, e.g. /api/v1/orgs/<id>/inventory/movements. */
	path: string;
	/** Backend module slug parsed from the path, when recognisable. */
	module?: string;
	orgId?: string;
	actorId?: string;
	status: number;
	durationMs: number;
}

export interface RequestTraceStats {
	total: number;
	errors: number;
	errorRatePercent: number;
	avgDurationMs: number;
	p95DurationMs: number;
	byStatusClass: Record<string, number>;
	byMethod: Record<string, number>;
}

const MAX_ENTRIES = 500;
const entries: RequestTraceEntry[] = [];
let totalSeen = 0;

type RequestTraceSubscriber = (entry: RequestTraceEntry) => void;
const subscribers = new Set<RequestTraceSubscriber>();

/** Live subscribers (WebSocket stream, own-DB persistence). */
export function subscribeRequestTraces(
	subscriber: RequestTraceSubscriber,
): () => void {
	subscribers.add(subscriber);
	return () => subscribers.delete(subscriber);
}

export function recordRequestTrace(entry: RequestTraceEntry): void {
	entries.push(entry);
	for (const subscriber of subscribers) {
		try {
			subscriber(entry);
		} catch {
			// A broken subscriber must never break request handling.
		}
	}
	totalSeen += 1;
	if (entries.length > MAX_ENTRIES) {
		entries.splice(0, entries.length - MAX_ENTRIES);
	}
}

export function clearRequestTraces(): number {
	const cleared = entries.length;
	entries.length = 0;
	return cleared;
}

export function requestTraceTotalSeen(): number {
	return totalSeen;
}

/** Live ring-buffer occupancy for the Dev Console status card. */
export function requestTraceBufferStats(): { size: number; capacity: number } {
	return { size: entries.length, capacity: MAX_ENTRIES };
}

export function listRequestTraces(input: {
	limit?: number;
	method?: string;
	statusClass?: string;
	search?: string;
} = {}): { items: RequestTraceEntry[]; stats: RequestTraceStats } {
	const limit = Math.min(Math.max(input.limit ?? 100, 1), MAX_ENTRIES);
	const search = input.search?.trim().toLowerCase();
	const matched = entries.filter((entry) => {
		if (input.method && entry.method !== input.method.toUpperCase()) return false;
		if (
			input.statusClass &&
			`${Math.floor(entry.status / 100)}xx` !== input.statusClass
		)
			return false;
		if (
			search &&
			!`${entry.method} ${entry.path} ${entry.module ?? ""} ${entry.requestId}`
				.toLowerCase()
				.includes(search)
		)
			return false;
		return true;
	});
	const items = matched.slice(-limit).reverse();
	return { items, stats: traceStats(matched) };
}

function traceStats(rows: RequestTraceEntry[]): RequestTraceStats {
	const byStatusClass: Record<string, number> = {};
	const byMethod: Record<string, number> = {};
	let errors = 0;
	let durationSum = 0;
	const durations: number[] = [];
	for (const row of rows) {
		const cls = `${Math.floor(row.status / 100)}xx`;
		byStatusClass[cls] = (byStatusClass[cls] ?? 0) + 1;
		byMethod[row.method] = (byMethod[row.method] ?? 0) + 1;
		if (row.status >= 400) errors += 1;
		durationSum += row.durationMs;
		durations.push(row.durationMs);
	}
	durations.sort((a, b) => a - b);
	const p95 =
		durations.length === 0
			? 0
			: (durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.95))] ?? 0);
	return {
		total: rows.length,
		errors,
		errorRatePercent:
			rows.length === 0 ? 0 : Math.round((errors / rows.length) * 1000) / 10,
		avgDurationMs:
			rows.length === 0 ? 0 : Math.round((durationSum / rows.length) * 10) / 10,
		p95DurationMs: Math.round(p95 * 10) / 10,
		byStatusClass,
		byMethod,
	};
}

export interface RequestTraceInsights {
	/** Requests per minute for the last 30 minutes (oldest first). */
	throughput: { at: number; count: number; errors: number; avgDurationMs: number }[];
	topSlow: RequestTraceEntry[];
	topRoutes: {
		method: string;
		path: string;
		count: number;
		errors: number;
		avgDurationMs: number;
		p95DurationMs: number;
		maxDurationMs: number;
	}[];
	modules: {
		module: string;
		count: number;
		errors: number;
		errorRatePercent: number;
		avgDurationMs: number;
		p95DurationMs: number;
	}[];
	/** 0..100 — error rate and p95 latency pull it down. */
	healthScore: number;
	requestsPerMinute: number;
	/** Smart anomaly alerts (error burst, latency, failing route). */
	alerts: {
		kind: "error-rate" | "latency" | "failing-route" | "traffic-spike";
		severity: "warning" | "critical";
		message: string;
		value: number;
		threshold: number;
	}[];
}

function percentile(sorted: number[], ratio: number): number {
	if (sorted.length === 0) return 0;
	return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))] ?? 0;
}

function groupStats(rows: RequestTraceEntry[]) {
	const durations = rows.map((row) => row.durationMs).sort((a, b) => a - b);
	const errors = rows.filter((row) => row.status >= 400).length;
	return {
		count: rows.length,
		errors,
		errorRatePercent:
			rows.length === 0 ? 0 : Math.round((errors / rows.length) * 1000) / 10,
		avgDurationMs:
			rows.length === 0
				? 0
				: Math.round(
						(rows.reduce((sum, row) => sum + row.durationMs, 0) / rows.length) *
							10,
					) / 10,
		p95DurationMs: Math.round(percentile(durations, 0.95) * 10) / 10,
		maxDurationMs: durations[durations.length - 1] ?? 0,
	};
}

/** Configurable smart-alert thresholds (Dev Console alert settings).
 * Defaults are the original hard-coded values. One process-wide
 * current value so REST insights and the WebSocket stream alert on
 * exactly the same thresholds. */
export interface AlertThresholds {
	errorRateWarnPercent: number;
	errorRateCriticalPercent: number;
	p95WarnMs: number;
	p95CriticalMs: number;
	routeFailRatePercent: number;
	trafficSpikeMultiplier: number;
	minRequests: number;
	enabled: {
		errorRate: boolean;
		latency: boolean;
		failingRoute: boolean;
		trafficSpike: boolean;
	};
}

export const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = {
	errorRateWarnPercent: 20,
	errorRateCriticalPercent: 50,
	p95WarnMs: 1000,
	p95CriticalMs: 3000,
	routeFailRatePercent: 50,
	trafficSpikeMultiplier: 3,
	minRequests: 10,
	enabled: {
		errorRate: true,
		latency: true,
		failingRoute: true,
		trafficSpike: true,
	},
};

let currentAlertThresholds: AlertThresholds = DEFAULT_ALERT_THRESHOLDS;

export function setAlertThresholds(thresholds: AlertThresholds): void {
	currentAlertThresholds = thresholds;
}

export function getAlertThresholds(): AlertThresholds {
	return currentAlertThresholds;
}

/** Smarter rollups over the trace buffer for the Dev Console. */
export function requestTraceInsights(
	now = Date.now(),
	thresholds: AlertThresholds = currentAlertThresholds,
): RequestTraceInsights {
	const minuteMs = 60_000;
	const windowStart = Math.floor(now / minuteMs) * minuteMs - 29 * minuteMs;
	const throughput = Array.from({ length: 30 }, (_, index) => {
		const at = windowStart + index * minuteMs;
		const rows = entries.filter(
			(entry) => entry.at >= at && entry.at < at + minuteMs,
		);
		const stats = groupStats(rows);
		return {
			at,
			count: stats.count,
			errors: stats.errors,
			avgDurationMs: stats.avgDurationMs,
		};
	});
	const byRoute = new Map<string, RequestTraceEntry[]>();
	const byModule = new Map<string, RequestTraceEntry[]>();
	for (const entry of entries) {
		const routeKey = `${entry.method} ${entry.path}`;
		byRoute.set(routeKey, [...(byRoute.get(routeKey) ?? []), entry]);
		const moduleKey = entry.module ?? "unknown";
		byModule.set(moduleKey, [...(byModule.get(moduleKey) ?? []), entry]);
	}
	const topRoutes = [...byRoute.entries()]
		.map(([key, rows]) => {
			const [method, ...pathParts] = key.split(" ");
			const stats = groupStats(rows);
			return {
				method: method ?? "",
				path: pathParts.join(" "),
				count: stats.count,
				errors: stats.errors,
				avgDurationMs: stats.avgDurationMs,
				p95DurationMs: stats.p95DurationMs,
				maxDurationMs: stats.maxDurationMs,
			};
		})
		.sort((a, b) => b.count - a.count || b.p95DurationMs - a.p95DurationMs)
		.slice(0, 10);
	const modules = [...byModule.entries()]
		.map(([module, rows]) => {
			const stats = groupStats(rows);
			return {
				module,
				count: stats.count,
				errors: stats.errors,
				errorRatePercent: stats.errorRatePercent,
				avgDurationMs: stats.avgDurationMs,
				p95DurationMs: stats.p95DurationMs,
			};
		})
		.sort((a, b) => b.count - a.count);
	const overall = groupStats(entries);
	const latencyPenalty = Math.min(40, Math.max(0, (overall.p95DurationMs - 200) / 25));
	const healthScore =
		entries.length === 0
			? 100
			: Math.max(
					0,
					Math.round(100 - overall.errorRatePercent * 1.5 - latencyPenalty),
				);
	const lastMinute = entries.filter((entry) => entry.at >= now - minuteMs).length;
	const alerts: RequestTraceInsights["alerts"] = [];
	// Per-route / per-minute samples need half the global minimum
	// (default 10 -> 5, the original hard-coded sample floors).
	const minSample = Math.max(1, Math.ceil(thresholds.minRequests / 2));
	if (
		thresholds.enabled.errorRate &&
		entries.length >= thresholds.minRequests &&
		overall.errorRatePercent >= thresholds.errorRateWarnPercent
	) {
		alerts.push({
			kind: "error-rate",
			severity:
				overall.errorRatePercent >= thresholds.errorRateCriticalPercent
					? "critical"
					: "warning",
			message: `Error rate ${overall.errorRatePercent}% over ${entries.length} requests`,
			value: overall.errorRatePercent,
			threshold: thresholds.errorRateWarnPercent,
		});
	}
	if (
		thresholds.enabled.latency &&
		entries.length >= thresholds.minRequests &&
		overall.p95DurationMs >= thresholds.p95WarnMs
	) {
		alerts.push({
			kind: "latency",
			severity:
				overall.p95DurationMs >= thresholds.p95CriticalMs
					? "critical"
					: "warning",
			message: `p95 latency ${overall.p95DurationMs}ms`,
			value: overall.p95DurationMs,
			threshold: thresholds.p95WarnMs,
		});
	}
	if (thresholds.enabled.failingRoute) {
		for (const route of topRoutes) {
			if (
				route.count >= minSample &&
				(route.errors / route.count) * 100 >= thresholds.routeFailRatePercent
			) {
				alerts.push({
					kind: "failing-route",
					severity: "critical",
					message: `${route.method} ${route.path} failing ${route.errors}/${route.count}`,
					value: Math.round((route.errors / route.count) * 100),
					threshold: thresholds.routeFailRatePercent,
				});
			}
		}
	}
	const previousMinute = entries.filter(
		(entry) => entry.at >= now - 2 * minuteMs && entry.at < now - minuteMs,
	).length;
	if (
		thresholds.enabled.trafficSpike &&
		previousMinute >= minSample &&
		lastMinute >= previousMinute * thresholds.trafficSpikeMultiplier
	) {
		alerts.push({
			kind: "traffic-spike",
			severity: "warning",
			message: `Traffic ${lastMinute}/min vs ${previousMinute}/min before`,
			value: lastMinute,
			threshold: previousMinute * thresholds.trafficSpikeMultiplier,
		});
	}
	return {
		alerts,
		throughput,
		topSlow: [...entries]
			.sort((a, b) => b.durationMs - a.durationMs)
			.slice(0, 10),
		topRoutes,
		modules,
		healthScore,
		requestsPerMinute: lastMinute,
	};
}
