import assert from "node:assert/strict"
import test from "node:test"
import { ApiError } from "../../packages/backend-platform/src/api-standard"
import { normalizeSku } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/domain/product"
import { ListProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/list-products"
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products"
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository"

const TENANT_A = "11111111-1111-4111-8111-111111111111"
const TENANT_B = "22222222-2222-4222-8222-222222222222"

function rejectsCode(promise: Promise<unknown>, code: string) {
	return assert.rejects(
		promise,
		(error: unknown) => error instanceof ApiError && error.code === code,
	)
}
test("SKU normalization rejects unsupported characters", () => {
	assert.equal(normalizeSku(" ab-1 "), "AB-1")
	assert.throws(() => normalizeSku("ab/1"), RangeError)
})
test("list forwards tenant scope and limits results", async () => {
	const service = new ListProducts({
		async list(scope, limit) {
			assert.equal(scope, "org-a")
			assert.equal(limit, 50)
			return []
		},
	})
	assert.deepEqual(await service.execute("org-a"), [])
})

test("GAP-01: legacy create keeps working and master data round-trips", async () => {
	const repo = new InMemoryProductRepository()
	const products = new ManageProducts(repo)
	// The pre-GAP-01 create shape (sku + name only) is unchanged.
	const legacy = await products.create(TENANT_A, {
		sku: "LEGACY-1",
		name: "Legacy product",
	})
	assert.equal(legacy.brandName, undefined)
	assert.equal(legacy.attributeValues, undefined)
	const found = await repo.findBySku(TENANT_A, "LEGACY-1")
	assert.equal(found?.id, legacy.id, "old SKU lookups still resolve")

	const rich = await products.create(TENANT_A, {
		sku: "IP15",
		name: "iPhone 15",
		brandName: "Apple",
		categoryId: "cat-phones",
		attributeValues: { screenSize: "6.1", chipset: "A16" },
	})
	assert.equal(rich.brandName, "Apple")
	assert.equal(rich.categoryId, "cat-phones")
	assert.deepEqual(rich.attributeValues, {
		screenSize: "6.1",
		chipset: "A16",
	})
	const patched = await products.update(TENANT_A, rich.id, {
		attributeValues: { screenSize: "6.1", chipset: "A16", usb: "USB-C" },
	})
	assert.equal(patched.attributeValues?.usb, "USB-C")
	await rejectsCode(
		products.create(TENANT_A, {
			sku: "BAD-ATTR",
			name: "Bad",
			attributeValues: { "": "x" },
		}),
		"INVALID_ATTRIBUTE_VALUES",
	)
})

test("GAP-01: variants carry their own SKU and prices per product", async () => {
	const products = new ManageProducts(new InMemoryProductRepository())
	const product = await products.create(TENANT_A, {
		sku: "IP15",
		name: "iPhone 15",
	})
	const v128 = await products.createVariant(TENANT_A, product.id, {
		sku: "IP15-128-BLK",
		attributes: { storage: "128GB", color: "Black" },
		price: 19_990_000,
		compareAtPrice: 22_990_000,
	})
	const v256 = await products.createVariant(TENANT_A, product.id, {
		sku: "IP15-256-BLK",
		attributes: { storage: "256GB", color: "Black" },
		price: 22_990_000,
	})
	assert.equal(v128.price, 19_990_000)
	assert.equal(v128.compareAtPrice, 22_990_000)
	assert.equal(v256.compareAtPrice, undefined)
	const variants = await products.listVariants(TENANT_A, product.id)
	assert.deepEqual(
		variants.map((variant) => variant.sku),
		["IP15-128-BLK", "IP15-256-BLK"],
	)
	// The tenant-wide SKU namespace rejects clashes in both directions.
	await rejectsCode(
		products.createVariant(TENANT_A, product.id, {
			sku: "IP15-128-BLK",
			price: 1,
		}),
		"VARIANT_SKU_TAKEN",
	)
	await rejectsCode(
		products.createVariant(TENANT_A, product.id, {
			sku: "IP15",
			price: 1,
		}),
		"VARIANT_SKU_TAKEN",
	)
	await rejectsCode(
		products.createVariant(TENANT_A, product.id, {
			sku: "IP15-NEG",
			price: -1,
		}),
		"INVALID_PRICE",
	)
	const repriced = await products.updateVariant(
		TENANT_A,
		product.id,
		v128.id,
		{ price: 18_990_000 },
	)
	assert.equal(repriced.price, 18_990_000)
	const closed = await products.closeVariant(TENANT_A, product.id, v256.id)
	assert.equal(closed.status, "closed")
	// Variants never leak across tenants or across products.
	await rejectsCode(
		products.getVariant(TENANT_B, product.id, v128.id),
		"PRODUCT_NOT_FOUND",
	)
	const other = await products.create(TENANT_A, {
		sku: "IP15P",
		name: "iPhone 15 Pro",
	})
	await rejectsCode(
		products.getVariant(TENANT_A, other.id, v128.id),
		"VARIANT_NOT_FOUND",
	)
})

test("barcode owners fast path: duplicate errors and self-exclusion unchanged", async () => {
	const repo = new InMemoryProductRepository()
	const products = new ManageProducts(repo)
	const first = await products.create(TENANT_A, {
		sku: "BC-1",
		name: "First",
		barcode: "893000000001",
	})
	const variant = await products.createVariant(TENANT_A, first.id, {
		sku: "BC-1-V",
		price: 100,
		barcode: "893000000002",
	})
	// Product barcode clash names the owning SKU.
	await assert.rejects(
		products.create(TENANT_A, {
			sku: "BC-2",
			name: "Second",
			barcode: "893000000001",
		}),
		(error: unknown) =>
			error instanceof ApiError &&
			error.code === "BARCODE_TAKEN" &&
			error.message.includes("BC-1"),
	)
	// Variant barcode clash on a new product.
	await rejectsCode(
		products.create(TENANT_A, {
			sku: "BC-3",
			name: "Third",
			barcode: "893000000002",
		}),
		"BARCODE_TAKEN",
	)
	// Updating a record keeping its own barcode stays allowed.
	const updated = await products.updateVariant(TENANT_A, first.id, variant.id, {
		barcode: "893000000002",
	})
	assert.equal(updated.barcode, "893000000002")
	// The same barcode in another tenant is free.
	const otherTenant = await products.create(TENANT_B, {
		sku: "BC-9",
		name: "Other tenant",
		barcode: "893000000001",
	})
	assert.equal(otherTenant.barcode, "893000000001")
})
