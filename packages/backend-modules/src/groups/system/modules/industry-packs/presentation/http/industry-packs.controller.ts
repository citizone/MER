import {
    Body,
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { IndustryPacksService } from "../../application/industry-packs.service";
import { INDUSTRY_PACKS_PERMISSION } from "./permission";

/**
 * Industry packs API (ENT): the built-in trade templates, their
 * comparison, and the per-tenant application registry.
 */
@Controller({ path: "orgs/:orgId/industry-packs", version: "1" })
export class IndustryPacksController {
    constructor(
        @Inject(IndustryPacksService)
        private readonly packs: IndustryPacksService,
    ) {}

    @Get()
    @SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
    async listPacks() {
        return { data: this.packs.listPacks() };
    }

    @Get("compare")
    @SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
    async comparePacks(@Query("a") a?: string, @Query("b") b?: string) {
        return { data: this.packs.comparePacks(a ?? "", b ?? "") };
    }

    @Get("applications")
    @SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
    async listApplications(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.packs.listApplications(orgId, { page, pageSize }),
        };
    }

    @Get("configuration")
    @SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
    async getTenantConfiguration(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
    ) {
        return { data: this.packs.getTenantConfiguration(orgId) };
    }

    @Get(":code")
    @SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
    async getPack(@Param("code") code: string) {
        return { data: this.packs.getPack(code) };
    }

    @Post(":code/apply")
    @SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.manage")
    async applyPack(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("code") code: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.packs.applyPack(orgId, code, {
                actorId: body?.actorId,
            }),
        };
    }
}
