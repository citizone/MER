import { paginateListIfRequested } from "@mer/backend-platform";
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
import { StrategyOkrService } from "../../application/strategy-okr.service";
import type {
	DecisionStatus,
	InitiativeStatus,
	ObjectiveStatus,
	OkrDirection,
} from "../../domain/strategy-okr";
import { STRATEGY_OKR_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Strategy & OKR API (STR): the objective tree with cascade
 * allocation, key results with versioned targets, evidenced
 * check-ins, the deterministic cycle scorecard, initiatives linked
 * to their source objects by id, and the executive decision log.
 * Every handler declares its permission.
 */
@Controller({ path: "orgs/:orgId/okr", version: "1" })
export class StrategyOkrController {
	constructor(
		@Inject(StrategyOkrService)
		private readonly okr: StrategyOkrService,
	) {}

	// ── Objectives ─────────────────────────────────────────────────────

	@Post("objectives")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.manage")
	async createObjective(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			cycleId: string;
			title: string;
			description?: string;
			ownerId: string;
			parentObjectiveId?: string;
			unit?: string;
			direction?: OkrDirection;
			weight?: number;
			allocationTarget?: number;
			status?: ObjectiveStatus;
		} & ActorBody,
	) {
		return {
			data: this.okr.createObjective(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("objectives")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async listObjectives(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("cycleId") cycleId?: string,
		@Query("parentObjectiveId") parentObjectiveId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.okr.listObjectives(orgId, { cycleId, parentObjectiveId }),
				page,
				pageSize,
			),
		};
	}

	@Get("objectives/:objectiveId")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async getObjective(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectiveId", new ParseUUIDPipe()) objectiveId: string,
	) {
		return { data: this.okr.getObjective(orgId, objectiveId) };
	}

	@Patch("objectives/:objectiveId")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.manage")
	async updateObjective(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectiveId", new ParseUUIDPipe()) objectiveId: string,
		@Body()
		body: {
			title?: string;
			description?: string;
			ownerId?: string;
			parentObjectiveId?: string | null;
			unit?: string;
			direction?: OkrDirection;
			weight?: number;
			allocationTarget?: number;
			status?: ObjectiveStatus;
		} & ActorBody,
	) {
		return {
			data: this.okr.updateObjective(orgId, objectiveId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("objectives/:objectiveId")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.manage")
	async deleteObjective(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectiveId", new ParseUUIDPipe()) objectiveId: string,
	) {
		this.okr.deleteObjective(orgId, objectiveId);
		return { data: { deleted: true } };
	}

	// ── Key results & check-ins ────────────────────────────────────────

	@Post("objectives/:objectiveId/key-results")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.manage")
	async createKeyResult(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectiveId", new ParseUUIDPipe()) objectiveId: string,
		@Body()
		body: {
			title: string;
			metricKey?: string;
			unit: string;
			direction?: OkrDirection;
			baseline: number;
			target: number;
			currentValue?: number;
			weight?: number;
		} & ActorBody,
	) {
		return {
			data: this.okr.createKeyResult(orgId, objectiveId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("objectives/:objectiveId/key-results")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async listKeyResults(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectiveId", new ParseUUIDPipe()) objectiveId: string,
	) {
		return { data: this.okr.listKeyResults(orgId, objectiveId) };
	}

	@Patch("key-results/:keyResultId")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.manage")
	async updateKeyResult(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("keyResultId", new ParseUUIDPipe()) keyResultId: string,
		@Body()
		body: {
			title?: string;
			currentValue?: number;
			target?: number;
			targetChangeReason?: string;
			weight?: number;
			unit?: string;
		} & ActorBody,
	) {
		return {
			data: this.okr.updateKeyResult(orgId, keyResultId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("key-results/:keyResultId/check-ins")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.act")
	async recordCheckIn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("keyResultId", new ParseUUIDPipe()) keyResultId: string,
		@Body()
		body: {
			value: number;
			confidence: number;
			note?: string;
			blocker?: string;
		} & ActorBody,
	) {
		return {
			data: this.okr.recordCheckIn(orgId, keyResultId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("key-results/:keyResultId/check-ins")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async listCheckIns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("keyResultId", new ParseUUIDPipe()) keyResultId: string,
	) {
		return { data: this.okr.listCheckIns(orgId, keyResultId) };
	}

	// ── Scorecard ──────────────────────────────────────────────────────

	@Get("cycles/:cycleId/scorecard")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async getCycleScorecard(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cycleId") cycleId: string,
	) {
		return { data: this.okr.getCycleScorecard(orgId, cycleId) };
	}

	// ── Initiatives ────────────────────────────────────────────────────

	@Post("objectives/:objectiveId/initiatives")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.manage")
	async createInitiative(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectiveId", new ParseUUIDPipe()) objectiveId: string,
		@Body()
		body: {
			title: string;
			ownerId: string;
			status?: InitiativeStatus;
			linkedProjectId?: string;
			linkedTaskId?: string;
			linkedCampaignId?: string;
		} & ActorBody,
	) {
		return {
			data: this.okr.createInitiative(orgId, objectiveId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("objectives/:objectiveId/initiatives")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async listInitiatives(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectiveId", new ParseUUIDPipe()) objectiveId: string,
	) {
		return { data: this.okr.listInitiatives(orgId, objectiveId) };
	}

	// ── Decision log ───────────────────────────────────────────────────

	@Post("decisions")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.manage")
	async createDecision(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			title: string;
			keyResultId?: string;
			kpiMetric?: string;
			hypothesis?: string;
			evidenceSource?: string;
			ownerId: string;
			reviewCycle: string;
		} & ActorBody,
	) {
		return {
			data: this.okr.createDecision(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("decisions")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async listDecisions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: DecisionStatus,
		@Query("keyResultId") keyResultId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: paginateListIfRequested(this.okr.listDecisions(orgId, { status, keyResultId }), page, pageSize) };
	}

	@Post("decisions/:decisionId/review")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.act")
	async reviewDecision(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("decisionId", new ParseUUIDPipe()) decisionId: string,
		@Body()
		body: {
			outcome: "achieved" | "missed";
			action?: "continue" | "adjust" | "stop";
			nextReviewCycle?: string;
		} & ActorBody,
	) {
		return {
			data: this.okr.reviewDecision(orgId, decisionId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("kpi-sync")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.act")
	async kpiSync(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { metrics: { metricKey: string; value: number }[]; confidence?: number } & ActorBody) {
		return { data: this.okr.syncKeyResultsFromKpis(orgId, body, { actorId: body?.actorId }) };
	}

	@Post("scenarios/simulate")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async simulate(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { baseRevenue: number; baseCost: number; scenarios: { name: string; revenueChangePct: number; costChangePct: number }[] }) {
		return { data: this.okr.simulateScenario(orgId, body) };
	}

	@Get("decisions/verification-board")
	@SetMetadata(STRATEGY_OKR_PERMISSION, "okr.read")
	async verificationBoard(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("cycleId") cycleId?: string) {
		return { data: this.okr.decisionVerificationBoard(orgId, { cycleId }) };
	}
}
