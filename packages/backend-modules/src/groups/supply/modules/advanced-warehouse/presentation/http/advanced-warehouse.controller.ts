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
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { AdvancedWarehouseService } from "../../application/advanced-warehouse.service";
import type {
	CountSessionStatus,
	PickTaskStatus,
} from "../../domain/advanced-warehouse";
import { ADVANCED_WAREHOUSE_PERMISSION } from "./permission";

/**
 * Advanced warehouse API (WMS): layout (zones/bins/assignments),
 * putaway suggestions, picking tasks and cycle counts. Quantities are
 * always resolved against the inventory ledger by the service.
 */
@Controller({ path: "orgs/:orgId/warehouse", version: "1" })
export class AdvancedWarehouseController {
	constructor(
		@Inject(AdvancedWarehouseService)
		private readonly warehouse: AdvancedWarehouseService,
	) {}

	@Post("zones")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async createZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			warehouseId: string;
			code: string;
			name: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.createZone(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("zones")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async listZones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
	) {
		return { data: this.warehouse.listZones(orgId, { warehouseId }) };
	}

	@Get("zones/:zoneId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async getZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("zoneId", new ParseUUIDPipe()) zoneId: string,
	) {
		return { data: this.warehouse.getZone(orgId, zoneId) };
	}

	@Patch("zones/:zoneId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async updateZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("zoneId", new ParseUUIDPipe()) zoneId: string,
		@Body()
		body: {
			code?: string;
			name?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.updateZone(orgId, zoneId, body ?? {}, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Delete("zones/:zoneId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async deleteZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("zoneId", new ParseUUIDPipe()) zoneId: string,
		@Body() body?: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.warehouse.deleteZone(orgId, zoneId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("bins")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async createBin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			zoneId: string;
			code: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.createBin(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("bins")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async listBins(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("zoneId") zoneId?: string,
	) {
		return {
			data: this.warehouse.listBins(orgId, { warehouseId, zoneId }),
		};
	}

	@Get("bins/:binId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async getBin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("binId", new ParseUUIDPipe()) binId: string,
	) {
		return { data: this.warehouse.getBin(orgId, binId) };
	}

	@Patch("bins/:binId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async updateBin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("binId", new ParseUUIDPipe()) binId: string,
		@Body()
		body: {
			code?: string;
			zoneId?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.updateBin(orgId, binId, body ?? {}, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Delete("bins/:binId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async deleteBin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("binId", new ParseUUIDPipe()) binId: string,
		@Body() body?: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.warehouse.deleteBin(orgId, binId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Put("assignments")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async assignBin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			binId: string;
			sku: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.assignBin(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("assignments")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async listAssignments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("sku") sku?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.warehouse.listAssignments(
				orgId,
				{ warehouseId, sku },
				{ page, pageSize },
			),
		};
	}

	@Get("putaway-suggestions")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async listPutawaySuggestions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("sku") sku?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.warehouse.listPutawaySuggestions(
				orgId,
				{ warehouseId, sku },
				{ page, pageSize },
			),
		};
	}

	@Post("pick-tasks")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async createPickTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			warehouseId: string;
			referenceType: string;
			referenceId: string;
			lines: { sku: string; quantity: number }[];
			actorId?: string;
		},
	) {
		return {
			data: this.warehouse.createPickTask(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("pick-tasks")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async listPickTasks(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("status") status?: PickTaskStatus,
		@Query("referenceId") referenceId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.warehouse.listPickTasks(
				orgId,
				{ warehouseId, status, referenceId },
				{ page, pageSize },
			),
		};
	}

	@Get("pick-tasks/:taskId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async getPickTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
	) {
		return { data: this.warehouse.getPickTask(orgId, taskId) };
	}

	@Post("pick-tasks/:taskId/confirm")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async confirmPickTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.warehouse.confirmPickTask(orgId, taskId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("pick-tasks/:taskId/cancel")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async cancelPickTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
		@Body() body?: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.warehouse.cancelPickTask(orgId, taskId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("count-sessions")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async createCountSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			warehouseId: string;
			skus?: string[];
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.createCountSession(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("count-sessions")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async listCountSessions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("status") status?: CountSessionStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.warehouse.listCountSessions(
				orgId,
				{ warehouseId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("count-sessions/:sessionId")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async getCountSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
	) {
		return { data: this.warehouse.getCountSession(orgId, sessionId) };
	}

	@Post("count-sessions/:sessionId/counts")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async recordCount(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Body()
		body: {
			sku: string;
			countedQuantity: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.recordCount(orgId, sessionId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("count-sessions/:sessionId/close")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async closeCountSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.warehouse.closeCountSession(orgId, sessionId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("pick-waves")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async createPickWave(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			warehouseId: string;
			taskIds?: string[];
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.createPickWave(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("pick-waves/:waveId/scan")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async scanPickWave(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("waveId", new ParseUUIDPipe()) waveId: string,
		@Body()
		body: {
			scannedCode: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.scanPickWave(orgId, waveId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("fefo-promotions")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.read")
	async fefoPromotions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId: string,
		@Query("withinDays") withinDays?: string,
	) {
		return {
			data: this.warehouse.fefoPromotionSuggestions(orgId, {
				warehouseId,
				withinDays: withinDays ? Number(withinDays) : undefined,
			}),
		};
	}

	@Post("cycle-counts/by-location")
	@SetMetadata(ADVANCED_WAREHOUSE_PERMISSION, "advanced-warehouse.manage")
	async cycleCountByLocation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			warehouseId: string;
			binCount?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.warehouse.createCycleCountByLocation(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}
}
