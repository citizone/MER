import assert from "node:assert/strict";
import test from "node:test";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import type { Category } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import type { PublishedProduct } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import { tradeInBuyPrice } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/landing";

const TENANT = "tenant-a";
const NOW = 1_700_000_000_000;

function makeProduct(
	overrides: Partial<PublishedProduct> = {},
): PublishedProduct {
	return {
		id: "p1",
		tenantId: TENANT,
		catalogProductId: "cat-1",
		status: "published",
		slug: "iphone-15",
		name: "iPhone 15",
		images: [
			{ url: "https://cdn.example.com/iphone15.jpg", alt: "iPhone 15" },
		],
		brand: "Apple",
		sku: "IP15-001",
		price: { amount: 20_000_000, currency: "VND" },
		availability: "in_stock",
		categoryIds: ["c-phones"],
		tagIds: [],
		createdAt: NOW,
		updatedAt: NOW,
		...overrides,
	};
}

function makeService() {
	const products = new InMemoryPublishedProductStore();
	const categories = new InMemoryCategoryStore();
	const tags = new InMemoryTagStore();
	const redirects = new RedirectRegistry();
	const service = new ProductSeoService(
		products,
		categories,
		tags,
		redirects,
		() => NOW,
	);
	service.registerStorefront({
		slug: "shop-a",
		tenantId: TENANT,
		name: "MER Shop",
		baseUrl: "https://a.example.com",
		defaultLocale: "vi",
		locales: ["vi"],
	});
	return { service, products, categories };
}

const LONG_INTRO =
	"Điện thoại chính hãng tại MER với đầy đủ các dòng máy mới nhất từ Apple Samsung Xiaomi Oppo cùng chính sách bảo hành toàn quốc đổi trả trong ba mươi ngày hỗ trợ trả góp không lãi suất giao hàng nhanh toàn quốc hôm nay";

function seedCategory(
	categories: InMemoryCategoryStore,
	overrides: Partial<Category> = {},
): Category {
	const category: Category = {
		id: "c-phones",
		tenantId: TENANT,
		slug: "dien-thoai",
		name: "Điện thoại",
		description: LONG_INTRO,
		createdAt: NOW,
		updatedAt: NOW,
		...overrides,
	};
	categories.upsert(category);
	return category;
}

test("category fitness: a heavyweight root category passes every sitelink check", () => {
	const { service, products, categories } = makeService();
	seedCategory(categories);
	products.upsert(makeProduct());
	const fitness = service.getCategorySitelinkFitness(TENANT, "c-phones");
	assert.equal(fitness.score, 100);
	assert.ok(
		fitness.checks.every((check) => check.passed),
		JSON.stringify(fitness.checks),
	);
});

test("category fitness: a thin child category fails depth, description and thickness", () => {
	const { service, categories } = makeService();
	seedCategory(categories);
	seedCategory(categories, {
		id: "c-child",
		parentId: "c-phones",
		slug: "dien-thoai-gia-re",
		name: "Điện thoại giá rẻ",
		description: "Rẻ",
	});
	seedCategory(categories, {
		id: "c-grandchild",
		parentId: "c-child",
		slug: "dien-thoai-duoi-3-trieu",
		name: "Điện thoại dưới 3 triệu",
		description: undefined,
	});
	const fitness = service.getCategorySitelinkFitness(TENANT, "c-grandchild");
	const byKey = new Map(fitness.checks.map((check) => [check.key, check]));
	assert.equal(byKey.get("depth")!.passed, false);
	assert.equal(byKey.get("own-description")!.passed, false);
	assert.equal(byKey.get("intro-thickness")!.passed, false);
	assert.equal(byKey.get("link-coverage")!.passed, false);
	assert.ok(fitness.score < 100);
});

test("brand landing: renders metadata with featured products resolved by ID", () => {
	const { service, products, categories } = makeService();
	seedCategory(categories);
	products.upsert(makeProduct({ id: "p1", slug: "iphone-15" }));
	products.upsert(
		makeProduct({
			id: "p2",
			slug: "iphone-15-pro",
			name: "iPhone 15 Pro",
			catalogProductId: "cat-2",
		}),
	);
	products.upsert(
		makeProduct({
			id: "p3",
			slug: "galaxy-s24",
			name: "Galaxy S24",
			brand: "Samsung",
			catalogProductId: "cat-3",
		}),
	);
	const { landing, warnings } = service.upsertBrandLanding(TENANT, {
		brand: "Apple",
		intro: "Sản phẩm Apple chính hãng tại MER",
		logoUrl: "https://cdn.example.com/apple-logo.png",
		featuredProductIds: ["p2"],
		status: "published",
	});
	assert.deepEqual(warnings, []);
	assert.equal(landing.slug, "apple");

	const page = service.getPublicBrandPage("shop-a", "apple");
	assert.ok(page);
	assert.equal(page.metadata.title, "Apple chính hãng | MER Shop");
	assert.equal(
		page.metadata.canonicalUrl,
		"https://a.example.com/brands/apple",
	);
	assert.equal(page.metadata.robots, "index,follow");
	assert.deepEqual(page.products.map((product) => product.id).sort(), [
		"p1",
		"p2",
	]);
	assert.deepEqual(
		page.featuredProducts.map((product) => product.id),
		["p2"],
	);
	assert.deepEqual(
		page.relatedCategories.map((category) => category.id),
		["c-phones"],
	);
	const brandJsonLd = page.jsonLd.find((entry) => entry["@type"] === "Brand");
	assert.ok(brandJsonLd);
	assert.equal(brandJsonLd.logo, "https://cdn.example.com/apple-logo.png");

	// The published brand page is part of the sitemap.
	const sitemaps = service.getSitemaps("shop-a");
	assert.ok(
		sitemaps.files.some((file) =>
			file.xml.includes("https://a.example.com/brands/apple"),
		),
	);

	// Unknown featured product ids are refused.
	assert.throws(() =>
		service.upsertBrandLanding(TENANT, {
			brand: "Nokia",
			intro: "Nokia",
			featuredProductIds: ["missing"],
		}),
	);
	// Draft landings are not public.
	service.upsertBrandLanding(TENANT, {
		brand: "Samsung",
		intro: "Samsung chính hãng",
		status: "draft",
	});
	assert.equal(service.getPublicBrandPage("shop-a", "samsung"), undefined);
});

test("trade-in landing: Service schema carries per-grade buy prices from the trade-in factors", () => {
	assert.equal(tradeInBuyPrice(10_000_000, "A"), 8_500_000);
	assert.equal(tradeInBuyPrice(10_000_000, "B"), 7_000_000);
	assert.equal(tradeInBuyPrice(10_000_000, "C"), 5_000_000);
	assert.equal(tradeInBuyPrice(10_000_000, "D"), 3_000_000);

	const { service } = makeService();
	service.upsertTradeInConfig(TENANT, {
		title: "Thu cũ đổi mới",
		description: "Thu mua điện thoại cũ giá cao",
		intro: "Mang máy cũ đến MER để được định giá minh bạch",
		usedCategoryPath: "/categories/may-cu",
		priceRows: [
			{
				modelLine: "iPhone 15",
				referencePrice: 15_000_000,
				currency: "VND",
			},
		],
		status: "published",
	});
	const page = service.getPublicTradeInPage("shop-a");
	assert.ok(page);
	assert.equal(page.metadata.title, "Thu cũ đổi mới");
	assert.equal(page.metadata.canonicalUrl, "https://a.example.com/trade-in");
	assert.equal(page.cta.path, "/trade-in");
	assert.equal(
		page.usedCategoryUrl,
		"https://a.example.com/categories/may-cu",
	);
	const serviceJsonLd = page.jsonLd.find(
		(entry) => entry["@type"] === "Service",
	);
	assert.ok(serviceJsonLd);
	const offers = serviceJsonLd.offers as { price: string }[];
	assert.equal(offers.length, 4);
	assert.deepEqual(
		offers.map((offer) => offer.price),
		["12750000.00", "10500000.00", "7500000.00", "4500000.00"],
	);
	assert.equal(page.priceTable[0]!.byGrade.A, "12750000.00 VND");
	const sitemaps = service.getSitemaps("shop-a");
	assert.ok(
		sitemaps.files.some((file) =>
			file.xml.includes("https://a.example.com/trade-in"),
		),
	);
});
