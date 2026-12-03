import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryCustomerStore } from "./application/customer-store";
import { CustomerCrmService } from "./application/customer-crm.service";
import { CustomerCrmController } from "./presentation/http/customer-crm.controller";

/**
 * Imports AuditActivityModule so customer lifecycle events land in the
 * shared AuditStore. Domain events (customer created/merged) are
 * emitted when callers construct the service with an OutboxStore.
 */
@Module({
    imports: [AuditActivityModule],
    controllers: [CustomerCrmController],
    providers: [
        {
            provide: InMemoryCustomerStore,
            useFactory: () => new InMemoryCustomerStore(),
        },
        {
            provide: CustomerCrmService,
            inject: [InMemoryCustomerStore, AuditStore],
            useFactory: (store: InMemoryCustomerStore, audit: AuditStore) =>
                new CustomerCrmService(store, { audit }),
        },
    ],
    exports: [CustomerCrmService, InMemoryCustomerStore],
})
export class CustomerCrmModule {}
