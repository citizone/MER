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
		const page = await this.catalog.list(
			tenantId,
			{ search: normalized },
			{ page: 1, pageSize: 100 },
		);
		const product = page.items.find(
			(entry) => entry.sku.toUpperCase() === normalized,
		);
		if (!product) return undefined;
		const variants = await this.catalog.listVariants(tenantId, product.id);
		const variant = variants.find(
			(entry) => entry.sku.toUpperCase() === normalized,
		);
		return variant?.price;
	}
}
