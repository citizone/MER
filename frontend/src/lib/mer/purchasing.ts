import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
const WH = "11111111-1111-4111-8111-111111111111";

let mockSuppliers: Supplier[] = [
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    tenantId: "mock",
    code: "NCC-TGDD",
    name: "Công ty Phân phối Minh Anh",
    taxCode: "0301234567",
    contactName: "Nguyễn Văn An",
    email: "sales@minhanh.example.vn",
    phone: "0903000111",
    address: "Quận 1, TP. Hồ Chí Minh",
    paymentTermDays: 30,
    active: true,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockOrders: PurchaseOrder[] = [
  {
    id: "b1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    number: "PO-0001",
    supplierId: mockSuppliers[0].id,
    warehouseId: WH,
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

let mockReceipts: GoodsReceipt[] = [];

let mockDraftReceipts: DraftGoodsReceipt[] = [
  {
    id: "b2222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    asnId: "asn-mock-1",
    purchaseOrderId: mockOrders[0].id,
    supplierId: mockSuppliers[0].id,
    warehouseId: WH,
    lines: [{ sku: "IP15-128-BLK", quantity: 10, lot: "LOT-2024-118" }],
    status: "draft",
    createdAt: 1733400000000,
  },
];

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
}

export async function listSuppliers(
  orgId: string,
  filter: { search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Supplier>> {
  if (USE_MOCK) {
    const q = (filter.search ?? "").toLowerCase();
    return mockDelay(
      mockPage(
        mockSuppliers.filter(
          s =>
            !q ||
            s.name.toLowerCase().includes(q) ||
            s.code.toLowerCase().includes(q)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Supplier>(`${base(orgId)}/suppliers`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getSupplier(
  orgId: string,
  supplierId: string
): Promise<Supplier> {
  if (USE_MOCK) {
    return mockDelay(mockSuppliers.find(s => s.id === supplierId) as Supplier);
  }
  return merGet<Supplier>(`${base(orgId)}/suppliers/${supplierId}`);
}

export async function createSupplier(
  orgId: string,
  body: SupplierBody
): Promise<Supplier> {
  if (USE_MOCK) {
    const supplier: Supplier = {
      id: `e9999999-9999-4999-8999-${String(mockSuppliers.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      paymentTermDays: body.paymentTermDays ?? 0,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockSuppliers = [...mockSuppliers, supplier];
    return mockDelay(supplier);
  }
  return merPost<Supplier>(`${base(orgId)}/suppliers`, body);
}

export async function updateSupplier(
  orgId: string,
  supplierId: string,
  body: Partial<SupplierBody>
): Promise<Supplier> {
  if (USE_MOCK) {
    mockSuppliers = mockSuppliers.map(s =>
      s.id === supplierId ? { ...s, ...body, updatedAt: Date.now() } : s
    );
    return mockDelay(mockSuppliers.find(s => s.id === supplierId) as Supplier);
  }
  return merPatch<Supplier>(`${base(orgId)}/suppliers/${supplierId}`, body);
}

// ── Purchase orders (functions) ────────────────────────────────────────────
export interface CreateOrderBody {
  supplierId: string;
  warehouseId: string;
  lines: { sku: string; quantity: number; unitCost: number; vatRate?: number }[];
  expectedDate?: number;
  note?: string;
}

export async function listOrders(
  orgId: string,
  filter: { supplierId?: string; status?: PurchaseOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOrders.filter(
          o =>
            (!filter.supplierId || o.supplierId === filter.supplierId) &&
            (!filter.status || o.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PurchaseOrder>(`${base(orgId)}/orders`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getOrder(
  orgId: string,
  orderId: string
): Promise<PurchaseOrder> {
  if (USE_MOCK) {
    return mockDelay(mockOrders.find(o => o.id === orderId) as PurchaseOrder);
  }
  return merGet<PurchaseOrder>(`${base(orgId)}/orders/${orderId}`);
}

export async function createOrder(
  orgId: string,
  body: CreateOrderBody
): Promise<PurchaseOrder> {
  if (USE_MOCK) {
    const lines: PurchaseOrderLine[] = body.lines.map(l => ({
      sku: l.sku,
      quantity: l.quantity,
      unitCost: l.unitCost,
      vatRate: l.vatRate ?? 0,
      receivedQuantity: 0,
    }));
    const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitCost, 0);
    const vatAmount = lines.reduce(
      (s, l) => s + Math.round(l.quantity * l.unitCost * l.vatRate),
      0
    );
    const order: PurchaseOrder = {
      id: `b3333333-3333-4333-8333-${String(mockOrders.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `PO-${String(mockOrders.length + 1).padStart(4, "0")}`,
      supplierId: body.supplierId,
      warehouseId: body.warehouseId,
      status: "draft",
      lines,
      subtotal,
      vatAmount,
      total: subtotal + vatAmount,
      expectedDate: body.expectedDate,
      note: body.note,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockOrders = [order, ...mockOrders];
    return mockDelay(order);
  }
  return merPost<PurchaseOrder>(`${base(orgId)}/orders`, body);
}

async function orderAction(
  orgId: string,
  orderId: string,
  action: "approve" | "cancel"
): Promise<PurchaseOrder> {
  if (USE_MOCK) {
    mockOrders = mockOrders.map(o =>
      o.id === orderId
        ? {
            ...o,
            status: action === "approve" ? ("approved" as const) : ("cancelled" as const),
            updatedAt: Date.now(),
          }
        : o
    );
    return mockDelay(mockOrders.find(o => o.id === orderId) as PurchaseOrder);
  }
  return merPost<PurchaseOrder>(`${base(orgId)}/orders/${orderId}/${action}`, {});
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
  if (USE_MOCK) {
    const order = mockOrders.find(o => o.id === orderId) as PurchaseOrder;
    const receiptLines: GoodsReceiptLine[] = lines.map(l => {
      const ol = order.lines.find(x => x.sku === l.sku);
      return {
        sku: l.sku,
        quantity: l.quantity,
        unitCost: ol?.unitCost ?? 0,
        vatRate: ol?.vatRate ?? 0,
      };
    });
    const subtotal = receiptLines.reduce((s, l) => s + l.quantity * l.unitCost, 0);
    const vatAmount = receiptLines.reduce(
      (s, l) => s + Math.round(l.quantity * l.unitCost * l.vatRate),
      0
    );
    const receipt: GoodsReceipt = {
      id: `b4444444-4444-4444-8444-${String(mockReceipts.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      purchaseOrderId: orderId,
      supplierId: order.supplierId,
      warehouseId: order.warehouseId,
      lines: receiptLines,
      subtotal,
      vatAmount,
      total: subtotal + vatAmount,
      createdAt: Date.now(),
    };
    mockReceipts = [receipt, ...mockReceipts];
    mockOrders = mockOrders.map(o => {
      if (o.id !== orderId) return o;
      const nextLines = o.lines.map(l => {
        const got = lines.find(x => x.sku === l.sku);
        return got
          ? { ...l, receivedQuantity: l.receivedQuantity + got.quantity }
          : l;
      });
      const done = nextLines.every(l => l.receivedQuantity >= l.quantity);
      return {
        ...o,
        lines: nextLines,
        status: done ? ("received" as const) : ("partially-received" as const),
        updatedAt: Date.now(),
      };
    });
    return mockDelay(receipt);
  }
  return merPost<GoodsReceipt>(`${base(orgId)}/orders/${orderId}/receipts`, {
    lines,
  });
}

export async function listReceipts(
  orgId: string,
  filter: { purchaseOrderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<GoodsReceipt>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockReceipts.filter(
          r => !filter.purchaseOrderId || r.purchaseOrderId === filter.purchaseOrderId
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<GoodsReceipt>(`${base(orgId)}/receipts`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getReceipt(
  orgId: string,
  receiptId: string
): Promise<GoodsReceipt> {
  if (USE_MOCK) {
    return mockDelay(mockReceipts.find(r => r.id === receiptId) as GoodsReceipt);
  }
  return merGet<GoodsReceipt>(`${base(orgId)}/receipts/${receiptId}`);
}

// ── Draft receipts from ASN (functions) ────────────────────────────────────
export async function listDraftReceipts(
  orgId: string,
  filter: { purchaseOrderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DraftGoodsReceipt>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockDraftReceipts.filter(
          r => !filter.purchaseOrderId || r.purchaseOrderId === filter.purchaseOrderId
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<DraftGoodsReceipt>(`${base(orgId)}/draft-receipts`, {
    ...filter,
    page,
    pageSize,
  });
}
