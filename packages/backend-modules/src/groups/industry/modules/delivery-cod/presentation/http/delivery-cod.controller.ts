import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { DeliveryCodService } from "../../application/delivery-cod.service";
import { DeliveryCodUp26Service } from "../../application/up26-p1.service";
import type {
	DeliverySourceType,
	DeliveryStatus,
} from "../../domain/delivery-cod";
import { DELIVERY_COD_PERMISSION } from "./permission";

interface DeliveryBody {
	sourceType: DeliverySourceType;
	sourceId: string;
	address: string;
	shippingFee?: number;
	codAmount?: number;
	shipperId?: string;
	shipperName?: string;
	actorId?: string;
}

/**
 * Delivery & COD API (LOG): deliveries over POS/B2B/omnichannel
 * orders, the transport lifecycle with proof of delivery, and COD
 * reconciliation per shipper.
 */
@Controller({ path: "orgs/:orgId/delivery", version: "1" })
export class DeliveryCodController {
	constructor(
		@Inject(DeliveryCodService)
		private readonly delivery: DeliveryCodService,
		@Inject(DeliveryCodUp26Service)
		private readonly up26: DeliveryCodUp26Service,
	) {}

	@Post("cod/reconcile-batch")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async up26ReconcileBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			shipperId?: string;
			shipperName?: string;
			lines: { deliveryId: string; collectedAmount: number }[];
			settleMatched?: boolean;
		},
	) {
		return { data: this.up26.reconcileBatch(orgId, body) };
	}

	@Post("cod/settlement-schedule")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async up26SetSchedule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { weekday: number; cutoffHour?: number },
	) {
		return { data: this.up26.setSettlementSchedule(orgId, body) };
	}

	@Get("cod/settlement-calendar")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async up26Calendar(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("shipperId") shipperId?: string,
		@Query("shipperName") shipperName?: string,
	) {
		return {
			data: this.up26.settlementCalendar(orgId, {
				shipperId,
				shipperName,
			}),
		};
	}

	@Get("failure-alerts")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async up26FailureAlerts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.up26.failureAlerts(orgId) };
	}

	@Post("deliveries")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async createDelivery(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: DeliveryBody,
	) {
		return {
			data: this.delivery.createDelivery(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("deliveries")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async listDeliveries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sourceType") sourceType?: DeliverySourceType,
		@Query("sourceId") sourceId?: string,
		@Query("status") status?: DeliveryStatus,
		@Query("shipperId") shipperId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.delivery.listDeliveries(
				orgId,
				{ sourceType, sourceId, status, shipperId },
				{ page, pageSize },
			),
		};
	}

	@Get("deliveries/:deliveryId")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async getDelivery(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
	) {
		return { data: this.delivery.getDelivery(orgId, deliveryId) };
	}

	@Post("deliveries/:deliveryId/assign")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async assignShipper(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
		@Body()
		body: { shipperId?: string; shipperName?: string; actorId?: string },
	) {
		return {
			data: this.delivery.assignShipper(orgId, deliveryId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("deliveries/:deliveryId/pick")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async markPicked(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.delivery.markPicked(orgId, deliveryId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("deliveries/:deliveryId/dispatch")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async markDispatched(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.delivery.markDispatched(orgId, deliveryId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("deliveries/:deliveryId/deliver")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async markDelivered(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
		@Body()
		body: { receiverName: string; note?: string; actorId?: string },
	) {
		return {
			data: this.delivery.markDelivered(orgId, deliveryId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("deliveries/:deliveryId/fail")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async markFailed(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
		@Body() body: { reason: string; actorId?: string },
	) {
		return {
			data: this.delivery.markFailed(orgId, deliveryId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("deliveries/:deliveryId/return")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async markReturned(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("deliveryId", new ParseUUIDPipe()) deliveryId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.delivery.markReturned(orgId, deliveryId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("cod/summary")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async getCodSummary(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("shipperId") shipperId?: string,
		@Query("shipperName") shipperName?: string,
	) {
		return {
			data: this.delivery.getCodSummary(orgId, {
				shipperId,
				shipperName,
			}),
		};
	}

	@Post("cod/remittances")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async createRemittance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			shipperId?: string;
			shipperName?: string;
			deliveryIds: string[];
			remittedAmount: number;
			actorId?: string;
		},
	) {
		return {
			data: this.delivery.createRemittance(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("cod/remittances")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async listRemittances(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("shipperId") shipperId?: string,
		@Query("shipperName") shipperName?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.delivery.listRemittances(
				orgId,
				{ shipperId, shipperName },
				{ page, pageSize },
			),
		};
	}

	// ── Fee tables & SLA windows (GAP-10) ───────────────────────────────

	@Post("fee-tables")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async createFeeTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			zone: string;
			minDistanceKm: number;
			maxDistanceKm: number;
			minOrderValue?: number;
			maxOrderValue?: number;
			baseFee: number;
			perKmFee?: number;
			bulkySurcharge?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.delivery.createFeeTable(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("fee-tables")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async listFeeTables(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("zone") zone?: string,
	) {
		return { data: this.delivery.listFeeTables(orgId, zone) };
	}

	@Get("fee-tables/:feeTableId")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async getFeeTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("feeTableId", new ParseUUIDPipe()) feeTableId: string,
	) {
		return { data: this.delivery.getFeeTable(orgId, feeTableId) };
	}

	@Patch("fee-tables/:feeTableId")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async updateFeeTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("feeTableId", new ParseUUIDPipe()) feeTableId: string,
		@Body()
		body: {
			name?: string;
			baseFee?: number;
			perKmFee?: number;
			bulkySurcharge?: number;
			active?: boolean;
			actorId?: string;
		},
	) {
		return {
			data: this.delivery.updateFeeTable(orgId, feeTableId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("fee-tables/:feeTableId")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async deleteFeeTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("feeTableId", new ParseUUIDPipe()) feeTableId: string,
		@Body() body: { actorId?: string } = {},
	) {
		return {
			data: this.delivery.deleteFeeTable(orgId, feeTableId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("sla-windows")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async createSlaWindow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			zone: string;
			minDistanceKm: number;
			maxDistanceKm: number;
			promisedHours: number;
			cutoffHour?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.delivery.createSlaWindow(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("sla-windows")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async listSlaWindows(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("zone") zone?: string,
	) {
		return { data: this.delivery.listSlaWindows(orgId, zone) };
	}

	@Get("sla-windows/:slaWindowId")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.read")
	async getSlaWindow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slaWindowId", new ParseUUIDPipe()) slaWindowId: string,
	) {
		return { data: this.delivery.getSlaWindow(orgId, slaWindowId) };
	}

	@Patch("sla-windows/:slaWindowId")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async updateSlaWindow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slaWindowId", new ParseUUIDPipe()) slaWindowId: string,
		@Body()
		body: {
			name?: string;
			promisedHours?: number;
			active?: boolean;
			actorId?: string;
		},
	) {
		return {
			data: this.delivery.updateSlaWindow(orgId, slaWindowId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("sla-windows/:slaWindowId")
	@SetMetadata(DELIVERY_COD_PERMISSION, "delivery-cod.manage")
	async deleteSlaWindow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slaWindowId", new ParseUUIDPipe()) slaWindowId: string,
		@Body() body: { actorId?: string } = {},
	) {
		return {
			data: this.delivery.deleteSlaWindow(orgId, slaWindowId, {
				actorId: body?.actorId,
			}),
		};
	}
}
