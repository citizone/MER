export { CommercePromotionsModule } from "./commerce-promotions.module";
export { CommercePromotionsService } from "./application/commerce-promotions.service";
export type {
	CallOptions,
	ClaimFlashSaleInput,
	CommercePromotionsServiceDeps,
	CouponInput,
	FlashSaleInput,
	PromotionInput,
	RedeemCouponInput,
	ValidateCouponInput,
} from "./application/commerce-promotions.service";
export { InMemoryCommercePromotionsStore } from "./application/commerce-promotions-store";
export type { CommercePromotionsStore } from "./application/commerce-promotions-store";
export { DISCOUNT_TYPES, PROMOTION_KINDS } from "./domain/commerce-promotions";
export type {
	Coupon,
	CouponRedemption,
	CouponRedeemResult,
	CouponUnredeemResult,
	CouponValidation,
	DiscountType,
	FlashSale,
	FlashSaleClaim,
	FlashSaleClaimResult,
	Promotion,
	PromotionEvaluation,
	PromotionKind,
	PromotionsDashboard,
} from "./domain/commerce-promotions";
export { COMMERCE_PROMOTIONS_PERMISSION } from "./presentation/http/permission";
