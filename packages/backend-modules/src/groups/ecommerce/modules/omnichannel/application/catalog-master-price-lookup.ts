import { ManageProducts } from "../../catalog/public";
import type { MasterPriceLookup } from "./omnichannel.service";

/**
 * OMNI-PRICE-01 master-price adapter: resolves the master price of a
 * SKU from the catalog module (GAP-01 variant prices — retail
 * catalogues price the variant, not the base product) through its
 * public ManageProducts service. A SKU with no priced variant in the
 * catalog resolves to undefined, which the price-sync engine reports
 * as `no-master-price` and never auto-corrects.
 */
export class CatalogMasterPriceLookup implements MasterPriceLookup {
	constructor(private readonly catalog: ManageProducts) {}

	async resolveMasterPrice(
		tenantId: string,
		sku: string,
	): Promise<number | undefined> {
		const normalized = sku.trim().toUpperCase();
		// Search is substring-based, so the exact SKU can sit past the
		// first page when many SKUs share a prefix; walk every page
		// before declaring there is no master price.
		let product: { id: string; sku: string } | undefined;
		for (let pageNumber = 1; !product; pageNumber += 1) {
			const page = await this.catalog.list(
				tenantId,
				{ search: normalized },
				{ page: pageNumber, pageSize: 100 },
			);
			product = page.items.find(
				(entry) => entry.sku.toUpperCase() === normalized,
			);
			if (
				page.items.length === 0 ||
				pageNumber * page.pageSize >= page.total
			)
				break;
		}
		if (!product) return undefined;
		const variants = await this.catalog.listVariants(tenantId, product.id);
		const variant = variants.find(
			(entry) => entry.sku.toUpperCase() === normalized,
		);
		return variant?.price;
	}
}
