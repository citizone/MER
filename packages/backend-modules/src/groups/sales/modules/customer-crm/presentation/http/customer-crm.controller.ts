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
import { CustomerCrmService } from "../../application/customer-crm.service";
import type { CustomerType } from "../../domain/customer";
import { CUSTOMER_CRM_PERMISSION } from "./permission";

interface CreateCustomerBody {
    type: CustomerType;
    name: string;
    phone?: string;
    email?: string;
    taxCode?: string;
    address?: string;
    actorId?: string;
}

/**
 * Customer API (CRM): master record, segments, loyalty and purchase
 * history. Static routes (segments, merge) are declared before the
 * :customerId routes so they are never captured as an id.
 */
@Controller({ path: "orgs/:orgId/customers", version: "1" })
export class CustomerCrmController {
    constructor(
        @Inject(CustomerCrmService)
        private readonly customers: CustomerCrmService,
    ) {}

    @Post()
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
    async create(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: CreateCustomerBody,
    ) {
        return {
            data: this.customers.createCustomer(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get()
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
    async list(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("segmentId") segmentId?: string,
        @Query("search") search?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.customers.listCustomers(
                orgId,
                { segmentId, search },
                { page, pageSize },
            ),
        };
    }

    @Post("segments")
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
    async createSegment(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { name: string; description?: string },
    ) {
        return { data: this.customers.createSegment(orgId, body) };
    }

    @Get("segments")
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
    async listSegments(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
        return { data: this.customers.listSegments(orgId) };
    }

    @Post("merge")
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
    async merge(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: { primaryId: string; duplicateId: string; actorId?: string },
    ) {
        return {
            data: this.customers.mergeCustomers(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get(":customerId")
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
    async get(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("customerId", new ParseUUIDPipe()) customerId: string,
    ) {
        return { data: this.customers.getCustomer(orgId, customerId) };
    }

    @Patch(":customerId")
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
    async update(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("customerId", new ParseUUIDPipe()) customerId: string,
        @Body()
        body: {
            name?: string;
            phone?: string;
            email?: string;
            taxCode?: string;
            address?: string;
            actorId?: string;
        },
    ) {
        return {
            data: this.customers.updateCustomer(orgId, customerId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post(":customerId/segments")
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
    async assignSegment(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("customerId", new ParseUUIDPipe()) customerId: string,
        @Body() body: { segmentId: string },
    ) {
        return {
            data: this.customers.assignSegment(
                orgId,
                customerId,
                body.segmentId,
            ),
        };
    }

    @Get(":customerId/purchases")
    @SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
    async purchases(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("customerId", new ParseUUIDPipe()) customerId: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.customers.getPurchaseHistory(orgId, customerId, {
                page,
                pageSize,
            }),
        };
    }
}
