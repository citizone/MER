import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { CommerceOrdersService } from "../../application/commerce-orders.service";
import type { CreateOrderInput } from "../../application/commerce-orders.service";
import type {
	OrderPaymentMethod,
	OrderStatus,
	PaymentStatus,
	ReturnRequestStatus,
} from "../../domain/commerce-orders";
import { COMMERCE_ORDERS_PERMISSION } from "./permission";

/**
 * Commerce Orders API: admin order management (list/detail/lifecycle/
 * tracking/notes/returns/dashboard) plus public order tracking by
 * code + checkout phone. Orders are normally created by checkout;
 * POST /orders exists for admin/manual orders.
 */
@Controller({ path: "orgs/:orgId/commerce-orders", version: "1" })
export class CommerceOrdersController {
	constructor(
		@Inject(CommerceOrdersService)
		private readonly orders: CommerceOrdersService,
	) {}

	@Get("track")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async trackOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("code") code: string,
		@Query("phone") phone: string,
	) {
		// Minimised public view (same shape as the mer-platform
		// order-track): the order code is sequential and the phone is
		// often known, so the full order (address, email, notes,
		// internal ids) must never be the tracking response.
		const order = this.orders.trackOrder(orgId, code, phone);
		return {
			data: {
				code: order.code,
				status: order.status,
				paymentStatus: order.paymentStatus,
				paymentMethod: order.paymentMethod,
				trackingCode: order.trackingCode ?? null,
				carrier: order.carrier ?? null,
				items: order.items.map((item) => ({
					sku: item.sku,
					name: item.name,
					quantity: item.quantity,
					unitPriceVnd: item.unitPriceVnd,
					lineTotalVnd: item.lineTotalVnd,
				})),
				totals: order.totals,
				createdAt: order.createdAt,
				updatedAt: order.updatedAt,
			},
		};
	}

	@Post("orders")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.manage")
	async createOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateOrderInput & { actorId?: string },
	) {
		return {
			// Staff/manual order (commerce-orders.manage): lines the
			// price authority cannot price keep their declared price,
			// flagged manual; catalog lines are still server-priced.
			data: await this.orders.createOrder(orgId, body, {
				actorId: body?.actorId,
				allowManualPrice: true,
			}),
		};
	}

	@Get("orders")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.read")
	async listOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: OrderStatus,
		@Query("paymentStatus") paymentStatus?: PaymentStatus,
		@Query("paymentMethod") paymentMethod?: OrderPaymentMethod,
		@Query("customerId") customerId?: string,
		@Query("phone") phone?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.orders.listOrders(
				orgId,
				{
					status,
					paymentStatus,
					paymentMethod,
					customerId,
					phone,
					search,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("dashboard")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.orders.dashboard(orgId) };
	}

	@Get("orders/:orderId")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.read")
	async getOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.orders.getOrder(orgId, orderId) };
	}

	@Patch("orders/:orderId/status")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.manage")
	async transition(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { status: OrderStatus; note?: string; actorId?: string },
	) {
		return {
			data: this.orders.transition(orgId, orderId, body?.status, {
				note: body?.note,
				actorId: body?.actorId,
			}),
		};
	}

	@Post("orders/:orderId/cancel")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.manage")
	async cancelOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { reason: string; actorId?: string },
	) {
		return {
			data: this.orders.cancelOrder(orgId, orderId, body?.reason, {
				actorId: body?.actorId,
			}),
		};
	}

	@Patch("orders/:orderId/tracking")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.manage")
	async setTracking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: { trackingCode: string; carrier?: string; actorId?: string },
	) {
		return {
			data: this.orders.setTracking(orgId, orderId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("orders/:orderId/notes")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.manage")
	async addNote(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: {
			note: string;
			visibility?: "admin" | "customer";
			actorId?: string;
		},
	) {
		return {
			data: this.orders.addNote(orgId, orderId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("orders/:orderId/return-requests")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.manage")
	async createReturnRequest(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: {
			reason: string;
			items: { orderItemId: string; quantity: number }[];
			actorId?: string;
		},
	) {
		return {
			data: this.orders.createReturnRequest(orgId, orderId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Patch("orders/:orderId/return-requests/:returnRequestId")
	@SetMetadata(COMMERCE_ORDERS_PERMISSION, "commerce-orders.manage")
	async updateReturnRequest(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Param("returnRequestId", new ParseUUIDPipe()) returnRequestId: string,
		@Body()
		body: {
			status: ReturnRequestStatus;
			adminNote?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.orders.updateReturnRequest(
				orgId,
				orderId,
				returnRequestId,
				body,
				{ actorId: body?.actorId },
			),
		};
	}
}
