import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { HrmPayrollModule } from "../../../people/modules/hrm-payroll/hrm-payroll.module";
import { HrmPayrollService } from "../../../people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryDeliveryCodStore } from "./application/delivery-cod-store";
import { DeliveryCodService } from "./application/delivery-cod.service";
import { DeliveryCodUp26Service } from "./application/up26-p1.service";
import { DeliveryCodController } from "./presentation/http/delivery-cod.controller";

/**
 * Delivery & COD (LOG). Deliveries reference POS, B2B and
 * omnichannel orders by id — no runtime dependency on the sales
 * modules is needed — while in-house shippers validate against HRM
 * employee master data. Audit comes from the shared AuditStore.
 */
@Module({
	imports: [AuditActivityModule, HrmPayrollModule],
	controllers: [DeliveryCodController],
	providers: [
		{
			provide: InMemoryDeliveryCodStore,
			useFactory: () =>
				registerPersistentStore(
					"delivery-cod:InMemoryDeliveryCodStore",
					new InMemoryDeliveryCodStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"delivery-cod:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: DeliveryCodService,
			inject: [
				InMemoryDeliveryCodStore,
				AuditStore,
				OutboxStore,
				HrmPayrollService,
			],
			useFactory: (
				store: InMemoryDeliveryCodStore,
				audit: AuditStore,
				outbox: OutboxStore,
				hrm: HrmPayrollService,
			) => new DeliveryCodService(store, { audit, outbox, hrm }),
		},
		{
			provide: DeliveryCodUp26Service,
			inject: [InMemoryDeliveryCodStore, DeliveryCodService],
			useFactory: (
				store: InMemoryDeliveryCodStore,
				main: DeliveryCodService,
			) => new DeliveryCodUp26Service(store, main),
		},
	],
	exports: [
		DeliveryCodService,
		DeliveryCodUp26Service,
		InMemoryDeliveryCodStore,
	],
})
export class DeliveryCodModule {}
