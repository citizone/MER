import type { PosOrder, PosReturn, Shift } from "../domain/order";

/**
 * Storage contract for the POS module. The same interface is what a
 * persistent (PostgreSQL) implementation must honour — rows are only
 * ever visible to their own tenant.
 */
export interface PosStore {
    insertShift(shift: Shift): void;
    updateShift(shift: Shift): void;
    listShifts(tenantId: string): Shift[];
    findShift(tenantId: string, shiftId: string): Shift | undefined;
    insertOrder(order: PosOrder): void;
    updateOrder(order: PosOrder): void;
    listOrders(tenantId: string): PosOrder[];
    findOrder(tenantId: string, orderId: string): PosOrder | undefined;
    insertReturn(record: PosReturn): void;
    listReturns(tenantId: string): PosReturn[];
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory PosStore keyed by tenant. */
export class InMemoryPosStore implements PosStore {
    private readonly shifts = new Map<string, Shift[]>();
    private readonly orders = new Map<string, PosOrder[]>();
    private readonly returns = new Map<string, PosReturn[]>();

    insertShift(shift: Shift): void {
        const key = tenantKey(shift.tenantId);
        const list = this.shifts.get(key) ?? [];
        list.push(shift);
        this.shifts.set(key, list);
    }

    updateShift(shift: Shift): void {
        const list = this.shifts.get(tenantKey(shift.tenantId)) ?? [];
        const index = list.findIndex((entry) => entry.id === shift.id);
        if (index >= 0) list[index] = shift;
    }

    listShifts(tenantId: string): Shift[] {
        return [...(this.shifts.get(tenantKey(tenantId)) ?? [])];
    }

    findShift(tenantId: string, shiftId: string): Shift | undefined {
        return this.listShifts(tenantId).find((shift) => shift.id === shiftId);
    }

    insertOrder(order: PosOrder): void {
        const key = tenantKey(order.tenantId);
        const list = this.orders.get(key) ?? [];
        list.push(order);
        this.orders.set(key, list);
    }

    updateOrder(order: PosOrder): void {
        const list = this.orders.get(tenantKey(order.tenantId)) ?? [];
        const index = list.findIndex((entry) => entry.id === order.id);
        if (index >= 0) list[index] = order;
    }

    listOrders(tenantId: string): PosOrder[] {
        return [...(this.orders.get(tenantKey(tenantId)) ?? [])];
    }

    findOrder(tenantId: string, orderId: string): PosOrder | undefined {
        return this.listOrders(tenantId).find((order) => order.id === orderId);
    }

    insertReturn(record: PosReturn): void {
        const key = tenantKey(record.tenantId);
        const list = this.returns.get(key) ?? [];
        list.push(record);
        this.returns.set(key, list);
    }

    listReturns(tenantId: string): PosReturn[] {
        return [...(this.returns.get(tenantKey(tenantId)) ?? [])];
    }
}
