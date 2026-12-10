import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { AiCopilotService } from "../../application/ai-copilot.service";
import type { OcrDocumentPayload } from "../../application/ocr-adapter";
import type {
	AiQueryKind,
	ConversationMessageInput,
	DraftKind,
} from "../../domain/ai-copilot";
import { AI_COPILOT_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
	role?: string;
	scopes?: string[];
}

/**
 * AI Copilot API (AIC): document extraction over the OCR adapter
 * seam, accounting proposals with human approval, controlled
 * natural-language questions, purchase/transfer suggestions,
 * deterministic forecasts, anomaly scans, draft content and the
 * AIC-01 query log. Every handler declares its permission; approvals
 * additionally require the ai.approve permission.
 */
@Controller({ path: "orgs/:orgId/ai", version: "1" })
export class AiCopilotController {
	constructor(
		@Inject(AiCopilotService)
		private readonly ai: AiCopilotService,
	) {}

	// ── Documents & proposals ───────────────────────────────────────────

	@Post("documents/extract")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.manage")
	async extractDocument(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: OcrDocumentPayload & ActorBody,
	) {
		return {
			data: this.ai.extractDocument(orgId, body, {
				actorId: body.actorId,
				role: body.role,
				scopes: body.scopes,
			}),
		};
	}

	@Get("documents/:extractionId")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.read")
	async getDocument(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("extractionId", new ParseUUIDPipe()) extractionId: string,
	) {
		return { data: this.ai.getExtraction(orgId, extractionId) };
	}

	@Post("documents/:extractionId/accounting-proposal")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.manage")
	async createProposal(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("extractionId", new ParseUUIDPipe()) extractionId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.ai.createAccountingProposal(orgId, extractionId, {
				actorId: body?.actorId,
				role: body?.role,
				scopes: body?.scopes,
			}),
		};
	}

	@Post("accounting-proposals/:proposalId/approve")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.approve")
	async approveProposal(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("proposalId", new ParseUUIDPipe()) proposalId: string,
		@Body()
		body: { manualConfirmed?: boolean } & ActorBody = {},
	) {
		return {
			data: this.ai.approveProposal(orgId, proposalId, {
				actorId: body?.actorId,
				role: body?.role,
				scopes: body?.scopes,
				manualConfirmed: body?.manualConfirmed,
			}),
		};
	}

	@Post("accounting-proposals/:proposalId/reject")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.approve")
	async rejectProposal(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("proposalId", new ParseUUIDPipe()) proposalId: string,
		@Body() body: { note?: string } & ActorBody = {},
	) {
		return {
			data: this.ai.rejectProposal(orgId, proposalId, {
				actorId: body?.actorId,
				role: body?.role,
				scopes: body?.scopes,
				note: body?.note,
			}),
		};
	}

	// ── Questions, suggestions, forecasts, anomalies ────────────────────

	@Post("ask")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.ask")
	async ask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { question: string } & ActorBody,
	) {
		return {
			data: this.ai.ask(
				orgId,
				{
					question: body.question,
					role: body.role,
					scopes: body.scopes,
				},
				{ actorId: body.actorId },
			),
		};
	}

	@Get("suggestions")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.read")
	async listSuggestions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("windowDays") windowDays?: string,
	) {
		return {
			data: this.ai.getSuggestions(orgId, {
				windowDays: windowDays ? parseInt(windowDays, 10) : undefined,
			}),
		};
	}

	@Post("forecasts/run")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.manage")
	async runForecast(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { horizonDays?: number; windowDays?: number } & ActorBody = {},
	) {
		return {
			data: this.ai.runForecast(
				orgId,
				{
					horizonDays: body?.horizonDays,
					windowDays: body?.windowDays,
				},
				{ actorId: body?.actorId },
			),
		};
	}

	@Get("forecasts/:runId")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.read")
	async getForecast(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
	) {
		return { data: this.ai.getForecastRun(orgId, runId) };
	}

	@Get("anomalies")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.read")
	async listAnomalies(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.ai.scanAnomalies(orgId) };
	}

	// ── Drafts & the AIC-01 log ─────────────────────────────────────────

	@Post("drafts")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.manage")
	async createDraft(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			kind: DraftKind;
			context: Record<string, unknown>;
		} & ActorBody,
	) {
		return {
			data: this.ai.createDraft(
				orgId,
				{ kind: body.kind, context: body.context },
				{ actorId: body.actorId },
			),
		};
	}

	@Get("drafts")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.read")
	async listDrafts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kind") kind?: DraftKind,
	) {
		return { data: this.ai.listDrafts(orgId, { kind }) };
	}

	@Post("drafts/:draftId/approve")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.approve")
	async approveDraft(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("draftId", new ParseUUIDPipe()) draftId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.ai.approveDraft(orgId, draftId, {
				actorId: body?.actorId,
				role: body?.role,
				scopes: body?.scopes,
			}),
		};
	}

	@Post("conversations/summarize")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.ask")
	async summarizeConversation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { messages: ConversationMessageInput[] } & ActorBody,
	) {
		return {
			data: this.ai.summarizeConversation(
				orgId,
				{ messages: body?.messages },
				{ actorId: body?.actorId, role: body?.role },
			),
		};
	}

	@Get("audit-log")
	@SetMetadata(AI_COPILOT_PERMISSION, "ai.read")
	async listAuditLog(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kind") kind?: AiQueryKind,
		@Query("blocked") blocked?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.ai.listAuditLog(
				orgId,
				{
					kind,
					blocked:
						blocked === undefined ? undefined : blocked === "true",
				},
				{ page, pageSize },
			),
		};
	}
}
