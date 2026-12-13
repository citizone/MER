import type { PaginatedResult } from "@mer/backend-platform"
import type {
	ProductRecord,
	ProductStatus,
	ProductVariant,
} from "../domain/product"

/** One record carrying a barcode: a product or one of its variants. */
export interface BarcodeOwner {
	sku: string
	productId?: string
	variantId?: string
}

export interface ProductListFilter {
	/** Free-text match against sku or name (case-insensitive). */
	search?: string
	status?: ProductStatus
}

/**
 * Storage contract for catalog product CRUD (ARCH-18). The SQL
 * implementation lives in infrastructure/persistence; an in-memory
 * implementation backs the contract tests. Every method is tenant-scoped:
 * a record is only ever visible to its own tenant.
 */
export interface ProductRepository {
	list(
		tenantId: string,
		filter: ProductListFilter,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): Promise<PaginatedResult<ProductRecord>>
	getById(
		tenantId: string,
		productId: string,
	): Promise<ProductRecord | undefined>
	findBySku(tenantId: string, sku: string): Promise<ProductRecord | undefined>
	/**
	 * STOREFRONT-01: permalink lookup for slug-uniqueness checks.
	 * Optional fast path; without it the caller scans the list.
	 */
	findBySlug?(
		tenantId: string,
		slug: string,
	): Promise<ProductRecord | undefined>
	create(record: ProductRecord): Promise<ProductRecord>
	update(record: ProductRecord): Promise<ProductRecord>
	/** GAP-01 variants: priced SKUs hanging off a product record. */
	listVariants(tenantId: string, productId: string): Promise<ProductVariant[]>
	getVariantById(
		tenantId: string,
		variantId: string,
	): Promise<ProductVariant | undefined>
	findVariantBySku(
		tenantId: string,
		sku: string,
	): Promise<ProductVariant | undefined>
	createVariant(record: ProductVariant): Promise<ProductVariant>
	updateVariant(record: ProductVariant): Promise<ProductVariant>
	/**
	 * Optional fast path for the barcode-uniqueness check: every
	 * product/variant of the tenant carrying `barcode`, in the order
	 * a full catalog scan (products newest-first, each product before
	 * its variants newest-first) would meet them. Without it the
	 * caller falls back to that scan — O(products x variants) — so
	 * implementations should provide it (indexed query / single pass).
	 */
	findBarcodeOwners?(
		tenantId: string,
		barcode: string,
	): Promise<BarcodeOwner[]>
}
