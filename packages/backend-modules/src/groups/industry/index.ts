/**
 * Industry group barrel (Notion group D/E/F verticals — industry
 * solutions, batch-4).
 *
 * Modules in this group adapt the platform to a trade: services sell
 * time, F&B sells dishes off tables, manufacturing turns materials
 * into products, assets depreciate and get maintained, and delivery
 * runs the last mile with COD. Each one plugs into the shared
 * backbone (inventory, POS, accounting, CRM, HRM) instead of
 * re-implementing it. See docs/modules/backend-modules.md for the
 * group taxonomy.
 */
export { ServicesBookingModule } from "./modules/services-booking/services-booking.module";
export { SERVICES_BOOKING_PERMISSION } from "./modules/services-booking/presentation/http/permission";
export { ServicesBookingService } from "./modules/services-booking/application/services-booking.service";
export { InMemoryServicesBookingStore } from "./modules/services-booking/application/services-booking-store";
export { FnbKitchenModule } from "./modules/fnb-kitchen/fnb-kitchen.module";
export { FNB_KITCHEN_PERMISSION } from "./modules/fnb-kitchen/presentation/http/permission";
export { FnbKitchenService } from "./modules/fnb-kitchen/application/fnb-kitchen.service";
export { InMemoryFnbKitchenStore } from "./modules/fnb-kitchen/application/fnb-kitchen-store";
export { ManufacturingQualityModule } from "./modules/manufacturing-quality/manufacturing-quality.module";
export { MANUFACTURING_QUALITY_PERMISSION } from "./modules/manufacturing-quality/presentation/http/permission";
export { ManufacturingQualityService } from "./modules/manufacturing-quality/application/manufacturing-quality.service";
export { InMemoryManufacturingQualityStore } from "./modules/manufacturing-quality/application/manufacturing-quality-store";
export { AssetsMaintenanceModule } from "./modules/assets-maintenance/assets-maintenance.module";
export { ASSETS_MAINTENANCE_PERMISSION } from "./modules/assets-maintenance/presentation/http/permission";
export { AssetsMaintenanceService } from "./modules/assets-maintenance/application/assets-maintenance.service";
export { InMemoryAssetsMaintenanceStore } from "./modules/assets-maintenance/application/assets-maintenance-store";
export { DeliveryCodModule } from "./modules/delivery-cod/delivery-cod.module";
export { DELIVERY_COD_PERMISSION } from "./modules/delivery-cod/presentation/http/permission";
export { DeliveryCodService } from "./modules/delivery-cod/application/delivery-cod.service";
export { InMemoryDeliveryCodStore } from "./modules/delivery-cod/application/delivery-cod-store";
