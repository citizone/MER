import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../../../people/modules/hrm-payroll/public";
import type {
    Asset,
    AssetStatus,
    DepreciationSnapshot,
    MaintenanceSchedule,
    MaintenanceTicket,
    MaintenanceTicketStatus,
} from "../domain/assets-maintenance";
import type { AssetsMaintenanceStore } from "./assets-maintenance-store";

export interface AssetsMaintenanceServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    hrm?: HrmPayrollService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

function assertMoney(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be a non-negative integer amount (VND)`,
            400,
        );
    }
    return value;
}

function assertPositiveInt(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new ApiError(
            "INVALID_QUANTITY",
            `${field} must be a positive integer`,
            400,
        );
    }
    return value;
}

/** Whole calendar months between two instants (UTC), never negative. */
export function fullMonthsBetween(from: number, to: number): number {
    if (to <= from) return 0;
    const a = new Date(from);
    const b = new Date(to);
    let months =
        (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
        (b.getUTCMonth() - a.getUTCMonth());
    if (b.getUTCDate() < a.getUTCDate()) months -= 1;
    return Math.max(0, months);
}

/** Adds calendar months to an instant (UTC), clamping the day. */
export function addMonths(from: number, months: number): number {
    const date = new Date(from);
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    const lastDay = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
    return date.getTime();
}

/**
 * Assets & maintenance application service (AST). Owns the asset
 * register, a straight-line depreciation model (monthly charge =
 * cost / life, the final month absorbing any rounding remainder so
 * the book value lands exactly on zero), recurring maintenance
 * schedules with a due-check that emits `ast.maintenance-due` once per
 * due date, and the work tickets that close the loop — completing a
 * scheduled ticket advances its schedule to the next cycle.
 */
export class AssetsMaintenanceService {
    constructor(
        private readonly store: AssetsMaintenanceStore,
        private readonly deps: AssetsMaintenanceServiceDeps = {},
    ) {}

    // ── Asset register ──────────────────────────────────────────────────

    createAsset(
        tenantId: string,
        input: {
            code: string;
            name: string;
            category: string;
            purchasedAt: number;
            purchasePrice: number;
            depreciationMonths: number;
            departmentId?: string;
            location?: string;
        },
        options: CallOptions = {},
    ): Asset {
        const code = assertNonEmptyString(input.code, "code").toUpperCase();
        if (this.store.findAssetByCode(tenantId, code)) {
            throw new ApiError(
                "ASSET_CODE_TAKEN",
                `Asset code is already in use: ${code}`,
                409,
            );
        }
        const name = assertNonEmptyString(input.name, "name");
        const category = assertNonEmptyString(input.category, "category");
        const purchasePrice = assertMoney(input.purchasePrice, "purchasePrice");
        if (purchasePrice === 0) {
            throw new ApiError(
                "INVALID_AMOUNT",
                "purchasePrice must be positive",
                400,
            );
        }
        const depreciationMonths = assertPositiveInt(
            input.depreciationMonths,
            "depreciationMonths",
        );
        if (input.departmentId && this.deps.hrm) {
            this.deps.hrm.getDepartment(tenantId, input.departmentId);
        }
        const now = Date.now();
        const asset: Asset = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            code,
            name,
            category,
            purchasedAt: input.purchasedAt,
            purchasePrice,
            depreciationMonths,
            departmentId: input.departmentId,
            location: input.location,
            status: "active",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertAsset(asset);
        this.audit(
            tenantId,
            options,
            "assets-maintenance.asset-created",
            asset.id,
            {
                code,
                purchasePrice,
            },
        );
        return asset;
    }

    listAssets(
        tenantId: string,
        filter: { status?: AssetStatus; category?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Asset> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listAssets(tenantId)
            .filter((asset) => {
                if (
                    filter.status !== undefined &&
                    asset.status !== filter.status
                )
                    return false;
                if (
                    filter.category !== undefined &&
                    asset.category !== filter.category
                )
                    return false;
                return true;
            })
            .sort((a, b) => a.code.localeCompare(b.code));
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getAsset(tenantId: string, assetId: string): Asset {
        const asset = this.store.findAsset(tenantId, assetId);
        if (!asset)
            throw new ApiError("ASSET_NOT_FOUND", "Asset not found", 404);
        return asset;
    }

    updateAsset(
        tenantId: string,
        assetId: string,
        patch: {
            name?: string;
            category?: string;
            location?: string;
            departmentId?: string;
        },
        options: CallOptions = {},
    ): Asset {
        const asset = this.getAsset(tenantId, assetId);
        if (patch.departmentId && this.deps.hrm) {
            this.deps.hrm.getDepartment(tenantId, patch.departmentId);
        }
        const updated: Asset = {
            ...asset,
            name:
                patch.name !== undefined
                    ? assertNonEmptyString(patch.name, "name")
                    : asset.name,
            category:
                patch.category !== undefined
                    ? assertNonEmptyString(patch.category, "category")
                    : asset.category,
            location: patch.location ?? asset.location,
            departmentId: patch.departmentId ?? asset.departmentId,
            updatedAt: Date.now(),
        };
        this.store.updateAsset(updated);
        this.audit(
            tenantId,
            options,
            "assets-maintenance.asset-updated",
            updated.id,
            {},
        );
        return updated;
    }

    /**
     * Retiring an asset freezes its register entry at the current book
     * value and announces the retirement; retiring twice returns the
     * asset untouched.
     */
    retireAsset(
        tenantId: string,
        assetId: string,
        options: CallOptions = {},
    ): Asset {
        const asset = this.getAsset(tenantId, assetId);
        if (asset.status === "retired") return asset;
        const now = Date.now();
        const updated: Asset = {
            ...asset,
            status: "retired",
            retiredAt: now,
            updatedAt: now,
        };
        this.store.updateAsset(updated);
        const snapshot = this.getDepreciation(tenantId, assetId, now);
        if (options.emitSideEffects !== false) {
            this.audit(
                tenantId,
                options,
                "assets-maintenance.asset-retired",
                updated.id,
                {
                    bookValue: snapshot.bookValue,
                },
            );
            this.deps.outbox?.append({
                eventId: `ast.asset-retired:${updated.id}`,
                type: "ast.asset-retired",
                tenantId: updated.tenantId,
                correlationId: options.correlationId ?? createCorrelationId(),
                actorId: options.actorId,
                payload: {
                    assetId: updated.id,
                    code: updated.code,
                    bookValue: snapshot.bookValue,
                },
            });
        }
        return updated;
    }

    // ── Depreciation ────────────────────────────────────────────────────

    getDepreciation(
        tenantId: string,
        assetId: string,
        at: number = Date.now(),
    ): DepreciationSnapshot {
        const asset = this.getAsset(tenantId, assetId);
        const elapsedMonths = Math.min(
            fullMonthsBetween(asset.purchasedAt, at),
            asset.depreciationMonths,
        );
        const monthlyAmount = Math.floor(
            asset.purchasePrice / asset.depreciationMonths,
        );
        const accumulated =
            elapsedMonths >= asset.depreciationMonths
                ? asset.purchasePrice
                : elapsedMonths * monthlyAmount;
        return {
            assetId: asset.id,
            at,
            monthlyAmount,
            elapsedMonths,
            accumulated,
            bookValue: asset.purchasePrice - accumulated,
            fullyDepreciated: elapsedMonths >= asset.depreciationMonths,
        };
    }

    // ── Maintenance schedules ───────────────────────────────────────────

    createSchedule(
        tenantId: string,
        input: {
            assetId: string;
            intervalMonths: number;
            firstDueAt?: number;
        },
        options: CallOptions = {},
    ): MaintenanceSchedule {
        const asset = this.getAsset(tenantId, input.assetId);
        if (asset.status === "retired") {
            throw new ApiError(
                "ASSET_RETIRED",
                "A retired asset cannot take a maintenance schedule",
                409,
                { assetId: asset.id },
            );
        }
        const intervalMonths = assertPositiveInt(
            input.intervalMonths,
            "intervalMonths",
        );
        const now = Date.now();
        const schedule: MaintenanceSchedule = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            assetId: asset.id,
            intervalMonths,
            nextDueAt:
                input.firstDueAt ??
                addMonths(asset.purchasedAt, intervalMonths),
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertSchedule(schedule);
        this.audit(
            tenantId,
            options,
            "assets-maintenance.schedule-created",
            schedule.id,
            { assetId: asset.id, intervalMonths },
        );
        return schedule;
    }

    listSchedules(
        tenantId: string,
        filter: { assetId?: string } = {},
    ): MaintenanceSchedule[] {
        return this.store
            .listSchedules(tenantId)
            .filter(
                (schedule) =>
                    filter.assetId === undefined ||
                    schedule.assetId === filter.assetId,
            )
            .sort((a, b) => a.nextDueAt - b.nextDueAt);
    }

    /**
     * The due check: every schedule whose due date has arrived (and
     * has not already been announced for that date) emits
     * `ast.maintenance-due` and is returned. Re-running the check for
     * the same due date emits nothing twice.
     */
    checkMaintenanceDue(
        tenantId: string,
        input: { at?: number } = {},
        options: CallOptions = {},
    ): MaintenanceSchedule[] {
        const at = input.at ?? Date.now();
        const due: MaintenanceSchedule[] = [];
        for (const schedule of this.store.listSchedules(tenantId)) {
            if (schedule.nextDueAt > at) continue;
            if (schedule.lastNotifiedDueAt === schedule.nextDueAt) continue;
            const asset = this.store.findAsset(tenantId, schedule.assetId);
            if (!asset || asset.status === "retired") continue;
            const updated: MaintenanceSchedule = {
                ...schedule,
                lastNotifiedDueAt: schedule.nextDueAt,
                updatedAt: Date.now(),
            };
            this.store.updateSchedule(updated);
            due.push(updated);
            if (options.emitSideEffects !== false) {
                this.deps.outbox?.append({
                    eventId: `ast.maintenance-due:${schedule.id}:${schedule.nextDueAt}`,
                    type: "ast.maintenance-due",
                    tenantId: schedule.tenantId,
                    correlationId:
                        options.correlationId ?? createCorrelationId(),
                    actorId: options.actorId,
                    payload: {
                        scheduleId: schedule.id,
                        assetId: schedule.assetId,
                        dueAt: schedule.nextDueAt,
                    },
                });
            }
        }
        return due;
    }

    // ── Maintenance tickets ─────────────────────────────────────────────

    createTicket(
        tenantId: string,
        input: {
            assetId: string;
            title: string;
            description?: string;
            assigneeId?: string;
            scheduleId?: string;
        },
        options: CallOptions = {},
    ): MaintenanceTicket {
        const asset = this.getAsset(tenantId, input.assetId);
        if (asset.status === "retired") {
            throw new ApiError(
                "ASSET_RETIRED",
                "A retired asset cannot take maintenance work",
                409,
                { assetId: asset.id },
            );
        }
        if (input.assigneeId && this.deps.hrm) {
            this.deps.hrm.getEmployee(tenantId, input.assigneeId);
        }
        if (input.scheduleId) {
            const schedule = this.store.findSchedule(
                tenantId,
                input.scheduleId,
            );
            if (!schedule || schedule.assetId !== asset.id) {
                throw new ApiError(
                    "SCHEDULE_NOT_FOUND",
                    "Maintenance schedule not found for this asset",
                    404,
                );
            }
        }
        const title = assertNonEmptyString(input.title, "title");
        const now = Date.now();
        const sequence = this.store.nextTicketSequence(tenantId);
        const ticket: MaintenanceTicket = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            number: `MT-${String(sequence).padStart(4, "0")}`,
            assetId: asset.id,
            scheduleId: input.scheduleId,
            title,
            description: input.description,
            status: "reported",
            cost: 0,
            assigneeId: input.assigneeId,
            reportedAt: now,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertTicket(ticket);
        this.audit(
            tenantId,
            options,
            "assets-maintenance.ticket-reported",
            ticket.id,
            { assetId: asset.id, title },
        );
        return ticket;
    }

    listTickets(
        tenantId: string,
        filter: { assetId?: string; status?: MaintenanceTicketStatus } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<MaintenanceTicket> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listTickets(tenantId)
            .filter((ticket) => {
                if (
                    filter.assetId !== undefined &&
                    ticket.assetId !== filter.assetId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    ticket.status !== filter.status
                )
                    return false;
                return true;
            })
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getTicket(tenantId: string, ticketId: string): MaintenanceTicket {
        const ticket = this.store.findTicket(tenantId, ticketId);
        if (!ticket) {
            throw new ApiError(
                "MAINTENANCE_TICKET_NOT_FOUND",
                "Maintenance ticket not found",
                404,
            );
        }
        return ticket;
    }

    startTicket(
        tenantId: string,
        ticketId: string,
        options: CallOptions = {},
    ): MaintenanceTicket {
        const ticket = this.getTicket(tenantId, ticketId);
        if (ticket.status !== "reported") {
            throw new ApiError(
                "TICKET_NOT_STARTABLE",
                `Ticket in status ${ticket.status} cannot be started`,
                409,
                { ticketId, status: ticket.status },
            );
        }
        const updated: MaintenanceTicket = {
            ...ticket,
            status: "in-progress",
            updatedAt: Date.now(),
        };
        this.store.updateTicket(updated);
        this.audit(
            tenantId,
            options,
            "assets-maintenance.ticket-started",
            updated.id,
            {},
        );
        return updated;
    }

    /**
     * Completing a ticket records the actual cost; when the ticket
     * fulfils a schedule, the schedule rolls forward one interval from
     * the completion time and its due notification re-arms.
     */
    completeTicket(
        tenantId: string,
        ticketId: string,
        input: { cost: number },
        options: CallOptions = {},
    ): MaintenanceTicket {
        const ticket = this.getTicket(tenantId, ticketId);
        if (ticket.status === "done") return ticket;
        if (ticket.status !== "reported" && ticket.status !== "in-progress") {
            throw new ApiError(
                "TICKET_NOT_COMPLETABLE",
                `Ticket in status ${ticket.status} cannot be completed`,
                409,
                { ticketId, status: ticket.status },
            );
        }
        const cost = assertMoney(input.cost, "cost");
        const now = Date.now();
        const updated: MaintenanceTicket = {
            ...ticket,
            status: "done",
            cost,
            completedAt: now,
            updatedAt: now,
        };
        this.store.updateTicket(updated);
        if (ticket.scheduleId) {
            const schedule = this.store.findSchedule(
                tenantId,
                ticket.scheduleId,
            );
            if (schedule) {
                this.store.updateSchedule({
                    ...schedule,
                    lastDoneAt: now,
                    nextDueAt: addMonths(now, schedule.intervalMonths),
                    lastNotifiedDueAt: undefined,
                    updatedAt: now,
                });
            }
        }
        this.audit(
            tenantId,
            options,
            "assets-maintenance.ticket-completed",
            updated.id,
            { cost },
        );
        return updated;
    }

    // ── Internals ───────────────────────────────────────────────────────

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "assets-maintenance",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
