import {
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { GetTrace } from "../../application/get-trace";
import { ListTraces } from "../../application/list-traces";
import { TRACE_READ_PERMISSION } from "./permission";

interface TraceListQuery {
    from?: string;
    to?: string;
    page?: string;
    pageSize?: string;
}

function parseTimestamp(value?: string): number | undefined {
    if (!value) return undefined;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? undefined : parsed;
}

@Controller({ path: "orgs/:orgId/traces", version: "1" })
export class TracesController {
    constructor(
        @Inject(GetTrace) private readonly traces: GetTrace,
        @Inject(ListTraces) private readonly listTraces: ListTraces,
    ) {}

    @Get()
    @SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.trace.read")
    async list(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query() query: TraceListQuery,
    ) {
        return {
            data: this.listTraces.execute(
                orgId,
                {
                    from: parseTimestamp(query.from),
                    to: parseTimestamp(query.to),
                },
                { page: query.page, pageSize: query.pageSize },
            ),
        };
    }

    @Get(":correlationId")
    @SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.trace.read")
    async get(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("correlationId", new ParseUUIDPipe()) correlationId: string,
    ) {
        return { data: this.traces.execute(orgId, correlationId) };
    }
}
