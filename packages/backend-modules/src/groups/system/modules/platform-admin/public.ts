export { PlatformAdminModule } from "./platform-admin.module";
export { PlatformAdminService } from "./application/platform-admin.service";
export type {
	CallOptions,
	PlatformActor,
	ProvisionTenantInput,
	ProvisionTenantResult,
	UpdateBrandingInput,
} from "./application/platform-admin.service";
export { InMemoryPlatformTenantStore } from "./application/platform-tenant-store";
export type { PlatformTenantStore } from "./application/platform-tenant-store";
export { PLATFORM_PERMISSIONS } from "./domain/platform-admin";
export type {
	PlatformTenant,
	PlatformTenantStatus,
	TenantBranding,
} from "./domain/platform-admin";
export { PLATFORM_ADMIN_PERMISSION } from "./presentation/http/permission";
