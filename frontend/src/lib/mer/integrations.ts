import {
  merGet,
  merPatch,
  merPost,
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


// ── Providers (configuration) ──────────────────────────────────────────────
export async function listProviders(
  orgId: string,
  filter: { kind?: ProviderKind } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ProviderConfig>> {
    return toPage<ProviderConfig>(await merGet<any>(`${base(orgId)}/providers`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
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
    return merPatch<ProviderConfig>(`${base(orgId)}/providers/${encodeURIComponent(providerId)}`, body);
}

// ── Payments ───────────────────────────────────────────────────────────────
export async function listPayments(
  orgId: string,
  filter: { provider?: string; status?: PaymentStatus; referenceId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PaymentTransaction>> {
    return toPage<PaymentTransaction>(await merGet<any>(`${base(orgId)}/payments`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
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
    return merPost<PaymentTransaction>(`${base(orgId)}/payments`, body);
}


export async function settlePayment(
  orgId: string,
  paymentId: string
): Promise<PaymentTransaction> {
    return merPost<PaymentTransaction>(`${base(orgId)}/payments/${encodeURIComponent(paymentId)}/succeed`, {});
}

export async function failPayment(
  orgId: string,
  paymentId: string,
  reason: string
): Promise<PaymentTransaction> {
    return merPost<PaymentTransaction>(`${base(orgId)}/payments/${encodeURIComponent(paymentId)}/fail`, {
    reason,
  });
}

export async function refundPayment(
  orgId: string,
  paymentId: string,
  amount: number
): Promise<PaymentTransaction> {
    return merPost<PaymentTransaction>(`${base(orgId)}/payments/${encodeURIComponent(paymentId)}/refund`, {
    amount,
  });
}

export async function reconcilePayments(
  orgId: string,
  body: { provider: string; lines: ProviderStatementLine[] }
): Promise<ReconciliationReport> {
    return merPost<ReconciliationReport>(`${base(orgId)}/payments/reconcile`, body);
}

// ── E-invoices ─────────────────────────────────────────────────────────────
export async function listEInvoices(
  orgId: string,
  filter: { status?: EInvoiceStatus; sourceId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<EInvoice>> {
    return toPage<EInvoice>(await merGet<any>(`${base(orgId)}/einvoices`, { params: { ...filter, page, pageSize } }), { ...filter, page, pageSize });
}

export async function getEInvoiceByNumber(
  orgId: string,
  invoiceNumber: string
): Promise<EInvoice> {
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
    return merPost<EInvoice>(`${base(orgId)}/einvoices`, body);
}


export async function issueEInvoice(
  orgId: string,
  invoiceId: string
): Promise<EInvoice> {
    return merPost<EInvoice>(`${base(orgId)}/einvoices/${encodeURIComponent(invoiceId)}/issue`, {});
}

export async function cancelEInvoice(
  orgId: string,
  invoiceId: string
): Promise<EInvoice> {
    return merPost<EInvoice>(`${base(orgId)}/einvoices/${encodeURIComponent(invoiceId)}/cancel`, {});
}

export async function replaceEInvoice(
  orgId: string,
  invoiceId: string
): Promise<EInvoice> {
    return merPost<EInvoice>(`${base(orgId)}/einvoices/${encodeURIComponent(invoiceId)}/replace`, {});
}

// ── Cash registers ─────────────────────────────────────────────────────────
export async function listRegisters(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<CashRegister>> {
    return toPage<CashRegister>(await merGet<any>(`${base(orgId)}/cash-registers`, { params: { page, pageSize } }), { page, pageSize });
}

export async function createRegister(
  orgId: string,
  body: { code: string; name: string; warehouseId: string; provider?: string; series?: string }
): Promise<CashRegister> {
    return merPost<CashRegister>(`${base(orgId)}/cash-registers`, body);
}

export async function updateRegister(
  orgId: string,
  registerId: string,
  body: Partial<Pick<CashRegister, "name" | "provider" | "series" | "status">>
): Promise<CashRegister> {
    return merPatch<CashRegister>(`${base(orgId)}/cash-registers/${encodeURIComponent(registerId)}`, body);
}

export async function listBatches(
  orgId: string,
  registerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<CashRegisterBatch>> {
    return toPage<CashRegisterBatch>(await merGet<any>(`${base(orgId)}/cash-registers/${encodeURIComponent(registerId)}/transmission-batches`, { params: { page, pageSize } }), { page, pageSize });
}

export async function createBatch(
  orgId: string,
  registerId: string,
  body: { periodStart: string; periodEnd: string }
): Promise<CashRegisterBatch> {
    return merPost<CashRegisterBatch>(
    `${base(orgId)}/cash-registers/${encodeURIComponent(registerId)}/transmission-batches`,
    body
  );
}

export async function retryBatch(
  orgId: string,
  registerId: string,
  batchId: string
): Promise<CashRegisterBatch> {
  return merPost<CashRegisterBatch>(
    `${base(orgId)}/cash-registers/${encodeURIComponent(registerId)}/transmission-batches/${encodeURIComponent(batchId)}/retry`,
    {}
  );
}

export interface IntegrationHealth {
  status: string;
  providers?: unknown;
  [key: string]: unknown;
}
export async function integrationHealth(orgId: string): Promise<IntegrationHealth> {
  return merGet<IntegrationHealth>(`${base(orgId)}/health`);
}

export async function getPayment(
  orgId: string,
  paymentId: string
): Promise<PaymentTransaction> {
  return merGet<PaymentTransaction>(`${base(orgId)}/payments/${encodeURIComponent(paymentId)}`);
}

export async function getEInvoice(
  orgId: string,
  invoiceId: string
): Promise<EInvoice> {
  return merGet<EInvoice>(`${base(orgId)}/einvoices/${encodeURIComponent(invoiceId)}`);
}

export async function getRegister(
  orgId: string,
  registerId: string
): Promise<CashRegister> {
  return merGet<CashRegister>(`${base(orgId)}/cash-registers/${encodeURIComponent(registerId)}`);
}

export async function getBatch(
  orgId: string,
  registerId: string,
  batchId: string
): Promise<CashRegisterBatch> {
  return merGet<CashRegisterBatch>(
    `${base(orgId)}/cash-registers/${encodeURIComponent(registerId)}/transmission-batches/${encodeURIComponent(batchId)}`
  );
}
