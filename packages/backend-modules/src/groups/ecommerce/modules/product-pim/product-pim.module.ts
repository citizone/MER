import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogModule } from "../catalog/catalog.module";
import { InMemoryProductPimStore } from "./application/product-pim-store";
import { ProductPimService } from "./application/product-pim.service";
import { ProductPimController } from "./presentation/http/product-pim.controller";

/**
 * Product information management (PIM). Profiles enrich catalog
 * products by id — the catalog stays the system of record for the
 * sellable fact, PIM owns the content and its review gate. Audit comes
 * from the shared AuditStore, approvals go to the outbox for
 * product-seo to consume.
 */
@Module({
    imports: [AuditActivityModule, CatalogModule],
    controllers: [ProductPimController],
    providers: [
        {
            provide: InMemoryProductPimStore,
            useFactory: () => new InMemoryProductPimStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: ProductPimService,
            inject: [InMemoryProductPimStore, AuditStore, OutboxStore],
            useFactory: (
                store: InMemoryProductPimStore,
                audit: AuditStore,
                outbox: OutboxStore,
            ) => new ProductPimService(store, { audit, outbox }),
        },
    ],
    exports: [ProductPimService, InMemoryProductPimStore],
})
export class ProductPimModule {}
