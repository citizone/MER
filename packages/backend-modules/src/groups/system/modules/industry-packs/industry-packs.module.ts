import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryIndustryPacksStore } from "./application/industry-packs-store";
import { IndustryPacksService } from "./application/industry-packs.service";
import { IndustryPacksController } from "./presentation/http/industry-packs.controller";

/**
 * Industry packs (ENT). Templates are platform constants validated
 * against the module catalog; this module only keeps the per-tenant
 * application registry. Audit comes from the shared AuditStore.
 */
@Module({
    imports: [AuditActivityModule],
    controllers: [IndustryPacksController],
    providers: [
        {
            provide: InMemoryIndustryPacksStore,
            useFactory: () => new InMemoryIndustryPacksStore(),
        },
        {
            provide: IndustryPacksService,
            inject: [InMemoryIndustryPacksStore, AuditStore],
            useFactory: (
                store: InMemoryIndustryPacksStore,
                audit: AuditStore,
            ) => new IndustryPacksService(store, { audit }),
        },
    ],
    exports: [IndustryPacksService, InMemoryIndustryPacksStore],
})
export class IndustryPacksModule {}
