import { ApiError } from "@mer/backend-platform";

/**
 * Price authority for the commerce selling modules (cart / checkout /
 * orders). The storefront client posts a full line snapshot including
 * `unitPriceVnd`; that claim is never trusted when the tenant's own
 * records can price the line:
 *
 *  1. Catalog variant price (productId+variantId, or the tenant-unique
 *     SKU) — the catalog is the system of record. A combo product's
 *     own price counts too. Identity must agree: a SKU that resolves
 *     to a different product/variant than the caller named is refused
 *     (PRICE_IDENTITY_MISMATCH), so a cheap variant can never be paired
 *     with an expensive SKU (the SKU is what inventory reserves).
 *  2. Published storefront product (product-seo) when the catalog has
 *     no price for the line (bare product, or a storefront-only
 *     record): published status, VND integer price, not out of stock.
 *  3. An active flash sale for the product: a claim exactly equal to
 *     the sale price is honoured as `flash-sale` (the units are
 *     claimed against the sale limit when the order is placed, so the
 *     price cannot be taken without consuming quota). Any other claim
 *     below/above the server price is recomputed to the server price —
 *     the server price always wins, in both directions.
 *
 * A line no authority can price is `manual`: only staff flows may keep
 * it (admin/manual orders, and the cart where it is flagged
 * `priceSource: "manual"`); public checkout refuses it with
 * PRICE_NOT_VERIFIED instead of selling at a client-invented price.
 *
 * Public channel (`channel: "public"`, cart/checkout/public orders)
 * additionally refuses every catalog line that is not explicitly
 * published + sellable (seed/demo, draft, expired/damaged, unpriced)
 * even when a stale storefront projection still carries a price.
 * Staff/manual orders keep operating on the admin catalogue.
 */

export type PriceSource = "catalog" | "storefront" | "flash-sale" | "manual";

export interface PricedItemInput {
	productId: string;
	variantId?: string;
	sku: string;
	/** Client-claimed unit price, integer VND. Never trusted as-is. */
	unitPriceVnd: number;
}

export interface ResolvedItemPrice {
	/** Server-decided unit price, integer VND. */
	unitPriceVnd: number;
	source: PriceSource;
	/** Set when source is "flash-sale": claim units against this sale. */
	flashSaleId?: string;
	/** Canonical identity from the authority record. */
	productId: string;
	variantId?: string;
	sku: string;
}

export interface CommercePriceAuthority {
	resolveItemPrice(
		tenantId: string,
		item: PricedItemInput,
		options: { allowManual: boolean; channel?: "public" | "staff" },
	): Promise<ResolvedItemPrice>;
}

/** Narrow catalog slice (satisfied by ManageProducts). */
export interface PriceCatalogLookup {
	get(
		tenantId: string,
		productId: string,
	): Promise<{ id: string; sku: string; status: string }>;
	getVariant(
		tenantId: string,
		productId: string,
		variantId: string,
	): Promise<{
		id: string;
		productId: string;
		sku: string;
		price: number;
		status: string;
	}>;
	resolveSkuCatalogInfo(
		tenantId: string,
		sku: string,
	): Promise<
		| {
				productId: string;
				variantId?: string;
				name: string;
				price?: number;
		  }
		| undefined
	>;
	resolveComboBySku(
		tenantId: string,
		sku: string,
	): Promise<
		| {
				product: { id: string; sku: string; status: string };
				comboSpec: { price: number };
				active: boolean;
		  }
		| undefined
	>;
	/**
	 * Public sellability (explicit publish + not seed/demo + sellable
	 * variant). Optional for narrow test doubles; production wiring
	 * passes ManageProducts, which implements it.
	 */
	isPubliclySellableSku?(tenantId: string, sku: string): Promise<boolean>;
}

/** Narrow published-storefront slice (InMemoryPublishedProductStore). */
export interface PriceStorefrontLookup {
	listByTenant(tenantId: string): Array<{
		id: string;
		catalogProductId: string;
		status: string;
		slug: string;
		sku: string;
		price: { amount: number; currency: string };
		availability: string;
	}>;
}

/** Narrow flash-sale slice (satisfied by CommercePromotionsService). */
export interface PriceFlashSaleLookup {
	listFlashSales(
		tenantId: string,
		query?: { productId?: string },
	): Array<{
		id: string;
		productId: string;
		salePriceVnd: number;
		active: boolean;
		startsAt: number | null;
		endsAt: number | null;
	}>;
}

export interface CatalogPriceAuthorityDeps {
	catalog?: PriceCatalogLookup;
	published?: PriceStorefrontLookup;
	promotions?: PriceFlashSaleLookup;
	now?: () => number;
}

function normSku(sku: string): string {
	return sku.trim().toUpperCase();
}

function isNotFound(error: unknown): boolean {
	return error instanceof ApiError && error.status === 404;
}

function identityMismatch(item: PricedItemInput, detail: string): ApiError {
	return new ApiError(
		"PRICE_IDENTITY_MISMATCH",
		`Item identity does not match the catalog record: ${detail}`,
		422,
		{ productId: item.productId, variantId: item.variantId ?? null, sku: item.sku },
	);
}

function notSellable(item: PricedItemInput, detail: string): ApiError {
	return new ApiError("PRODUCT_NOT_SELLABLE", detail, 422, {
		productId: item.productId,
		variantId: item.variantId ?? null,
		sku: item.sku,
	});
}

export class CatalogPriceAuthority implements CommercePriceAuthority {
	constructor(private readonly deps: CatalogPriceAuthorityDeps) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	async resolveItemPrice(
		tenantId: string,
		item: PricedItemInput,
		options: { allowManual: boolean; channel?: "public" | "staff" },
	): Promise<ResolvedItemPrice> {
		const tenant = tenantId.trim().toLowerCase();
		const sku = normSku(item.sku);
		let base:
			| {
					price: number;
					source: "catalog" | "storefront";
					productId: string;
					variantId?: string;
					sku: string;
			  }
			| undefined;
		// The named product exists in the catalog but carries no price:
		// a named variant that does not exist under it is a forgery,
		// not a manual line.
		let catalogProductKnown = false;

		if (this.deps.catalog) {
			base = await this.fromCatalog(tenant, item, sku, (known) => {
				catalogProductKnown = known;
			});
		}
		if (options.channel === "public") {
			// Seed/demo SKUs are never public merchandise, whatever a
			// stale projection or manual cart line claims.
			if (/^(MER-DEMO-|SEED-|MER-REAL-)/i.test(sku)) {
				throw notSellable(item, `SKU ${sku} is not a public listing`);
			}
			// A catalog-known line must pass the public gate; this also
			// blocks the storefront fallback for a bare seed product.
			if (
				(base?.source === "catalog" || catalogProductKnown) &&
				this.deps.catalog?.isPubliclySellableSku &&
				!(await this.deps.catalog.isPubliclySellableSku(tenant, sku))
			) {
				throw notSellable(
					item,
					`SKU ${sku} is not published for public sale`,
				);
			}
		}
		if (!base && this.deps.published) {
			base = this.fromStorefront(tenant, item, sku);
		}
		if (!base && catalogProductKnown && item.variantId) {
			throw identityMismatch(
				item,
				`variant ${item.variantId} does not exist for product ${item.productId}`,
			);
		}

		if (base) {
			// Flash-sale price: honoured only on an exact claim, and
			// only while the sale is live. The order placement claims
			// the units, so quota is consumed exactly once per order.
			if (this.deps.promotions && item.unitPriceVnd < base.price) {
				const now = this.now();
				const sale = this.deps.promotions
					.listFlashSales(tenant, { productId: base.productId })
					.find(
						(entry) =>
							entry.active &&
							entry.salePriceVnd === item.unitPriceVnd &&
							(entry.startsAt === null || now >= entry.startsAt) &&
							(entry.endsAt === null || now <= entry.endsAt),
					);
				if (sale) {
					return {
						unitPriceVnd: sale.salePriceVnd,
						source: "flash-sale",
						flashSaleId: sale.id,
						productId: base.productId,
						variantId: base.variantId,
						sku: base.sku,
					};
				}
			}
			// Server price wins over any other claim, low or high.
			return {
				unitPriceVnd: base.price,
				source: base.source,
				productId: base.productId,
				variantId: base.variantId,
				sku: base.sku,
			};
		}

		if (options.allowManual) {
			return {
				unitPriceVnd: item.unitPriceVnd,
				source: "manual",
				productId: item.productId,
				variantId: item.variantId,
				sku: item.sku,
			};
		}
		throw new ApiError(
			"PRICE_NOT_VERIFIED",
			"No catalog or storefront price exists for this item; public checkout cannot sell it at a client-declared price",
			422,
			{ productId: item.productId, variantId: item.variantId ?? null, sku: item.sku },
		);
	}

	private async fromCatalog(
		tenant: string,
		item: PricedItemInput,
		sku: string,
		markProductKnown: (known: boolean) => void,
	): Promise<
		| {
				price: number;
				source: "catalog";
				productId: string;
				variantId?: string;
				sku: string;
		  }
		| undefined
	> {
		const catalog = this.deps.catalog!;

		// Exact variant first.
		if (item.variantId) {
			try {
				const variant = await catalog.getVariant(
					tenant,
					item.productId,
					item.variantId,
				);
				if (normSku(variant.sku) !== sku) {
					throw identityMismatch(
						item,
						`variant ${item.variantId} carries SKU ${variant.sku}, not ${item.sku}`,
					);
				}
				if (variant.status !== "active") {
					throw notSellable(item, `Variant ${variant.sku} is not active`);
				}
				return {
					price: variant.price,
					source: "catalog",
					productId: variant.productId,
					variantId: variant.id,
					sku: variant.sku,
				};
			} catch (error) {
				if (!isNotFound(error)) throw error;
				// productId may be a storefront id/slug: fall through to
				// the SKU lookup, which checks identity itself.
			}
		}

		// Tenant-unique SKU lookup (variant SKU or product SKU).
		let info: Awaited<ReturnType<PriceCatalogLookup["resolveSkuCatalogInfo"]>>;
		try {
			info = await catalog.resolveSkuCatalogInfo(tenant, sku);
		} catch (error) {
			// An SKU shape the catalog rejects cannot resolve there;
			// the storefront/manual path decides. Real failures
			// (DB down) must fail closed, not fall back to manual.
			if (error instanceof ApiError && error.status === 400) info = undefined;
			else throw error;
		}
		if (info) {
			markProductKnown(true);
			if (!this.productIdAgrees(tenant, item, info.productId, sku)) {
				throw identityMismatch(
					item,
					`SKU ${item.sku} belongs to product ${info.productId}, not ${item.productId}`,
				);
			}
			if (info.price !== undefined) {
				if (item.variantId && info.variantId !== item.variantId) {
					throw identityMismatch(
						item,
						`SKU ${item.sku} is variant ${info.variantId ?? "none"}, not ${item.variantId}`,
					);
				}
				return {
					price: info.price,
					source: "catalog",
					productId: info.productId,
					variantId: info.variantId,
					sku,
				};
			}
			// Bare product SKU: only a combo carries its own price.
			const combo = await catalog.resolveComboBySku(tenant, sku);
			if (combo) {
				if (combo.product.status !== "active" || !combo.active) {
					throw notSellable(item, `Combo ${sku} is not currently sellable`);
				}
				return {
					price: combo.comboSpec.price,
					source: "catalog",
					productId: combo.product.id,
					sku: combo.product.sku,
				};
			}
			return undefined;
		}

		// SKU unknown to the catalog: if the named product exists, its
		// SKU must agree (a real product id paired with an invented SKU
		// is a forgery), and a closed product is not sellable at all.
		try {
			const product = await catalog.get(tenant, item.productId);
			markProductKnown(true);
			if (normSku(product.sku) !== sku && !item.variantId) {
				throw identityMismatch(
					item,
					`product ${item.productId} carries SKU ${product.sku}, not ${item.sku}`,
				);
			}
			if (product.status !== "active") {
				throw notSellable(item, `Product ${product.sku} is not active`);
			}
		} catch (error) {
			if (!isNotFound(error)) throw error;
		}
		return undefined;
	}

	/**
	 * The caller's productId agrees with the catalog product when it is
	 * the catalog id itself, or the id/slug of the published storefront
	 * record for that catalog product + SKU.
	 */
	private productIdAgrees(
		tenant: string,
		item: PricedItemInput,
		catalogProductId: string,
		sku: string,
	): boolean {
		if (item.productId === catalogProductId) return true;
		if (!this.deps.published) return false;
		return this.deps.published
			.listByTenant(tenant)
			.some(
				(entry) =>
					entry.catalogProductId === catalogProductId &&
					normSku(entry.sku) === sku &&
					(entry.id === item.productId || entry.slug === item.productId),
			);
	}

	private fromStorefront(
		tenant: string,
		item: PricedItemInput,
		sku: string,
	):
		| {
				price: number;
				source: "storefront";
				productId: string;
				variantId?: string;
				sku: string;
		  }
		| undefined {
		const matches = this.deps.published!.listByTenant(tenant).filter(
			(entry) => normSku(entry.sku) === sku,
		);
		if (matches.length === 0) return undefined;
		const entry = matches.find(
			(candidate) =>
				candidate.id === item.productId ||
				candidate.catalogProductId === item.productId ||
				candidate.slug === item.productId,
		);
		if (!entry) {
			throw identityMismatch(
				item,
				`SKU ${item.sku} is published under a different product`,
			);
		}
		if (entry.status !== "published") {
			throw notSellable(item, `Storefront product ${entry.sku} is not published`);
		}
		if (entry.availability === "out_of_stock") {
			throw notSellable(item, `Storefront product ${entry.sku} is out of stock`);
		}
		if (
			entry.price.currency.trim().toUpperCase() !== "VND" ||
			!Number.isInteger(entry.price.amount) ||
			entry.price.amount < 0
		) {
			// A non-VND / fractional storefront price cannot price a VND
			// order line; treat as unpriced rather than converting.
			return undefined;
		}
		return {
			price: entry.price.amount,
			source: "storefront",
			productId: entry.catalogProductId,
			sku: entry.sku,
		};
	}
}

/** Apply a resolved price onto a line snapshot in place. */
export function applyResolvedPrice<
	T extends {
		productId: string;
		variantId?: string;
		sku: string;
		unitPriceVnd: number;
		priceSource?: PriceSource;
		flashSaleId?: string;
	},
>(line: T, resolved: ResolvedItemPrice): T {
	line.productId = resolved.productId;
	line.variantId = resolved.variantId;
	line.sku = resolved.sku;
	line.unitPriceVnd = resolved.unitPriceVnd;
	line.priceSource = resolved.source;
	line.flashSaleId = resolved.flashSaleId;
	return line;
}
