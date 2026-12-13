import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { CommerceReviewsService } from "../../application/commerce-reviews.service";
import type {
	ListItemInput,
	ReviewInput,
} from "../../application/commerce-reviews.service";
import type { ReviewStatus } from "../../domain/commerce-reviews";
import { COMMERCE_REVIEWS_PERMISSION } from "./permission";

type WithActor<T> = T & { actorId?: string };

/**
 * Commerce reviews API (Botble-style product reviews, wishlist,
 * compare). Reviews enter moderation as pending; the rating summary
 * counts approved reviews only. Wishlist/compare are keyed by
 * customerKey (account id or guest token). Literal routes are
 * declared before `:id` routes.
 */
@Controller({ path: "orgs/:orgId/commerce-reviews", version: "1" })
export class CommerceReviewsController {
	constructor(
		@Inject(CommerceReviewsService)
		private readonly reviews: CommerceReviewsService,
	) {}

	@Get("dashboard")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.reviews.dashboard(orgId) };
	}

	// ── Reviews ───────────────────────────────────────────────────────

	@Post("reviews")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async createReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<ReviewInput>,
	) {
		return {
			data: this.reviews.createReview(
				orgId,
				body ?? ({} as ReviewInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("reviews")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.read")
	async listReviews(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("productId") productId?: string,
		@Query("status") status?: ReviewStatus,
		@Query("rating") rating?: string,
		@Query("search") search?: string,
	) {
		return {
			data: this.reviews.listReviews(orgId, {
				productId,
				status,
				rating: rating === undefined ? undefined : Number(rating),
				search,
			}),
		};
	}

	@Get("reviews/:id")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.read")
	async getReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.reviews.getReview(orgId, id) };
	}

	@Patch("reviews/:id")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async updateReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<Partial<ReviewInput>>,
	) {
		return {
			data: this.reviews.updateReview(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("reviews/:id")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async deleteReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.reviews.deleteReview(orgId, id) };
	}

	@Post("reviews/:id/moderate")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async moderateReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<{ status: ReviewStatus }>,
	) {
		return {
			data: this.reviews.moderateReview(
				orgId,
				id,
				body ?? ({} as { status: ReviewStatus }),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Post("reviews/:id/reply")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async replyToReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<{ reply: string }>,
	) {
		return {
			data: this.reviews.replyToReview(
				orgId,
				id,
				body ?? ({} as { reply: string }),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("products/:productId/summary")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.read")
	async productRatingSummary(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
	) {
		return { data: this.reviews.productRatingSummary(orgId, productId) };
	}

	// ── Wishlist ──────────────────────────────────────────────────────

	@Get("wishlist")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.read")
	async listWishlist(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerKey") customerKey: string,
	) {
		return { data: this.reviews.listWishlist(orgId, customerKey) };
	}

	@Post("wishlist")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async addToWishlist(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<ListItemInput>,
	) {
		return {
			data: this.reviews.addToWishlist(
				orgId,
				body ?? ({} as ListItemInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Delete("wishlist")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async removeFromWishlist(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerKey") customerKey: string,
		@Query("productId") productId: string,
	) {
		return {
			data: this.reviews.removeFromWishlist(orgId, {
				customerKey,
				productId,
			}),
		};
	}

	@Post("wishlist/move-to-cart")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async moveWishlistToCart(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: WithActor<{
			customerKey: string;
			productIds?: string[];
			removeFromWishlist?: boolean;
		}>,
	) {
		return {
			data: this.reviews.moveWishlistToCart(
				orgId,
				body ?? ({} as { customerKey: string }),
				{ actorId: body?.actorId },
			),
		};
	}

	// ── Compare ───────────────────────────────────────────────────────

	@Get("compare")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.read")
	async listCompare(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerKey") customerKey: string,
	) {
		return { data: this.reviews.listCompare(orgId, customerKey) };
	}

	@Post("compare")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async addToCompare(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<ListItemInput>,
	) {
		return {
			data: this.reviews.addToCompare(
				orgId,
				body ?? ({} as ListItemInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Delete("compare")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async removeFromCompare(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerKey") customerKey: string,
		@Query("productId") productId: string,
	) {
		return {
			data: this.reviews.removeFromCompare(orgId, {
				customerKey,
				productId,
			}),
		};
	}

	@Post("compare/clear")
	@SetMetadata(COMMERCE_REVIEWS_PERMISSION, "commerce-reviews.manage")
	async clearCompare(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<{ customerKey: string }>,
	) {
		return {
			data: this.reviews.clearCompare(orgId, body?.customerKey ?? "", {
				actorId: body?.actorId,
			}),
		};
	}
}
