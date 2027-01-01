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

export function recordRequestTrace(entry: RequestTraceEntry): void {
	entries.push(entry);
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
