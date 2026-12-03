import { ApiError, TraceStore } from "@mer/backend-platform";
import type { TraceView } from "@mer/backend-platform";

export class GetTrace {
    constructor(private readonly traces: TraceStore) {}
    execute(tenantId: string, correlationId: string): TraceView {
        const trace = this.traces.getTrace(tenantId, correlationId);
        if (!trace)
            throw new ApiError(
                "TRACE_NOT_FOUND",
                "No trace found for this correlation id",
                404,
            );
        return trace;
    }
}
