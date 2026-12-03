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
import { DeliveryCodService } from "../../application/delivery-cod.service";
import type {
    DeliverySourceType,
    DeliveryStatus,
} from "../../domain/delivery-cod";
import { DELIVERY_COD_PERMISSION } from "./permission";

interface DeliveryBody {
    sourceType: DeliverySourceType;
    sourceId: string;
    address: string;
    shippingFee?: number;
    codAmount?: number;
    shipperId?: string;
    shipperName?: string;
    actorId?: string;
}

/**
 * Delivery & COD API (LOG): deliveries over POS/B2B/omnichannel
 * orders, the transport lifecycle with proof of delivery, and COD
 * reconciliation per shipper.
 */
@Controller({ path: "orgs/:orgId/delivery", version: "1" })
export class DeliveryCodController {
    constructor(
        @Inject(DeliveryCodService)
        private readonly delivery: DeliveryCodService,
    ) {}

    @Post("deliveries")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async createDelivery(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: DeliveryBody,
    ) {
        return {
            data: this.delivery.createDelivery(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("deliveries")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
    async listDeliveries(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("sourceType") sourceType?: DeliverySourceType,
        @Query("sourceId") sourceId?: string,
        @Query("status") status?: DeliveryStatus,
        @Query("shipperId") shipperId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.delivery.listDeliveries(
                orgId,
                { sourceType, sourceId, status, shipperId },
                { page, pageSize },
            ),
        };
    }

    @Get("deliveries/:deliveryId")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
    async getDelivery(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
    ) {
        return { data: this.delivery.getDelivery(orgId, deliveryId) };
    }

    @Post("deliveries/:deliveryId/assign")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async assignShipper(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
        @Body()
        body: { shipperId?: string; shipperName?: string; actorId?: string },
    ) {
        return {
            data: this.delivery.assignShipper(orgId, deliveryId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("deliveries/:deliveryId/pick")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async markPicked(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.delivery.markPicked(orgId, deliveryId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("deliveries/:deliveryId/dispatch")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async markDispatched(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.delivery.markDispatched(orgId, deliveryId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("deliveries/:deliveryId/deliver")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async markDelivered(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
        @Body()
        body: { receiverName: string; note?: string; actorId?: string },
    ) {
        return {
            data: this.delivery.markDelivered(orgId, deliveryId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("deliveries/:deliveryId/fail")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async markFailed(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
        @Body() body: { reason: string; actorId?: string },
    ) {
        return {
            data: this.delivery.markFailed(orgId, deliveryId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("deliveries/:deliveryId/return")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async markReturned(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.delivery.markReturned(orgId, deliveryId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Get("cod/summary")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
    async getCodSummary(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("shipperId") shipperId?: string,
        @Query("shipperName") shipperName?: string,
    ) {
        return {
            data: this.delivery.getCodSummary(orgId, {
                shipperId,
                shipperName,
            }),
        };
    }

    @Post("cod/remittances")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
    async createRemittance(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            shipperId?: string;
            shipperName?: string;
            deliveryIds: string[];
            remittedAmount: number;
            actorId?: string;
        },
    ) {
        return {
            data: this.delivery.createRemittance(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("cod/remittances")
    @SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
    async listRemittances(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("shipperId") shipperId?: string,
        @Query("shipperName") shipperName?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.delivery.listRemittances(
                orgId,
                { shipperId, shipperName },
                { page, pageSize },
            ),
        };
    }
}
