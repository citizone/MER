import type {
	CodRemittance,
	Delivery,
	DeliveryFeeTable,
	DeliverySlaWindow,
} from "../domain/delivery-cod";

/**
 * Storage contract for the delivery-cod module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface DeliveryCodStore {
	insertDelivery(delivery: Delivery): void;
	updateDelivery(delivery: Delivery): void;
	listDeliveries(tenantId: string): Delivery[];
	findDelivery(tenantId: string, deliveryId: string): Delivery | undefined;
	insertRemittance(remittance: CodRemittance): void;
	listRemittances(tenantId: string): CodRemittance[];
	insertFeeTable(row: DeliveryFeeTable): void;
	updateFeeTable(row: DeliveryFeeTable): void;
	listFeeTables(tenantId: string): DeliveryFeeTable[];
	findFeeTable(
		tenantId: string,
		feeTableId: string,
	): DeliveryFeeTable | undefined;
	insertSlaWindow(window: DeliverySlaWindow): void;
	updateSlaWindow(window: DeliverySlaWindow): void;
	listSlaWindows(tenantId: string): DeliverySlaWindow[];
	findSlaWindow(
		tenantId: string,
		slaWindowId: string,
	): DeliverySlaWindow | undefined;
	/** Next per-tenant delivery sequence (1-based). */
	nextDeliverySequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory DeliveryCodStore keyed by tenant. */
export class InMemoryDeliveryCodStore implements DeliveryCodStore {
	private readonly deliveries = new Map<string, Delivery[]>();
	private readonly remittances = new Map<string, CodRemittance[]>();
	private readonly feeTables = new Map<string, DeliveryFeeTable[]>();
	private readonly slaWindows = new Map<string, DeliverySlaWindow[]>();
	private readonly sequences = new Map<string, number>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private replace<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		row: T,
	): void {
		const list = map.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	insertDelivery(delivery: Delivery): void {
		this.push(this.deliveries, delivery.tenantId, delivery);
	}
	updateDelivery(delivery: Delivery): void {
		this.replace(this.deliveries, delivery.tenantId, delivery);
	}
	listDeliveries(tenantId: string): Delivery[] {
		return this.all(this.deliveries, tenantId);
	}
	findDelivery(tenantId: string, deliveryId: string): Delivery | undefined {
		return this.listDeliveries(tenantId).find(
			(delivery) => delivery.id === deliveryId,
		);
	}

	insertRemittance(remittance: CodRemittance): void {
		this.push(this.remittances, remittance.tenantId, remittance);
	}
	listRemittances(tenantId: string): CodRemittance[] {
		return this.all(this.remittances, tenantId);
	}

	insertFeeTable(row: DeliveryFeeTable): void {
		this.push(this.feeTables, row.tenantId, row);
	}
	updateFeeTable(row: DeliveryFeeTable): void {
		this.replace(this.feeTables, row.tenantId, row);
	}
	listFeeTables(tenantId: string): DeliveryFeeTable[] {
		return this.all(this.feeTables, tenantId);
	}
	findFeeTable(
		tenantId: string,
		feeTableId: string,
	): DeliveryFeeTable | undefined {
		return this.listFeeTables(tenantId).find(
			(row) => row.id === feeTableId,
		);
	}

	insertSlaWindow(window: DeliverySlaWindow): void {
		this.push(this.slaWindows, window.tenantId, window);
	}
	updateSlaWindow(window: DeliverySlaWindow): void {
		this.replace(this.slaWindows, window.tenantId, window);
	}
	listSlaWindows(tenantId: string): DeliverySlaWindow[] {
		return this.all(this.slaWindows, tenantId);
	}
	findSlaWindow(
		tenantId: string,
		slaWindowId: string,
	): DeliverySlaWindow | undefined {
		return this.listSlaWindows(tenantId).find(
			(window) => window.id === slaWindowId,
		);
	}

	nextDeliverySequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}

	/** UP26 P1 records (journeys, seams, batches) kept in this store so
	 * the snapshot persistence layer durably saves them with the module. */
	private readonly up26Records = new Map<string, unknown[]>();

	up26List<T>(tenantId: string, kind: string): T[] {
		return [
			...((this.up26Records.get(
				`${tenantId.trim().toLowerCase()}|${kind}`,
			) ?? []) as T[]),
		];
	}

	up26Insert<T>(tenantId: string, kind: string, row: T): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = this.up26Records.get(key) ?? [];
		list.push(row);
		this.up26Records.set(key, list);
		return row;
	}

	up26Update<T extends { id: string }>(
		tenantId: string,
		kind: string,
		row: T,
	): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = (this.up26Records.get(key) ?? []) as T[];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
		else list.push(row);
		this.up26Records.set(key, list as unknown[]);
		return row;
	}
}
