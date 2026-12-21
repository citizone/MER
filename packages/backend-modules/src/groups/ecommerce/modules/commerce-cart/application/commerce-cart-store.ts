import type { Cart } from "../domain/commerce-cart";

/**
 * Storage contract for commerce carts. Everything is keyed by tenant
 * first: a cart of another tenant is simply not found (404), never
 * leaked across orgs. The in-memory store is registered through
 * registerPersistentStore so carts survive API restarts via the
 * snapshot registry (mer_store_snapshots).
 */
export interface CommerceCartStore {
	insert(cart: Cart): void;
	update(cart: Cart): void;
	get(tenantId: string, cartId: string): Cart | undefined;
	findByAccessToken(tenantId: string, accessToken: string): Cart | undefined;
	findByRecoveryToken(
		tenantId: string,
		recoveryToken: string,
	): Cart | undefined;
	/** The customer's current active cart, if any (newest activity). */
	findActiveByCustomer(
		tenantId: string,
		customerId: string,
	): Cart | undefined;
	listByTenant(tenantId: string): Cart[];
}

function orgKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory CommerceCartStore keyed by tenant. Returns copies. */
export class InMemoryCommerceCartStore implements CommerceCartStore {
	private readonly carts = new Map<string, Map<string, Cart>>();

	insert(cart: Cart): void {
		const key = orgKey(cart.tenantId);
		const byId = this.carts.get(key) ?? new Map();
		byId.set(cart.id, clone(cart));
		this.carts.set(key, byId);
	}

	update(cart: Cart): void {
		this.insert(cart);
	}

	get(tenantId: string, cartId: string): Cart | undefined {
		const found = this.carts.get(orgKey(tenantId))?.get(cartId);
		return found ? clone(found) : undefined;
	}

	findByAccessToken(tenantId: string, accessToken: string): Cart | undefined {
		for (const cart of this.carts.get(orgKey(tenantId))?.values() ?? []) {
			if (cart.accessToken === accessToken) return clone(cart);
		}
		return undefined;
	}

	findByRecoveryToken(
		tenantId: string,
		recoveryToken: string,
	): Cart | undefined {
		for (const cart of this.carts.get(orgKey(tenantId))?.values() ?? []) {
			if (cart.recoveryToken && cart.recoveryToken === recoveryToken) {
				return clone(cart);
			}
		}
		return undefined;
	}

	findActiveByCustomer(
		tenantId: string,
		customerId: string,
	): Cart | undefined {
		let best: Cart | undefined;
		for (const cart of this.carts.get(orgKey(tenantId))?.values() ?? []) {
			if (cart.customerId === customerId && cart.status === "active") {
				if (!best || cart.lastActivityAt > best.lastActivityAt)
					best = cart;
			}
		}
		return best ? clone(best) : undefined;
	}

	listByTenant(tenantId: string): Cart[] {
		return [...(this.carts.get(orgKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}
