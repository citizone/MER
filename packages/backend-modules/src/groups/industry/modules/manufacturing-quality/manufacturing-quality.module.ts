import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryManufacturingQualityStore } from "./application/manufacturing-quality-store";
import { ManufacturingQualityService } from "./application/manufacturing-quality.service";
import { ManufacturingUp26Service } from "./application/up26-p1.service";
import { ManufacturingQualityController } from "./presentation/http/manufacturing-quality.controller";

/**
 * Manufacturing & quality (MRP). Imports inventory because a
 * production order is, in stock terms, a pair of ledger movements —
 * materials out at start, finished goods in at completion — gated by
 * QC. Audit comes from the shared AuditStore.
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule, CatalogInventoryModule],
	controllers: [ManufacturingQualityController],
	providers: [
		{
			provide: InMemoryManufacturingQualityStore,
			useFactory: () =>
				registerPersistentStore(
					"manufacturing-quality:InMemoryManufacturingQualityStore",
					new InMemoryManufacturingQualityStore(),
				),
		},
		{
			provide: ManufacturingQualityService,
			inject: [
				InMemoryManufacturingQualityStore,
				AuditStore,
				OutboxStore,
				CatalogInventoryService,
			],
			useFactory: (
				store: InMemoryManufacturingQualityStore,
				audit: AuditStore,
				outbox: OutboxStore,
				inventory: CatalogInventoryService,
			) =>
				new ManufacturingQualityService(store, {
					audit,
					outbox,
					inventory,
				}),
		},
		{
			provide: ManufacturingUp26Service,
			inject: [
				InMemoryManufacturingQualityStore,
				ManufacturingQualityService,
				AuditStore,
			],
			useFactory: (
				store: InMemoryManufacturingQualityStore,
				main: ManufacturingQualityService,
				audit: AuditStore,
			) => new ManufacturingUp26Service(store, main, audit),
		},
	],
	exports: [
		ManufacturingQualityService,
		ManufacturingUp26Service,
		InMemoryManufacturingQualityStore,
	],
})
export class ManufacturingQualityModule {}
