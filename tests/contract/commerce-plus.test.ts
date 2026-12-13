import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CommerceShippingTaxService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax.service";
import { InMemoryCommerceShippingTaxStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax-store";
import { CommercePromotionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions.service";
import { InMemoryCommercePromotionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions-store";
import { CommerceReviewsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/application/commerce-reviews.service";
import { InMemoryCommerceReviewsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/application/commerce-reviews-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const NOW = 1_800_000_000_000;

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
		`expected ${code}`,
	);
}

function makeShippingTax() {
	return new CommerceShippingTaxService(
		new InMemoryCommerceShippingTaxStore(),
		{ audit: new AuditStore() },
	);
}

function makePromotions(now = NOW) {
	return new CommercePromotionsService(
		new InMemoryCommercePromotionsStore(),
		{ audit: new AuditStore(), now: () => now },
	);
}

function makeReviews() {
	return new CommerceReviewsService(new InMemoryCommerceReviewsStore(), {
		audit: new AuditStore(),
	});
}

// ── commerce-shipping-tax ───────────────────────────────────────────

test("shipping quote: free threshold, weight, order-value band, zone match", () => {
	const svc = makeShippingTax();
	const zone = svc.createZone(TENANT_A, {
		name: "Ho Chi Minh area",
		provinces: ["Hồ Chí Minh", "Bình Dương"],
	});
	svc.createMethod(TENANT_A, {
		name: "Standard nationwide",
		kind: "flat",
		baseFeeVnd: 30_000,
		freeAboveVnd: 500_000,
	});
	svc.createMethod(TENANT_A, {
		name: "Free over 300k",
		kind: "free",
		freeAboveVnd: 300_000,
	});
	svc.createMethod(TENANT_A, {
		zoneId: zone.id,
		name: "Same-day HCMC",
		kind: "flat",
		baseFeeVnd: 20_000,
	});
	svc.createMethod(TENANT_A, {
		name: "By weight",
		kind: "weight",
		baseFeeVnd: 15_000,
		perKgFeeVnd: 5_000,
	});
	svc.createMethod(TENANT_A, {
		name: "Small orders",
		kind: "order-value",
		baseFeeVnd: 25_000,
		maxSubtotalVnd: 200_000,
	});

	// Below every free threshold, no province: zoned method absent,
	// free method absent, order-value band applies.
	let quote = svc.quoteShipping(TENANT_A, {
		subtotalVnd: 100_000,
		weightGram: 2_500,
	});
	assert.deepEqual(
		quote.options.map((option) => [option.name, option.feeVnd]),
		[
			["Small orders", 25_000],
			["By weight", 30_000], // 15k + ceil(2.5kg)=3 * 5k
			["Standard nationwide", 30_000],
		],
	);

	// At the free threshold exactly the free method appears at 0 and
	// the order-value band no longer applies.
	quote = svc.quoteShipping(TENANT_A, {
		subtotalVnd: 300_000,
		weightGram: 500,
		province: "ho chi minh", // diacritic/case-insensitive zone match
	});
	assert.equal(quote.options[0]?.name, "Free over 300k");
	assert.equal(quote.options[0]?.feeVnd, 0);
	assert.equal(quote.options[0]?.freeApplied, true);
	assert.ok(quote.options.some((option) => option.name === "Same-day HCMC"));
	assert.ok(!quote.options.some((option) => option.name === "Small orders"));

	// Flat method fee zeroes once its own freeAboveVnd is reached.
	quote = svc.quoteShipping(TENANT_A, { subtotalVnd: 500_000 });
	const standard = quote.options.find(
		(option) => option.name === "Standard nationwide",
	);
	assert.equal(standard?.feeVnd, 0);
	assert.equal(standard?.freeApplied, true);

	// A province outside the zone does not get the zoned method.
	quote = svc.quoteShipping(TENANT_A, {
		subtotalVnd: 100_000,
		province: "Hà Nội",
	});
	assert.ok(!quote.options.some((option) => option.name === "Same-day HCMC"));
});

test("shipping-tax CRUD validation, zone-in-use guard, dashboard", () => {
	const svc = makeShippingTax();
	const zone = svc.createZone(TENANT_A, {
		name: "North",
		provinces: ["Hà Nội"],
	});
	const method = svc.createMethod(TENANT_A, {
		zoneId: zone.id,
		name: "North flat",
		kind: "flat",
		baseFeeVnd: 35_000,
	});
	throwsCode(() => svc.deleteZone(TENANT_A, zone.id), "SHIPPING_ZONE_IN_USE");
	// All field errors are collected at once.
	assert.throws(
		() =>
			svc.createMethod(TENANT_A, {
				name: "",
				kind: "free",
				baseFeeVnd: -1,
			}),
		(error: unknown) => {
			const fields = (error as { fields?: unknown[] }).fields;
			return Array.isArray(fields) && fields.length >= 3;
		},
	);
	throwsCode(
		() =>
			svc.createMethod(TENANT_A, {
				zoneId: "missing-zone",
				name: "Orphan",
				kind: "flat",
			}),
		"VALIDATION_FAILED",
	);
	svc.updateMethod(TENANT_A, method.id, { active: false });
	const dashboard = svc.dashboard(TENANT_A);
	assert.equal(dashboard.zones, 1);
	assert.equal(dashboard.methods, 1);
	assert.equal(dashboard.activeMethods, 0);
	svc.deleteMethod(TENANT_A, method.id);
	svc.deleteZone(TENANT_A, zone.id);
	assert.equal(svc.dashboard(TENANT_A).zones, 0);
});

test("tax calculation inclusive/exclusive with province override", () => {
	const svc = makeShippingTax();
	const vat = svc.createTaxClass(TENANT_A, {
		name: "VAT",
		ratePercent: 10,
		provinceRates: [{ province: "Hồ Chí Minh", ratePercent: 8 }],
	});
	// Exclusive: 1,000,000 net + 10% = 1,100,000 gross.
	let calc = svc.calculateTax(TENANT_A, {
		taxClassId: vat.id,
		amountVnd: 1_000_000,
	});
	assert.deepEqual(
		[calc.ratePercent, calc.netVnd, calc.taxVnd, calc.grossVnd],
		[10, 1_000_000, 100_000, 1_100_000],
	);
	// Inclusive: 1,100,000 gross at 10% splits back to 1,000,000 + 100,000.
	calc = svc.calculateTax(TENANT_A, {
		taxClassId: vat.id,
		amountVnd: 1_100_000,
		priceIncludesTax: true,
	});
	assert.deepEqual(
		[calc.netVnd, calc.taxVnd, calc.grossVnd],
		[1_000_000, 100_000, 1_100_000],
	);
	// Province override wins, matched without diacritics.
	calc = svc.calculateTax(TENANT_A, {
		taxClassId: vat.id,
		amountVnd: 1_000_000,
		province: "Ho Chi Minh",
	});
	assert.equal(calc.ratePercent, 8);
	assert.equal(calc.taxVnd, 80_000);
	assert.equal(calc.matchedProvince, "Hồ Chí Minh");
	// Inactive tax class cannot be calculated.
	svc.updateTaxClass(TENANT_A, vat.id, { active: false });
	throwsCode(
		() => svc.calculateTax(TENANT_A, { taxClassId: vat.id, amountVnd: 1 }),
		"TAX_CLASS_INACTIVE",
	);
});

// ── commerce-promotions ─────────────────────────────────────────────

test("coupon validate: percent cap, min subtotal, expiry, inactive", () => {
	const svc = makePromotions();
	svc.createCoupon(TENANT_A, {
		code: "sale10",
		discountType: "percent",
		discountValue: 10,
		minSubtotalVnd: 200_000,
		maxDiscountVnd: 50_000,
	});
	// Code is case-insensitive; 10% of 1,000,000 capped at 50,000.
	const ok = svc.validateCoupon(TENANT_A, {
		code: "SALE10",
		subtotalVnd: 1_000_000,
	});
	assert.equal(ok.discountVnd, 50_000);
	assert.equal(ok.totalAfterDiscountVnd, 950_000);
	throwsCode(
		() =>
			svc.validateCoupon(TENANT_A, {
				code: "SALE10",
				subtotalVnd: 100_000,
			}),
		"COUPON_MIN_SUBTOTAL",
	);
	throwsCode(
		() =>
			svc.validateCoupon(TENANT_A, {
				code: "NOPE",
				subtotalVnd: 1_000_000,
			}),
		"COUPON_NOT_FOUND",
	);

	svc.createCoupon(TENANT_A, {
		code: "OLD",
		discountType: "fixed",
		discountValue: 20_000,
		endsAt: NOW - 1,
	});
	throwsCode(
		() =>
			svc.validateCoupon(TENANT_A, { code: "OLD", subtotalVnd: 500_000 }),
		"COUPON_EXPIRED",
	);
	svc.createCoupon(TENANT_A, {
		code: "SOON",
		discountType: "fixed",
		discountValue: 20_000,
		startsAt: NOW + DAY,
	});
	throwsCode(
		() =>
			svc.validateCoupon(TENANT_A, {
				code: "SOON",
				subtotalVnd: 500_000,
			}),
		"COUPON_NOT_STARTED",
	);
	const off = svc.createCoupon(TENANT_A, {
		code: "OFF",
		discountType: "fixed",
		discountValue: 20_000,
		active: false,
	});
	assert.equal(off.active, false);
	throwsCode(
		() =>
			svc.validateCoupon(TENANT_A, { code: "OFF", subtotalVnd: 500_000 }),
		"COUPON_INACTIVE",
	);
	// Duplicate code in the same org is rejected.
	throwsCode(
		() =>
			svc.createCoupon(TENANT_A, {
				code: "sale10",
				discountType: "fixed",
				discountValue: 1_000,
			}),
		"COUPON_CODE_TAKEN",
	);
});

const DAY = 24 * 60 * 60 * 1000;

test("coupon redeem is idempotent per order and enforces usage limits", () => {
	const svc = makePromotions();
	svc.createCoupon(TENANT_A, {
		code: "VIP",
		discountType: "fixed",
		discountValue: 30_000,
		usageLimit: 2,
		perCustomerLimit: 1,
	});
	const first = svc.redeemCoupon(TENANT_A, {
		code: "VIP",
		orderId: "order-1",
		customerKey: "cust-1",
		subtotalVnd: 500_000,
	});
	assert.equal(first.alreadyRedeemed, false);
	assert.equal(first.redemption.discountVnd, 30_000);
	// Retry of the same order returns the same redemption, no double use.
	const retry = svc.redeemCoupon(TENANT_A, {
		code: "VIP",
		orderId: "order-1",
		customerKey: "cust-1",
		subtotalVnd: 500_000,
	});
	assert.equal(retry.alreadyRedeemed, true);
	assert.equal(retry.redemption.id, first.redemption.id);
	// Same customer, new order: per-customer limit.
	throwsCode(
		() =>
			svc.redeemCoupon(TENANT_A, {
				code: "VIP",
				orderId: "order-2",
				customerKey: "cust-1",
				subtotalVnd: 500_000,
			}),
		"COUPON_CUSTOMER_LIMIT",
	);
	// Second customer consumes the last slot; third hits the total limit.
	svc.redeemCoupon(TENANT_A, {
		code: "VIP",
		orderId: "order-3",
		customerKey: "cust-2",
		subtotalVnd: 500_000,
	});
	throwsCode(
		() =>
			svc.validateCoupon(TENANT_A, {
				code: "VIP",
				subtotalVnd: 500_000,
				customerKey: "cust-3",
			}),
		"COUPON_USAGE_LIMIT",
	);
	const dashboard = svc.dashboard(TENANT_A);
	assert.equal(dashboard.redemptions, 2);
	assert.equal(dashboard.totalDiscountVnd, 60_000);
});

test("automatic promotions evaluate best discount and free shipping", () => {
	const svc = makePromotions();
	svc.createPromotion(TENANT_A, {
		name: "5% over 500k",
		kind: "percent",
		value: 5,
		minSubtotalVnd: 500_000,
	});
	svc.createPromotion(TENANT_A, {
		name: "Free shipping over 300k",
		kind: "free-shipping",
		minSubtotalVnd: 300_000,
	});
	svc.createPromotion(TENANT_A, {
		name: "Expired 50%",
		kind: "percent",
		value: 50,
		endsAt: NOW - 1,
	});
	let evaluation = svc.evaluatePromotions(TENANT_A, { subtotalVnd: 400_000 });
	assert.equal(evaluation.applicable.length, 1);
	assert.equal(evaluation.freeShipping, true);
	assert.equal(evaluation.bestDiscountVnd, 0);
	evaluation = svc.evaluatePromotions(TENANT_A, { subtotalVnd: 1_000_000 });
	assert.equal(evaluation.applicable.length, 2);
	assert.equal(evaluation.bestDiscountVnd, 50_000);
	assert.equal(evaluation.freeShipping, true);
});

test("flash sale claims never oversell and are idempotent per order", () => {
	const svc = makePromotions();
	const sale = svc.createFlashSale(TENANT_A, {
		productId: "prod-1",
		productName: "Phone",
		salePriceVnd: 1_990_000,
		originalPriceVnd: 2_990_000,
		quantityLimit: 5,
		endsAt: NOW + DAY,
	});
	const claim = svc.claimFlashSale(TENANT_A, sale.id, {
		orderId: "order-1",
		quantity: 3,
	});
	assert.equal(claim.remainingQuantity, 2);
	assert.equal(claim.flashSale.soldCount, 3);
	// Retry does not double-count.
	const retry = svc.claimFlashSale(TENANT_A, sale.id, {
		orderId: "order-1",
		quantity: 3,
	});
	assert.equal(retry.alreadyClaimed, true);
	assert.equal(retry.flashSale.soldCount, 3);
	// Claiming more than the remaining units is rejected whole.
	throwsCode(
		() =>
			svc.claimFlashSale(TENANT_A, sale.id, {
				orderId: "order-2",
				quantity: 3,
			}),
		"FLASH_SALE_SOLD_OUT",
	);
	svc.claimFlashSale(TENANT_A, sale.id, { orderId: "order-2", quantity: 2 });
	throwsCode(
		() =>
			svc.claimFlashSale(TENANT_A, sale.id, {
				orderId: "order-3",
				quantity: 1,
			}),
		"FLASH_SALE_SOLD_OUT",
	);
	// Release restores units for the next order.
	const released = svc.releaseFlashSaleClaim(TENANT_A, sale.id, {
		orderId: "order-2",
	});
	assert.equal(released.releasedQuantity, 2);
	assert.equal(released.flashSale.soldCount, 3);
	const dashboard = svc.dashboard(TENANT_A);
	assert.equal(dashboard.activeFlashSales, 1);
	assert.equal(dashboard.flashSaleUnitsRemaining, 2);
	assert.equal(dashboard.flashSalesEndingSoon, 1);
	// Ended flash sale cannot be claimed.
	const ended = svc.createFlashSale(TENANT_A, {
		productId: "prod-2",
		salePriceVnd: 100_000,
		quantityLimit: 10,
		endsAt: NOW - 1,
	});
	throwsCode(
		() =>
			svc.claimFlashSale(TENANT_A, ended.id, {
				orderId: "o",
				quantity: 1,
			}),
		"FLASH_SALE_ENDED",
	);
});

// ── commerce-reviews ────────────────────────────────────────────────

test("review moderation gates the rating summary; shop reply", () => {
	const svc = makeReviews();
	const five = svc.createReview(TENANT_A, {
		productId: "prod-1",
		customerKey: "cust-1",
		customerName: "An",
		rating: 5,
		title: "Great",
		body: "Fast delivery",
		orderId: "order-1",
	});
	assert.equal(five.status, "pending");
	assert.equal(five.verifiedPurchase, true);
	const three = svc.createReview(TENANT_A, {
		productId: "prod-1",
		customerKey: "cust-2",
		customerName: "Binh",
		rating: 3,
		title: "OK",
		body: "Average",
	});
	assert.equal(three.verifiedPurchase, false);
	// Pending reviews do not count yet.
	let summary = svc.productRatingSummary(TENANT_A, "prod-1");
	assert.equal(summary.totalReviews, 0);
	assert.equal(summary.averageRating, 0);

	svc.moderateReview(TENANT_A, five.id, { status: "approved" });
	svc.moderateReview(TENANT_A, three.id, { status: "approved" });
	const spam = svc.createReview(TENANT_A, {
		productId: "prod-1",
		customerKey: "cust-3",
		customerName: "Spam",
		rating: 1,
		title: "Spam",
		body: "Buy followers",
	});
	svc.moderateReview(TENANT_A, spam.id, { status: "rejected" });

	summary = svc.productRatingSummary(TENANT_A, "prod-1");
	assert.equal(summary.totalReviews, 2);
	assert.equal(summary.averageRating, 4);
	assert.equal(summary.distribution["5"], 1);
	assert.equal(summary.distribution["3"], 1);
	assert.equal(summary.distribution["1"], 0);
	assert.equal(summary.verifiedCount, 1);

	const replied = svc.replyToReview(TENANT_A, three.id, {
		reply: "Thank you, we will improve packaging.",
	});
	assert.equal(replied.shopReply, "Thank you, we will improve packaging.");
	assert.ok(replied.shopRepliedAt !== null);

	// Verified badge without an order is rejected; rating range enforced.
	assert.throws(
		() =>
			svc.createReview(TENANT_A, {
				productId: "prod-1",
				customerKey: "cust-9",
				customerName: "Fake",
				rating: 6,
				title: "x",
				body: "y",
				verifiedPurchase: true,
			}),
		(error: unknown) => {
			const fields = (error as { fields?: unknown[] }).fields;
			return Array.isArray(fields) && fields.length >= 2;
		},
	);

	const dashboard = svc.dashboard(TENANT_A);
	assert.equal(dashboard.pendingReviews, 0);
	assert.equal(dashboard.approvedReviews, 2);
	assert.equal(dashboard.rejectedReviews, 1);
	assert.equal(dashboard.averageRating, 4);
});

test("wishlist add/remove/move-to-cart and compare limit of 4", () => {
	const svc = makeReviews();
	const guest = "guest-token-1";
	const item = svc.addToWishlist(TENANT_A, {
		customerKey: guest,
		productId: "prod-1",
		productName: "Phone",
		priceVnd: 2_990_000,
	});
	// Idempotent add returns the same item.
	const again = svc.addToWishlist(TENANT_A, {
		customerKey: guest,
		productId: "prod-1",
	});
	assert.equal(again.id, item.id);
	svc.addToWishlist(TENANT_A, { customerKey: guest, productId: "prod-2" });
	assert.equal(svc.listWishlist(TENANT_A, guest).length, 2);

	// Move one item to cart: returns the line and removes it.
	const moved = svc.moveWishlistToCart(TENANT_A, {
		customerKey: guest,
		productIds: ["prod-1"],
	});
	assert.deepEqual(moved.lines, [
		{
			productId: "prod-1",
			productName: "Phone",
			priceVnd: 2_990_000,
			quantity: 1,
		},
	]);
	assert.equal(moved.removedFromWishlist, 1);
	assert.equal(svc.listWishlist(TENANT_A, guest).length, 1);
	svc.removeFromWishlist(TENANT_A, {
		customerKey: guest,
		productId: "prod-2",
	});
	assert.equal(svc.listWishlist(TENANT_A, guest).length, 0);
	throwsCode(
		() =>
			svc.removeFromWishlist(TENANT_A, {
				customerKey: guest,
				productId: "prod-2",
			}),
		"WISHLIST_ITEM_NOT_FOUND",
	);

	for (const productId of ["p1", "p2", "p3", "p4"])
		svc.addToCompare(TENANT_A, { customerKey: guest, productId });
	assert.equal(svc.listCompare(TENANT_A, guest).length, 4);
	// Re-adding an existing product is fine; a 5th distinct one is not.
	svc.addToCompare(TENANT_A, { customerKey: guest, productId: "p1" });
	throwsCode(
		() =>
			svc.addToCompare(TENANT_A, { customerKey: guest, productId: "p5" }),
		"COMPARE_LIMIT",
	);
	svc.removeFromCompare(TENANT_A, { customerKey: guest, productId: "p4" });
	svc.addToCompare(TENANT_A, { customerKey: guest, productId: "p5" });
	assert.equal(svc.listCompare(TENANT_A, guest).length, 4);
	assert.equal(svc.clearCompare(TENANT_A, guest).removed, 4);
});

// ── tenant isolation ────────────────────────────────────────────────

test("tenant isolation across all three modules", () => {
	const shippingTax = makeShippingTax();
	const zone = shippingTax.createZone(TENANT_A, { name: "A zone" });
	const tax = shippingTax.createTaxClass(TENANT_A, {
		name: "VAT",
		ratePercent: 10,
	});
	throwsCode(
		() => shippingTax.getZone(TENANT_B, zone.id),
		"SHIPPING_ZONE_NOT_FOUND",
	);
	throwsCode(
		() => shippingTax.getTaxClass(TENANT_B, tax.id),
		"TAX_CLASS_NOT_FOUND",
	);
	assert.equal(shippingTax.listZones(TENANT_B).length, 0);
	assert.equal(
		shippingTax.quoteShipping(TENANT_B, { subtotalVnd: 100_000 }).options
			.length,
		0,
	);

	const promotions = makePromotions();
	const coupon = promotions.createCoupon(TENANT_A, {
		code: "ONLYA",
		discountType: "fixed",
		discountValue: 10_000,
	});
	const sale = promotions.createFlashSale(TENANT_A, {
		productId: "prod-1",
		salePriceVnd: 100_000,
		quantityLimit: 1,
	});
	throwsCode(
		() => promotions.getCoupon(TENANT_B, coupon.id),
		"COUPON_NOT_FOUND",
	);
	throwsCode(
		() =>
			promotions.validateCoupon(TENANT_B, {
				code: "ONLYA",
				subtotalVnd: 500_000,
			}),
		"COUPON_NOT_FOUND",
	);
	throwsCode(
		() =>
			promotions.claimFlashSale(TENANT_B, sale.id, {
				orderId: "o",
				quantity: 1,
			}),
		"FLASH_SALE_NOT_FOUND",
	);
	// Same code in another org is a different coupon.
	promotions.createCoupon(TENANT_B, {
		code: "ONLYA",
		discountType: "fixed",
		discountValue: 5_000,
	});

	const reviews = makeReviews();
	const review = reviews.createReview(TENANT_A, {
		productId: "prod-1",
		customerKey: "cust-1",
		customerName: "An",
		rating: 5,
		title: "Great",
		body: "Good",
	});
	reviews.moderateReview(TENANT_A, review.id, { status: "approved" });
	reviews.addToWishlist(TENANT_A, {
		customerKey: "cust-1",
		productId: "prod-1",
	});
	throwsCode(
		() => reviews.getReview(TENANT_B, review.id),
		"REVIEW_NOT_FOUND",
	);
	assert.equal(
		reviews.productRatingSummary(TENANT_B, "prod-1").totalReviews,
		0,
	);
	assert.equal(reviews.listWishlist(TENANT_B, "cust-1").length, 0);
	assert.equal(reviews.dashboard(TENANT_B).reviews, 0);
});
