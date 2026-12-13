import type { CheckoutSession } from "../domain/commerce-checkout";

/**
 * Storage contract for checkout sessions. Everything is keyed by
 * tenant first: a session of another tenant is simply not found
 * (404), never leaked across orgs. The in-memory store is registered
 * through registerPersistentStore so sessions survive API restarts
 * via the snapshot registry (mer_store_snapshots).
 */
export interface CommerceCheckoutStore {
	insert(session: CheckoutSession): void;
	update(session: CheckoutSession): void;
	get(tenantId: string, sessionId: string): CheckoutSession | undefined;
	findByIdempotencyKey(
		tenantId: string,
		idempotencyKey: string,
	): CheckoutSession | undefined;
	listByTenant(tenantId: string): CheckoutSession[];
}

function orgKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory CommerceCheckoutStore keyed by tenant. Returns copies. */
export class InMemoryCommerceCheckoutStore implements CommerceCheckoutStore {
	private readonly sessions = new Map<string, Map<string, CheckoutSession>>();

	insert(session: CheckoutSession): void {
		const key = orgKey(session.tenantId);
		const byId = this.sessions.get(key) ?? new Map();
		byId.set(session.id, clone(session));
		this.sessions.set(key, byId);
	}

	update(session: CheckoutSession): void {
		this.insert(session);
	}

	get(tenantId: string, sessionId: string): CheckoutSession | undefined {
		const found = this.sessions.get(orgKey(tenantId))?.get(sessionId);
		return found ? clone(found) : undefined;
	}

	findByIdempotencyKey(
		tenantId: string,
		idempotencyKey: string,
	): CheckoutSession | undefined {
		for (const session of this.sessions.get(orgKey(tenantId))?.values() ??
			[]) {
			if (session.idempotencyKey === idempotencyKey)
				return clone(session);
		}
		return undefined;
	}

	listByTenant(tenantId: string): CheckoutSession[] {
		return [...(this.sessions.get(orgKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}
