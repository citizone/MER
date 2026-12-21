import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PosCheckoutService } from "../../application/pos-checkout.service";
import { PosSalesService } from "../../application/pos-sales.service";
import type {
	OrderLineInput,
	PaymentMethod,
	PaymentTender,
} from "../../domain/order";
import { POS_SALES_PERMISSION } from "./permission";

interface OpenShiftBody {
	cashierId: string;
	openingCash: number;
	/** HR-SHIFT-01: HRM employee behind the shift (eligibility-checked). */
	employeeId?: string;
	actorId?: string;
}

interface CheckoutBody {
	shiftId: string;
	warehouseId: string;
	customerId?: string;
	lines: OrderLineInput[];
	paymentMethod: PaymentMethod;
	/** POS-UP26: split tenders; sum must equal the order total. */
	payments?: PaymentTender[];
	/** POS-UP26: offline client idempotency key. */
	clientOrderId?: string;
	vatRate?: number;
	actorId?: string;
	/** GAP-19: HRM employee who made the sale. */
	salespersonId?: string;
	/** Phase-2: FIN installment contract linked by ID only. */
	installmentContractId?: string;
	/** Loyalty points spent at this checkout (CRM points ledger). */
	pointsToSpend?: number;
	/** Apply the customer's CRM tier benefit as an order discount. */
	applyTierBenefits?: boolean;
}

interface ReturnBody {
	lines: { sku: string; quantity: number }[];
	reason: string;
	actorId?: string;
}

interface ExchangeBody {
	returnedLines: { sku: string; quantity: number }[];
	newLines: OrderLineInput[];
	category?: string;
	reason: string;
	actorId?: string;
}

interface BuyBackBody {
	warehouseId: string;
	sku: string;
	quantity: number;
	amount: number;
	customerId?: string;
	orderId?: string;
	tradeInValuationId?: string;
	actorId?: string;
}

interface BuildOrderBody {
	buildProductId: string;
	selections: { slotKey: string; sku: string }[];
	warehouseId: string;
	customerId?: string;
	quantity?: number;
	actorId?: string;
}

interface CompleteBuildOrderBody {
	shiftId: string;
	paymentMethod: PaymentMethod;
	vatRate?: number;
	actorId?: string;
	unitSerial?: string;
	componentSerials?: Record<string, string>;
}

/**
 * POS API (POS): shifts, checkout (the cross-module sale), orders,
 * receipts and returns. Checkout and returns run through
 * PosCheckoutService so stock, accounting and CRM stay consistent.
 */
@Controller({ path: "orgs/:orgId/pos", version: "1" })
export class PosSalesController {
	constructor(
		@Inject(PosSalesService) private readonly pos: PosSalesService,
		@Inject(PosCheckoutService)
		private readonly checkoutService: PosCheckoutService,
	) {}

	@Post("shifts")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async openShift(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: OpenShiftBody,
	) {
		return {
			data: this.pos.openShift(orgId, body, {
				actorId: body.actorId ?? body.cashierId,
			}),
		};
	}

	@Get("shifts")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async listShifts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("cashierId") cashierId?: string,
		@Query("status") status?: "open" | "closed",
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.pos.listShifts(
				orgId,
				{ cashierId, status, search },
				{ page, pageSize },
			),
		};
	}

	@Get("shifts/:shiftId")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async getShift(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("shiftId", new ParseUUIDPipe()) shiftId: string,
	) {
		return { data: this.pos.getShift(orgId, shiftId) };
	}

	@Post("shifts/:shiftId/close")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async closeShift(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("shiftId", new ParseUUIDPipe()) shiftId: string,
		@Body()
		body: { closingCash?: number; countedCash?: number; actorId?: string },
	) {
		return {
			data: this.pos.closeShift(orgId, shiftId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("orders")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async checkout(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CheckoutBody,
	) {
		const result = await this.checkoutService.checkout(orgId, {
			...body,
			actorId: body.actorId ?? "pos-terminal",
		});
		return { data: result };
	}

	@Get("orders")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async listOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("shiftId") shiftId?: string,
		@Query("customerId") customerId?: string,
		@Query("status") status?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.pos.listOrders(
				orgId,
				{ shiftId, customerId, status, search },
				{ page, pageSize },
			),
		};
	}

	@Get("orders/:orderId")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async getOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.pos.getOrder(orgId, orderId) };
	}

	@Get("orders/:orderId/receipt")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async receipt(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.pos.getReceipt(orgId, orderId) };
	}

	/** POS-DEVICE-01: live state for the customer-facing second screen. */
	@Get("orders/:orderId/display-state")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async displayState(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.pos.getOrderDisplayState(orgId, orderId) };
	}

	/** POS-UPSELL-01: rule-based upsell suggestions for a catalog product. */
	@Get("products/:productId/upsell-suggestions")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async upsellSuggestions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("limit") limit?: string,
	) {
		return {
			data: await this.pos.getUpsellSuggestions(orgId, productId, {
				warehouseId,
				limit: limit === undefined ? undefined : Number(limit),
			}),
		};
	}

	/** PIM-02: whole combos still sellable at one warehouse, with the limiting components. */
	@Get("products/:productId/combo-availability")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async comboAvailability(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
		@Query("warehouseId") warehouseId: string,
	) {
		return {
			data: await this.pos.getComboAvailability(
				orgId,
				productId,
				warehouseId,
			),
		};
	}

	@Post("orders/:orderId/returns")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async processReturn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: ReturnBody,
	) {
		const result = await this.checkoutService.processReturn(orgId, {
			orderId,
			lines: body.lines,
			reason: body.reason,
			actorId: body.actorId ?? "pos-terminal",
		});
		return { data: result };
	}

	@Get("orders/:orderId/returns")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async listReturns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.pos.listReturns(orgId, orderId) };
	}

	// ── Exchanges & buy-backs (GAP-12) ──────────────────────────────────

	@Post("orders/:orderId/exchanges")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async createExchange(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: ExchangeBody,
	) {
		return {
			data: this.pos.createExchange(
				orgId,
				{ ...body, orderId },
				{ actorId: body.actorId ?? "pos-terminal" },
			),
		};
	}

	@Get("orders/:orderId/exchanges")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async listExchanges(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.pos.listExchanges(orgId, orderId) };
	}

	@Post("buy-backs")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async createBuyBack(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BuyBackBody,
	) {
		return {
			data: this.pos.createBuyBack(orgId, body, {
				actorId: body.actorId ?? "pos-terminal",
			}),
		};
	}

	@Get("buy-backs")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async listBuyBacks(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId?: string,
		@Query("orderId") orderId?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.pos.listBuyBacks(
				orgId,
				{ customerId, orderId, search },
				{ page, pageSize },
			),
		};
	}

	// ── Build-to-order (GAP-16) ─────────────────────────────────────

	@Post("build-orders")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async createBuildOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BuildOrderBody,
	) {
		return {
			data: await this.pos.createBuildOrder(orgId, body, {
				actorId: body.actorId ?? "pos-terminal",
			}),
		};
	}

	@Get("build-orders")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async listBuildOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: "reserved" | "completed" | "cancelled",
		@Query("customerId") customerId?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.pos.listBuildOrders(
				orgId,
				{ status, customerId, search },
				{ page, pageSize },
			),
		};
	}

	@Get("build-orders/:buildOrderId")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.read")
	async getBuildOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("buildOrderId", new ParseUUIDPipe()) buildOrderId: string,
	) {
		return { data: this.pos.getBuildOrder(orgId, buildOrderId) };
	}

	@Post("build-orders/:buildOrderId/complete")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async completeBuildOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("buildOrderId", new ParseUUIDPipe()) buildOrderId: string,
		@Body() body: CompleteBuildOrderBody,
	) {
		const result = await this.checkoutService.completeBuildOrder(orgId, {
			buildOrderId,
			shiftId: body.shiftId,
			paymentMethod: body.paymentMethod,
			vatRate: body.vatRate,
			actorId: body.actorId ?? "pos-terminal",
			unitSerial: body.unitSerial,
			componentSerials: body.componentSerials,
		});
		return { data: result };
	}

	@Post("build-orders/:buildOrderId/cancel")
	@SetMetadata(POS_SALES_PERMISSION, "pos-sales.manage")
	async cancelBuildOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("buildOrderId", new ParseUUIDPipe()) buildOrderId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.pos.cancelBuildOrder(orgId, buildOrderId, {
				actorId: body?.actorId ?? "pos-terminal",
			}),
		};
	}
}
