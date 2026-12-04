export { CatalogModule } from "./catalog.module"
export { ManageProducts } from "./application/manage-products"
export type { ProductMasterDataInput } from "./application/manage-products"
export type {
    Product,
    ProductRecord,
    ProductStatus,
    ProductVariant,
} from "./domain/product"
export { PRODUCT_LIST_PERMISSION } from "./presentation/http/permission"
