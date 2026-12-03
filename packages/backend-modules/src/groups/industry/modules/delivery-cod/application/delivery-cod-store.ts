import type { CodRemittance, Delivery } from "../domain/delivery-cod";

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

    nextDeliverySequence(tenantId: string): number {
        const key = tenantKey(tenantId);
        const next = (this.sequences.get(key) ?? 0) + 1;
        this.sequences.set(key, next);
        return next;
    }
}
