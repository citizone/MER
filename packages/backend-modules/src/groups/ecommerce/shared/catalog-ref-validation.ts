import { FieldValidator } from "@mer/backend-platform";
import type { ManageProducts } from "../modules/catalog/application/manage-products";

/**
 * Catalog reference validation for admin pickers (Platform P0):
 * promotion scope refs, flash-sale products and blog related products
 * must point at real catalog records of the same tenant — a picker
 * selection is re-validated server-side so a forged id can never
 * persist. All bad refs are reported together. Variant scope refs are
 * SKUs: they resolve through the catalog search index (exact SKU).
 */
export async function validateCatalogRefs(
	catalog: ManageProducts,
	tenantId: string,
	refs: {
		productIds?: readonly string[];
		categorySlugs?: readonly string[];
		brandSlugs?: readonly string[];
		variantSkus?: readonly string[];
	},
	fieldPrefix = "scope.refs",
): Promise<void> {
	const validator = new FieldValidator();
	for (const productId of refs.productIds ?? []) {
		try {
			await catalog.get(tenantId, productId);
		} catch {
			validator.add(
				fieldPrefix,
				"PRODUCT_NOT_FOUND",
				`product ${productId} does not exist in this organisation's catalog`,
			);
		}
	}
	for (const slug of refs.categorySlugs ?? []) {
		if (!catalog.taxonomyBySlug(tenantId, "categories", slug))
			validator.add(
				fieldPrefix,
				"CATEGORY_NOT_FOUND",
				`category ${slug} does not exist in this organisation's catalog`,
			);
	}
	for (const slug of refs.brandSlugs ?? []) {
		if (!catalog.taxonomyBySlug(tenantId, "brands", slug))
			validator.add(
				fieldPrefix,
				"BRAND_NOT_FOUND",
				`brand ${slug} does not exist in this organisation's catalog`,
			);
	}
	for (const sku of refs.variantSkus ?? []) {
		if (!(await catalog.hasVariantSku(tenantId, sku)))
			validator.add(
				fieldPrefix,
				"VARIANT_NOT_FOUND",
				`variant SKU ${sku} does not exist in this organisation's catalog`,
			);
	}
	validator.throwIfInvalid();
}
