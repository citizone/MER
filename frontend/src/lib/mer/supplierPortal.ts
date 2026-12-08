import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";
import type { PurchaseOrder } from "./purchasing";

// ─────────────────────────────────────────────────────────────────────────────
// supplier-portal API surface — ADMIN side (frontend Phase 3, Supply
// group).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/supply/modules/supplier-portal/
// domain/supplier-portal.ts): the restricted self-service surface a
// supplier uses to work with one tenant. Isolation is the core
// invariant (SUP-01): a portal account links exactly one login user
// to exactly one supplier record owned by purchasing, and every
// portal read or write is scoped by that link — the supplier id is
// never accepted from the client for supplier-facing calls.
//
// These admin screens therefore work in two modes, kept explicit in
// the UI: tenant-admin calls (accounts, document status) and
// supplier-scoped previews that require the portal user's id, exactly
// as the API does. Business records stay with their owning modules:
// purchase orders belong to purchasing, payables to
// finance-receivables; the portal keeps only collaboration artefacts.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export interface SupplierAccount {
  id: string;
  tenantId: string;
  userId: string;
  supplierId: string;
  displayName?: string;
  email?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type PoConfirmationMode = "full" | "partial" | "reschedule";

export interface PoConfirmationLine {
  sku: string;
  quantity: number;
}

export interface PoConfirmation {
  id: string;
  tenantId: string;
  purchaseOrderId: string;
  supplierId: string;
  accountId: string;
  mode: PoConfirmationMode;
  lines: PoConfirmationLine[];
  newExpectedDate?: number;
  reason?: string;
  correlationId: string;
  createdAt: number;
}

export interface AsnLine {
  sku: string;
  quantity: number;
  lot?: string;
  expiryDate?: number;
}

export type AsnStatus = "announced" | "cancelled";

export interface AsnNotice {
  id: string;
  tenantId: string;
  number: string;
  purchaseOrderId: string;
  supplierId: string;
  accountId: string;
  packageCount: number;
  lines: AsnLine[];
  expectedArrivalDate?: number;
  note?: string;
  status: AsnStatus;
  correlationId: string;
  createdAt: number;
}

export type SupplierDocumentKind =
  | "invoice"
  | "delivery-note"
  | "quality-certificate"
  | "other";

export type SupplierDocumentStatus = "uploaded" | "verified" | "rejected";

export interface SupplierDocument {
  id: string;
  tenantId: string;
  supplierId: string;
  accountId: string;
  purchaseOrderId?: string;
  kind: SupplierDocumentKind;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  status: SupplierDocumentStatus;
  statusNote?: string;
  correlationId: string;
  createdAt: number;
  updatedAt: number;
}

export type SupplierNotificationKind =
  | "order-issued"
  | "goods-received"
  | "document-status"
  | "payment-made";

export interface SupplierNotification {
  id: string;
  tenantId: string;
  accountId: string;
  supplierId: string;
  kind: SupplierNotificationKind;
  referenceId: string;
  message: string;
  createdAt: number;
}

export interface PayableStatementLine {
  documentId: string;
  sourceType: string;
  sourceId: string;
  issueDate: number;
  expectedPaymentDate: number;
  total: number;
  paidAmount: number;
  outstanding: number;
  status: string;
}

export interface PayableStatement {
  supplierId: string;
  documents: PayableStatementLine[];
  totalOutstanding: number;
  totalPaid: number;
}

const base = (orgId: string) => `/orgs/${orgId}/supplier-portal`;

export const supplierPortalOrgId = (): string => getDefaultOrgId();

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
const SUPPLIER_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const PORTAL_USER = "u-portal-0001";

let mockAccounts: SupplierAccount[] = [
  {
    id: "h1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    userId: PORTAL_USER,
    supplierId: SUPPLIER_ID,
    displayName: "Minh Anh — cổng NCC",
    email: "portal@minhanh.example.vn",
    active: true,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

const mockOwnOrders: PurchaseOrder[] = [
  {
    id: "b1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    number: "PO-0001",
    supplierId: SUPPLIER_ID,
    warehouseId: "11111111-1111-4111-8111-111111111111",
    status: "approved",
    lines: [
      { sku: "IP15-128-BLK", quantity: 10, unitCost: 15000000, vatRate: 0.1, receivedQuantity: 0 },
    ],
    subtotal: 150000000,
    vatAmount: 15000000,
    total: 165000000,
    expectedDate: 1734000000000,
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockConfirmations: PoConfirmation[] = [
  {
    id: "h2222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    purchaseOrderId: mockOwnOrders[0].id,
    supplierId: SUPPLIER_ID,
    accountId: mockAccounts[0].id,
    mode: "full",
    lines: [{ sku: "IP15-128-BLK", quantity: 10 }],
    correlationId: "mock-corr-sup-1",
    createdAt: 1733100000000,
  },
];

let mockAsns: AsnNotice[] = [
  {
    id: "h3333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    number: "ASN-0001",
    purchaseOrderId: mockOwnOrders[0].id,
    supplierId: SUPPLIER_ID,
    accountId: mockAccounts[0].id,
    packageCount: 5,
    lines: [{ sku: "IP15-128-BLK", quantity: 10, lot: "LOT-2024-118" }],
    expectedArrivalDate: 1733900000000,
    status: "announced",
    correlationId: "mock-corr-sup-2",
    createdAt: 1733200000000,
  },
];

let mockDocuments: SupplierDocument[] = [
  {
    id: "h4444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    supplierId: SUPPLIER_ID,
    accountId: mockAccounts[0].id,
    purchaseOrderId: mockOwnOrders[0].id,
    kind: "invoice",
    fileName: "hoa-don-PO-0001.pdf",
    contentType: "application/pdf",
    sizeBytes: 248120,
    status: "uploaded",
    correlationId: "mock-corr-sup-3",
    createdAt: 1733250000000,
    updatedAt: 1733250000000,
  },
];

let mockNotifications: SupplierNotification[] = [
  {
    id: "h5555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    accountId: mockAccounts[0].id,
    supplierId: SUPPLIER_ID,
    kind: "order-issued",
    referenceId: mockOwnOrders[0].id,
    message: "Đơn mua PO-0001 đã được phát hành cho quý công ty.",
    createdAt: 1733000000000,
  },
];

// ── Accounts (admin) ───────────────────────────────────────────────────────
export async function listAccounts(
  orgId: string,
  filter: { supplierId?: string; active?: boolean } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SupplierAccount>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockAccounts.filter(
          a =>
            (!filter.supplierId || a.supplierId === filter.supplierId) &&
            (filter.active === undefined || a.active === filter.active)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<SupplierAccount>(`${base(orgId)}/accounts`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createAccount(
  orgId: string,
  body: {
    userId: string;
    supplierId: string;
    displayName?: string;
    email?: string;
  }
): Promise<SupplierAccount> {
  if (USE_MOCK) {
    const account: SupplierAccount = {
      id: `h6666666-6666-4666-8666-${String(mockAccounts.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockAccounts = [...mockAccounts, account];
    return mockDelay(account);
  }
  return merPost<SupplierAccount>(`${base(orgId)}/accounts`, body);
}

export async function deactivateAccount(
  orgId: string,
  accountId: string
): Promise<SupplierAccount> {
  if (USE_MOCK) {
    mockAccounts = mockAccounts.map(a =>
      a.id === accountId ? { ...a, active: false, updatedAt: Date.now() } : a
    );
    return mockDelay(mockAccounts.find(a => a.id === accountId) as SupplierAccount);
  }
  return merPost<SupplierAccount>(
    `${base(orgId)}/accounts/${accountId}/deactivate`,
    {}
  );
}

// ── Supplier-scoped views (require the portal user's id, SUP-01) ──────────
export async function listOwnPurchaseOrders(
  orgId: string,
  userId: string,
  filter: { status?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOwnOrders.filter(
          o => !filter.status || o.status === filter.status
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PurchaseOrder>(`${base(orgId)}/purchase-orders`, {
    userId,
    ...filter,
    page,
    pageSize,
  });
}

export async function confirmPurchaseOrder(
  orgId: string,
  orderId: string,
  body: {
    userId: string;
    mode?: PoConfirmationMode;
    lines?: PoConfirmationLine[];
    newExpectedDate?: number;
    reason?: string;
  }
): Promise<PoConfirmation> {
  if (USE_MOCK) {
    const confirmation: PoConfirmation = {
      id: `h7777777-7777-4777-8777-${String(mockConfirmations.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      purchaseOrderId: orderId,
      supplierId: SUPPLIER_ID,
      accountId: mockAccounts[0].id,
      mode: body.mode ?? "full",
      lines: body.lines ?? [],
      newExpectedDate: body.newExpectedDate,
      reason: body.reason,
      correlationId: "mock-corr-sup-new",
      createdAt: Date.now(),
    };
    mockConfirmations = [confirmation, ...mockConfirmations];
    return mockDelay(confirmation);
  }
  return merPost<PoConfirmation>(
    `${base(orgId)}/purchase-orders/${orderId}/confirm`,
    body
  );
}

export async function listOwnConfirmations(
  orgId: string,
  userId: string,
  filter: { purchaseOrderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PoConfirmation>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockConfirmations.filter(
          c => !filter.purchaseOrderId || c.purchaseOrderId === filter.purchaseOrderId
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PoConfirmation>(`${base(orgId)}/confirmations`, {
    userId,
    ...filter,
    page,
    pageSize,
  });
}

export async function createAsn(
  orgId: string,
  body: {
    userId: string;
    purchaseOrderId: string;
    packageCount: number;
    lines: AsnLine[];
    expectedArrivalDate?: number;
    note?: string;
  }
): Promise<AsnNotice> {
  if (USE_MOCK) {
    const asn: AsnNotice = {
      id: `h8888888-8888-4888-8888-${String(mockAsns.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `ASN-${String(mockAsns.length + 1).padStart(4, "0")}`,
      purchaseOrderId: body.purchaseOrderId,
      supplierId: SUPPLIER_ID,
      accountId: mockAccounts[0].id,
      packageCount: body.packageCount,
      lines: body.lines,
      expectedArrivalDate: body.expectedArrivalDate,
      note: body.note,
      status: "announced",
      correlationId: "mock-corr-sup-new",
      createdAt: Date.now(),
    };
    mockAsns = [asn, ...mockAsns];
    return mockDelay(asn);
  }
  return merPost<AsnNotice>(`${base(orgId)}/asn`, body);
}

export async function listOwnAsns(
  orgId: string,
  userId: string,
  filter: { purchaseOrderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AsnNotice>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockAsns.filter(
          a => !filter.purchaseOrderId || a.purchaseOrderId === filter.purchaseOrderId
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<AsnNotice>(`${base(orgId)}/asn`, {
    userId,
    ...filter,
    page,
    pageSize,
  });
}

// ── Documents (two-sided status) ───────────────────────────────────────────
export async function listDocuments(
  orgId: string,
  filter: {
    userId?: string;
    supplierId?: string;
    purchaseOrderId?: string;
    status?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SupplierDocument>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockDocuments.filter(
          d =>
            (!filter.supplierId || d.supplierId === filter.supplierId) &&
            (!filter.purchaseOrderId ||
              d.purchaseOrderId === filter.purchaseOrderId) &&
            (!filter.status || d.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<SupplierDocument>(`${base(orgId)}/documents`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function uploadDocument(
  orgId: string,
  body: {
    userId: string;
    kind: SupplierDocumentKind;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    purchaseOrderId?: string;
  }
): Promise<SupplierDocument> {
  if (USE_MOCK) {
    const doc: SupplierDocument = {
      id: `h9999999-9999-4999-8999-${String(mockDocuments.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      supplierId: SUPPLIER_ID,
      accountId: mockAccounts[0].id,
      purchaseOrderId: body.purchaseOrderId,
      kind: body.kind,
      fileName: body.fileName,
      contentType: body.contentType,
      sizeBytes: body.sizeBytes,
      status: "uploaded",
      correlationId: "mock-corr-sup-new",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockDocuments = [doc, ...mockDocuments];
    return mockDelay(doc);
  }
  return merPost<SupplierDocument>(`${base(orgId)}/documents`, body);
}

export async function updateDocumentStatus(
  orgId: string,
  documentId: string,
  body: { status: "verified" | "rejected"; note?: string }
): Promise<SupplierDocument> {
  if (USE_MOCK) {
    mockDocuments = mockDocuments.map(d =>
      d.id === documentId
        ? { ...d, status: body.status, statusNote: body.note, updatedAt: Date.now() }
        : d
    );
    return mockDelay(
      mockDocuments.find(d => d.id === documentId) as SupplierDocument
    );
  }
  return merPatch<SupplierDocument>(
    `${base(orgId)}/documents/${documentId}/status`,
    body
  );
}

// ── Payables statement & notifications (supplier-scoped) ───────────────────
export async function getOwnPayables(
  orgId: string,
  userId: string
): Promise<PayableStatement> {
  if (USE_MOCK) {
    return mockDelay({
      supplierId: SUPPLIER_ID,
      documents: [
        {
          documentId: "f2222222-2222-4222-8222-222222222222",
          sourceType: "goods-receipt",
          sourceId: "gr-0001",
          issueDate: 1733100000000,
          expectedPaymentDate: 1735600000000,
          total: 165000000,
          paidAmount: 0,
          outstanding: 165000000,
          status: "open",
        },
      ],
      totalOutstanding: 165000000,
      totalPaid: 0,
    });
  }
  return merGet<PayableStatement>(`${base(orgId)}/payables`, {
    params: { userId },
  });
}

export async function listOwnNotifications(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SupplierNotification>> {
  if (USE_MOCK) {
    return mockDelay(mockPage(mockNotifications, page, pageSize));
  }
  return pageOf<SupplierNotification>(`${base(orgId)}/notifications`, {
    userId,
    page,
    pageSize,
  });
}
