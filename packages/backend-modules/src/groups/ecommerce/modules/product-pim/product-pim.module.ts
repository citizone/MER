import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogModule } from "../catalog/catalog.module";
import { InMemoryProductPimStore } from "./application/product-pim-store";
import { MockChannelPublisher } from "./application/mock-channel-publisher";
import { ProductPimService } from "./application/product-pim.service";
import { ProductPimController } from "./presentation/http/product-pim.controller";

/**
 * Product information management (PIM). Profiles enrich catalog
 * products by id — the catalog stays the system of record for the
 * sellable fact, PIM owns the content and its review gate. Audit comes
 * from the shared AuditStore, approvals go to the outbox for
 * product-seo to consume. Phase-2 Batch 11 completes the module:
 * channel profiles + version history + channel SKU mappings
 * (PIM-03), governed price lists (PIM-04), and bulk channel
 * publishing through the channel adapter seam — the deterministic
 * MockChannelPublisher until a real channel integration replaces it
 * at this composition root (PIM-05).
 */
@Module({
	imports: [AuditActivityModule, CatalogModule],
	controllers: [ProductPimController],
	providers: [
		{
			provide: InMemoryProductPimStore,
			useFactory: () =>
				registerPersistentStore(
					"product-pim:InMemoryProductPimStore",
					new InMemoryProductPimStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"product-pim:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: ProductPimService,
			inject: [InMemoryProductPimStore, AuditStore, OutboxStore],
			useFactory: (
				store: InMemoryProductPimStore,
				audit: AuditStore,
				outbox: OutboxStore,
			) =>
				new ProductPimService(store, {
					audit,
					outbox,
					publisher: new MockChannelPublisher(),
				}),
		},
	],
	exports: [ProductPimService, InMemoryProductPimStore],
})
export class ProductPimModule {}
