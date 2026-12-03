import type { ImportedOrder, SalesChannel } from "../domain/omnichannel";

/**
 * Storage contract for the omnichannel module. Imported orders are
 * uniquely identified per tenant by (channelId, externalOrderId) —
 * that pair is the import idempotency key. The same interface is what
 * a persistent (PostgreSQL) implementation must honour.
 */
export interface OmnichannelStore {
    insertChannel(channel: SalesChannel): void;
    updateChannel(channel: SalesChannel): void;
    listChannels(tenantId: string): SalesChannel[];
    findChannel(tenantId: string, channelId: string): SalesChannel | undefined;
    insertOrder(order: ImportedOrder): void;
    listOrders(tenantId: string): ImportedOrder[];
    findOrder(tenantId: string, orderId: string): ImportedOrder | undefined;
    findOrderByExternal(
        tenantId: string,
        channelId: string,
        externalOrderId: string,
    ): ImportedOrder | undefined;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory OmnichannelStore keyed by tenant. */
export class InMemoryOmnichannelStore implements OmnichannelStore {
    private readonly channels = new Map<string, SalesChannel[]>();
    private readonly orders = new Map<string, ImportedOrder[]>();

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

    insertChannel(channel: SalesChannel): void {
        this.push(this.channels, channel.tenantId, channel);
    }
    updateChannel(channel: SalesChannel): void {
        this.replace(this.channels, channel.tenantId, channel);
    }
    listChannels(tenantId: string): SalesChannel[] {
        return this.all(this.channels, tenantId);
    }
    findChannel(tenantId: string, channelId: string): SalesChannel | undefined {
        return this.listChannels(tenantId).find(
            (channel) => channel.id === channelId,
        );
    }

    insertOrder(order: ImportedOrder): void {
        this.push(this.orders, order.tenantId, order);
    }
    listOrders(tenantId: string): ImportedOrder[] {
        return this.all(this.orders, tenantId);
    }
    findOrder(tenantId: string, orderId: string): ImportedOrder | undefined {
        return this.listOrders(tenantId).find((order) => order.id === orderId);
    }
    findOrderByExternal(
        tenantId: string,
        channelId: string,
        externalOrderId: string,
    ): ImportedOrder | undefined {
        return this.listOrders(tenantId).find(
            (order) =>
                order.channelId === channelId &&
                order.externalOrderId === externalOrderId,
        );
    }
}
