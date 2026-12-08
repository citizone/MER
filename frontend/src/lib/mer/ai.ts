import { merGet, merPost, USE_MOCK, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// ai-copilot API surface (frontend Phase 6 — FE-15 system screens).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/ai-copilot/
// domain/ai-copilot.ts): the copilot is a shared assistance layer,
// not a data owner — document extractions over the OCR adapter seam
// (the bundled adapter is a deterministic mock; the screens label it
// as such), accounting proposals a human approves or rejects before
// anything reaches the ledger, controlled natural-language questions,
// purchase/transfer suggestions, deterministic forecasts, anomaly
// alerts, draft content and the AIC-01 query/action log.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
  createdAt: number;
}

export type DraftKind =
  | "product-description"
  | "debt-reminder"
  | "customer-reply";

export interface DraftContent {
  id: string;
  tenantId: string;
  kind: DraftKind;
  title: string;
  body: string;
  status: "draft";
  context?: Record<string, unknown>;
  createdBy?: string;
  createdAt: number;
}

export interface AskResult {
  answer?: string;
  scope?: AiScope;
  blocked?: boolean;
  detail?: string;
  [key: string]: unknown;
}

const base = (orgId: string) => `/orgs/${orgId}/ai`;

export const aiOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const EXT1 = "ex111111-1111-4111-8111-111111111111";
const PRO1 = "ap111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockExtractions: AiDocumentExtraction[] = [
  {
    id: EXT1,
    tenantId: "mock",
    documentType: "purchase-invoice",
    invoiceNumber: "0001234",
    supplierName: "Công ty TNHH Phân Phối ABC",
    supplierTaxCode: "0312345678",
    issueDate: T0,
    lines: [
      {
        description: "Điện thoại Xiaomi 14",
        sku: "DT-XIAOMI-14",
        quantity: 10,
        unitPrice: 5900000,
        amount: 59000000,
        confidence: 0.97,
      },
    ],
    subtotal: 59000000,
    vatAmount: 5900000,
    totalAmount: 64900000,
    declaredTotalAmount: 64900000,
    confidence: 0.97,
    issues: [],
    status: "extracted",
    requiresManualConfirmation: false,
    adapterName: "mock-ocr-adapter",
    createdAt: T0,
  },
];

let mockProposals: AccountingProposal[] = [
  {
    id: PRO1,
    tenantId: "mock",
    extractionId: EXT1,
    memo: "Nhập hàng theo hoá đơn 0001234",
    lines: [
      { accountCode: "156", debit: 59000000, credit: 0 },
      { accountCode: "133", debit: 5900000, credit: 0 },
      { accountCode: "331", debit: 0, credit: 64900000 },
    ],
    totalDebit: 64900000,
    totalCredit: 64900000,
    status: "pending",
    createdAt: T0,
  },
];

const mockSuggestions: AiSuggestion[] = [
  {
    id: "sg1",
    tenantId: "mock",
    kind: "purchase",
    sku: "DT-XIAOMI-14",
    warehouseId: "wh-main",
    available: 8,
    dailySales: 3,
    daysOfCover: 2.7,
    leadTimeDays: 5,
    suggestedQuantity: 30,
    reason: "Tồn chỉ đủ ~2,7 ngày bán, thời gian chờ hàng 5 ngày.",
    createdAt: T0,
  },
];

const mockForecast: ForecastRun = {
  id: "fc1",
  tenantId: "mock",
  horizonDays: 7,
  windowDays: 28,
  method: "weekday-seasonality-mean",
  baselineDailyAverage: 68900000,
  history: [{ date: "2026-12-07", amount: 70100000 }],
  forecast: [
    { date: "2026-12-09", amount: 69500000 },
    { date: "2026-12-10", amount: 71200000 },
  ],
  totalForecast: 140700000,
  stockRisks: [{ sku: "DT-XIAOMI-14", warehouseId: "wh-main", daysOfCover: 2.7 }],
  createdAt: T0,
};

const mockAnomalies: AnomalyAlert[] = [
  {
    id: "an1",
    tenantId: "mock",
    kind: "stock-out-risk",
    metric: "DT-XIAOMI-14",
    observedValue: 2.7,
    baselineValue: 7,
    deviationRatio: 0.39,
    detail: "Số ngày tồn bao phủ thấp hơn nhiều so với mức nền 7 ngày.",
    createdAt: T0,
  },
];

let mockDrafts: DraftContent[] = [
  {
    id: "dr1",
    tenantId: "mock",
    kind: "customer-reply",
    title: "Trả lời hỏi giá Xiaomi 14",
    body: "Chào anh/chị, Xiaomi 14 hiện còn hàng tại cửa hàng với giá 6.490.000 ₫…",
    status: "draft",
    createdAt: T0,
  },
];

const mockLog: AiQueryLog[] = [
  {
    id: "ql1",
    tenantId: "mock",
    kind: "extract",
    scope: "purchasing",
    blocked: false,
    detail: "Trích xuất hoá đơn 0001234 (mock-ocr-adapter).",
    createdAt: T0,
  },
  {
    id: "ql2",
    tenantId: "mock",
    kind: "ask",
    scope: "payroll",
    question: "Lương tháng này của nhân viên A?",
    blocked: true,
    detail: "Phạm vi payroll bị chặn vì chưa được cấp quyền (AIC-08).",
    createdAt: T0,
  },
];

// ── Documents & proposals ──────────────────────────────────────────────────
export async function extractDocument(
  orgId: string,
  body: Record<string, unknown>
): Promise<AiDocumentExtraction> {
  if (USE_MOCK) {
    const e: AiDocumentExtraction = {
      ...mockExtractions[0],
      id: `ex${Math.floor(Math.random() * 1e6)}`,
      createdAt: Date.now(),
    };
    mockExtractions = [e, ...mockExtractions];
    return mockDelay(e);
  }
  return merPost<AiDocumentExtraction>(`${base(orgId)}/documents/extract`, body);
}

export async function getExtraction(
  orgId: string,
  extractionId: string
): Promise<AiDocumentExtraction> {
  if (USE_MOCK) {
    return mockDelay(
      mockExtractions.find(e => e.id === extractionId) ?? mockExtractions[0]
    );
  }
  return merGet<AiDocumentExtraction>(`${base(orgId)}/documents/${extractionId}`);
}

export async function createProposal(
  orgId: string,
  extractionId: string
): Promise<AccountingProposal> {
  if (USE_MOCK) {
    const p: AccountingProposal = {
      ...mockProposals[0],
      id: `ap${Math.floor(Math.random() * 1e6)}`,
      extractionId,
      createdAt: Date.now(),
    };
    mockProposals = [p, ...mockProposals];
    return mockDelay(p);
  }
  return merPost<AccountingProposal>(
    `${base(orgId)}/documents/${extractionId}/accounting-proposal`,
    {}
  );
}

export async function decideProposal(
  orgId: string,
  proposalId: string,
  decision: "approve" | "reject",
  body: { manualConfirmed?: boolean; note?: string } = {}
): Promise<AccountingProposal> {
  if (USE_MOCK) {
    const p = mockProposals.find(x => x.id === proposalId) ?? mockProposals[0];
    if (p) {
      p.status = decision === "approve" ? "approved" : "rejected";
      p.decisionNote = body.note;
      p.decidedAt = Date.now();
      if (decision === "approve") p.journalEntryId = "je-mock-1";
    }
    return mockDelay(p);
  }
  return merPost<AccountingProposal>(
    `${base(orgId)}/accounting-proposals/${proposalId}/${decision}`,
    body
  );
}

// ── Ask, suggestions, forecasts, anomalies ─────────────────────────────────
export async function askAi(
  orgId: string,
  question: string,
  scopes?: AiScope[]
): Promise<AskResult> {
  if (USE_MOCK) {
    return mockDelay({
      answer:
        "Doanh thu 7 ngày gần nhất là 482,5 triệu ₫ (137 đơn). Số liệu đọc trực tiếp từ POS qua dịch vụ của module sở hữu.",
      scope: "sales",
      blocked: false,
    });
  }
  return merPost<AskResult>(`${base(orgId)}/ask`, { question, scopes });
}

export async function listSuggestions(orgId: string): Promise<AiSuggestion[]> {
  if (USE_MOCK) return mockDelay(mockSuggestions);
  const data: any = await merGet<any>(`${base(orgId)}/suggestions`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function runForecast(
  orgId: string,
  body: { horizonDays?: number; windowDays?: number } = {}
): Promise<ForecastRun> {
  if (USE_MOCK) {
    return mockDelay({
      ...mockForecast,
      horizonDays: body.horizonDays ?? mockForecast.horizonDays,
      windowDays: body.windowDays ?? mockForecast.windowDays,
      createdAt: Date.now(),
    });
  }
  return merPost<ForecastRun>(`${base(orgId)}/forecasts/run`, body);
}

export async function getForecast(
  orgId: string,
  runId: string
): Promise<ForecastRun> {
  if (USE_MOCK) return mockDelay(mockForecast);
  return merGet<ForecastRun>(`${base(orgId)}/forecasts/${runId}`);
}

export async function listAnomalies(orgId: string): Promise<AnomalyAlert[]> {
  if (USE_MOCK) return mockDelay(mockAnomalies);
  const data: any = await merGet<any>(`${base(orgId)}/anomalies`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Drafts & audit log ─────────────────────────────────────────────────────
export async function listDrafts(
  orgId: string,
  kind?: DraftKind
): Promise<DraftContent[]> {
  if (USE_MOCK) {
    return mockDelay(mockDrafts.filter(d => !kind || d.kind === kind));
  }
  const data: any = await merGet<any>(`${base(orgId)}/drafts`, {
    params: kind ? { kind } : {},
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createDraft(
  orgId: string,
  body: { kind: DraftKind; context: Record<string, unknown> }
): Promise<DraftContent> {
  if (USE_MOCK) {
    const d: DraftContent = {
      id: `dr${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      kind: body.kind,
      title: "Bản nháp mới",
      body: "Nội dung nháp do AI soạn — luôn cần người duyệt trước khi gửi.",
      status: "draft",
      context: body.context,
      createdAt: Date.now(),
    };
    mockDrafts = [d, ...mockDrafts];
    return mockDelay(d);
  }
  return merPost<DraftContent>(`${base(orgId)}/drafts`, body);
}

export async function listAiAuditLog(
  orgId: string,
  filter: { kind?: AiQueryKind; blocked?: boolean } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AiQueryLog>> {
  if (USE_MOCK) {
    const all = mockLog.filter(
      l =>
        (!filter.kind || l.kind === filter.kind) &&
        (filter.blocked === undefined || l.blocked === filter.blocked)
    );
    return mockDelay(mockPage(all, page, pageSize));
  }
  return pageOf<AiQueryLog>(`${base(orgId)}/audit-log`, {
    ...filter,
    page,
    pageSize,
  });
}
