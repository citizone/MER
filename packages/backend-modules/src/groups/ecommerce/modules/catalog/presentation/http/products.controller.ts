import { paginateListIfRequested } from "@mer/backend-platform";
import {
	Body,
	Controller,
	Delete,
	Get,
	Header,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common"
import { ManageProducts } from "../../application/manage-products"
import type {
	BuildSpec,
	ComboSpec,
	ProductCondition,
	ProductStatus,
	ProductStorefront,
	ProductType,
	SkuGenerationRule,
	UnitConversion,
	UsedGrade,
	VariationAttribute,
} from "../../domain/product"
import type {
	GlobalOptionInput,
	ProductReviewInput,
	TaxonomyItemInput,
} from "../../application/product-storefront"
import { PRODUCT_LIST_PERMISSION } from "./permission"

interface ProductListQuery {
	page?: string
	pageSize?: string
	q?: string
	status?: string
	/** CATALOG-FIX-2012 admin filters (slug or id, comma-separated). */
	category?: string
	brand?: string
	collection?: string
	label?: string
	tag?: string
	publishStatus?: string
	stock?: string
	featured?: string
	condition?: string
}

/** GAP-15: faceted-search query params; attribute filters arrive as attr.<key>=v1,v2. */
interface FacetSearchQuery {
	page?: string
	pageSize?: string
	q?: string
	categoryIds?: string
	brands?: string
	priceMin?: string
	priceMax?: string
	condition?: string
	inStock?: string
	sort?: string
	[key: string]: string | undefined
}

function parseFacetQuery(query: FacetSearchQuery) {
	const attributes: Record<string, string[]> = {}
	for (const [key, value] of Object.entries(query)) {
		if (key.startsWith("attr.") && value !== undefined) {
			attributes[key.slice("attr.".length)] = value
				.split(",")
				.map((entry) => entry.trim())
				.filter((entry) => entry.length > 0)
		}
	}
	const split = (value?: string) =>
		value === undefined
			? undefined
			: value
					.split(",")
					.map((entry) => entry.trim())
					.filter((entry) => entry.length > 0)
	const toNumber = (value?: string) =>
		value === undefined || value.trim() === "" ? undefined : Number(value)
	const condition: "new" | "used" | undefined =
		query.condition === "new" || query.condition === "used"
			? query.condition
			: undefined
	return {
		q: query.q,
		categoryIds: split(query.categoryIds),
		brands: split(query.brands),
		attributes,
		priceMin: toNumber(query.priceMin),
		priceMax: toNumber(query.priceMax),
		condition,
		inStock: query.inStock === "true" ? true : undefined,
		sort: query.sort as
			"price-asc" | "price-desc" | "name-asc" | "name-desc" | undefined,
		page: query.page,
		pageSize: query.pageSize,
	}
}

/** GAP-13 condition fields shared by the product and variant bodies. */
interface ConditionBody {
	condition?: ProductCondition
	grading?: UsedGrade
	warrantyMonths?: number
}

interface CreateProductBody extends ConditionBody {
	/** PIM-01: optional — omitted SKUs are generated from the tenant rule. */
	sku?: string
	name: string
	brandId?: string
	brandName?: string
	categoryId?: string
	attributeValues?: Record<string, string>
	productType?: ProductType
	buildSpec?: BuildSpec
	/** PIM-01/02 completion fields. */
	barcode?: string
	baseUnit?: string
	unitConversions?: UnitConversion[]
	comboSpec?: ComboSpec
	/** STOREFRONT-01: permalink + Botble-style presentation profile. */
	slug?: string
	storefront?: ProductStorefront
}

interface UpdateProductBody extends ConditionBody {
	sku?: string
	name?: string
	brandId?: string
	brandName?: string
	categoryId?: string
	attributeValues?: Record<string, string>
	productType?: ProductType
	buildSpec?: BuildSpec
	barcode?: string
	baseUnit?: string
	unitConversions?: UnitConversion[]
	comboSpec?: ComboSpec
	/** STOREFRONT-01: permalink + Botble-style presentation profile. */
	slug?: string
	storefront?: ProductStorefront
}

interface CreateVariantBody extends ConditionBody {
	/** PIM-01: optional — omitted SKUs are generated from the tenant rule. */
	sku?: string
	attributes?: Record<string, string>
	price: number
	compareAtPrice?: number
	barcode?: string
	/** STOREFRONT-01 variant presentation fields. */
	image?: string
	weightGrams?: number
	isDefault?: boolean
}

interface UpdateVariantBody extends ConditionBody {
	sku?: string
	attributes?: Record<string, string>
	price?: number
	compareAtPrice?: number
	barcode?: string
	/** STOREFRONT-01 variant presentation fields. */
	image?: string
	weightGrams?: number
	isDefault?: boolean
}

function parseStatus(value?: string): ProductStatus | undefined {
	return value === "active" || value === "closed" ? value : undefined
}

/**
 * Catalog product API (ARCH-03 standard, ARCH-18 completion): paginated
 * list with basic filters, get, create, update and a soft-close delete.
 * Every handler declares its permission through the shared metadata key;
 * reads use catalog.product.read, writes catalog.product.manage.
 */
@Controller({ path: "orgs/:orgId/products", version: "1" })
export class ProductsController {
	constructor(
		@Inject(ManageProducts) private readonly products: ManageProducts,
	) {}

	@Get()
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async list(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: ProductListQuery,
	) {
		const refs = (value?: string) =>
			value
				? value
						.split(",")
						.map((entry) => entry.trim())
						.filter(Boolean)
				: undefined
		return {
			data: await this.products.listAdmin(
				orgId,
				{
					search: query.q,
					status: parseStatus(query.status),
					categoryRefs: refs(query.category),
					brandRefs: refs(query.brand),
					collectionRefs: refs(query.collection),
					labelRefs: refs(query.label),
					tagRefs: refs(query.tag),
					publishStatus:
						query.publishStatus === "published" ||
						query.publishStatus === "draft" ||
						query.publishStatus === "pending"
							? query.publishStatus
							: undefined,
					stock: query.stock,
					featured:
						query.featured === "true"
							? true
							: query.featured === "false"
								? false
								: undefined,
					condition:
						query.condition === "new" || query.condition === "used"
							? query.condition
							: undefined,
				},
				{ page: query.page, pageSize: query.pageSize },
			),
		}
	}

	/**
	 * CATALOG-FIX-2012: idempotent taxonomy bootstrap for this org
	 * (MER Tech tree + Market/Platform roots; no products/prices).
	 * Runs automatically on API start for the owner/demo orgs; this
	 * endpoint lets an admin repair/verify any org on demand.
	 */
	// CONT-BE-2112: catalog export/import (literal routes, before
	// :productId). Import creates drafts only and is SKU-idempotent;
	// see ManageProducts.importProducts for the safety contract.
	@Get("export.csv")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	@Header("Content-Type", "text/csv; charset=utf-8")
	@Header(
		"Content-Disposition",
		'attachment; filename="mer-catalog-products.csv"',
	)
	async exportCsv(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: ProductListQuery,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		const refs = (value?: string) =>
			value
				? value.split(",").map((entry) => entry.trim()).filter(Boolean)
				: undefined
		return this.products.exportProductsCsv(
			orgId,
			{
				search: query.q,
				status: parseStatus(query.status),
				categoryRefs: refs(query.category),
				brandRefs: refs(query.brand),
			},
			{ actorId },
		)
	}

	@Post("import")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async importProducts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: unknown,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: await this.products.importProducts(orgId, body ?? {}, { actorId }) }
	}

	@Post("bootstrap")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async bootstrap(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.products.ensureCatalogBootstrap(orgId) }
	}

	/** GAP-15: faceted search over sellable items (priced variants). */
	@Get("search")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async search(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: FacetSearchQuery,
	) {
		return {
			data: await this.products.facetedSearch(
				orgId,
				parseFacetQuery(query),
			),
		}
	}

	/** GAP-15: the facet index (counts per dimension) for a filter set. */
	@Get("facets")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async facets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: FacetSearchQuery,
	) {
		return {
			data: await this.products.getFacets(orgId, parseFacetQuery(query)),
		}
	}

	/** PIM-01: the tenant's automatic-SKU generation rules. */
	@Post("sku-rules")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async setSkuRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: SkuGenerationRule,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.products.setSkuRule(orgId, body, { actorId }) }
	}

	@Get("sku-rules")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listSkuRules(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: paginateListIfRequested(this.products.listSkuRules(orgId), page, pageSize) };
	}

	// ── STOREFRONT-01: global options, taxonomy, review moderation ──
	// Declared before :productId so the literal segments win.

	@Get("options")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listOptions(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.products.listGlobalOptions(orgId) }
	}

	@Post("options")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async createOption(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: GlobalOptionInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.products.createGlobalOption(orgId, body ?? {}, { actorId }) }
	}

	@Patch("options/:optionId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async updateOption(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("optionId", new ParseUUIDPipe()) optionId: string,
		@Body() body: GlobalOptionInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.products.updateGlobalOption(orgId, optionId, body ?? {}, { actorId }),
		}
	}

	@Delete("options/:optionId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async deleteOption(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("optionId", new ParseUUIDPipe()) optionId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: await this.products.deleteGlobalOption(orgId, optionId, { actorId }) }
	}

	@Get("taxonomies/:kind")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listTaxonomy(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("kind") kind: string,
		@Query("counts") counts?: string,
	) {
		// Counts scan every product of the tenant; only the taxonomy
		// manager displays them. Editor/detail/picker lists stay
		// lightweight so opening a product never fans out into
		// full-catalog scans that can time out under load.
		return {
			data:
				counts === "1" || counts === "true"
					? await this.products.listTaxonomyItemsWithCounts(orgId, kind)
					: this.products.listTaxonomyItems(orgId, kind),
		}
	}

	@Post("taxonomies/:kind")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async createTaxonomyItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("kind") kind: string,
		@Body() body: TaxonomyItemInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.products.createTaxonomyItem(orgId, kind, body ?? {}, { actorId }),
		}
	}

	@Patch("taxonomies/:kind/:itemId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async updateTaxonomyItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("kind") kind: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
		@Body() body: TaxonomyItemInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.updateTaxonomyItem(
				orgId,
				kind,
				itemId,
				body ?? {},
				{ actorId },
			),
		}
	}

	@Delete("taxonomies/:kind/:itemId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async deleteTaxonomyItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("kind") kind: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.deleteTaxonomyItem(orgId, kind, itemId, { actorId }),
		}
	}

	/** Review moderation queue across products (newest first). */
	@Get("reviews")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listReviews(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query()
		query: {
			productId?: string
			status?: string
			q?: string
			page?: string
			pageSize?: string
		},
	) {
		return {
			data: await this.products.listReviews(orgId, {
				productId: query.productId,
				status: query.status,
				search: query.q,
				page: query.page,
				pageSize: query.pageSize,
			}),
		}
	}

	@Patch("reviews/:reviewId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async updateReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("reviewId", new ParseUUIDPipe()) reviewId: string,
		@Body() body: { status?: unknown; reply?: unknown },
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.products.updateReview(orgId, reviewId, body ?? {}, { actorId }),
		}
	}

	@Delete("reviews/:reviewId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async deleteReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("reviewId", new ParseUUIDPipe()) reviewId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.products.deleteReview(orgId, reviewId, { actorId }) }
	}

	@Get(":productId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async get(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	) {
		return { data: await this.products.get(orgId, productId) }
	}

	/** PIM-02: whole combos still sellable from component stock. */
	@Get(":productId/combo-availability")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async comboAvailability(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	) {
		return {
			data: await this.products.getComboAvailability(orgId, productId),
		}
	}

	/** PIM-01: convert a quantity between two units of the product. */
	@Post(":productId/convert-quantity")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async convertQuantity(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body()
		body: { quantity: number; fromUnit?: string; toUnit?: string },
	) {
		return {
			data: await this.products.convertQuantity(orgId, productId, body),
		}
	}

	/** GAP-16: quote a build (compatibility check + price) without selling it. */
	@Post(":productId/build-quote")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async buildQuote(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body()
		body: { selections: { slotKey: string; sku: string }[] },
	) {
		return {
			data: await this.products.evaluateBuildQuote(
				orgId,
				productId,
				body.selections ?? [],
			),
		}
	}

	@Post()
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async create(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateProductBody,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: await this.products.create(orgId, body, { actorId }) }
	}

	@Patch(":productId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async update(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: UpdateProductBody,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: await this.products.update(orgId, productId, body, { actorId }) }
	}

	/** Replace the configurable-build spec (admin build editor). */
	@Put(":productId/build-spec")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async setBuildSpec(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: BuildSpec,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.update(
				orgId,
				productId,
				{
					productType: "configurable-build",
					buildSpec: body ?? ({} as BuildSpec),
				},
				{ actorId },
			),
		}
	}

	/** Replace the combo spec; version increments server-side. */
	@Put(":productId/combo-spec")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async setComboSpec(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: ComboSpec,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.update(
				orgId,
				productId,
				{
					productType: "combo",
					comboSpec: body ?? ({} as ComboSpec),
				},
				{ actorId },
			),
		}
	}

	/** Soft delete: closes the product; the record (and its history) stays. */
	@Delete(":productId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async close(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: await this.products.close(orgId, productId, { actorId }) }
	}

	/** STOREFRONT-01: duplicate product + profile + variations as a draft. */
	@Post(":productId/duplicate")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async duplicate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: await this.products.duplicate(orgId, productId, { actorId }) }
	}

	/** STOREFRONT-01: materialise variation attribute combinations. */
	@Post(":productId/variants/generate")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async generateVariants(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body()
		body: {
			attributes?: VariationAttribute[]
			price?: number
			compareAtPrice?: number
		},
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.generateVariants(orgId, productId, body ?? {}, { actorId }),
		}
	}

	/** STOREFRONT-01: reviews of one product (moderation + editor tab). */
	@Get(":productId/reviews")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listProductReviews(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Query() query: { status?: string; page?: string; pageSize?: string },
	) {
		return {
			data: await this.products.listReviews(orgId, {
				productId,
				status: query.status,
				page: query.page,
				pageSize: query.pageSize,
			}),
		}
	}

	/** Storefront review submission; lands as pending for moderation. */
	@Post(":productId/reviews")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async createReview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: ProductReviewInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.createReview(orgId, productId, body ?? {}, { actorId }),
		}
	}

	@Get(":productId/rating-summary")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async ratingSummary(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	) {
		return { data: await this.products.getRatingSummary(orgId, productId) }
	}

	// ── GAP-01 variants ─────────────────────────────────────────────────

	@Get(":productId/variants")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listVariants(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: paginateListIfRequested(await this.products.listVariants(orgId, productId), page, pageSize) };
	}

	@Post(":productId/variants")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async createVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: CreateVariantBody,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.createVariant(orgId, productId, body, { actorId }),
		}
	}

	@Get(":productId/variants/:variantId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async getVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
	) {
		return {
			data: await this.products.getVariant(orgId, productId, variantId),
		}
	}

	@Patch(":productId/variants/:variantId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async updateVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
		@Body() body: UpdateVariantBody,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.updateVariant(
				orgId,
				productId,
				variantId,
				body,
				{ actorId },
			),
		}
	}

	/** Soft delete: closes the variant; the record stays. */
	@Delete(":productId/variants/:variantId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async closeVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.products.closeVariant(orgId, productId, variantId, { actorId }),
		}
	}
}
