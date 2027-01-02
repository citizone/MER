import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PurchasingService } from "../../application/purchasing.service";
import type { PurchaseOrderStatus } from "../../domain/purchasing";
import { PURCHASING_PERMISSION } from "./permission";
import { requireSessionActor } from "../../../../../../shared/session-actor";

interface SupplierBody {
	correlationId?: string;
	code: string;
	name: string;
	taxCode?: string;
	contactName?: string;
	email?: string;
	phone?: string;
	address?: string;
	paymentTermDays?: number;
	leadTimeDays?: number;
	actorId?: string;
}

interface OrderBody {
	correlationId?: string;
	supplierId: string;
	warehouseId: string;
	lines: {
		sku: string;
		quantity: number;
		unitCost: number;
		vatRate?: number;
	}[];
	expectedDate?: number;
	note?: string;
	actorId?: string;
}

/**
 * Purchasing API (PUR): suppliers, purchase orders and goods receipts.
 * Lists follow the ARCH-03 standard pagination; writes declare the
 * purchasing.manage permission.
 */
@Controller({ path: "orgs/:orgId/purchasing", version: "1" })
export class PurchasingController {
	constructor(
		@Inject(PurchasingService)
		private readonly purchasing: PurchasingService,
	) {}

	@Post("suppliers")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async createSupplier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: SupplierBody,
	) {
		return {
			data: this.purchasing.createSupplier(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("suppliers")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async listSuppliers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.purchasing.listSuppliers(
				orgId,
				{ search },
				{ page, pageSize },
			),
		};
	}

	@Get("suppliers/:supplierId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async getSupplier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("supplierId", new ParseUUIDPipe()) supplierId: string,
	) {
		return { data: this.purchasing.getSupplier(orgId, supplierId) };
	}

	@Patch("suppliers/:supplierId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async updateSupplier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("supplierId", new ParseUUIDPipe()) supplierId: string,
		@Body() body: Partial<SupplierBody>,
	) {
		return {
			data: this.purchasing.updateSupplier(orgId, supplierId, body, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Delete("suppliers/:supplierId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async deleteSupplier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("supplierId", new ParseUUIDPipe()) supplierId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Query("actorId") actorId?: string,
		@Query("correlationId") correlationId?: string,
	) {
		return {
			data: this.purchasing.deleteSupplier(orgId, supplierId, {
				actorId: actorHeader?.trim() || actorId,
				correlationId,
			}),
		};
	}

	@Post("orders")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async createOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: OrderBody,
	) {
		return {
			data: this.purchasing.createPurchaseOrder(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	/** PO committed vs receipt received chart series by day/week/month/quarter/year. */
	@Get("charts/time-series")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async getPurchasingTimeSeries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("granularity") granularity?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("supplierId") supplierId?: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("status") status?: string,
	) {
		return {
			data: this.purchasing.getPurchasingTimeSeries(orgId, {
				granularity,
				from,
				to,
				supplierId,
				warehouseId,
				status,
			}),
		};
	}

	/** PO value breakdown by supplier/status/warehouse for donut/bar. */
	@Get("charts/breakdown")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async getPurchasingBreakdown(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("groupBy") groupBy?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("limit") limit?: string,
	) {
		return {
			data: this.purchasing.getPurchasingBreakdown(orgId, {
				groupBy,
				from,
				to,
				limit,
			}),
		};
	}

	@Get("orders")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async listOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("supplierId") supplierId?: string,
		@Query("status") status?: PurchaseOrderStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.purchasing.listPurchaseOrders(
				orgId,
				{ supplierId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("orders/:orderId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async getOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.purchasing.getPurchaseOrder(orgId, orderId) };
	}

	@Patch("orders/:orderId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async updateOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: Partial<OrderBody>,
	) {
		return {
			data: this.purchasing.updatePurchaseOrder(
				orgId,
				orderId,
				body ?? {},
				{
					actorId: body?.actorId,
					correlationId: body?.correlationId,
				},
			),
		};
	}

	@Delete("orders/:orderId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async deleteOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Query("actorId") actorId?: string,
		@Query("correlationId") correlationId?: string,
	) {
		return {
			data: this.purchasing.deletePurchaseOrder(orgId, orderId, {
				actorId: actorHeader?.trim() || actorId,
				correlationId,
			}),
		};
	}

	@Post("orders/:orderId/approve")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async approveOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.purchasing.approvePurchaseOrder(orgId, orderId, {
				actorId: requireSessionActor(actorHeader),
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("orders/:orderId/cancel")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async cancelOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.purchasing.cancelPurchaseOrder(orgId, orderId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("orders/:orderId/receipts")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async receiveGoods(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: {
			lines: { sku: string; quantity: number }[];
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.purchasing.receiveGoods(
				orgId,
				orderId,
				{ lines: body.lines },
				{ actorId: body.actorId, correlationId: body.correlationId },
			),
		};
	}

	@Get("receipts")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async listReceipts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.purchasing.listReceipts(
				orgId,
				{ purchaseOrderId },
				{ page, pageSize },
			),
		};
	}
	@Get("draft-receipts")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async listDraftReceipts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.purchasing.listDraftReceipts(
				orgId,
				{ purchaseOrderId },
				{ page, pageSize },
			),
		};
	}

	@Get("receipts/:receiptId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async getReceipt(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("receiptId", new ParseUUIDPipe()) receiptId: string,
	) {
		return { data: this.purchasing.getReceipt(orgId, receiptId) };
	}

	@Post("orders/:orderId/returns")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async returnGoods(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: {
			lines: { sku: string; quantity: number }[];
			reason: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.purchasing.returnGoods(
				orgId,
				orderId,
				{ lines: body?.lines, reason: body?.reason },
				{ actorId: body?.actorId, correlationId: body?.correlationId },
			),
		};
	}

	@Get("returns")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async listReturns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("supplierId") supplierId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.purchasing.listReturns(
				orgId,
				{ purchaseOrderId, supplierId },
				{ page, pageSize },
			),
		};
	}

	@Get("returns/:returnId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async getReturn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("returnId", new ParseUUIDPipe()) returnId: string,
	) {
		return { data: this.purchasing.getReturn(orgId, returnId) };
	}
}
