import { ApiError, type AuditStore, roundTo } from "@mer/backend-platform";
import {
	DeliveryCrudService,
	type DeliveryRecord,
} from "../../../../../shared/delivery-crud";
import { PRODUCT_INSIGHTS_DEF } from "../domain/product-insights";
import type { InMemoryProductInsightsStore } from "./product-insights-store";

/**
 * Product Insights service: metrics, snapshots and action insights,
 * plus `computeMetric` — the automatic insight path. It optionally
 * captures a fresh system snapshot (value measured from operations),
 * then compares latest vs previous snapshot and vs the metric
 * target, respecting direction (higher/lower-better). A breach or a
 * sharp move raises (or reuses) an open insight instead of silently
 * sitting in a table; healthy metrics raise none.
 */
export class ProductInsightsService extends DeliveryCrudService {
	constructor(
		store: InMemoryProductInsightsStore,
		deps: { audit?: AuditStore } = {},
	) {
		super(PRODUCT_INSIGHTS_DEF, store, deps);
	}

	computeMetric(
		tenantId: string,
		metricId: string,
		input: { value?: unknown; periodLabel?: unknown } = {},
		options: { actorId?: string } = {},
	): {
		metric: DeliveryRecord;
		latest?: DeliveryRecord;
		previous?: DeliveryRecord;
		deltaPercent?: number;
		targetGapPercent?: number;
		insight?: DeliveryRecord;
	} {
		const metric = this.get(tenantId, "metrics", metricId);
		if (input?.value !== undefined) {
			if (typeof input.value !== "number" || !Number.isFinite(input.value)) {
				throw new ApiError(
					"VALIDATION_FAILED",
					"value must be a finite number",
					400,
					{
						fields: [
							{
								field: "value",
								code: "INVALID_NUMBER",
								message: "value must be a finite number",
							},
						],
					},
				);
			}
			this.create(
				tenantId,
				"snapshots",
				{
					metricId,
					periodLabel:
						typeof input.periodLabel === "string" &&
						input.periodLabel.trim()
							? input.periodLabel.trim()
							: new Date().toISOString().slice(0, 10),
					value: input.value,
					source: "system",
					capturedAt: new Date().toISOString().slice(0, 10),
				},
				{ actorId: options.actorId },
			);
		}
		const snapshots = this.list(tenantId, "snapshots", {
			filters: { metricId },
		}).sort((a, b) => a.createdAt - b.createdAt);
		const latest = snapshots[snapshots.length - 1];
		const previous = snapshots[snapshots.length - 2];
		if (!latest) {
			return { metric };
		}
		const latestValue = Number(latest.value);
		const previousValue = previous ? Number(previous.value) : undefined;
		const deltaPercent =
			previousValue !== undefined && previousValue !== 0
				? ((latestValue - previousValue) / Math.abs(previousValue)) * 100
				: undefined;
		const target =
			typeof metric.targetValue === "number" ? metric.targetValue : undefined;
		const targetGapPercent =
			target !== undefined && target !== 0
				? ((latestValue - target) / Math.abs(target)) * 100
				: undefined;
		const higherBetter = metric.direction !== "lower-better";

		let severity: "info" | "warning" | "critical" | undefined;
		let title = "";
		let description = "";
		let recommendation = "";
		const missesTarget =
			target !== undefined &&
			(higherBetter ? latestValue < target : latestValue > target);
		const sharpMove =
			deltaPercent !== undefined &&
			Math.abs(deltaPercent) >= 20 &&
			(higherBetter ? deltaPercent < 0 : deltaPercent > 0);
		if (missesTarget) {
			const gap = Math.abs(targetGapPercent ?? 0);
			severity = gap >= 30 ? "critical" : "warning";
			title = `${String(metric.name)} misses target`;
			description = `Latest ${latestValue} vs target ${target} (${roundTo(targetGapPercent ?? 0, 1).toFixed(1)}%).`;
			recommendation = higherBetter
				? "Investigate the drop and assign an owner to recover toward target."
				: "Investigate the increase and assign an owner to bring it back under target.";
		} else if (sharpMove) {
			severity = "warning";
			title = `${String(metric.name)} moved sharply`;
			description = `Changed ${roundTo(deltaPercent ?? 0, 1).toFixed(1)}% vs previous snapshot (${previousValue} -> ${latestValue}).`;
			recommendation =
				"Check recent releases, campaigns or data issues behind the move.";
		}

		let insight: DeliveryRecord | undefined;
		if (severity) {
			const open = this.list(tenantId, "insights", {
				filters: { metricId },
			}).find((row) => row.status === "open" && row.title === title);
			insight =
				open ??
				this.create(
					tenantId,
					"insights",
					{
						metricId,
						title,
						severity,
						status: "open",
						description,
						recommendation,
					},
					{ actorId: options.actorId },
				);
		}
		return {
			metric,
			latest,
			previous,
			deltaPercent,
			targetGapPercent,
			insight,
		};
	}
}
