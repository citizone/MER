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
import { B2bSalesService } from "../../application/b2b-sales.service";
import type {
    B2bInvoiceStatus,
    B2bOrderStatus,
    QuotationStatus,
} from "../../domain/b2b-sales";
import { B2B_SALES_PERMISSION } from "./permission";

interface QuotationBody {
    customerId: string;
    warehouseId: string;
    lines: {
        sku: string;
        quantity: number;
        unitPrice?: number;
        vatRate?: number;
    }[];
    validUntil?: number;
    validityDays?: number;
    actorId?: string;
}

/**
 * B2B sales API (SAL): segment price list, quotations, orders and
 * credit invoices for business customers.
 */
@Controller({ path: "orgs/:orgId/b2b", version: "1" })
export class B2bSalesController {
    constructor(
        @Inject(B2bSalesService) private readonly b2b: B2bSalesService,
    ) {}

    @Post("price-list")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
    async setPrice(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: { segmentId?: string | null; sku: string; unitPrice: number },
    ) {
        return { data: this.b2b.setPriceListEntry(orgId, body) };
    }

    @Get("price-list")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
    async listPrices(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("sku") sku?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.b2b.listPriceList(orgId, { sku }, { page, pageSize }),
        };
    }

    @Post("quotations")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
    async createQuotation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: QuotationBody,
    ) {
        return {
            data: this.b2b.createQuotation(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("quotations")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
    async listQuotations(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("customerId") customerId?: string,
        @Query("status") status?: QuotationStatus,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.b2b.listQuotations(
                orgId,
                { customerId, status },
                { page, pageSize },
            ),
        };
    }

    @Get("quotations/:quotationId")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
    async getQuotation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("quotationId", new ParseUUIDPipe()) quotationId: string,
    ) {
        return { data: this.b2b.getQuotation(orgId, quotationId) };
    }

    @Post("quotations/:quotationId/send")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
    async sendQuotation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("quotationId", new ParseUUIDPipe()) quotationId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.b2b.sendQuotation(orgId, quotationId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("quotations/:quotationId/accept")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
    async acceptQuotation(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("quotationId", new ParseUUIDPipe()) quotationId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.b2b.acceptQuotation(orgId, quotationId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("quotations/:quotationId/orders")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
    async createOrder(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("quotationId", new ParseUUIDPipe()) quotationId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.b2b.createOrderFromQuotation(orgId, quotationId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Get("orders")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
    async listOrders(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("customerId") customerId?: string,
        @Query("status") status?: B2bOrderStatus,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.b2b.listOrders(
                orgId,
                { customerId, status },
                { page, pageSize },
            ),
        };
    }

    @Get("orders/:orderId")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
    async getOrder(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("orderId", new ParseUUIDPipe()) orderId: string,
    ) {
        return { data: this.b2b.getOrder(orgId, orderId) };
    }

    @Post("orders/:orderId/deliver")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
    async deliverOrder(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("orderId", new ParseUUIDPipe()) orderId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.b2b.deliverOrder(orgId, orderId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("orders/:orderId/invoices")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
    async issueInvoice(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("orderId", new ParseUUIDPipe()) orderId: string,
        @Body() body: { dueDays?: number; actorId?: string },
    ) {
        return {
            data: this.b2b.issueInvoice(
                orgId,
                orderId,
                { dueDays: body?.dueDays },
                { actorId: body?.actorId },
            ),
        };
    }

    @Get("invoices")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
    async listInvoices(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("customerId") customerId?: string,
        @Query("status") status?: B2bInvoiceStatus,
        @Query("orderId") orderId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.b2b.listInvoices(
                orgId,
                { customerId, status, orderId },
                { page, pageSize },
            ),
        };
    }

    @Get("invoices/:invoiceId")
    @SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
    async getInvoice(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("invoiceId", new ParseUUIDPipe()) invoiceId: string,
    ) {
        return { data: this.b2b.getInvoice(orgId, invoiceId) };
    }
}
