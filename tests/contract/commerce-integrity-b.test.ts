import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";
import { bootTestApi, type TestApi } from "../support/api-harness";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { CommerceCartService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart.service";
import { InMemoryCommerceCartStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart-store";
import { CommerceCheckoutService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout.service";
import { InMemoryCommerceCheckoutStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout-store";
import { CommerceOrdersService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { InMemoryCommerceOrdersStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders-store";
import { CommercePromotionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions.service";
import { InMemoryCommercePromotionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions-store";
import { CommerceReviewsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/application/commerce-reviews.service";
import { InMemoryCommerceReviewsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/application/commerce-reviews-store";
import { CommerceShippingTaxService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax.service";
import { InMemoryCommerceShippingTaxStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax-store";
import { CommerceTransactionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions.service";
import { InMemoryCommerceTransactionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions-store";
import { ProductPimService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim.service";
import { InMemoryProductPimStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim-store";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";

/**
 * Worker B hardening: ecommerce relation integrity — coupon/discount
 * cannot be forged by the storefront client, ledger cannot over-collect,
 * returns cannot exceed the ordered quantity cumulatively, verified
 * reviews must trace to a real delivered order line, SEO publish cannot
 * reference orphan category/tag ids, and the write routes of
 * shipping-tax / transactions / product-seo carry literal permission
 * metadata that staff/viewer sessions fail with 403.
 */

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
		`expected ApiError ${code}`,
	);
}

async function rejectsCode(fn: () => Promise<unknown>, code: string) {
	await assert.rejects(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
		`expected ApiError ${code}`,
	);
}

const ITEM = {
	productId: "prod-1",
	sku: "SKU-1",
	name: "Chuột không dây",
	unitPriceVnd: 1_000_000,
	quantity: 2,
};
const CUSTOMER = {
	customerId: "cust-1",
	name: "Nguyễn Văn An",
	phone: "0901234567",
	email: "an@example.com",
};
const ADDRESS = {
	province: "TP. Hồ Chí Minh",
	district: "Quận 1",
	ward: "Bến Nghé",
	detail: "12 Lê Lợi",
};

function makeStack() {
	const audit = new AuditStore();
	const promotions = new CommercePromotionsService(
		new InMemoryCommercePromotionsStore(),
		{ audit },
	);
	const shippingTax = new CommerceShippingTaxService(
		new InMemoryCommerceShippingTaxStore(),
		{ audit },
	);
	const carts = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
		promotions,
	});
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{ audit },
	);
	const transactions = new CommerceTransactionsService(
		new InMemoryCommerceTransactionsStore(),
		{ audit, orders },
	);
	const checkout = new CommerceCheckoutService(
		new InMemoryCommerceCheckoutStore(),
		{ audit, carts, orders, transactions, promotions, shippingTax },
	);
	const reviews = new CommerceReviewsService(
		new InMemoryCommerceReviewsStore(),
		{ audit, orders },
	);
	return {
		audit,
		promotions,
		shippingTax,
		carts,
		orders,
		transactions,
		checkout,
		reviews,
	};
}

async function makeOrder(orders: CommerceOrdersService, tenant = TENANT_A) {
	return orders.createOrder(tenant, {
		customer: CUSTOMER,
		address: ADDRESS,
		items: [ITEM],
		paymentMethod: "cod",
		shippingFeeVnd: 20_000,
	});
}

test("cart coupon: discount is recomputed from the coupon, forged code/discount rejected", async () => {
	const { carts, promotions } = makeStack();
	promotions.createCoupon(TENANT_A, {
		code: "MER10",
		discountType: "percent",
		discountValue: 10,
	});
	const cart = await carts.createCart(TENANT_A, { items: [ITEM] });
	// Client claims a 2,000,000 discount for a 10% coupon on 2,000,000.
	const applied = carts.applyCoupon(
		TENANT_A,
		cart.id,
		{ couponCode: "MER10", discountVnd: 2_000_000 },
		{ accessToken: cart.accessToken },
	);
	assert.equal(applied.totals.discountVnd, 200_000);
	assert.equal(applied.totals.totalVnd, 1_800_000);
	// Unknown coupon cannot mint a discount.
	throwsCode(
		() =>
			carts.applyCoupon(
				TENANT_A,
				cart.id,
				{ couponCode: "FAKE100", discountVnd: 2_000_000 },
				{ accessToken: cart.accessToken },
			),
		"COUPON_NOT_FOUND",
	);
	// Coupon of another tenant is invisible.
	promotions.createCoupon(TENANT_B, {
		code: "BONLY",
		discountType: "percent",
		discountValue: 50,
	});
	throwsCode(
		() =>
			carts.applyCoupon(
				TENANT_A,
				cart.id,
				{ couponCode: "BONLY", discountVnd: 1_000_000 },
				{ accessToken: cart.accessToken },
			),
		"COUPON_NOT_FOUND",
	);
});

test("checkout: unbacked discount, forged shipping fee and forged tax are rejected; coupon redeemed once", async () => {
	const { checkout, promotions, shippingTax, orders } = makeStack();
	promotions.createCoupon(TENANT_A, {
		code: "MER10",
		discountType: "percent",
		discountValue: 10,
		usageLimit: 1,
	});
	shippingTax.createMethod(TENANT_A, {
		name: "Giao tiêu chuẩn",
		kind: "flat",
		baseFeeVnd: 30_000,
	} as never);
	const taxClass = shippingTax.createTaxClass(TENANT_A, {
		name: "VAT 10%",
		ratePercent: 10,
	});

	const base = {
		items: [ITEM],
		customer: CUSTOMER,
		address: ADDRESS,
		paymentMethod: "cod" as const,
		shippingMethod: "Giao tiêu chuẩn",
		shippingFeeVnd: 30_000,
	};

	// Discount without a coupon.
	const forged = await checkout.createSession(TENANT_A, {
		...base,
		discountVnd: 2_000_000,
	});
	await rejectsCode(
		() =>
			checkout.placeOrder(
			TENANT_A,
			forged.id,
			{ idempotencyKey: "forged-discount" },
			{ accessToken: forged.accessToken },
		),
		"DISCOUNT_REQUIRES_COUPON",
	);
	// Shipping fee below the configured quote.
	const cheapShip = await checkout.createSession(TENANT_A, {
		...base,
		shippingFeeVnd: 0,
	});
	await rejectsCode(
		() =>
			checkout.placeOrder(
			TENANT_A,
			cheapShip.id,
			{ idempotencyKey: "cheap-ship" },
			{ accessToken: cheapShip.accessToken },
		),
		"SHIPPING_FEE_MISMATCH",
	);
	// Tax claimed without a tax class while classes are configured.
	const forgedTax = await checkout.createSession(TENANT_A, {
		...base,
		taxVnd: 1,
	});
	await rejectsCode(
		() =>
			checkout.placeOrder(
			TENANT_A,
			forgedTax.id,
			{ idempotencyKey: "forged-tax" },
			{ accessToken: forgedTax.accessToken },
		),
		"TAX_CLASS_REQUIRED",
	);

	// Honest path: coupon + tax class; server recomputes both.
	const session = await checkout.createSession(TENANT_A, {
		...base,
		couponCode: "MER10",
		discountVnd: 2_000_000, // client claim, must be ignored
		taxClassId: taxClass.id,
		taxVnd: 1, // client claim, must be ignored
	} as never);
	const placed = await checkout.placeOrder(
			TENANT_A,
			session.id,
			{ idempotencyKey: "honest-1" },
			{ accessToken: session.accessToken },
		);
	// subtotal 2,000,000 - 200,000 + ship 30,000 + tax 10% of 1,800,000
	assert.equal(placed.order.totals.discountVnd, 200_000);
	assert.equal(placed.order.totals.taxVnd, 180_000);
	assert.equal(placed.order.totals.grandTotalVnd, 2_010_000);
	assert.equal(
		placed.order.totals.grandTotalVnd,
		placed.order.totals.subtotalVnd -
			placed.order.totals.discountVnd +
			placed.order.totals.shippingFeeVnd +
			placed.order.totals.taxVnd,
	);
	// Replay does not consume the single usage slot again.
	const replay = await checkout.placeOrder(
			TENANT_A,
			session.id,
			{ idempotencyKey: "honest-1" },
			{ accessToken: session.accessToken },
		);
	assert.equal(replay.replayed, true);
	assert.equal(
		promotions.getCoupon(TENANT_A, promotions.listCoupons(TENANT_A)[0]!.id)
			.usedCount,
		1,
	);
	// Second order with the exhausted coupon is refused.
	const second = await checkout.createSession(TENANT_A, {
		...base,
		couponCode: "MER10",
	});
	await rejectsCode(
		() =>
			checkout.placeOrder(
			TENANT_A,
			second.id,
			{ idempotencyKey: "honest-2" },
			{ accessToken: second.accessToken },
		),
		"COUPON_USAGE_LIMIT",
	);
	assert.equal(orders.listOrders(TENANT_A).total, 1);
});

test("transactions: over-collection, void netting, idempotency conflict, cancelled order", async () => {
	const { orders, transactions } = makeStack();
	const order = await makeOrder(orders); // grand total 2,020,000
	// Collect more than the order total.
	throwsCode(
		() => transactions.recordCodCollection(TENANT_A, order.id, 2_020_001),
		"COLLECTION_EXCEEDS_ORDER_TOTAL",
	);
	const collected = transactions.recordCodCollection(
		TENANT_A,
		order.id,
		2_020_000,
		{ idempotencyKey: "cod-1" },
	);
	// Same key, different amount: conflict, not a silent replay.
	throwsCode(
		() =>
			transactions.recordCodCollection(TENANT_A, order.id, 1_000, {
				idempotencyKey: "cod-1",
			}),
		"IDEMPOTENCY_KEY_CONFLICT",
	);
	assert.equal(collected.amountVnd, 2_020_000);
	// A second collection would over-collect.
	throwsCode(
		() => transactions.recordCodCollection(TENANT_A, order.id, 1),
		"COLLECTION_EXCEEDS_ORDER_TOTAL",
	);
	// Void reduces the collected balance; refund after void is capped by net.
	const voided = transactions.record(TENANT_A, {
		orderId: order.id,
		type: "void",
		method: "cod",
		amountVnd: 1_020_000,
		status: "succeeded",
	});
	assert.equal(voided.status, "succeeded");
	const totals = transactions.orderTotals(TENANT_A, order.id);
	assert.equal(totals.netVnd, 1_000_000);
	throwsCode(
		() =>
			transactions.refund(TENANT_A, order.id, {
				amountVnd: 1_000_001,
				method: "cod",
			}),
		"REFUND_EXCEEDS_COLLECTED",
	);
	// Pending void confirmed later is re-checked against the balance.
	const pendingVoid = transactions.record(TENANT_A, {
		orderId: order.id,
		type: "void",
		method: "cod",
		amountVnd: 2_000_000,
		status: "pending",
	});
	throwsCode(
		() => transactions.updateStatus(TENANT_A, pendingVoid.id, "succeeded"),
		"VOID_EXCEEDS_COLLECTED",
	);
	// Cancelled order cannot take a new charge.
	const cancelled = await makeOrder(orders);
	orders.cancelOrder(TENANT_A, cancelled.id, "khách huỷ");
	throwsCode(
		() => transactions.recordCodCollection(TENANT_A, cancelled.id, 1_000),
		"ORDER_NOT_PAYABLE",
	);
});

test("orders: return quantity is cumulative across requests and duplicate lines", async () => {
	const { orders } = makeStack();
	const order = await makeOrder(orders);
	orders.transition(TENANT_A, order.id, "confirmed");
	orders.transition(TENANT_A, order.id, "processing");
	orders.transition(TENANT_A, order.id, "shipped");
	const lineId = order.items[0]!.id;
	// Duplicate lines in one request aggregate past the ordered quantity (2).
	assert.throws(() =>
		orders.createReturnRequest(TENANT_A, order.id, {
			reason: "lỗi",
			items: [
				{ orderItemId: lineId, quantity: 2 },
				{ orderItemId: lineId, quantity: 1 },
			],
		}),
	);
	const first = orders.createReturnRequest(TENANT_A, order.id, {
		reason: "lỗi",
		items: [{ orderItemId: lineId, quantity: 2 }],
	});
	// A second request would return more than was ordered.
	assert.throws(() =>
		orders.createReturnRequest(TENANT_A, order.id, {
			reason: "lỗi nữa",
			items: [{ orderItemId: lineId, quantity: 1 }],
		}),
	);
	// Rejecting the first request frees the quantity again.
	const requestId = first.returnRequests[0]!.id;
	orders.updateReturnRequest(TENANT_A, order.id, requestId, {
		status: "rejected",
	});
	// Rejected is terminal: it cannot jump back to approved.
	throwsCode(
		() =>
			orders.updateReturnRequest(TENANT_A, order.id, requestId, {
				status: "approved",
			}),
		"RETURN_TRANSITION_INVALID",
	);
	const second = orders.createReturnRequest(TENANT_A, order.id, {
		reason: "lỗi",
		items: [{ orderItemId: lineId, quantity: 1 }],
	});
	assert.equal(second.returnRequests.length, 2);
	// Cross-tenant return is invisible.
	throwsCode(
		() =>
			orders.createReturnRequest(TENANT_B, order.id, {
				reason: "x",
				items: [{ orderItemId: lineId, quantity: 1 }],
			}),
		"ORDER_NOT_FOUND",
	);
});

test("reviews: verified purchase must trace to a delivered order line of the same customer", async () => {
	const { orders, reviews } = makeStack();
	const order = await makeOrder(orders);
	const reviewInput = {
		productId: "prod-1",
		customerKey: "cust-1",
		customerName: "An",
		rating: 5,
		title: "Tốt",
		body: "Ổn",
	};
	// Order exists but is not delivered yet.
	throwsCode(
		() =>
			reviews.createReview(TENANT_A, {
				...reviewInput,
				orderId: order.id,
				verifiedPurchase: true,
			}),
		"REVIEW_ORDER_NOT_VERIFIED",
	);
	// Orphan order id.
	throwsCode(
		() =>
			reviews.createReview(TENANT_A, {
				...reviewInput,
				orderId: "no-such-order",
				verifiedPurchase: true,
			}),
		"REVIEW_ORDER_NOT_VERIFIED",
	);
	orders.transition(TENANT_A, order.id, "confirmed");
	orders.transition(TENANT_A, order.id, "processing");
	orders.transition(TENANT_A, order.id, "shipped");
	orders.transition(TENANT_A, order.id, "delivered");
	// Another customer cannot borrow the order for a verified badge.
	throwsCode(
		() =>
			reviews.createReview(TENANT_A, {
				...reviewInput,
				customerKey: "cust-2",
				orderId: order.id,
				verifiedPurchase: true,
			}),
		"REVIEW_ORDER_NOT_VERIFIED",
	);
	// Product not on the order.
	throwsCode(
		() =>
			reviews.createReview(TENANT_A, {
				...reviewInput,
				productId: "prod-other",
				orderId: order.id,
				verifiedPurchase: true,
			}),
		"REVIEW_ORDER_NOT_VERIFIED",
	);
	const ok = reviews.createReview(TENANT_A, {
		...reviewInput,
		orderId: order.id,
		verifiedPurchase: true,
	});
	assert.equal(ok.verifiedPurchase, true);
	// Unverified review without an order still works.
	const plain = reviews.createReview(TENANT_A, {
		...reviewInput,
		customerKey: "cust-9",
	});
	assert.equal(plain.verifiedPurchase, false);
});

test("product-seo: publish rejects orphan category/tag; deleting category/tag unlinks products", async () => {
	const seo = new ProductSeoService(
		new InMemoryPublishedProductStore(),
		new InMemoryCategoryStore(),
		new InMemoryTagStore(),
		new RedirectRegistry(),
	);
	const category = seo.createCategory(TENANT_A, {
		slug: "dien-thoai",
		name: "Điện thoại",
	} as never);
	const tag = seo.createTag(TENANT_A, { slug: "hot", name: "Hot" } as never);
	const publish = (overrides: Record<string, unknown>) =>
		seo.createPublishedProduct(TENANT_A, {
			catalogProductId: "cat-1",
			name: "Điện thoại MER",
			sku: "DT-1",
			slug: "dien-thoai-mer",
			price: { amount: 1_000_000, currency: "VND" },
			...overrides,
		} as never);
	throwsCode(
		() => publish({ categoryIds: ["missing"] }),
		"CATEGORY_NOT_FOUND",
	);
	throwsCode(() => publish({ tagIds: ["missing"] }), "TAG_NOT_FOUND");
	// Category of another tenant is an orphan here.
	const foreign = seo.createCategory(TENANT_B, {
		slug: "foreign",
		name: "Foreign",
	} as never);
	throwsCode(
		() => publish({ categoryIds: [foreign.id] }),
		"CATEGORY_NOT_FOUND",
	);
	// Fractional / absurd price rejected.
	throwsCode(
		() => publish({ price: { amount: 1.5, currency: "VND" } }),
		"VALIDATION_FAILED",
	);
	const product = publish({ categoryIds: [category.id], tagIds: [tag.id] });
	seo.deleteCategory(TENANT_A, category.id);
	seo.deleteTag(TENANT_A, tag.id);
	const after = seo.getPublishedProduct(TENANT_A, product.id);
	assert.deepEqual(after.categoryIds, []);
	assert.deepEqual(after.tagIds, []);
});

test("catalog: variant price bounded; pim attribute-set rename cannot duplicate", async () => {
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const product = await catalog.create(TENANT_A, {
		sku: "P-1",
		name: "Sản phẩm",
	});
	await assert.rejects(
		catalog.createVariant(TENANT_A, product.id, {
			sku: "P-1-V",
			price: 10_000_000_000_000,
		}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "INVALID_PRICE",
	);
	const pim = new ProductPimService(new InMemoryProductPimStore());
	const a = pim.createAttributeSet(TENANT_A, {
		name: "Điện thoại",
		attributes: [],
	});
	const b = pim.createAttributeSet(TENANT_A, {
		name: "Laptop",
		attributes: [],
	});
	throwsCode(
		() => pim.updateAttributeSet(TENANT_A, b.id, { name: a.name }),
		"ATTRIBUTE_SET_NAME_TAKEN",
	);
});

test("catalog: duplicate SKU/barcode/slug, cross-tenant isolation, accent-insensitive search + pagination", async () => {
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const first = await catalog.create(TENANT_A, {
		sku: "DT-1",
		name: "Điện thoại MER",
		barcode: "8936000000017",
		slug: "dien-thoai-mer",
	});
	await assert.rejects(
		catalog.create(TENANT_A, { sku: "dt-1", name: "Trùng SKU" }),
		(error: unknown) =>
			error instanceof ApiError && error.code === "PRODUCT_SKU_TAKEN",
	);
	await assert.rejects(
		catalog.create(TENANT_A, {
			sku: "DT-2",
			name: "Trùng barcode",
			barcode: "8936000000017",
		}),
		(error: unknown) => error instanceof ApiError,
	);
	await assert.rejects(
		catalog.create(TENANT_A, {
			sku: "DT-3",
			name: "Trùng slug",
			slug: "dien-thoai-mer",
		}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "PRODUCT_SLUG_TAKEN",
	);
	// Same SKU/slug in another tenant is a different namespace.
	const foreign = await catalog.create(TENANT_B, {
		sku: "DT-1",
		name: "Điện thoại tenant B",
		slug: "dien-thoai-mer",
	});
	assert.notEqual(foreign.id, first.id);
	await assert.rejects(
		catalog.get(TENANT_B, first.id),
		(error: unknown) =>
			error instanceof ApiError && error.code === "PRODUCT_NOT_FOUND",
	);
	// Variant of another tenant's product cannot be created here.
	await assert.rejects(
		catalog.createVariant(TENANT_B, first.id, {
			sku: "DT-1-V",
			price: 1000,
		}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "PRODUCT_NOT_FOUND",
	);
	// Search without diacritics / extra spaces, paginated newest-first.
	await catalog.create(TENANT_A, { sku: "DT-4", name: "Điện thoại MER Pro" });
	const page = await catalog.list(
		TENANT_A,
		{ search: "  dien   thoai " },
		{ page: 1, pageSize: 1 },
	);
	assert.equal(page.total, 2);
	assert.equal(page.items.length, 1);
	const page2 = await catalog.list(
		TENANT_A,
		{ search: "dien thoai" },
		{ page: 2, pageSize: 1 },
	);
	assert.deepEqual(
		[page.items[0]!.sku, page2.items[0]!.sku].sort(),
		["DT-1", "DT-4"],
	);
	// Negative / fractional variant price rejected.
	await assert.rejects(
		catalog.createVariant(TENANT_A, first.id, { sku: "DT-1-V", price: -1 }),
		(error: unknown) =>
			error instanceof ApiError && error.code === "INVALID_PRICE",
	);
});

test("promotions: usage limit cannot be lowered below redemptions already made", async () => {
	const { promotions } = makeStack();
	const coupon = promotions.createCoupon(TENANT_A, {
		code: "MER10",
		discountType: "percent",
		discountValue: 10,
		usageLimit: 5,
	});
	promotions.redeemCoupon(TENANT_A, {
		code: "MER10",
		orderId: "order-1",
		customerKey: "cust-1",
		subtotalVnd: 1_000_000,
	});
	promotions.redeemCoupon(TENANT_A, {
		code: "MER10",
		orderId: "order-2",
		customerKey: "cust-2",
		subtotalVnd: 1_000_000,
	});
	throwsCode(
		() => promotions.updateCoupon(TENANT_A, coupon.id, { usageLimit: 1 }),
		"COUPON_LIMIT_BELOW_USED",
	);
});

test("permission metadata: write routes carry literal single-line permissions", async () => {
	const files: [string, string[]][] = [
		[
			"packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/presentation/http/commerce-shipping-tax.controller.ts",
			["commerce-shipping-tax.manage"],
		],
		[
			"packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/presentation/http/commerce-transactions.controller.ts",
			["commerce-transactions.manage"],
		],
		[
			"packages/backend-modules/src/groups/ecommerce/modules/product-seo/presentation/http/admin-seo.controller.ts",
			["product-seo.manage", "product-seo.read"],
		],
	];
	for (const [file, permissions] of files) {
		const source = readFileSync(file, "utf8");
		assert.ok(
			!source.includes("@SetMetadata(\n"),
			`${file} still has multi-line SetMetadata the route scanner misses`,
		);
		for (const permission of permissions) {
			assert.ok(
				source.includes(`"${permission}"`),
				`${file} missing literal ${permission}`,
			);
		}
	}
	const seo = readFileSync(files[2]![0], "utf8");
	assert.ok(
		!seo.includes("PRODUCT_SEO_MANAGE)"),
		"seo manage must be literal",
	);
	assert.ok(!seo.includes("PRODUCT_SEO_READ)"), "seo read must be literal");
});

// ── HTTP: staff without the module permission and viewer are 403 ─────

let api: TestApi;
before(async () => {
	api = await bootTestApi();
});
after(async () => {
	await api.close();
});

test("http: staff lacking module permission and viewer/demo get 403 on B write routes", async () => {
	const orgId = api.newTenant();
	const owner = await api.createActor(orgId, "owner");
	const staff = await api.createActor(orgId, "staff");
	// Viewer = demo role (read-only catalog + marker).
	const accounts = api.get(UserAccountsService);
	const viewerView: { id: string } = accounts.registerStaff(orgId, {
		email: `viewer-${orgId.slice(0, 8)}@mer.test`,
		displayName: "Viewer",
		password: "Test-Password-123!",
	}) as never;
	accounts.assignRole(orgId, viewerView.id, "demo" as never);
	accounts.activate(orgId, viewerView.id);
	const viewerSession: { apiToken: string } = (await accounts.openSession(
		orgId,
		viewerView.id,
		{ deviceLabel: "test" },
	)) as never;

	const writes: [string, string, unknown][] = [
		[
			"POST",
			`/orgs/${orgId}/commerce-shipping-tax/zones`,
			{ name: "Zone", provinces: ["Hà Nội"] },
		],
		[
			"PATCH",
			`/orgs/${orgId}/commerce-shipping-tax/zones/some-id`,
			{ name: "Zone 2" },
		],
		[
			"DELETE",
			`/orgs/${orgId}/commerce-shipping-tax/zones/some-id`,
			undefined,
		],
		[
			"POST",
			`/orgs/${orgId}/commerce-shipping-tax/methods`,
			{ name: "Ship", kind: "flat", baseFeeVnd: 1000 },
		],
		[
			"DELETE",
			`/orgs/${orgId}/commerce-shipping-tax/methods/some-id`,
			undefined,
		],
		[
			"POST",
			`/orgs/${orgId}/commerce-shipping-tax/tax-classes`,
			{ name: "VAT", ratePercent: 10 },
		],
		[
			"DELETE",
			`/orgs/${orgId}/commerce-shipping-tax/tax-classes/some-id`,
			undefined,
		],
		[
			"POST",
			`/orgs/${orgId}/commerce-transactions/transactions`,
			{ orderId: "x", type: "charge", method: "cod", amountVnd: 1000 },
		],
		[
			"POST",
			`/orgs/${orgId}/commerce-transactions/orders/${orgId}/cod-collection`,
			{ amountVnd: 1000 },
		],
		[
			"POST",
			`/orgs/${orgId}/commerce-transactions/orders/${orgId}/refunds`,
			{ amountVnd: 1000, method: "cod" },
		],
		[
			"PATCH",
			`/orgs/${orgId}/commerce-transactions/transactions/${orgId}/status`,
			{ status: "succeeded" },
		],
		[
			"POST",
			`/orgs/${orgId}/commerce-transactions/transactions/${orgId}/reconcile`,
			{},
		],
		[
			"POST",
			`/orgs/${orgId}/product-seo/categories`,
			{ slug: "cat-x", name: "Cat" },
		],
		[
			"PATCH",
			`/orgs/${orgId}/product-seo/categories/some-id`,
			{ name: "Cat 2" },
		],
		["DELETE", `/orgs/${orgId}/product-seo/categories/some-id`, undefined],
		[
			"POST",
			`/orgs/${orgId}/product-seo/tags`,
			{ slug: "tag-x", name: "Tag" },
		],
		["DELETE", `/orgs/${orgId}/product-seo/tags/some-id`, undefined],
		["POST", `/orgs/${orgId}/product-seo/products/publish`, {}],
		["PUT", `/orgs/${orgId}/product-seo/trade-in/config`, {}],
		["POST", `/orgs/${orgId}/product-seo/bulk-metadata`, {}],
		["POST", `/orgs/${orgId}/product-seo/feed-auto-fix`, {}],
	];
	for (const [method, path, body] of writes) {
		for (const [label, token] of [
			["staff", staff.token],
			["viewer", viewerSession.apiToken],
		] as const) {
			const res = await api.request(method, path, { token, body });
			assert.equal(
				res.status,
				403,
				`${label} ${method} ${path} -> ${res.status} ${JSON.stringify(res.body)}`,
			);
		}
	}
	// Owner can still write (metadata did not lock the module shut).
	const zone = await api.request(
		"POST",
		`/orgs/${orgId}/commerce-shipping-tax/zones`,
		{
			token: owner.token,
			body: { name: "Zone owner", provinces: ["Hà Nội"] },
		},
	);
	assert.equal(zone.status, 201, JSON.stringify(zone.body));
	const category = await api.request(
		"POST",
		`/orgs/${orgId}/product-seo/categories`,
		{ token: owner.token, body: { slug: "cat-owner", name: "Cat owner" } },
	);
	assert.equal(category.status, 201, JSON.stringify(category.body));
});
