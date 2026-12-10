import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { OmnichannelModule } from "../../../ecommerce/modules/omnichannel/omnichannel.module";
import { OmnichannelService } from "../../../ecommerce/modules/omnichannel/application/omnichannel.service";
import { ServicesBookingModule } from "../../../industry/modules/services-booking/services-booking.module";
import { ServicesBookingService } from "../../../industry/modules/services-booking/application/services-booking.service";
import { SupportWarrantyModule } from "../../../operations/modules/support-warranty/support-warranty.module";
import { SupportWarrantyService } from "../../../operations/modules/support-warranty/application/support-warranty.service";
import { LogisticsFulfilmentModule } from "../../../supply/modules/logistics-fulfilment/logistics-fulfilment.module";
import { LogisticsService } from "../../../supply/modules/logistics-fulfilment/application/logistics.service";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { B2bSalesModule } from "../b2b-sales/b2b-sales.module";
import { B2bSalesService } from "../b2b-sales/application/b2b-sales.service";
import { CustomerCrmModule } from "../customer-crm/customer-crm.module";
import { CustomerCrmService } from "../customer-crm/application/customer-crm.service";
import { PosSalesModule } from "../pos-sales/pos-sales.module";
import { PosSalesService } from "../pos-sales/application/pos-sales.service";
import { InMemoryCustomerSelfServiceStore } from "./application/customer-self-service-store";
import { CustomerSelfServiceService } from "./application/customer-self-service.service";
import { CustomerSelfServiceController } from "./presentation/http/customer-self-service.controller";
import { Up26SelfServiceService } from "./application/up26-self-service.service";

/**
 * Customer self-service (CSS). A pure aggregation surface: it imports
 * the modules that own the customer's records (CRM, POS, omnichannel,
 * B2B, logistics, support-warranty, services-booking) and reads them
 * through their public services, scoped by the account's customer id.
 * The module itself owns only accounts, return requests and booking
 * links. The shared AuditStore and the process-wide OutboxStore
 * pattern come from the backbone, as in the other sales modules.
 */
@Module({
	imports: [
		AuditActivityModule,
		CustomerCrmModule,
		PosSalesModule,
		OmnichannelModule,
		B2bSalesModule,
		LogisticsFulfilmentModule,
		SupportWarrantyModule,
		ServicesBookingModule,
	],
	controllers: [CustomerSelfServiceController],
	providers: [
		{
			provide: InMemoryCustomerSelfServiceStore,
			useFactory: () =>
				registerPersistentStore(
					"customer-self-service:InMemoryCustomerSelfServiceStore",
					new InMemoryCustomerSelfServiceStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"customer-self-service:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: CustomerSelfServiceService,
			inject: [
				InMemoryCustomerSelfServiceStore,
				AuditStore,
				OutboxStore,
				CustomerCrmService,
				PosSalesService,
				OmnichannelService,
				B2bSalesService,
				LogisticsService,
				SupportWarrantyService,
				ServicesBookingService,
			],
			useFactory: (
				store: InMemoryCustomerSelfServiceStore,
				audit: AuditStore,
				outbox: OutboxStore,
				crm: CustomerCrmService,
				pos: PosSalesService,
				omni: OmnichannelService,
				b2b: B2bSalesService,
				logistics: LogisticsService,
				support: SupportWarrantyService,
				bookings: ServicesBookingService,
			) =>
				new CustomerSelfServiceService(store, {
					audit,
					outbox,
					crm,
					pos,
					omni,
					b2b,
					logistics,
					support,
					bookings,
				}),
		},
		{
			provide: Up26SelfServiceService,
			inject: [CustomerSelfServiceService],
			useFactory: (selfService: CustomerSelfServiceService) =>
				registerPersistentStore(
					"customer-self-service:Up26SelfServiceService",
					new Up26SelfServiceService(selfService),
				),
		},
	],
	exports: [
		CustomerSelfServiceService,
		InMemoryCustomerSelfServiceStore,
		Up26SelfServiceService,
	],
})
export class CustomerSelfServiceModule {}
