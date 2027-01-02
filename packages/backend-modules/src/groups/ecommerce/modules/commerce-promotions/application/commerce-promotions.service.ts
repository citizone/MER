import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertBoolean,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
	normalizeSearchText,
	percentOf,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	DISCOUNT_TYPES,
	PROMOTION_KINDS,
	type Coupon,
	type CouponRedeemResult,
	type CouponUnredeemResult,
	type CouponValidation,
	type DiscountType,
	type FlashSale,
	type FlashSaleClaimResult,
	type Promotion,
	type PromotionEvaluation,
	type PromotionKind,
	type PromotionScope,
	type PromotionsDashboard,
} from "../domain/commerce-promotions";
import type { CommercePromotionsStore } from "./commerce-promotions-store";

export interface CommercePromotionsServiceDeps {
	audit?: AuditStore;
	/** Clock seam for deterministic tests. */
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface CouponInput {
	code: string;
	name?: string | null;
	discountType: DiscountType;
	discountValue: number;
	minSubtotalVnd?: number;
	maxDiscountVnd?: number | null;
	usageLimit?: number | null;
	perCustomerLimit?: number | null;
	startsAt?: number | null;
	endsAt?: number | null;
	active?: boolean;
}

export interface PromotionInput {
	name: string;
	kind: PromotionKind;
	value?: number;
	minSubtotalVnd?: number;
	maxDiscountVnd?: number | null;
	startsAt?: number | null;
	endsAt?: number | null;
	active?: boolean;
	sortOrder?: number;
	scope?: PromotionScope;
}

export interface FlashSaleInput {
	productId: string;
	productName?: string | null;
	variantSku?: string | null;
	salePriceVnd: number;
	originalPriceVnd?: number | null;
	quantityLimit: number;
	startsAt?: number | null;
	endsAt?: number | null;
	active?: boolean;
}

export interface ValidateCouponInput {
	code: string;
	subtotalVnd: number;
	customerKey?: string;
}

export interface RedeemCouponInput {
	code: string;
	orderId: string;
	customerKey: string;
	subtotalVnd: number;
}

export interface ClaimFlashSaleInput {
	orderId: string;
	quantity: number;
}

const MAX_MONEY_VND = 1_000_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const COUPON_CODE_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,63}$/;

function tenantKey(tenantId: string): string {
	return assertNonEmptyString(tenantId, "orgId").toLowerCase();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function moneyField(
	v: FieldValidator,
	value: unknown,
	field: string,
): number | null {
	if (value === undefined || value === null) return null;
	let parsed: number | null = null;
	v.check(() => {
		parsed = assertNumber(value, field, {
			min: 0,
			max: MAX_MONEY_VND,
			integer: true,
		});
	});
	return parsed;
}

function countField(
	v: FieldValidator,
	value: unknown,
	field: string,
): number | null {
	if (value === undefined || value === null) return null;
	let parsed: number | null = null;
	v.check(() => {
		parsed = assertNumber(value, field, {
			min: 1,
			max: 1_000_000_000,
			integer: true,
		});
	});
	return parsed;
}

function timestampField(
	v: FieldValidator,
	value: unknown,
	field: string,
): number | null {
	if (value === undefined || value === null) return null;
	let parsed: number | null = null;
	v.check(() => {
		parsed = assertNumber(value, field, {
			min: 0,
			max: 253_402_300_799_999,
			integer: true,
		});
	});
	return parsed;
}

function windowFields(
	v: FieldValidator,
	source: Record<string, unknown>,
): { startsAt: number | null; endsAt: number | null } {
	const startsAt = timestampField(v, source.startsAt, "startsAt");
	const endsAt = timestampField(v, source.endsAt, "endsAt");
	if (startsAt !== null && endsAt !== null && endsAt <= startsAt)
		v.add("endsAt", "OUT_OF_RANGE", "endsAt must be after startsAt");
	return { startsAt, endsAt };
}

function activeField(v: FieldValidator, value: unknown): boolean {
	if (value === undefined) return true;
	let parsed = true;
	v.check(() => {
		parsed = assertBoolean(value, "active");
	});
	return parsed;
}

function optionalName(
	v: FieldValidator,
	value: unknown,
	field: string,
): string | null {
	if (value === undefined || value === null) return null;
	let parsed: string | null = null;
	v.check(() => {
		parsed = assertString(value, field, { maxLength: 200 });
	});
	return parsed;
}

/** Enum field collected through the validator; returns the fallback on error. */
function enumField<T extends string>(
	v: FieldValidator,
	value: unknown,
	field: string,
	allowed: readonly T[],
	fallback: T,
): T {
	let parsed: T = fallback;
	v.check(() => {
		parsed = assertEnum(value, field, allowed);
	});
	return parsed;
}

function discountAmount(
	type: DiscountType,
	value: number,
	subtotalVnd: number,
	maxDiscountVnd: number | null,
): number {
	const raw =
		type === "percent" ? percentOf(subtotalVnd, value) : value;
	const capped =
		maxDiscountVnd !== null ? Math.min(raw, maxDiscountVnd) : raw;
	return Math.max(0, Math.min(capped, subtotalVnd));
}

function inWindow(
	record: { startsAt: number | null; endsAt: number | null },
	now: number,
): boolean {
	if (record.startsAt !== null && now < record.startsAt) return false;
	if (record.endsAt !== null && now > record.endsAt) return false;
	return true;
}

/**
 * Commerce promotions service: coupon CRUD + checkout validation and
 * idempotent redemption, automatic promotions evaluated against a
 * subtotal, and flash sales with oversell-proof idempotent claims.
 * Writes are validated as a whole, tenant-scoped and audited.
 */

const PROMOTION_SCOPE_TYPES = ["all", "product", "category", "brand", "variant"] as const;

function parsePromotionScope(
	v: FieldValidator,
	value: unknown,
): PromotionScope {
	if (value === undefined || value === null) return { type: "all", refs: [] };
	if (!isRecord(value)) {
		v.add("scope", "INVALID", "scope must be an object");
		return { type: "all", refs: [] };
	}
	const type = PROMOTION_SCOPE_TYPES.includes(
		value.type as (typeof PROMOTION_SCOPE_TYPES)[number],
	)
		? (value.type as PromotionScope["type"])
		: "all";
	if (value.type !== undefined && type === "all" && value.type !== "all") {
		v.add("scope.type", "INVALID_ENUM", "scope.type must be all|product|category|brand|variant");
	}
	const refsRaw = Array.isArray(value.refs) ? value.refs : [];
	const refs = [
		...new Set(
			refsRaw
				.filter((ref): ref is string => typeof ref === "string")
				.map((ref) => ref.trim())
				.filter(Boolean),
		),
	].slice(0, 200);
	if (type !== "all" && refs.length === 0) {
		v.add("scope.refs", "REQUIRED", "scope.refs is required for scoped promotions");
	}
	return { type, refs };
}

/** Does a scoped promotion apply to these cart lines? */
export function promotionScopeMatches(
	scope: PromotionScope | undefined,
	items: { productId?: string; categorySlug?: string; brandSlug?: string; variantSku?: string }[],
): boolean {
	if (!scope || scope.type === "all") return true;
	const refs = new Set(scope.refs.map((ref) => ref.toLowerCase()));
	return items.some((item) => {
		const candidate =
			scope.type === "product"
				? item.productId
				: scope.type === "category"
					? item.categorySlug
					: scope.type === "brand"
						? item.brandSlug
						: item.variantSku;
		return candidate !== undefined && refs.has(candidate.toLowerCase());
	});
}

export class CommercePromotionsService {
	constructor(
		private readonly store: CommercePromotionsStore,
		private readonly deps: CommercePromotionsServiceDeps = {},
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	// ── Dashboard ─────────────────────────────────────────────────────

	dashboard(tenantId: string): PromotionsDashboard {
		const tenant = tenantKey(tenantId);
		const now = this.now();
		const coupons = this.store.listCoupons(tenant);
		const redemptions = this.store.listRedemptions(tenant);
		const promotions = this.store.listPromotions(tenant);
		const flashSales = this.store.listFlashSales(tenant);
		const activeFlashSales = flashSales.filter(
			(sale) => sale.active && inWindow(sale, now),
		);
		return {
			coupons: coupons.length,
			activeCoupons: coupons.filter(
				(coupon) => coupon.active && inWindow(coupon, now),
			).length,
			redemptions: redemptions.length,
			totalDiscountVnd: redemptions.reduce(
				(sum, redemption) => sum + redemption.discountVnd,
				0,
			),
			promotions: promotions.length,
			activePromotions: promotions.filter(
				(promotion) => promotion.active && inWindow(promotion, now),
			).length,
			flashSales: flashSales.length,
			activeFlashSales: activeFlashSales.length,
			flashSaleUnitsRemaining: activeFlashSales.reduce(
				(sum, sale) =>
					sum + Math.max(0, sale.quantityLimit - sale.soldCount),
				0,
			),
			flashSalesEndingSoon: activeFlashSales.filter(
				(sale) => sale.endsAt !== null && sale.endsAt - now <= DAY_MS,
			).length,
		};
	}

	// ── Coupons ───────────────────────────────────────────────────────

	createCoupon(
		tenantId: string,
		input: CouponInput,
		options: CallOptions = {},
	): Coupon {
		const tenant = tenantKey(tenantId);
		const parsed = this.parseCouponInput(input);
		this.assertCodeFree(tenant, parsed.code);
		const now = this.now();
		const coupon: Coupon = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			usedCount: 0,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCoupon(coupon);
		this.audit(
			options,
			tenant,
			"commerce-promotions.coupon-created",
			"coupon",
			coupon.id,
			this.couponSnapshot(coupon),
		);
		return coupon;
	}

	listCoupons(tenantId: string, query: { search?: string } = {}): Coupon[] {
		const tenant = tenantKey(tenantId);
		const search = normalizeSearchText(query.search ?? "");
		return this.store
			.listCoupons(tenant)
			.filter(
				(coupon) =>
					!search ||
					normalizeSearchText(coupon.code).includes(search) ||
					normalizeSearchText(coupon.name ?? "").includes(search),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getCoupon(tenantId: string, couponId: string): Coupon {
		const coupon = this.store.getCoupon(tenantKey(tenantId), couponId);
		if (!coupon)
			throw new ApiError("COUPON_NOT_FOUND", "Coupon not found", 404);
		return coupon;
	}

	updateCoupon(
		tenantId: string,
		couponId: string,
		input: Partial<CouponInput>,
		options: CallOptions = {},
	): Coupon {
		const tenant = tenantKey(tenantId);
		const existing = this.getCoupon(tenant, couponId);
		const parsed = this.parseCouponInput({ ...existing, ...input });
		if (
			parsed.usageLimit !== null &&
			parsed.usageLimit < existing.usedCount
		)
			throw new ApiError(
				"COUPON_LIMIT_BELOW_USED",
				"usageLimit cannot be below the already redeemed count",
				422,
				{ usedCount: existing.usedCount },
			);
		if (parsed.code !== existing.code)
			this.assertCodeFree(tenant, parsed.code, couponId);
		const coupon: Coupon = {
			...existing,
			...parsed,
			updatedAt: this.now(),
		};
		this.store.updateCoupon(coupon);
		this.audit(
			options,
			tenant,
			"commerce-promotions.coupon-updated",
			"coupon",
			coupon.id,
			this.couponSnapshot(coupon),
			this.couponSnapshot(existing),
		);
		return coupon;
	}

	deleteCoupon(
		tenantId: string,
		couponId: string,
		options: CallOptions = {},
	): { id: string; deleted: true } {
		const tenant = tenantKey(tenantId);
		const existing = this.getCoupon(tenant, couponId);
		const redeemed = this.store
			.listRedemptions(tenant)
			.some((redemption) => redemption.couponId === couponId);
		if (redeemed)
			throw new ApiError(
				"COUPON_IN_USE",
				"Coupon has redemptions; deactivate it instead of deleting",
				409,
			);
		this.store.removeCoupon(tenant, couponId);
		this.audit(
			options,
			tenant,
			"commerce-promotions.coupon-deleted",
			"coupon",
			couponId,
			{ code: existing.code, deleted: true },
			this.couponSnapshot(existing),
		);
		return { id: couponId, deleted: true };
	}

	private assertCodeFree(
		tenant: string,
		code: string,
		exceptCouponId?: string,
	): void {
		const duplicate = this.store
			.listCoupons(tenant)
			.some(
				(coupon) =>
					coupon.code === code && coupon.id !== exceptCouponId,
			);
		if (duplicate)
			throw new ApiError(
				"COUPON_CODE_TAKEN",
				`Coupon code ${code} already exists`,
				409,
				{ code },
			);
	}

	private parseCouponInput(
		input: CouponInput,
	): Omit<
		Coupon,
		"id" | "tenantId" | "usedCount" | "createdAt" | "updatedAt"
	> {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let code = "";
		v.check(() => {
			code = assertString(source.code, "code", { maxLength: 64 })
				.trim()
				.toUpperCase();
			if (!COUPON_CODE_PATTERN.test(code))
				v.add(
					"code",
					"INVALID_FORMAT",
					"code must be 2-64 characters of A-Z, 0-9, dot, underscore or hyphen",
				);
		});
		const name = optionalName(v, source.name, "name");
		let discountType: DiscountType = "percent";
		v.check(() => {
			discountType = assertEnum(
				source.discountType,
				"discountType",
				DISCOUNT_TYPES,
			);
		});
		let discountValue = 0;
		v.check(() => {
			discountValue = assertNumber(
				source.discountValue,
				"discountValue",
				{
					min: 1,
					max: discountType === "percent" ? 100 : MAX_MONEY_VND,
					integer: true,
				},
			);
		});
		const minSubtotalVnd =
			moneyField(v, source.minSubtotalVnd, "minSubtotalVnd") ?? 0;
		const maxDiscountVnd = moneyField(
			v,
			source.maxDiscountVnd,
			"maxDiscountVnd",
		);
		const usageLimit = countField(v, source.usageLimit, "usageLimit");
		const perCustomerLimit = countField(
			v,
			source.perCustomerLimit,
			"perCustomerLimit",
		);
		const { startsAt, endsAt } = windowFields(v, source);
		const active = activeField(v, source.active);
		v.throwIfInvalid();
		return {
			code,
			name,
			discountType,
			discountValue,
			minSubtotalVnd,
			maxDiscountVnd,
			usageLimit,
			perCustomerLimit,
			startsAt,
			endsAt,
			active,
		};
	}

	/**
	 * Checkout check: returns the discount when the coupon applies, or
	 * throws a stable machine-readable error explaining why not.
	 */
	validateCoupon(
		tenantId: string,
		input: ValidateCouponInput,
	): CouponValidation {
		const tenant = tenantKey(tenantId);
		const { code, subtotalVnd, customerKey } = this.parseValidateInput(
			input,
			false,
		);
		const coupon = this.findCouponByCode(tenant, code);
		const discountVnd = this.assertCouponApplicable(
			tenant,
			coupon,
			subtotalVnd,
			customerKey,
		);
		return {
			valid: true,
			couponId: coupon.id,
			code: coupon.code,
			discountType: coupon.discountType,
			subtotalVnd,
			discountVnd,
			totalAfterDiscountVnd: subtotalVnd - discountVnd,
		};
	}

	/**
	 * Records a redemption when the order is placed. Idempotent per
	 * (coupon, orderId): a retried checkout returns the original
	 * redemption without consuming another usage slot.
	 */
	redeemCoupon(
		tenantId: string,
		input: RedeemCouponInput,
		options: CallOptions = {},
	): CouponRedeemResult {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let orderId = "";
		v.check(() => {
			orderId = assertString(source.orderId, "orderId", {
				maxLength: 128,
			});
		});
		v.throwIfInvalid();
		const { code, subtotalVnd, customerKey } = this.parseValidateInput(
			input,
			true,
		);
		const coupon = this.findCouponByCode(tenant, code);
		const existing = this.store
			.listRedemptions(tenant)
			.find(
				(redemption) =>
					redemption.couponId === coupon.id &&
					redemption.orderId === orderId,
			);
		if (existing) return { redemption: existing, alreadyRedeemed: true };
		const discountVnd = this.assertCouponApplicable(
			tenant,
			coupon,
			subtotalVnd,
			customerKey,
		);
		const redemption = {
			id: randomUUID(),
			tenantId: tenant,
			couponId: coupon.id,
			code: coupon.code,
			orderId,
			customerKey: customerKey ?? "",
			subtotalVnd,
			discountVnd,
			createdAt: this.now(),
		};
		this.store.insertRedemption(redemption);
		this.store.updateCoupon({
			...coupon,
			usedCount: coupon.usedCount + 1,
			updatedAt: this.now(),
		});
		this.audit(
			options,
			tenant,
			"commerce-promotions.coupon-redeemed",
			"coupon",
			coupon.id,
			{
				...this.couponSnapshot(coupon),
				usedCount: coupon.usedCount + 1,
				orderId,
				discountVnd,
			},
			this.couponSnapshot(coupon),
		);
		return { redemption, alreadyRedeemed: false };
	}

	/**
	 * Coupon un-redeem: give the usage slot(s) back when the order
	 * that redeemed the coupon is cancelled/returned or its checkout
	 * rolls back. Idempotent per orderId — a second call removes
	 * nothing and never drives usedCount below zero, so cancel +
	 * rollback + retry can all call it safely. The redemption row is
	 * removed (the audit trail keeps the redeem/un-redeem pair), so
	 * per-customer and total usage limits count live orders only.
	 */
	unredeemCouponForOrder(
		tenantId: string,
		orderId: string,
		options: CallOptions = {},
	): CouponUnredeemResult {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let parsedOrderId = "";
		v.check(() => {
			parsedOrderId = assertString(orderId, "orderId", {
				maxLength: 128,
			});
		});
		v.throwIfInvalid();
		const redemptions = this.store
			.listRedemptions(tenant)
			.filter((redemption) => redemption.orderId === parsedOrderId);
		for (const redemption of redemptions) {
			if (!this.store.removeRedemption(tenant, redemption.id)) continue;
			const coupon = this.store.getCoupon(tenant, redemption.couponId);
			if (coupon) {
				const usedCount = Math.max(0, coupon.usedCount - 1);
				this.store.updateCoupon({
					...coupon,
					usedCount,
					updatedAt: this.now(),
				});
				this.audit(
					options,
					tenant,
					"commerce-promotions.coupon-unredeemed",
					"coupon",
					coupon.id,
					{
						...this.couponSnapshot(coupon),
						usedCount,
						orderId: parsedOrderId,
						discountVnd: redemption.discountVnd,
					},
					this.couponSnapshot(coupon),
				);
			}
		}
		return { removed: redemptions.length, redemptions };
	}

	listRedemptions(tenantId: string, couponId?: string) {
		const tenant = tenantKey(tenantId);
		return this.store
			.listRedemptions(tenant)
			.filter(
				(redemption) => !couponId || redemption.couponId === couponId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	private parseValidateInput(
		input: ValidateCouponInput,
		customerRequired: boolean,
	): { code: string; subtotalVnd: number; customerKey: string | null } {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let code = "";
		let subtotalVnd = 0;
		let customerKey: string | null = null;
		v.check(() => {
			code = assertString(source.code, "code", { maxLength: 64 })
				.trim()
				.toUpperCase();
		});
		v.check(() => {
			subtotalVnd = assertNumber(source.subtotalVnd, "subtotalVnd", {
				min: 0,
				max: MAX_MONEY_VND,
				integer: true,
			});
		});
		if (source.customerKey !== undefined && source.customerKey !== null)
			v.check(() => {
				customerKey = assertString(source.customerKey, "customerKey", {
					maxLength: 128,
				});
			});
		else if (customerRequired)
			v.add("customerKey", "REQUIRED", "customerKey is required");
		v.throwIfInvalid();
		return { code, subtotalVnd, customerKey };
	}

	private findCouponByCode(tenant: string, code: string): Coupon {
		const coupon = this.store
			.listCoupons(tenant)
			.find((entry) => entry.code === code);
		if (!coupon)
			throw new ApiError(
				"COUPON_NOT_FOUND",
				"Coupon code not found",
				404,
				{
					code,
				},
			);
		return coupon;
	}

	private assertCouponApplicable(
		tenant: string,
		coupon: Coupon,
		subtotalVnd: number,
		customerKey: string | null,
	): number {
		const now = this.now();
		if (!coupon.active)
			throw new ApiError("COUPON_INACTIVE", "Coupon is inactive", 422, {
				code: coupon.code,
			});
		if (coupon.startsAt !== null && now < coupon.startsAt)
			throw new ApiError(
				"COUPON_NOT_STARTED",
				"Coupon is not active yet",
				422,
				{ code: coupon.code, startsAt: coupon.startsAt },
			);
		if (coupon.endsAt !== null && now > coupon.endsAt)
			throw new ApiError("COUPON_EXPIRED", "Coupon has expired", 422, {
				code: coupon.code,
				endsAt: coupon.endsAt,
			});
		if (subtotalVnd < coupon.minSubtotalVnd)
			throw new ApiError(
				"COUPON_MIN_SUBTOTAL",
				"Order subtotal is below the coupon minimum",
				422,
				{
					code: coupon.code,
					minSubtotalVnd: coupon.minSubtotalVnd,
					subtotalVnd,
				},
			);
		if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit)
			throw new ApiError(
				"COUPON_USAGE_LIMIT",
				"Coupon usage limit reached",
				422,
				{ code: coupon.code, usageLimit: coupon.usageLimit },
			);
		if (coupon.perCustomerLimit !== null && customerKey) {
			const usedByCustomer = this.store
				.listRedemptions(tenant)
				.filter(
					(redemption) =>
						redemption.couponId === coupon.id &&
						redemption.customerKey === customerKey,
				).length;
			if (usedByCustomer >= coupon.perCustomerLimit)
				throw new ApiError(
					"COUPON_CUSTOMER_LIMIT",
					"Coupon per-customer usage limit reached",
					422,
					{
						code: coupon.code,
						perCustomerLimit: coupon.perCustomerLimit,
					},
				);
		}
		return discountAmount(
			coupon.discountType,
			coupon.discountValue,
			subtotalVnd,
			coupon.maxDiscountVnd,
		);
	}

	// ── Automatic promotions ──────────────────────────────────────────

	createPromotion(
		tenantId: string,
		input: PromotionInput,
		options: CallOptions = {},
	): Promotion {
		const tenant = tenantKey(tenantId);
		const parsed = this.parsePromotionInput(input);
		const now = this.now();
		const promotion: Promotion = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertPromotion(promotion);
		this.audit(
			options,
			tenant,
			"commerce-promotions.promotion-created",
			"promotion",
			promotion.id,
			this.promotionSnapshot(promotion),
		);
		return promotion;
	}

	listPromotions(
		tenantId: string,
		query: { search?: string } = {},
	): Promotion[] {
		const tenant = tenantKey(tenantId);
		const search = normalizeSearchText(query.search ?? "");
		return this.store
			.listPromotions(tenant)
			.filter(
				(promotion) =>
					!search ||
					normalizeSearchText(promotion.name).includes(search),
			)
			.sort(
				(a, b) =>
					a.sortOrder - b.sortOrder || b.createdAt - a.createdAt,
			);
	}

	getPromotion(tenantId: string, promotionId: string): Promotion {
		const promotion = this.store.getPromotion(
			tenantKey(tenantId),
			promotionId,
		);
		if (!promotion)
			throw new ApiError(
				"PROMOTION_NOT_FOUND",
				"Promotion not found",
				404,
			);
		return promotion;
	}

	updatePromotion(
		tenantId: string,
		promotionId: string,
		input: Partial<PromotionInput>,
		options: CallOptions = {},
	): Promotion {
		const tenant = tenantKey(tenantId);
		const existing = this.getPromotion(tenant, promotionId);
		const parsed = this.parsePromotionInput({ ...existing, ...input });
		const promotion: Promotion = {
			...existing,
			...parsed,
			updatedAt: this.now(),
		};
		this.store.updatePromotion(promotion);
		this.audit(
			options,
			tenant,
			"commerce-promotions.promotion-updated",
			"promotion",
			promotion.id,
			this.promotionSnapshot(promotion),
			this.promotionSnapshot(existing),
		);
		return promotion;
	}

	deletePromotion(
		tenantId: string,
		promotionId: string,
		options: CallOptions = {},
	): { id: string; deleted: true } {
		const tenant = tenantKey(tenantId);
		const existing = this.getPromotion(tenant, promotionId);
		this.store.removePromotion(tenant, promotionId);
		this.audit(
			options,
			tenant,
			"commerce-promotions.promotion-deleted",
			"promotion",
			promotionId,
			{ name: existing.name, deleted: true },
			this.promotionSnapshot(existing),
		);
		return { id: promotionId, deleted: true };
	}

	private parsePromotionInput(
		input: PromotionInput,
	): Omit<Promotion, "id" | "tenantId" | "createdAt" | "updatedAt"> {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let name = "";
		v.check(() => {
			name = assertString(source.name, "name", { maxLength: 200 });
		});
		const kind = enumField(
			v,
			source.kind,
			"kind",
			PROMOTION_KINDS,
			"percent",
		);
		let value = 0;
		if (kind !== "free-shipping")
			v.check(() => {
				value = assertNumber(source.value, "value", {
					min: 1,
					max: kind === "percent" ? 100 : MAX_MONEY_VND,
					integer: true,
				});
			});
		const minSubtotalVnd =
			moneyField(v, source.minSubtotalVnd, "minSubtotalVnd") ?? 0;
		const maxDiscountVnd = moneyField(
			v,
			source.maxDiscountVnd,
			"maxDiscountVnd",
		);
		const { startsAt, endsAt } = windowFields(v, source);
		const active = activeField(v, source.active);
		let sortOrder = 0;
		if (source.sortOrder !== undefined)
			v.check(() => {
				sortOrder = assertNumber(source.sortOrder, "sortOrder", {
					min: -100_000,
					max: 100_000,
					integer: true,
				});
			});
		const scope = parsePromotionScope(v, source.scope);
		v.throwIfInvalid();
		return {
			name,
			kind,
			value,
			minSubtotalVnd,
			maxDiscountVnd,
			startsAt,
			endsAt,
			active,
			sortOrder,
			scope,
		};
	}

	/** Automatic promotions that apply to this subtotal right now. */
	evaluatePromotions(
		tenantId: string,
		input: {
			subtotalVnd: number;
			items?: {
				productId?: string;
				categorySlug?: string;
				brandSlug?: string;
				variantSku?: string;
			}[];
		},
	): PromotionEvaluation {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let subtotalVnd = 0;
		v.check(() => {
			subtotalVnd = assertNumber(source.subtotalVnd, "subtotalVnd", {
				min: 0,
				max: MAX_MONEY_VND,
				integer: true,
			});
		});
		v.throwIfInvalid();
		const now = this.now();
		const applicable = this.store
			.listPromotions(tenant)
			.filter(
				(promotion) =>
					promotion.active &&
					inWindow(promotion, now) &&
					subtotalVnd >= promotion.minSubtotalVnd &&
					promotionScopeMatches(
						promotion.scope,
						Array.isArray(source.items) ? (source.items as never[]) : [],
					),
			)
			.map((promotion) => ({
				promotionId: promotion.id,
				name: promotion.name,
				kind: promotion.kind,
				discountVnd:
					promotion.kind === "free-shipping"
						? 0
						: discountAmount(
								promotion.kind,
								promotion.value,
								subtotalVnd,
								promotion.maxDiscountVnd,
							),
				freeShipping: promotion.kind === "free-shipping",
			}))
			.sort((a, b) => b.discountVnd - a.discountVnd);
		return {
			subtotalVnd,
			applicable,
			bestDiscountVnd: applicable[0]?.discountVnd ?? 0,
			freeShipping: applicable.some((entry) => entry.freeShipping),
		};
	}

	// ── Flash sales ───────────────────────────────────────────────────

	createFlashSale(
		tenantId: string,
		input: FlashSaleInput,
		options: CallOptions = {},
	): FlashSale {
		const tenant = tenantKey(tenantId);
		const parsed = this.parseFlashSaleInput(input);
		const now = this.now();
		const flashSale: FlashSale = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			soldCount: 0,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertFlashSale(flashSale);
		this.audit(
			options,
			tenant,
			"commerce-promotions.flash-sale-created",
			"flash-sale",
			flashSale.id,
			this.flashSaleSnapshot(flashSale),
		);
		return flashSale;
	}

	listFlashSales(
		tenantId: string,
		query: { search?: string; productId?: string } = {},
	): FlashSale[] {
		const tenant = tenantKey(tenantId);
		const search = normalizeSearchText(query.search ?? "");
		return this.store
			.listFlashSales(tenant)
			.filter(
				(sale) =>
					!query.productId || sale.productId === query.productId,
			)
			.filter(
				(sale) =>
					!search ||
					normalizeSearchText(sale.productName ?? "").includes(
						search,
					) ||
					normalizeSearchText(sale.productId).includes(search),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getFlashSale(tenantId: string, flashSaleId: string): FlashSale {
		const flashSale = this.store.getFlashSale(
			tenantKey(tenantId),
			flashSaleId,
		);
		if (!flashSale)
			throw new ApiError(
				"FLASH_SALE_NOT_FOUND",
				"Flash sale not found",
				404,
			);
		return flashSale;
	}

	updateFlashSale(
		tenantId: string,
		flashSaleId: string,
		input: Partial<FlashSaleInput>,
		options: CallOptions = {},
	): FlashSale {
		const tenant = tenantKey(tenantId);
		const existing = this.getFlashSale(tenant, flashSaleId);
		const parsed = this.parseFlashSaleInput({ ...existing, ...input });
		if (parsed.quantityLimit < existing.soldCount)
			throw new ApiError(
				"FLASH_SALE_LIMIT_BELOW_SOLD",
				"quantityLimit cannot be below the already sold quantity",
				422,
				{ soldCount: existing.soldCount },
			);
		const flashSale: FlashSale = {
			...existing,
			...parsed,
			updatedAt: this.now(),
		};
		this.store.updateFlashSale(flashSale);
		this.audit(
			options,
			tenant,
			"commerce-promotions.flash-sale-updated",
			"flash-sale",
			flashSale.id,
			this.flashSaleSnapshot(flashSale),
			this.flashSaleSnapshot(existing),
		);
		return flashSale;
	}

	deleteFlashSale(
		tenantId: string,
		flashSaleId: string,
		options: CallOptions = {},
	): { id: string; deleted: true } {
		const tenant = tenantKey(tenantId);
		const existing = this.getFlashSale(tenant, flashSaleId);
		const claimed = this.store
			.listClaims(tenant)
			.some((claim) => claim.flashSaleId === flashSaleId);
		if (claimed)
			throw new ApiError(
				"FLASH_SALE_IN_USE",
				"Flash sale has claims; deactivate it instead of deleting",
				409,
			);
		this.store.removeFlashSale(tenant, flashSaleId);
		this.audit(
			options,
			tenant,
			"commerce-promotions.flash-sale-deleted",
			"flash-sale",
			flashSaleId,
			{ productId: existing.productId, deleted: true },
			this.flashSaleSnapshot(existing),
		);
		return { id: flashSaleId, deleted: true };
	}

	private parseFlashSaleInput(
		input: FlashSaleInput,
	): Omit<
		FlashSale,
		"id" | "tenantId" | "soldCount" | "createdAt" | "updatedAt"
	> {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let productId = "";
		v.check(() => {
			productId = assertString(source.productId, "productId", {
				maxLength: 128,
			});
		});
		const productName = optionalName(v, source.productName, "productName");
		const variantSku = optionalName(v, source.variantSku, "variantSku");
		const salePriceVnd = moneyField(v, source.salePriceVnd, "salePriceVnd");
		if (salePriceVnd === null && source.salePriceVnd === undefined)
			v.add("salePriceVnd", "REQUIRED", "salePriceVnd is required");
		const originalPriceVnd = moneyField(
			v,
			source.originalPriceVnd,
			"originalPriceVnd",
		);
		if (
			salePriceVnd !== null &&
			originalPriceVnd !== null &&
			salePriceVnd > originalPriceVnd
		)
			v.add(
				"salePriceVnd",
				"OUT_OF_RANGE",
				"salePriceVnd must not exceed originalPriceVnd",
			);
		const quantityLimit = countField(
			v,
			source.quantityLimit,
			"quantityLimit",
		);
		if (quantityLimit === null && source.quantityLimit === undefined)
			v.add("quantityLimit", "REQUIRED", "quantityLimit is required");
		const { startsAt, endsAt } = windowFields(v, source);
		const active = activeField(v, source.active);
		v.throwIfInvalid();
		return {
			productId,
			productName,
			variantSku: variantSku ? variantSku.toUpperCase() : null,
			salePriceVnd: salePriceVnd ?? 0,
			originalPriceVnd,
			quantityLimit: quantityLimit ?? 0,
			startsAt,
			endsAt,
			active,
		};
	}

	/**
	 * Claims flash-sale units for an order. Idempotent per
	 * (flashSale, orderId) and oversell-proof: a claim that would push
	 * soldCount past quantityLimit is rejected whole.
	 */
	claimFlashSale(
		tenantId: string,
		flashSaleId: string,
		input: ClaimFlashSaleInput,
		options: CallOptions = {},
	): FlashSaleClaimResult {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let orderId = "";
		let quantity = 0;
		v.check(() => {
			orderId = assertString(source.orderId, "orderId", {
				maxLength: 128,
			});
		});
		v.check(() => {
			quantity = assertNumber(source.quantity, "quantity", {
				min: 1,
				max: 1_000_000,
				integer: true,
			});
		});
		v.throwIfInvalid();
		const flashSale = this.getFlashSale(tenant, flashSaleId);
		const existing = this.store
			.listClaims(tenant)
			.find(
				(claim) =>
					claim.flashSaleId === flashSaleId &&
					claim.orderId === orderId,
			);
		if (existing)
			return {
				claim: existing,
				flashSale,
				remainingQuantity: Math.max(
					0,
					flashSale.quantityLimit - flashSale.soldCount,
				),
				alreadyClaimed: true,
			};
		const now = this.now();
		if (!flashSale.active)
			throw new ApiError(
				"FLASH_SALE_INACTIVE",
				"Flash sale is inactive",
				422,
			);
		if (flashSale.startsAt !== null && now < flashSale.startsAt)
			throw new ApiError(
				"FLASH_SALE_NOT_STARTED",
				"Flash sale has not started yet",
				422,
				{ startsAt: flashSale.startsAt },
			);
		if (flashSale.endsAt !== null && now > flashSale.endsAt)
			throw new ApiError(
				"FLASH_SALE_ENDED",
				"Flash sale has ended",
				422,
				{
					endsAt: flashSale.endsAt,
				},
			);
		const remaining = flashSale.quantityLimit - flashSale.soldCount;
		if (quantity > remaining)
			throw new ApiError(
				"FLASH_SALE_SOLD_OUT",
				"Flash sale quantity limit would be exceeded",
				422,
				{ remainingQuantity: Math.max(0, remaining), quantity },
			);
		const claim = {
			id: randomUUID(),
			tenantId: tenant,
			flashSaleId,
			orderId,
			quantity,
			unitPriceVnd: flashSale.salePriceVnd,
			createdAt: now,
		};
		this.store.insertClaim(claim);
		const updated: FlashSale = {
			...flashSale,
			soldCount: flashSale.soldCount + quantity,
			updatedAt: now,
		};
		this.store.updateFlashSale(updated);
		this.audit(
			options,
			tenant,
			"commerce-promotions.flash-sale-claimed",
			"flash-sale",
			flashSaleId,
			{ ...this.flashSaleSnapshot(updated), orderId, quantity },
			this.flashSaleSnapshot(flashSale),
		);
		return {
			claim,
			flashSale: updated,
			remainingQuantity: updated.quantityLimit - updated.soldCount,
			alreadyClaimed: false,
		};
	}

	/** Releases an order's claim (order cancelled), restoring units. */
	releaseFlashSaleClaim(
		tenantId: string,
		flashSaleId: string,
		input: { orderId: string },
		options: CallOptions = {},
	): { flashSale: FlashSale; releasedQuantity: number } {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let orderId = "";
		v.check(() => {
			orderId = assertString(source.orderId, "orderId", {
				maxLength: 128,
			});
		});
		v.throwIfInvalid();
		const flashSale = this.getFlashSale(tenant, flashSaleId);
		const claim = this.store
			.listClaims(tenant)
			.find(
				(entry) =>
					entry.flashSaleId === flashSaleId &&
					entry.orderId === orderId,
			);
		if (!claim)
			throw new ApiError(
				"FLASH_SALE_CLAIM_NOT_FOUND",
				"No flash sale claim for this order",
				404,
			);
		this.store.removeClaim(tenant, claim.id);
		const updated: FlashSale = {
			...flashSale,
			soldCount: Math.max(0, flashSale.soldCount - claim.quantity),
			updatedAt: this.now(),
		};
		this.store.updateFlashSale(updated);
		this.audit(
			options,
			tenant,
			"commerce-promotions.flash-sale-claim-released",
			"flash-sale",
			flashSaleId,
			{
				...this.flashSaleSnapshot(updated),
				orderId,
				quantity: claim.quantity,
			},
			this.flashSaleSnapshot(flashSale),
		);
		return { flashSale: updated, releasedQuantity: claim.quantity };
	}

	/** Allowlist snapshots for the audit trail (no tenant/timestamps). */
	private couponSnapshot(coupon: Coupon): Record<string, unknown> {
		return {
			code: coupon.code,
			name: coupon.name,
			discountType: coupon.discountType,
			discountValue: coupon.discountValue,
			minSubtotalVnd: coupon.minSubtotalVnd,
			maxDiscountVnd: coupon.maxDiscountVnd,
			usageLimit: coupon.usageLimit,
			perCustomerLimit: coupon.perCustomerLimit,
			usedCount: coupon.usedCount,
			startsAt: coupon.startsAt,
			endsAt: coupon.endsAt,
			active: coupon.active,
		};
	}

	private promotionSnapshot(
		promotion: Promotion,
	): Record<string, unknown> {
		return {
			name: promotion.name,
			kind: promotion.kind,
			value: promotion.value,
			minSubtotalVnd: promotion.minSubtotalVnd,
			maxDiscountVnd: promotion.maxDiscountVnd,
			startsAt: promotion.startsAt,
			endsAt: promotion.endsAt,
			active: promotion.active,
			sortOrder: promotion.sortOrder,
			scope: promotion.scope
				? { type: promotion.scope.type, refs: [...promotion.scope.refs] }
				: null,
		};
	}

	private flashSaleSnapshot(
		flashSale: FlashSale,
	): Record<string, unknown> {
		return {
			productId: flashSale.productId,
			productName: flashSale.productName,
			variantSku: flashSale.variantSku ?? null,
			salePriceVnd: flashSale.salePriceVnd,
			originalPriceVnd: flashSale.originalPriceVnd,
			quantityLimit: flashSale.quantityLimit,
			soldCount: flashSale.soldCount,
			startsAt: flashSale.startsAt,
			endsAt: flashSale.endsAt,
			active: flashSale.active,
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "commerce-promotions",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
