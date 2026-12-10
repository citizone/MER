/**
 * System group barrel (Notion group G — platform & operations).
 *
 * Modules in this group form the platform foundation every tenant runs
 * on: architecture & operations, audit & activity, user accounts. See
 * docs/modules/backend-modules.md for the group taxonomy.
 */
export { ArchitectureOperationsModule } from "./modules/architecture-operations/architecture-operations.module";
export { TRACE_READ_PERMISSION } from "./modules/architecture-operations/presentation/http/permission";
export { AuditActivityModule } from "./modules/audit-activity/audit-activity.module";
export { AUDIT_READ_PERMISSION } from "./modules/audit-activity/presentation/http/permission";
export { UserAccountsModule } from "./modules/user-accounts/user-accounts.module";
export { USER_ACCOUNTS_PERMISSION } from "./modules/user-accounts/presentation/http/permission";
export { UserAccountsService } from "./modules/user-accounts/application/user-accounts.service";
export { MultiCompanyModule } from "./modules/multi-company/multi-company.module";
export { MultiCompanyService } from "./modules/multi-company/application/multi-company.service";
export { MULTI_COMPANY_PERMISSION } from "./modules/multi-company/presentation/http/permission";
export { IndustryPacksModule } from "./modules/industry-packs/industry-packs.module";
export { INDUSTRY_PACKS_PERMISSION } from "./modules/industry-packs/presentation/http/permission";
export { IndustryPacksService } from "./modules/industry-packs/application/industry-packs.service";
export { InMemoryIndustryPacksStore } from "./modules/industry-packs/application/industry-packs-store";
export { AutomationApiModule } from "./modules/automation-api/automation-api.module";
export { AUTOMATION_API_PERMISSION } from "./modules/automation-api/presentation/http/permission";
export { AutomationApiService } from "./modules/automation-api/application/automation-api.service";
export { InMemoryAutomationApiStore } from "./modules/automation-api/application/automation-api-store";
export { AiCopilotModule } from "./modules/ai-copilot/ai-copilot.module";
export { AI_COPILOT_PERMISSION } from "./modules/ai-copilot/presentation/http/permission";
export { AiCopilotService } from "./modules/ai-copilot/application/ai-copilot.service";
export { InMemoryAiCopilotStore } from "./modules/ai-copilot/application/ai-copilot-store";
export { PlatformAdminModule } from "./modules/platform-admin/platform-admin.module";
export { PLATFORM_ADMIN_PERMISSION } from "./modules/platform-admin/presentation/http/permission";
export { PlatformAdminService } from "./modules/platform-admin/application/platform-admin.service";
export { InMemoryPlatformTenantStore } from "./modules/platform-admin/application/platform-tenant-store";
export { PLATFORM_PERMISSIONS } from "./modules/platform-admin/domain/platform-admin";
export { PlatformSeoModule } from "./modules/platform-seo/platform-seo.module";
export { PLATFORM_SEO_PERMISSION_KEY } from "./modules/platform-seo/presentation/http/permission";
export { PlatformSeoService } from "./modules/platform-seo/application/platform-seo.service";
export { InMemoryPlatformSeoStore } from "./modules/platform-seo/application/platform-seo-store";
export { GrowthAiModule } from "./modules/growth-ai/growth-ai.module";
export { GROWTH_AI_PERMISSION } from "./modules/growth-ai/presentation/http/permission";
export { GrowthAiService } from "./modules/growth-ai/application/growth-ai.service";
export { GrowthCommerceService } from "./modules/growth-ai/application/growth-commerce.service";
export { InMemoryGrowthAiStore } from "./modules/growth-ai/application/growth-ai-store";
export { PlatformCoreModule } from "./modules/platform-core/platform-core.module";
export { PLATFORM_CORE_PERMISSION } from "./modules/platform-core/presentation/http/permission";
export { PlatformCoreService } from "./modules/platform-core/application/platform-core.service";
export { InMemoryPlatformCoreStore } from "./modules/platform-core/application/platform-core-store";
