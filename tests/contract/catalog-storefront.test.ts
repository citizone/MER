import assert from "node:assert/strict"
import test from "node:test"
import { ApiError } from "../../packages/backend-platform/src/api-standard"
import { slugifyProductName } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/domain/product"
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products"
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository"
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service"
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store"

/**
 * STOREFRONT-01 (Botble-style product editor) + BLOG-01 (post
 * categories/tags/presentation): slug derivation and uniqueness,
 * storefront profile validation and reference integrity, duplicate,
 * variation generation, global options, collections/labels/taxes,
 * product reviews with moderation, and the blog taxonomy rules.
 */

const TENANT_A = "11111111-1111-4111-8111-111111111111"
const TENANT_B = "22222222-2222-4222-8222-222222222222"

function rejectsCode(promise: Promise<unknown>, code: string) {
	return assert.rejects(
		promise,
		(error: unknown) => error instanceof ApiError && error.code === code,
	)
}

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	)
}

test("slugify strips Vietnamese diacritics and punctuation", () => {
	assert.equal(slugifyProductName("Áo Thun Đẹp 2026!"), "ao-thun-dep-2026")
	assert.equal(slugifyProductName("  Điện   thoại — iPhone "), "dien-thoai-iphone")
	assert.equal(slugifyProductName("!!!"), "")
})

test("create derives a free slug; explicit slug must be unique per tenant", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const first = await products.create(TENANT_A, {
		sku: "AO-1",
		name: "Áo thun đẹp",
	})
	assert.equal(first.slug, "ao-thun-dep")
	const second = await products.create(TENANT_A, {
		sku: "AO-2",
		name: "Áo thun đẹp",
	})
	assert.equal(second.slug, "ao-thun-dep-2", "derived slug is suffixed")
	await rejectsCode(
		products.create(TENANT_A, {
			sku: "AO-3",
			name: "Khác",
			slug: "ao-thun-dep",
		}),
		"PRODUCT_SLUG_TAKEN",
	)
	// The same slug is fine in another tenant.
	const otherTenant = await products.create(TENANT_B, {
		sku: "AO-1",
		name: "Áo thun đẹp",
	})
	assert.equal(otherTenant.slug, "ao-thun-dep")
	// Update: explicit slug is slugified; empty re-derives from the name.
	const renamed = await products.update(TENANT_A, second.id, {
		slug: "Áo Thun Mới!",
	})
	assert.equal(renamed.slug, "ao-thun-moi")
	await rejectsCode(
		products.update(TENANT_A, second.id, { slug: "ao-thun-dep" }),
		"PRODUCT_SLUG_TAKEN",
	)
})

test("storefront profile round-trips, sanitizes HTML and syncs primary category", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const related = await products.create(TENANT_A, {
		sku: "REL-1",
		name: "Sản phẩm liên quan",
	})
	const created = await products.create(TENANT_A, {
		sku: "SP-1",
		name: "Sản phẩm chính",
		storefront: {
			publishStatus: "draft",
			description: "<p>Mô tả <strong>ngắn</strong></p><script>alert(1)</script>",
			content: '<p onclick="evil()">Nội dung</p><a href="javascript:evil()">x</a>',
			isFeatured: true,
			isNewUntil: 1893456000000,
			categoryIds: ["cat-ao", "cat-thoi-trang"],
			tagIds: ["tag-hot"],
			featuredImage: "https://cdn.example.com/a.jpg",
			galleryImages: ["/images/b.jpg", "https://cdn.example.com/a.jpg"],
			relatedProductIds: [related.id],
			faqs: [{ question: "Bảo hành?", answer: "<p>12 tháng</p>" }],
			seo: { title: "SEO title", description: "SEO desc", index: false },
		},
	})
	assert.equal(created.categoryId, "cat-ao", "first category is primary")
	assert.equal(created.storefront?.publishStatus, "draft")
	assert.ok(!created.storefront?.description?.includes("script"))
	assert.ok(!created.storefront?.content?.includes("onclick"))
	assert.ok(!created.storefront?.content?.includes("javascript:"))
	assert.equal(created.storefront?.seo?.index, false)
	assert.equal(created.storefront?.faqs?.[0]?.question, "Bảo hành?")

	const fetched = await products.get(TENANT_A, created.id)
	assert.deepEqual(fetched.storefront?.categoryIds, ["cat-ao", "cat-thoi-trang"])

	// Invalid profile pieces are rejected with stable codes.
	await rejectsCode(
		products.update(TENANT_A, created.id, {
			storefront: { featuredImage: "not a url" },
		}),
		"INVALID_IMAGE_URL",
	)
	await rejectsCode(
		products.update(TENANT_A, created.id, {
			storefront: { faqs: [{ question: "", answer: "x" }] },
		}),
		"INVALID_FAQ",
	)
	await rejectsCode(
		products.update(TENANT_A, created.id, {
			storefront: { relatedProductIds: [created.id] },
		}),
		"INVALID_PRODUCT_LINK",
	)
	await rejectsCode(
		products.update(TENANT_A, created.id, {
			storefront: {
				relatedProductIds: ["99999999-9999-4999-8999-999999999999"],
			},
		}),
		"INVALID_PRODUCT_LINK",
	)
})

test("global options and taxonomy: CRUD, assignment integrity, delete unassigns", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const option = products.createGlobalOption(TENANT_A, {
		name: "Khắc tên",
		optionType: "dropdown",
		required: true,
		values: [
			{ label: "Không khắc", priceDelta: 0 },
			{ label: "Khắc laser", priceDelta: 50000 },
		],
	})
	const collection = products.createTaxonomyItem(TENANT_A, "collections", {
		name: "Bộ sưu tập Tết",
	})
	assert.equal(collection.slug, "bo-suu-tap-tet")
	const tax = products.createTaxonomyItem(TENANT_A, "taxes", {
		name: "VAT",
		rate: 10,
	})
	throwsCode(
		() =>
			products.createTaxonomyItem(TENANT_A, "taxes", {
				name: "VAT 2",
				slug: "vat",
				rate: 8,
			}),
		"TAXONOMY_SLUG_TAKEN",
	)
	throwsCode(
		() =>
			products.createGlobalOption(TENANT_A, {
				name: "Thiếu giá trị",
				optionType: "radio",
				values: [],
			}),
		"INVALID_OPTION",
	)

	const product = await products.create(TENANT_A, {
		sku: "OPT-1",
		name: "Sản phẩm có tùy chọn",
		storefront: {
			optionIds: [option.id],
			collectionIds: [collection.id],
			taxIds: [tax.id],
		},
	})
	await rejectsCode(
		products.update(TENANT_A, product.id, {
			storefront: { optionIds: ["missing-option"] },
		}),
		"OPTION_NOT_FOUND",
	)
	await rejectsCode(
		products.update(TENANT_A, product.id, {
			storefront: { taxIds: [collection.id] },
		}),
		"TAXONOMY_ITEM_NOT_FOUND",
	)

	await products.deleteGlobalOption(TENANT_A, option.id)
	await products.deleteTaxonomyItem(TENANT_A, "collections", collection.id)
	const after = await products.get(TENANT_A, product.id)
	assert.deepEqual(after.storefront?.optionIds, [])
	assert.deepEqual(after.storefront?.collectionIds, [])
	assert.deepEqual(after.storefront?.taxIds, [tax.id])
	assert.equal(products.listGlobalOptions(TENANT_B).length, 0)
})

test("duplicate copies profile as draft and variations under fresh SKUs", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const source = await products.create(TENANT_A, {
		sku: "DUP-1",
		name: "Giày chạy bộ",
		barcode: "893000000001",
		storefront: { publishStatus: "published", isFeatured: true },
	})
	await products.createVariant(TENANT_A, source.id, {
		sku: "DUP-1-42",
		attributes: { "Kích cỡ": "42" },
		price: 990000,
		barcode: "893000000002",
		image: "https://cdn.example.com/shoe.jpg",
		weightGrams: 650,
		isDefault: true,
	})
	const copy = await products.duplicate(TENANT_A, source.id)
	assert.equal(copy.sku, "DUP-1-COPY")
	assert.equal(copy.slug, "giay-chay-bo-copy")
	assert.equal(copy.barcode, undefined)
	assert.equal(copy.storefront?.publishStatus, "draft")
	assert.equal(copy.storefront?.isFeatured, true)
	const copyVariants = await products.listVariants(TENANT_A, copy.id)
	assert.equal(copyVariants.length, 1)
	assert.equal(copyVariants[0]?.sku, "DUP-1-42-COPY")
	assert.equal(copyVariants[0]?.barcode, undefined)
	assert.equal(copyVariants[0]?.price, 990000)
	assert.equal(copyVariants[0]?.isDefault, true)
})

test("generateVariants materialises combinations and skips existing ones", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const product = await products.create(TENANT_A, {
		sku: "GEN-1",
		name: "Áo polo",
	})
	const first = await products.generateVariants(TENANT_A, product.id, {
		attributes: [
			{ name: "Màu sắc", values: ["Đen", "Trắng"] },
			{ name: "Kích cỡ", values: ["M", "L"] },
		],
		price: 299000,
		compareAtPrice: 399000,
	})
	assert.equal(first.created.length, 4)
	assert.equal(first.skipped, 0)
	assert.ok(
		first.created.some((variant) => variant.sku === "GEN-1-DEN-M"),
		"variant SKU derives from product SKU + values",
	)
	const again = await products.generateVariants(TENANT_A, product.id, {
		attributes: [
			{ name: "Màu sắc", values: ["Đen", "Trắng", "Xanh"] },
			{ name: "Kích cỡ", values: ["M", "L"] },
		],
		price: 319000,
	})
	assert.equal(again.created.length, 2, "only the new colour is created")
	assert.equal(again.skipped, 4)
	const fetched = await products.get(TENANT_A, product.id)
	assert.equal(
		fetched.storefront?.variationAttributes?.[0]?.values.length,
		3,
		"attribute definitions are stored on the profile",
	)
	await rejectsCode(
		products.generateVariants(TENANT_A, product.id, {
			attributes: [{ name: "A", values: Array.from({ length: 50 }, (_, i) => `v${i}`) },
				{ name: "B", values: Array.from({ length: 50 }, (_, i) => `v${i}`) }],
			price: 1000,
		}),
		"TOO_MANY_VARIATIONS",
	)
})

test("variant default flag is exclusive per product", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const product = await products.create(TENANT_A, { sku: "DEF-1", name: "X" })
	const a = await products.createVariant(TENANT_A, product.id, {
		sku: "DEF-1-A",
		price: 1000,
		isDefault: true,
	})
	const b = await products.createVariant(TENANT_A, product.id, {
		sku: "DEF-1-B",
		price: 2000,
		isDefault: true,
	})
	const variants = await products.listVariants(TENANT_A, product.id)
	assert.equal(variants.find((v) => v.id === a.id)?.isDefault, undefined)
	assert.equal(variants.find((v) => v.id === b.id)?.isDefault, true)
})

test("reviews: submit pending, moderate, reply, rating summary, search", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const product = await products.create(TENANT_A, {
		sku: "REV-1",
		name: "Tai nghe",
	})
	const review = await products.createReview(TENANT_A, product.id, {
		authorName: "Nguyễn Văn A",
		authorEmail: "a@example.com",
		rating: 5,
		title: "Âm thanh tốt",
		content: "Nghe rất hay, pin bền.",
	})
	assert.equal(review.status, "pending")
	await rejectsCode(
		products.createReview(TENANT_A, product.id, {
			authorName: "B",
			rating: 6,
			content: "x",
		}),
		"INVALID_REVIEW",
	)
	let summary = await products.getRatingSummary(TENANT_A, product.id)
	assert.deepEqual(
		[summary.approvedCount, summary.pendingCount, summary.average],
		[0, 1, null],
	)
	products.updateReview(TENANT_A, review.id, {
		status: "approved",
		reply: "Cảm ơn bạn!",
	})
	const second = await products.createReview(TENANT_A, product.id, {
		authorName: "Trần B",
		rating: 4,
		content: "Ổn trong tầm giá",
		status: "approved",
	})
	summary = await products.getRatingSummary(TENANT_A, product.id)
	assert.equal(summary.approvedCount, 2)
	assert.equal(summary.average, 4.5)

	const queue = await products.listReviews(TENANT_A, { search: "am thanh" })
	assert.equal(queue.total, 1, "accent-insensitive search finds the review")
	assert.equal(queue.items[0]?.productSku, "REV-1")
	const pending = await products.listReviews(TENANT_A, { status: "pending" })
	assert.equal(pending.total, 0)
	products.deleteReview(TENANT_A, second.id)
	assert.equal(
		(await products.listReviews(TENANT_A, { productId: product.id })).total,
		1,
	)
	assert.equal((await products.listReviews(TENANT_B, {})).total, 0)
})

// ── BLOG-01 ─────────────────────────────────────────────────────────

function makeBlog() {
	const cms = new ContentCmsService(new InMemoryContentCmsStore())
	cms.createContentType(TENANT_A, {
		code: "bai-viet",
		name: "Bài viết",
		fields: [
			{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
		],
	})
	return cms
}

test("blog categories/tags: slug derivation, hierarchy, delete unassigns", () => {
	const cms = makeBlog()
	const parent = cms.createBlogCategory(TENANT_A, { name: "Kinh doanh" })
	assert.equal(parent.slug, "kinh-doanh")
	const child = cms.createBlogCategory(TENANT_A, {
		name: "Bán lẻ",
		parentId: parent.id,
	})
	assert.equal(child.parentId, parent.id)
	throwsCode(
		() => cms.createBlogCategory(TENANT_A, { name: "Kinh doanh 2", slug: "kinh-doanh" }),
		"BLOG_CATEGORY_SLUG_EXISTS",
	)
	throwsCode(
		() => cms.updateBlogCategory(TENANT_A, parent.id, { parentId: child.id }),
		"VALIDATION_FAILED",
	)
	const tag = cms.createBlogTag(TENANT_A, { name: "Xu hướng 2026" })
	assert.equal(tag.slug, "xu-huong-2026")

	const post = cms.createEntry(TENANT_A, {
		typeCode: "bai-viet",
		slug: "bai-dau-tien",
		title: "Bài đầu tiên",
		fields: { "noi-dung": "<p>Xin chào</p>" },
		categoryIds: [child.id],
		tagIds: [tag.id],
		isFeatured: true,
		featuredImage: "https://cdn.example.com/cover.jpg",
		excerpt: "Tóm tắt ngắn",
		seo: { title: "SEO", index: false },
	})
	assert.deepEqual(post.categoryIds, [child.id])
	assert.equal(post.isFeatured, true)
	assert.equal(post.seo?.index, false)
	assert.equal(
		cms.listEntries(TENANT_A, { categoryId: child.id }).total,
		1,
	)
	assert.equal(cms.listEntries(TENANT_A, { featured: true }).total, 1)
	assert.equal(cms.listEntries(TENANT_A, { search: "tom tat" }).total, 1)

	cms.deleteBlogCategory(TENANT_A, parent.id)
	const orphan = cms.listBlogCategories(TENANT_A).find((c) => c.id === child.id)
	assert.equal(orphan?.parentId, undefined, "children move to root")
	cms.deleteBlogTag(TENANT_A, tag.id)
	assert.deepEqual(cms.getEntry(TENANT_A, post.id).tagIds, [])

	throwsCode(
		() =>
			cms.createEntry(TENANT_A, {
				typeCode: "bai-viet",
				slug: "bai-hai",
				title: "Bài hai",
				fields: { "noi-dung": "x" },
				categoryIds: ["missing"],
			}),
		"VALIDATION_FAILED",
	)
})
