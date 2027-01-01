import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { GetMetricsSnapshot } from "../../application/get-metrics";
import { ListModules } from "../../application/list-modules";
import { Up26OperationsService } from "../../application/up26-operations.service";
import type { OfflineOperationStatus } from "../../application/up26-operations.service";
import { TRACE_READ_PERMISSION } from "./permission";

/**
 * Operations read API (ARCH-18): tenant metrics snapshot and the module
 * registry. Both are read-only platform views guarded by
 * architecture-operations.read.
 */
@Controller({ path: "orgs/:orgId/operations", version: "1" })
export class OperationsController {
	constructor(
		@Inject(GetMetricsSnapshot)
		private readonly metrics: GetMetricsSnapshot,
		@Inject(ListModules) private readonly modules: ListModules,
		@Inject(Up26OperationsService)
		private readonly up26: Up26OperationsService,
	) {}

	@Get("metrics")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
	async metricsSnapshot(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.metrics.execute(orgId) };
	}

	@Get("modules")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
	async moduleRegistry() {
		return { data: this.modules.execute() };
	}

	// ── ARCH-UP26: offline sync, health, backup drills ────────────────

	@Post("offline-sync/batch")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.manage")
	async submitOfflineBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: Parameters<Up26OperationsService["submitOfflineBatch"]>[1],
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.up26.submitOfflineBatch(orgId, body, { actorId }) };
	}

	@Get("offline-sync/operations")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
	async listOfflineOperations(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: OfflineOperationStatus,
		@Query("deviceId") deviceId?: string,
	) {
		return {
			data: this.up26.listOfflineOperations(orgId, { status, deviceId }),
		};
	}

	@Post("offline-sync/operations/:clientOpId/complete")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.manage")
	async completeOfflineOperation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("clientOpId") clientOpId: string,
		@Body()
		body: Parameters<Up26OperationsService["completeOfflineOperation"]>[2],
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.up26.completeOfflineOperation(orgId, clientOpId, body, { actorId }),
		};
	}

	@Get("health")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
	async health(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.health(orgId) };
	}

	@Post("backup-schedules")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.manage")
	async createBackupSchedule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: Parameters<Up26OperationsService["createBackupSchedule"]>[1],
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.up26.createBackupSchedule(orgId, body, { actorId }) };
	}

	@Get("backup-schedules")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
	async listBackupSchedules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.up26.listBackupSchedules(orgId) };
	}

	@Post("backup-schedules/run-due")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.manage")
	async runDueBackupDrills(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.up26.runDueBackupDrills(orgId, Date.now(), { actorId }) };
	}

	@Get("backup-drills")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.read")
	async listBackupDrills(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listBackupDrills(orgId) };
	}

	@Post("backup-drills/:drillId/complete")
	@SetMetadata(TRACE_READ_PERMISSION, "architecture-operations.manage")
	async completeBackupDrill(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("drillId", new ParseUUIDPipe()) drillId: string,
		@Body()
		body: Parameters<Up26OperationsService["completeBackupDrill"]>[2],
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.up26.completeBackupDrill(orgId, drillId, body, { actorId }) };
	}
}
