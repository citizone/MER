/**
 * Ecommerce group barrel (Notion groups D/E — sales & supply surface).
 *
 * Modules in this group power the public commerce surface: the catalog
 * (system of record for products) and product SEO (storefront publishing
 * pipeline built on the catalog). See packages/backend-modules/README.md
 * for the group taxonomy.
 */
export { CatalogModule } from './modules/catalog/catalog.module';
export { PRODUCT_LIST_PERMISSION } from './modules/catalog/presentation/http/permission';
export { ProductSeoModule, PublicSeoController } from './modules/product-seo/public';
export { PRODUCT_SEO_MANAGE, PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ } from './modules/product-seo/public';
