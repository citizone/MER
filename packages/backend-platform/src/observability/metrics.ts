import { isSensitiveKey } from "./redaction";

export interface MetricLabels {
    tenantId: string;
    [key: string]: string;
}

export interface MetricPoint {
    name: string;
    labels: MetricLabels;
    value: number;
}

const METRIC_NAME_PATTERN = /^[a-z][a-z0-9_]*$/;

/**
 * Minimal in-process counter registry. Labels are restricted to low-cardinality,
 * non-sensitive keys so metrics stay tenant-safe and never leak PII or secrets.
 */
export class MetricsRegistry {
    private readonly counters = new Map<string, MetricPoint>();

    increment(name: string, labels: MetricLabels, value = 1): void {
        if (!METRIC_NAME_PATTERN.test(name))
            throw new RangeError(`Invalid metric name: ${name}`);
        for (const key of Object.keys(labels)) {
            if (key !== "tenantId" && isSensitiveKey(key)) {
                throw new RangeError(
                    `Sensitive label is not allowed on metrics: ${key}`,
                );
            }
        }
        const normalized: MetricLabels = {
            ...labels,
            tenantId: labels.tenantId.toLowerCase(),
        };
        const key = `${name}|${JSON.stringify(normalized, Object.keys(normalized).sort())}`;
        const existing = this.counters.get(key);
        if (existing) existing.value += value;
        else this.counters.set(key, { name, labels: normalized, value });
    }

    snapshot(): MetricPoint[] {
        return [...this.counters.values()].map((point) => ({
            ...point,
            labels: { ...point.labels },
        }));
    }
}
