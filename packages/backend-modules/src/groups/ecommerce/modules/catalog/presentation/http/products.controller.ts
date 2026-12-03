import {
    Body,
    Controller,
    Delete,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { ManageProducts } from "../../application/manage-products";
import type { ProductStatus } from "../../domain/product";
import { PRODUCT_LIST_PERMISSION } from "./permission";

interface ProductListQuery {
    page?: string;
    pageSize?: string;
    q?: string;
    status?: string;
}

interface CreateProductBody {
    sku: string;
    name: string;
}

interface UpdateProductBody {
    sku?: string;
    name?: string;
}

function parseStatus(value?: string): ProductStatus | undefined {
    return value === "active" || value === "closed" ? value : undefined;
}

/**
 * Catalog product API (ARCH-03 standard, ARCH-18 completion): paginated
 * list with basic filters, get, create, update and a soft-close delete.
 * Every handler declares its permission through the shared metadata key;
 * reads use catalog.product.read, writes catalog.product.manage.
 */
@Controller({ path: "orgs/:orgId/products", version: "1" })
export class ProductsController {
    constructor(
        @Inject(ManageProducts) private readonly products: ManageProducts,
    ) {}

    @Get()
    @SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
    async list(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query() query: ProductListQuery,
    ) {
        return {
            data: await this.products.list(
                orgId,
                { search: query.q, status: parseStatus(query.status) },
                { page: query.page, pageSize: query.pageSize },
            ),
        };
    }

    @Get(":productId")
    @SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
    async get(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("productId", new ParseUUIDPipe()) productId: string,
    ) {
        return { data: await this.products.get(orgId, productId) };
    }

    @Post()
    @SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
    async create(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: CreateProductBody,
    ) {
        return { data: await this.products.create(orgId, body) };
    }

    @Patch(":productId")
    @SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
    async update(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("productId", new ParseUUIDPipe()) productId: string,
        @Body() body: UpdateProductBody,
    ) {
        return { data: await this.products.update(orgId, productId, body) };
    }

    /** Soft delete: closes the product; the record (and its history) stays. */
    @Delete(":productId")
    @SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
    async close(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("productId", new ParseUUIDPipe()) productId: string,
    ) {
        return { data: await this.products.close(orgId, productId) };
    }
}
