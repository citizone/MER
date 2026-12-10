export { CatalogInventoryModule } from "./catalog-inventory.module";
export { CatalogInventoryService } from "./application/catalog-inventory.service";
export type {
	AdjustmentInput,
	InventoryCatalogLookup,
	InventoryServiceDeps,
	MovementInput,
} from "./application/catalog-inventory.service";
export { InMemoryInventoryStore } from "./application/inventory-store";
export type { InventoryStore } from "./application/inventory-store";
export {
	BarcodeLabelService,
	renderZpl,
} from "./application/barcode-label.service";
export type {
	BarcodeLabelServiceDeps,
	BarcodeLookupResult,
	LabelCatalogLookup,
} from "./application/barcode-label.service";
export { InMemoryLabelStore } from "./application/label-store";
export type { LabelStore } from "./application/label-store";
export { ean13CheckDigit, internalBarcode } from "./domain/barcode";
export type {
	BarcodeAssignment,
	BarcodeLabelTemplate,
	LabelPrintJob,
	LabelPrintJobItem,
	LabelPrintJobStatus,
} from "./domain/barcode";
export type {
	ConditionStockReport,
	ConditionStockRow,
	ExpiryBucket,
	ExpiryReport,
	ExpiryReportRow,
	ExpiryThresholdRule,
	FefoAllocation,
	FefoSuggestion,
	ReplenishmentReport,
	ReplenishmentSuggestion,
	StockBalance,
	StockCondition,
	StockLot,
	StockMovement,
	StockMovementType,
	Warehouse,
} from "./domain/inventory";
export { CATALOG_INVENTORY_PERMISSION } from "./presentation/http/permission";
