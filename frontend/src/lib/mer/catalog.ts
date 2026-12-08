import {
  merGet,
  merPatch,
  merPost,
  merPut,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const PRD1 = "cp111111-1111-4111-8111-111111111111";
const PRD2 = "cp222222-2222-4222-8222-222222222222";
const VAR1 = "cv111111-1111-4111-8111-111111111111";
const VAR2 = "cv222222-2222-4222-8222-222222222222";
const T0 = 1733500000000;

let mockProducts: ProductRecord[] = [
  {
    id: PRD1,
    tenantId: "mock",
    sku: "DT-XIAOMI-14",
    name: "Điện thoại Xiaomi 14",
    status: "active",
    brandName: "Xiaomi",
    categoryId: "cat-dien-thoai",
    attributeValues: { ram: "12GB", storage: "256GB" },
    condition: "new",
    warrantyMonths: 12,
    productType: "standard",
    barcode: "8936037820014",
    baseUnit: "cái",
    unitConversions: [{ unit: "hộp", factor: 10 }],
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: PRD2,
    tenantId: "mock",
    sku: "PC-BUILD-GAMING",
    name: "PC gaming lắp ráp theo cấu hình",
    status: "active",
    categoryId: "cat-may-tinh",
    productType: "configurable-build",
    buildSpec: {
      assemblyFee: 300000,
      slots: [
        { key: "cpu", label: "CPU", required: true, componentSkus: ["CPU-I5-13400F", "CPU-R5-7600"] },
        { key: "mainboard", label: "Mainboard", required: true, componentSkus: ["MB-B660", "MB-B650"] },
        { key: "ram", label: "RAM", required: true, componentSkus: ["RAM-16G-DDR4", "RAM-16G-DDR5"] },
      ],
      rules: [
        {
          id: "socket-match",
          kind: "attribute-match",
          slotA: "cpu",
          slotB: "mainboard",
          attribute: "socket",
          message: "Socket CPU phải khớp mainboard",
        },
      ],
    },
    baseUnit: "bộ",
    unitConversions: [],
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockVariants: ProductVariant[] = [
  {
    id: VAR1,
    tenantId: "mock",
    productId: PRD1,
    sku: "DT-XIAOMI-14-256-DEN",
    attributes: { storage: "256GB", color: "Đen" },
    price: 19990000,
    compareAtPrice: 21990000,
    status: "active",
    condition: "new",
    warrantyMonths: 12,
    barcode: "8936037820014",
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: VAR2,
    tenantId: "mock",
    productId: PRD1,
    sku: "DT-XIAOMI-14-512-TRANG",
    attributes: { storage: "512GB", color: "Trắng" },
    price: 22490000,
    status: "active",
    condition: "new",
    warrantyMonths: 12,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockSkuRules: SkuGenerationRule[] = [
  {
    id: "cr111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    prefix: "DT",
    sequenceWidth: 5,
    separator: "-",
    categoryId: "cat-dien-thoai",
    createdAt: T0,
    updatedAt: T0,
  },
];

// ── Products ───────────────────────────────────────────────────────────────
export async function listProducts(
  orgId: string,
  filter: { q?: string; status?: ProductStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ProductRecord>> {
  if (USE_MOCK) {
    const q = filter.q?.toLowerCase();
    return mockDelay(
      mockPage(
        mockProducts.filter(
          p =>
            (!filter.status || p.status === filter.status) &&
            (!q ||
              p.name.toLowerCase().includes(q) ||
              p.sku.toLowerCase().includes(q))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<ProductRecord>(base(orgId), { ...filter, page, pageSize });
}

export async function getProduct(
  orgId: string,
  productId: string
): Promise<ProductRecord> {
  if (USE_MOCK) {
    return mockDelay(mockProducts.find(p => p.id === productId) as ProductRecord);
  }
  return merGet<ProductRecord>(`${base(orgId)}/${productId}`);
}

export async function createProduct(
  orgId: string,
  body: ProductBody
): Promise<ProductRecord> {
  if (USE_MOCK) {
    const product: ProductRecord = {
      id: `cp000000-0000-4000-8000-${String(mockProducts.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "active",
      productType: body.productType ?? "standard",
      unitConversions: body.unitConversions ?? [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockProducts = [...mockProducts, product];
    return mockDelay(product);
  }
  return merPost<ProductRecord>(base(orgId), body);
}

export async function updateProduct(
  orgId: string,
  productId: string,
  body: Partial<ProductBody>
): Promise<ProductRecord> {
  if (USE_MOCK) {
    mockProducts = mockProducts.map(p =>
      p.id === productId ? { ...p, ...body, updatedAt: Date.now() } : p
    );
    return mockDelay(mockProducts.find(p => p.id === productId) as ProductRecord);
  }
  return merPatch<ProductRecord>(`${base(orgId)}/${productId}`, body);
}

export async function setBuildSpec(
  orgId: string,
  productId: string,
  buildSpec: BuildSpec
): Promise<ProductRecord> {
  if (USE_MOCK) {
    mockProducts = mockProducts.map(p =>
      p.id === productId
        ? { ...p, buildSpec, productType: "configurable-build" as const, updatedAt: Date.now() }
        : p
    );
    return mockDelay(mockProducts.find(p => p.id === productId) as ProductRecord);
  }
  return merPut<ProductRecord>(`${base(orgId)}/${productId}/build-spec`, buildSpec);
}

export async function setComboSpec(
  orgId: string,
  productId: string,
  comboSpec: Omit<ComboSpec, "version">
): Promise<ProductRecord> {
  if (USE_MOCK) {
    mockProducts = mockProducts.map(p =>
      p.id === productId
        ? {
            ...p,
            comboSpec: { ...comboSpec, version: (p.comboSpec?.version ?? 0) + 1 },
            productType: "combo" as const,
            updatedAt: Date.now(),
          }
        : p
    );
    return mockDelay(mockProducts.find(p => p.id === productId) as ProductRecord);
  }
  return merPut<ProductRecord>(`${base(orgId)}/${productId}/combo-spec`, comboSpec);
}

export async function getComboAvailability(
  orgId: string,
  productId: string
): Promise<ComboAvailability> {
  if (USE_MOCK) {
    const product = mockProducts.find(p => p.id === productId) as ProductRecord;
    const components = (product.comboSpec?.components ?? []).map(c => ({
      sku: c.sku,
      quantity: c.quantity,
      available: 10,
      combos: Math.floor(10 / c.quantity),
    }));
    const combosAvailable =
      components.length > 0 ? Math.min(...components.map(c => c.combos)) : 0;
    return mockDelay({
      productId,
      sku: product.sku,
      version: product.comboSpec?.version ?? 0,
      price: product.comboSpec?.price ?? 0,
      active: true,
      components,
      combosAvailable,
      limitingSkus: components
        .filter(c => c.combos === combosAvailable)
        .map(c => c.sku),
    });
  }
  return merGet<ComboAvailability>(`${base(orgId)}/${productId}/combo-availability`);
}

export async function convertQuantity(
  orgId: string,
  productId: string,
  body: { quantity: number; fromUnit?: string; toUnit?: string }
): Promise<ConvertQuantityResult> {
  if (USE_MOCK) {
    const product = mockProducts.find(p => p.id === productId) as ProductRecord;
    const fromUnit = body.fromUnit ?? product.baseUnit ?? "cái";
    const toUnit = body.toUnit ?? product.baseUnit ?? "cái";
    const from = product.unitConversions.find(u => u.unit === fromUnit);
    const baseQuantity = body.quantity * (from ? from.factor : 1);
    return mockDelay({
      productId,
      sku: product.sku,
      fromUnit,
      toUnit,
      quantity: body.quantity,
      baseQuantity,
      exact: true,
    });
  }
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
  if (USE_MOCK) {
    const product = mockProducts.find(p => p.id === productId) as ProductRecord;
    const prices: Record<string, number> = {
      "CPU-I5-13400F": 5200000,
      "CPU-R5-7600": 5900000,
      "MB-B660": 3100000,
      "MB-B650": 3600000,
      "RAM-16G-DDR4": 1150000,
      "RAM-16G-DDR5": 1450000,
    };
    const attrs: Record<string, Record<string, string>> = {
      "CPU-I5-13400F": { socket: "LGA1700" },
      "CPU-R5-7600": { socket: "AM5" },
      "MB-B660": { socket: "LGA1700" },
      "MB-B650": { socket: "AM5" },
    };
    const components: Record<string, BuildComponent> = {};
    const violations: BuildViolation[] = [];
    for (const sel of selections) {
      if (prices[sel.sku] === undefined) {
        violations.push({
          ruleId: "COMPONENT_UNKNOWN",
          kind: "structural",
          message: `Không tìm thấy linh kiện ${sel.sku}`,
          slotKey: sel.slotKey,
        });
        continue;
      }
      components[sel.slotKey] = {
        sku: sel.sku,
        price: prices[sel.sku],
        attributes: attrs[sel.sku] ?? {},
      };
    }
    for (const rule of product.buildSpec?.rules ?? []) {
      if (rule.kind === "attribute-match" && rule.slotA && rule.slotB && rule.attribute) {
        const a = components[rule.slotA];
        const b = components[rule.slotB];
        if (a && b && a.attributes[rule.attribute] !== b.attributes[rule.attribute]) {
          violations.push({
            ruleId: rule.id,
            kind: rule.kind,
            message: rule.message ?? "Không tương thích",
          });
        }
      }
    }
    const componentsTotal = Object.values(components).reduce(
      (s, c) => s + c.price,
      0
    );
    const assemblyFee = product.buildSpec?.assemblyFee ?? 0;
    return mockDelay({
      valid: violations.length === 0,
      violations,
      components,
      componentsTotal,
      assemblyFee,
      totalPrice: componentsTotal + assemblyFee,
    });
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(mockVariants.filter(v => v.productId === productId), page, pageSize)
    );
  }
  return pageOf<ProductVariant>(`${base(orgId)}/${productId}/variants`, {
    page,
    pageSize,
  });
}

export async function createVariant(
  orgId: string,
  productId: string,
  body: VariantBody
): Promise<ProductVariant> {
  if (USE_MOCK) {
    const variant: ProductVariant = {
      id: `cv000000-0000-4000-8000-${String(mockVariants.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      productId,
      sku: body.sku,
      attributes: body.attributes ?? {},
      price: body.price,
      compareAtPrice: body.compareAtPrice,
      status: "active",
      condition: body.condition,
      grading: body.grading,
      warrantyMonths: body.warrantyMonths,
      barcode: body.barcode,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockVariants = [...mockVariants, variant];
    return mockDelay(variant);
  }
  return merPost<ProductVariant>(`${base(orgId)}/${productId}/variants`, body);
}

export async function updateVariant(
  orgId: string,
  productId: string,
  variantId: string,
  body: Partial<VariantBody>
): Promise<ProductVariant> {
  if (USE_MOCK) {
    mockVariants = mockVariants.map(v =>
      v.id === variantId ? { ...v, ...body, updatedAt: Date.now() } : v
    );
    return mockDelay(mockVariants.find(v => v.id === variantId) as ProductVariant);
  }
  return merPatch<ProductVariant>(
    `${base(orgId)}/${productId}/variants/${variantId}`,
    body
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
  if (USE_MOCK) {
    const items: FacetedSearchItem[] = mockVariants.map(v => {
      const product = mockProducts.find(p => p.id === v.productId) as ProductRecord;
      return {
        productId: product.id,
        variantId: v.id,
        sku: v.sku,
        name: product.name,
        brandName: product.brandName,
        categoryId: product.categoryId,
        price: v.price,
        compareAtPrice: v.compareAtPrice,
        condition: v.condition ?? "new",
        grading: v.grading,
        attributes: { ...product.attributeValues, ...v.attributes },
        availableQuantity: 8,
      };
    });
    const q = query.q?.toLowerCase();
    const matched = items.filter(
      i =>
        (!q ||
          i.name.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q)) &&
        (query.priceMin === undefined || i.price >= query.priceMin) &&
        (query.priceMax === undefined || i.price <= query.priceMax) &&
        (!query.condition || i.condition === query.condition)
    );
    const brandCounts = new Map<string, number>();
    for (const item of matched) {
      if (item.brandName) {
        brandCounts.set(item.brandName, (brandCounts.get(item.brandName) ?? 0) + 1);
      }
    }
    return mockDelay({
      items: matched,
      total: matched.length,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      facets: [
        {
          key: "brand",
          values: [...brandCounts.entries()].map(([value, count]) => ({
            value,
            count,
          })),
        },
      ],
    });
  }
  return merGet<FacetedSearchResult>(`${base(orgId)}/search`, {
    params: toSearchParams(query),
  });
}

export async function getFacets(
  orgId: string,
  query: FacetedSearchQuery
): Promise<FacetedSearchResult> {
  if (USE_MOCK) return searchProducts(orgId, query);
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
  if (USE_MOCK) return mockDelay(mockPage(mockSkuRules, page, pageSize));
  return pageOf<SkuGenerationRule>(`${base(orgId)}/sku-rules`, { page, pageSize });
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
  if (USE_MOCK) {
    const rule: SkuGenerationRule = {
      id: `cr000000-0000-4000-8000-${String(mockSkuRules.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockSkuRules = [...mockSkuRules, rule];
    return mockDelay(rule);
  }
  return merPost<SkuGenerationRule>(`${base(orgId)}/sku-rules`, body);
}
