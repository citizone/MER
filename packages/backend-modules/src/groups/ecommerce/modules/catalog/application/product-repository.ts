import type { PaginatedResult } from "@mer/backend-platform"
import type {
	ProductCondition,
	ProductPublishStatus,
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
	/**
	 * CATALOG-FIX-2012 structured filters, applied in the repository
	 * (SQL WHERE / single in-memory pass) so admin lists and the public
	 * catalog never page the whole tenant to filter in the caller.
	 * Category/brand/tag/collection/label accept the canonical slug
	 * (and, for legacy rows, the stored id) — callers pass both forms
	 * via the *Refs arrays when a slug<->id mapping exists.
	 */
	categoryRefs?: string[]
	brandRefs?: string[]
	tagRefs?: string[]
	collectionRefs?: string[]
	labelRefs?: string[]
	condition?: ProductCondition
	publishStatus?: ProductPublishStatus
	/**
	 * Public-surface filter: only an EXPLICIT publishStatus matches.
	 * Absent publishStatus (every seed/legacy row) is unpublished
	 * publicly, even though the admin list filter above keeps its
	 * historical absent-means-published reading for staff.
	 */
	explicitPublishStatus?: ProductPublishStatus
	featured?: boolean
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
	/**
	 * Batch variants for many products in one query/pass
	 * (CATALOG-FIX-2012 N+1 removal). Optional fast path; callers fall
	 * back to per-product listVariants when absent.
	 */
	listVariantsForProducts?(
		tenantId: string,
		productIds: readonly string[],
	): Promise<Map<string, ProductVariant[]>>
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
