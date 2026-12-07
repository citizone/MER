import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemorySocialLiveCommerceStore } from "./application/social-live-commerce-store";
import { SocialLiveCommerceService } from "./application/social-live-commerce.service";
import { SocialLiveCommerceController } from "./presentation/http/social-live-commerce.controller";

/**
 * Social & Live Commerce (SLC). The unified inbox over every
 * conversational channel: customers, orders, prices and stock stay
 * with CRM, omnichannel / POS, PIM and inventory and are referenced
 * by id; draft orders and support escalations leave this module as
 * outbox events on the shared backbone, and care messages are driven
 * by the order / shipment events other modules publish. Audit comes
 * from the shared AuditStore.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [SocialLiveCommerceController],
	providers: [
		{
			provide: InMemorySocialLiveCommerceStore,
			useFactory: () => new InMemorySocialLiveCommerceStore(),
		},
		{ provide: OutboxStore, useFactory: () => new OutboxStore() },
		{
			provide: SocialLiveCommerceService,
			inject: [InMemorySocialLiveCommerceStore, AuditStore, OutboxStore],
			useFactory: (
				store: InMemorySocialLiveCommerceStore,
				audit: AuditStore,
				outbox: OutboxStore,
			) => new SocialLiveCommerceService(store, { audit, outbox }),
		},
	],
	exports: [SocialLiveCommerceService, InMemorySocialLiveCommerceStore],
})
export class SocialLiveCommerceModule {}
