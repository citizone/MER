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
import { TradeInService } from "../../application/trade-in.service";
import type {
    TradeInConditionGrade,
    TradeInValuationStatus,
} from "../../domain/trade-in";
import { TRADE_IN_PERMISSION } from "./permission";

interface ConfigBody {
    conditionFactors?: Partial<Record<TradeInConditionGrade, number>>;
    tierBonusCap?: number;
    collectionWindowDays?: number;
    actorId?: string;
}

interface SubsidyBody {
    targetModelPattern: string;
    subsidyAmount: number;
    actorId?: string;
}

interface ValuationBody {
    customerId?: string;
    deviceModel: string;
    deviceSerial?: string;
    conditionGrade: TradeInConditionGrade;
    basePrice: number;
    targetModel?: string;
    orderReference?: string;
    salePrice?: number;
    warehouseId?: string;
    usedSkuCode?: string;
    collectionWindowDays?: number;
    actorId?: string;
}

/**
 * Trade-in API (GAP-03): grade-factor configuration, target-model
 * subsidies and the valuation → accept → collect flow for old-device
 * buy-back. Lists follow the ARCH-03 standard pagination.
 */
@Controller({ path: "orgs/:orgId/trade-in", version: "1" })
export class TradeInController {
    constructor(
        @Inject(TradeInService) private readonly tradeIn: TradeInService,
    ) {}

    @Get("condition-grades")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.read")
    async getConfig(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
        return { data: this.tradeIn.getConfig(orgId) };
    }

    @Put("condition-grades")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.manage")
    async updateConfig(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: ConfigBody,
    ) {
        return {
            data: this.tradeIn.updateConfig(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("subsidies")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.read")
    async listSubsidies(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return { data: this.tradeIn.listSubsidyRules(orgId, { page, pageSize }) };
    }

    @Post("subsidies")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.manage")
    async upsertSubsidy(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: SubsidyBody,
    ) {
        return {
            data: this.tradeIn.upsertSubsidyRule(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("valuations/expire-overdue")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.manage")
    async expireOverdue(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { asOf?: number },
    ) {
        return {
            data: this.tradeIn.expireOverdueValuations(orgId, {
                asOf: body?.asOf,
            }),
        };
    }

    @Post("valuations")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.manage")
    async createValuation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: ValuationBody,
    ) {
        return {
            data: this.tradeIn.createValuation(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("valuations")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.read")
    async listValuations(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("status") status?: TradeInValuationStatus,
        @Query("customerId") customerId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.tradeIn.listValuations(
                orgId,
                { status, customerId },
                { page, pageSize },
            ),
        };
    }

    @Get("valuations/:valuationId")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.read")
    async getValuation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("valuationId", new ParseUUIDPipe()) valuationId: string,
    ) {
        return { data: this.tradeIn.getValuation(orgId, valuationId) };
    }

    @Post("valuations/:valuationId/accept")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.manage")
    async acceptValuation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("valuationId", new ParseUUIDPipe()) valuationId: string,
        @Body()
        body: { orderReference?: string; salePrice?: number; actorId?: string },
    ) {
        return {
            data: this.tradeIn.acceptValuation(orgId, valuationId, body ?? {}, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("valuations/:valuationId/collect")
    @SetMetadata(TRADE_IN_PERMISSION, "trade-in.manage")
    async collectValuation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("valuationId", new ParseUUIDPipe()) valuationId: string,
        @Body() body: { warehouseId?: string; actorId?: string },
    ) {
        return {
            data: this.tradeIn.collectValuation(orgId, valuationId, body ?? {}, {
                actorId: body?.actorId,
            }),
        };
    }
}
