export { CatalogInventoryModule } from "./catalog-inventory.module";
export { CatalogInventoryService } from "./application/catalog-inventory.service";
export type {
    AdjustmentInput,
    InventoryServiceDeps,
    MovementInput,
} from "./application/catalog-inventory.service";
export { InMemoryInventoryStore } from "./application/inventory-store";
export type { InventoryStore } from "./application/inventory-store";
export type {
    StockBalance,
    StockMovement,
    StockMovementType,
    Warehouse,
} from "./domain/inventory";
export { CATALOG_INVENTORY_PERMISSION } from "./presentation/http/permission";
