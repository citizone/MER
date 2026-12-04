export { CustomerCrmModule } from "./customer-crm.module"
export { CustomerCrmService } from "./application/customer-crm.service"
export type {
    CallOptions,
    CustomerServiceDeps,
} from "./application/customer-crm.service"
export { InMemoryCustomerStore } from "./application/customer-store"
export type { CustomerStore } from "./application/customer-store"
export {
    DEFAULT_TIER_CATEGORY_DISCOUNTS,
    POINTS_PER_VND,
    SPEND_TIER_THRESHOLDS,
    TIER_THRESHOLDS,
    higherTier,
    tierForPoints,
    tierForSpend,
} from "./domain/customer"
export type {
    BenefitClaim,
    Customer,
    CustomerAudience,
    CustomerBenefits,
    CustomerSegment,
    CustomerStatus,
    CustomerType,
    LoyaltyConfig,
    MembershipTier,
    PointLot,
    PointTransaction,
    PointTransactionType,
    PurchaseRecord,
} from "./domain/customer"
export { CUSTOMER_CRM_PERMISSION } from "./presentation/http/permission"
