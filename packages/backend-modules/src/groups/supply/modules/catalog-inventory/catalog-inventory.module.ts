import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogModule } from "../../../ecommerce/modules/catalog/catalog.module";
import { ManageProducts } from "../../../ecommerce/modules/catalog/application/manage-products";
import { CatalogInventoryService } from "./application/catalog-inventory.service";
import { InMemoryInventoryStore } from "./application/inventory-store";
import { CatalogInventoryController } from "./presentation/http/catalog-inventory.controller";

/**
 * Imports AuditActivityModule so stock movements are written into the
 * same AuditStore instance the audit-log endpoints query. Domain events
 * are emitted when callers construct the service with an OutboxStore
 * (see the POS checkout orchestration); the REST surface itself only
 * needs the audit dep. GAP-13 also imports the catalog module so the
 * new/used stock split can resolve SKU conditions through
 * ManageProducts. GAP-15 closes the loop in the other direction: this
 * module wires its balance view into ManageProducts as the faceted
 * search stock lookup (the catalog module cannot import this one —
 * that would be a cycle — so the wiring provider lives here).
 */
@Module({
	imports: [AuditActivityModule, CatalogModule],
	controllers: [CatalogInventoryController],
	providers: [
		{
			provide: InMemoryInventoryStore,
			useFactory: () => new InMemoryInventoryStore(),
		},
		{
			provide: CatalogInventoryService,
			inject: [InMemoryInventoryStore, AuditStore, ManageProducts],
			useFactory: (
				store: InMemoryInventoryStore,
				audit: AuditStore,
				catalog: ManageProducts,
			) => new CatalogInventoryService(store, { audit, catalog }),
		},
		{
			provide: "CATALOG_FACET_STOCK_LOOKUP_WIRING",
			inject: [ManageProducts, CatalogInventoryService],
			useFactory: (
				catalog: ManageProducts,
				inventory: CatalogInventoryService,
			) => {
				catalog.setStockLookup({
					async availableQuantity(tenantId, sku) {
						const page = inventory.listBalances(
							tenantId,
							{ sku },
							{ page: 1, pageSize: 200 },
						);
						if (page.total === 0) return undefined;
						return page.items.reduce(
							(sum, balance) => sum + balance.available,
							0,
						);
					},
				});
				return true;
			},
		},
	],
	exports: [CatalogInventoryService, InMemoryInventoryStore],
})
export class CatalogInventoryModule {}
