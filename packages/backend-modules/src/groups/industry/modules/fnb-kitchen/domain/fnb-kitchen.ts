/**
 * F&B / kitchen domain model (FNB).
 *
 * The module owns the dining room and the kitchen pass — areas,
 * tables, recipes and kitchen tickets — while the sale itself stays a
 * POS order: FNB never re-implements checkout. Opening a table order
 * records the order through POS and posts revenue through accounting
 * (the omnichannel pattern); what FNB adds is the table lifecycle and
 * the kitchen flow, where finishing a ticket converts dishes into
 * ingredient consumption against the inventory ledger via recipes.
 */

export interface DiningArea {
	id: string;
	tenantId: string;
	name: string;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export type DiningTableStatus = "free" | "occupied" | "reserved";

export interface DiningTable {
	id: string;
	tenantId: string;
	areaId: string;
	/** Short code guests and staff use, e.g. T1. Unique per tenant. */
	code: string;
	seats: number;
	status: DiningTableStatus;
	/** FNB order currently seated at the table, if any. */
	currentOrderId?: string;
	createdAt: number;
	updatedAt: number;
}

export interface RecipeIngredient {
	sku: string;
	/** Units of the ingredient consumed by one serving of the dish. */
	quantity: number;
	/** FNB-UP26: ingredient cost per unit (VND), when known. */
	unitCost?: number;
}

/** FNB-UP26: station dishes without a recipe/station are routed to. */
export const DEFAULT_KITCHEN_STATION = "kitchen";

/**
 * A recipe maps a sold dish (a POS line SKU) to the stock it consumes.
 * Dishes without a recipe are sold but consume no tracked stock.
 */
export interface Recipe {
	id: string;
	tenantId: string;
	dishSku: string;
	/** FNB-UP26: kitchen station that cooks this dish, e.g. "grill". */
	station?: string;
	ingredients: RecipeIngredient[];
	createdAt: number;
	updatedAt: number;
}

export type FnbOrderStatus = "open" | "closed";

/** The FNB view of a table order; the sale record itself lives in POS. */
export interface FnbOrder {
	id: string;
	tenantId: string;
	tableId: string;
	/** The POS order that carries the sale (totals, payment, receipt). */
	posOrderId: string;
	warehouseId: string;
	customerId: string;
	/** Grand total including VAT (VND), mirrored from the POS order. */
	total: number;
	status: FnbOrderStatus;
	ticketIds: string[];
	createdAt: number;
	closedAt?: number;
}

export type KitchenTicketStatus = "queued" | "cooking" | "served" | "cancelled";

export interface KitchenTicketLine {
	dishSku: string;
	quantity: number;
	/** FNB-UP26: station this line is routed to. */
	station: string;
}

export interface KitchenTicket {
	id: string;
	tenantId: string;
	/** Human-facing ticket number, e.g. KT-0001. */
	number: string;
	/** The FNB order this ticket cooks for. */
	orderId: string;
	posOrderId: string;
	tableId: string;
	warehouseId: string;
	/** FNB-UP26: the one station this ticket belongs to. */
	station: string;
	lines: KitchenTicketLine[];
	status: KitchenTicketStatus;
	createdAt: number;
	servedAt?: number;
	updatedAt: number;
}

/** FNB-UP26: per-dish profitability from POS lines + recipe costs. */
export interface DishProfitRow {
	dishSku: string;
	station: string;
	quantitySold: number;
	/** Ex-VAT line revenue (VND). */
	revenue: number;
	/** False when the recipe or any ingredient unitCost is missing. */
	costKnown: boolean;
	ingredientCost: number | null;
	grossProfit: number | null;
	/** grossProfit / revenue, null when cost is unknown. */
	marginRate: number | null;
}

export interface DishProfitReport {
	rows: DishProfitRow[];
	totalRevenue: number;
	/** Cost/profit summed over cost-known dishes only. */
	totalIngredientCost: number;
	totalGrossProfit: number;
}

/** FNB-UP26: per-table turnover from FNB order open/close times. */
export interface TableTurnoverRow {
	tableId: string;
	tableCode: string;
	seats: number;
	orderCount: number;
	closedOrderCount: number;
	totalRevenue: number;
	averageOrderValue: number;
	/** Mean minutes a closed order occupied the table. */
	averageOccupancyMinutes: number | null;
	/** Closed orders per day over the observed window. */
	turnoverPerDay: number;
	revenuePerSeat: number;
}
