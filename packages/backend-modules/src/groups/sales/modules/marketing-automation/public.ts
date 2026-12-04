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
    DiscountLine,
    FlashReservation,
    FlashReservationStatus,
    FlashSaleItem,
    GiftLine,
    PromoCampaign,
    PromoRule,
    PromoRuleKind,
    PromotionEvaluation,
    Voucher,
    VoucherRedemption,
    VoucherStatus,
} from "./domain/marketing-automation";
export { MARKETING_AUTOMATION_PERMISSION } from "./presentation/http/permission";
