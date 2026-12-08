import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// integrations-invoicing API surface (frontend Phase 5 — completes
// FE-09 together with Phase 3's accounting + finance-receivables).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/finance/modules/
// integrations-invoicing/domain/integrations-invoicing.ts): provider
// configurations for payment gateways and e-invoice issuers (settings
// are provider-specific pass-through maps — API keys/secrets belong
// to the platform secret store, never to these screens); payment
// transactions with an explicit lifecycle and partial refunds;
// statement reconciliation that reports matched / missing /
// mismatched lines instead of silently booking differences;
// e-invoices drafted from a sale, issued through the configured
// provider and corrected by replacement; and cash registers whose
// daily batches transmit receipt totals to the tax authority with a
// retryable failure trail.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type ProviderKind = "payment" | "einvoice";

export interface ProviderConfig {
  id: string;
  tenantId: string;
  kind: ProviderKind;
  provider: string;
  displayName: string;
  settings: Record<string, unknown>;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type PaymentMethod = "card" | "qr" | "wallet" | "bank-transfer";
export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded";

export interface PaymentTransaction {
  id: string;
  tenantId: string;
  number: string;
  provider: string;
  method: PaymentMethod;
  amount: number;
  providerReference: string;
  referenceType?: string;
  referenceId?: string;
  status: PaymentStatus;
  failureReason?: string;
  refundedAmount: number;
  settledAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface AmountMismatch {
  providerReference: string;
  systemAmount: number;
  providerAmount: number;
}

export interface ReconciliationReport {
  provider: string;
  matched: number;
  missingInSystem: string[];
  missingAtProvider: string[];
  amountMismatches: AmountMismatch[];
}

export interface ProviderStatementLine {
  providerReference: string;
  amount: number;
}

export type EInvoiceSourceType = "b2b-invoice" | "pos-order" | "finance-document";
export type EInvoiceStatus = "draft" | "issued" | "cancelled" | "replaced";

export interface EInvoice {
  id: string;
  tenantId: string;
  invoiceNumber?: string;
  series: string;
  sourceType: EInvoiceSourceType;
  sourceId: string;
  buyerName?: string;
  buyerTaxCode?: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  status: EInvoiceStatus;
  provider: string;
  providerInvoiceId?: string;
  issuedAt?: number;
  replacedById?: string;
  createdAt: number;
  updatedAt: number;
}

export type CashRegisterStatus = "active" | "inactive";

export interface CashRegister {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  warehouseId: string;
  provider: string;
  series: string;
  status: CashRegisterStatus;
  createdAt: number;
  updatedAt: number;
}

export type CashRegisterBatchStatus = "transmitted" | "failed";

export interface CashRegisterBatch {
  id: string;
  tenantId: string;
  number: string;
  registerId: string;
  periodStart: string;
  periodEnd: string;
  orderCount: number;
  subtotal: number;
  vatAmount: number;
  total: number;
  payload: Record<string, unknown>;
  status: CashRegisterBatchStatus;
  providerReference?: string;
  attempts: number;
  lastError?: string;
  lastAttemptAt: number;
  transmittedAt?: number;
  createdAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/integrations`;

export const integrationsOrgId = (): string => getDefaultOrgId();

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
const PRV1 = "ip111111-1111-4111-8111-111111111111";
const PRV2 = "ip222222-2222-4222-8222-222222222222";
const PAY1 = "it111111-1111-4111-8111-111111111111";
const INV1 = "ii111111-1111-4111-8111-111111111111";
const REG1 = "ir111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockProviders: ProviderConfig[] = [
  {
    id: PRV1,
    tenantId: "mock",
    kind: "payment",
    provider: "vnpay",
    displayName: "VNPay — cổng chính",
    settings: { terminalCode: "MER0001", merchantCode: "MER" },
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: PRV2,
    tenantId: "mock",
    kind: "einvoice",
    provider: "misa-meinvoice",
    displayName: "MISA meInvoice",
    settings: { taxCode: "0312345678", series: "1C26TAA" },
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockPayments: PaymentTransaction[] = [
  {
    id: PAY1,
    tenantId: "mock",
    number: "PT-0001",
    provider: "vnpay",
    method: "qr",
    amount: 2590000,
    providerReference: "VNP-1412009912",
    referenceType: "pos-order",
    referenceId: "POS-2026-000123",
    status: "succeeded",
    refundedAmount: 0,
    settledAt: T0,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockEInvoices: EInvoice[] = [
  {
    id: INV1,
    tenantId: "mock",
    invoiceNumber: "0000123",
    series: "1C26TAA",
    sourceType: "b2b-invoice",
    sourceId: "B2B-2026-0007",
    buyerName: "Công ty TNHH Minh Phát",
    buyerTaxCode: "0312987654",
    subtotal: 10000000,
    vatAmount: 1000000,
    total: 11000000,
    status: "issued",
    provider: "misa-meinvoice",
    providerInvoiceId: "MEINV-99120",
    issuedAt: T0,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockRegisters: CashRegister[] = [
  {
    id: REG1,
    tenantId: "mock",
    code: "CR-01",
    name: "Máy tính tiền quầy 1 — Showroom",
    warehouseId: "w1111111-1111-4111-8111-111111111111",
    provider: "misa-meinvoice",
    series: "CR26",
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockBatches: CashRegisterBatch[] = [];

// ── Providers (configuration) ──────────────────────────────────────────────
export async function listProviders(
  orgId: string,
  filter: { kind?: ProviderKind } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ProviderConfig>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockProviders.filter(p => !filter.kind || p.kind === filter.kind),
        page,
        pageSize
      )
    );
  }
  return pageOf<ProviderConfig>(`${base(orgId)}/providers`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createProvider(
  orgId: string,
  body: {
    kind: ProviderKind;
    provider: string;
    displayName: string;
    settings?: Record<string, unknown>;
  }
): Promise<ProviderConfig> {
  if (USE_MOCK) {
    const provider: ProviderConfig = {
      id: `ip000000-0000-4000-8000-${String(mockProviders.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      settings: body.settings ?? {},
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockProviders = [...mockProviders, provider];
    return mockDelay(provider);
  }
  return merPost<ProviderConfig>(`${base(orgId)}/providers`, body);
}

export async function updateProvider(
  orgId: string,
  providerId: string,
  body: {
    displayName?: string;
    settings?: Record<string, unknown>;
    active?: boolean;
  }
): Promise<ProviderConfig> {
  if (USE_MOCK) {
    mockProviders = mockProviders.map(p =>
      p.id === providerId ? { ...p, ...body, updatedAt: Date.now() } : p
    );
    return mockDelay(mockProviders.find(p => p.id === providerId) as ProviderConfig);
  }
  return merPatch<ProviderConfig>(`${base(orgId)}/providers/${providerId}`, body);
}

// ── Payments ───────────────────────────────────────────────────────────────
export async function listPayments(
  orgId: string,
  filter: { provider?: string; status?: PaymentStatus; referenceId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PaymentTransaction>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockPayments.filter(
          p =>
            (!filter.provider || p.provider === filter.provider) &&
            (!filter.status || p.status === filter.status) &&
            (!filter.referenceId || p.referenceId === filter.referenceId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PaymentTransaction>(`${base(orgId)}/payments`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createPayment(
  orgId: string,
  body: {
    provider: string;
    method: PaymentMethod;
    amount: number;
    providerReference: string;
    referenceType?: string;
    referenceId?: string;
  }
): Promise<PaymentTransaction> {
  if (USE_MOCK) {
    const payment: PaymentTransaction = {
      id: `it000000-0000-4000-8000-${String(mockPayments.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `PT-${String(mockPayments.length + 1).padStart(4, "0")}`,
      ...body,
      status: "pending",
      refundedAmount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPayments = [...mockPayments, payment];
    return mockDelay(payment);
  }
  return merPost<PaymentTransaction>(`${base(orgId)}/payments`, body);
}

function patchPayment(
  paymentId: string,
  patch: Partial<PaymentTransaction>
): PaymentTransaction {
  mockPayments = mockPayments.map(p =>
    p.id === paymentId ? { ...p, ...patch, updatedAt: Date.now() } : p
  );
  return mockPayments.find(p => p.id === paymentId) as PaymentTransaction;
}

export async function settlePayment(
  orgId: string,
  paymentId: string
): Promise<PaymentTransaction> {
  if (USE_MOCK) {
    return mockDelay(
      patchPayment(paymentId, { status: "succeeded", settledAt: Date.now() })
    );
  }
  return merPost<PaymentTransaction>(`${base(orgId)}/payments/${paymentId}/settle`, {});
}

export async function failPayment(
  orgId: string,
  paymentId: string,
  reason: string
): Promise<PaymentTransaction> {
  if (USE_MOCK) {
    return mockDelay(patchPayment(paymentId, { status: "failed", failureReason: reason }));
  }
  return merPost<PaymentTransaction>(`${base(orgId)}/payments/${paymentId}/fail`, {
    reason,
  });
}

export async function refundPayment(
  orgId: string,
  paymentId: string,
  amount: number
): Promise<PaymentTransaction> {
  if (USE_MOCK) {
    const payment = mockPayments.find(p => p.id === paymentId) as PaymentTransaction;
    const refundedAmount = payment.refundedAmount + amount;
    return mockDelay(
      patchPayment(paymentId, {
        refundedAmount,
        status: refundedAmount >= payment.amount ? "refunded" : payment.status,
      })
    );
  }
  return merPost<PaymentTransaction>(`${base(orgId)}/payments/${paymentId}/refund`, {
    amount,
  });
}

export async function reconcilePayments(
  orgId: string,
  body: { provider: string; lines: ProviderStatementLine[] }
): Promise<ReconciliationReport> {
  if (USE_MOCK) {
    const system = mockPayments.filter(p => p.provider === body.provider);
    const byRef = new Map(system.map(p => [p.providerReference, p]));
    const missingInSystem: string[] = [];
    const amountMismatches: AmountMismatch[] = [];
    let matched = 0;
    for (const line of body.lines) {
      const found = byRef.get(line.providerReference);
      if (!found) missingInSystem.push(line.providerReference);
      else if (found.amount !== line.amount) {
        amountMismatches.push({
          providerReference: line.providerReference,
          systemAmount: found.amount,
          providerAmount: line.amount,
        });
      } else matched += 1;
    }
    const statementRefs = new Set(body.lines.map(l => l.providerReference));
    return mockDelay({
      provider: body.provider,
      matched,
      missingInSystem,
      missingAtProvider: system
        .filter(p => !statementRefs.has(p.providerReference))
        .map(p => p.providerReference),
      amountMismatches,
    });
  }
  return merPost<ReconciliationReport>(`${base(orgId)}/payments/reconcile`, body);
}

// ── E-invoices ─────────────────────────────────────────────────────────────
export async function listEInvoices(
  orgId: string,
  filter: { status?: EInvoiceStatus; sourceId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<EInvoice>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockEInvoices.filter(
          i =>
            (!filter.status || i.status === filter.status) &&
            (!filter.sourceId || i.sourceId === filter.sourceId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<EInvoice>(`${base(orgId)}/einvoices`, { ...filter, page, pageSize });
}

export async function getEInvoiceByNumber(
  orgId: string,
  invoiceNumber: string
): Promise<EInvoice> {
  if (USE_MOCK) {
    return mockDelay(
      mockEInvoices.find(i => i.invoiceNumber === invoiceNumber) as EInvoice
    );
  }
  return merGet<EInvoice>(
    `${base(orgId)}/einvoices/by-number/${encodeURIComponent(invoiceNumber)}`
  );
}

export async function draftEInvoice(
  orgId: string,
  body: {
    sourceType: EInvoiceSourceType;
    sourceId: string;
    buyerName?: string;
    buyerTaxCode?: string;
    subtotal?: number;
    vatAmount?: number;
    provider?: string;
    series?: string;
  }
): Promise<EInvoice> {
  if (USE_MOCK) {
    const subtotal = body.subtotal ?? 0;
    const vatAmount = body.vatAmount ?? 0;
    const invoice: EInvoice = {
      id: `ii000000-0000-4000-8000-${String(mockEInvoices.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      series: body.series ?? "1C26TAA",
      sourceType: body.sourceType,
      sourceId: body.sourceId,
      buyerName: body.buyerName,
      buyerTaxCode: body.buyerTaxCode,
      subtotal,
      vatAmount,
      total: subtotal + vatAmount,
      status: "draft",
      provider: body.provider ?? "misa-meinvoice",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockEInvoices = [...mockEInvoices, invoice];
    return mockDelay(invoice);
  }
  return merPost<EInvoice>(`${base(orgId)}/einvoices/draft`, body);
}

function patchEInvoice(invoiceId: string, patch: Partial<EInvoice>): EInvoice {
  mockEInvoices = mockEInvoices.map(i =>
    i.id === invoiceId ? { ...i, ...patch, updatedAt: Date.now() } : i
  );
  return mockEInvoices.find(i => i.id === invoiceId) as EInvoice;
}

export async function issueEInvoice(
  orgId: string,
  invoiceId: string
): Promise<EInvoice> {
  if (USE_MOCK) {
    return mockDelay(
      patchEInvoice(invoiceId, {
        status: "issued",
        invoiceNumber: String(mockEInvoices.length + 123).padStart(7, "0"),
        providerInvoiceId: `MEINV-${90000 + mockEInvoices.length}`,
        issuedAt: Date.now(),
      })
    );
  }
  return merPost<EInvoice>(`${base(orgId)}/einvoices/${invoiceId}/issue`, {});
}

export async function cancelEInvoice(
  orgId: string,
  invoiceId: string
): Promise<EInvoice> {
  if (USE_MOCK) return mockDelay(patchEInvoice(invoiceId, { status: "cancelled" }));
  return merPost<EInvoice>(`${base(orgId)}/einvoices/${invoiceId}/cancel`, {});
}

export async function replaceEInvoice(
  orgId: string,
  invoiceId: string
): Promise<EInvoice> {
  if (USE_MOCK) {
    const original = mockEInvoices.find(i => i.id === invoiceId) as EInvoice;
    const replacement: EInvoice = {
      ...original,
      id: `ii000000-0000-4000-8000-${String(mockEInvoices.length + 1).padStart(12, "0")}`,
      invoiceNumber: undefined,
      status: "draft",
      providerInvoiceId: undefined,
      issuedAt: undefined,
      replacedById: undefined,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockEInvoices = [...mockEInvoices, replacement];
    patchEInvoice(invoiceId, { status: "replaced", replacedById: replacement.id });
    return mockDelay(replacement);
  }
  return merPost<EInvoice>(`${base(orgId)}/einvoices/${invoiceId}/replace`, {});
}

// ── Cash registers ─────────────────────────────────────────────────────────
export async function listRegisters(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<CashRegister>> {
  if (USE_MOCK) return mockDelay(mockPage(mockRegisters, page, pageSize));
  return pageOf<CashRegister>(`${base(orgId)}/cash-registers`, { page, pageSize });
}

export async function createRegister(
  orgId: string,
  body: { code: string; name: string; warehouseId: string; provider?: string; series?: string }
): Promise<CashRegister> {
  if (USE_MOCK) {
    const register: CashRegister = {
      id: `ir000000-0000-4000-8000-${String(mockRegisters.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      code: body.code,
      name: body.name,
      warehouseId: body.warehouseId,
      provider: body.provider ?? "misa-meinvoice",
      series: body.series ?? "CR26",
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockRegisters = [...mockRegisters, register];
    return mockDelay(register);
  }
  return merPost<CashRegister>(`${base(orgId)}/cash-registers`, body);
}

export async function updateRegister(
  orgId: string,
  registerId: string,
  body: Partial<Pick<CashRegister, "name" | "provider" | "series" | "status">>
): Promise<CashRegister> {
  if (USE_MOCK) {
    mockRegisters = mockRegisters.map(r =>
      r.id === registerId ? { ...r, ...body, updatedAt: Date.now() } : r
    );
    return mockDelay(mockRegisters.find(r => r.id === registerId) as CashRegister);
  }
  return merPatch<CashRegister>(`${base(orgId)}/cash-registers/${registerId}`, body);
}

export async function listBatches(
  orgId: string,
  registerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<CashRegisterBatch>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(mockBatches.filter(b => b.registerId === registerId), page, pageSize)
    );
  }
  return pageOf<CashRegisterBatch>(
    `${base(orgId)}/cash-registers/${registerId}/batches`,
    { page, pageSize }
  );
}

export async function createBatch(
  orgId: string,
  registerId: string,
  body: { periodStart: string; periodEnd: string }
): Promise<CashRegisterBatch> {
  if (USE_MOCK) {
    const batch: CashRegisterBatch = {
      id: `ib000000-0000-4000-8000-${String(mockBatches.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `CRB-${String(mockBatches.length + 1).padStart(4, "0")}`,
      registerId,
      periodStart: body.periodStart,
      periodEnd: body.periodEnd,
      orderCount: 42,
      subtotal: 38500000,
      vatAmount: 3080000,
      total: 41580000,
      payload: { source: "mock" },
      status: "transmitted",
      providerReference: `TAX-${88000 + mockBatches.length}`,
      attempts: 1,
      lastAttemptAt: Date.now(),
      transmittedAt: Date.now(),
      createdAt: Date.now(),
    };
    mockBatches = [...mockBatches, batch];
    return mockDelay(batch);
  }
  return merPost<CashRegisterBatch>(
    `${base(orgId)}/cash-registers/${registerId}/batches`,
    body
  );
}

export async function retryBatch(
  orgId: string,
  batchId: string
): Promise<CashRegisterBatch> {
  if (USE_MOCK) {
    mockBatches = mockBatches.map(b =>
      b.id === batchId
        ? {
            ...b,
            status: "transmitted" as const,
            attempts: b.attempts + 1,
            lastError: undefined,
            lastAttemptAt: Date.now(),
            transmittedAt: Date.now(),
            providerReference: b.providerReference ?? `TAX-${88000 + b.attempts}`,
          }
        : b
    );
    return mockDelay(mockBatches.find(b => b.id === batchId) as CashRegisterBatch);
  }
  return merPost<CashRegisterBatch>(
    `${base(orgId)}/cash-register-batches/${batchId}/retry`,
    {}
  );
}
