/**
 * Commerce reviews domain (Botble-style product reviews, wishlist and
 * compare list).
 *
 * A review starts pending and only counts toward the product rating
 * summary once approved; the shop can reply to any review. A review
 * is a verified purchase only when it carries the order it came from.
 * Wishlist and compare lists are keyed by customerKey — an account id
 * for signed-in customers or a guest token — so guests keep their
 * lists without an account. Compare holds at most 4 products.
 * Moving wishlist items to cart returns cart lines only; the cart
 * module owns the actual cart.
 *
 * Money snapshots are integer VND. Timestamps are epoch milliseconds.
 */

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const COMPARE_MAX_ITEMS = 4;

export interface ProductReview {
	id: string;
	tenantId: string;
	productId: string;
	customerKey: string;
	customerName: string;
	/** 1-5 stars. */
	rating: number;
	title: string;
	body: string;
	imageUrls: string[];
	orderId: string | null;
	verifiedPurchase: boolean;
	status: ReviewStatus;
	shopReply: string | null;
	shopRepliedAt: number | null;
	createdAt: number;
	updatedAt: number;
}

export interface ProductRatingSummary {
	productId: string;
	/** Approved reviews only. */
	totalReviews: number;
	/** One decimal, 0 when there are no approved reviews. */
	averageRating: number;
	distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
	verifiedCount: number;
}

export interface WishlistItem {
	id: string;
	tenantId: string;
	customerKey: string;
	productId: string;
	/** Public permalink slug snapshot (storefront link). */
	slug?: string | null;
	imageUrl?: string | null;
	productName: string | null;
	priceVnd: number | null;
	createdAt: number;
}

export interface CompareItem {
	id: string;
	tenantId: string;
	customerKey: string;
	productId: string;
	/** Public permalink slug snapshot (storefront link). */
	slug?: string | null;
	imageUrl?: string | null;
	productName: string | null;
	priceVnd: number | null;
	createdAt: number;
}

export interface WishlistCartLine {
	productId: string;
	productName: string | null;
	priceVnd: number | null;
	quantity: number;
}

export interface MoveWishlistToCartResult {
	customerKey: string;
	lines: WishlistCartLine[];
	removedFromWishlist: number;
}

export interface ReviewsDashboard {
	reviews: number;
	pendingReviews: number;
	approvedReviews: number;
	rejectedReviews: number;
	/** Approved reviews only, one decimal. */
	averageRating: number;
	productsReviewed: number;
	wishlistItems: number;
	compareItems: number;
}
