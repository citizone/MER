import {
    Body,
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Post,
    Put,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { SupportWarrantyService } from "../../application/support-warranty.service";
import type {
    ClaimStatus,
    IssueType,
    SerialSourceType,
} from "../../domain/support-warranty";
import { SUPPORT_WARRANTY_PERMISSION } from "./permission";

interface SerialBody {
    serial: string;
    sku: string;
    category?: string;
    customerId?: string;
    sourceType?: SerialSourceType;
    sourceId?: string;
    parentSerial?: string;
    soldAt?: number;
    warrantyMonths?: number;
    actorId?: string;
}

/**
 * Support & warranty API (SUP): service centres, the tenant warranty
 * policy, the serial registry with its coverage lookup, extended packs
 * and the claim workflow (GAP-09).
 */
@Controller({ path: "orgs/:orgId/support", version: "1" })
export class SupportWarrantyController {
    constructor(
        @Inject(SupportWarrantyService)
        private readonly support: SupportWarrantyService,
    ) {}

    @Post("centers")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async createCenter(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { name: string; address?: string; actorId?: string },
    ) {
        return {
            data: this.support.createCenter(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("centers")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async listCenters(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return { data: this.support.listCenters(orgId, { page, pageSize }) };
    }

    @Get("policy")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async getPolicy(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
        return { data: this.support.getPolicy(orgId) };
    }

    @Put("policy")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async updatePolicy(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            exchangeWindowDays?: number;
            categoryExchangeWindows?: Record<string, number>;
            actorId?: string;
        },
    ) {
        return {
            data: this.support.updatePolicy(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("serials")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async registerSerial(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: SerialBody,
    ) {
        return {
            data: this.support.registerSerial(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("serials/from-sale")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async registerSerialsFromSale(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            sourceType: SerialSourceType;
            sourceId: string;
            customerId?: string;
            soldAt?: number;
            lines: {
                serial: string;
                sku: string;
                category?: string;
                warrantyMonths?: number;
                parentSerial?: string;
            }[];
            actorId?: string;
        },
    ) {
        return {
            data: this.support.registerSerialsFromSale(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("serials")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async listSerials(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("customerId") customerId?: string,
        @Query("sku") sku?: string,
        @Query("status") status?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.support.listSerials(
                orgId,
                {
                    customerId,
                    sku,
                    status:
                        status === "active" ||
                        status === "exchanged" ||
                        status === "retired"
                            ? status
                            : undefined,
                },
                { page, pageSize },
            ),
        };
    }

    @Get("serials/:serialId")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async getSerial(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("serialId", new ParseUUIDPipe()) serialId: string,
    ) {
        return { data: this.support.getSerial(orgId, serialId) };
    }

    @Get("lookup/:serial")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async lookupSerial(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("serial") serial: string,
        @Query("at") at?: string,
    ) {
        return {
            data: this.support.lookupSerial(orgId, serial, {
                at: at === undefined ? undefined : Number(at),
            }),
        };
    }

    @Post("serials/:serialId/extended-warranty")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async sellExtendedWarranty(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("serialId", new ParseUUIDPipe()) serialId: string,
        @Body()
        body: { extraMonths: number; fee: number; actorId?: string },
    ) {
        return {
            data: this.support.sellExtendedWarranty(orgId, serialId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("packs")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async listPacks(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("serialId") serialId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.support.listPacks(
                orgId,
                { serialId },
                { page, pageSize },
            ),
        };
    }

    @Post("claims")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async createClaim(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            serial: string;
            issue: string;
            issueType?: IssueType;
            centerId?: string;
            reportedAt?: number;
            actorId?: string;
        },
    ) {
        return {
            data: this.support.createClaim(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("claims")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async listClaims(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("status") status?: ClaimStatus,
        @Query("serialId") serialId?: string,
        @Query("centerId") centerId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.support.listClaims(
                orgId,
                { status, serialId, centerId },
                { page, pageSize },
            ),
        };
    }

    @Get("claims/:claimId")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.read")
    async getClaim(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("claimId", new ParseUUIDPipe()) claimId: string,
    ) {
        return { data: this.support.getClaim(orgId, claimId) };
    }

    @Post("claims/:claimId/diagnose")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async diagnoseClaim(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("claimId", new ParseUUIDPipe()) claimId: string,
        @Body()
        body: { diagnosis: string; estimatedCost?: number; actorId?: string },
    ) {
        return {
            data: this.support.diagnoseClaim(orgId, claimId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("claims/:claimId/start-repair")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async startRepair(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("claimId", new ParseUUIDPipe()) claimId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.support.startRepair(orgId, claimId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("claims/:claimId/complete")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async completeClaim(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("claimId", new ParseUUIDPipe()) claimId: string,
        @Body() body: { actualCost: number; actorId?: string },
    ) {
        return {
            data: this.support.completeClaim(orgId, claimId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("claims/:claimId/reject")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async rejectClaim(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("claimId", new ParseUUIDPipe()) claimId: string,
        @Body() body: { reason: string; actorId?: string },
    ) {
        return {
            data: this.support.rejectClaim(orgId, claimId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("claims/:claimId/approve-exchange")
    @SetMetadata(SUPPORT_WARRANTY_PERMISSION, "support-warranty.manage")
    async approveExchange(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("claimId", new ParseUUIDPipe()) claimId: string,
        @Body() body: { replacementSerial?: string; actorId?: string },
    ) {
        return {
            data: this.support.approveExchange(orgId, claimId, body ?? {}, {
                actorId: body?.actorId,
            }),
        };
    }
}
