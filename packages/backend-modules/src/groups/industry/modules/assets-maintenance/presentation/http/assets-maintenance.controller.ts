import { paginateListIfRequested } from "@mer/backend-platform";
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
import { AssetsMaintenanceService } from "../../application/assets-maintenance.service";
import { Up26AssetsService } from "../../application/up26-assets.service";
import type {
	AssetStatus,
	MaintenanceTicketStatus,
} from "../../domain/assets-maintenance";
import { ASSETS_MAINTENANCE_PERMISSION } from "./permission";

interface AssetBody {
	code: string;
	name: string;
	category: string;
	purchasedAt: number;
	purchasePrice: number;
	depreciationMonths: number;
	departmentId?: string;
	location?: string;
	actorId?: string;
}

/**
 * Assets & maintenance API (AST): the asset register, straight-line
 * depreciation, maintenance schedules with a due check, and work
 * tickets. Literal sub-paths (schedules, maintenance) are declared
 * before the :assetId routes so they are never captured by them.
 */
@Controller({ path: "orgs/:orgId/assets", version: "1" })
export class AssetsMaintenanceController {
	constructor(
		@Inject(AssetsMaintenanceService)
		private readonly assets: AssetsMaintenanceService,
		@Inject(Up26AssetsService)
		private readonly up26: Up26AssetsService,
	) {}

	@Post()
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async createAsset(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: AssetBody,
	) {
		return {
			data: this.assets.createAsset(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get()
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async listAssets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: AssetStatus,
		@Query("category") category?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.assets.listAssets(
				orgId,
				{ status, category },
				{ page, pageSize },
			),
		};
	}

	@Post("schedules")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async createSchedule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			assetId: string;
			intervalMonths: number;
			firstDueAt?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.assets.createSchedule(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("schedules")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async listSchedules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("assetId") assetId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.assets.listSchedules(orgId, { assetId }),
				page,
				pageSize,
			),
		};
	}

	@Post("schedules/check-due")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async checkMaintenanceDue(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { at?: number; actorId?: string },
	) {
		return {
			data: this.assets.checkMaintenanceDue(
				orgId,
				{ at: body?.at },
				{ actorId: body?.actorId },
			),
		};
	}

	@Post("maintenance")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async createTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			assetId: string;
			title: string;
			description?: string;
			assigneeId?: string;
			scheduleId?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.assets.createTicket(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("maintenance")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async listTickets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("assetId") assetId?: string,
		@Query("status") status?: MaintenanceTicketStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.assets.listTickets(
				orgId,
				{ assetId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("maintenance/:ticketId")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async getTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ticketId", new ParseUUIDPipe()) ticketId: string,
	) {
		return { data: this.assets.getTicket(orgId, ticketId) };
	}

	@Post("maintenance/:ticketId/start")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async startTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ticketId", new ParseUUIDPipe()) ticketId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.assets.startTicket(orgId, ticketId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("maintenance/:ticketId/complete")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async completeTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ticketId", new ParseUUIDPipe()) ticketId: string,
		@Body() body: { cost: number; actorId?: string },
	) {
		return {
			data: this.assets.completeTicket(orgId, ticketId, body, {
				actorId: body.actorId,
			}),
		};
	}

	// ── AST-UP26 literal routes (before :assetId) ─────────────────────

	@Get("lookup/qr")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async lookupByQr(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("payload") payload: string,
	) {
		return { data: this.up26.lookupByQr(orgId, payload) };
	}

	@Get("reminders")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async maintenanceReminders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("withinDays") withinDays?: string,
	) {
		return {
			data: this.up26.maintenanceReminders(orgId, {
				withinDays:
					withinDays === undefined ? undefined : Number(withinDays),
			}),
		};
	}

	@Get("idle")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async idleAssets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("idleDays") idleDays?: string,
	) {
		return {
			data: this.up26.idleAssets(orgId, {
				idleDays: idleDays === undefined ? undefined : Number(idleDays),
			}),
		};
	}

	@Get("depreciation-journal-proposals")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async listJournalProposals(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.up26.listJournalProposals(orgId) };
	}

	@Get(":assetId")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async getAsset(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
	) {
		return { data: this.assets.getAsset(orgId, assetId) };
	}

	@Patch(":assetId")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async updateAsset(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
		@Body()
		body: {
			name?: string;
			category?: string;
			location?: string;
			departmentId?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.assets.updateAsset(orgId, assetId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post(":assetId/retire")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async retireAsset(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.assets.retireAsset(orgId, assetId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get(":assetId/depreciation")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async getDepreciation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
		@Query("at") at?: string,
	) {
		return {
			data: this.assets.getDepreciation(
				orgId,
				assetId,
				at === undefined ? undefined : Number(at),
			),
		};
	}

	@Get(":assetId/qr")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async qrPayload(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
	) {
		return { data: this.up26.qrPayload(orgId, assetId) };
	}

	@Post(":assetId/usage")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async recordUsage(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
		@Body() body: Parameters<Up26AssetsService["recordUsage"]>[2],
	) {
		return { data: this.up26.recordUsage(orgId, assetId, body) };
	}

	@Post(":assetId/usage-plan")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async setUsagePlan(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
		@Body() body: Parameters<Up26AssetsService["setUsagePlan"]>[2],
	) {
		return { data: this.up26.setUsagePlan(orgId, assetId, body) };
	}

	@Get(":assetId/lifecycle-cost")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.read")
	async lifecycleCost(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
	) {
		return { data: this.up26.lifecycleCost(orgId, assetId) };
	}

	@Post(":assetId/depreciation-journal-proposal")
	@SetMetadata(ASSETS_MAINTENANCE_PERMISSION, "assets-maintenance.manage")
	async depreciationJournalProposal(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assetId", new ParseUUIDPipe()) assetId: string,
		@Body()
		body: Parameters<Up26AssetsService["depreciationJournalProposal"]>[2],
	) {
		return {
			data: this.up26.depreciationJournalProposal(orgId, assetId, body),
		};
	}
}
