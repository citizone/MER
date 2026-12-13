import type { CommerceTransaction } from "../domain/commerce-transactions";

/**
 * Storage contract for commerce transactions. Everything is keyed by
 * tenant first: a transaction of another tenant is simply not found
 * (404), never leaked across orgs. The in-memory store is registered
 * through registerPersistentStore so the ledger survives API restarts
 * via the snapshot registry (mer_store_snapshots).
 */
export interface CommerceTransactionsStore {
	insert(transaction: CommerceTransaction): void;
	update(transaction: CommerceTransaction): void;
	get(
		tenantId: string,
		transactionId: string,
	): CommerceTransaction | undefined;
	findByIdempotencyKey(
		tenantId: string,
		idempotencyKey: string,
	): CommerceTransaction | undefined;
	listByTenant(tenantId: string): CommerceTransaction[];
	listByOrder(tenantId: string, orderId: string): CommerceTransaction[];
}

function orgKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory CommerceTransactionsStore keyed by tenant. Returns copies. */
export class InMemoryCommerceTransactionsStore implements CommerceTransactionsStore {
	private readonly transactions = new Map<
		string,
		Map<string, CommerceTransaction>
	>();

	insert(transaction: CommerceTransaction): void {
		const key = orgKey(transaction.tenantId);
		const byId = this.transactions.get(key) ?? new Map();
		byId.set(transaction.id, clone(transaction));
		this.transactions.set(key, byId);
	}

	update(transaction: CommerceTransaction): void {
		this.insert(transaction);
	}

	get(
		tenantId: string,
		transactionId: string,
	): CommerceTransaction | undefined {
		const found = this.transactions
			.get(orgKey(tenantId))
			?.get(transactionId);
		return found ? clone(found) : undefined;
	}

	findByIdempotencyKey(
		tenantId: string,
		idempotencyKey: string,
	): CommerceTransaction | undefined {
		for (const transaction of this.transactions
			.get(orgKey(tenantId))
			?.values() ?? []) {
			if (transaction.idempotencyKey === idempotencyKey) {
				return clone(transaction);
			}
		}
		return undefined;
	}

	listByTenant(tenantId: string): CommerceTransaction[] {
		return [
			...(this.transactions.get(orgKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	listByOrder(tenantId: string, orderId: string): CommerceTransaction[] {
		return this.listByTenant(tenantId).filter(
			(transaction) => transaction.orderId === orderId,
		);
	}
}
