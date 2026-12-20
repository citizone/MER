export { CustomerCrmModule } from "./customer-crm.module"
export { CustomerCrmService } from "./application/customer-crm.service"
export type {
	CallOptions,
	CreateWinbackCampaignInput,
	CustomerServiceDeps,
	RunWinbackResult,
} from "./application/customer-crm.service"
export { MockWinbackNotifier } from "./application/winback-notifier"
export type {
	WinbackNotifier,
	WinbackSendInput,
	WinbackSendResult,
} from "./application/winback-notifier"
export { InMemoryCustomerStore } from "./application/customer-store"
export type { CustomerStore } from "./application/customer-store"
export {
	CRM_LEAD_PILLARS,
	CRM_LEAD_STATUSES,
	CRM_LEAD_TRANSITIONS,
	DEFAULT_TIER_CATEGORY_DISCOUNTS,
	POINTS_PER_VND,
	SPEND_TIER_THRESHOLDS,
	TIER_THRESHOLDS,
	WINBACK_RECENT_PURCHASE_EXCLUSION_DAYS,
	higherTier,
	tierForPoints,
	tierForSpend,
} from "./domain/customer"
export type {
	BenefitClaim,
	ChainConfig,
	ChainTransfer,
	ChainVoucher,
	ChainVoucherStatus,
	ConsentChannel,
	CrmLead,
	CrmLeadHistoryEntry,
	CrmLeadPillar,
	CrmLeadStatus,
	Customer,
	CustomerAtRisk,
	CustomerConsent,
	CustomerAudience,
	CustomerBenefits,
	CustomerClv,
	CustomerSegment,
	CustomerStatus,
	CustomerType,
	LoyaltyConfig,
	MembershipTier,
	PointLot,
	PointTransaction,
	PointTransactionType,
	PurchaseRecord,
	WinbackCampaign,
	WinbackChannel,
	WinbackOutreach,
	WinbackOutreachStatus,
} from "./domain/customer"
export { CUSTOMER_CRM_PERMISSION } from "./presentation/http/permission"
