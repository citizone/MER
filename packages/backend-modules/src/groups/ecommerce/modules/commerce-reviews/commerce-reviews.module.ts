import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryCommerceReviewsStore } from "./application/commerce-reviews-store";
import { CommerceReviewsService } from "./application/commerce-reviews.service";
import { CommerceReviewsController } from "./presentation/http/commerce-reviews.controller";

/**
 * Commerce reviews: Botble-style product reviews with moderation and
 * shop replies, approved-only rating summaries, wishlist and a
 * 4-product compare list. State is persistent through the snapshot
 * registry so reviews and lists survive API restarts.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [CommerceReviewsController],
	providers: [
		{
			provide: InMemoryCommerceReviewsStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-reviews:InMemoryCommerceReviewsStore",
					new InMemoryCommerceReviewsStore(),
				),
		},
		{
			provide: CommerceReviewsService,
			inject: [InMemoryCommerceReviewsStore, AuditStore],
			useFactory: (
				store: InMemoryCommerceReviewsStore,
				audit: AuditStore,
			) => new CommerceReviewsService(store, { audit }),
		},
	],
	exports: [CommerceReviewsService, InMemoryCommerceReviewsStore],
})
export class CommerceReviewsModule {}
