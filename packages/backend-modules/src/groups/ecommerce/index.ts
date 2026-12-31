/**
 * Ecommerce group barrel (Notion groups D/E — sales & supply surface).
 *
 * Modules in this group power the public commerce surface: the catalog
 * (system of record for products) and product SEO (storefront publishing
 * pipeline built on the catalog). See docs/index.md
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
export { CommerceCartModule } from "./modules/commerce-cart/commerce-cart.module";
export { COMMERCE_CART_PERMISSION } from "./modules/commerce-cart/presentation/http/permission";
export { CommerceCartService } from "./modules/commerce-cart/application/commerce-cart.service";
export { InMemoryCommerceCartStore } from "./modules/commerce-cart/application/commerce-cart-store";
export { CommerceOrdersModule } from "./modules/commerce-orders/commerce-orders.module";
export { COMMERCE_ORDERS_PERMISSION } from "./modules/commerce-orders/presentation/http/permission";
export { CommerceOrdersService } from "./modules/commerce-orders/application/commerce-orders.service";
export { InMemoryCommerceOrdersStore } from "./modules/commerce-orders/application/commerce-orders-store";
export { CommerceTransactionsModule } from "./modules/commerce-transactions/commerce-transactions.module";
export { COMMERCE_TRANSACTIONS_PERMISSION } from "./modules/commerce-transactions/presentation/http/permission";
export { CommerceTransactionsService } from "./modules/commerce-transactions/application/commerce-transactions.service";
export { InMemoryCommerceTransactionsStore } from "./modules/commerce-transactions/application/commerce-transactions-store";
export { CommerceCheckoutModule } from "./modules/commerce-checkout/commerce-checkout.module";
export { COMMERCE_CHECKOUT_PERMISSION } from "./modules/commerce-checkout/presentation/http/permission";
export { CommerceCheckoutService } from "./modules/commerce-checkout/application/commerce-checkout.service";
export { InMemoryCommerceCheckoutStore } from "./modules/commerce-checkout/application/commerce-checkout-store";
export { CommerceShippingTaxModule } from "./modules/commerce-shipping-tax/commerce-shipping-tax.module";
export { COMMERCE_SHIPPING_TAX_PERMISSION } from "./modules/commerce-shipping-tax/presentation/http/permission";
export { CommerceShippingTaxService } from "./modules/commerce-shipping-tax/application/commerce-shipping-tax.service";
export { InMemoryCommerceShippingTaxStore } from "./modules/commerce-shipping-tax/application/commerce-shipping-tax-store";
export { CommercePromotionsModule } from "./modules/commerce-promotions/commerce-promotions.module";
export { COMMERCE_PROMOTIONS_PERMISSION } from "./modules/commerce-promotions/presentation/http/permission";
export { CommercePromotionsService } from "./modules/commerce-promotions/application/commerce-promotions.service";
export { InMemoryCommercePromotionsStore } from "./modules/commerce-promotions/application/commerce-promotions-store";
export { CommerceReviewsModule } from "./modules/commerce-reviews/commerce-reviews.module";
export { COMMERCE_REVIEWS_PERMISSION } from "./modules/commerce-reviews/presentation/http/permission";
export { CommerceReviewsService } from "./modules/commerce-reviews/application/commerce-reviews.service";
export { InMemoryCommerceReviewsStore } from "./modules/commerce-reviews/application/commerce-reviews-store";
export { MultivendorModule } from "./modules/multivendor/multivendor.module";
export { MULTIVENDOR_PERMISSION } from "./modules/multivendor/presentation/http/permission";
export { MultivendorRepository } from "./modules/multivendor/infrastructure/multivendor-repository";
