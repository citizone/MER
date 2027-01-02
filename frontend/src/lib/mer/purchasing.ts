import { merDelete, merGet, merPatch, merPost, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// purchasing API surface (frontend Phase 3 — Supply group, FE-10 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/supply/modules/purchasing/
// domain/purchasing.ts): suppliers, purchase orders and goods
// receipts per tenant. A purchase order is the commitment; a goods
// receipt is the fact. Receipts move stock only through the
// catalog-inventory ledger and announce `pur.goods-received`, from
// which finance derives the payable — purchasing itself never writes
// stock or money books. Draft receipts are prepared from supplier
// ASNs (supplier-portal) and move nothing until confirmed through
// the regular goods-receipt flow.
//
// ─────────────────────────────────────────────────────────────────────────────

export interface Supplier {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  taxCode?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  paymentTermDays: number;
  leadTimeDays?: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type PurchaseOrderStatus =
  | "draft"
  | "approved"
  | "partially-received"
  | "received"
  | "cancelled";

export interface PurchaseOrderLine {
  sku: string;
  quantity: number;
  unitCost: number;
  vatRate: number;
  receivedQuantity: number;
  returnedQuantity?: number;
}

export interface PurchaseOrder {
  id: string;
  tenantId: string;
  number: string;
  supplierId: string;
  warehouseId: string;
  status: PurchaseOrderStatus;
  lines: PurchaseOrderLine[];
  subtotal: number;
  vatAmount: number;
  total: number;
  expectedDate?: number;
  note?: string;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface GoodsReceiptLine {
  sku: string;
  quantity: number;
  unitCost: number;
  vatRate: number;
}

export interface GoodsReceipt {
  id: string;
  tenantId: string;
  purchaseOrderId: string;
  supplierId: string;
  warehouseId: string;
  lines: GoodsReceiptLine[];
  subtotal: number;
  vatAmount: number;
  total: number;
  receivedBy?: string;
  createdAt: number;
}

export interface DraftGoodsReceiptLine {
  sku: string;
  quantity: number;
  lot?: string;
  expiryDate?: number;
}

export interface DraftGoodsReceipt {
  id: string;
  tenantId: string;
  asnId: string;
  purchaseOrderId: string;
  supplierId: string;
  warehouseId: string;
  lines: DraftGoodsReceiptLine[];
  status: "draft";
  createdAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/purchasing`;

export const purOrgId = (): string => getDefaultOrgId();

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

// ── Suppliers (configuration) ──────────────────────────────────────────────
export interface SupplierBody {
  code: string;
  name: string;
  taxCode?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  paymentTermDays?: number;
  leadTimeDays?: number;
  active?: boolean;
}

export async function listSuppliers(
  orgId: string,
  filter: { search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Supplier>> {
  return pageOf<Supplier>(merGet<any>(`${base(orgId)}/suppliers`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getSupplier(
  orgId: string,
  supplierId: string
): Promise<Supplier> {
  return merGet<Supplier>(`${base(orgId)}/suppliers/${encodeURIComponent(supplierId)}`);
}

export async function createSupplier(
  orgId: string,
  body: SupplierBody
): Promise<Supplier> {
  return merPost<Supplier>(`${base(orgId)}/suppliers`, body);
}

export async function updateSupplier(
  orgId: string,
  supplierId: string,
  body: Partial<SupplierBody>
): Promise<Supplier> {
  return merPatch<Supplier>(`${base(orgId)}/suppliers/${encodeURIComponent(supplierId)}`, body);
}

export async function deleteSupplier(
  orgId: string,
  supplierId: string
): Promise<Supplier> {
  return merDelete<Supplier>(`${base(orgId)}/suppliers/${encodeURIComponent(supplierId)}`);
}

// ── Purchase orders (functions) ────────────────────────────────────────────
export interface CreateOrderBody {
  supplierId: string;
  warehouseId: string;
  lines: {
    sku: string;
    quantity: number;
    unitCost: number;
    vatRate?: number;
  }[];
  expectedDate?: number;
  note?: string;
}

export async function listOrders(
  orgId: string,
  filter: { supplierId?: string; status?: PurchaseOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseOrder>> {
  return pageOf<PurchaseOrder>(merGet<any>(`${base(orgId)}/orders`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getOrder(
  orgId: string,
  orderId: string
): Promise<PurchaseOrder> {
  return merGet<PurchaseOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}`);
}

export async function createOrder(
  orgId: string,
  body: CreateOrderBody
): Promise<PurchaseOrder> {
  return merPost<PurchaseOrder>(`${base(orgId)}/orders`, body);
}

export async function updateOrder(
  orgId: string,
  orderId: string,
  body: Partial<CreateOrderBody>
): Promise<PurchaseOrder> {
  return merPatch<PurchaseOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}`, body);
}

export async function deleteOrder(
  orgId: string,
  orderId: string
): Promise<PurchaseOrder> {
  return merDelete<PurchaseOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}`);
}

async function orderAction(
  orgId: string,
  orderId: string,
  action: "approve" | "cancel"
): Promise<PurchaseOrder> {
  return merPost<PurchaseOrder>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/${encodeURIComponent(action)}`,
    {}
  );
}

export const approveOrder = (orgId: string, orderId: string) =>
  orderAction(orgId, orderId, "approve");

export const cancelOrder = (orgId: string, orderId: string) =>
  orderAction(orgId, orderId, "cancel");

// ── Goods receipts (functions) ─────────────────────────────────────────────
export async function receiveGoods(
  orgId: string,
  orderId: string,
  lines: { sku: string; quantity: number }[]
): Promise<GoodsReceipt> {
  const data: any = await merPost<any>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/receipts`, {
    lines,
  });
  return (data?.receipt ?? data) as GoodsReceipt;
}

export async function listReceipts(
  orgId: string,
  filter: { purchaseOrderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<GoodsReceipt>> {
  return pageOf<GoodsReceipt>(merGet<any>(`${base(orgId)}/receipts`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getReceipt(
  orgId: string,
  receiptId: string
): Promise<GoodsReceipt> {
  return merGet<GoodsReceipt>(`${base(orgId)}/receipts/${encodeURIComponent(receiptId)}`);
}

// ── Draft receipts from ASN (functions) ────────────────────────────────────
export async function listDraftReceipts(
  orgId: string,
  filter: { purchaseOrderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DraftGoodsReceipt>> {
  return pageOf<DraftGoodsReceipt>(merGet<any>(`${base(orgId)}/draft-receipts`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

// ── Purchasing charts (PO vs receipt by day/week/month/quarter/year) ───────
export interface PurchasingTimeSeries {
  granularity: "day" | "week" | "month" | "quarter" | "year";
  timezone: "UTC";
  range: { from: number; to: number };
  categories: { key: string; label: string; bucketStart: number }[];
  series: {
    key: "poValue" | "poCount" | "receiptValue" | "receiptCount";
    unit: "VND" | "count";
    data: number[];
  }[];
  totals: {
    poValue: number;
    poCount: number;
    receiptValue: number;
    receiptCount: number;
  };
}

export interface PurchasingBreakdown {
  groupBy: "supplier" | "status" | "warehouse";
  range: { from: number; to: number };
  labels: string[];
  series: number[];
  items: { key: string; value: number; percent: number }[];
  total: number;
}

export async function getPurchasingTimeSeries(
  orgId: string,
  query: {
    granularity?: PurchasingTimeSeries["granularity"];
    from?: string;
    to?: string;
    supplierId?: string;
    warehouseId?: string;
    status?: string;
  } = {}
): Promise<PurchasingTimeSeries> {
  return merGet<PurchasingTimeSeries>(`${base(orgId)}/charts/time-series`, {
    params: { ...query },
  });
}

export async function getPurchasingBreakdown(
  orgId: string,
  query: {
    groupBy?: PurchasingBreakdown["groupBy"];
    from?: string;
    to?: string;
    limit?: number;
  } = {}
): Promise<PurchasingBreakdown> {
  return merGet<PurchasingBreakdown>(`${base(orgId)}/charts/breakdown`, {
    params: { ...query },
  });
}

// ── Purchase returns (goods back to the supplier, MER-025) ────────────────
export interface PurchaseReturnLine {
  sku: string;
  quantity: number;
  unitCost: number;
  vatRate: number;
}

export interface PurchaseReturn {
  id: string;
  tenantId: string;
  number: string;
  purchaseOrderId: string;
  supplierId: string;
  warehouseId: string;
  lines: PurchaseReturnLine[];
  subtotal: number;
  vatAmount: number;
  total: number;
  reason: string;
  returnedBy?: string;
  createdAt: number;
}

export async function returnGoods(
  orgId: string,
  orderId: string,
  lines: { sku: string; quantity: number }[],
  reason: string
): Promise<PurchaseReturn> {
  const data: any = await merPost<any>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/returns`,
    { lines, reason }
  );
  return (data?.purchaseReturn ?? data) as PurchaseReturn;
}

export async function listReturns(
  orgId: string,
  filter: { purchaseOrderId?: string; supplierId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseReturn>> {
  return pageOf<PurchaseReturn>(
    merGet<any>(`${base(orgId)}/returns`, {
      params: { ...filter, page, pageSize },
    }),
    { ...filter, page, pageSize }
  );
}

export async function getReturn(
  orgId: string,
  returnId: string
): Promise<PurchaseReturn> {
  return merGet<PurchaseReturn>(
    `${base(orgId)}/returns/${encodeURIComponent(returnId)}`
  );
}
