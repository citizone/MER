import {
	Body,
	Controller,
	Delete,
	Get,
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
	ProductType,
	SkuGenerationRule,
	UnitConversion,
	UsedGrade,
} from "../../domain/product"
import { PRODUCT_LIST_PERMISSION } from "./permission"

interface ProductListQuery {
	page?: string
	pageSize?: string
	q?: string
	status?: string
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
}

interface CreateVariantBody extends ConditionBody {
	/** PIM-01: optional — omitted SKUs are generated from the tenant rule. */
	sku?: string
	attributes?: Record<string, string>
	price: number
	compareAtPrice?: number
	barcode?: string
}

interface UpdateVariantBody extends ConditionBody {
	sku?: string
	attributes?: Record<string, string>
	price?: number
	compareAtPrice?: number
	barcode?: string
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
		return {
			data: await this.products.list(
				orgId,
				{ search: query.q, status: parseStatus(query.status) },
				{ page: query.page, pageSize: query.pageSize },
			),
		}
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
	) {
		return { data: this.products.setSkuRule(orgId, body) }
	}

	@Get("sku-rules")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listSkuRules(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.products.listSkuRules(orgId) }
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
	) {
		return { data: await this.products.create(orgId, body) }
	}

	@Patch(":productId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async update(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: UpdateProductBody,
	) {
		return { data: await this.products.update(orgId, productId, body) }
	}

	/** Replace the configurable-build spec (admin build editor). */
	@Put(":productId/build-spec")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async setBuildSpec(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: BuildSpec,
	) {
		return {
			data: await this.products.update(orgId, productId, {
				productType: "configurable-build",
				buildSpec: body ?? ({} as BuildSpec),
			}),
		}
	}

	/** Replace the combo spec; version increments server-side. */
	@Put(":productId/combo-spec")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async setComboSpec(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: ComboSpec,
	) {
		return {
			data: await this.products.update(orgId, productId, {
				productType: "combo",
				comboSpec: body ?? ({} as ComboSpec),
			}),
		}
	}

	/** Soft delete: closes the product; the record (and its history) stays. */
	@Delete(":productId")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async close(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	) {
		return { data: await this.products.close(orgId, productId) }
	}

	// ── GAP-01 variants ─────────────────────────────────────────────────

	@Get(":productId/variants")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.read")
	async listVariants(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	) {
		return { data: await this.products.listVariants(orgId, productId) }
	}

	@Post(":productId/variants")
	@SetMetadata(PRODUCT_LIST_PERMISSION, "catalog.product.manage")
	async createVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Body() body: CreateVariantBody,
	) {
		return {
			data: await this.products.createVariant(orgId, productId, body),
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
	) {
		return {
			data: await this.products.updateVariant(
				orgId,
				productId,
				variantId,
				body,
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
	) {
		return {
			data: await this.products.closeVariant(orgId, productId, variantId),
		}
	}
}
