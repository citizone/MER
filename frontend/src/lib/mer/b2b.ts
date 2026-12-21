import {
  merGet,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// b2b-sales API surface (frontend Phase 4 — Sales group, FE-12 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/sales/modules/b2b-sales/
// domain/b2b-sales.ts): the deliberate, negotiated counterpart of
// the POS flow — a quotation is priced (from the CRM segment price
// list when no explicit price is given), accepted, turned into an
// order, delivered out of the inventory ledger, and only then
// invoiced on credit. The receivable lives in finance-receivables
// and the revenue in accounting; this module tracks the commercial
// documents and mirrors their payment status from FIN events.
//
// Credit terms + dealer self-ordering (UP26) are exposed below; dealer
// prices always resolve from the price list, never from the client.
//
// ─────────────────────────────────────────────────────────────────────────────

export interface B2bPriceListEntry {
  id: string;
  tenantId: string;
  segmentId: string | null;
  sku: string;
  unitPrice: number;
  createdAt: number;
  updatedAt: number;
}

export interface B2bLine {
  sku: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  subtotal: number;
  vatAmount: number;
  total: number;
}

export type QuotationStatus = "draft" | "sent" | "accepted" | "expired";

export interface Quotation {
  id: string;
  tenantId: string;
  number: string;
  customerId: string;
  warehouseId: string;
  status: QuotationStatus;
  lines: B2bLine[];
  subtotal: number;
  vatAmount: number;
  total: number;
  validUntil: number;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
  sentAt?: number;
  acceptedAt?: number;
}

export type B2bOrderStatus =
  | "confirmed"
  | "delivered"
  | "invoiced"
  | "partially-paid"
  | "paid"
  | "cancelled";

export interface B2bOrder {
  id: string;
  tenantId: string;
  number: string;
  quotationId: string;
  customerId: string;
  warehouseId: string;
  status: B2bOrderStatus;
  lines: B2bLine[];
  subtotal: number;
  vatAmount: number;
  total: number;
  invoiceId?: string;
  financeDocumentId?: string;
  createdAt: number;
  deliveredAt?: number;
  invoicedAt?: number;
}

export type B2bInvoiceStatus = "issued" | "partially-paid" | "paid";

export interface B2bInvoice {
  id: string;
  tenantId: string;
  number: string;
  orderId: string;
  customerId: string;
  status: B2bInvoiceStatus;
  subtotal: number;
  vatAmount: number;
  total: number;
  dueDate: number;
  financeDocumentId?: string;
  issuedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/b2b`;

export const b2bOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  request: Promise<any>,
  page = 1,
  pageSize = 20
): Promise<PageResult<T>> {
  const data: any = await request;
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


// ── Segment price list (settings) ──────────────────────────────────────────
export async function listPriceList(
  orgId: string,
  filter: { sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bPriceListEntry>> {
    return pageOf<B2bPriceListEntry>(merGet<any>(`${base(orgId)}/price-list`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function setPriceListEntry(
  orgId: string,
  body: { segmentId?: string | null; sku: string; unitPrice: number }
): Promise<B2bPriceListEntry> {
    return merPost<B2bPriceListEntry>(`${base(orgId)}/price-list`, body);
}

// ── Quotations ─────────────────────────────────────────────────────────────
export interface QuotationBody {
  customerId: string;
  warehouseId: string;
  lines: { sku: string; quantity: number; unitPrice?: number; vatRate?: number }[];
  validUntil?: number;
  validityDays?: number;
}

export async function listQuotations(
  orgId: string,
  filter: { customerId?: string; status?: QuotationStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Quotation>> {
    return pageOf<Quotation>(merGet<any>(`${base(orgId)}/quotations`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function getQuotation(
  orgId: string,
  quotationId: string
): Promise<Quotation> {
    return merGet<Quotation>(`${base(orgId)}/quotations/${encodeURIComponent(quotationId)}`);
}

export async function createQuotation(
  orgId: string,
  body: QuotationBody
): Promise<Quotation> {
    return merPost<Quotation>(`${base(orgId)}/quotations`, body);
}

async function quotationAction(
  orgId: string,
  quotationId: string,
  action: "send" | "accept"
): Promise<Quotation> {
    return merPost<Quotation>(`${base(orgId)}/quotations/${encodeURIComponent(quotationId)}/${encodeURIComponent(action)}`, {});
}

export const sendQuotation = (orgId: string, quotationId: string) =>
  quotationAction(orgId, quotationId, "send");
export const acceptQuotation = (orgId: string, quotationId: string) =>
  quotationAction(orgId, quotationId, "accept");

// ── Orders ─────────────────────────────────────────────────────────────────
export async function createOrderFromQuotation(
  orgId: string,
  quotationId: string
): Promise<B2bOrder> {
    return merPost<B2bOrder>(`${base(orgId)}/quotations/${encodeURIComponent(quotationId)}/orders`, {});
}

export async function listOrders(
  orgId: string,
  filter: { customerId?: string; status?: B2bOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bOrder>> {
    return pageOf<B2bOrder>(merGet<any>(`${base(orgId)}/orders`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function getOrder(orgId: string, orderId: string): Promise<B2bOrder> {
    return merGet<B2bOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}`);
}

export async function deliverOrder(
  orgId: string,
  orderId: string
): Promise<B2bOrder> {
    return merPost<B2bOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/deliver`, {});
}

// ── Invoices ───────────────────────────────────────────────────────────────
export async function issueInvoice(
  orgId: string,
  orderId: string,
  dueDays?: number
): Promise<B2bInvoice> {
    return merPost<B2bInvoice>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/invoices`, {
    dueDays,
  });
}

export async function listInvoices(
  orgId: string,
  filter: { customerId?: string; status?: B2bInvoiceStatus; orderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bInvoice>> {
    return pageOf<B2bInvoice>(merGet<any>(`${base(orgId)}/invoices`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function getInvoice(
  orgId: string,
  invoiceId: string
): Promise<B2bInvoice> {
    return merGet<B2bInvoice>(`${base(orgId)}/invoices/${encodeURIComponent(invoiceId)}`);
}

// ── Customer decision / signature request ──────────────────────────────────
export async function recordCustomerDecision(
  orgId: string,
  quotationId: string,
  body: {
    decision: "approved" | "rejected";
    decidedBy: string;
    comment?: string;
    requireSignature?: boolean;
  }
): Promise<Quotation> {
  return merPost<Quotation>(
    `${base(orgId)}/quotations/${encodeURIComponent(quotationId)}/customer-decision`,
    body
  );
}
export async function requestQuotationSignature(
  orgId: string,
  quotationId: string
): Promise<Quotation> {
  return merPost<Quotation>(
    `${base(orgId)}/quotations/${encodeURIComponent(quotationId)}/signature-request`,
    {}
  );
}

// ── Credit terms ───────────────────────────────────────────────────────────
export interface CustomerCreditTerms {
  id: string;
  tenantId: string;
  customerId: string;
  creditLimit: number;
  paymentTermDays: number;
  status: "active" | "suspended";
  note?: string;
  createdAt: number;
  updatedAt: number;
}
export interface CustomerCreditSummary {
  customerId: string;
  terms: CustomerCreditTerms | null;
  creditLimit: number | null;
  invoiceOutstanding: number;
  openOrderTotal: number;
  exposure: number;
  availableCredit: number | null;
  overLimit: boolean;
}
export async function setCreditTerms(
  orgId: string,
  customerId: string,
  body: {
    creditLimit: number;
    paymentTermDays?: number;
    status?: "active" | "suspended";
    note?: string;
  }
): Promise<CustomerCreditTerms> {
  return merPost<CustomerCreditTerms>(
    `${base(orgId)}/customers/${encodeURIComponent(customerId)}/credit-terms`,
    body
  );
}
export async function getCreditSummary(
  orgId: string,
  customerId: string
): Promise<CustomerCreditSummary> {
  return merGet<CustomerCreditSummary>(
    `${base(orgId)}/customers/${encodeURIComponent(customerId)}/credit`
  );
}

// ── Dealer portal ──────────────────────────────────────────────────────────
export interface DealerCatalogEntry {
  sku: string;
  unitPrice: number;
  priceSource: "customer" | "segment" | "default";
}
export async function getDealerCatalog(
  orgId: string,
  customerId: string
): Promise<DealerCatalogEntry[]> {
  const data: any = await merGet<any>(`${base(orgId)}/dealer/catalog`, {
    params: { customerId },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}
export async function createDealerOrder(
  orgId: string,
  body: {
    customerId: string;
    warehouseId: string;
    lines: { sku: string; quantity: number; vatRate?: number }[];
    clientOrderId?: string;
  }
): Promise<B2bOrder> {
  return merPost<B2bOrder>(`${base(orgId)}/dealer/orders`, body);
}
export async function listDealerOrders(
  orgId: string,
  customerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bOrder>> {
  return pageOf<B2bOrder>(merGet<any>(`${base(orgId)}/dealer/orders`, { params: {
    customerId,
    page,
    pageSize,
  } }), page, pageSize);
}
