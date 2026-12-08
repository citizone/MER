import {
  merGet,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
const CUSTOMER_ID = "f1111111-1111-4111-8111-111111111111";
const WH = "11111111-1111-4111-8111-111111111111";
const QUOTE_ID = "f2222222-2222-4222-8222-222222222222";
const ORDER_ID = "f3333333-3333-4333-8333-333333333333";

const line = (sku: string, quantity: number, unitPrice: number, vatRate = 0.1): B2bLine => {
  const subtotal = quantity * unitPrice;
  const vatAmount = Math.round(subtotal * vatRate);
  return { sku, quantity, unitPrice, vatRate, subtotal, vatAmount, total: subtotal + vatAmount };
};

let mockPrices: B2bPriceListEntry[] = [
  {
    id: "f4444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    segmentId: null,
    sku: "IP15-128-BLK",
    unitPrice: 20500000,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
  {
    id: "f4545454-5454-4454-8454-545454545454",
    tenantId: "mock",
    segmentId: "seg-dai-ly-vang",
    sku: "IP15-128-BLK",
    unitPrice: 19800000,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockQuotations: Quotation[] = [
  {
    id: QUOTE_ID,
    tenantId: "mock",
    number: "QT-0001",
    customerId: CUSTOMER_ID,
    warehouseId: WH,
    status: "sent",
    lines: [line("IP15-128-BLK", 50, 20500000)],
    subtotal: 1025000000,
    vatAmount: 102500000,
    total: 1127500000,
    validUntil: 1737000000000,
    createdAt: 1733400000000,
    updatedAt: 1733500000000,
    sentAt: 1733500000000,
  },
];

let mockOrders: B2bOrder[] = [
  {
    id: ORDER_ID,
    tenantId: "mock",
    number: "SO-0001",
    quotationId: "f2626262-6262-4626-8626-262626262626",
    customerId: CUSTOMER_ID,
    warehouseId: WH,
    status: "confirmed",
    lines: [line("IP15-128-BLK", 20, 20500000)],
    subtotal: 410000000,
    vatAmount: 41000000,
    total: 451000000,
    createdAt: 1733300000000,
  },
];

let mockInvoices: B2bInvoice[] = [];

// ── Segment price list (settings) ──────────────────────────────────────────
export async function listPriceList(
  orgId: string,
  filter: { sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bPriceListEntry>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockPrices.filter(p => !filter.sku || p.sku === filter.sku),
        page,
        pageSize
      )
    );
  }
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
  if (USE_MOCK) {
    const segmentId = body.segmentId ?? null;
    const existing = mockPrices.find(p => p.sku === body.sku && p.segmentId === segmentId);
    if (existing) {
      const next = { ...existing, unitPrice: body.unitPrice, updatedAt: Date.now() };
      mockPrices = mockPrices.map(p => (p.id === existing.id ? next : p));
      return mockDelay(next);
    }
    const entry: B2bPriceListEntry = {
      id: `f4000000-0000-4000-8000-${String(mockPrices.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      segmentId,
      sku: body.sku,
      unitPrice: body.unitPrice,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPrices = [...mockPrices, entry];
    return mockDelay(entry);
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockQuotations.filter(
          q =>
            (!filter.customerId || q.customerId === filter.customerId) &&
            (!filter.status || q.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Quotation>(`${base(orgId)}/quotations`, { ...filter, page, pageSize });
}

export async function getQuotation(
  orgId: string,
  quotationId: string
): Promise<Quotation> {
  if (USE_MOCK) {
    return mockDelay(mockQuotations.find(q => q.id === quotationId) as Quotation);
  }
  return merGet<Quotation>(`${base(orgId)}/quotations/${quotationId}`);
}

export async function createQuotation(
  orgId: string,
  body: QuotationBody
): Promise<Quotation> {
  if (USE_MOCK) {
    const lines = body.lines.map(l => {
      const price =
        l.unitPrice ??
        mockPrices.find(p => p.sku === l.sku && p.segmentId === null)?.unitPrice ??
        0;
      return line(l.sku, l.quantity, price, l.vatRate ?? 0.1);
    });
    const quotation: Quotation = {
      id: `f2000000-0000-4000-8000-${String(mockQuotations.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `QT-${String(mockQuotations.length + 1).padStart(4, "0")}`,
      customerId: body.customerId,
      warehouseId: body.warehouseId,
      status: "draft",
      lines,
      subtotal: lines.reduce((s, l) => s + l.subtotal, 0),
      vatAmount: lines.reduce((s, l) => s + l.vatAmount, 0),
      total: lines.reduce((s, l) => s + l.total, 0),
      validUntil:
        body.validUntil ?? Date.now() + (body.validityDays ?? 30) * 86400000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockQuotations = [...mockQuotations, quotation];
    return mockDelay(quotation);
  }
  return merPost<Quotation>(`${base(orgId)}/quotations`, body);
}

async function quotationAction(
  orgId: string,
  quotationId: string,
  action: "send" | "accept"
): Promise<Quotation> {
  if (USE_MOCK) {
    mockQuotations = mockQuotations.map(q =>
      q.id === quotationId
        ? {
            ...q,
            status: action === "send" ? ("sent" as const) : ("accepted" as const),
            sentAt: action === "send" ? Date.now() : q.sentAt,
            acceptedAt: action === "accept" ? Date.now() : q.acceptedAt,
            updatedAt: Date.now(),
          }
        : q
    );
    return mockDelay(mockQuotations.find(q => q.id === quotationId) as Quotation);
  }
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
  if (USE_MOCK) {
    const q = mockQuotations.find(x => x.id === quotationId) as Quotation;
    const order: B2bOrder = {
      id: `f3000000-0000-4000-8000-${String(mockOrders.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `SO-${String(mockOrders.length + 1).padStart(4, "0")}`,
      quotationId: q.id,
      customerId: q.customerId,
      warehouseId: q.warehouseId,
      status: "confirmed",
      lines: q.lines,
      subtotal: q.subtotal,
      vatAmount: q.vatAmount,
      total: q.total,
      createdAt: Date.now(),
    };
    mockOrders = [...mockOrders, order];
    return mockDelay(order);
  }
  return merPost<B2bOrder>(`${base(orgId)}/quotations/${quotationId}/orders`, {});
}

export async function listOrders(
  orgId: string,
  filter: { customerId?: string; status?: B2bOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<B2bOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOrders.filter(
          o =>
            (!filter.customerId || o.customerId === filter.customerId) &&
            (!filter.status || o.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<B2bOrder>(`${base(orgId)}/orders`, { ...filter, page, pageSize });
}

export async function getOrder(orgId: string, orderId: string): Promise<B2bOrder> {
  if (USE_MOCK) {
    return mockDelay(mockOrders.find(o => o.id === orderId) as B2bOrder);
  }
  return merGet<B2bOrder>(`${base(orgId)}/orders/${orderId}`);
}

export async function deliverOrder(
  orgId: string,
  orderId: string
): Promise<B2bOrder> {
  if (USE_MOCK) {
    mockOrders = mockOrders.map(o =>
      o.id === orderId
        ? { ...o, status: "delivered" as const, deliveredAt: Date.now() }
        : o
    );
    return mockDelay(mockOrders.find(o => o.id === orderId) as B2bOrder);
  }
  return merPost<B2bOrder>(`${base(orgId)}/orders/${orderId}/deliver`, {});
}

// ── Invoices ───────────────────────────────────────────────────────────────
export async function issueInvoice(
  orgId: string,
  orderId: string,
  dueDays?: number
): Promise<B2bInvoice> {
  if (USE_MOCK) {
    const order = mockOrders.find(o => o.id === orderId) as B2bOrder;
    const invoice: B2bInvoice = {
      id: `f5000000-0000-4000-8000-${String(mockInvoices.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `INV-${String(mockInvoices.length + 1).padStart(4, "0")}`,
      orderId: order.id,
      customerId: order.customerId,
      status: "issued",
      subtotal: order.subtotal,
      vatAmount: order.vatAmount,
      total: order.total,
      dueDate: Date.now() + (dueDays ?? 30) * 86400000,
      issuedAt: Date.now(),
    };
    mockInvoices = [...mockInvoices, invoice];
    mockOrders = mockOrders.map(o =>
      o.id === orderId ? { ...o, status: "invoiced" as const, invoiceId: invoice.id, invoicedAt: Date.now() } : o
    );
    return mockDelay(invoice);
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockInvoices.filter(
          i =>
            (!filter.customerId || i.customerId === filter.customerId) &&
            (!filter.status || i.status === filter.status) &&
            (!filter.orderId || i.orderId === filter.orderId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<B2bInvoice>(`${base(orgId)}/invoices`, { ...filter, page, pageSize });
}

export async function getInvoice(
  orgId: string,
  invoiceId: string
): Promise<B2bInvoice> {
  if (USE_MOCK) {
    return mockDelay(mockInvoices.find(i => i.id === invoiceId) as B2bInvoice);
  }
  return merGet<B2bInvoice>(`${base(orgId)}/invoices/${invoiceId}`);
}
