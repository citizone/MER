/**
 * Assets & maintenance domain model (AST).
 *
 * An asset is bought once and then slowly consumed: the module tracks
 * the register (code, category, cost, owning HRM department), a
 * straight-line depreciation model over a configured life, and the
 * maintenance rhythm that keeps the asset useful — recurring
 * schedules that fall due and work tickets that record what was done,
 * by whom, and at what cost.
 */

export type AssetStatus = "active" | "retired";

export interface Asset {
    id: string;
    tenantId: string;
    /** Asset code, unique per tenant, e.g. AST-001. */
    code: string;
    name: string;
    category: string;
    /** Epoch milliseconds of the purchase. */
    purchasedAt: number;
    /** Original cost, integer VND. */
    purchasePrice: number;
    /** Useful life used by straight-line depreciation, in months. */
    depreciationMonths: number;
    /** Owning HRM department, when assigned. */
    departmentId?: string;
    location?: string;
    status: AssetStatus;
    retiredAt?: number;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

/** A point-in-time view of an asset's depreciation. */
export interface DepreciationSnapshot {
    assetId: string;
    /** Epoch milliseconds the snapshot is taken at. */
    at: number;
    monthlyAmount: number;
    elapsedMonths: number;
    accumulated: number;
    bookValue: number;
    fullyDepreciated: boolean;
}

export interface MaintenanceSchedule {
    id: string;
    tenantId: string;
    assetId: string;
    /** Recurrence of the maintenance, in months. */
    intervalMonths: number;
    /** Epoch milliseconds of the next due date. */
    nextDueAt: number;
    lastDoneAt?: number;
    /** The due date a maintenance-due event was last emitted for. */
    lastNotifiedDueAt?: number;
    createdAt: number;
    updatedAt: number;
}

export type MaintenanceTicketStatus =
    "reported" | "in-progress" | "done" | "cancelled";

export interface MaintenanceTicket {
    id: string;
    tenantId: string;
    /** Human-facing ticket number, e.g. MT-0001. */
    number: string;
    assetId: string;
    /** Schedule this ticket fulfils, when it comes from one. */
    scheduleId?: string;
    title: string;
    description?: string;
    status: MaintenanceTicketStatus;
    /** Cost of the completed work, integer VND (0 until done). */
    cost: number;
    /** HRM employee responsible for the work. */
    assigneeId?: string;
    reportedAt: number;
    completedAt?: number;
    createdAt: number;
    updatedAt: number;
}
