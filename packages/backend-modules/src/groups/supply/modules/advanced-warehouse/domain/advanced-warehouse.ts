/**
 * Advanced warehouse domain model (WMS): the physical layout of a
 * warehouse (zones and bins), putaway suggestions, picking tasks and
 * cycle counts per tenant.
 *
 * WMS never keeps its own stock numbers. The catalog-inventory ledger
 * (INV) is the single source of truth for quantities; this module only
 * knows *where* goods live and *what work* humans still have to do —
 * every quantity it shows or checks is read live from INV.
 */

export interface WarehouseZone {
	id: string;
	tenantId: string;
	warehouseId: string;
	code: string;
	name: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export interface StorageBin {
	id: string;
	tenantId: string;
	warehouseId: string;
	zoneId: string;
	code: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/** Placement of one SKU in one bin; a SKU may live in several bins. */
export interface BinAssignment {
	id: string;
	tenantId: string;
	warehouseId: string;
	binId: string;
	sku: string;
	/** Epoch milliseconds. */
	assignedAt: number;
}

export interface PutawaySuggestion {
	id: string;
	tenantId: string;
	warehouseId: string;
	sku: string;
	quantity: number;
	/** Bin proposed from the SKU assignment, when one exists. */
	suggestedBinId?: string;
	/** Inventory movement (receipt) that triggered the suggestion. */
	movementId: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export type PickTaskStatus = "pending" | "picked" | "cancelled";

export interface PickTaskLine {
	sku: string;
	quantity: number;
	binId?: string;
}

export interface PickTask {
	id: string;
	tenantId: string;
	warehouseId: string;
	/** Source document kind, e.g. 'pos-order' or 'omni-order'. */
	referenceType: string;
	referenceId: string;
	lines: PickTaskLine[];
	status: PickTaskStatus;
	createdBy?: string;
	pickedBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
	pickedAt?: number;
}

export type CountSessionStatus = "open" | "closed";

export interface CountLine {
	sku: string;
	binId?: string;
	/** On-hand quantity read from INV when the session was created. */
	expectedQuantity: number;
	countedQuantity?: number;
	/** countedQuantity - expectedQuantity, set once counted. */
	variance?: number;
}

export interface CountSession {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant sequence, e.g. CC-0001. */
	number: string;
	warehouseId: string;
	status: CountSessionStatus;
	lines: CountLine[];
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
	closedAt?: number;
}

/** Picking wave grouping many pick tasks, routed by location code (WMS-UP26-P1). */
export interface PickWaveRouteStop {
	seq: number; binId?: string; binCode?: string; sku: string;
	quantity: number; taskIds: string[]; picked: boolean;
}
export interface PickWave {
	id: string; tenantId: string; warehouseId: string; taskIds: string[];
	route: PickWaveRouteStop[]; status: "open" | "picked"; createdAt: number;
}
