import { MetricsRegistry } from "@mer/backend-platform";
import type { MetricPoint } from "@mer/backend-platform";

/**
 * Tenant-scoped metrics snapshot (ARCH-18): the registry holds counters
 * for every tenant in the process, so the snapshot is filtered to the
 * requesting tenant before it leaves the API.
 */
export class GetMetricsSnapshot {
    constructor(private readonly metrics: MetricsRegistry) {}

    execute(tenantId: string): MetricPoint[] {
        const normalized = tenantId.toLowerCase();
        return this.metrics
            .snapshot()
            .filter((point) => point.labels.tenantId === normalized);
    }
}
