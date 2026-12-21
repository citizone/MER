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
import { ManufacturingQualityService } from "../../application/manufacturing-quality.service";
import { ManufacturingUp26Service } from "../../application/up26-p1.service";
import type {
	BomLine,
	ProductionOrderStatus,
	QcCriterionResult,
	QualityDisposition,
} from "../../domain/manufacturing-quality";
import { MANUFACTURING_QUALITY_PERMISSION } from "./permission";

/**
 * Manufacturing & quality API (MRP): BOMs, production orders, the QC
 * gate and quality-hold resolution.
 */
@Controller({ path: "orgs/:orgId/manufacturing", version: "1" })
export class ManufacturingQualityController {
	constructor(
		@Inject(ManufacturingQualityService)
		private readonly mrp: ManufacturingQualityService,
		@Inject(ManufacturingUp26Service)
		private readonly up26: ManufacturingUp26Service,
	) {}

	@Post("bom-explosion")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async up26Explode(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			productSku: string;
			quantity?: number;
			materialPrices?: Record<string, number>;
			substitutes?: Record<string, { sku: string; factor?: number }>;
		},
	) {
		return { data: this.up26.explodeBom(orgId, body) };
	}

	@Post("production-plan")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async up26Plan(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			capacityPerDay: number;
			startDate?: string;
			dueDates?: Record<string, string>;
		},
	) {
		return { data: this.up26.productionPlan(orgId, body) };
	}

	@Post("lot-traces")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async up26LotTrace(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			finishedLot: string;
			productSku: string;
			productionOrderId?: string;
			materials: { sku: string; lot: string; quantity: number }[];
		},
	) {
		return { data: this.up26.registerLotTrace(orgId, body) };
	}

	@Get("lot-traces/finished/:finishedLot")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async up26TraceFinished(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("finishedLot") finishedLot: string,
	) {
		return { data: this.up26.traceFinishedLot(orgId, finishedLot) };
	}

	@Get("lot-traces/material/:materialLot")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async up26TraceMaterial(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("materialLot") materialLot: string,
	) {
		return { data: this.up26.traceMaterialLot(orgId, materialLot) };
	}

	@Post("boms")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async createBom(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { productSku: string; lines: BomLine[]; actorId?: string },
	) {
		return {
			data: this.mrp.createBom(orgId, body, { actorId: body.actorId }),
		};
	}

	@Put("boms")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async upsertBom(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { productSku: string; lines: BomLine[]; actorId?: string },
	) {
		return {
			data: this.mrp.upsertBom(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("boms")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async listBoms(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.mrp.listBoms(orgId),
				page,
				pageSize,
			),
		};
	}

	@Get("boms/:bomId")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async getBom(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("bomId", new ParseUUIDPipe()) bomId: string,
	) {
		return { data: this.mrp.getBom(orgId, bomId) };
	}

	@Post("orders")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async createOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			bomId: string;
			warehouseId: string;
			plannedQuantity: number;
			actorId?: string;
		},
	) {
		return {
			data: this.mrp.createOrder(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("orders")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async listOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: ProductionOrderStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.mrp.listOrders(orgId, { status }, { page, pageSize }),
		};
	}

	@Get("orders/:orderId")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async getOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.mrp.getOrder(orgId, orderId) };
	}

	@Post("orders/:orderId/start")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async startOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.mrp.startOrder(orgId, orderId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("orders/:orderId/qc")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async recordQc(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: {
			criteria: QcCriterionResult[];
			checkedBy?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.mrp.recordQc(orgId, orderId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("orders/:orderId/qc")
	@SetMetadata(MANUFACTURING_QUALITY_PERMISSION, "manufacturing-quality.read")
	async listQcChecks(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.mrp.listQcChecks(orgId, orderId) };
	}

	@Post("orders/:orderId/resolve-hold")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async resolveQualityHold(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: { disposition: QualityDisposition; actorId?: string },
	) {
		return {
			data: this.mrp.resolveQualityHold(orgId, orderId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("orders/:orderId/complete")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async completeOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { producedQuantity: number; actorId?: string },
	) {
		return {
			data: this.mrp.completeOrder(orgId, orderId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("orders/:orderId/cancel")
	@SetMetadata(
		MANUFACTURING_QUALITY_PERMISSION,
		"manufacturing-quality.manage",
	)
	async cancelOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.mrp.cancelOrder(orgId, orderId, {
				actorId: body?.actorId,
			}),
		};
	}
}
