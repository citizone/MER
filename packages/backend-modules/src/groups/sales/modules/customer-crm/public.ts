export { CustomerCrmModule } from "./customer-crm.module";
export { CustomerCrmService } from "./application/customer-crm.service";
export type {
    CallOptions,
    CustomerServiceDeps,
} from "./application/customer-crm.service";
export { InMemoryCustomerStore } from "./application/customer-store";
export type { CustomerStore } from "./application/customer-store";
export {
    POINTS_PER_VND,
    TIER_THRESHOLDS,
    tierForPoints,
} from "./domain/customer";
export type {
    Customer,
    CustomerSegment,
    CustomerStatus,
    CustomerType,
    MembershipTier,
    PurchaseRecord,
} from "./domain/customer";
export { CUSTOMER_CRM_PERMISSION } from "./presentation/http/permission";
