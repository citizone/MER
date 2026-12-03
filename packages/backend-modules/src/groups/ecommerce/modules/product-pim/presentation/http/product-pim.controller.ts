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
import { ProductPimService } from "../../application/product-pim.service";
import type { ProfileInput } from "../../application/product-pim.service";
import type {
    AttributeDefinition,
    ProfileStatus,
} from "../../domain/product-pim";
import { PRODUCT_PIM_PERMISSION } from "./permission";

/**
 * Product information management API (PIM): attribute sets by category,
 * rich product profiles with completeness scoring, and the review
 * workflow that gates storefront publishing.
 */
@Controller({ path: "orgs/:orgId/pim", version: "1" })
export class ProductPimController {
    constructor(
        @Inject(ProductPimService)
        private readonly pim: ProductPimService,
    ) {}

    @Post("attribute-sets")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async createAttributeSet(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            name: string;
            category?: string;
            attributes: AttributeDefinition[];
            actorId?: string;
        },
    ) {
        return {
            data: this.pim.createAttributeSet(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("attribute-sets")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
    async listAttributeSets(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return { data: this.pim.listAttributeSets(orgId, { page, pageSize }) };
    }

    @Get("attribute-sets/:setId")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
    async getAttributeSet(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("setId", new ParseUUIDPipe()) setId: string,
    ) {
        return { data: this.pim.getAttributeSet(orgId, setId) };
    }

    @Patch("attribute-sets/:setId")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async updateAttributeSet(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("setId", new ParseUUIDPipe()) setId: string,
        @Body()
        body: {
            name?: string;
            category?: string;
            attributes?: AttributeDefinition[];
            actorId?: string;
        },
    ) {
        return {
            data: this.pim.updateAttributeSet(orgId, setId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("profiles")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async upsertProfile(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: ProfileInput & { productId: string; actorId?: string },
    ) {
        return {
            data: this.pim.upsertProfile(orgId, body.productId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("profiles")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
    async listProfiles(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("status") status?: ProfileStatus,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.pim.listProfiles(orgId, { status }, { page, pageSize }),
        };
    }

    @Get("profiles/by-product/:productId")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
    async getProfileByProduct(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("productId", new ParseUUIDPipe()) productId: string,
    ) {
        return { data: this.pim.getProfileByProduct(orgId, productId) };
    }

    @Get("profiles/:profileId")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
    async getProfile(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("profileId", new ParseUUIDPipe()) profileId: string,
    ) {
        return { data: this.pim.getProfile(orgId, profileId) };
    }

    @Patch("profiles/:profileId")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async updateProfile(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("profileId", new ParseUUIDPipe()) profileId: string,
        @Body() body: ProfileInput & { actorId?: string },
    ) {
        return {
            data: this.pim.updateProfile(orgId, profileId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("profiles/:profileId/submit")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async submitProfile(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("profileId", new ParseUUIDPipe()) profileId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.pim.submitProfile(orgId, profileId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("profiles/:profileId/approve")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async approveProfile(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("profileId", new ParseUUIDPipe()) profileId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.pim.approveProfile(orgId, profileId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("profiles/:profileId/reject")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async rejectProfile(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("profileId", new ParseUUIDPipe()) profileId: string,
        @Body() body: { reason: string; actorId?: string },
    ) {
        return {
            data: this.pim.rejectProfile(orgId, profileId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("profiles/:profileId/reopen")
    @SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
    async reopenProfile(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("profileId", new ParseUUIDPipe()) profileId: string,
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.pim.reopenProfile(orgId, profileId, {
                actorId: body?.actorId,
            }),
        };
    }
}
