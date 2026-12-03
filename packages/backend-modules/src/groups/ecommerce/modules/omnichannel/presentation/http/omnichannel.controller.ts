import {
    Body,
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { OmnichannelService } from "../../application/omnichannel.service";
import type { ChannelType } from "../../domain/omnichannel";
import { OMNICHANNEL_PERMISSION } from "./permission";

interface ChannelBody {
    type: ChannelType;
    name: string;
    warehouseId: string;
    stockBuffer?: number;
    actorId?: string;
}

interface ImportBody {
    channelId: string;
    externalOrderId: string;
    customerId?: string;
    customer?: { name: string; phone?: string; email?: string };
    lines: {
        sku: string;
        quantity: number;
        unitPrice: number;
        vatRate?: number;
    }[];
    actorId?: string;
}

/**
 * Omnichannel API (OMNI): sales channels, live channel availability
 * and external order import (idempotent per channel + external id).
 */
@Controller({ path: "orgs/:orgId/omnichannel", version: "1" })
export class OmnichannelController {
    constructor(
        @Inject(OmnichannelService) private readonly omni: OmnichannelService,
    ) {}

    @Post("channels")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
    async createChannel(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: ChannelBody,
    ) {
        return {
            data: this.omni.createChannel(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("channels")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
    async listChannels(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("type") type?: ChannelType,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.omni.listChannels(orgId, { type }, { page, pageSize }),
        };
    }

    @Get("channels/:channelId")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
    async getChannel(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("channelId", new ParseUUIDPipe()) channelId: string,
    ) {
        return { data: this.omni.getChannel(orgId, channelId) };
    }

    @Patch("channels/:channelId")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
    async updateChannel(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("channelId", new ParseUUIDPipe()) channelId: string,
        @Body()
        body: {
            name?: string;
            warehouseId?: string;
            stockBuffer?: number;
            active?: boolean;
        },
    ) {
        return { data: this.omni.updateChannel(orgId, channelId, body) };
    }

    @Get("channels/:channelId/availability")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
    async getAvailability(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("channelId", new ParseUUIDPipe()) channelId: string,
    ) {
        return { data: this.omni.getChannelAvailability(orgId, channelId) };
    }

    @Post("orders/import")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
    async importOrder(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: ImportBody,
    ) {
        return {
            data: this.omni.importOrder(orgId, body, { actorId: body.actorId }),
        };
    }

    @Get("orders")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
    async listOrders(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("channelId") channelId?: string,
        @Query("customerId") customerId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.omni.listOrders(
                orgId,
                { channelId, customerId },
                { page, pageSize },
            ),
        };
    }

    @Get("orders/:orderId")
    @SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
    async getOrder(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("orderId", new ParseUUIDPipe()) orderId: string,
    ) {
        return { data: this.omni.getOrder(orgId, orderId) };
    }
}
