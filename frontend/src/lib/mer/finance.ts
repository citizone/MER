import { merGet, merPatch, merPost, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// finance-receivables API surface (frontend Phase 3 — Finance group,
// FE-09 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/finance/modules/
// finance-receivables/domain/finance-receivables.ts): the AR/AP
// subledger. A finance document is one amount owed — by a customer
// (receivable) or to a supplier (payable) — created from a source
// event in another module and settled by payments that allocate
// across documents. The general ledger stays in accounting; this
// subledger tracks *who* owes *what* until *when*. Also covers bank
// reconciliation, consumer installments (GAP-02), tiered debt
// reminders (FIN-REMIND-01) and agency bill collection (GAP-18).
//
// ─────────────────────────────────────────────────────────────────────────────

export type FinanceDirection = "receivable" | "payable";
export type FinanceDocumentStatus = "open" | "partially-paid" | "paid" | "void";

export interface FinanceDocument {
  id: string;
  tenantId: string;
  direction: FinanceDirection;
  sourceType: string;
  sourceId: string;
  counterpartyId: string;
  issueDate: number;
  dueDate: number;
  subtotal: number;
  vatAmount: number;
  total: number;
  paidAmount: number;
  status: FinanceDocumentStatus;
  createdAt: number;
}

export const outstandingOf = (document: FinanceDocument): number =>
  document.total - document.paidAmount;

export interface PaymentAllocation {
  documentId: string;
  amount: number;
}

export type PaymentDirection = "in" | "out";
export type PaymentMethod = "cash" | "bank-transfer";

export interface FinancePayment {
  id: string;
  tenantId: string;
  direction: PaymentDirection;
  counterpartyId: string;
  method: PaymentMethod;
  amount: number;
  allocations: PaymentAllocation[];
  reference?: string;
  actorId?: string;
  correlationId: string;
  createdAt: number;
}

export type BankLineStatus = "unmatched" | "matched";

export interface BankStatementLine {
  id: string;
  tenantId: string;
  date: number;
  amount: number;
  reference?: string;
  description?: string;
  status: BankLineStatus;
  matchedPaymentId?: string;
  createdAt: number;
}

export type AgingBucket = "current" | "1-30" | "31-60" | "61-90" | "90+";

export interface AgingReport {
  asOf: number;
  receivables: Record<AgingBucket, number> & { total: number };
  payables: Record<AgingBucket, number> & { total: number };
  documents: {
    documentId: string;
    direction: FinanceDirection;
    counterpartyId: string;
    dueDate: number;
    outstanding: number;
    bucket: AgingBucket;
  }[];
}

export type InstallmentSource = "credit-card" | "finance-company" | "bnpl";
export type InstallmentContractStatus =
  | "pending-approval"
  | "active"
  | "completed"
  | "defaulted"
  | "cancelled";
export type InstallmentPeriodStatus =
  | "scheduled"
  | "receivable-generated"
  | "paid";

export interface InstallmentContract {
  id: string;
  tenantId: string;
  source: InstallmentSource;
  provider: string;
  flatFeePercent: number;
  orderReference: string;
  customerId: string;
  goodsAmount: number;
  downPayment: number;
  financedAmount: number;
  feeAmount: number;
  totalPayable: number;
  termMonths: number;
  status: InstallmentContractStatus;
  actorId?: string;
  correlationId: string;
  createdAt: number;
  updatedAt: number;
}

export interface InstallmentPeriod {
  id: string;
  tenantId: string;
  contractId: string;
  periodIndex: number;
  dueDate: number;
  amount: number;
  status: InstallmentPeriodStatus;
  documentId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface InstallmentDetail {
  contract: InstallmentContract;
  periods: InstallmentPeriod[];
}

export type DebtReminderTier = "before-due" | "due" | "overdue";
export type DebtReminderChannel = "email" | "sms" | "zalo" | "internal";

export interface DebtReminderRule {
  id: string;
  tenantId: string;
  direction: FinanceDirection;
  tier: DebtReminderTier;
  offsetDays: number;
  channel: DebtReminderChannel;
  template: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DebtReminderLog {
  id: string;
  tenantId: string;
  ruleId: string;
  documentId: string;
  counterpartyId: string;
  direction: FinanceDirection;
  tier: DebtReminderTier;
  channel: DebtReminderChannel;
  outstanding: number;
  renderedMessage: string;
  status: "sent" | "failed";
  idempotencyKey: string;
  correlationId: string;
  sentAt: number;
}

export interface AgencyPartner {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  commissionPercent: number;
  status: "active" | "inactive";
  createdAt: number;
  updatedAt: number;
}

export type AgencyCollectionStatus = "collected" | "settled";

export interface AgencyCollection {
  id: string;
  tenantId: string;
  partnerId: string;
  externalReference: string;
  customerReference?: string;
  posOrderId?: string;
  amount: number;
  commissionAmount: number;
  payableAmount: number;
  payableDocumentId: string;
  status: AgencyCollectionStatus;
  settlementRunId?: string;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
}

export interface AgencySettlementRun {
  id: string;
  tenantId: string;
  partnerId: string;
  collectionIds: string[];
  collectionCount: number;
  totalCollected: number;
  totalCommission: number;
  totalPayable: number;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/finance`;

export const finOrgId = (): string => getDefaultOrgId();

function toPage<T>(
  data: any,
  params: Record<string, unknown> = {}
): PageResult<T> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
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

function toArray<T>(data: any): T[] {
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Documents: receivables / payables (functions) ──────────────────────────
export interface CreateDocumentBody {
  sourceType: string;
  sourceId: string;
  counterpartyId: string;
  issueDate?: number;
  dueDate: number;
  subtotal: number;
  vatAmount: number;
}

export async function listReceivables(
  orgId: string,
  filter: { status?: FinanceDocumentStatus; counterpartyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FinanceDocument>> {
  return toPage<FinanceDocument>(await merGet<any>(`${base(orgId)}/receivables`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function createReceivable(
  orgId: string,
  body: CreateDocumentBody
): Promise<FinanceDocument> {
  return merPost<FinanceDocument>(`${base(orgId)}/receivables`, body);
}

export async function listPayables(
  orgId: string,
  filter: { status?: FinanceDocumentStatus; counterpartyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FinanceDocument>> {
  return toPage<FinanceDocument>(await merGet<any>(`${base(orgId)}/payables`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function createPayable(
  orgId: string,
  body: CreateDocumentBody
): Promise<FinanceDocument> {
  return merPost<FinanceDocument>(`${base(orgId)}/payables`, body);
}

export async function getDocument(
  orgId: string,
  documentId: string
): Promise<FinanceDocument> {
  return merGet<FinanceDocument>(`${base(orgId)}/documents/${encodeURIComponent(documentId)}`);
}

// ── Payments with allocation (functions) ───────────────────────────────────
export interface RecordPaymentBody {
  direction: PaymentDirection;
  counterpartyId: string;
  method: PaymentMethod;
  amount: number;
  allocations: PaymentAllocation[];
  reference?: string;
}

export async function recordPayment(
  orgId: string,
  body: RecordPaymentBody
): Promise<FinancePayment> {
  return merPost<FinancePayment>(`${base(orgId)}/payments`, body);
}

export async function listPayments(
  orgId: string,
  filter: { direction?: PaymentDirection; counterpartyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FinancePayment>> {
  return toPage<FinancePayment>(await merGet<any>(`${base(orgId)}/payments`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getPayment(
  orgId: string,
  paymentId: string
): Promise<FinancePayment> {
  return merGet<FinancePayment>(`${base(orgId)}/payments/${encodeURIComponent(paymentId)}`);
}

// ── Aging (functions) ──────────────────────────────────────────────────────
const BUCKETS: AgingBucket[] = ["current", "1-30", "31-60", "61-90", "90+"];

export async function getAging(
  orgId: string,
  asOf?: number
): Promise<AgingReport> {
  return merGet<AgingReport>(`${base(orgId)}/aging`, {
    params: asOf ? { asOf } : {},
  });
}

export { BUCKETS as AGING_BUCKETS };

// ── Cashflow forecast (weekly, from open documents) ────────────────────────
export interface CashflowForecastWeek {
  index: number;
  periodStart: number;
  periodEnd: number;
  inflow: number;
  outflow: number;
  net: number;
  cumulativeNet: number;
  receivableCount: number;
  payableCount: number;
}

export interface CashflowForecast {
  generatedAt: number;
  weeks: CashflowForecastWeek[];
  totals: { inflow: number; outflow: number; net: number };
  beyondHorizon: { inflow: number; outflow: number; documentCount: number };
  firstNegativeWeek: number | null;
}

export async function getCashflowForecast(
  orgId: string,
  weeks = 8
): Promise<CashflowForecast> {
  return merGet<CashflowForecast>(`${base(orgId)}/cashflow-forecast`, {
    params: { weeks },
  });
}

// ── Bank reconciliation (functions) ────────────────────────────────────────
export async function importStatementLines(
  orgId: string,
  lines: {
    date: number;
    amount: number;
    reference?: string;
    description?: string;
  }[]
): Promise<BankStatementLine[]> {
  return merPost<BankStatementLine[]>(
    `${base(orgId)}/bank-reconciliation/lines`,
    { lines }
  );
}

export async function listStatementLines(
  orgId: string,
  filter: { status?: BankLineStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<BankStatementLine>> {
  return toPage<BankStatementLine>(await merGet<any>(`${base(orgId)}/bank-reconciliation/lines`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getStatementLine(
  orgId: string,
  lineId: string
): Promise<BankStatementLine> {
  return merGet<BankStatementLine>(
    `${base(orgId)}/bank-reconciliation/lines/${encodeURIComponent(lineId)}`
  );
}

export async function autoMatchStatement(
  orgId: string
): Promise<BankStatementLine[]> {
  return merPost<BankStatementLine[]>(
    `${base(orgId)}/bank-reconciliation/auto-match`,
    {}
  );
}

export async function matchStatementLine(
  orgId: string,
  lineId: string,
  paymentId: string
): Promise<BankStatementLine> {
  return merPost<BankStatementLine>(
    `${base(orgId)}/bank-reconciliation/lines/${encodeURIComponent(lineId)}/match`,
    { paymentId }
  );
}

// ── Installments (functions, GAP-02) ───────────────────────────────────────
export interface CreateInstallmentBody {
  source: InstallmentSource;
  provider: string;
  flatFeePercent?: number;
  orderReference: string;
  customerId: string;
  goodsAmount: number;
  downPayment?: number;
  termMonths: number;
  firstDueDate?: number;
}

export async function createInstallmentContract(
  orgId: string,
  body: CreateInstallmentBody
): Promise<InstallmentDetail> {
  return merPost<InstallmentDetail>(`${base(orgId)}/installments`, body);
}

export async function listInstallmentContracts(
  orgId: string,
  filter: { status?: InstallmentContractStatus; customerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<InstallmentContract>> {
  return toPage<InstallmentContract>(await merGet<any>(`${base(orgId)}/installments`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getInstallmentContract(
  orgId: string,
  contractId: string
): Promise<InstallmentDetail> {
  return merGet<InstallmentDetail>(`${base(orgId)}/installments/${encodeURIComponent(contractId)}`);
}

async function decideInstallment(
  orgId: string,
  contractId: string,
  action: "approve" | "reject" | "cancel"
): Promise<InstallmentDetail> {
  return merPost<InstallmentDetail>(
    `${base(orgId)}/installments/${encodeURIComponent(contractId)}/${encodeURIComponent(action)}`,
    {}
  );
}

export const approveInstallmentContract = (orgId: string, contractId: string) =>
  decideInstallment(orgId, contractId, "approve");

export const rejectInstallmentContract = (orgId: string, contractId: string) =>
  decideInstallment(orgId, contractId, "reject");

export const cancelInstallmentContract = (orgId: string, contractId: string) =>
  decideInstallment(orgId, contractId, "cancel");

export async function generateDueInstallments(
  orgId: string,
  asOf?: number
): Promise<unknown> {
  return merPost(`${base(orgId)}/installments/generate-due`, { asOf });
}

export async function syncInstallmentStatuses(
  orgId: string,
  asOf?: number
): Promise<unknown> {
  return merPost(`${base(orgId)}/installments/sync-statuses`, { asOf });
}

// ── Debt reminders (configuration, FIN-REMIND-01) ──────────────────────────
export async function upsertReminderRule(
  orgId: string,
  body: {
    direction?: FinanceDirection;
    tier: DebtReminderTier;
    offsetDays?: number;
    channel: DebtReminderChannel;
    template: string;
    active?: boolean;
  }
): Promise<DebtReminderRule> {
  return merPost<DebtReminderRule>(`${base(orgId)}/debt-reminders/rules`, body);
}

export async function runDebtReminders(
  orgId: string,
  body: { asOf?: number; direction?: FinanceDirection } = {}
): Promise<unknown> {
  return merPost(`${base(orgId)}/debt-reminders/run`, body);
}

export async function listReminderLog(
  orgId: string,
  filter: {
    documentId?: string;
    counterpartyId?: string;
    tier?: DebtReminderTier;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DebtReminderLog>> {
  return toPage<DebtReminderLog>(await merGet<any>(`${base(orgId)}/debt-reminders/log`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

// ── Agency bill collection (functions, GAP-18) ─────────────────────────────
export async function createAgencyPartner(
  orgId: string,
  body: { code: string; name: string; commissionPercent: number }
): Promise<AgencyPartner> {
  return merPost<AgencyPartner>(`${base(orgId)}/agency-partners`, body);
}

export async function listAgencyPartners(
  orgId: string
): Promise<AgencyPartner[]> {
  return toArray<AgencyPartner>(await merGet<any>(`${base(orgId)}/agency-partners`));
}

export async function getAgencyPartner(
  orgId: string,
  partnerId: string
): Promise<AgencyPartner> {
  return merGet<AgencyPartner>(`${base(orgId)}/agency-partners/${encodeURIComponent(partnerId)}`);
}

export async function updateAgencyPartner(
  orgId: string,
  partnerId: string,
  body: {
    name?: string;
    commissionPercent?: number;
    status?: "active" | "inactive";
  }
): Promise<AgencyPartner> {
  return merPatch<AgencyPartner>(
    `${base(orgId)}/agency-partners/${encodeURIComponent(partnerId)}`,
    body
  );
}

export async function recordAgencyCollection(
  orgId: string,
  body: {
    partnerId: string;
    externalReference: string;
    customerReference?: string;
    amount: number;
    method?: PaymentMethod;
  }
): Promise<AgencyCollection> {
  return merPost<AgencyCollection>(`${base(orgId)}/agency-collections`, body);
}

export async function listAgencyCollections(
  orgId: string,
  filter: { partnerId?: string; status?: AgencyCollectionStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AgencyCollection>> {
  return toPage<AgencyCollection>(await merGet<any>(`${base(orgId)}/agency-collections`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function runAgencySettlement(
  orgId: string,
  partnerId: string
): Promise<AgencySettlementRun> {
  return merPost<AgencySettlementRun>(`${base(orgId)}/agency-settlements`, {
    partnerId,
  });
}

export async function listAgencySettlementRuns(
  orgId: string,
  partnerId?: string
): Promise<AgencySettlementRun[]> {
  const data: any = await merGet<any>(`${base(orgId)}/agency-settlements`, {
    params: partnerId ? { partnerId } : {},
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Cashflow charts (thu/chi + AR/AP issued by day/week/month/quarter/year) ─
export interface CashflowTimeSeries {
  granularity: "day" | "week" | "month" | "quarter" | "year";
  timezone: "UTC";
  range: { from: number; to: number };
  categories: { key: string; label: string; bucketStart: number }[];
  series: {
    key: "cashIn" | "cashOut" | "netCash" | "receivableIssued" | "payableIssued";
    unit: "VND";
    data: number[];
  }[];
  totals: {
    cashIn: number;
    cashOut: number;
    netCash: number;
    receivableIssued: number;
    payableIssued: number;
  };
}

export interface CashflowBreakdown {
  groupBy: "paymentMethod" | "documentStatus" | "direction";
  range: { from: number; to: number };
  labels: string[];
  series: number[];
  items: { key: string; value: number; percent: number }[];
  total: number;
}

export async function getCashflowTimeSeries(
  orgId: string,
  query: {
    granularity?: CashflowTimeSeries["granularity"];
    from?: string;
    to?: string;
    counterpartyId?: string;
    method?: "cash" | "bank-transfer";
  } = {}
): Promise<CashflowTimeSeries> {
  return merGet<CashflowTimeSeries>(`${base(orgId)}/charts/time-series`, {
    params: { ...query },
  });
}

export async function getCashflowBreakdown(
  orgId: string,
  query: {
    groupBy?: CashflowBreakdown["groupBy"];
    from?: string;
    to?: string;
  } = {}
): Promise<CashflowBreakdown> {
  return merGet<CashflowBreakdown>(`${base(orgId)}/charts/breakdown`, {
    params: { ...query },
  });
}
