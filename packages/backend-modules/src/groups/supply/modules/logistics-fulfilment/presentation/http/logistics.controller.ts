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
import { LogisticsService } from "../../application/logistics.service";
import { LogisticsUp26Service } from "../../application/up26-p1.service";
import type { RateQuoteInput } from "../../application/logistics.service";
import type {
	ShipmentSourceType,
	ShipmentStatus,
} from "../../domain/logistics";
import { LOGISTICS_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Logistics & Fulfilment API (LOG): carriers and their rate tables,
 * deterministic multi-carrier rate quotes, shipment dispatch and
 * tracking (including the carrier webhook ingress), label batches,
 * COD reconciliation and warehouse routing rules.
 */
@Controller({ path: "orgs/:orgId/logistics", version: "1" })
export class LogisticsController {
	constructor(
		@Inject(LogisticsService)
		private readonly logistics: LogisticsService,
		@Inject(LogisticsUp26Service)
		private readonly up26: LogisticsUp26Service,
	) {}

	@Post("carrier-comparison")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async up26Compare(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			zone: string;
			distanceKm: number;
			weightGrams: number;
			bulky?: boolean;
			orderValue?: number;
		},
	) {
		return { data: this.up26.compareCarriers(orgId, body) };
	}

	@Post("shipments/dispatch-and-label")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async up26DispatchLabel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { shipmentIds: unknown },
	) {
		return { data: this.up26.dispatchAndLabel(orgId, body) };
	}

	@Post("late-risk")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async up26LateRisk(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { notify?: boolean; channel?: string; at?: number },
	) {
		return { data: this.up26.lateRisk(orgId, body ?? {}) };
	}

	@Get("customer-notices")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async up26Notices(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listNotices(orgId) };
	}

	@Post("customer-notices/:noticeId/provider-result")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async up26NoticeResult(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("noticeId") noticeId: string,
		@Body() body: { sent: boolean },
	) {
		return { data: this.up26.recordNoticeResult(orgId, noticeId, body) };
	}

	// ── Carriers ────────────────────────────────────────────────────────

	@Post("carriers")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createCarrier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { code: string; name: string } & ActorBody,
	) {
		return {
			data: this.logistics.createCarrier(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("carriers")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async listCarriers(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.logistics.listCarriers(orgId) };
	}

	@Get("carriers/:carrierId")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async getCarrier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("carrierId", new ParseUUIDPipe()) carrierId: string,
	) {
		return { data: this.logistics.getCarrier(orgId, carrierId) };
	}

	@Patch("carriers/:carrierId")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async updateCarrier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("carrierId", new ParseUUIDPipe()) carrierId: string,
		@Body() body: { name?: string; active?: boolean } & ActorBody,
	) {
		return {
			data: this.logistics.updateCarrier(orgId, carrierId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("carriers/:carrierId")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async deleteCarrier(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("carrierId", new ParseUUIDPipe()) carrierId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.logistics.deleteCarrier(orgId, carrierId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("carriers/:carrierId/services")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createCarrierService(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("carrierId", new ParseUUIDPipe()) carrierId: string,
		@Body()
		body: {
			code: string;
			name: string;
			estimatedTransitHours: number;
		} & ActorBody,
	) {
		return {
			data: this.logistics.createCarrierService(orgId, carrierId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("rate-tables")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createRateTable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			carrierId: string;
			serviceId?: string;
			zone: string;
			minDistanceKm: number;
			maxDistanceKm: number;
			minWeightGrams?: number;
			maxWeightGrams?: number;
			baseFee: number;
			perKmFee?: number;
			perKgFee?: number;
			bulkySurcharge?: number;
		} & ActorBody,
	) {
		return {
			data: this.logistics.createRateTable(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("promises")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createPromise(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			carrierId: string;
			zone: string;
			minHours: number;
			maxHours: number;
		} & ActorBody,
	) {
		return {
			data: this.logistics.createPromise(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	// ── Rate quotes ─────────────────────────────────────────────────────

	@Post("rate-quotes")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async quoteRates(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: RateQuoteInput,
	) {
		return { data: this.logistics.quoteRates(orgId, body) };
	}

	// ── Shipments ───────────────────────────────────────────────────────

	@Post("shipments")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createShipment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sourceType?: ShipmentSourceType;
			sourceId?: string;
			carrierId?: string;
			serviceId?: string;
			warehouseId?: string;
			zone: string;
			distanceKm?: number;
			weightGrams?: number;
			bulky?: boolean;
			lines?: { sku: string; quantity: number }[];
			address: string;
			codAmount?: number;
			shippingFee?: number;
		} & ActorBody,
	) {
		return {
			data: this.logistics.createShipment(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("shipments")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async listShipments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: ShipmentStatus,
		@Query("carrierId") carrierId?: string,
		@Query("sourceType") sourceType?: ShipmentSourceType,
		@Query("sourceId") sourceId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.logistics.listShipments(
				orgId,
				{ status, carrierId, sourceType, sourceId },
				{ page, pageSize },
			),
		};
	}

	@Get("shipments/:shipmentId")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async getShipment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("shipmentId", new ParseUUIDPipe()) shipmentId: string,
	) {
		return { data: this.logistics.getShipment(orgId, shipmentId) };
	}

	@Post("shipments/bulk-dispatch")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async bulkDispatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { shipmentIds: string[] } & ActorBody,
	) {
		return {
			data: this.logistics.bulkDispatch(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("shipments/:shipmentId/cancel")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async cancelShipment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("shipmentId", new ParseUUIDPipe()) shipmentId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.logistics.cancelShipment(orgId, shipmentId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("shipments/:shipmentId/tracking")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async getTracking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("shipmentId", new ParseUUIDPipe()) shipmentId: string,
	) {
		return { data: this.logistics.getTracking(orgId, shipmentId) };
	}

	/**
	 * Carrier webhook ingress. In production this route is fronted by
	 * the carrier signature check at the API gateway; the handler
	 * itself is idempotent by the carrier's event id.
	 */
	@Post("tracking/webhooks/:carrierCode")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.webhook")
	async ingestWebhook(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("carrierCode") carrierCode: string,
		@Body()
		body: {
			eventId: string;
			trackingCode: string;
			status: string;
			note?: string;
			actualFee?: number;
			occurredAt?: number;
		},
	) {
		return {
			data: this.logistics.ingestCarrierWebhook(orgId, carrierCode, body),
		};
	}

	// ── Labels ──────────────────────────────────────────────────────────

	@Post("label-batches")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createLabelBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { shipmentIds: string[] } & ActorBody,
	) {
		return {
			data: this.logistics.createLabelBatch(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("label-batches/:batchId")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async getLabelBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("batchId", new ParseUUIDPipe()) batchId: string,
	) {
		return { data: this.logistics.getLabelBatch(orgId, batchId) };
	}

	// ── COD reconciliation ──────────────────────────────────────────────

	@Post("cod-reconciliations")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createCodReconciliation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			carrierId: string;
			shipmentIds: string[];
			remittedAmount: number;
		} & ActorBody,
	) {
		return {
			data: this.logistics.createCodReconciliation(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("cod-reconciliations")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async listCodReconciliations(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("carrierId") carrierId?: string,
		@Query("status") status?: "open" | "resolved",
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.logistics.listCodReconciliations(
				orgId,
				{ carrierId, status },
				{ page, pageSize },
			),
		};
	}

	@Post("cod-reconciliations/:reconciliationId/resolve")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async resolveCodReconciliation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("reconciliationId", new ParseUUIDPipe())
		reconciliationId: string,
		@Body() body: { note?: string } & ActorBody,
	) {
		return {
			data: this.logistics.resolveCodReconciliation(
				orgId,
				reconciliationId,
				body,
				{ actorId: body.actorId },
			),
		};
	}

	// ── Warehouse routing rules ─────────────────────────────────────────

	@Post("routing-rules")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async createRoutingRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			zone: string;
			warehouseId: string;
			distanceKm: number;
			priority?: number;
		} & ActorBody,
	) {
		return {
			data: this.logistics.createRoutingRule(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("routing-rules")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.read")
	async listRoutingRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("zone") zone?: string,
	) {
		return { data: this.logistics.listRoutingRules(orgId, zone) };
	}

	@Patch("routing-rules/:ruleId")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async updateRoutingRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body()
		body: {
			distanceKm?: number;
			priority?: number;
			active?: boolean;
		} & ActorBody,
	) {
		return {
			data: this.logistics.updateRoutingRule(orgId, ruleId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("routing-rules/:ruleId")
	@SetMetadata(LOGISTICS_PERMISSION, "logistics.manage")
	async deleteRoutingRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.logistics.deleteRoutingRule(orgId, ruleId, {
				actorId: body?.actorId,
			}),
		};
	}
}
