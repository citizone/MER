import type {
	Bom,
	ProductionOrder,
	QcCheck,
} from "../domain/manufacturing-quality";

/**
 * Storage contract for the manufacturing-quality module. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface ManufacturingQualityStore {
	insertBom(bom: Bom): void;
	updateBom(bom: Bom): void;
	listBoms(tenantId: string): Bom[];
	findBom(tenantId: string, bomId: string): Bom | undefined;
	findBomByProduct(tenantId: string, productSku: string): Bom | undefined;
	insertOrder(order: ProductionOrder): void;
	updateOrder(order: ProductionOrder): void;
	listOrders(tenantId: string): ProductionOrder[];
	findOrder(tenantId: string, orderId: string): ProductionOrder | undefined;
	insertQcCheck(check: QcCheck): void;
	listQcChecks(tenantId: string, orderId: string): QcCheck[];
	/** Next per-tenant production order sequence (1-based). */
	nextOrderSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory ManufacturingQualityStore keyed by tenant. */
export class InMemoryManufacturingQualityStore implements ManufacturingQualityStore {
	private readonly boms = new Map<string, Bom[]>();
	private readonly orders = new Map<string, ProductionOrder[]>();
	private readonly qcChecks = new Map<string, QcCheck[]>();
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

	insertBom(bom: Bom): void {
		this.push(this.boms, bom.tenantId, bom);
	}
	updateBom(bom: Bom): void {
		this.replace(this.boms, bom.tenantId, bom);
	}
	listBoms(tenantId: string): Bom[] {
		return this.all(this.boms, tenantId);
	}
	findBom(tenantId: string, bomId: string): Bom | undefined {
		return this.listBoms(tenantId).find((bom) => bom.id === bomId);
	}
	findBomByProduct(tenantId: string, productSku: string): Bom | undefined {
		return this.listBoms(tenantId).find(
			(bom) => bom.productSku === productSku,
		);
	}

	insertOrder(order: ProductionOrder): void {
		this.push(this.orders, order.tenantId, order);
	}
	updateOrder(order: ProductionOrder): void {
		this.replace(this.orders, order.tenantId, order);
	}
	listOrders(tenantId: string): ProductionOrder[] {
		return this.all(this.orders, tenantId);
	}
	findOrder(tenantId: string, orderId: string): ProductionOrder | undefined {
		return this.listOrders(tenantId).find((order) => order.id === orderId);
	}

	insertQcCheck(check: QcCheck): void {
		this.push(this.qcChecks, check.tenantId, check);
	}
	listQcChecks(tenantId: string, orderId: string): QcCheck[] {
		return this.all(this.qcChecks, tenantId).filter(
			(check) => check.productionOrderId === orderId,
		);
	}

	nextOrderSequence(tenantId: string): number {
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
