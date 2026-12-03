import type {
    Asset,
    MaintenanceSchedule,
    MaintenanceTicket,
} from "../domain/assets-maintenance";

/**
 * Storage contract for the assets-maintenance module. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface AssetsMaintenanceStore {
    insertAsset(asset: Asset): void;
    updateAsset(asset: Asset): void;
    listAssets(tenantId: string): Asset[];
    findAsset(tenantId: string, assetId: string): Asset | undefined;
    findAssetByCode(tenantId: string, code: string): Asset | undefined;
    insertSchedule(schedule: MaintenanceSchedule): void;
    updateSchedule(schedule: MaintenanceSchedule): void;
    listSchedules(tenantId: string): MaintenanceSchedule[];
    findSchedule(
        tenantId: string,
        scheduleId: string,
    ): MaintenanceSchedule | undefined;
    insertTicket(ticket: MaintenanceTicket): void;
    updateTicket(ticket: MaintenanceTicket): void;
    listTickets(tenantId: string): MaintenanceTicket[];
    findTicket(
        tenantId: string,
        ticketId: string,
    ): MaintenanceTicket | undefined;
    /** Next per-tenant maintenance ticket sequence (1-based). */
    nextTicketSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory AssetsMaintenanceStore keyed by tenant. */
export class InMemoryAssetsMaintenanceStore implements AssetsMaintenanceStore {
    private readonly assets = new Map<string, Asset[]>();
    private readonly schedules = new Map<string, MaintenanceSchedule[]>();
    private readonly tickets = new Map<string, MaintenanceTicket[]>();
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

    insertAsset(asset: Asset): void {
        this.push(this.assets, asset.tenantId, asset);
    }
    updateAsset(asset: Asset): void {
        this.replace(this.assets, asset.tenantId, asset);
    }
    listAssets(tenantId: string): Asset[] {
        return this.all(this.assets, tenantId);
    }
    findAsset(tenantId: string, assetId: string): Asset | undefined {
        return this.listAssets(tenantId).find((asset) => asset.id === assetId);
    }
    findAssetByCode(tenantId: string, code: string): Asset | undefined {
        return this.listAssets(tenantId).find((asset) => asset.code === code);
    }

    insertSchedule(schedule: MaintenanceSchedule): void {
        this.push(this.schedules, schedule.tenantId, schedule);
    }
    updateSchedule(schedule: MaintenanceSchedule): void {
        this.replace(this.schedules, schedule.tenantId, schedule);
    }
    listSchedules(tenantId: string): MaintenanceSchedule[] {
        return this.all(this.schedules, tenantId);
    }
    findSchedule(
        tenantId: string,
        scheduleId: string,
    ): MaintenanceSchedule | undefined {
        return this.listSchedules(tenantId).find(
            (schedule) => schedule.id === scheduleId,
        );
    }

    insertTicket(ticket: MaintenanceTicket): void {
        this.push(this.tickets, ticket.tenantId, ticket);
    }
    updateTicket(ticket: MaintenanceTicket): void {
        this.replace(this.tickets, ticket.tenantId, ticket);
    }
    listTickets(tenantId: string): MaintenanceTicket[] {
        return this.all(this.tickets, tenantId);
    }
    findTicket(
        tenantId: string,
        ticketId: string,
    ): MaintenanceTicket | undefined {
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
