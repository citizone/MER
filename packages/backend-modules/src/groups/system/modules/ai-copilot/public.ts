export { AiCopilotModule } from "./ai-copilot.module";
export {
	AiCopilotService,
	AI_ACCOUNT_MAPPING,
	DRAFT_KINDS,
	parseSalesOrderDraftContext,
} from "./application/ai-copilot.service";
export type {
	AiCopilotServiceDeps,
	CallOptions,
	SalesOrderDraftContext,
} from "./application/ai-copilot.service";
export { InMemoryAiCopilotStore } from "./application/ai-copilot-store";
export type { AiCopilotStore } from "./application/ai-copilot-store";
export { DeterministicMockOcrAdapter } from "./application/ocr-adapter";
export type {
	DocumentExtractorAdapter,
	OcrDocumentPayload,
	OcrExtractionResult,
} from "./application/ocr-adapter";
export { SENSITIVE_AI_SCOPES } from "./domain/ai-copilot";
export type {
	AccountingProposal,
	AccountingProposalStatus,
	AiDocumentExtraction,
	AiDocumentType,
	AiExtractionStatus,
	AiQueryKind,
	AiQueryLog,
	AiScope,
	AnomalyAlert,
	AnomalyKind,
	ConversationCommitment,
	ConversationMessageInput,
	ConversationNextAction,
	ConversationSummary,
	DraftContent,
	DraftKind,
	ExtractedLine,
	ExtractionIssue,
	ExtractionIssueCode,
	ForecastDay,
	ForecastRun,
	ProposalJournalLine,
	Suggestion,
	SuggestionKind,
} from "./domain/ai-copilot";
export { AI_COPILOT_PERMISSION } from "./presentation/http/permission";
