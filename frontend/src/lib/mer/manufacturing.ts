import {
  merGet,
  merPost,
  merPut,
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
  id: string;
  productionOrderId: string;
  criteria: QcCriterion[];
  result: "pass" | "fail";
  checkedBy?: string;
  checkedAt?: number;
  createdAt: number;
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

function pageResult<T>(data: any, page: number, pageSize: number): PageResult<T> {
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


// ── BOMs (settings) ────────────────────────────────────────────────────────
export async function listBoms(
  orgId: string,
  filter: { productSku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Bom>> {
    const data: any = await merGet<any>(`${base(orgId)}/boms`, { params: { ...filter, page, pageSize } });
    return pageResult<Bom>(data, page, pageSize);
}

export async function upsertBom(
  orgId: string,
  productSku: string,
  lines: BomLine[]
): Promise<Bom> {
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
    const data: any = await merGet<any>(`${base(orgId)}/orders`, { params: {
    ...filter,
    page,
    pageSize,
  } });
    return pageResult<ProductionOrder>(data, page, pageSize);
}

export async function getOrder(
  orgId: string,
  orderId: string
): Promise<ProductionOrder> {
    return merGet<ProductionOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}`);
}

export async function createOrder(
  orgId: string,
  body: { bomId: string; warehouseId: string; plannedQuantity: number }
): Promise<ProductionOrder> {
    return merPost<ProductionOrder>(`${base(orgId)}/orders`, body);
}


export async function startOrder(
  orgId: string,
  orderId: string
): Promise<ProductionOrder> {
    return merPost<ProductionOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/start`, {});
}

export async function recordQc(
  orgId: string,
  orderId: string,
  body: { criteria: QcCriterion[]; checkedBy?: string }
): Promise<QcCheck> {
    return merPost<QcCheck>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/qc`, body);
}

export async function resolveHold(
  orgId: string,
  orderId: string,
  disposition: HoldDisposition
): Promise<ProductionOrder> {
    return merPost<ProductionOrder>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/resolve-hold`,
    { disposition }
  );
}

export async function completeOrder(
  orgId: string,
  orderId: string,
  producedQuantity: number
): Promise<ProductionOrder> {
    return merPost<ProductionOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/complete`, {
    producedQuantity,
  });
}

export async function cancelOrder(
  orgId: string,
  orderId: string
): Promise<ProductionOrder> {
    return merPost<ProductionOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/cancel`, {});
}
