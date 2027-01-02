import {
  merGet,
  merPatch,
  merPost,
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
  | "goods-returned"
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
  dataPromise: Promise<any>,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await dataPromise;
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

const SUPPLIER_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const PORTAL_USER = "u-portal-0001";

// ── Accounts (admin) ───────────────────────────────────────────────────────
export async function listAccounts(
  orgId: string,
  filter: { supplierId?: string; active?: boolean } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SupplierAccount>> {
    return pageOf<SupplierAccount>(merGet<any>(`${base(orgId)}/accounts`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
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
    return merPost<SupplierAccount>(`${base(orgId)}/accounts`, body);
}

export async function deactivateAccount(
  orgId: string,
  accountId: string
): Promise<SupplierAccount> {
    return merPost<SupplierAccount>(
    `${base(orgId)}/accounts/${encodeURIComponent(accountId)}/deactivate`,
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
    return pageOf<PurchaseOrder>(merGet<any>(`${base(orgId)}/purchase-orders`, { params: {
    userId,
    ...filter,
    page,
    pageSize,
  } }), {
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
    return merPost<PoConfirmation>(
    `${base(orgId)}/purchase-orders/${encodeURIComponent(orderId)}/confirm`,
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
    return pageOf<PoConfirmation>(merGet<any>(`${base(orgId)}/confirmations`, { params: {
    userId,
    ...filter,
    page,
    pageSize,
  } }), {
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
    return merPost<AsnNotice>(`${base(orgId)}/asn`, body);
}

export async function listOwnAsns(
  orgId: string,
  userId: string,
  filter: { purchaseOrderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AsnNotice>> {
    return pageOf<AsnNotice>(merGet<any>(`${base(orgId)}/asn`, { params: {
    userId,
    ...filter,
    page,
    pageSize,
  } }), {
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
    return pageOf<SupplierDocument>(merGet<any>(`${base(orgId)}/documents`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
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
    return merPost<SupplierDocument>(`${base(orgId)}/documents`, body);
}

export async function updateDocumentStatus(
  orgId: string,
  documentId: string,
  body: { status: "verified" | "rejected"; note?: string }
): Promise<SupplierDocument> {
    return merPatch<SupplierDocument>(
    `${base(orgId)}/documents/${encodeURIComponent(documentId)}/status`,
    body
  );
}

// ── Payables statement & notifications (supplier-scoped) ───────────────────
export async function getOwnPayables(
  orgId: string,
  userId: string
): Promise<PayableStatement> {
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
    return pageOf<SupplierNotification>(merGet<any>(`${base(orgId)}/notifications`, { params: {
    userId,
    page,
    pageSize,
  } }), {
    userId,
    page,
    pageSize,
  });
}
