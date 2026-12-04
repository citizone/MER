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
import { CatalogInventoryService } from "../../application/catalog-inventory.service";
import { CATALOG_INVENTORY_PERMISSION } from "./permission";

interface WarehouseBody {
    code: string;
    name: string;
    actorId?: string;
}

interface MovementBody {
    warehouseId: string;
    sku: string;
    quantity: number;
    referenceType?: string;
    referenceId?: string;
    reason?: string;
    actorId?: string;
}

/**
 * Inventory API (INV): warehouses, balances, the stock movement ledger
 * and every stock-changing operation. Lists follow the ARCH-03 standard
 * pagination; writes declare the catalog-inventory.manage permission.
 */
@Controller({ path: "orgs/:orgId/inventory", version: "1" })
export class CatalogInventoryController {
    constructor(
        @Inject(CatalogInventoryService)
        private readonly inventory: CatalogInventoryService,
    ) {}

    @Post("warehouses")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async createWarehouse(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: WarehouseBody,
    ) {
        return { data: this.inventory.createWarehouse(orgId, body) };
    }

    @Get("warehouses")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
    async listWarehouses(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
        return { data: this.inventory.listWarehouses(orgId) };
    }

    @Get("warehouses/:warehouseId")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
    async getWarehouse(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("warehouseId", new ParseUUIDPipe()) warehouseId: string,
    ) {
        return { data: this.inventory.getWarehouse(orgId, warehouseId) };
    }

    @Get("balances")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
    async listBalances(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("warehouseId") warehouseId?: string,
        @Query("sku") sku?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.inventory.listBalances(
                orgId,
                { warehouseId, sku },
                { page, pageSize },
            ),
        };
    }

    /** GAP-13: balances split into new vs used stock (report, unpaginated). */
    @Get("balances/by-condition")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
    async listBalancesByCondition(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("warehouseId") warehouseId?: string,
    ) {
        return {
            data: await this.inventory.listBalancesByCondition(orgId, {
                warehouseId,
            }),
        };
    }

    @Get("movements")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
    async listMovements(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("warehouseId") warehouseId?: string,
        @Query("sku") sku?: string,
        @Query("referenceId") referenceId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.inventory.listMovements(
                orgId,
                { warehouseId, sku, referenceId },
                { page, pageSize },
            ),
        };
    }

    @Post("receipts")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async receive(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: MovementBody,
    ) {
        return { data: this.inventory.receiveStock(orgId, body) };
    }

    @Post("issues")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async issue(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: MovementBody,
    ) {
        return { data: this.inventory.issueStock(orgId, body) };
    }

    @Post("adjustments")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async adjust(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: MovementBody & { delta: number },
    ) {
        return { data: this.inventory.adjustStock(orgId, body) };
    }

    @Post("transfers")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async transfer(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            fromWarehouseId: string;
            toWarehouseId: string;
            sku: string;
            quantity: number;
            actorId?: string;
        },
    ) {
        return { data: this.inventory.transferStock(orgId, body) };
    }

    @Post("reservations")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async reserve(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: MovementBody,
    ) {
        return { data: this.inventory.reserveStock(orgId, body) };
    }

    @Post("reservations/release")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async release(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: MovementBody,
    ) {
        return { data: this.inventory.releaseStock(orgId, body) };
    }

    @Put("thresholds")
    @SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
    async setThreshold(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { warehouseId: string; sku: string; threshold: number },
    ) {
        return { data: this.inventory.setLowStockThreshold(orgId, body) };
    }
}
