import { merGet, merPost, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// ai-copilot API surface (frontend Phase 6 — FE-15 system screens).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/ai-copilot/
// domain/ai-copilot.ts): the copilot is a shared assistance layer,
// not a data owner — document extractions over the OCR adapter seam
// as such), accounting proposals a human approves or rejects before
// anything reaches the ledger, controlled natural-language questions,
// purchase/transfer suggestions, deterministic forecasts, anomaly
// alerts, draft content and the AIC-01 query/action log.
//
// ─────────────────────────────────────────────────────────────────────────────

export type AiDocumentType =
  | "purchase-invoice"
  | "sales-invoice"
  | "receipt"
  | "other";

export type AiScope =
  | "sales"
  | "inventory"
  | "purchasing"
  | "accounting"
  | "payroll"
  | "cost";

export interface ExtractedLine {
  description: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  confidence: number;
}

export interface ExtractionIssue {
  code:
    | "total-mismatch"
    | "duplicate-invoice"
    | "missing-tax-code"
    | "unmatched-line"
    | "low-confidence";
  message: string;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
  lineIndex?: number;
}

export type AiExtractionStatus = "extracted" | "needs-confirmation";

export interface AiDocumentExtraction {
  id: string;
  tenantId: string;
  documentType: AiDocumentType;
  invoiceNumber?: string;
  supplierName?: string;
  supplierTaxCode?: string;
  issueDate?: number;
  lines: ExtractedLine[];
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
  declaredTotalAmount?: number;
  confidence: number;
  issues: ExtractionIssue[];
  status: AiExtractionStatus;
  requiresManualConfirmation: boolean;
  adapterName: string;
  createdBy?: string;
  createdAt: number;
}

export interface ProposalJournalLine {
  accountCode: string;
  debit: number;
  credit: number;
}

export type AccountingProposalStatus = "pending" | "approved" | "rejected";

export interface AccountingProposal {
  id: string;
  tenantId: string;
  extractionId: string;
  memo: string;
  lines: ProposalJournalLine[];
  totalDebit: number;
  totalCredit: number;
  status: AccountingProposalStatus;
  journalEntryId?: string;
  decidedBy?: string;
  decidedAt?: number;
  decisionNote?: string;
  createdBy?: string;
  createdAt: number;
}

export type AiQueryKind =
  | "extract"
  | "proposal"
  | "proposal-decision"
  | "ask"
  | "suggestion"
  | "forecast"
  | "anomaly-scan"
  | "draft";

export interface AiQueryLog {
  id: string;
  tenantId: string;
  kind: AiQueryKind;
  actorId?: string;
  role?: string;
  scope: AiScope;
  question?: string;
  blocked: boolean;
  detail?: string;
  correlationId?: string;
  createdAt: number;
}

export type SuggestionKind = "purchase" | "transfer";

export interface AiSuggestion {
  id: string;
  tenantId: string;
  kind: SuggestionKind;
  sku: string;
  warehouseId: string;
  targetWarehouseId?: string;
  supplierId?: string;
  available: number;
  dailySales: number;
  daysOfCover: number | null;
  leadTimeDays: number;
  suggestedQuantity: number;
  reason: string;
  reasonKey?: string;
  reasonParams?: Record<string, string | number>;
  createdAt: number;
}

export interface ForecastDay {
  date: string;
  amount: number;
}

export interface ForecastRun {
  id: string;
  tenantId: string;
  horizonDays: number;
  windowDays: number;
  method: string;
  baselineDailyAverage: number;
  history: ForecastDay[];
  forecast: ForecastDay[];
  totalForecast: number;
  stockRisks: { sku: string; warehouseId: string; daysOfCover: number }[];
  createdBy?: string;
  createdAt: number;
}

export type AnomalyKind =
  | "revenue-drop"
  | "revenue-spike"
  | "stock-out-risk"
  | "stock-overstock";

export interface AnomalyAlert {
  id: string;
  tenantId: string;
  kind: AnomalyKind;
  metric: string;
  observedValue: number;
  baselineValue: number;
  deviationRatio: number;
  detail: string;
  detailKey?: string;
  detailParams?: Record<string, string | number>;
  createdAt: number;
}

export type DraftKind =
  | "product-description"
  | "debt-reminder"
  | "customer-reply"
  | "sales-order";

export interface DraftContent {
  id: string;
  tenantId: string;
  kind: DraftKind;
  title: string;
  body: string;
  status: "draft" | "approved";
  approvedOrderId?: string;
  context?: Record<string, unknown>;
  createdBy?: string;
  createdAt: number;
}

export interface AskResult {
  question?: string;
  answer?: string;
  answerKey?: string;
  answerParams?: Record<string, string | number>;
  figures?: Record<string, number>;
  sources?: { module: string; metric: string }[];
  [key: string]: unknown;
}

const base = (orgId: string) => `/orgs/${orgId}/ai`;

export const aiOrgId = (): string => getDefaultOrgId();

function pageResult<T>(
  data: any,
  page: number,
  pageSize: number
): PageResult<T> {
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

// ── Documents & proposals ──────────────────────────────────────────────────
export async function extractDocument(
  orgId: string,
  body: Record<string, unknown>
): Promise<AiDocumentExtraction> {
    return merPost<AiDocumentExtraction>(`${base(orgId)}/documents/extract`, body);
}

export async function getExtraction(
  orgId: string,
  extractionId: string
): Promise<AiDocumentExtraction> {
    return merGet<AiDocumentExtraction>(`${base(orgId)}/documents/${encodeURIComponent(extractionId)}`);
}

export async function createProposal(
  orgId: string,
  extractionId: string
): Promise<AccountingProposal> {
    return merPost<AccountingProposal>(
    `${base(orgId)}/documents/${encodeURIComponent(extractionId)}/accounting-proposal`,
    {}
  );
}

export async function decideProposal(
  orgId: string,
  proposalId: string,
  decision: "approve" | "reject",
  body: { manualConfirmed?: boolean; note?: string } = {}
): Promise<AccountingProposal> {
    return merPost<AccountingProposal>(
    `${base(orgId)}/accounting-proposals/${encodeURIComponent(proposalId)}/${encodeURIComponent(decision)}`,
    body
  );
}

// ── Ask, suggestions, forecasts, anomalies ─────────────────────────────────
export async function askAi(
  orgId: string,
  question: string,
  scopes?: AiScope[]
): Promise<AskResult> {
    return merPost<AskResult>(`${base(orgId)}/ask`, { question, scopes });
}

export async function listSuggestions(orgId: string): Promise<AiSuggestion[]> {
    const data: any = await merGet<any>(`${base(orgId)}/suggestions`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function runForecast(
  orgId: string,
  body: { horizonDays?: number; windowDays?: number } = {}
): Promise<ForecastRun> {
    return merPost<ForecastRun>(`${base(orgId)}/forecasts/run`, body);
}

export async function getForecast(
  orgId: string,
  runId: string
): Promise<ForecastRun> {
    return merGet<ForecastRun>(`${base(orgId)}/forecasts/${encodeURIComponent(runId)}`);
}

export async function listAnomalies(orgId: string): Promise<AnomalyAlert[]> {
    const data: any = await merGet<any>(`${base(orgId)}/anomalies`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Drafts & audit log ─────────────────────────────────────────────────────
export async function listDrafts(
  orgId: string,
  kind?: DraftKind
): Promise<DraftContent[]> {
    const data: any = await merGet<any>(`${base(orgId)}/drafts`, {
    params: kind ? { kind } : {},
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createDraft(
  orgId: string,
  body: { kind: DraftKind; context: Record<string, unknown> }
): Promise<DraftContent> {
    return merPost<DraftContent>(`${base(orgId)}/drafts`, body);
}

export async function listAiAuditLog(
  orgId: string,
  filter: { kind?: AiQueryKind; blocked?: boolean } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AiQueryLog>> {
    const data: any = await merGet<any>(`${base(orgId)}/audit-log`, {
    params: { ...filter, page, pageSize },
  });
  return pageResult<AiQueryLog>(data, page, pageSize);
}

export async function approveDraft(orgId: string, draftId: string) {
  return merPost<{ draft: DraftContent; alreadyApproved: boolean }>(`${base(orgId)}/drafts/${draftId}/approve`, {});
}
