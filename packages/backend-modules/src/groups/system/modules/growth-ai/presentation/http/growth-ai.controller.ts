import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import type {
	AiModelCapability,
	GrowthActionKind,
} from "../../domain/growth-ai";
import type { InboxChannel } from "../../domain/engagement";
import { GrowthAiService } from "../../application/growth-ai.service";
import { GROWTH_AI_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
	role?: string;
}

/**
 * Growth AI core API (GRW-NC01..NC03, GRW-01/02/03/09): the model &
 * prompt registry with per-tenant AI cost metering, the tenant
 * safety policy and incident log, the shared human-in-the-loop
 * action queue (draft → approve → execute through the host module →
 * audit), seasonal demand events, demand forecasts with reorder
 * proposals, Vietnamese natural-language commands, the AI inbox and
 * CDP churn insights. Approvals require the growth-ai.approve
 * permission; nothing executes while an action is pending.
 */
@Controller({ path: "orgs/:orgId/growth-ai", version: "1" })
export class GrowthAiController {
	constructor(
		@Inject(GrowthAiService)
		private readonly growth: GrowthAiService,
	) {}

	// ── NC01: registry, prompts, usage ──────────────────────────────────

	@Post("models")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async registerModel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			key: string;
			displayName: string;
			capability: AiModelCapability;
			provider?: string;
			costPer1kInputTokens: number;
			costPer1kOutputTokens: number;
		} & ActorBody,
	) {
		return {
			data: this.growth.registerModel(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("models")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listModels(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.growth.listModels(orgId) };
	}

	@Post("prompts")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async registerPrompt(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			key: string;
			template: string;
			toolAllowlist?: string[];
		} & ActorBody,
	) {
		return {
			data: this.growth.registerPrompt(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("prompts")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listPrompts(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.growth.listPrompts(orgId) };
	}

	@Post("usage")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async recordUsage(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			modelKey: string;
			operation: string;
			inputText: string;
			outputText: string;
		} & ActorBody,
	) {
		this.growth.recordUsage(orgId, (body ?? {}) as typeof body, { actorId: body?.actorId });
		return { data: { recorded: true } };
	}

	@Get("usage/summary")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async usageSummary(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.growth.usageSummary(orgId) };
	}

	// ── NC03: policy + incidents ────────────────────────────────────────

	@Get("policy")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async getPolicy(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.growth.getPolicy(orgId) };
	}

	@Put("policy")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async updatePolicy(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			killSwitch?: boolean;
			minConfidenceToExecute?: number;
			blockedKinds?: GrowthActionKind[];
			inboxAutomationLevel?: "suggest" | "draft" | "auto";
			inboxAutoSendMinConfidence?: number;
		} & ActorBody,
	) {
		return {
			data: this.growth.updatePolicy(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("incidents")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async reportIncident(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { detail: string; actionId?: string } & ActorBody,
	) {
		return {
			data: this.growth.recordIncident(
				orgId,
				{
					kind: "operator-report",
					actionId: body?.actionId,
					detail: body?.detail,
				},
				{ actorId: body?.actorId },
			),
		};
	}

	@Get("incidents")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listIncidents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: this.growth.listIncidents(orgId, { page, pageSize }) };
	}

	// ── NC02: the action queue ──────────────────────────────────────────

	@Post("actions")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async createAction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			kind: GrowthActionKind;
			source:
				| "forecast"
				| "command"
				| "inbox"
				| "document"
				| "pricing"
				| "transfer"
				| "reconciliation"
				| "social";
			title: string;
			explanation: string;
			payload: Record<string, unknown>;
			confidence: number;
		} & ActorBody,
	) {
		return {
			data: this.growth.createAction(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("actions")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listActions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("kind") kind?: string,
		@Query("source") source?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.growth.listActions(
				orgId,
				{ status, kind, source },
				{ page, pageSize },
			),
		};
	}

	@Get("actions/:actionId")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async getAction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("actionId", new ParseUUIDPipe()) actionId: string,
	) {
		return { data: this.growth.getAction(orgId, actionId) };
	}

	@Post("actions/:actionId/approve")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.approve")
	async approveAction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("actionId", new ParseUUIDPipe()) actionId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.growth.approveAction(orgId, actionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("actions/:actionId/reject")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.approve")
	async rejectAction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("actionId", new ParseUUIDPipe()) actionId: string,
		@Body() body: { note?: string } & ActorBody = {},
	) {
		return {
			data: this.growth.rejectAction(orgId, actionId, {
				actorId: body?.actorId,
				note: body?.note,
			}),
		};
	}

	// ── GRW-02: natural-language commands ───────────────────────────────

	@Post("commands")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async submitCommand(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { text: string } & ActorBody,
	) {
		return {
			data: this.growth.submitCommand(
				orgId,
				{ text: body?.text },
				{ actorId: body?.actorId },
			),
		};
	}

	// ── GRW-01: seasonal events + forecasts ─────────────────────────────

	@Get("seasonal-events")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listSeasonalEvents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.growth.listSeasonalEvents(orgId) };
	}

	@Post("seasonal-events")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async createSeasonalEvent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			startDate: string;
			endDate: string;
			upliftFactor: number;
		} & ActorBody,
	) {
		return {
			data: this.growth.createSeasonalEvent(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("seasonal-events/:eventId")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async deleteSeasonalEvent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("eventId", new ParseUUIDPipe()) eventId: string,
	) {
		return { data: this.growth.deleteSeasonalEvent(orgId, eventId) };
	}

	@Post("forecasts/run")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async runForecast(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { windowDays?: number; horizonDays?: number } & ActorBody = {},
	) {
		return {
			data: this.growth.runForecast(
				orgId,
				{
					windowDays: body?.windowDays,
					horizonDays: body?.horizonDays,
				},
				{ actorId: body?.actorId },
			),
		};
	}

	@Get("forecasts/:runId")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async getForecast(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
	) {
		return { data: this.growth.getForecastRun(orgId, runId) };
	}

	@Post("forecasts/:runId/reorder-proposals")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async createReorderProposals(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.growth.createReorderProposals(orgId, runId, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── GRW-03: AI inbox ────────────────────────────────────────────────

	@Post("inbox/messages")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async ingestInboxMessage(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			channel: InboxChannel;
			conversationId: string;
			customerId?: string;
			text: string;
			productName?: string;
			shopName?: string;
		} & ActorBody,
	) {
		return {
			data: this.growth.ingestInboxMessage(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("inbox/messages")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listInboxMessages(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("intent") intent?: string,
		@Query("channel") channel?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.growth.listInboxMessages(
				orgId,
				{ status, intent, channel },
				{ page, pageSize },
			),
		};
	}

	@Get("inbox/stats")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async inboxStats(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.growth.inboxStats(orgId) };
	}

	// ── GRW-09: CDP insights ────────────────────────────────────────────

	@Post("cdp/refresh")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async refreshInsights(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { windowDays?: number } & ActorBody = {},
	) {
		return {
			data: this.growth.refreshInsights(
				orgId,
				{ windowDays: body?.windowDays },
				{ actorId: body?.actorId },
			),
		};
	}

	@Get("cdp/customers")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listInsights(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("segment") segment?: string,
		@Query("minChurnRisk") minChurnRisk?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.growth.listInsights(
				orgId,
				{
					segment,
					minChurnRisk:
						minChurnRisk === undefined
							? undefined
							: parseFloat(minChurnRisk),
				},
				{ page, pageSize },
			),
		};
	}

	@Get("cdp/segments")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async segmentSummary(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.growth.segmentSummary(orgId) };
	}

	@Post("cdp/customers/:customerId/winback-offer")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async createWinbackOffer(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId") customerId: string,
		@Body()
		body: {
			channel?: "zalo" | "sms" | "email";
			maxDiscountPercent?: number;
			validDays?: number;
		} & ActorBody = {},
	) {
		return {
			data: this.growth.createWinbackOffer(
				orgId,
				customerId,
				{
					channel: body?.channel,
					maxDiscountPercent: body?.maxDiscountPercent,
					validDays: body?.validDays,
				},
				{ actorId: body?.actorId },
			),
		};
	}
}
