import type {
    DiningArea,
    DiningTable,
    FnbOrder,
    KitchenTicket,
    Recipe,
} from "../domain/fnb-kitchen";

/**
 * Storage contract for the fnb-kitchen module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface FnbKitchenStore {
    insertArea(area: DiningArea): void;
    listAreas(tenantId: string): DiningArea[];
    findArea(tenantId: string, areaId: string): DiningArea | undefined;
    insertTable(table: DiningTable): void;
    updateTable(table: DiningTable): void;
    listTables(tenantId: string): DiningTable[];
    findTable(tenantId: string, tableId: string): DiningTable | undefined;
    findTableByCode(tenantId: string, code: string): DiningTable | undefined;
    upsertRecipe(recipe: Recipe): void;
    listRecipes(tenantId: string): Recipe[];
    findRecipe(tenantId: string, dishSku: string): Recipe | undefined;
    insertOrder(order: FnbOrder): void;
    updateOrder(order: FnbOrder): void;
    listOrders(tenantId: string): FnbOrder[];
    findOrder(tenantId: string, orderId: string): FnbOrder | undefined;
    insertTicket(ticket: KitchenTicket): void;
    updateTicket(ticket: KitchenTicket): void;
    listTickets(tenantId: string): KitchenTicket[];
    findTicket(tenantId: string, ticketId: string): KitchenTicket | undefined;
    /** Next per-tenant kitchen ticket sequence (1-based). */
    nextTicketSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory FnbKitchenStore keyed by tenant. */
export class InMemoryFnbKitchenStore implements FnbKitchenStore {
    private readonly areas = new Map<string, DiningArea[]>();
    private readonly tables = new Map<string, DiningTable[]>();
    private readonly recipes = new Map<string, Recipe[]>();
    private readonly orders = new Map<string, FnbOrder[]>();
    private readonly tickets = new Map<string, KitchenTicket[]>();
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

    insertArea(area: DiningArea): void {
        this.push(this.areas, area.tenantId, area);
    }
    listAreas(tenantId: string): DiningArea[] {
        return this.all(this.areas, tenantId);
    }
    findArea(tenantId: string, areaId: string): DiningArea | undefined {
        return this.listAreas(tenantId).find((area) => area.id === areaId);
    }

    insertTable(table: DiningTable): void {
        this.push(this.tables, table.tenantId, table);
    }
    updateTable(table: DiningTable): void {
        this.replace(this.tables, table.tenantId, table);
    }
    listTables(tenantId: string): DiningTable[] {
        return this.all(this.tables, tenantId);
    }
    findTable(tenantId: string, tableId: string): DiningTable | undefined {
        return this.listTables(tenantId).find((table) => table.id === tableId);
    }
    findTableByCode(tenantId: string, code: string): DiningTable | undefined {
        return this.listTables(tenantId).find((table) => table.code === code);
    }

    upsertRecipe(recipe: Recipe): void {
        const key = tenantKey(recipe.tenantId);
        const list = this.recipes.get(key) ?? [];
        const index = list.findIndex((row) => row.dishSku === recipe.dishSku);
        if (index >= 0) list[index] = recipe;
        else list.push(recipe);
        this.recipes.set(key, list);
    }
    listRecipes(tenantId: string): Recipe[] {
        return this.all(this.recipes, tenantId);
    }
    findRecipe(tenantId: string, dishSku: string): Recipe | undefined {
        return this.listRecipes(tenantId).find(
            (recipe) => recipe.dishSku === dishSku,
        );
    }

    insertOrder(order: FnbOrder): void {
        this.push(this.orders, order.tenantId, order);
    }
    updateOrder(order: FnbOrder): void {
        this.replace(this.orders, order.tenantId, order);
    }
    listOrders(tenantId: string): FnbOrder[] {
        return this.all(this.orders, tenantId);
    }
    findOrder(tenantId: string, orderId: string): FnbOrder | undefined {
        return this.listOrders(tenantId).find((order) => order.id === orderId);
    }

    insertTicket(ticket: KitchenTicket): void {
        this.push(this.tickets, ticket.tenantId, ticket);
    }
    updateTicket(ticket: KitchenTicket): void {
        this.replace(this.tickets, ticket.tenantId, ticket);
    }
    listTickets(tenantId: string): KitchenTicket[] {
        return this.all(this.tickets, tenantId);
    }
    findTicket(tenantId: string, ticketId: string): KitchenTicket | undefined {
        return this.listTickets(tenantId).find(
            (ticket) => ticket.id === ticketId,
        );
    }

    nextTicketSequence(tenantId: string): number {
        const key = tenantKey(tenantId);
        const next = (this.sequences.get(key) ?? 0) + 1;
        this.sequences.set(key, next);
        return next;
    }
}
