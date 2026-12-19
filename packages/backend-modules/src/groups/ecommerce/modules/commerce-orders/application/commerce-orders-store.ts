import type { CommerceOrder } from "../domain/commerce-orders";

/**
 * Storage contract for commerce orders. Everything is keyed by tenant
 * first: an order of another tenant is simply not found (404), never
 * leaked across orgs. The in-memory store is registered through
 * registerPersistentStore so orders survive API restarts via the
 * snapshot registry (mer_store_snapshots).
 */
export interface CommerceOrdersStore {
	/** Monotonic per-tenant sequence for human order codes. */
	nextOrderSeq(tenantId: string): number;
	insert(order: CommerceOrder): void;
	update(order: CommerceOrder): void;
	get(tenantId: string, orderId: string): CommerceOrder | undefined;
	findByCode(tenantId: string, code: string): CommerceOrder | undefined;
	findByIdempotencyKey(
		tenantId: string,
		idempotencyKey: string,
	): CommerceOrder | undefined;
	listByTenant(tenantId: string): CommerceOrder[];
}

function orgKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory CommerceOrdersStore keyed by tenant. Returns copies. */
export class InMemoryCommerceOrdersStore implements CommerceOrdersStore {
	private readonly orders = new Map<string, Map<string, CommerceOrder>>();
	/** Persisted with the snapshot so order codes never repeat. */
	private readonly seqByTenant = new Map<string, number>();

	nextOrderSeq(tenantId: string): number {
		const key = orgKey(tenantId);
		const next = (this.seqByTenant.get(key) ?? 0) + 1;
		this.seqByTenant.set(key, next);
		return next;
	}

	insert(order: CommerceOrder): void {
		const key = orgKey(order.tenantId);
		const byId = this.orders.get(key) ?? new Map();
		byId.set(order.id, clone(order));
		this.orders.set(key, byId);
	}

	update(order: CommerceOrder): void {
		this.insert(order);
	}

	get(tenantId: string, orderId: string): CommerceOrder | undefined {
		const found = this.orders.get(orgKey(tenantId))?.get(orderId);
		return found ? clone(found) : undefined;
	}

	findByCode(tenantId: string, code: string): CommerceOrder | undefined {
		const normalized = code.trim().toUpperCase();
		for (const order of this.orders.get(orgKey(tenantId))?.values() ?? []) {
			if (order.code === normalized) return clone(order);
		}
		return undefined;
	}

	findByIdempotencyKey(
		tenantId: string,
		idempotencyKey: string,
	): CommerceOrder | undefined {
		// Prefer a live order: a checkout rollback cancels its order and
		// a retry with the same key creates a fresh one, which must be
		// the replay target from then on.
		let cancelled: CommerceOrder | undefined;
		for (const order of this.orders.get(orgKey(tenantId))?.values() ?? []) {
			if (order.idempotencyKey !== idempotencyKey) continue;
			if (order.status !== "cancelled") return clone(order);
			cancelled ??= order;
		}
		return cancelled ? clone(cancelled) : undefined;
	}

	listByTenant(tenantId: string): CommerceOrder[] {
		return [...(this.orders.get(orgKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}
