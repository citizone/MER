export { TradeInModule } from "./trade-in.module";
export { TradeInService } from "./application/trade-in.service";
export type {
    CallOptions,
    CreateValuationInput,
    TradeInServiceDeps,
} from "./application/trade-in.service";
export { InMemoryTradeInStore } from "./application/trade-in-store";
export type { TradeInStore } from "./application/trade-in-store";
export {
    DEFAULT_COLLECTION_WINDOW_DAYS,
    DEFAULT_CONDITION_FACTORS,
    DEFAULT_TIER_BONUS_CAP,
    DEFAULT_TIER_BONUS_PERCENT,
    TRADE_IN_CONDITION_GRADES,
} from "./domain/trade-in";
export type {
    TradeInConditionGrade,
    TradeInConfig,
    TradeInSubsidyRule,
    TradeInValuation,
    TradeInValuationStatus,
} from "./domain/trade-in";
export { TRADE_IN_PERMISSION } from "./presentation/http/permission";
