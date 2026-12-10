export { PlatformAdminModule } from "./platform-admin.module";
export { PlatformAdminService } from "./application/platform-admin.service";
export type {
	CallOptions,
	PlatformActor,
	ProvisionFromTemplateInput,
	ProvisionFromTemplateResult,
	ProvisionTenantInput,
	ProvisionTenantResult,
	RecordUsageSnapshotInput,
	RequestSupportSessionInput,
	UpdateBrandingInput,
} from "./application/platform-admin.service";
export { InMemoryPlatformTenantStore } from "./application/platform-tenant-store";
export type { PlatformTenantStore } from "./application/platform-tenant-store";
export {
	INDUSTRY_TEMPLATES,
	PLATFORM_PERMISSIONS,
	TIER_USAGE_LIMITS,
} from "./domain/platform-admin";
export type {
	IndustryTemplate,
	PlatformTenant,
	PlatformTenantStatus,
	SupportScreenView,
	SupportSession,
	SupportSessionEvent,
	SupportSessionStatus,
	TenantBranding,
	TenantHealth,
	TenantHealthSignal,
	TenantHealthStatus,
	TenantUsageSnapshot,
	TierUsageLimits,
} from "./domain/platform-admin";
export { PLATFORM_ADMIN_PERMISSION } from "./presentation/http/permission";
