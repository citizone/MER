import { TraceStore } from "@mer/backend-platform";
import type { PaginatedResult, TraceView } from "@mer/backend-platform";

export interface TraceListFilter {
    /** Epoch milliseconds, inclusive lower bound on the trace start. */
    from?: number;
    /** Epoch milliseconds, inclusive upper bound on the trace start. */
    to?: number;
}

/** Paginated trace listing for one tenant (ARCH-18). */
export class ListTraces {
    constructor(private readonly traces: TraceStore) {}

    execute(
        tenantId: string,
        filter: TraceListFilter = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<TraceView> {
        return this.traces.listTraces(tenantId, filter, pageInput);
    }
}
