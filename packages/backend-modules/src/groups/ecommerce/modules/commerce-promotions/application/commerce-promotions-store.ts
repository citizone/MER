import type {
	Coupon,
	CouponRedemption,
	FlashSale,
	FlashSaleClaim,
	Promotion,
} from "../domain/commerce-promotions";

/**
 * Storage contract for commerce promotions. Everything is keyed by
 * tenant first: a coupon/promotion/flash sale of another tenant is
 * simply not found (404), never leaked across orgs. The in-memory
 * store is registered through registerPersistentStore so promotions
 * and their usage counters survive API restarts.
 */
export interface CommercePromotionsStore {
	insertCoupon(record: Coupon): void;
	updateCoupon(record: Coupon): void;
	removeCoupon(tenantId: string, id: string): boolean;
	getCoupon(tenantId: string, id: string): Coupon | undefined;
	listCoupons(tenantId: string): Coupon[];
	insertRedemption(record: CouponRedemption): void;
	removeRedemption(tenantId: string, id: string): boolean;
	listRedemptions(tenantId: string): CouponRedemption[];
	insertPromotion(record: Promotion): void;
	updatePromotion(record: Promotion): void;
	removePromotion(tenantId: string, id: string): boolean;
	getPromotion(tenantId: string, id: string): Promotion | undefined;
	listPromotions(tenantId: string): Promotion[];
	insertFlashSale(record: FlashSale): void;
	updateFlashSale(record: FlashSale): void;
	removeFlashSale(tenantId: string, id: string): boolean;
	getFlashSale(tenantId: string, id: string): FlashSale | undefined;
	listFlashSales(tenantId: string): FlashSale[];
	insertClaim(record: FlashSaleClaim): void;
	removeClaim(tenantId: string, id: string): boolean;
	listClaims(tenantId: string): FlashSaleClaim[];
}

function orgKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

class TenantMap<T extends { id: string; tenantId: string }> {
	private readonly byTenant = new Map<string, Map<string, T>>();

	insert(record: T): void {
		const key = orgKey(record.tenantId);
		const byId = this.byTenant.get(key) ?? new Map<string, T>();
		byId.set(record.id, clone(record));
		this.byTenant.set(key, byId);
	}

	remove(tenantId: string, id: string): boolean {
		return this.byTenant.get(orgKey(tenantId))?.delete(id) ?? false;
	}

	get(tenantId: string, id: string): T | undefined {
		const found = this.byTenant.get(orgKey(tenantId))?.get(id);
		return found ? clone(found) : undefined;
	}

	list(tenantId: string): T[] {
		return [...(this.byTenant.get(orgKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}

/** In-memory CommercePromotionsStore keyed by tenant. Returns copies. */
export class InMemoryCommercePromotionsStore implements CommercePromotionsStore {
	private readonly coupons = new TenantMap<Coupon>();
	private readonly redemptions = new TenantMap<CouponRedemption>();
	private readonly promotions = new TenantMap<Promotion>();
	private readonly flashSales = new TenantMap<FlashSale>();
	private readonly claims = new TenantMap<FlashSaleClaim>();

	insertCoupon(record: Coupon): void {
		this.coupons.insert(record);
	}
	updateCoupon(record: Coupon): void {
		this.coupons.insert(record);
	}
	removeCoupon(tenantId: string, id: string): boolean {
		return this.coupons.remove(tenantId, id);
	}
	getCoupon(tenantId: string, id: string): Coupon | undefined {
		return this.coupons.get(tenantId, id);
	}
	listCoupons(tenantId: string): Coupon[] {
		return this.coupons.list(tenantId);
	}
	insertRedemption(record: CouponRedemption): void {
		this.redemptions.insert(record);
	}
	removeRedemption(tenantId: string, id: string): boolean {
		return this.redemptions.remove(tenantId, id);
	}
	listRedemptions(tenantId: string): CouponRedemption[] {
		return this.redemptions.list(tenantId);
	}
	insertPromotion(record: Promotion): void {
		this.promotions.insert(record);
	}
	updatePromotion(record: Promotion): void {
		this.promotions.insert(record);
	}
	removePromotion(tenantId: string, id: string): boolean {
		return this.promotions.remove(tenantId, id);
	}
	getPromotion(tenantId: string, id: string): Promotion | undefined {
		return this.promotions.get(tenantId, id);
	}
	listPromotions(tenantId: string): Promotion[] {
		return this.promotions.list(tenantId);
	}
	insertFlashSale(record: FlashSale): void {
		this.flashSales.insert(record);
	}
	updateFlashSale(record: FlashSale): void {
		this.flashSales.insert(record);
	}
	removeFlashSale(tenantId: string, id: string): boolean {
		return this.flashSales.remove(tenantId, id);
	}
	getFlashSale(tenantId: string, id: string): FlashSale | undefined {
		return this.flashSales.get(tenantId, id);
	}
	listFlashSales(tenantId: string): FlashSale[] {
		return this.flashSales.list(tenantId);
	}
	insertClaim(record: FlashSaleClaim): void {
		this.claims.insert(record);
	}
	removeClaim(tenantId: string, id: string): boolean {
		return this.claims.remove(tenantId, id);
	}
	listClaims(tenantId: string): FlashSaleClaim[] {
		return this.claims.list(tenantId);
	}
}
