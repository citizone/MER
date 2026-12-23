import assert from "node:assert/strict";
import test from "node:test";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import {
  isExplicitlyPublished,
  isMerTechCategory,
  isMerTechPublicProduct,
  isPublicVariant,
  isSeedOrDemoProduct,
  isSeedOrDemoVariant,
  sanitizePublicAttributes,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/public-catalog-policy";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { productRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/product-repository";

/**
 * prodedit2-2312: the seed product editor (MER-MB-0380) still showed
 * a 5xx banner after the prodedit-2312 deploy. Hypothesis class:
 * legacy jsonb/snapshot rows nest wrong types (numeric/object
 * attribute values, boolean demo flags, scalar tagIds/taxIds, null
 * taxonomy/option/review rows), and a TypeError in the public gate,
 * repository parse, taxonomy/options/reviews lists, bootstrap, or
 * the post-save SEO/visibility tail turned GET/PATCH into a 500 —
 * including saves that had already persisted. Every shape below must
 * read/save without throwing and fail closed on public visibility.
 */

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PRODUCT_ID = "11111111-1111-4111-8111-111111111111";
const VARIANT_ID = "22222222-2222-4222-8222-222222222222";

/** Stored PG row with legacy nested types in every jsonb document. */
function legacyProductRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PRODUCT_ID,
    tenant_id: OWNER,
    sku: "MER-MB-0380",
    name: "Khăn ướt Huggies Pro44",
    status: "active",
    brand_id: 123,
    brand_name: { name: "Huggies" },
    category_id: "me-be",
    attribute_values: {
      demo: true,
      costPrice: 500000,
      seedSource: "core",
      tags: "demo-nganh-hang",
      ok: "v",
      count: 3,
      flag: false,
      nested: { a: 1 },
      list: ["x"],
      nil: null,
    },
    condition: "weird",
    grading: "Z",
    warranty_months: "abc",
    product_type: "weird",
    build_spec: {
      assemblyFee: "500000",
      slots: [
        { key: "cpu", label: "CPU", required: "yes", componentSkus: ["SKU-1", 42, null] },
        null,
        { key: 1, label: "Bad" },
      ],
      rules: [
        { id: "r1", kind: "power-budget", psuSlot: "psu", capacityAttribute: "w", drawAttribute: "tdp", reserveWatts: "50" },
        { id: "r2", kind: "bogus" },
        null,
      ],
    },
    barcode: 123,
    base_unit: null,
    unit_conversions: [{ unit: "box", factor: "12" }, null, { unit: 1, factor: 2 }, "x"],
    combo_spec: {
      components: [{ sku: "A", quantity: "2" }, null, { sku: 1, quantity: 1 }],
      price: "99000",
      version: "3",
      effectiveFrom: "x",
    },
    slug: "khan-uot-huggies-pro44",
    storefront: {
      publishStatus: "published",
      description: 123,
      content: { html: "x" },
      isFeatured: "true",
      isNewUntil: "123",
      categoryIds: ["me-be", 42, null],
      tagIds: "demo",
      taxIds: { id: "t" },
      optionIds: "opt-1",
      galleryImages: ["https://example.com/y.jpg", { url: "z" }, null],
      relatedProductIds: "scalar-uuid",
      faqs: [{ question: "q", answer: "a" }, null, { question: 1, answer: "a" }],
      seo: { title: 123, description: "d", index: "yes" },
      variationAttributes: [
        { name: "Màu", values: ["Đen", 1] },
        null,
        { name: "Size", values: "L" },
      ],
      customLegacyKey: { keep: true },
    },
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

function legacyVariantRow() {
  return {
    id: VARIANT_ID,
    tenant_id: OWNER,
    product_id: PRODUCT_ID,
    sku: "MER-MB-0380-A",
    attributes: { demo: true, costPrice: 500000, stockState: { state: "expired" } },
    price: "714000",
    compare_at_price: "x",
    status: "active",
    condition: null,
    grading: null,
    warranty_months: null,
    barcode: null,
    image: 42,
    weight_grams: "x",
    is_default: true,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
  };
}

/** Minimal fake DB over the real PG repository parse. */
function fakeDb(captured: { updateParams?: unknown[] }) {
  return {
    async query(sql: string, params: unknown[] = []) {
      if (sql.includes("catalog_product_variants")) {
        return [legacyVariantRow(), null];
      }
      if (sql.startsWith("UPDATE catalog_products")) {
        captured.updateParams = params;
        return [legacyProductRow({ name: params[3] })];
      }
      if (sql.includes("COUNT(*)")) return [{ count: "1" }];
      if (sql.includes("catalog_products")) {
        return [legacyProductRow(), null];
      }
      return [];
    },
  };
}

test("prodedit2: policy predicates never throw on legacy non-string shapes", () => {
  for (const bad of [null, undefined, 42, "x", [], {}]) {
    assert.equal(isSeedOrDemoProduct(bad as never), true);
    assert.equal(isExplicitlyPublished(bad as never), false);
    assert.equal(isSeedOrDemoVariant(bad as never), true);
    assert.equal(isPublicVariant(bad as never), false);
  }
  // Non-string sku/name, boolean/number/object demo flags, scalar tagIds.
  assert.equal(
    isSeedOrDemoProduct({
      sku: 380, name: { text: "x" },
      attributeValues: { demo: { yes: true }, tags: ["demo-nganh-hang"] },
      storefront: { tagIds: [42, null], description: 1, content: {} },
    } as never),
    true, // non-string SKU cannot be verified real: fail closed
  );
});

test("prodedit2: policy demo flags in every legacy encoding fail closed", () => {
  const base = { sku: "REAL-1", name: "Máy thật", status: "active" };
  for (const flag of [true, 1, "true", "1", "yes"]) {
    assert.equal(
      isSeedOrDemoProduct({ ...base, attributeValues: { demo: flag } } as never),
      true,
      `demo=${String(flag)}`,
    );
    assert.equal(
      isPublicVariant({ sku: "REAL-1-A", status: "active", price: 100, attributes: { demo: flag } } as never),
      false,
    );
  }
  for (const flag of [false, 0, "false", null, {}, []]) {
    assert.equal(
      isSeedOrDemoProduct({ ...base, attributeValues: { demo: flag } } as never),
      false,
      `demo=${JSON.stringify(flag)}`,
    );
  }
  // Scalar legacy tagIds still counts as the demo tag.
  assert.equal(
    isSeedOrDemoProduct({ ...base, storefront: { tagIds: "demo" } } as never),
    true,
  );
  // Non-string stockState / string price: not sellable, never a throw.
  assert.equal(
    isPublicVariant({ sku: "REAL-1-A", status: "active", price: 100, attributes: { stockState: 42 } } as never),
    true,
  );
  assert.equal(
    isPublicVariant({ sku: "REAL-1-A", status: "active", price: "100", attributes: {} } as never),
    false,
  );
  assert.equal(
    isPublicVariant({ sku: "REAL-1-A", status: "active", price: 100, attributes: { stockState: "expired" } } as never),
    false,
  );
  // Public attributes: nested dropped, scalars coerced, internal removed.
  assert.deepEqual(
    sanitizePublicAttributes({ color: "Đen", size: 42, nested: { a: 1 }, costPrice: 5, demo: true } as never),
    { color: "Đen", size: "42" },
  );
  assert.deepEqual(sanitizePublicAttributes(null as never), {});
  assert.deepEqual(sanitizePublicAttributes([] as never), {});
  // Taxonomy walk over null/mistyped rows.
  const bySlug = new Map<string, never>([
    ["legacy", null as never],
    ["child", { slug: "child", parentSlug: 42 } as never],
  ]);
  assert.equal(isMerTechCategory(null as never, bySlug), false);
  assert.equal(isMerTechCategory({ slug: 42 } as never, bySlug), false);
  assert.equal(isMerTechCategory(bySlug.get("child"), bySlug), false);
  assert.equal(
    isMerTechPublicProduct(
      { ...base, categoryId: 42, storefront: { publishStatus: "published", categoryIds: "dien-thoai" } } as never,
      () => undefined,
      bySlug,
    ),
    false,
  );
});

test("prodedit2: repository parse coerces legacy jsonb to domain shapes", async () => {
  const repo = productRepository(fakeDb({}) as never);
  const product = await repo.getById(OWNER, PRODUCT_ID);
  assert.ok(product);
  assert.deepEqual(product.attributeValues, {
    demo: "true",
    costPrice: "500000",
    seedSource: "core",
    tags: "demo-nganh-hang",
    ok: "v",
    count: "3",
    flag: "false",
  });
  assert.equal(product.brandId, undefined);
  assert.equal(product.brandName, undefined);
  assert.equal(product.barcode, undefined);
  assert.equal(product.condition, undefined);
  assert.equal(product.grading, undefined);
  assert.equal(product.warrantyMonths, undefined);
  assert.equal(product.productType, undefined);
  assert.deepEqual(product.buildSpec, {
    assemblyFee: 500000,
    slots: [{ key: "cpu", label: "CPU", required: false, componentSkus: ["SKU-1"] }],
    rules: [
      { id: "r1", kind: "power-budget", psuSlot: "psu", capacityAttribute: "w", drawAttribute: "tdp", reserveWatts: 50 },
    ],
  });
  assert.deepEqual(product.unitConversions, [{ unit: "box", factor: 12 }]);
  assert.deepEqual(product.comboSpec, {
    components: [{ sku: "A", quantity: 2 }],
    price: 99000,
    effectiveFrom: undefined,
    effectiveTo: undefined,
    version: 3,
  });
  const sf = product.storefront as Record<string, unknown>;
  assert.equal(sf.publishStatus, "published");
  assert.equal(sf.description, undefined);
  assert.equal(sf.content, undefined);
  assert.equal(sf.isFeatured, true);
  assert.deepEqual(sf.categoryIds, ["me-be"]);
  assert.equal(sf.tagIds, undefined);
  assert.equal(sf.taxIds, undefined);
  assert.equal(sf.optionIds, undefined);
  assert.equal(sf.relatedProductIds, undefined);
  assert.deepEqual(sf.galleryImages, ["https://example.com/y.jpg"]);
  assert.deepEqual(sf.faqs, [{ question: "q", answer: "a" }]);
  assert.deepEqual(sf.seo, { title: undefined, description: "d", image: undefined, index: undefined });
  assert.deepEqual(sf.variationAttributes, [{ name: "Màu", values: ["Đen"] }]);
  assert.deepEqual(sf.customLegacyKey, { keep: true });

  const variants = await repo.listVariants(OWNER, PRODUCT_ID);
  assert.equal(variants.length, 1); // null row skipped
  assert.deepEqual(variants[0]?.attributes, { demo: "true", costPrice: "500000" });
  assert.equal(variants[0]?.price, 714000);
  assert.equal(variants[0]?.compareAtPrice, undefined);
  assert.equal(variants[0]?.image, undefined);

  // Scalar build/combo specs read as absent, not as a crash.
  const scalar = productRepository({
    async query(sql: string) {
      if (sql.includes("catalog_products")) {
        return [legacyProductRow({ build_spec: "cpu", combo_spec: 42, unit_conversions: { unit: "box" }, storefront: "published", attribute_values: ["demo"] })];
      }
      return [];
    },
  } as never);
  const scalarProduct = await scalar.getById(OWNER, PRODUCT_ID);
  assert.equal(scalarProduct?.buildSpec, undefined);
  assert.equal(scalarProduct?.comboSpec, undefined);
  assert.equal(scalarProduct?.unitConversions, undefined);
  assert.equal(scalarProduct?.storefront, undefined);
  assert.deepEqual(scalarProduct?.attributeValues, {});
});

test("prodedit2: seed MB-0380 legacy row GET + PATCH save through PG parse", async () => {
  const captured: { updateParams?: unknown[] } = {};
  const products = new ManageProducts(productRepository(fakeDb(captured) as never));
  products.ensureCatalogBootstrap(OWNER);

  const got = await products.get(OWNER, PRODUCT_ID);
  assert.equal(got.publicVisibility?.eligible, false);
  assert.ok(got.publicVisibility?.reasons.includes("seed-demo"));
  assert.ok(got.publicVisibility?.reasons.includes("non-tech-category"));
  assert.ok(got.publicVisibility?.reasons.includes("no-sellable-variant"));
  assert.equal(got.publicVisibility?.publicPath, undefined);

  const saved = await products.update(OWNER, PRODUCT_ID, {
    name: "Khăn ướt Huggies Pro44 (sửa)",
  } as never);
  assert.equal(saved.name, "Khăn ướt Huggies Pro44 (sửa)");
  assert.equal(saved.publicVisibility?.eligible, false);
  assert.ok(saved.publicVisibility?.reasons.includes("seed-demo"));
  // Written attribute_values are clean strings only (self-healed).
  const writtenAttributes = JSON.parse(String(captured.updateParams?.[8]));
  assert.ok(Object.values(writtenAttributes).every((v) => typeof v === "string"));
  assert.equal(writtenAttributes.demo, "true");
  assert.equal(writtenAttributes.nested, undefined);
});

test("prodedit2: unparsed legacy record GET + PATCH save (snapshot path)", async () => {
  const repo = new InMemoryProductRepository();
  const products = new ManageProducts(repo);
  products.ensureCatalogBootstrap(OWNER);
  await repo.create({
    id: PRODUCT_ID,
    tenantId: OWNER,
    sku: "MER-MB-0380",
    name: "Khăn ướt Huggies Pro44",
    status: "active",
    brandId: 123,
    categoryId: 42,
    attributeValues: { demo: true, costPrice: 500000, nested: { a: 1 }, tags: ["demo-nganh-hang"] },
    slug: "khan-uot-huggies-pro44",
    storefront: {
      publishStatus: "published",
      tagIds: "demo",
      categoryIds: "me-be",
      taxIds: { id: "t" },
      description: { html: "x" },
    },
  } as never);
  await repo.createVariant({
    id: VARIANT_ID,
    tenantId: OWNER,
    productId: PRODUCT_ID,
    sku: "MER-MB-0380-A",
    attributes: { stockState: { state: "expired" }, demo: 1 },
    price: "714000",
    status: "active",
  } as never);

  const got = await products.get(OWNER, PRODUCT_ID);
  assert.equal(got.publicVisibility?.eligible, false);
  assert.ok(got.publicVisibility?.reasons.includes("seed-demo"));
  assert.ok(got.publicVisibility?.reasons.includes("non-tech-category"));
  assert.ok(got.publicVisibility?.reasons.includes("no-sellable-variant"));

  // Editor save: stored non-string brand/category must not 400/500 it.
  const saved = await products.update(OWNER, PRODUCT_ID, {
    name: "Khăn ướt Huggies Pro44 (sửa)",
    storefront: { publishStatus: "draft", categoryIds: ["me-be"], tagIds: [] },
  } as never);
  assert.equal(saved.name, "Khăn ướt Huggies Pro44 (sửa)");
  assert.equal(saved.storefront?.publishStatus, "draft");
  assert.equal(saved.publicVisibility?.eligible, false);
  assert.ok(saved.publicVisibility?.reasons.includes("seed-demo"));
  assert.deepEqual(saved.attributeValues, {
    demo: "true",
    costPrice: "500000",
    // array value dropped by the write-side self-heal
  });
  assert.equal(await products.isPubliclySellableSku(OWNER, "MER-MB-0380-A"), false);
});

test("prodedit2: null snapshot rows in taxonomy/options/reviews lists", async () => {
  const repo = new InMemoryProductRepository();
  const products = new ManageProducts(repo);
  products.ensureCatalogBootstrap(OWNER);
  await repo.create({
    id: PRODUCT_ID,
    tenantId: OWNER,
    sku: "MER-MB-0380",
    name: "Khăn ướt Huggies Pro44",
    status: "active",
    categoryId: "me-be",
    attributeValues: { demo: true },
    storefront: { taxIds: { id: "t" }, tagIds: "demo", categoryIds: "me-be" },
  } as never);

  const internals = products as unknown as {
    taxonomyItems: Map<string, unknown>;
    globalOptions: Map<string, unknown>;
    productReviews: Map<string, unknown>;
  };
  internals.taxonomyItems.set(`${OWNER}:categories:legacy-null`, null);
  internals.taxonomyItems.set(`${OWNER}:categories:legacy-scalar`, "junk");
  internals.taxonomyItems.set(`${OWNER}:categories:legacy-cat`, {
    id: "legacy-cat-id", tenantId: OWNER, kind: "categories",
    slug: "legacy-cat", name: 123, sortOrder: "x", parentSlug: 42,
  });
  internals.globalOptions.set(`${OWNER}:null-option`, null);
  internals.globalOptions.set(`${OWNER}:legacy-option`, {
    id: 123, tenantId: OWNER, name: "Legacy", createdAt: "x",
  });
  internals.productReviews.set(`${OWNER}:null-review`, null);
  internals.productReviews.set(`${OWNER}:legacy-review`, {
    id: 123, tenantId: OWNER, productId: PRODUCT_ID, status: "approved",
    rating: "5", createdAt: "x", authorName: 123, title: null, content: {},
  });
  internals.productReviews.set(`${OWNER}:valid-review`, {
    id: "valid-review", tenantId: OWNER, productId: PRODUCT_ID,
    status: "approved", rating: 4, createdAt: 1000,
    authorName: "Khách", content: "Tốt", verifiedPurchase: true,
  });

  const categories = products.listTaxonomyItems(OWNER, "categories");
  assert.ok(categories.some((item) => item.slug === "legacy-cat"));
  assert.ok(categories.every((item) => item && typeof item === "object"));
  for (const kind of ["brands", "tags", "collections", "labels", "taxes", "attributes"]) {
    assert.ok(Array.isArray(products.listTaxonomyItems(OWNER, kind)));
    const withCounts = await products.listTaxonomyItemsWithCounts(OWNER, kind);
    assert.ok(withCounts.every((item) => typeof item.productCount === "number"));
  }
  const categoriesWithCounts = await products.listTaxonomyItemsWithCounts(OWNER, "categories");
  assert.ok(categoriesWithCounts.length > 0);

  const options = products.listGlobalOptions(OWNER);
  assert.equal(options.length, 1);

  const reviews = await products.listReviews(OWNER, { productId: PRODUCT_ID });
  assert.equal(reviews.total, 2); // null row skipped, legacy row listed
  const summary = await products.getRatingSummary(OWNER, PRODUCT_ID);
  assert.equal(summary.approvedCount, 2);
  assert.equal(summary.average, 2); // legacy rating "5" counts as 0, valid 4
  const publicReviews = await products.publicProductReviews(OWNER, PRODUCT_ID);
  assert.equal(publicReviews.total, 2);
  assert.equal(publicReviews.summary.distribution["4"], 1);
});

test("prodedit2: bootstrap survives null legacy category/tag rows and sync throws", async () => {
  const products = new ManageProducts(new InMemoryProductRepository());
  products.setTaxonomySync({
    upsertCategory() { throw new Error("legacy store boom"); },
    upsertTag() { throw new Error("legacy store boom"); },
    deleteCategory() {},
    deleteTag() {},
    categoryById: () => null,
    tagById: () => null,
    listCategories: () => [
      null,
      { id: "x", slug: 123, name: "Bad" },
      { id: 123, slug: "bad-id", name: "Bad" },
      { id: "legacy-id", slug: "legacy-cat2", name: 456, parentId: 789 },
    ],
    listTags: () => [null, { id: "t1", slug: "legacy-tag", name: null }],
  } as never);
  const report = products.ensureCatalogBootstrap(OWNER);
  assert.ok(report.created > 0);
  const categories = products.listTaxonomyItems(OWNER, "categories");
  const legacy = categories.find((item) => item.slug === "legacy-cat2");
  assert.equal(legacy?.name, "legacy-cat2");
  const tags = products.listTaxonomyItems(OWNER, "tags");
  assert.ok(tags.some((item) => item.slug === "legacy-tag"));
});

test("prodedit2: post-save SEO/visibility failure never 500s create/update/close", async () => {
  const repo = new InMemoryProductRepository();
  const products = new ManageProducts(repo);
  products.ensureCatalogBootstrap(OWNER);
  // Variant load fails (DB hiccup) and SEO sync throws outside its
  // own guard: the saved record must still be returned.
  repo.listVariants = async () => { throw new Error("variants down"); };
  (products as unknown as { syncSeoProjection: unknown }).syncSeoProjection =
    async () => { throw new Error("seo down"); };

  const created = await products.create(OWNER, {
    sku: "REAL-POSTWRITE",
    name: "Máy thật",
    categoryId: "dien-thoai",
  } as never);
  assert.equal(created.sku, "REAL-POSTWRITE");
  // Fail-closed fallback: no-sellable-variant, never eligible.
  assert.equal(created.publicVisibility?.eligible, false);
  assert.ok(created.publicVisibility?.reasons.includes("no-sellable-variant"));

  const saved = await products.update(OWNER, created.id, {
    name: "Máy thật (sửa)",
  } as never);
  assert.equal(saved.name, "Máy thật (sửa)");
  assert.equal(saved.publicVisibility?.eligible, false);
  assert.ok(saved.publicVisibility?.reasons.includes("no-sellable-variant"));

  const got = await products.get(OWNER, created.id);
  assert.equal(got.name, "Máy thật (sửa)");
  assert.equal(got.publicVisibility?.eligible, false);

  const closed = await products.close(OWNER, created.id);
  assert.equal(closed.status, "closed");
});
