import type {
	AccountingProposal,
	AiDocumentExtraction,
	AiQueryLog,
	AnomalyAlert,
	DraftContent,
	ForecastRun,
	Suggestion,
} from "../domain/ai-copilot";

/**
 * Storage contract for the AI copilot module. The copilot keeps only
 * its own working artefacts; business data stays with the owning
 * modules and is read through their services. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface AiCopilotStore {
	insertExtraction(extraction: AiDocumentExtraction): void;
	listExtractions(tenantId: string): AiDocumentExtraction[];
	findExtraction(
		tenantId: string,
		extractionId: string,
	): AiDocumentExtraction | undefined;
	findExtractionByInvoice(
		tenantId: string,
		invoiceNumber: string,
		supplierTaxCode?: string,
	): AiDocumentExtraction | undefined;
	insertProposal(proposal: AccountingProposal): void;
	updateProposal(proposal: AccountingProposal): void;
	listProposals(tenantId: string): AccountingProposal[];
	findProposal(
		tenantId: string,
		proposalId: string,
	): AccountingProposal | undefined;
	findProposalByExtraction(
		tenantId: string,
		extractionId: string,
	): AccountingProposal | undefined;
	insertQueryLog(log: AiQueryLog): void;
	listQueryLogs(tenantId: string): AiQueryLog[];
	insertSuggestion(suggestion: Suggestion): void;
	listSuggestions(tenantId: string): Suggestion[];
	findSuggestionByKey(tenantId: string, key: string): Suggestion | undefined;
	rememberSuggestionKey(
		tenantId: string,
		key: string,
		suggestionId: string,
	): void;
	insertForecastRun(run: ForecastRun): void;
	findForecastRun(tenantId: string, runId: string): ForecastRun | undefined;
	insertAnomaly(alert: AnomalyAlert): void;
	listAnomalies(tenantId: string): AnomalyAlert[];
	findAnomalyByKey(tenantId: string, key: string): AnomalyAlert | undefined;
	rememberAnomalyKey(tenantId: string, key: string, alertId: string): void;
	insertDraft(draft: DraftContent): void;
	updateDraft(draft: DraftContent): void;
	findDraft(tenantId: string, draftId: string): DraftContent | undefined;
	listDrafts(tenantId: string): DraftContent[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory AiCopilotStore keyed by tenant. */
export class InMemoryAiCopilotStore implements AiCopilotStore {
	private readonly extractions = new Map<string, AiDocumentExtraction[]>();
	private readonly proposals = new Map<string, AccountingProposal[]>();
	private readonly queryLogs = new Map<string, AiQueryLog[]>();
	private readonly suggestions = new Map<string, Suggestion[]>();
	private readonly suggestionKeys = new Map<string, string>();
	private readonly forecastRuns = new Map<string, ForecastRun[]>();
	private readonly anomalies = new Map<string, AnomalyAlert[]>();
	private readonly anomalyKeys = new Map<string, string>();
	private readonly drafts = new Map<string, DraftContent[]>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	insertExtraction(extraction: AiDocumentExtraction): void {
		this.push(this.extractions, extraction.tenantId, extraction);
	}
	listExtractions(tenantId: string): AiDocumentExtraction[] {
		return this.all(this.extractions, tenantId);
	}
	findExtraction(
		tenantId: string,
		extractionId: string,
	): AiDocumentExtraction | undefined {
		return this.listExtractions(tenantId).find(
			(e) => e.id === extractionId,
		);
	}
	findExtractionByInvoice(
		tenantId: string,
		invoiceNumber: string,
		supplierTaxCode?: string,
	): AiDocumentExtraction | undefined {
		return this.listExtractions(tenantId).find(
			(e) =>
				e.invoiceNumber === invoiceNumber &&
				(supplierTaxCode === undefined ||
					e.supplierTaxCode === supplierTaxCode),
		);
	}

	insertProposal(proposal: AccountingProposal): void {
		this.push(this.proposals, proposal.tenantId, proposal);
	}
	updateProposal(proposal: AccountingProposal): void {
		const list = this.proposals.get(tenantKey(proposal.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === proposal.id);
		if (index >= 0) list[index] = proposal;
	}
	listProposals(tenantId: string): AccountingProposal[] {
		return this.all(this.proposals, tenantId);
	}
	findProposal(
		tenantId: string,
		proposalId: string,
	): AccountingProposal | undefined {
		return this.listProposals(tenantId).find((p) => p.id === proposalId);
	}
	findProposalByExtraction(
		tenantId: string,
		extractionId: string,
	): AccountingProposal | undefined {
		return this.listProposals(tenantId).find(
			(p) => p.extractionId === extractionId,
		);
	}

	insertQueryLog(log: AiQueryLog): void {
		this.push(this.queryLogs, log.tenantId, log);
	}
	listQueryLogs(tenantId: string): AiQueryLog[] {
		return this.all(this.queryLogs, tenantId);
	}

	insertSuggestion(suggestion: Suggestion): void {
		this.push(this.suggestions, suggestion.tenantId, suggestion);
	}
	listSuggestions(tenantId: string): Suggestion[] {
		return this.all(this.suggestions, tenantId);
	}
	findSuggestionByKey(tenantId: string, key: string): Suggestion | undefined {
		const id = this.suggestionKeys.get(`${tenantKey(tenantId)}:${key}`);
		return id === undefined
			? undefined
			: this.listSuggestions(tenantId).find((s) => s.id === id);
	}
	/** Records the dedupe key for a freshly inserted suggestion. */
	rememberSuggestionKey(
		tenantId: string,
		key: string,
		suggestionId: string,
	): void {
		this.suggestionKeys.set(`${tenantKey(tenantId)}:${key}`, suggestionId);
	}

	insertForecastRun(run: ForecastRun): void {
		this.push(this.forecastRuns, run.tenantId, run);
	}
	findForecastRun(tenantId: string, runId: string): ForecastRun | undefined {
		return this.all(this.forecastRuns, tenantId).find(
			(r) => r.id === runId,
		);
	}

	insertAnomaly(alert: AnomalyAlert): void {
		this.push(this.anomalies, alert.tenantId, alert);
	}
	listAnomalies(tenantId: string): AnomalyAlert[] {
		return this.all(this.anomalies, tenantId);
	}
	findAnomalyByKey(tenantId: string, key: string): AnomalyAlert | undefined {
		const id = this.anomalyKeys.get(`${tenantKey(tenantId)}:${key}`);
		return id === undefined
			? undefined
			: this.listAnomalies(tenantId).find((a) => a.id === id);
	}
	/** Records the dedupe key for a freshly inserted anomaly alert. */
	rememberAnomalyKey(tenantId: string, key: string, alertId: string): void {
		this.anomalyKeys.set(`${tenantKey(tenantId)}:${key}`, alertId);
	}

	insertDraft(draft: DraftContent): void {
		this.push(this.drafts, draft.tenantId, draft);
	}
	updateDraft(draft: DraftContent): void {
		const list = this.drafts.get(tenantKey(draft.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === draft.id);
		if (index >= 0) list[index] = draft;
	}
	findDraft(
		tenantId: string,
		draftId: string,
	): DraftContent | undefined {
		return this.listDrafts(tenantId).find((d) => d.id === draftId);
	}
	listDrafts(tenantId: string): DraftContent[] {
		return this.all(this.drafts, tenantId);
	}
}
