/**
 * Ecommerce group barrel (Notion groups D/E — sales & supply surface).
 *
 * Modules in this group power the public commerce surface: the catalog
 * (system of record for products) and product SEO (storefront publishing
 * pipeline built on the catalog). See docs/modules/backend-modules.md
 * for the group taxonomy.
 */
export { CatalogModule } from "./modules/catalog/catalog.module";
export { ManageProducts } from "./modules/catalog/application/manage-products";
export { PRODUCT_LIST_PERMISSION } from "./modules/catalog/presentation/http/permission";
export {
	ProductSeoModule,
	PublicSeoController,
} from "./modules/product-seo/public";
export {
	PRODUCT_SEO_MANAGE,
	PRODUCT_SEO_PERMISSION,
	PRODUCT_SEO_READ,
} from "./modules/product-seo/public";
export { OmnichannelModule } from "./modules/omnichannel/omnichannel.module";
export { OMNICHANNEL_PERMISSION } from "./modules/omnichannel/presentation/http/permission";
export { OmnichannelService } from "./modules/omnichannel/application/omnichannel.service";
export { InMemoryOmnichannelStore } from "./modules/omnichannel/application/omnichannel-store";
export { ProductPimModule } from "./modules/product-pim/product-pim.module";
export { PRODUCT_PIM_PERMISSION } from "./modules/product-pim/presentation/http/permission";
export { ProductPimService } from "./modules/product-pim/application/product-pim.service";
export { InMemoryProductPimStore } from "./modules/product-pim/application/product-pim-store";
