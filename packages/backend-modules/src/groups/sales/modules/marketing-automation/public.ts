export { MarketingAutomationModule } from "./marketing-automation.module";
export { MarketingAutomationService } from "./application/marketing-automation.service";
export type {
	CallOptions,
	EvaluateContext,
	MarketingAutomationServiceDeps,
} from "./application/marketing-automation.service";
export { InMemoryMarketingAutomationStore } from "./application/marketing-automation-store";
export type { MarketingAutomationStore } from "./application/marketing-automation-store";
export type {
	BasketLine,
	CampaignStatus,
	CampaignType,
	CartReminder,
	CartSession,
	CartSessionStatus,
	DiscountLine,
	FlashReservation,
	FlashReservationStatus,
	FlashSaleItem,
	GiftLine,
	PromoCampaign,
	PromoRule,
	PromoRuleKind,
	PromotionEvaluation,
	PromotionUsage,
	Voucher,
	VoucherRedemption,
	VoucherStatus,
} from "./domain/marketing-automation";
export { MARKETING_AUTOMATION_PERMISSION } from "./presentation/http/permission";
export { MarketingUp26Service } from "./application/up26-p1.service";
