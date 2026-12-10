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
// NOTE on credit limits: b2b-sales exposes NO credit-limit endpoint
// and no credit-limit field — credit exposure is governed by the
// finance-receivables documents (Phase 3 screens) and CRM segments,
// not by this module. The screens below therefore show exactly the
// surface the API has; nothing is invented.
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

const CUSTOMER_ID = "f1111111-1111-4111-8111-111111111111";
const WH = "11111111-1111-4111-8111-111111111111";
const QUOTE_ID = "f2222222-2222-4222-8222-222222222222";
const ORDER_ID = "f3333333-3333-4333-8333-333333333333";

const line = (sku: string, quantity: number, unitPrice: number, vatRate = 0.1): B2bLine => {
  const subtotal = quantity * unitPrice;
  const vatAmount = Math.round(subtotal * vatRate);
  return { sku, quantity, unitPrice, vatRate, subtotal, vatAmount, total: subtotal + vatAmount };
};

// ── Segment price list (settings) ──────────────────────────────────────────
export async function listPriceList(
  orgId: string,
  filter: { sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bPriceListEntry>> {
    return pageOf<B2bPriceListEntry>(`${base(orgId)}/price-list`, {
    ...filter,
    page,
    pageSize,
  });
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
    return pageOf<Quotation>(`${base(orgId)}/quotations`, { ...filter, page, pageSize });
}

export async function getQuotation(
  orgId: string,
  quotationId: string
): Promise<Quotation> {
    return merGet<Quotation>(`${base(orgId)}/quotations/${quotationId}`);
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
    return merPost<Quotation>(`${base(orgId)}/quotations/${quotationId}/${action}`, {});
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
    return merPost<B2bOrder>(`${base(orgId)}/quotations/${quotationId}/orders`, {});
}

export async function listOrders(
  orgId: string,
  filter: { customerId?: string; status?: B2bOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bOrder>> {
    return pageOf<B2bOrder>(`${base(orgId)}/orders`, { ...filter, page, pageSize });
}

export async function getOrder(orgId: string, orderId: string): Promise<B2bOrder> {
    return merGet<B2bOrder>(`${base(orgId)}/orders/${orderId}`);
}

export async function deliverOrder(
  orgId: string,
  orderId: string
): Promise<B2bOrder> {
    return merPost<B2bOrder>(`${base(orgId)}/orders/${orderId}/deliver`, {});
}

// ── Invoices ───────────────────────────────────────────────────────────────
export async function issueInvoice(
  orgId: string,
  orderId: string,
  dueDays?: number
): Promise<B2bInvoice> {
    return merPost<B2bInvoice>(`${base(orgId)}/orders/${orderId}/invoices`, {
    dueDays,
  });
}

export async function listInvoices(
  orgId: string,
  filter: { customerId?: string; status?: B2bInvoiceStatus; orderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bInvoice>> {
    return pageOf<B2bInvoice>(`${base(orgId)}/invoices`, { ...filter, page, pageSize });
}

export async function getInvoice(
  orgId: string,
  invoiceId: string
): Promise<B2bInvoice> {
    return merGet<B2bInvoice>(`${base(orgId)}/invoices/${invoiceId}`);
}
