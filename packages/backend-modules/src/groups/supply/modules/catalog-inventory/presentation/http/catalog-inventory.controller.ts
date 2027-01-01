import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	Patch,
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
	/** PIM-01: trade unit the quantity is expressed in (converted to base units). */
	unit?: string;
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

	@Patch("warehouses/:warehouseId")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async updateWarehouse(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("warehouseId", new ParseUUIDPipe()) warehouseId: string,
		@Body() body: { name?: string; active?: boolean; actorId?: string },
	) {
		return {
			data: this.inventory.updateWarehouse(orgId, warehouseId, body),
		};
	}

	/** Soft delete: deactivates; refused while stock remains (409). */
	@Delete("warehouses/:warehouseId")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async deleteWarehouse(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("warehouseId", new ParseUUIDPipe()) warehouseId: string,
	) {
		return {
			data: this.inventory.deleteWarehouse(orgId, warehouseId),
		};
	}

	@Get("balances")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async listBalances(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("sku") sku?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.inventory.listBalances(
				orgId,
				{ warehouseId, sku, search },
				{ page, pageSize },
			),
		};
	}

	/** PIM-01: one balance expressed in a trade unit of the SKU. */
	@Get("balances/in-unit")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async getBalanceInUnit(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId: string,
		@Query("sku") sku: string,
		@Query("unit") unit: string,
	) {
		return {
			data: await this.inventory.getBalanceInUnit(
				orgId,
				warehouseId,
				sku,
				unit,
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

	/** INV-UP26: SKUs projected to run out within the lead time. */
	@Get("replenishment-suggestions")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async replenishmentSuggestions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("leadTimeDays") leadTimeDays?: string,
		@Query("coverDays") coverDays?: string,
	) {
		return {
			data: this.inventory.getReplenishmentSuggestions(orgId, {
				warehouseId,
				leadTimeDays:
					leadTimeDays === undefined ? undefined : Number(leadTimeDays),
				coverDays:
					coverDays === undefined ? undefined : Number(coverDays),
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
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.inventory.listMovements(
				orgId,
				{ warehouseId, sku, referenceId, search },
				{ page, pageSize },
			),
		};
	}

	/** Stock in/out/net chart series by day/week/month/quarter/year. */
	@Get("movements/time-series")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async getMovementTimeSeries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("granularity") granularity?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("sku") sku?: string,
		@Query("type") type?: string,
	) {
		return {
			data: this.inventory.getMovementTimeSeries(orgId, {
				granularity,
				from,
				to,
				warehouseId,
				sku,
				type,
			}),
		};
	}

	@Post("receipts")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async receive(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: MovementBody,
	) {
		// PIM-01: a quantity in a trade unit is converted to base
		// units through the catalog conversion before it is recorded.
		if (body.unit !== undefined) {
			return {
				data: await this.inventory.receiveStockInUnit(orgId, {
					...body,
					unit: body.unit,
				}),
			};
		}
		return { data: this.inventory.receiveStock(orgId, body) };
	}

	@Post("issues")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async issue(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: MovementBody,
	) {
		if (body.unit !== undefined) {
			return {
				data: await this.inventory.issueStockInUnit(orgId, {
					...body,
					unit: body.unit,
				}),
			};
		}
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

	// ── INV-EXPIRY-01: lots, per-category thresholds, FEFO ─────────────

	@Post("lots")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async receiveLot(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: MovementBody & { lotCode: string; expiryDate: number },
	) {
		return { data: this.inventory.receiveLotStock(orgId, body) };
	}

	@Get("lots")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async listLots(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("sku") sku?: string,
		@Query("search") search?: string,
	) {
		return {
			data: this.inventory.listLots(orgId, { warehouseId, sku, search }),
		};
	}

	@Post("expiry-thresholds")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async setExpiryThreshold(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { categoryId: string; warningDays: number },
	) {
		return { data: this.inventory.setExpiryThreshold(orgId, body) };
	}

	@Get("expiry-thresholds")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async listExpiryThresholds(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.inventory.listExpiryThresholds(orgId) };
	}

	@Delete("expiry-thresholds/:categoryId")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async deleteExpiryThreshold(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("categoryId") categoryId: string,
	) {
		this.inventory.deleteExpiryThreshold(orgId, categoryId);
		return { data: { deleted: true } };
	}

	@Get("expiry-report")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async expiryReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("withinDays") withinDays?: string,
	) {
		return {
			data: await this.inventory.getExpiryReport(orgId, {
				warehouseId,
				withinDays:
					withinDays === undefined ? undefined : Number(withinDays),
			}),
		};
	}

	@Get("fefo-suggestion")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async fefoSuggestion(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId: string,
		@Query("sku") sku: string,
		@Query("quantity") quantity: string,
	) {
		return {
			data: this.inventory.suggestFefoAllocation(orgId, {
				warehouseId,
				sku,
				quantity: Number(quantity),
			}),
		};
	}

	@Post("expiry-scan")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async expiryScan(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: await this.inventory.scanExpiryWarnings(orgId, body ?? {}),
		};
	}
}
