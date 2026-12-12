/**
 * System group barrel (Notion group G — platform & operations).
 *
 * Modules in this group form the platform foundation every tenant runs
 * on: architecture & operations, audit & activity, user accounts. See
 * docs/index.md for the group taxonomy.
 */
export { ArchitectureOperationsModule } from "./modules/architecture-operations/architecture-operations.module";
export { TRACE_READ_PERMISSION } from "./modules/architecture-operations/presentation/http/permission";
export { AuditActivityModule } from "./modules/audit-activity/audit-activity.module";
export { AUDIT_READ_PERMISSION } from "./modules/audit-activity/presentation/http/permission";
export { UserAccountsModule } from "./modules/user-accounts/user-accounts.module";
export { USER_ACCOUNTS_PERMISSION } from "./modules/user-accounts/presentation/http/permission";
export { UserAccountsService } from "./modules/user-accounts/application/user-accounts.service";
export {
	DEMO_READONLY_PERMISSION,
	DEMO_ROLE_PERMISSIONS,
} from "./modules/user-accounts/domain/account";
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
export { SiteBuilderModule } from "./modules/site-builder/site-builder.module";
export { SITE_BUILDER_PERMISSION } from "./modules/site-builder/presentation/http/permission";
export { SiteBuilderService } from "./modules/site-builder/application/site-builder.service";
export { InMemorySiteBuilderStore } from "./modules/site-builder/application/site-builder-store";
export { ContentCmsModule } from "./modules/content-cms/content-cms.module";
export { CONTENT_CMS_PERMISSION } from "./modules/content-cms/presentation/http/permission";
export { ContentCmsService } from "./modules/content-cms/application/content-cms.service";
export { InMemoryContentCmsStore } from "./modules/content-cms/application/content-cms-store";
export { HeadlessApiModule } from "./modules/headless-api/headless-api.module";
export { HEADLESS_API_PERMISSION } from "./modules/headless-api/presentation/http/permission";
export { HeadlessApiService } from "./modules/headless-api/application/headless-api.service";
export { InMemoryHeadlessApiStore } from "./modules/headless-api/application/headless-api-store";
export { WebsitePacksModule } from "./modules/website-packs/website-packs.module";
export { WEBSITE_PACKS_PERMISSION } from "./modules/website-packs/presentation/http/permission";
export { WebsitePacksService } from "./modules/website-packs/application/website-packs.service";
export { CustomizationEngineModule } from "./modules/customization-engine/customization-engine.module";
export { CUSTOMIZATION_ENGINE_PERMISSION } from "./modules/customization-engine/presentation/http/permission";
export { CustomizationEngineService } from "./modules/customization-engine/application/customization-engine.service";
export { InMemoryCustomizationEngineStore } from "./modules/customization-engine/application/customization-engine-store";
export { SiteOperationsModule } from "./modules/site-operations/site-operations.module";
export { SITE_OPERATIONS_PERMISSION } from "./modules/site-operations/presentation/http/permission";
export { SiteOperationsService } from "./modules/site-operations/application/site-operations.service";
export { InMemorySiteOperationsStore } from "./modules/site-operations/application/site-operations-store";
export { MediaPublishingModule } from "./modules/media-publishing/media-publishing.module";
export { MEDIA_PUBLISHING_PERMISSION } from "./modules/media-publishing/presentation/http/permission";
export { MediaPublishingService } from "./modules/media-publishing/application/media-publishing.service";
export { InMemoryMediaPublishingStore } from "./modules/media-publishing/application/media-publishing-store";
export { RealEstateModule } from "./modules/real-estate/real-estate.module";
export { REAL_ESTATE_PERMISSION } from "./modules/real-estate/presentation/http/permission";
export { RealEstateService } from "./modules/real-estate/application/real-estate.service";
export { InMemoryRealEstateStore } from "./modules/real-estate/application/real-estate-store";
export { ClassifiedsModule } from "./modules/classifieds/classifieds.module";
export { CLASSIFIEDS_PERMISSION } from "./modules/classifieds/presentation/http/permission";
export { ClassifiedsService } from "./modules/classifieds/application/classifieds.service";
export { InMemoryClassifiedsStore } from "./modules/classifieds/application/classifieds-store";
export { ExtensionSdkModule } from "./modules/extension-sdk/extension-sdk.module";
export { EXTENSION_SDK_PERMISSION } from "./modules/extension-sdk/presentation/http/permission";
export { ExtensionSdkService } from "./modules/extension-sdk/application/extension-sdk.service";
export { InMemoryExtensionSdkStore } from "./modules/extension-sdk/application/extension-sdk-store";
export { NotificationsModule } from "./modules/notifications/notifications.module";
export { NOTIFICATIONS_PERMISSION } from "./modules/notifications/presentation/http/permission";
export { NotificationsService } from "./modules/notifications/application/notifications.service";
export { InMemoryNotificationsStore } from "./modules/notifications/application/notifications-store";
export { MerPlatformModule } from "./modules/mer-platform/mer-platform.module";
export { MER_PLATFORM_PERMISSION } from "./modules/mer-platform/presentation/http/permission";
export { MerPlatformService } from "./modules/mer-platform/application/mer-platform.service";
export { InMemoryMerPlatformStore } from "./modules/mer-platform/application/mer-platform-store";
