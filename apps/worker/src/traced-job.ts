import { TraceStore, traceStep } from "@mer/backend-platform";
import type { OutboxEnvelope } from "@mer/backend-platform";

/**
 * Worker-side half of correlation tracing (ARCH-06): every job handler runs
 * inside a trace step keyed by the envelope's correlation id, so a failure
 * in a background job is findable from the id created at the API edge.
 */
export async function runTracedJob<T>(
    store: TraceStore,
    envelope: OutboxEnvelope<unknown>,
    stepName: string,
    handler: () => Promise<T> | T,
): Promise<T> {
    return traceStep(
        store,
        envelope.tenantId,
        envelope.correlationId,
        stepName,
        "worker",
        handler,
    );
}
