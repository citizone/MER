import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	FieldValidator,
	assertBoolean,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
	assertUrl,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	COMPARE_MAX_ITEMS,
	REVIEW_STATUSES,
	type CompareItem,
	type MoveWishlistToCartResult,
	type ProductRatingSummary,
	type ProductReview,
	type ReviewStatus,
	type ReviewsDashboard,
	type WishlistItem,
} from "../domain/commerce-reviews";
import type { CommerceReviewsStore } from "./commerce-reviews-store";
import type { CommerceOrdersService } from "../../commerce-orders/application/commerce-orders.service";

export interface CommerceReviewsServiceDeps {
	audit?: AuditStore;
	/**
	 * Orders authority. When wired (production module), a verified-
	 * purchase badge must trace to a delivered order of the same
	 * customer containing the reviewed product; an orphan order id or
	 * another customer's order is refused.
	 */
	orders?: CommerceOrdersService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface ReviewInput {
	productId: string;
	customerKey: string;
	customerName: string;
	rating: number;
	title: string;
	body: string;
	imageUrls?: string[];
	orderId?: string | null;
	verifiedPurchase?: boolean;
}

export interface ListReviewsQuery {
	productId?: string;
	status?: ReviewStatus;
	rating?: number;
	search?: string;
}

export interface ListItemInput {
	customerKey: string;
	productId: string;
	/** Public permalink slug + cover snapshot (server-resolved). */
	slug?: string | null;
	imageUrl?: string | null;
	productName?: string | null;
	priceVnd?: number | null;
}

const MAX_MONEY_VND = 1_000_000_000_000;

function tenantKey(tenantId: string): string {
	return assertNonEmptyString(tenantId, "orgId").toLowerCase();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function customerKeyField(v: FieldValidator, value: unknown): string {
	let parsed = "";
	v.check(() => {
		parsed = assertString(value, "customerKey", { maxLength: 128 });
	});
	return parsed;
}

function productIdField(v: FieldValidator, value: unknown): string {
	let parsed = "";
	v.check(() => {
		parsed = assertString(value, "productId", { maxLength: 128 });
	});
	return parsed;
}

function listItemFields(
	v: FieldValidator,
	source: Record<string, unknown>,
): {
	productName: string | null;
	priceVnd: number | null;
	slug: string | null;
	imageUrl: string | null;
} {
	let productName: string | null = null;
	let priceVnd: number | null = null;
	let slug: string | null = null;
	let imageUrl: string | null = null;
	if (source.slug !== undefined && source.slug !== null)
		v.check(() => {
			slug = assertString(source.slug, "slug", { maxLength: 220 });
		});
	if (source.imageUrl !== undefined && source.imageUrl !== null)
		v.check(() => {
			imageUrl = assertUrl(source.imageUrl, "imageUrl", {
				protocols: ["https:", "http:"],
			});
		});
	if (source.productName !== undefined && source.productName !== null)
		v.check(() => {
			productName = assertString(source.productName, "productName", {
				maxLength: 255,
			});
		});
	if (source.priceVnd !== undefined && source.priceVnd !== null)
		v.check(() => {
			priceVnd = assertNumber(source.priceVnd, "priceVnd", {
				min: 0,
				max: MAX_MONEY_VND,
				integer: true,
			});
		});
	return { productName, priceVnd, slug, imageUrl };
}

function averageRating(reviews: ProductReview[]): number {
	if (reviews.length === 0) return 0;
	const sum = reviews.reduce((total, review) => total + review.rating, 0);
	return Math.round((sum / reviews.length) * 10) / 10;
}

/**
 * Commerce reviews service: product reviews with moderation and shop
 * replies, approved-only rating summaries, and per-customer wishlist
 * / compare lists (guest-token friendly). Writes are validated as a
 * whole, tenant-scoped and audited.
 */
export class CommerceReviewsService {
	constructor(
		private readonly store: CommerceReviewsStore,
		private readonly deps: CommerceReviewsServiceDeps = {},
	) {}

	// ── Dashboard ─────────────────────────────────────────────────────

	dashboard(tenantId: string): ReviewsDashboard {
		const tenant = tenantKey(tenantId);
		const reviews = this.store.listReviews(tenant);
		const approved = reviews.filter(
			(review) => review.status === "approved",
		);
		return {
			reviews: reviews.length,
			pendingReviews: reviews.filter(
				(review) => review.status === "pending",
			).length,
			approvedReviews: approved.length,
			rejectedReviews: reviews.filter(
				(review) => review.status === "rejected",
			).length,
			averageRating: averageRating(approved),
			productsReviewed: new Set(reviews.map((review) => review.productId))
				.size,
			wishlistItems: this.store.listWishlistItems(tenant).length,
			compareItems: this.store.listCompareItems(tenant).length,
		};
	}

	// ── Reviews ───────────────────────────────────────────────────────

	createReview(
		tenantId: string,
		input: ReviewInput,
		options: CallOptions = {},
	): ProductReview {
		const tenant = tenantKey(tenantId);
		const parsed = this.parseReviewInput(input);
		this.assertVerifiedPurchase(tenant, parsed);
		const duplicate = this.store
			.listReviews(tenant)
			.find(
				(review) =>
					review.productId === parsed.productId &&
					review.customerKey === parsed.customerKey &&
					review.orderId === parsed.orderId &&
					review.status !== "rejected",
			);
		if (duplicate) {
			this.audit(
				options,
				tenant,
				"commerce-reviews.review-created",
				"product-review",
				duplicate.id,
				{
					productId: parsed.productId,
					rating: parsed.rating,
					reasonCode: "REVIEW_DUPLICATE",
				},
				this.reviewSnapshot(duplicate),
				"denied",
			);
			throw new ApiError(
				"REVIEW_DUPLICATE",
				"This customer already reviewed this product for this order",
				409,
				{ productId: parsed.productId },
			);
		}
		const now = Date.now();
		const review: ProductReview = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			status: "pending",
			shopReply: null,
			shopRepliedAt: null,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertReview(review);
		this.audit(
			options,
			tenant,
			"commerce-reviews.review-created",
			"product-review",
			review.id,
			this.reviewSnapshot(review),
		);
		return review;
	}

	listReviews(
		tenantId: string,
		query: ListReviewsQuery = {},
	): ProductReview[] {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let status: ReviewStatus | undefined;
		let rating: number | undefined;
		if (query.status !== undefined)
			v.check(() => {
				status = assertEnum(query.status, "status", REVIEW_STATUSES);
			});
		if (query.rating !== undefined)
			v.check(() => {
				rating = assertNumber(Number(query.rating), "rating", {
					min: 1,
					max: 5,
					integer: true,
				});
			});
		v.throwIfInvalid();
		const search = normalizeSearchText(query.search ?? "");
		return this.store
			.listReviews(tenant)
			.filter(
				(review) =>
					!query.productId || review.productId === query.productId,
			)
			.filter((review) => !status || review.status === status)
			.filter(
				(review) => rating === undefined || review.rating === rating,
			)
			.filter(
				(review) =>
					!search ||
					normalizeSearchText(review.title).includes(search) ||
					normalizeSearchText(review.body).includes(search) ||
					normalizeSearchText(review.customerName).includes(search),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getReview(tenantId: string, reviewId: string): ProductReview {
		const review = this.store.getReview(tenantKey(tenantId), reviewId);
		if (!review)
			throw new ApiError("REVIEW_NOT_FOUND", "Review not found", 404);
		return review;
	}

	/** Customer edit of their own review content; re-enters moderation. */
	updateReview(
		tenantId: string,
		reviewId: string,
		input: Partial<ReviewInput>,
		options: CallOptions = {},
	): ProductReview {
		const tenant = tenantKey(tenantId);
		const existing = this.getReview(tenant, reviewId);
		const parsed = this.parseReviewInput({ ...existing, ...input });
		this.assertVerifiedPurchase(tenant, parsed);
		const review: ProductReview = {
			...existing,
			...parsed,
			status: "pending",
			updatedAt: Date.now(),
		};
		this.store.updateReview(review);
		this.audit(
			options,
			tenant,
			"commerce-reviews.review-updated",
			"product-review",
			review.id,
			this.reviewSnapshot(review),
			this.reviewSnapshot(existing),
		);
		return review;
	}

	deleteReview(
		tenantId: string,
		reviewId: string,
		options: CallOptions = {},
	): { id: string; deleted: true } {
		const tenant = tenantKey(tenantId);
		const existing = this.getReview(tenant, reviewId);
		this.store.removeReview(tenant, reviewId);
		this.audit(
			options,
			tenant,
			"commerce-reviews.review-deleted",
			"product-review",
			reviewId,
			{ deleted: true, productId: existing.productId },
			this.reviewSnapshot(existing),
		);
		return { id: reviewId, deleted: true };
	}

	moderateReview(
		tenantId: string,
		reviewId: string,
		input: { status: ReviewStatus },
		options: CallOptions = {},
	): ProductReview {
		const tenant = tenantKey(tenantId);
		const existing = this.getReview(tenant, reviewId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let status: ReviewStatus = existing.status;
		v.check(() => {
			status = assertEnum(source.status, "status", REVIEW_STATUSES);
		});
		v.throwIfInvalid();
		const review: ProductReview = {
			...existing,
			status,
			updatedAt: Date.now(),
		};
		this.store.updateReview(review);
		this.audit(
			options,
			tenant,
			"commerce-reviews.review-moderated",
			"product-review",
			review.id,
			this.reviewSnapshot(review),
			this.reviewSnapshot(existing),
		);
		return review;
	}

	replyToReview(
		tenantId: string,
		reviewId: string,
		input: { reply: string },
		options: CallOptions = {},
	): ProductReview {
		const tenant = tenantKey(tenantId);
		const existing = this.getReview(tenant, reviewId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let reply = "";
		v.check(() => {
			reply = assertString(source.reply, "reply", { maxLength: 2_000 });
		});
		v.throwIfInvalid();
		const now = Date.now();
		const review: ProductReview = {
			...existing,
			shopReply: reply,
			shopRepliedAt: now,
			updatedAt: now,
		};
		this.store.updateReview(review);
		this.audit(
			options,
			tenant,
			"commerce-reviews.review-replied",
			"product-review",
			review.id,
			this.reviewSnapshot(review),
			this.reviewSnapshot(existing),
		);
		return review;
	}

	private assertVerifiedPurchase(
		tenant: string,
		parsed: {
			productId: string;
			customerKey: string;
			orderId: string | null;
			verifiedPurchase: boolean;
		},
	): void {
		if (!this.deps.orders || !parsed.orderId) return;
		let order;
		try {
			order = this.deps.orders.getOrder(tenant, parsed.orderId);
		} catch {
			throw new ApiError(
				"REVIEW_ORDER_NOT_VERIFIED",
				"Review order does not exist in this tenant",
				422,
				{ orderId: parsed.orderId },
			);
		}
		const customerMatches =
			order.customer.customerId === parsed.customerKey ||
			order.customer.phone === parsed.customerKey ||
			order.customer.email === parsed.customerKey;
		const productMatches = order.items.some(
			(item) => item.productId === parsed.productId,
		);
		if (
			!customerMatches ||
			!productMatches ||
			(parsed.verifiedPurchase && order.status !== "delivered")
		) {
			throw new ApiError(
				"REVIEW_ORDER_NOT_VERIFIED",
				"Verified purchase must trace to a delivered order of this customer containing the product",
				422,
				{ orderId: parsed.orderId, productId: parsed.productId },
			);
		}
	}

	private parseReviewInput(
		input: ReviewInput,
	): Omit<
		ProductReview,
		| "id"
		| "tenantId"
		| "status"
		| "shopReply"
		| "shopRepliedAt"
		| "createdAt"
		| "updatedAt"
	> {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		const productId = productIdField(v, source.productId);
		const customerKey = customerKeyField(v, source.customerKey);
		let customerName = "";
		let rating = 0;
		let title = "";
		let body = "";
		v.check(() => {
			customerName = assertString(source.customerName, "customerName", {
				maxLength: 160,
			});
		});
		v.check(() => {
			rating = assertNumber(source.rating, "rating", {
				min: 1,
				max: 5,
				integer: true,
			});
		});
		v.check(() => {
			title = assertString(source.title, "title", { maxLength: 255 });
		});
		v.check(() => {
			body = assertString(source.body, "body", { maxLength: 5_000 });
		});
		const imageUrls: string[] = [];
		if (source.imageUrls !== undefined) {
			if (!Array.isArray(source.imageUrls)) {
				v.add(
					"imageUrls",
					"INVALID_TYPE",
					"imageUrls must be an array",
				);
			} else {
				if (source.imageUrls.length > 10)
					v.add(
						"imageUrls",
						"TOO_MANY",
						"imageUrls accepts at most 10 entries",
					);
				source.imageUrls.forEach((entry, index) => {
					v.check(() => {
						imageUrls.push(
							assertUrl(entry, `imageUrls[${index}]`, {
								protocols: ["https:", "http:"],
							}),
						);
					});
				});
			}
		}
		let orderId: string | null = null;
		if (source.orderId !== undefined && source.orderId !== null)
			v.check(() => {
				orderId = assertString(source.orderId, "orderId", {
					maxLength: 128,
				});
			});
		let verifiedPurchase = false;
		if (source.verifiedPurchase !== undefined)
			v.check(() => {
				verifiedPurchase = assertBoolean(
					source.verifiedPurchase,
					"verifiedPurchase",
				);
			});
		// A verified badge must be backed by the order it came from.
		if (verifiedPurchase && !orderId)
			v.add(
				"verifiedPurchase",
				"REQUIRES_ORDER",
				"verifiedPurchase requires an orderId",
			);
		if (orderId && source.verifiedPurchase === undefined)
			verifiedPurchase = true;
		v.throwIfInvalid();
		return {
			productId,
			customerKey,
			customerName,
			rating,
			title,
			body,
			imageUrls,
			orderId,
			verifiedPurchase,
		};
	}

	/** Approved-only rating summary for a product page. */
	productRatingSummary(
		tenantId: string,
		productId: string,
	): ProductRatingSummary {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		const parsedProductId = productIdField(v, productId);
		v.throwIfInvalid();
		const approved = this.store
			.listReviews(tenant)
			.filter(
				(review) =>
					review.productId === parsedProductId &&
					review.status === "approved",
			);
		const distribution: ProductRatingSummary["distribution"] = {
			"1": 0,
			"2": 0,
			"3": 0,
			"4": 0,
			"5": 0,
		};
		for (const review of approved)
			distribution[String(review.rating) as keyof typeof distribution] +=
				1;
		return {
			productId: parsedProductId,
			totalReviews: approved.length,
			averageRating: averageRating(approved),
			distribution,
			verifiedCount: approved.filter((review) => review.verifiedPurchase)
				.length,
		};
	}

	// ── Wishlist ──────────────────────────────────────────────────────

	/** Idempotent: adding the same product twice returns the one item. */
	addToWishlist(
		tenantId: string,
		input: ListItemInput,
		options: CallOptions = {},
	): WishlistItem {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		const customerKey = customerKeyField(v, source.customerKey);
		const productId = productIdField(v, source.productId);
		const { productName, priceVnd, slug, imageUrl } = listItemFields(
			v,
			source,
		);
		v.throwIfInvalid();
		const existing = this.store
			.listWishlistItems(tenant)
			.find(
				(item) =>
					item.customerKey === customerKey &&
					item.productId === productId,
			);
		if (existing) {
			const before = this.listSnapshot(existing);
			// Refresh the display snapshot to the latest server values.
			existing.slug = slug ?? existing.slug;
			existing.imageUrl = imageUrl ?? existing.imageUrl;
			existing.productName = productName ?? existing.productName;
			existing.priceVnd = priceVnd ?? existing.priceVnd;
			this.audit(
				options,
				tenant,
				"commerce-reviews.wishlist-added",
				"wishlist-item",
				existing.id,
				this.listSnapshot(existing),
				before,
			);
			return existing;
		}
		const item: WishlistItem = {
			id: randomUUID(),
			tenantId: tenant,
			customerKey,
			productId,
			slug,
			imageUrl,
			productName,
			priceVnd,
			createdAt: Date.now(),
		};
		this.store.insertWishlistItem(item);
		this.audit(
			options,
			tenant,
			"commerce-reviews.wishlist-added",
			"wishlist-item",
			item.id,
			this.listSnapshot(item),
		);
		return item;
	}

	listWishlist(tenantId: string, customerKey: string): WishlistItem[] {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		const parsedKey = customerKeyField(v, customerKey);
		v.throwIfInvalid();
		return this.store
			.listWishlistItems(tenant)
			.filter((item) => item.customerKey === parsedKey)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	removeFromWishlist(
		tenantId: string,
		input: { customerKey: string; productId: string },
		options: CallOptions = {},
	): { removed: true; productId: string } {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		const customerKey = customerKeyField(v, source.customerKey);
		const productId = productIdField(v, source.productId);
		v.throwIfInvalid();
		const item = this.store
			.listWishlistItems(tenant)
			.find(
				(entry) =>
					entry.customerKey === customerKey &&
					entry.productId === productId,
			);
		if (!item)
			throw new ApiError(
				"WISHLIST_ITEM_NOT_FOUND",
				"Wishlist item not found",
				404,
			);
		this.store.removeWishlistItem(tenant, item.id);
		this.audit(
			options,
			tenant,
			"commerce-reviews.wishlist-removed",
			"wishlist-item",
			item.id,
			{ removed: true, productId },
			this.listSnapshot(item),
		);
		return { removed: true, productId };
	}

	/**
	 * Returns cart lines for wishlist items (all, or the named
	 * products) so the cart module can add them; by default the moved
	 * items leave the wishlist, Botble-style.
	 */
	moveWishlistToCart(
		tenantId: string,
		input: {
			customerKey: string;
			productIds?: string[];
			removeFromWishlist?: boolean;
		},
		options: CallOptions = {},
	): MoveWishlistToCartResult {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		const customerKey = customerKeyField(v, source.customerKey);
		let productIds: string[] | null = null;
		if (source.productIds !== undefined) {
			if (!Array.isArray(source.productIds)) {
				v.add(
					"productIds",
					"INVALID_TYPE",
					"productIds must be an array",
				);
			} else {
				productIds = [];
				source.productIds.forEach((entry, index) => {
					v.check(() => {
						productIds!.push(
							assertString(entry, `productIds[${index}]`, {
								maxLength: 128,
							}),
						);
					});
				});
			}
		}
		let removeFromWishlist = true;
		if (source.removeFromWishlist !== undefined)
			v.check(() => {
				removeFromWishlist = assertBoolean(
					source.removeFromWishlist,
					"removeFromWishlist",
				);
			});
		v.throwIfInvalid();
		const items = this.listWishlist(tenant, customerKey).filter(
			(item) =>
				productIds === null || productIds.includes(item.productId),
		);
		let removedFromWishlist = 0;
		if (removeFromWishlist) {
			for (const item of items) {
				if (this.store.removeWishlistItem(tenant, item.id))
					removedFromWishlist += 1;
			}
		}
		this.audit(
			options,
			tenant,
			"commerce-reviews.wishlist-moved-to-cart",
			"wishlist",
			customerKey,
			{
				lines: items.length,
				removedFromWishlist,
				productIds: items.map((item) => item.productId),
			},
			{
				lines: items.length,
				productIds: items.map((item) => item.productId),
			},
		);
		return {
			customerKey,
			lines: items.map((item) => ({
				productId: item.productId,
				productName: item.productName,
				priceVnd: item.priceVnd,
				quantity: 1,
			})),
			removedFromWishlist,
		};
	}

	// ── Compare ───────────────────────────────────────────────────────

	/** Idempotent per product; the list holds at most 4 products. */
	addToCompare(
		tenantId: string,
		input: ListItemInput,
		options: CallOptions = {},
	): CompareItem {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		const customerKey = customerKeyField(v, source.customerKey);
		const productId = productIdField(v, source.productId);
		const { productName, priceVnd, slug, imageUrl } = listItemFields(
			v,
			source,
		);
		v.throwIfInvalid();
		const current = this.store
			.listCompareItems(tenant)
			.filter((item) => item.customerKey === customerKey);
		const existing = current.find((item) => item.productId === productId);
		if (existing) {
			const before = this.listSnapshot(existing);
			// Refresh the display snapshot to the latest server values.
			existing.slug = slug ?? existing.slug;
			existing.imageUrl = imageUrl ?? existing.imageUrl;
			existing.productName = productName ?? existing.productName;
			existing.priceVnd = priceVnd ?? existing.priceVnd;
			this.audit(
				options,
				tenant,
				"commerce-reviews.compare-added",
				"compare-item",
				existing.id,
				this.listSnapshot(existing),
				before,
			);
			return existing;
		}
		const compareMaxItems = getNumberSetting(tenant, "reviews.compareMaxItems", COMPARE_MAX_ITEMS);
		if (current.length >= compareMaxItems) {
			this.audit(
				options,
				tenant,
				"commerce-reviews.compare-added",
				"compare",
				customerKey,
				{
					productId,
					maxItems: compareMaxItems,
					reasonCode: "COMPARE_LIMIT",
				},
				{
					productIds: current.map((item) => item.productId),
					count: current.length,
				},
				"denied",
			);
			throw new ApiError(
				"COMPARE_LIMIT",
				`Compare list holds at most ${compareMaxItems} products`,
				422,
				{ maxItems: compareMaxItems },
			);
		}
		const item: CompareItem = {
			id: randomUUID(),
			tenantId: tenant,
			customerKey,
			productId,
			slug,
			imageUrl,
			productName,
			priceVnd,
			createdAt: Date.now(),
		};
		this.store.insertCompareItem(item);
		this.audit(
			options,
			tenant,
			"commerce-reviews.compare-added",
			"compare-item",
			item.id,
			this.listSnapshot(item),
			{
				count: current.length,
				productIds: current.map((entry) => entry.productId),
			},
		);
		return item;
	}

	listCompare(tenantId: string, customerKey: string): CompareItem[] {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		const parsedKey = customerKeyField(v, customerKey);
		v.throwIfInvalid();
		return this.store
			.listCompareItems(tenant)
			.filter((item) => item.customerKey === parsedKey)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	removeFromCompare(
		tenantId: string,
		input: { customerKey: string; productId: string },
		options: CallOptions = {},
	): { removed: true; productId: string } {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		const customerKey = customerKeyField(v, source.customerKey);
		const productId = productIdField(v, source.productId);
		v.throwIfInvalid();
		const item = this.store
			.listCompareItems(tenant)
			.find(
				(entry) =>
					entry.customerKey === customerKey &&
					entry.productId === productId,
			);
		if (!item)
			throw new ApiError(
				"COMPARE_ITEM_NOT_FOUND",
				"Compare item not found",
				404,
			);
		this.store.removeCompareItem(tenant, item.id);
		this.audit(
			options,
			tenant,
			"commerce-reviews.compare-removed",
			"compare-item",
			item.id,
			{ removed: true, productId },
			this.listSnapshot(item),
		);
		return { removed: true, productId };
	}

	clearCompare(
		tenantId: string,
		customerKey: string,
		options: CallOptions = {},
	): { removed: number } {
		const tenant = tenantKey(tenantId);
		const items = this.listCompare(tenant, customerKey);
		let removed = 0;
		for (const item of items) {
			if (this.store.removeCompareItem(tenant, item.id)) removed += 1;
		}
		this.audit(
			options,
			tenant,
			"commerce-reviews.compare-cleared",
			"compare",
			customerKey,
			{ removed, productIds: [] },
			{
				count: items.length,
				productIds: items.map((item) => item.productId),
			},
		);
		return { removed };
	}

	/** Allowlist snapshot: never customerKey/customerName (PII). */
	private reviewSnapshot(review: ProductReview): Record<string, unknown> {
		return {
			productId: review.productId,
			orderId: review.orderId,
			rating: review.rating,
			title: review.title,
			status: review.status,
			verifiedPurchase: review.verifiedPurchase,
			shopReply: review.shopReply,
			imageCount: review.imageUrls.length,
		};
	}

	private listSnapshot(
		item: WishlistItem | CompareItem,
	): Record<string, unknown> {
		return {
			productId: item.productId,
			productName: item.productName,
			priceVnd: item.priceVnd,
			slug: item.slug,
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "commerce-reviews",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
