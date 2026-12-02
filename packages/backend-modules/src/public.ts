export { CatalogModule } from './modules/catalog/catalog.module';
export { PRODUCT_LIST_PERMISSION } from './modules/catalog/presentation/http/permission';
export { ArchitectureOperationsModule } from './modules/architecture-operations/architecture-operations.module';
export { TRACE_READ_PERMISSION } from './modules/architecture-operations/presentation/http/permission';
export { AuditActivityModule } from './modules/audit-activity/audit-activity.module';
export { AUDIT_READ_PERMISSION } from './modules/audit-activity/presentation/http/permission';
export { UserAccountsModule } from './modules/user-accounts/user-accounts.module';
export { USER_ACCOUNTS_PERMISSION } from './modules/user-accounts/presentation/http/permission';
export {
  MODULE_CATALOG,
  getModuleClassification,
  isModuleEnabledForPackage,
  listModulesByGroup,
  listModulesByTier,
  validateModuleCatalog,
} from './module-catalog';
export type { ModuleClassification, ModuleGroup, ModuleTier, PackageTier } from './module-catalog';
export { ProductSeoModule, PublicSeoController } from './modules/product-seo/public';
export { PRODUCT_SEO_MANAGE, PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ } from './modules/product-seo/public';
