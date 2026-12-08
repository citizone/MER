import {
  merGet,
  merPost,
  merPut,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// manufacturing-quality API surface (frontend Phase 5 — Industry, FE-13).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/industry/modules/
// manufacturing-quality/domain/manufacturing-quality.ts): a BOM turns
// one product SKU into ingredient quantities; a production order
// consumes the BOM through the warehouse (issue → WIP → finished
// goods) and can only complete when quality control passes — a failed
// QC check puts the order on quality hold until it is dispositioned
// (accept / rework / scrap), so defective output can never silently
// become sellable stock.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export interface BomLine {
  sku: string;
  quantity: number;
}

export interface Bom {
  id: string;
  tenantId: string;
  productSku: string;
  lines: BomLine[];
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ProductionOrderStatus =
  | "planned"
  | "in-progress"
  | "completed"
  | "cancelled";

export type QcStatus = "pending" | "passed" | "quality-hold";

export interface QcCriterion {
  name: string;
  result: "pass" | "fail";
  notes?: string;
}

export interface QcCheck {
  criteria: QcCriterion[];
  result: "pass" | "fail";
  checkedBy?: string;
  checkedAt: number;
}

export type HoldDisposition = "accept" | "rework" | "scrap";

export interface ProductionOrder {
  id: string;
  tenantId: string;
  number: string;
  bomId: string;
  productSku: string;
  warehouseId: string;
  plannedQuantity: number;
  producedQuantity?: number;
  lossQuantity?: number;
  status: ProductionOrderStatus;
  qcStatus: QcStatus;
  qcChecks: QcCheck[];
  holdDisposition?: HoldDisposition;
  startedAt?: number;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/manufacturing`;

export const manufacturingOrgId = (): string => getDefaultOrgId();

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
const BOM1 = "m1111111-1111-4111-8111-111111111111";
const MO1 = "o1111111-1111-4111-8111-111111111111";
const WH = "w1111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockBoms: Bom[] = [
  {
    id: BOM1,
    tenantId: "mock",
    productSku: "CHA-CA-500G",
    lines: [
      { sku: "CA-THU-RAW", quantity: 0.6 },
      { sku: "BOT-NANG", quantity: 0.05 },
      { sku: "GIA-VI-MIX", quantity: 0.02 },
    ],
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockOrders: ProductionOrder[] = [
  {
    id: MO1,
    tenantId: "mock",
    number: "MO-0001",
    bomId: BOM1,
    productSku: "CHA-CA-500G",
    warehouseId: WH,
    plannedQuantity: 200,
    status: "in-progress",
    qcStatus: "pending",
    qcChecks: [],
    startedAt: T0,
    createdAt: T0,
    updatedAt: T0,
  },
];

// ── BOMs (settings) ────────────────────────────────────────────────────────
export async function listBoms(
  orgId: string,
  filter: { productSku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Bom>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockBoms.filter(
          b => !filter.productSku || b.productSku === filter.productSku
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Bom>(`${base(orgId)}/boms`, { ...filter, page, pageSize });
}

export async function upsertBom(
  orgId: string,
  productSku: string,
  lines: BomLine[]
): Promise<Bom> {
  if (USE_MOCK) {
    const existing = mockBoms.find(b => b.productSku === productSku);
    const bom: Bom = existing
      ? { ...existing, lines, updatedAt: Date.now() }
      : {
          id: `m0000000-0000-4000-8000-${String(mockBoms.length + 1).padStart(12, "0")}`,
          tenantId: "mock",
          productSku,
          lines,
          active: true,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
    mockBoms = [
      ...mockBoms.filter(b => b.productSku !== productSku),
      bom,
    ];
    return mockDelay(bom);
  }
  return merPut<Bom>(`${base(orgId)}/boms`, { productSku, lines });
}

// ── Production orders ──────────────────────────────────────────────────────
export async function listOrders(
  orgId: string,
  filter: {
    status?: ProductionOrderStatus;
    qcStatus?: QcStatus;
    warehouseId?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ProductionOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOrders.filter(
          o =>
            (!filter.status || o.status === filter.status) &&
            (!filter.qcStatus || o.qcStatus === filter.qcStatus) &&
            (!filter.warehouseId || o.warehouseId === filter.warehouseId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<ProductionOrder>(`${base(orgId)}/orders`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getOrder(
  orgId: string,
  orderId: string
): Promise<ProductionOrder> {
  if (USE_MOCK) {
    return mockDelay(mockOrders.find(o => o.id === orderId) as ProductionOrder);
  }
  return merGet<ProductionOrder>(`${base(orgId)}/orders/${orderId}`);
}

export async function createOrder(
  orgId: string,
  body: { bomId: string; warehouseId: string; plannedQuantity: number }
): Promise<ProductionOrder> {
  if (USE_MOCK) {
    const bom = mockBoms.find(b => b.id === body.bomId);
    const order: ProductionOrder = {
      id: `o0000000-0000-4000-8000-${String(mockOrders.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `MO-${String(mockOrders.length + 1).padStart(4, "0")}`,
      bomId: body.bomId,
      productSku: bom?.productSku ?? "",
      warehouseId: body.warehouseId,
      plannedQuantity: body.plannedQuantity,
      status: "planned",
      qcStatus: "pending",
      qcChecks: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockOrders = [...mockOrders, order];
    return mockDelay(order);
  }
  return merPost<ProductionOrder>(`${base(orgId)}/orders`, body);
}

function patchOrder(
  orderId: string,
  patch: Partial<ProductionOrder>
): ProductionOrder {
  mockOrders = mockOrders.map(o =>
    o.id === orderId ? { ...o, ...patch, updatedAt: Date.now() } : o
  );
  return mockOrders.find(o => o.id === orderId) as ProductionOrder;
}

export async function startOrder(
  orgId: string,
  orderId: string
): Promise<ProductionOrder> {
  if (USE_MOCK) {
    return mockDelay(
      patchOrder(orderId, { status: "in-progress", startedAt: Date.now() })
    );
  }
  return merPost<ProductionOrder>(`${base(orgId)}/orders/${orderId}/start`, {});
}

export async function recordQc(
  orgId: string,
  orderId: string,
  body: { criteria: QcCriterion[]; checkedBy?: string }
): Promise<ProductionOrder> {
  if (USE_MOCK) {
    const order = mockOrders.find(o => o.id === orderId) as ProductionOrder;
    const result = body.criteria.every(c => c.result === "pass")
      ? ("pass" as const)
      : ("fail" as const);
    return mockDelay(
      patchOrder(orderId, {
        qcStatus: result === "pass" ? "passed" : "quality-hold",
        qcChecks: [
          ...order.qcChecks,
          { criteria: body.criteria, result, checkedBy: body.checkedBy, checkedAt: Date.now() },
        ],
      })
    );
  }
  return merPost<ProductionOrder>(`${base(orgId)}/orders/${orderId}/qc`, body);
}

export async function resolveHold(
  orgId: string,
  orderId: string,
  disposition: HoldDisposition
): Promise<ProductionOrder> {
  if (USE_MOCK) {
    return mockDelay(
      patchOrder(orderId, {
        holdDisposition: disposition,
        qcStatus: disposition === "accept" ? "passed" : "pending",
        status: disposition === "scrap" ? "cancelled" : undefined,
      })
    );
  }
  return merPost<ProductionOrder>(
    `${base(orgId)}/orders/${orderId}/resolve-hold`,
    { disposition }
  );
}

export async function completeOrder(
  orgId: string,
  orderId: string,
  producedQuantity: number
): Promise<ProductionOrder> {
  if (USE_MOCK) {
    const order = mockOrders.find(o => o.id === orderId) as ProductionOrder;
    return mockDelay(
      patchOrder(orderId, {
        status: "completed",
        producedQuantity,
        lossQuantity: Math.max(0, order.plannedQuantity - producedQuantity),
        completedAt: Date.now(),
      })
    );
  }
  return merPost<ProductionOrder>(`${base(orgId)}/orders/${orderId}/complete`, {
    producedQuantity,
  });
}

export async function cancelOrder(
  orgId: string,
  orderId: string
): Promise<ProductionOrder> {
  if (USE_MOCK) {
    return mockDelay(patchOrder(orderId, { status: "cancelled" }));
  }
  return merPost<ProductionOrder>(`${base(orgId)}/orders/${orderId}/cancel`, {});
}
