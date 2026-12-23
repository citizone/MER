import assert from "node:assert/strict";
import test from "node:test";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

async function seedMb(products: ManageProducts) {
  products.ensureCatalogBootstrap(OWNER);
  const product = await products.create(OWNER, {
    sku: "MER-MB-0380",
    name: "Khăn ướt Huggies Pro44",
    categoryId: "me-be",
    slug: "khan-uot-huggies-pro44",
  } as never);
  await products.createVariant(OWNER, product.id, {
    sku: "MER-MB-0380-A",
    price: 714000,
    attributes: { costPrice: "500000", stockState: "expired" },
    isDefault: true,
  });
  return product;
}

test("prodedit: core seed MB-0380 truthful visibility, draft filter, not sellable, save does not publish", async () => {
  const products = new ManageProducts(new InMemoryProductRepository());
  const seed = await seedMb(products);
  const got = await products.get(OWNER, seed.id);
  assert.equal(got.publicVisibility?.eligible, false);
  assert.ok(got.publicVisibility?.reasons.includes("seed-demo"));
  assert.ok(got.publicVisibility?.reasons.includes("non-tech-category"));
  assert.ok(got.publicVisibility?.reasons.includes("not-published"));
  assert.equal(got.publicVisibility?.publicPath, undefined);
  const draft = await products.listAdmin(OWNER, { publishStatus: "draft" } as never, { page: 1, pageSize: 20 });
  assert.ok(draft.items.some((p: any) => p.id === seed.id && p.publishStatus === "draft"));
  const published = await products.listAdmin(OWNER, { publishStatus: "published" } as never, { page: 1, pageSize: 20 });
  assert.ok(!published.items.some((p: any) => p.id === seed.id));
  assert.equal(await products.isPubliclySellableSku(OWNER, "MER-MB-0380-A"), false);
  const saved = await products.update(OWNER, seed.id, { name: "Khăn ướt Huggies Pro44 (sửa)" } as never);
  assert.notEqual(saved.storefront?.publishStatus, "published");
  assert.equal(saved.publicVisibility?.eligible, false);
  // Even explicit publish + Tech category cannot make core seed public/sellable.
  const forced = await products.update(OWNER, seed.id, {
    categoryId: "dien-thoai",
    storefront: { publishStatus: "published", categoryIds: ["dien-thoai"] },
  } as never);
  assert.equal(forced.publicVisibility?.eligible, false);
  assert.ok(forced.publicVisibility?.reasons.includes("seed-demo"));
  assert.equal(await products.isPubliclySellableSku(OWNER, "MER-MB-0380-A"), false);
  await assert.rejects(() => products.get(OTHER, seed.id));
});

test("prodedit: validation attacks return 400 not 500", async () => {
  const products = new ManageProducts(new InMemoryProductRepository());
  const seed = await seedMb(products);
  const bad: any[] = [
    { slug: null },
    { brandName: null, storefront: { publishStatus: "draft" } },
    { name: "x".repeat(151) },
    { warrantyMonths: 2147483648 },
    { storefront: { publishStatus: "draft", relatedProductIds: ["not-a-uuid"] } },
  ];
  for (const patch of bad) {
    await assert.rejects(
      () => products.update(OWNER, seed.id, patch),
      (e: any) => e.status === 400,
    );
  }
  await assert.rejects(
    () => products.createVariant(OWNER, seed.id, { sku: "X-1", price: 1, weightGrams: 2147483648 } as never),
    (e: any) => e.status === 400,
  );
  await assert.rejects(
    () => products.listReviews(OWNER, { productId: "not-a-uuid" }),
    (e: any) => e.status === 400,
  );
});

test("prodedit: default variant switch clears previous default first", async () => {
  const products = new ManageProducts(new InMemoryProductRepository());
  products.ensureCatalogBootstrap(OWNER);
  const product = await products.create(OWNER, { sku: "REAL-DV", name: "Máy thật", categoryId: "dien-thoai" } as never);
  const a = await products.createVariant(OWNER, product.id, { sku: "REAL-DV-A", price: 100, isDefault: true });
  const b = await products.createVariant(OWNER, product.id, { sku: "REAL-DV-B", price: 200 });
  await products.updateVariant(OWNER, product.id, b.id, { isDefault: true });
  const variants = await products.listVariants(OWNER, product.id);
  assert.equal(variants.filter(v => v.isDefault).length, 1);
  assert.equal(variants.find(v => v.isDefault)?.id, b.id);
  assert.equal(variants.find(v => v.id === a.id)?.isDefault, undefined);
});

test("prodedit: taxonomy list without counts does not scan products", async () => {
  const repo = new InMemoryProductRepository();
  let listCalls = 0;
  const orig = repo.list.bind(repo);
  repo.list = async (...args: any[]) => { listCalls++; return (orig as any)(...args); };
  const products = new ManageProducts(repo);
  products.ensureCatalogBootstrap(OWNER);
  const items = products.listTaxonomyItems(OWNER, "categories");
  assert.ok(items.length > 0);
  assert.equal(listCalls, 0);
});

test("prodedit: settlePanelLoads isolates one related 500", async () => {
  const { settlePanelLoads } = await import("../../frontend/src/lib/mer/panelLoad");
  const applied: string[] = [];
  const result = await settlePanelLoads([
    { key: "product", load: async () => "ok", apply: () => applied.push("product") },
    { key: "taxonomy", load: async () => { throw Object.assign(new Error("boom"), { status: 500 }); }, apply: () => applied.push("taxonomy") },
    { key: "variants", load: async () => "ok", apply: () => applied.push("variants") },
  ]);
  assert.deepEqual(applied.sort(), ["product", "variants"]);
  assert.deepEqual(result.failed, ["taxonomy"]);
  assert.ok(result.errors.taxonomy);
});
