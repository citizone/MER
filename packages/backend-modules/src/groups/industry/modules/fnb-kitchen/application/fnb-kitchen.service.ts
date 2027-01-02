import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	normalizeSearchText,
	divideTo,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { PosSalesService } from "../../../../sales/modules/pos-sales/public";
import type {
	OrderLineInput,
	PaymentMethod,
} from "../../../../sales/modules/pos-sales/public";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import { AccountingService } from "../../../../finance/modules/accounting/public";
import { CustomerCrmService } from "../../../../sales/modules/customer-crm/public";
import { DEFAULT_KITCHEN_STATION } from "../domain/fnb-kitchen";
import type {
	DiningArea,
	DishProfitReport,
	DishProfitRow,
	TableTurnoverRow,
	DiningTable,
	DiningTableStatus,
	FnbOrder,
	KitchenTicket,
	KitchenTicketStatus,
	Recipe,
	RecipeIngredient,
} from "../domain/fnb-kitchen";
import type { FnbKitchenStore } from "./fnb-kitchen-store";

export interface FnbKitchenServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	pos: PosSalesService;
	inventory: CatalogInventoryService;
	accounting: AccountingService;
	crm: CustomerCrmService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}


function normalizeSku(value: unknown, field = "sku"): string {
	return assertNonEmptyString(value, field).toUpperCase();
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

/**
 * F&B / kitchen application service (FNB). The dining room and the
 * kitchen are FNB state; the sale is not — opening a table order
 * records the order through POS (`recordCompletedOrder`), posts the
 * revenue through accounting's sales-revenue helper and records the
 * visit in CRM, mirroring the omnichannel pipeline with the POS order
 * id as the shared reference. The kitchen ticket is where dishes turn
 * back into stock movement: completing a ticket issues every recipe
 * ingredient out of the inventory ledger, all-or-nothing and
 * idempotent per ticket.
 */
export class FnbKitchenService {
	constructor(
		private readonly store: FnbKitchenStore,
		private readonly deps: FnbKitchenServiceDeps,
	) {}

	// ── Areas & tables ──────────────────────────────────────────────────

	createArea(
		tenantId: string,
		input: { name: string },
		options: CallOptions = {},
	): DiningArea {
		const name = assertNonEmptyString(input.name, "name");
		const now = Date.now();
		const area: DiningArea = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertArea(area);
		this.audit(tenantId, options, "fnb-kitchen.area-created", area.id, {
			name,
		});
		return area;
	}

	listAreas(tenantId: string): DiningArea[] {
		return this.store
			.listAreas(tenantId)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	getArea(tenantId: string, areaId: string): DiningArea {
		const area = this.store.findArea(tenantId, areaId);
		if (!area) throw new ApiError("AREA_NOT_FOUND", "Area not found", 404);
		return area;
	}

	createTable(
		tenantId: string,
		input: { areaId: string; code: string; seats: number },
		options: CallOptions = {},
	): DiningTable {
		this.getArea(tenantId, input.areaId);
		const code = assertNonEmptyString(input.code, "code").toUpperCase();
		if (this.store.findTableByCode(tenantId, code)) {
			throw new ApiError(
				"TABLE_CODE_TAKEN",
				`Table code is already in use: ${code}`,
				409,
			);
		}
		const seats = assertPositiveInt(input.seats, "seats");
		const now = Date.now();
		const table: DiningTable = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			areaId: input.areaId,
			code,
			seats,
			status: "free",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTable(table);
		this.audit(
			tenantId,
			options,
			"fnb-kitchen.table-created",
			table.id,
			this.tableSnapshot(table),
		);
		return table;
	}

	listTables(
		tenantId: string,
		filter: { areaId?: string; status?: DiningTableStatus } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<DiningTable> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listTables(tenantId)
			.filter((table) => {
				if (
					filter.areaId !== undefined &&
					table.areaId !== filter.areaId
				)
					return false;
				if (
					filter.status !== undefined &&
					table.status !== filter.status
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

	getTable(tenantId: string, tableId: string): DiningTable {
		const table = this.store.findTable(tenantId, tableId);
		if (!table) {
			throw new ApiError("TABLE_NOT_FOUND", "Table not found", 404);
		}
		return table;
	}

	/**
	 * Closing a table ends the seating: the table's order must have no
	 * ticket still in the kitchen, then the order closes and the table
	 * is free for the next guests.
	 */
	closeTable(
		tenantId: string,
		tableId: string,
		options: CallOptions = {},
	): DiningTable {
		const table = this.getTable(tenantId, tableId);
		if (table.status !== "occupied" || !table.currentOrderId) {
			throw new ApiError(
				"TABLE_NOT_OCCUPIED",
				"Only an occupied table can be closed",
				409,
				{ tableId, status: table.status },
			);
		}
		const order = this.getOrder(tenantId, table.currentOrderId);
		const openTickets = order.ticketIds
			.map((ticketId) => this.store.findTicket(tenantId, ticketId))
			.filter(
				(ticket) =>
					ticket !== undefined &&
					(ticket.status === "queued" || ticket.status === "cooking"),
			);
		if (openTickets.length > 0) {
			throw new ApiError(
				"TABLE_HAS_OPEN_TICKETS",
				"The table's order still has tickets in the kitchen",
				409,
				{ tableId, openTicketIds: openTickets.map((t) => t!.id) },
			);
		}
		this.store.updateOrder({
			...order,
			status: "closed",
			closedAt: Date.now(),
		});
		const updated: DiningTable = {
			...table,
			status: "free",
			currentOrderId: undefined,
			updatedAt: Date.now(),
		};
		this.store.updateTable(updated);
		this.audit(
			tenantId,
			options,
			"fnb-kitchen.table-closed",
			updated.id,
			{
				...this.tableSnapshot(updated),
				orderId: order.id,
				orderStatus: "closed",
			},
			{
				...this.tableSnapshot(table),
				orderId: order.id,
				orderStatus: order.status,
			},
		);
		return updated;
	}

	// ── Recipes ─────────────────────────────────────────────────────────

	upsertRecipe(
		tenantId: string,
		input: { dishSku: string; station?: string; ingredients: RecipeIngredient[] },
		options: CallOptions = {},
	): Recipe {
		const dishSku = normalizeSku(input.dishSku, "dishSku");
		if (
			!Array.isArray(input.ingredients) ||
			input.ingredients.length === 0
		) {
			throw new ApiError(
				"RECIPE_EMPTY",
				"A recipe needs at least one ingredient",
				400,
			);
		}
		const ingredients = input.ingredients.map((ingredient) => {
			if (
				ingredient.unitCost !== undefined &&
				(!Number.isInteger(ingredient.unitCost) || ingredient.unitCost < 0)
			) {
				throw new ApiError(
					"INVALID_UNIT_COST",
					"unitCost must be a non-negative integer amount (VND)",
					400,
				);
			}
			return {
				sku: normalizeSku(ingredient.sku),
				quantity: assertPositiveInt(ingredient.quantity, "quantity"),
				unitCost: ingredient.unitCost,
			};
		});
		const station =
			input.station !== undefined
				? assertNonEmptyString(input.station, "station").toLowerCase()
				: undefined;
		const existing = this.store.findRecipe(tenantId, dishSku);
		const now = Date.now();
		const recipe: Recipe = {
			id: existing?.id ?? randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			dishSku,
			station: station ?? existing?.station,
			ingredients,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		};
		this.store.upsertRecipe(recipe);
		this.audit(
			tenantId,
			options,
			"fnb-kitchen.recipe-upserted",
			recipe.id,
			this.recipeSnapshot(recipe),
			existing ? this.recipeSnapshot(existing) : undefined,
		);
		return recipe;
	}

	listRecipes(tenantId: string): Recipe[] {
		return this.store
			.listRecipes(tenantId)
			.sort((a, b) => a.dishSku.localeCompare(b.dishSku));
	}

	getRecipe(tenantId: string, dishSku: string): Recipe {
		const recipe = this.store.findRecipe(
			tenantId,
			normalizeSku(dishSku, "dishSku"),
		);
		if (!recipe) {
			throw new ApiError("RECIPE_NOT_FOUND", "Recipe not found", 404);
		}
		return recipe;
	}

	// ── Table orders ────────────────────────────────────────────────────

	/**
	 * Opens an order at a table. The sale is recorded once, in POS,
	 * and the revenue posted once, in accounting — FNB only adds the
	 * table seating and the kitchen ticket for the same lines.
	 */
	openOrder(
		tenantId: string,
		input: {
			tableId: string;
			shiftId: string;
			warehouseId: string;
			customerId?: string;
			lines: OrderLineInput[];
			paymentMethod: PaymentMethod;
			vatRate?: number;
		},
		options: CallOptions = {},
	): FnbOrder {
		const table = this.getTable(tenantId, input.tableId);
		if (table.status === "occupied") {
			throw new ApiError(
				"TABLE_OCCUPIED",
				"The table already has an open order",
				409,
				{ tableId: table.id, orderId: table.currentOrderId },
			);
		}
		const shift = this.deps.pos.getShift(tenantId, input.shiftId);
		if (shift.status !== "open") {
			throw new ApiError("SHIFT_NOT_OPEN", "Shift is not open", 409, {
				shiftId: shift.id,
			});
		}
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		const customer = input.customerId
			? this.deps.crm.resolveCustomer(tenantId, input.customerId)
			: this.deps.crm.getOrCreateWalkIn(tenantId);
		const correlationId = options.correlationId ?? createCorrelationId();
		const vatRate = input.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
		const posOrder = this.deps.pos.recordCompletedOrder(tenantId, {
			shiftId: shift.id,
			customerId: customer.id,
			warehouseId: input.warehouseId,
			lines: input.lines,
			vatRate,
			paymentMethod: input.paymentMethod,
			correlationId,
			createdBy: options.actorId,
		});
		this.deps.accounting.postSalesRevenue(
			tenantId,
			{
				orderId: posOrder.id,
				paymentMethod: input.paymentMethod,
				goodsAmount: posOrder.subtotal,
				vatAmount: posOrder.vatAmount,
			},
			{ actorId: options.actorId, correlationId, emitSideEffects: false },
		);
		this.deps.crm.recordPurchase(
			tenantId,
			{
				customerId: customer.id,
				orderId: posOrder.id,
				total: posOrder.total,
			},
			{ actorId: options.actorId, correlationId, emitSideEffects: false },
		);
		const now = Date.now();
		const orderId = randomUUID();
		// FNB-UP26: one ticket per kitchen station; lines of the same
		// dish at the same station are merged. Dishes without a recipe
		// (or a station on it) route to the default station.
		const byStation = new Map<string, Map<string, number>>();
		for (const line of posOrder.lines) {
			const dishSku = line.sku.toUpperCase();
			const station =
				this.store.findRecipe(tenantId, dishSku)?.station ??
				DEFAULT_KITCHEN_STATION;
			const dishes = byStation.get(station) ?? new Map<string, number>();
			dishes.set(dishSku, (dishes.get(dishSku) ?? 0) + line.quantity);
			byStation.set(station, dishes);
		}
		const tickets: KitchenTicket[] = [...byStation.entries()].map(
			([station, dishes]) => {
				const sequence = this.store.nextTicketSequence(tenantId);
				return {
					id: randomUUID(),
					tenantId: tenantId.trim().toLowerCase(),
					number: `KT-${String(sequence).padStart(4, "0")}`,
					orderId,
					posOrderId: posOrder.id,
					tableId: table.id,
					warehouseId: input.warehouseId,
					station,
					lines: [...dishes.entries()].map(([dishSku, quantity]) => ({
						dishSku,
						quantity,
						station,
					})),
					status: "queued" as const,
					createdAt: now,
					updatedAt: now,
				};
			},
		);
		const order: FnbOrder = {
			id: orderId,
			tenantId: tenantId.trim().toLowerCase(),
			tableId: table.id,
			posOrderId: posOrder.id,
			warehouseId: input.warehouseId,
			customerId: customer.id,
			total: posOrder.total,
			status: "open",
			ticketIds: tickets.map((ticket) => ticket.id),
			createdAt: now,
		};
		this.store.insertOrder(order);
		for (const ticket of tickets) this.store.insertTicket(ticket);
		this.store.updateTable({
			...table,
			status: "occupied",
			currentOrderId: order.id,
			updatedAt: now,
		});
		this.audit(
			tenantId,
			options,
			"fnb-kitchen.order-opened",
			order.id,
			{
				tableId: table.id,
				tableStatus: "occupied",
				posOrderId: posOrder.id,
				total: posOrder.total,
				status: order.status,
				ticketCount: tickets.length,
			},
			{
				tableId: table.id,
				tableStatus: table.status,
				posOrderId: null,
				total: null,
				status: null,
				ticketCount: 0,
			},
		);
		return order;
	}

	getOrder(tenantId: string, orderId: string): FnbOrder {
		const order = this.store.findOrder(tenantId, orderId);
		if (!order) {
			throw new ApiError(
				"FNB_ORDER_NOT_FOUND",
				"F&B order not found",
				404,
			);
		}
		return order;
	}

	listOrders(
		tenantId: string,
		filter: { tableId?: string; status?: FnbOrder["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<FnbOrder> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listOrders(tenantId)
			.filter(
				(order) =>
					(filter.tableId === undefined || order.tableId === filter.tableId) &&
					(filter.status === undefined || order.status === filter.status),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(matched.slice(start, start + query.pageSize), matched.length, query);
	}

	// ── Kitchen tickets ─────────────────────────────────────────────────

	listTickets(
		tenantId: string,
		filter: {
			tableId?: string;
			orderId?: string;
			status?: KitchenTicketStatus;
			station?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<KitchenTicket> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listTickets(tenantId)
			.filter((ticket) => {
				if (
					filter.tableId !== undefined &&
					ticket.tableId !== filter.tableId
				)
					return false;
				if (
					filter.orderId !== undefined &&
					ticket.orderId !== filter.orderId
				)
					return false;
				if (
					filter.status !== undefined &&
					ticket.status !== filter.status
				)
					return false;
				if (
					filter.station !== undefined &&
					normalizeSearchText(ticket.station) !==
						normalizeSearchText(filter.station)
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getTicket(tenantId: string, ticketId: string): KitchenTicket {
		const ticket = this.store.findTicket(tenantId, ticketId);
		if (!ticket) {
			throw new ApiError(
				"TICKET_NOT_FOUND",
				"Kitchen ticket not found",
				404,
			);
		}
		return ticket;
	}

	startTicket(
		tenantId: string,
		ticketId: string,
		options: CallOptions = {},
	): KitchenTicket {
		const ticket = this.getTicket(tenantId, ticketId);
		if (ticket.status !== "queued") {
			throw new ApiError(
				"TICKET_NOT_STARTABLE",
				`Ticket in status ${ticket.status} cannot be started`,
				409,
				{ ticketId, status: ticket.status },
			);
		}
		const updated: KitchenTicket = {
			...ticket,
			status: "cooking",
			updatedAt: Date.now(),
		};
		this.store.updateTicket(updated);
		this.audit(
			tenantId,
			options,
			"fnb-kitchen.ticket-started",
			updated.id,
			this.ticketSnapshot(updated),
			this.ticketSnapshot(ticket),
		);
		return updated;
	}

	/**
	 * Completing a ticket is the stock moment: every dish with a
	 * recipe consumes its ingredients from the inventory ledger.
	 * Availability for the whole ticket is checked before anything is
	 * issued, and completing a served ticket again is a no-op, so
	 * ingredients can never be deducted twice for one ticket.
	 */
	completeTicket(
		tenantId: string,
		ticketId: string,
		options: CallOptions = {},
	): KitchenTicket {
		const ticket = this.getTicket(tenantId, ticketId);
		if (ticket.status === "served") return ticket;
		if (ticket.status === "cancelled") {
			throw new ApiError(
				"TICKET_NOT_COMPLETABLE",
				"A cancelled ticket cannot be completed",
				409,
				{ ticketId },
			);
		}
		const demand = new Map<string, number>();
		for (const line of ticket.lines) {
			const recipe = this.store.findRecipe(tenantId, line.dishSku);
			if (!recipe) continue;
			for (const ingredient of recipe.ingredients) {
				demand.set(
					ingredient.sku,
					(demand.get(ingredient.sku) ?? 0) +
						ingredient.quantity * line.quantity,
				);
			}
		}
		for (const [sku, quantity] of demand) {
			const balance = this.deps.inventory.getBalance(
				tenantId,
				ticket.warehouseId,
				sku,
			);
			if (balance.available < quantity) {
				throw new ApiError(
					"INSUFFICIENT_STOCK",
					`Not enough available stock for SKU ${sku}`,
					409,
					{
						sku,
						warehouseId: ticket.warehouseId,
						available: balance.available,
						requested: quantity,
					},
				);
			}
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		for (const [sku, quantity] of demand) {
			this.deps.inventory.issueStock(tenantId, {
				warehouseId: ticket.warehouseId,
				sku,
				quantity,
				referenceType: "fnb-ticket",
				referenceId: ticket.id,
				actorId: options.actorId,
				correlationId,
				emitSideEffects: false,
			});
		}
		const updated: KitchenTicket = {
			...ticket,
			status: "served",
			servedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateTicket(updated);
		if (options.emitSideEffects !== false) {
			this.audit(
				tenantId,
				options,
				"fnb-kitchen.ticket-completed",
				updated.id,
				{
					...this.ticketSnapshot(updated),
					lineCount: updated.lines.length,
				},
				this.ticketSnapshot(ticket),
			);
			this.deps.outbox?.append({
				eventId: `fnb.ticket-completed:${updated.id}`,
				type: "fnb.ticket-completed",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					ticketId: updated.id,
					orderId: updated.orderId,
					tableId: updated.tableId,
					warehouseId: updated.warehouseId,
					lineCount: updated.lines.length,
				},
			});
		}
		return updated;
	}

	cancelTicket(
		tenantId: string,
		ticketId: string,
		options: CallOptions = {},
	): KitchenTicket {
		const ticket = this.getTicket(tenantId, ticketId);
		if (ticket.status === "served" || ticket.status === "cancelled") {
			throw new ApiError(
				"TICKET_NOT_CANCELLABLE",
				`Ticket in status ${ticket.status} cannot be cancelled`,
				409,
				{ ticketId, status: ticket.status },
			);
		}
		const updated: KitchenTicket = {
			...ticket,
			status: "cancelled",
			updatedAt: Date.now(),
		};
		this.store.updateTicket(updated);
		this.audit(
			tenantId,
			options,
			"fnb-kitchen.ticket-cancelled",
			updated.id,
			this.ticketSnapshot(updated),
			this.ticketSnapshot(ticket),
		);
		return updated;
	}

	// ── FNB-UP26 reports ────────────────────────────────────────────────

	/**
	 * Dish profitability from the POS lines behind FNB orders plus
	 * recipe ingredient costs. A dish whose recipe (or any ingredient
	 * unitCost) is missing reports revenue with costKnown=false and
	 * null profit — cost is never invented.
	 */
	getDishProfitReport(
		tenantId: string,
		filter: { from?: number; to?: number } = {},
	): DishProfitReport {
		const byDish = new Map<string, DishProfitRow>();
		for (const order of this.store.listOrders(tenantId)) {
			if (filter.from !== undefined && order.createdAt < filter.from) continue;
			if (filter.to !== undefined && order.createdAt > filter.to) continue;
			let posOrder;
			try {
				posOrder = this.deps.pos.getOrder(tenantId, order.posOrderId);
			} catch {
				continue;
			}
			for (const line of posOrder.lines) {
				const dishSku = line.sku.toUpperCase();
				const recipe = this.store.findRecipe(tenantId, dishSku);
				const row = byDish.get(dishSku) ?? {
					dishSku,
					station: recipe?.station ?? DEFAULT_KITCHEN_STATION,
					quantitySold: 0,
					revenue: 0,
					costKnown: false,
					ingredientCost: null,
					grossProfit: null,
					marginRate: null,
				};
				row.quantitySold += line.quantity;
				row.revenue += line.lineTotal;
				byDish.set(dishSku, row);
			}
		}
		const rows = [...byDish.values()].map((row) => {
			const recipe = this.store.findRecipe(tenantId, row.dishSku);
			if (
				!recipe ||
				recipe.ingredients.some((i) => i.unitCost === undefined)
			) {
				return row;
			}
			const costPerServing = recipe.ingredients.reduce(
				(sum, i) => sum + i.quantity * (i.unitCost ?? 0),
				0,
			);
			const ingredientCost = costPerServing * row.quantitySold;
			const grossProfit = row.revenue - ingredientCost;
			return {
				...row,
				costKnown: true,
				ingredientCost,
				grossProfit,
				marginRate: row.revenue === 0 ? null : grossProfit / row.revenue,
			};
		});
		rows.sort((a, b) => b.revenue - a.revenue);
		return {
			rows,
			totalRevenue: rows.reduce((sum, r) => sum + r.revenue, 0),
			totalIngredientCost: rows.reduce(
				(sum, r) => sum + (r.ingredientCost ?? 0),
				0,
			),
			totalGrossProfit: rows.reduce(
				(sum, r) => sum + (r.grossProfit ?? 0),
				0,
			),
		};
	}

	/** Table turnover: orders, revenue and occupancy per table. */
	getTableTurnoverReport(
		tenantId: string,
		filter: { from?: number; to?: number; now?: number } = {},
	): TableTurnoverRow[] {
		const orders = this.store
			.listOrders(tenantId)
			.filter(
				(order) =>
					(filter.from === undefined || order.createdAt >= filter.from) &&
					(filter.to === undefined || order.createdAt <= filter.to),
			);
		const now = filter.now ?? Date.now();
		const windowStart =
			filter.from ??
			(orders.length > 0
				? Math.min(...orders.map((o) => o.createdAt))
				: now);
		const windowDays = Math.max(1, (now - windowStart) / 86_400_000);
		return this.store
			.listTables(tenantId)
			.map((table) => {
				const tableOrders = orders.filter((o) => o.tableId === table.id);
				const closed = tableOrders.filter(
					(o) => o.status === "closed" && o.closedAt !== undefined,
				);
				const totalRevenue = tableOrders.reduce(
					(sum, o) => sum + o.total,
					0,
				);
				return {
					tableId: table.id,
					tableCode: table.code,
					seats: table.seats,
					orderCount: tableOrders.length,
					closedOrderCount: closed.length,
					totalRevenue,
					averageOrderValue:
						tableOrders.length === 0
							? 0
							: divideTo(totalRevenue, tableOrders.length),
					averageOccupancyMinutes:
						closed.length === 0
							? null
							: Math.round(
									closed.reduce(
										(sum, o) => sum + (o.closedAt! - o.createdAt),
										0,
									) /
										closed.length /
										60_000,
								),
					turnoverPerDay:
						Math.round((closed.length / windowDays) * 100) / 100,
					revenuePerSeat:
						table.seats === 0 ? 0 : divideTo(totalRevenue, table.seats),
				};
			})
			.sort((a, b) => b.totalRevenue - a.totalRevenue);
	}

	// ── Internals ───────────────────────────────────────────────────────

	/** Allowlist snapshots for the audit trail (no tenant/timestamps). */
	private tableSnapshot(table: DiningTable): Record<string, unknown> {
		return {
			code: table.code,
			areaId: table.areaId,
			seats: table.seats,
			status: table.status,
			currentOrderId: table.currentOrderId ?? null,
		};
	}

	private recipeSnapshot(recipe: Recipe): Record<string, unknown> {
		return {
			dishSku: recipe.dishSku,
			station: recipe.station ?? null,
			ingredientCount: recipe.ingredients.length,
			ingredients: recipe.ingredients.map((ingredient) => ({
				sku: ingredient.sku,
				quantity: ingredient.quantity,
				unitCost: ingredient.unitCost ?? null,
			})),
		};
	}

	private ticketSnapshot(
		ticket: KitchenTicket,
	): Record<string, unknown> {
		return {
			number: ticket.number,
			orderId: ticket.orderId,
			tableId: ticket.tableId,
			station: ticket.station,
			status: ticket.status,
			lines: ticket.lines.map((line) => ({
				dishSku: line.dishSku,
				quantity: line.quantity,
				station: line.station,
			})),
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "fnb-kitchen",
			objectId,
			module: "fnb-kitchen",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
