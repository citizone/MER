import { randomUUID } from "node:crypto";
import { ApiError, assertNumber } from "@mer/backend-platform";
import type {
	AuditAlert,
	AuditEvent,
	AuditStore,
	InMemoryAlertSink,
} from "@mer/backend-platform";
import { isSensitiveAction } from "@mer/backend-platform";

/**
 * AUD-UP26 (P1): real-time sensitive-action alert feed (cursor polling
 * over the same alert sink the AuditStore publishes to), trace
 * packages for one document / person / period, and threshold-based
 * anomaly detection over the audit trail.
 */

export interface AuditAnomaly {
	id: string;
	tenantId: string;
	category: "failed-login" | "sensitive-action" | "export" | "delete";
	actorId: string;
	count: number;
	threshold: number;
	windowStart: number;
	windowEnd: number;
	severity: "warning" | "critical";
	eventIds: string[];
	detectedAt: number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function countBy(events: AuditEvent[], pick: (event: AuditEvent) => string) {
	const counts = new Map<string, number>();
	for (const event of events) {
		const key = pick(event);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return [...counts.entries()]
		.map(([key, count]) => ({ key, count }))
		.sort((a, b) => b.count - a.count);
}

export class Up26AuditService {
	private readonly anomalies = new Map<string, AuditAnomaly[]>();

	constructor(
		private readonly store: AuditStore,
		private readonly sink?: InMemoryAlertSink,
	) {}

	/** All events of a tenant matching a filter, paging through the store. */
	private collect(
		tenantId: string,
		filter: {
			actorId?: string;
			action?: string;
			objectType?: string;
			objectId?: string;
			from?: number;
			to?: number;
		},
		cap = 5000,
	): AuditEvent[] {
		const events: AuditEvent[] = [];
		let page = 1;
		for (;;) {
			const result = this.store.query(tenantId, filter, {
				page,
				pageSize: 200,
			});
			events.push(...result.items);
			if (events.length >= Math.min(result.total, cap)) break;
			if (result.items.length === 0) break;
			page += 1;
		}
		return events.slice(0, cap);
	}

	// ── Real-time sensitive-action feed ─────────────────────────────────

	sensitiveAlertFeed(
		tenantId: string,
		input: { since?: number; limit?: number } = {},
	): {
		alerts: AuditAlert[];
		cursor: number;
		countsByAction: { key: string; count: number }[];
	} {
		const since = input.since ?? 0;
		const limit = Math.min(Math.max(input.limit ?? 100, 1), 500);
		const key = tenantKey(tenantId);
		const matched = (this.sink?.alerts ?? [])
			.filter(
				(alert) => alert.tenantId === key && alert.timestamp > since,
			)
			.sort((a, b) => a.timestamp - b.timestamp);
		const alerts = matched.slice(0, limit);
		const counts = new Map<string, number>();
		for (const alert of matched) {
			counts.set(alert.action, (counts.get(alert.action) ?? 0) + 1);
		}
		return {
			alerts,
			cursor:
				alerts.length > 0
					? alerts[alerts.length - 1]!.timestamp
					: since,
			countsByAction: [...counts.entries()].map(([k, count]) => ({
				key: k,
				count,
			})),
		};
	}

	// ── Trace package ───────────────────────────────────────────────────

	tracePackage(
		tenantId: string,
		input: {
			objectType?: string;
			objectId?: string;
			/** Subject of the trace. Named distinctly from body.actorId,
			 * which the identity interceptor stamps with the caller. */
			subjectActorId?: string;
			from?: number;
			to?: number;
		},
	) {
		if (
			!input?.objectId &&
			!input?.subjectActorId &&
			input?.from === undefined
		) {
			throw new ApiError(
				"TRACE_SELECTOR_REQUIRED",
				"Required: at least one trace criterion: objectId, subjectActorId or a from/to time range",
				400,
			);
		}
		if (
			input.from !== undefined &&
			input.to !== undefined &&
			input.from > input.to
		) {
			throw new ApiError("INVALID_WINDOW", "from must be before to", 400);
		}
		const events = this.collect(tenantId, {
			objectType: input.objectType,
			objectId: input.objectId,
			actorId: input.subjectActorId,
			from: input.from,
			to: input.to,
		}).sort((a, b) => a.timestamp - b.timestamp);
		this.store.append({
			tenantId: tenantKey(tenantId),
			actorId: "",
			action: "audit-activity.trace-package-generated",
			objectType: "audit-activity",
			objectId: input.objectId ?? input.subjectActorId ?? "",
			module: "audit-activity",
			result: "allowed",
			before: {
				objectType: input.objectType,
				hasObjectId: Boolean(input.objectId),
				hasSubjectActorId: Boolean(input.subjectActorId),
				from: input.from,
				to: input.to,
			},
			after: {
				totalEvents: events.length,
				sensitiveCount: events.filter((event) =>
					isSensitiveAction(event.action),
				).length,
				chainValid: this.store.verifyChain(tenantId),
			},
		});
		return {
			selector: input,
			generatedAt: Date.now(),
			totalEvents: events.length,
			chainValid: this.store.verifyChain(tenantId),
			summary: {
				byAction: countBy(events, (event) => event.action),
				byActor: countBy(events, (event) => event.actorId),
				byObject: countBy(
					events,
					(event) => `${event.objectType}:${event.objectId}`,
				),
				sensitiveCount: events.filter((event) =>
					isSensitiveAction(event.action),
				).length,
				firstAt: events[0]?.timestamp,
				lastAt: events[events.length - 1]?.timestamp,
			},
			events,
		};
	}

	// ── Threshold anomaly detection ─────────────────────────────────────

	scanAnomalies(
		tenantId: string,
		input: {
			windowMinutes?: number;
			failedLoginThreshold?: number;
			sensitiveThreshold?: number;
			exportThreshold?: number;
			deleteThreshold?: number;
			at?: number;
		} = {},
	): AuditAnomaly[] {
		const windowMinutes =
			input.windowMinutes === undefined
				? 60
				: assertNumber(input.windowMinutes, "windowMinutes", {
						integer: true,
						min: 1,
						max: 10080,
					});
		const thresholds = {
			"failed-login": input.failedLoginThreshold ?? 5,
			"sensitive-action": input.sensitiveThreshold ?? 20,
			export: input.exportThreshold ?? 3,
			delete: input.deleteThreshold ?? 5,
		} as const;
		const at = input.at ?? Date.now();
		const from = at - windowMinutes * 60_000;
		const events = this.collect(tenantId, { from, to: at });
		const categorize = (event: AuditEvent): AuditAnomaly["category"][] => {
			const action = event.action.toLowerCase();
			const categories: AuditAnomaly["category"][] = [];
			if (
				action.includes("login_failed") ||
				action.includes("login-failed")
			) {
				categories.push("failed-login");
			}
			if (action.endsWith(".export") || action === "data.export") {
				categories.push("export");
			}
			if (action.endsWith(".delete") || action === "record.delete") {
				categories.push("delete");
			}
			if (isSensitiveAction(event.action))
				categories.push("sensitive-action");
			return categories;
		};
		const groups = new Map<string, AuditEvent[]>();
		for (const event of events) {
			for (const category of categorize(event)) {
				const key = `${category}:${event.actorId}`;
				const list = groups.get(key) ?? [];
				list.push(event);
				groups.set(key, list);
			}
		}
		const key = tenantKey(tenantId);
		const stored = this.anomalies.get(key) ?? [];
		const found: AuditAnomaly[] = [];
		for (const [groupKey, groupEvents] of groups) {
			const category = groupKey.split(":")[0] as AuditAnomaly["category"];
			const actorId = groupKey.slice(category.length + 1);
			const threshold = thresholds[category];
			if (groupEvents.length < threshold) continue;
			const dedupe = stored.find(
				(entry) =>
					entry.category === category &&
					entry.actorId === actorId &&
					entry.windowEnd === at,
			);
			if (dedupe) {
				found.push(dedupe);
				continue;
			}
			const anomaly: AuditAnomaly = {
				id: randomUUID(),
				tenantId: key,
				category,
				actorId,
				count: groupEvents.length,
				threshold,
				windowStart: from,
				windowEnd: at,
				severity:
					groupEvents.length >= threshold * 2
						? "critical"
						: "warning",
				eventIds: groupEvents.map((event) => event.id),
				detectedAt: Date.now(),
			};
			stored.push(anomaly);
			found.push(anomaly);
			this.store.append({
				tenantId: key,
				actorId: "",
				action: "audit-activity.anomaly-detected",
				objectType: "audit-activity",
				objectId: anomaly.id,
				module: "audit-activity",
				result: "allowed",
				before: {
					category,
					threshold,
					windowStart: from,
					windowEnd: at,
				},
				after: {
					category,
					subjectActorId: actorId,
					count: anomaly.count,
					threshold,
					severity: anomaly.severity,
					eventCount: anomaly.eventIds.length,
				},
			});
		}
		this.anomalies.set(key, stored);
		return found.sort((a, b) => b.count - a.count);
	}

	listAnomalies(tenantId: string): AuditAnomaly[] {
		return [...(this.anomalies.get(tenantKey(tenantId)) ?? [])].sort(
			(a, b) => b.detectedAt - a.detectedAt,
		);
	}
}
