import {
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    SetMetadata,
} from "@nestjs/common";
import { GetMetricsSnapshot } from "../../application/get-metrics";
import { ListModules } from "../../application/list-modules";
import { TRACE_READ_PERMISSION } from "./permission";

/**
 * Operations read API (ARCH-18): tenant metrics snapshot and the module
 * registry. Both are read-only platform views guarded by
 * architecture-operations.read.
 */
@Controller({ path: "orgs/:orgId/operations", version: "1" })
export class OperationsController {
    constructor(
        @Inject(GetMetricsSnapshot)
        private readonly metrics: GetMetricsSnapshot,
        @Inject(ListModules) private readonly modules: ListModules,
    ) {}

    @Get("metrics")
    @SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
    async metricsSnapshot(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
        return { data: this.metrics.execute(orgId) };
    }

    @Get("modules")
    @SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
    async moduleRegistry() {
        return { data: this.modules.execute() };
    }
}
