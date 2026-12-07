/**
 * Supply group barrel (Notion group E — products & inventory).
 *
 * Modules in this group own physical stock: the catalog-inventory
 * ledger every sales channel draws from. See
 * docs/modules/backend-modules.md for the group taxonomy.
 * NOTE: this barrel is not yet re-exported from
 * packages/backend-modules/src/public.ts — see the batch-1
 * registration checklist.
 */
export { CatalogInventoryModule } from "./modules/catalog-inventory/catalog-inventory.module";
export { CATALOG_INVENTORY_PERMISSION } from "./modules/catalog-inventory/presentation/http/permission";
export { CatalogInventoryService } from "./modules/catalog-inventory/application/catalog-inventory.service";
export { InMemoryInventoryStore } from "./modules/catalog-inventory/application/inventory-store";
export { PurchasingModule } from "./modules/purchasing/purchasing.module";
export { PURCHASING_PERMISSION } from "./modules/purchasing/presentation/http/permission";
export { PurchasingService } from "./modules/purchasing/application/purchasing.service";
export { InMemoryPurchasingStore } from "./modules/purchasing/application/purchasing-store";
export { AdvancedWarehouseModule } from "./modules/advanced-warehouse/advanced-warehouse.module";
export { ADVANCED_WAREHOUSE_PERMISSION } from "./modules/advanced-warehouse/presentation/http/permission";
export { AdvancedWarehouseService } from "./modules/advanced-warehouse/application/advanced-warehouse.service";
export { InMemoryAdvancedWarehouseStore } from "./modules/advanced-warehouse/application/advanced-warehouse-store";
export { LogisticsFulfilmentModule } from "./modules/logistics-fulfilment/logistics-fulfilment.module";
export { LOGISTICS_PERMISSION } from "./modules/logistics-fulfilment/presentation/http/permission";
export { LogisticsService } from "./modules/logistics-fulfilment/application/logistics.service";
export { InMemoryLogisticsStore } from "./modules/logistics-fulfilment/application/logistics-store";
export { SupplierPortalModule } from "./modules/supplier-portal/supplier-portal.module";
export { SUPPLIER_PORTAL_PERMISSION } from "./modules/supplier-portal/presentation/http/permission";
export { SupplierPortalService } from "./modules/supplier-portal/application/supplier-portal.service";
export { InMemorySupplierPortalStore } from "./modules/supplier-portal/application/supplier-portal-store";
