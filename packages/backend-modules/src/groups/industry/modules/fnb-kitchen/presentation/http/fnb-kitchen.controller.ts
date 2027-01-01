import { paginateListIfRequested } from "@mer/backend-platform";
import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { FnbKitchenService } from "../../application/fnb-kitchen.service";
import type {
	DiningTableStatus,
	KitchenTicketStatus,
	RecipeIngredient,
} from "../../domain/fnb-kitchen";
import type {
	OrderLineInput,
	PaymentMethod,
} from "../../../../../sales/modules/pos-sales/public";
import { FNB_KITCHEN_PERMISSION } from "./permission";
import {
	CafeOperationsRepository,
	type CafeIngredientInput,
	type CafeRecipeLine,
} from "../../infrastructure/cafe-operations-repository";

interface OpenOrderBody {
	tableId: string;
	shiftId: string;
	warehouseId: string;
	customerId?: string;
	lines: OrderLineInput[];
	paymentMethod: PaymentMethod;
	vatRate?: number;
	actorId?: string;
}

/**
 * F&B / kitchen API (FNB): dining areas and tables, dish recipes,
 * table orders (recorded through POS) and kitchen tickets.
 */
@Controller({ path: "orgs/:orgId/fnb", version: "1" })
export class FnbKitchenController {
	constructor(
		@Inject(FnbKitchenService) private readonly fnb: FnbKitchenService,
		@Inject(CafeOperationsRepository)
		private readonly cafe: CafeOperationsRepository,
	) {}

	@Post("areas")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async createArea(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { name: string; actorId?: string },
	) {
		return {
			data: this.fnb.createArea(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("areas")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async listAreas(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.fnb.listAreas(orgId),
				page,
				pageSize,
			),
		};
	}

	@Post("tables")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async createTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { areaId: string; code: string; seats: number; actorId?: string },
	) {
		return {
			data: this.fnb.createTable(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("tables")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async listTables(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("areaId") areaId?: string,
		@Query("status") status?: DiningTableStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.fnb.listTables(
				orgId,
				{ areaId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("tables/:tableId")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async getTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("tableId", new ParseUUIDPipe()) tableId: string,
	) {
		return { data: this.fnb.getTable(orgId, tableId) };
	}

	@Post("tables/:tableId/close")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async closeTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("tableId", new ParseUUIDPipe()) tableId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.fnb.closeTable(orgId, tableId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("recipes")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async upsertRecipe(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			dishSku: string;
			station?: string;
			ingredients: RecipeIngredient[];
			actorId?: string;
		},
	) {
		return {
			data: this.fnb.upsertRecipe(orgId, body, { actorId: body.actorId }),
		};
	}

	@Put("recipes")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async putRecipe(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			dishSku: string;
			station?: string;
			ingredients: RecipeIngredient[];
			actorId?: string;
		},
	) {
		return {
			data: this.fnb.upsertRecipe(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("recipes")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async listRecipes(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.fnb.listRecipes(orgId),
				page,
				pageSize,
			),
		};
	}

	@Get("recipes/:dishSku")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async getRecipe(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("dishSku") dishSku: string,
	) {
		return { data: this.fnb.getRecipe(orgId, dishSku) };
	}

	@Post("orders")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async openOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: OpenOrderBody,
	) {
		return {
			data: this.fnb.openOrder(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("orders")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async listOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("tableId") tableId?: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.fnb.listOrders(
				orgId,
				{
					tableId,
					status:
						status === "open" || status === "closed"
							? status
							: undefined,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("orders/:orderId")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async getOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.fnb.getOrder(orgId, orderId) };
	}

	@Get("tickets")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async listTickets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("tableId") tableId?: string,
		@Query("orderId") orderId?: string,
		@Query("status") status?: KitchenTicketStatus,
		@Query("station") station?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.fnb.listTickets(
				orgId,
				{ tableId, orderId, status, station },
				{ page, pageSize },
			),
		};
	}

	@Get("tickets/:ticketId")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async getTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ticketId", new ParseUUIDPipe()) ticketId: string,
	) {
		return { data: this.fnb.getTicket(orgId, ticketId) };
	}

	@Post("tickets/:ticketId/start")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async startTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ticketId", new ParseUUIDPipe()) ticketId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.fnb.startTicket(orgId, ticketId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("tickets/:ticketId/complete")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async completeTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ticketId", new ParseUUIDPipe()) ticketId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.fnb.completeTicket(orgId, ticketId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("tickets/:ticketId/cancel")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async cancelTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ticketId", new ParseUUIDPipe()) ticketId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.fnb.cancelTicket(orgId, ticketId, {
				actorId: body?.actorId,
			}),
		};
	}
	// FNB-UP26: per-dish profitability (revenue vs recipe cost).
	@Get("reports/dish-profit")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async dishProfit(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
	) {
		return {
			data: this.fnb.getDishProfitReport(orgId, {
				from: from === undefined ? undefined : Number(from),
				to: to === undefined ? undefined : Number(to),
			}),
		};
	}

	// FNB-UP26: per-table turnover and occupancy.
	@Get("reports/table-turnover")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async tableTurnover(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
	) {
		return {
			data: this.fnb.getTableTurnoverReport(orgId, {
				from: from === undefined ? undefined : Number(from),
				to: to === undefined ? undefined : Number(to),
			}),
		};
	}

	// Cafe operations on normalized Postgres tables (migration 016),
	// replacing the Google Sheets prototype flow.
	@Get("cafe/ingredients")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async listCafeIngredients(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: await this.cafe.listIngredients(orgId) };
	}

	@Post("cafe/ingredients")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async upsertCafeIngredient(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CafeIngredientInput & { actorId?: string },
	) {
		return {
			data: await this.cafe.upsertIngredient(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("cafe/recipes")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async upsertCafeRecipe(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CafeRecipeLine & { actorId?: string },
	) {
		return {
			data: await this.cafe.upsertRecipeLine(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("cafe/shifts")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async openCafeShift(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			openedBy?: string;
			openingCashVnd?: number;
			actorId?: string;
		},
	) {
		return {
			data: await this.cafe.openShift(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("cafe/shifts/:code/close")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async closeCafeShift(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: { actualCashVnd: number; actorId?: string },
	) {
		return {
			data: await this.cafe.closeShift(orgId, code, body.actualCashVnd, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("cafe/debts")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async listCafeDebts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: await this.cafe.listDebts(orgId) };
	}

	@Get("cafe/reports/dish-cost")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async cafeDishCost(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: await this.cafe.dishProfit(orgId) };
	}

	@Put("cafe/bank-settings")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.manage")
	async saveCafeBankSettings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			bankBin: string;
			accountNumber: string;
			accountName: string;
			actorId?: string;
		},
	) {
		return {
			data: await this.cafe.saveBankSettings(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("cafe/vietqr")
	@SetMetadata(FNB_KITCHEN_PERMISSION, "fnb-kitchen.read")
	async cafeVietQr(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("amountVnd") amountVnd: string,
		@Query("orderCode") orderCode: string,
	) {
		return {
			data: {
				url: await this.cafe.vietQrUrl(
					orgId,
					Number(amountVnd) || 0,
					orderCode || "",
				),
			},
		};
	}
}
