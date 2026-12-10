import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// catalog API surface (frontend Phase 5 — completes FE-06 together
// with Phase 1 catalog-inventory, Phase 4 product-pim and this
// phase's product-seo).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/ecommerce/modules/catalog/
// domain/product.ts): the catalog is the master-data source for
// products and variants — SKUs, brands, categories, attributes,
// conditions (new/used with A–D grading), configurable PC builds
// (slots + compatibility rules + assembly fee), combos with versioned
// pricing, barcodes and unit conversions. These screens are the
// master-data surfaces beyond the Phase 1 catalog-inventory
// reference: product/variant CRUD, the faceted search workbench
// (the same engine the storefront and POS search run on), build
// quoting, combo availability, unit conversion and the per-category
// SKU generation rules.
//
// ─────────────────────────────────────────────────────────────────────────────

export type ProductStatus = "active" | "closed";
export type ProductCondition = "new" | "used";
export type ConditionGrade = "A" | "B" | "C" | "D";
export type ProductType =
  | "standard"
  | "configurable-build"
  | "digital-service"
  | "combo";

export interface UnitConversion {
  unit: string;
  factor: number;
}

export interface BuildSlot {
  key: string;
  label: string;
  required: boolean;
  componentSkus: string[];
}

export interface BuildCompatibilityRule {
  id: string;
  kind: string;
  slotA?: string;
  slotB?: string;
  attribute?: string;
  message?: string;
  [key: string]: unknown;
}

export interface BuildSpec {
  assemblyFee: number;
  slots: BuildSlot[];
  rules: BuildCompatibilityRule[];
}

export interface ComboComponent {
  sku: string;
  quantity: number;
}

export interface ComboSpec {
  components: ComboComponent[];
  price: number;
  effectiveFrom?: number;
  effectiveTo?: number;
  version: number;
}

export interface ProductRecord {
  id: string;
  tenantId: string;
  sku: string;
  name: string;
  status: ProductStatus;
  brandId?: string;
  brandName?: string;
  categoryId?: string;
  attributeValues?: Record<string, string>;
  condition?: ProductCondition;
  grading?: ConditionGrade;
  warrantyMonths?: number;
  productType?: ProductType;
  buildSpec?: BuildSpec;
  barcode?: string;
  baseUnit?: string;
  unitConversions: UnitConversion[];
  comboSpec?: ComboSpec;
  createdAt: number;
  updatedAt: number;
}

export interface ProductVariant {
  id: string;
  tenantId: string;
  productId: string;
  sku: string;
  attributes: Record<string, string>;
  price: number;
  compareAtPrice?: number;
  status: ProductStatus;
  condition?: ProductCondition;
  grading?: ConditionGrade;
  warrantyMonths?: number;
  barcode?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProductBody {
  sku: string;
  name: string;
  brandId?: string;
  brandName?: string;
  categoryId?: string;
  attributeValues?: Record<string, string>;
  condition?: ProductCondition;
  grading?: ConditionGrade;
  warrantyMonths?: number;
  productType?: ProductType;
  barcode?: string;
  baseUnit?: string;
  unitConversions?: UnitConversion[];
}

export interface VariantBody {
  sku: string;
  attributes?: Record<string, string>;
  price: number;
  compareAtPrice?: number;
  condition?: ProductCondition;
  grading?: ConditionGrade;
  warrantyMonths?: number;
  barcode?: string;
}

export interface SkuGenerationRule {
  id: string;
  tenantId: string;
  prefix: string;
  sequenceWidth?: number;
  separator?: string;
  categoryId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface FacetedSearchItem {
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  brandId?: string;
  brandName?: string;
  categoryId?: string;
  price: number;
  compareAtPrice?: number;
  condition: ProductCondition;
  grading?: ConditionGrade;
  attributes: Record<string, string>;
  availableQuantity: number | null;
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface Facet {
  key: string;
  values: FacetValue[];
}

export interface FacetedSearchResult {
  items: FacetedSearchItem[];
  total: number;
  page: number;
  pageSize: number;
  facets: Facet[];
}

export interface FacetedSearchQuery {
  q?: string;
  categoryIds?: string[];
  brands?: string[];
  priceMin?: number;
  priceMax?: number;
  condition?: ProductCondition;
  inStock?: boolean;
  sort?: "price-asc" | "price-desc" | "name-asc" | "name-desc";
  attributes?: Record<string, string[]>;
  page?: number;
  pageSize?: number;
}

export interface ConvertQuantityResult {
  productId: string;
  sku: string;
  fromUnit: string;
  toUnit: string;
  quantity: number;
  baseQuantity: number;
  exact: boolean;
}

export interface BuildComponent {
  sku: string;
  price: number;
  attributes: Record<string, string>;
  warrantyMonths?: number;
}

export interface BuildViolation {
  ruleId: string;
  kind: string;
  message: string;
  slotKey?: string;
}

export interface BuildEvaluation {
  valid: boolean;
  violations: BuildViolation[];
  components: Record<string, BuildComponent>;
  componentsTotal: number;
  assemblyFee: number;
  totalPrice: number;
}

export interface ComboComponentAvailability {
  sku: string;
  quantity: number;
  available: number;
  combos: number;
}

export interface ComboAvailability {
  productId: string;
  sku: string;
  version: number;
  price: number;
  active: boolean;
  components: ComboComponentAvailability[];
  combosAvailable: number;
  limitingSkus: string[];
}

const base = (orgId: string) => `/orgs/${orgId}/products`;

export const catalogOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  dataPromise: Promise<any>,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await dataPromise;
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

const PRD1 = "cp111111-1111-4111-8111-111111111111";
const PRD2 = "cp222222-2222-4222-8222-222222222222";
const VAR1 = "cv111111-1111-4111-8111-111111111111";
const VAR2 = "cv222222-2222-4222-8222-222222222222";
const T0 = 1733500000000;

// ── Products ───────────────────────────────────────────────────────────────
export async function listProducts(
  orgId: string,
  filter: { q?: string; status?: ProductStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ProductRecord>> {
    return pageOf<ProductRecord>(merGet<any>(`${base(orgId)}`, { params: { ...filter, page, pageSize } }), { ...filter, page, pageSize });
}

export async function getProduct(
  orgId: string,
  productId: string
): Promise<ProductRecord> {
    return merGet<ProductRecord>(`${base(orgId)}/${productId}`);
}

export async function createProduct(
  orgId: string,
  body: ProductBody
): Promise<ProductRecord> {
    return merPost<ProductRecord>(`${base(orgId)}`, body);
}

export async function updateProduct(
  orgId: string,
  productId: string,
  body: Partial<ProductBody>
): Promise<ProductRecord> {
    return merPatch<ProductRecord>(`${base(orgId)}/${productId}`, body);
}

/** Soft delete: closes the product; record and history stay. */
export async function deleteProduct(
  orgId: string,
  productId: string
): Promise<ProductRecord> {
    return merDelete<ProductRecord>(`${base(orgId)}/${productId}`);
}

export async function setBuildSpec(
  orgId: string,
  productId: string,
  buildSpec: BuildSpec
): Promise<ProductRecord> {
    return merPut<ProductRecord>(`${base(orgId)}/${productId}/build-spec`, buildSpec);
}

export async function setComboSpec(
  orgId: string,
  productId: string,
  comboSpec: Omit<ComboSpec, "version">
): Promise<ProductRecord> {
    return merPut<ProductRecord>(`${base(orgId)}/${productId}/combo-spec`, comboSpec);
}

export async function getComboAvailability(
  orgId: string,
  productId: string
): Promise<ComboAvailability> {
    return merGet<ComboAvailability>(`${base(orgId)}/${productId}/combo-availability`);
}

export async function convertQuantity(
  orgId: string,
  productId: string,
  body: { quantity: number; fromUnit?: string; toUnit?: string }
): Promise<ConvertQuantityResult> {
    return merPost<ConvertQuantityResult>(
    `${base(orgId)}/${productId}/convert-quantity`,
    body
  );
}

export async function buildQuote(
  orgId: string,
  productId: string,
  selections: { slotKey: string; sku: string }[]
): Promise<BuildEvaluation> {
    return merPost<BuildEvaluation>(`${base(orgId)}/${productId}/build-quote`, {
    selections,
  });
}

// ── Variants ───────────────────────────────────────────────────────────────
export async function listVariants(
  orgId: string,
  productId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ProductVariant>> {
    return pageOf<ProductVariant>(merGet<any>(`${base(orgId)}/${productId}/variants`, { params: {
    page,
    pageSize,
  } }), {
    page,
    pageSize,
  });
}

export async function createVariant(
  orgId: string,
  productId: string,
  body: VariantBody
): Promise<ProductVariant> {
    return merPost<ProductVariant>(`${base(orgId)}/${productId}/variants`, body);
}

export async function updateVariant(
  orgId: string,
  productId: string,
  variantId: string,
  body: Partial<VariantBody>
): Promise<ProductVariant> {
    return merPatch<ProductVariant>(
    `${base(orgId)}/${productId}/variants/${variantId}`,
    body
  );
}

/** Soft delete: closes the variant; the record stays. */
export async function deleteVariant(
  orgId: string,
  productId: string,
  variantId: string
): Promise<ProductVariant> {
    return merDelete<ProductVariant>(
    `${base(orgId)}/${productId}/variants/${variantId}`
  );
}

// ── Faceted search workbench ───────────────────────────────────────────────
function toSearchParams(query: FacetedSearchQuery): Record<string, unknown> {
  const params: Record<string, unknown> = {
    q: query.q,
    priceMin: query.priceMin,
    priceMax: query.priceMax,
    condition: query.condition,
    inStock: query.inStock,
    sort: query.sort,
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
  };
  if (query.categoryIds?.length) params.categoryIds = query.categoryIds.join(",");
  if (query.brands?.length) params.brands = query.brands.join(",");
  for (const [key, values] of Object.entries(query.attributes ?? {})) {
    if (values.length) params[`attr.${key}`] = values.join(",");
  }
  return params;
}

export async function searchProducts(
  orgId: string,
  query: FacetedSearchQuery
): Promise<FacetedSearchResult> {
    return merGet<FacetedSearchResult>(`${base(orgId)}/search`, {
    params: toSearchParams(query),
  });
}

export async function getFacets(
  orgId: string,
  query: FacetedSearchQuery
): Promise<FacetedSearchResult> {
    return merGet<FacetedSearchResult>(`${base(orgId)}/facets`, {
    params: toSearchParams(query),
  });
}

// ── SKU generation rules ───────────────────────────────────────────────────
export async function listSkuRules(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SkuGenerationRule>> {
    return pageOf<SkuGenerationRule>(merGet<any>(`${base(orgId)}/sku-rules`, { params: { page, pageSize } }), { page, pageSize });
}

export async function createSkuRule(
  orgId: string,
  body: {
    prefix: string;
    sequenceWidth?: number;
    separator?: string;
    categoryId?: string;
  }
): Promise<SkuGenerationRule> {
    return merPost<SkuGenerationRule>(`${base(orgId)}/sku-rules`, body);
}
