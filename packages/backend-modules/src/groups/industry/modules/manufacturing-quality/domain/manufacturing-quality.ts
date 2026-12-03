/**
 * Manufacturing & quality domain model (MRP).
 *
 * A bill of materials says what one unit of a finished product
 * consumes; a production order runs that recipe at scale against the
 * inventory ledger — raw materials are issued when the order starts,
 * finished goods are received when it completes. Quality control sits
 * between the two movements: an order whose QC check fails goes on
 * quality hold, and held stock may not be received into the warehouse
 * until the hold is resolved (accept, rework or scrap).
 */

export interface BomLine {
    sku: string;
    /** Units of the material consumed by one unit of the product. */
    quantity: number;
}

export interface Bom {
    id: string;
    tenantId: string;
    productSku: string;
    lines: BomLine[];
    active: boolean;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

export type ProductionOrderStatus =
    "planned" | "in-progress" | "completed" | "cancelled";

export type QcStatus = "pending" | "passed" | "quality-hold";

export interface ProductionOrder {
    id: string;
    tenantId: string;
    /** Human-facing order number, e.g. MO-0001. */
    number: string;
    bomId: string;
    productSku: string;
    warehouseId: string;
    plannedQuantity: number;
    /** Actual good units received on completion. */
    producedQuantity?: number;
    /** plannedQuantity - producedQuantity, recorded on completion. */
    lossQuantity?: number;
    status: ProductionOrderStatus;
    qcStatus: QcStatus;
    startedAt?: number;
    completedAt?: number;
    createdAt: number;
    updatedAt: number;
}

export interface QcCriterionResult {
    name: string;
    result: "pass" | "fail";
    notes?: string;
}

export interface QcCheck {
    id: string;
    tenantId: string;
    productionOrderId: string;
    criteria: QcCriterionResult[];
    /** "fail" when any criterion failed. */
    result: "pass" | "fail";
    checkedBy?: string;
    createdAt: number;
}

export type QualityDisposition = "accept" | "rework" | "scrap";
