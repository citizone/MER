import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type FinanceDirection = "receivable" | "payable";
export type FinanceDocumentStatus =
  | "open"
  | "partially-paid"
  | "paid"
  | "void";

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

async function arrayOf<T>(path: string): Promise<T[]> {
  const data: any = await merGet<any>(path);
  return Array.isArray(data) ? data : (data?.items ?? []);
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
const CUST_A = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SUP_A = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

let mockDocuments: FinanceDocument[] = [
  {
    id: "f1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    direction: "receivable",
    sourceType: "b2b-invoice",
    sourceId: "b2b-inv-0001",
    counterpartyId: CUST_A,
    issueDate: 1733000000000,
    dueDate: 1734300000000,
    subtotal: 50000000,
    vatAmount: 5000000,
    total: 55000000,
    paidAmount: 20000000,
    status: "partially-paid",
    createdAt: 1733000000000,
  },
  {
    id: "f2222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    direction: "payable",
    sourceType: "goods-receipt",
    sourceId: "gr-0001",
    counterpartyId: SUP_A,
    issueDate: 1733100000000,
    dueDate: 1735600000000,
    subtotal: 150000000,
    vatAmount: 15000000,
    total: 165000000,
    paidAmount: 0,
    status: "open",
    createdAt: 1733100000000,
  },
];

let mockPayments: FinancePayment[] = [
  {
    id: "f3333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    direction: "in",
    counterpartyId: CUST_A,
    method: "bank-transfer",
    amount: 20000000,
    allocations: [
      { documentId: "f1111111-1111-4111-8111-111111111111", amount: 20000000 },
    ],
    reference: "FT243410001",
    correlationId: "mock-corr-fin-1",
    createdAt: 1733200000000,
  },
];

let mockBankLines: BankStatementLine[] = [
  {
    id: "f4444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    date: 1733200000000,
    amount: 20000000,
    reference: "FT243410001",
    description: "Khách hàng thanh toán hoá đơn B2B",
    status: "unmatched",
    createdAt: 1733250000000,
  },
  {
    id: "f4545454-4545-4454-8454-545454545454",
    tenantId: "mock",
    date: 1733300000000,
    amount: -1500000,
    reference: "PHI DV 12/2024",
    description: "Phí dịch vụ ngân hàng",
    status: "unmatched",
    createdAt: 1733350000000,
  },
];

let mockContracts: InstallmentContract[] = [
  {
    id: "f5555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    source: "finance-company",
    provider: "Home Credit",
    flatFeePercent: 0,
    orderReference: "POS-0001",
    customerId: CUST_A,
    goodsAmount: 22539000,
    downPayment: 2539000,
    financedAmount: 20000000,
    feeAmount: 0,
    totalPayable: 20000000,
    termMonths: 10,
    status: "active",
    correlationId: "mock-corr-fin-2",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockPeriods: InstallmentPeriod[] = [
  {
    id: "f5656565-6565-4565-8565-656565656565",
    tenantId: "mock",
    contractId: mockContracts[0].id,
    periodIndex: 1,
    dueDate: 1735600000000,
    amount: 2000000,
    status: "scheduled",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
  {
    id: "f5757575-7575-4575-8575-757575757575",
    tenantId: "mock",
    contractId: mockContracts[0].id,
    periodIndex: 2,
    dueDate: 1738300000000,
    amount: 2000000,
    status: "scheduled",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockReminderLog: DebtReminderLog[] = [
  {
    id: "f6666666-6666-4666-8666-666666666666",
    tenantId: "mock",
    ruleId: "rule-mock-1",
    documentId: "f1111111-1111-4111-8111-111111111111",
    counterpartyId: CUST_A,
    direction: "receivable",
    tier: "before-due",
    channel: "zalo",
    outstanding: 35000000,
    renderedMessage:
      "Kính chào quý khách, khoản công nợ 35.000.000 ₫ sẽ đến hạn vào 14/12/2024.",
    status: "sent",
    idempotencyKey: "f1111111:rule-mock-1:2024-12-11",
    correlationId: "mock-corr-fin-3",
    sentAt: 1733900000000,
  },
];

let mockPartners: AgencyPartner[] = [
  {
    id: "f7777777-7777-4777-8777-777777777777",
    tenantId: "mock",
    code: "EVN",
    name: "Điện lực (EVN)",
    commissionPercent: 1.5,
    status: "active",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockCollections: AgencyCollection[] = [
  {
    id: "f8888888-8888-4888-8888-888888888888",
    tenantId: "mock",
    partnerId: mockPartners[0].id,
    externalReference: "EVN-HD-884120",
    customerReference: "KH-EVN-0091",
    amount: 850000,
    commissionAmount: 12750,
    payableAmount: 837250,
    payableDocumentId: "f2222222-2222-4222-8222-222222222222",
    status: "collected",
    correlationId: "mock-corr-fin-4",
    createdAt: 1733400000000,
  },
];

let mockSettlements: AgencySettlementRun[] = [];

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

function mockCreateDocument(
  direction: FinanceDirection,
  body: CreateDocumentBody
): FinanceDocument {
  const doc: FinanceDocument = {
    id: `f9999999-9999-4999-8999-${String(mockDocuments.length + 1).padStart(12, "0")}`,
    tenantId: "mock",
    direction,
    sourceType: body.sourceType,
    sourceId: body.sourceId,
    counterpartyId: body.counterpartyId,
    issueDate: body.issueDate ?? Date.now(),
    dueDate: body.dueDate,
    subtotal: body.subtotal,
    vatAmount: body.vatAmount,
    total: body.subtotal + body.vatAmount,
    paidAmount: 0,
    status: "open",
    createdAt: Date.now(),
  };
  mockDocuments = [doc, ...mockDocuments];
  return doc;
}

export async function listReceivables(
  orgId: string,
  filter: { status?: FinanceDocumentStatus; counterpartyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FinanceDocument>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockDocuments.filter(
          d =>
            d.direction === "receivable" &&
            (!filter.status || d.status === filter.status) &&
            (!filter.counterpartyId || d.counterpartyId === filter.counterpartyId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<FinanceDocument>(`${base(orgId)}/receivables`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createReceivable(
  orgId: string,
  body: CreateDocumentBody
): Promise<FinanceDocument> {
  if (USE_MOCK) return mockDelay(mockCreateDocument("receivable", body));
  return merPost<FinanceDocument>(`${base(orgId)}/receivables`, body);
}

export async function listPayables(
  orgId: string,
  filter: { status?: FinanceDocumentStatus; counterpartyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FinanceDocument>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockDocuments.filter(
          d =>
            d.direction === "payable" &&
            (!filter.status || d.status === filter.status) &&
            (!filter.counterpartyId || d.counterpartyId === filter.counterpartyId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<FinanceDocument>(`${base(orgId)}/payables`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createPayable(
  orgId: string,
  body: CreateDocumentBody
): Promise<FinanceDocument> {
  if (USE_MOCK) return mockDelay(mockCreateDocument("payable", body));
  return merPost<FinanceDocument>(`${base(orgId)}/payables`, body);
}

export async function getDocument(
  orgId: string,
  documentId: string
): Promise<FinanceDocument> {
  if (USE_MOCK) {
    return mockDelay(
      mockDocuments.find(d => d.id === documentId) as FinanceDocument
    );
  }
  return merGet<FinanceDocument>(`${base(orgId)}/documents/${documentId}`);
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
  if (USE_MOCK) {
    const payment: FinancePayment = {
      id: `f1212121-1212-4121-8121-${String(mockPayments.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      correlationId: "mock-corr-fin-new",
      createdAt: Date.now(),
    };
    mockPayments = [payment, ...mockPayments];
    for (const alloc of body.allocations) {
      mockDocuments = mockDocuments.map(d => {
        if (d.id !== alloc.documentId) return d;
        const paidAmount = d.paidAmount + alloc.amount;
        return {
          ...d,
          paidAmount,
          status:
            paidAmount >= d.total
              ? ("paid" as const)
              : ("partially-paid" as const),
        };
      });
    }
    return mockDelay(payment);
  }
  return merPost<FinancePayment>(`${base(orgId)}/payments`, body);
}

export async function listPayments(
  orgId: string,
  filter: { direction?: PaymentDirection; counterpartyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FinancePayment>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockPayments.filter(
          p =>
            (!filter.direction || p.direction === filter.direction) &&
            (!filter.counterpartyId || p.counterpartyId === filter.counterpartyId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<FinancePayment>(`${base(orgId)}/payments`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getPayment(
  orgId: string,
  paymentId: string
): Promise<FinancePayment> {
  if (USE_MOCK) {
    return mockDelay(mockPayments.find(p => p.id === paymentId) as FinancePayment);
  }
  return merGet<FinancePayment>(`${base(orgId)}/payments/${paymentId}`);
}

// ── Aging (functions) ──────────────────────────────────────────────────────
const BUCKETS: AgingBucket[] = ["current", "1-30", "31-60", "61-90", "90+"];

function bucketFor(dueDate: number, asOf: number): AgingBucket {
  const days = Math.floor((asOf - dueDate) / 86_400_000);
  if (days <= 0) return "current";
  if (days <= 30) return "1-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}

export async function getAging(
  orgId: string,
  asOf?: number
): Promise<AgingReport> {
  if (USE_MOCK) {
    const at = asOf ?? Date.now();
    const empty = () =>
      ({
        current: 0,
        "1-30": 0,
        "31-60": 0,
        "61-90": 0,
        "90+": 0,
        total: 0,
      }) as Record<AgingBucket, number> & { total: number };
    const receivables = empty();
    const payables = empty();
    const documents: AgingReport["documents"] = [];
    for (const d of mockDocuments) {
      const outstanding = outstandingOf(d);
      if (outstanding <= 0 || d.status === "void") continue;
      const bucket = bucketFor(d.dueDate, at);
      const side = d.direction === "receivable" ? receivables : payables;
      side[bucket] += outstanding;
      side.total += outstanding;
      documents.push({
        documentId: d.id,
        direction: d.direction,
        counterpartyId: d.counterpartyId,
        dueDate: d.dueDate,
        outstanding,
        bucket,
      });
    }
    return mockDelay({ asOf: at, receivables, payables, documents });
  }
  return merGet<AgingReport>(`${base(orgId)}/aging`, {
    params: asOf ? { asOf } : {},
  });
}

export { BUCKETS as AGING_BUCKETS };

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
  if (USE_MOCK) {
    const created = lines.map((l, i) => ({
      id: `f3434343-3434-4343-8343-${String(mockBankLines.length + i + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...l,
      status: "unmatched" as const,
      createdAt: Date.now(),
    }));
    mockBankLines = [...created, ...mockBankLines];
    return mockDelay(created);
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockBankLines.filter(l => !filter.status || l.status === filter.status),
        page,
        pageSize
      )
    );
  }
  return pageOf<BankStatementLine>(`${base(orgId)}/bank-reconciliation/lines`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getStatementLine(
  orgId: string,
  lineId: string
): Promise<BankStatementLine> {
  if (USE_MOCK) {
    return mockDelay(mockBankLines.find(l => l.id === lineId) as BankStatementLine);
  }
  return merGet<BankStatementLine>(
    `${base(orgId)}/bank-reconciliation/lines/${lineId}`
  );
}

export async function autoMatchStatement(
  orgId: string
): Promise<BankStatementLine[]> {
  if (USE_MOCK) {
    mockBankLines = mockBankLines.map(l => {
      if (l.status !== "unmatched") return l;
      const payment = mockPayments.find(
        p => p.reference && p.reference === l.reference && p.amount === l.amount
      );
      return payment
        ? { ...l, status: "matched" as const, matchedPaymentId: payment.id }
        : l;
    });
    return mockDelay(mockBankLines.filter(l => l.status === "matched"));
  }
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
  if (USE_MOCK) {
    mockBankLines = mockBankLines.map(l =>
      l.id === lineId
        ? { ...l, status: "matched" as const, matchedPaymentId: paymentId }
        : l
    );
    return mockDelay(mockBankLines.find(l => l.id === lineId) as BankStatementLine);
  }
  return merPost<BankStatementLine>(
    `${base(orgId)}/bank-reconciliation/lines/${lineId}/match`,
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
  if (USE_MOCK) {
    const downPayment = body.downPayment ?? 0;
    const financedAmount = body.goodsAmount - downPayment;
    const feeAmount = Math.round(
      (financedAmount * (body.flatFeePercent ?? 0)) / 100
    );
    const contract: InstallmentContract = {
      id: `f6767676-6767-4676-8676-${String(mockContracts.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      source: body.source,
      provider: body.provider,
      flatFeePercent: body.flatFeePercent ?? 0,
      orderReference: body.orderReference,
      customerId: body.customerId,
      goodsAmount: body.goodsAmount,
      downPayment,
      financedAmount,
      feeAmount,
      totalPayable: financedAmount + feeAmount,
      termMonths: body.termMonths,
      status: "pending-approval",
      correlationId: "mock-corr-fin-new",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockContracts = [contract, ...mockContracts];
    return mockDelay({ contract, periods: [] });
  }
  return merPost<InstallmentDetail>(`${base(orgId)}/installments`, body);
}

export async function listInstallmentContracts(
  orgId: string,
  filter: { status?: InstallmentContractStatus; customerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<InstallmentContract>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockContracts.filter(
          c =>
            (!filter.status || c.status === filter.status) &&
            (!filter.customerId || c.customerId === filter.customerId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<InstallmentContract>(`${base(orgId)}/installments`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getInstallmentContract(
  orgId: string,
  contractId: string
): Promise<InstallmentDetail> {
  if (USE_MOCK) {
    return mockDelay({
      contract: mockContracts.find(
        c => c.id === contractId
      ) as InstallmentContract,
      periods: mockPeriods.filter(p => p.contractId === contractId),
    });
  }
  return merGet<InstallmentDetail>(`${base(orgId)}/installments/${contractId}`);
}

async function decideInstallment(
  orgId: string,
  contractId: string,
  action: "approve" | "reject" | "cancel"
): Promise<InstallmentDetail> {
  if (USE_MOCK) {
    const status: InstallmentContractStatus =
      action === "approve"
        ? "active"
        : action === "reject"
          ? "cancelled"
          : "cancelled";
    mockContracts = mockContracts.map(c =>
      c.id === contractId ? { ...c, status, updatedAt: Date.now() } : c
    );
    return mockDelay({
      contract: mockContracts.find(
        c => c.id === contractId
      ) as InstallmentContract,
      periods: mockPeriods.filter(p => p.contractId === contractId),
    });
  }
  return merPost<InstallmentDetail>(
    `${base(orgId)}/installments/${contractId}/${action}`,
    {}
  );
}

export const approveInstallmentContract = (
  orgId: string,
  contractId: string
) => decideInstallment(orgId, contractId, "approve");

export const rejectInstallmentContract = (orgId: string, contractId: string) =>
  decideInstallment(orgId, contractId, "reject");

export const cancelInstallmentContract = (orgId: string, contractId: string) =>
  decideInstallment(orgId, contractId, "cancel");

export async function generateDueInstallments(
  orgId: string,
  asOf?: number
): Promise<unknown> {
  if (USE_MOCK) {
    return mockDelay({ generated: 0, asOf: asOf ?? Date.now() });
  }
  return merPost(`${base(orgId)}/installments/generate-due`, { asOf });
}

export async function syncInstallmentStatuses(
  orgId: string,
  asOf?: number
): Promise<unknown> {
  if (USE_MOCK) {
    return mockDelay({ synced: mockContracts.length, asOf: asOf ?? Date.now() });
  }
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
  if (USE_MOCK) {
    return mockDelay({
      id: "rule-mock-new",
      tenantId: "mock",
      direction: body.direction ?? "receivable",
      tier: body.tier,
      offsetDays: body.offsetDays ?? 0,
      channel: body.channel,
      template: body.template,
      active: body.active ?? true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }
  return merPost<DebtReminderRule>(`${base(orgId)}/debt-reminders/rules`, body);
}

export async function runDebtReminders(
  orgId: string,
  body: { asOf?: number; direction?: FinanceDirection } = {}
): Promise<unknown> {
  if (USE_MOCK) {
    return mockDelay({ sent: 0, failed: 0, asOf: body.asOf ?? Date.now() });
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockReminderLog.filter(
          l =>
            (!filter.documentId || l.documentId === filter.documentId) &&
            (!filter.counterpartyId ||
              l.counterpartyId === filter.counterpartyId) &&
            (!filter.tier || l.tier === filter.tier)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<DebtReminderLog>(`${base(orgId)}/debt-reminders/log`, {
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
  if (USE_MOCK) {
    const partner: AgencyPartner = {
      id: `f7878787-7878-4787-8787-${String(mockPartners.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPartners = [...mockPartners, partner];
    return mockDelay(partner);
  }
  return merPost<AgencyPartner>(`${base(orgId)}/agency-partners`, body);
}

export async function listAgencyPartners(
  orgId: string
): Promise<AgencyPartner[]> {
  if (USE_MOCK) return mockDelay(mockPartners);
  return arrayOf<AgencyPartner>(`${base(orgId)}/agency-partners`);
}

export async function getAgencyPartner(
  orgId: string,
  partnerId: string
): Promise<AgencyPartner> {
  if (USE_MOCK) {
    return mockDelay(mockPartners.find(p => p.id === partnerId) as AgencyPartner);
  }
  return merGet<AgencyPartner>(`${base(orgId)}/agency-partners/${partnerId}`);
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
  if (USE_MOCK) {
    mockPartners = mockPartners.map(p =>
      p.id === partnerId ? { ...p, ...body, updatedAt: Date.now() } : p
    );
    return mockDelay(mockPartners.find(p => p.id === partnerId) as AgencyPartner);
  }
  return merPatch<AgencyPartner>(
    `${base(orgId)}/agency-partners/${partnerId}`,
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
  if (USE_MOCK) {
    const partner = mockPartners.find(p => p.id === body.partnerId);
    const commissionAmount = Math.round(
      (body.amount * (partner?.commissionPercent ?? 0)) / 100
    );
    const existing = mockCollections.find(
      c =>
        c.partnerId === body.partnerId &&
        c.externalReference === body.externalReference
    );
    if (existing) return mockDelay(existing);
    const collection: AgencyCollection = {
      id: `f8989898-8989-4898-8898-${String(mockCollections.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      partnerId: body.partnerId,
      externalReference: body.externalReference,
      customerReference: body.customerReference,
      amount: body.amount,
      commissionAmount,
      payableAmount: body.amount - commissionAmount,
      payableDocumentId: "f2222222-2222-4222-8222-222222222222",
      status: "collected",
      correlationId: "mock-corr-fin-new",
      createdAt: Date.now(),
    };
    mockCollections = [collection, ...mockCollections];
    return mockDelay(collection);
  }
  return merPost<AgencyCollection>(`${base(orgId)}/agency-collections`, body);
}

export async function listAgencyCollections(
  orgId: string,
  filter: { partnerId?: string; status?: AgencyCollectionStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AgencyCollection>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockCollections.filter(
          c =>
            (!filter.partnerId || c.partnerId === filter.partnerId) &&
            (!filter.status || c.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<AgencyCollection>(`${base(orgId)}/agency-collections`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function runAgencySettlement(
  orgId: string,
  partnerId: string
): Promise<AgencySettlementRun> {
  if (USE_MOCK) {
    const open = mockCollections.filter(
      c => c.partnerId === partnerId && c.status === "collected"
    );
    const run: AgencySettlementRun = {
      id: `f9090909-9090-4909-8909-${String(mockSettlements.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      partnerId,
      collectionIds: open.map(c => c.id),
      collectionCount: open.length,
      totalCollected: open.reduce((s, c) => s + c.amount, 0),
      totalCommission: open.reduce((s, c) => s + c.commissionAmount, 0),
      totalPayable: open.reduce((s, c) => s + c.payableAmount, 0),
      correlationId: "mock-corr-fin-new",
      createdAt: Date.now(),
    };
    mockSettlements = [run, ...mockSettlements];
    mockCollections = mockCollections.map(c =>
      open.some(o => o.id === c.id)
        ? { ...c, status: "settled" as const, settlementRunId: run.id }
        : c
    );
    return mockDelay(run);
  }
  return merPost<AgencySettlementRun>(`${base(orgId)}/agency-settlements`, {
    partnerId,
  });
}

export async function listAgencySettlementRuns(
  orgId: string,
  partnerId?: string
): Promise<AgencySettlementRun[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockSettlements.filter(r => !partnerId || r.partnerId === partnerId)
    );
  }
  const data: any = await merGet<any>(`${base(orgId)}/agency-settlements`, {
    params: partnerId ? { partnerId } : {},
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}
