import { randomUUID } from "node:crypto";
import { paginate, parsePageQuery } from "../api-standard";
import type { PaginatedResult } from "../api-standard";
import { TenantScopeError } from "../tenant";
import { redactText } from "./redaction";

export function createCorrelationId(): string {
    return randomUUID();
}

export type TraceStage = "api" | "outbox" | "worker" | "external";

export type TraceStepStatus = "ok" | "error";

export interface TraceStep {
    name: string;
    stage: TraceStage;
    startedAt: number;
    durationMs: number;
    status: TraceStepStatus;
    errorCode?: string;
    errorMessage?: string;
}

export interface TraceLastError {
    step: string;
    code: string;
    message: string;
    category: ErrorCategory;
}

export interface TraceView {
    tenantId: string;
    correlationId: string;
    steps: TraceStep[];
    totalDurationMs: number;
    lastError?: TraceLastError;
}

export type ErrorCategory = "data" | "connection" | "unknown";

const CONNECTION_PATTERN =
    /(econn|enotfound|etimedout|timeout|network|socket|unavailable)/i;
const DATA_PATTERN =
    /(invalid|validation|duplicate|constraint|range|syntax|not found)/i;

/** Buckets an error so operations can route data errors vs connection errors. */
export function classifyError(error: unknown): ErrorCategory {
    const text =
        error instanceof Error
            ? `${error.name} ${error.message}`
            : String(error);
    if (CONNECTION_PATTERN.test(text)) return "connection";
    if (DATA_PATTERN.test(text)) return "data";
    return "unknown";
}

function errorCode(error: unknown): string {
    if (error !== null && typeof error === "object" && "code" in error) {
        const code = (error as { code?: unknown }).code;
        if (typeof code === "string" && code.length > 0) return code;
    }
    return error instanceof Error ? error.name : "Error";
}

/**
 * In-memory trace store keyed by (tenantId, correlationId). The same
 * interface is what a persistent implementation (PostgreSQL/OTLP) must
 * honour: a trace is only ever visible to its own tenant.
 */
export class TraceStore {
    private readonly traces = new Map<string, TraceStep[]>();

    private key(tenantId: string, correlationId: string): string {
        return `${tenantId.toLowerCase()}:${correlationId}`;
    }

    recordStep(tenantId: string, correlationId: string, step: TraceStep): void {
        const key = this.key(tenantId, correlationId);
        const steps = this.traces.get(key) ?? [];
        steps.push({
            ...step,
            errorMessage: step.errorMessage
                ? redactText(step.errorMessage)
                : undefined,
        });
        this.traces.set(key, steps);
    }

    getTrace(tenantId: string, correlationId: string): TraceView | undefined {
        const steps = this.traces.get(this.key(tenantId, correlationId));
        if (!steps || steps.length === 0) return undefined;
        const sorted = [...steps].sort((a, b) => a.startedAt - b.startedAt);
        const view: TraceView = {
            tenantId: tenantId.toLowerCase(),
            correlationId,
            steps: sorted,
            totalDurationMs: sorted.reduce(
                (sum, step) => sum + step.durationMs,
                0,
            ),
        };
        for (let i = sorted.length - 1; i >= 0; i -= 1) {
            const step = sorted[i];
            if (step && step.status === "error") {
                view.lastError = {
                    step: step.name,
                    code: step.errorCode ?? "Error",
                    message: step.errorMessage ?? "Unknown error",
                    category: classifyError(new Error(step.errorMessage ?? "")),
                };
                break;
            }
        }
        return view;
    }

    /**
     * Paginated trace listing for one tenant (ARCH-18), newest first.
     * `from`/`to` bound the trace start (its earliest step), in epoch
     * milliseconds. Other tenants' traces are never included: the store
     * is keyed by tenant from the start.
     */
    listTraces(
        tenantId: string,
        filter: { from?: number; to?: number } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<TraceView> {
        const query = parsePageQuery(pageInput ?? {});
        const prefix = `${tenantId.toLowerCase()}:`;
        const views: TraceView[] = [];
        for (const [key, steps] of this.traces) {
            if (!key.startsWith(prefix) || steps.length === 0) continue;
            const correlationId = key.slice(prefix.length);
            const startedAt = Math.min(...steps.map((step) => step.startedAt));
            if (filter.from !== undefined && startedAt < filter.from) continue;
            if (filter.to !== undefined && startedAt > filter.to) continue;
            const view = this.getTrace(tenantId, correlationId);
            if (view) views.push(view);
        }
        views.sort((a, b) => traceStart(b) - traceStart(a));
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            views.slice(start, start + query.pageSize),
            views.length,
            query,
        );
    }

    /** Tenant-checked lookup for API handlers: other tenants get a 403. */
    requireTrace(
        requestingTenantId: string,
        ownerTenantId: string,
        correlationId: string,
    ): TraceView | undefined {
        if (requestingTenantId.toLowerCase() !== ownerTenantId.toLowerCase())
            throw new TenantScopeError();
        return this.getTrace(ownerTenantId, correlationId);
    }
}

/**
 * Records one timed step around fn. Errors are recorded with code, redacted
 * message and category, then rethrown so control flow is unchanged.
 */
export async function traceStep<T>(
    store: TraceStore,
    tenantId: string,
    correlationId: string,
    name: string,
    stage: TraceStage,
    fn: () => Promise<T> | T,
): Promise<T> {
    const startedAt = Date.now();
    try {
        const result = await fn();
        store.recordStep(tenantId, correlationId, {
            name,
            stage,
            startedAt,
            durationMs: Date.now() - startedAt,
            status: "ok",
        });
        return result;
    } catch (error) {
        store.recordStep(tenantId, correlationId, {
            name,
            stage,
            startedAt,
            durationMs: Date.now() - startedAt,
            status: "error",
            errorCode: errorCode(error),
            errorMessage:
                error instanceof Error ? error.message : String(error),
        });
        throw error;
    }
}

function traceStart(view: TraceView): number {
    return view.steps.length > 0
        ? Math.min(...view.steps.map((step) => step.startedAt))
        : 0;
}

export interface OutboxEnvelope<TPayload> {
    correlationId: string;
    tenantId: string;
    type: string;
    payload: TPayload;
    enqueuedAt: number;
}

/**
 * The correlation id is created at the API edge and travels with the outbox
 * row and the job, so one id follows a transaction API -> outbox -> worker.
 */
export function createOutboxEnvelope<TPayload>(input: {
    correlationId: string;
    tenantId: string;
    type: string;
    payload: TPayload;
}): OutboxEnvelope<TPayload> {
    return {
        ...input,
        tenantId: input.tenantId.toLowerCase(),
        enqueuedAt: Date.now(),
    };
}
