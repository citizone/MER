import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// delivery-cod API surface (frontend Phase 3 — Supply/Industry group).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/industry/modules/delivery-cod/
// domain/delivery-cod.ts): a delivery is the last mile of a sale that
// already exists — it references a POS, B2B or omnichannel order by id
// and owns only the transport state. For COD orders the module also
// owns the money trail: collected, remitted, and the difference the
// reconciliation must explain. Fee tables and SLA windows (GAP-10)
// are the platform's own price list for in-house / flat-rate
// delivery; carrier pricing lives in logistics-fulfilment.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type DeliverySourceType = "pos-order" | "b2b-order" | "omni-order";

export type DeliveryStatus =
  | "created"
  | "picked"
  | "in-transit"
  | "delivered"
  | "failed"
  | "returned";

export type CodStatus = "none" | "pending" | "collected" | "remitted";

export interface DeliveryProof {
  receiverName: string;
  receivedAt: number;
  note?: string;
}

export interface Delivery {
  id: string;
  tenantId: string;
  number: string;
  sourceType: DeliverySourceType;
  sourceId: string;
  shipperId?: string;
  shipperName?: string;
  address: string;
  shippingFee: number;
  codAmount: number;
  status: DeliveryStatus;
  codStatus: CodStatus;
  pickedAt?: number;
  deliveredAt?: number;
  proof?: DeliveryProof;
  failureReason?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CodRemittance {
  id: string;
  tenantId: string;
  shipperId?: string;
  shipperName?: string;
  deliveryIds: string[];
  expectedAmount: number;
  remittedAmount: number;
  difference: number;
  createdAt: number;
}

export interface DeliveryFeeTable {
  id: string;
  tenantId: string;
  name: string;
  zone: string;
  minDistanceKm: number;
  maxDistanceKm: number;
  minOrderValue: number;
  maxOrderValue?: number;
  baseFee: number;
  perKmFee: number;
  bulkySurcharge: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DeliverySlaWindow {
  id: string;
  tenantId: string;
  name: string;
  zone: string;
  minDistanceKm: number;
  maxDistanceKm: number;
  promisedHours: number;
  cutoffHour?: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CodSummary {
  shipperId?: string;
  shipperName?: string;
  collected: number;
  remitted: number;
  outstanding: number;
  deliveryCount: number;
}

const base = (orgId: string) => `/orgs/${orgId}/delivery`;

export const deliveryOrgId = (): string => getDefaultOrgId();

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

async function arrayOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const data: any = await merGet<any>(path, { params });
  return Array.isArray(data) ? data : (data?.items ?? []);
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
let mockDeliveries: Delivery[] = [
  {
    id: "e1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    number: "DL-0001",
    sourceType: "pos-order",
    sourceId: "pos-0001",
    shipperName: "Tài xế nội bộ — Bình",
    address: "123 Nguyễn Trãi, Quận 5, TP. Hồ Chí Minh",
    shippingFee: 30000,
    codAmount: 22539000,
    status: "in-transit",
    codStatus: "pending",
    pickedAt: 1733470000000,
    createdAt: 1733464000000,
    updatedAt: 1733470000000,
  },
  {
    id: "e1212121-1212-4121-8121-212121212121",
    tenantId: "mock",
    number: "DL-0002",
    sourceType: "omni-order",
    sourceId: "omni-0007",
    shipperName: "Tài xế nội bộ — Bình",
    address: "45 Lê Lợi, Quận 1, TP. Hồ Chí Minh",
    shippingFee: 25000,
    codAmount: 1500000,
    status: "delivered",
    codStatus: "collected",
    pickedAt: 1733380000000,
    deliveredAt: 1733390000000,
    proof: { receiverName: "Chị Hoa", receivedAt: 1733390000000 },
    createdAt: 1733370000000,
    updatedAt: 1733390000000,
  },
];

let mockRemittances: CodRemittance[] = [];

let mockFeeTables: DeliveryFeeTable[] = [
  {
    id: "e2222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    name: "Nội thành — chuẩn",
    zone: "inner",
    minDistanceKm: 0,
    maxDistanceKm: 15,
    minOrderValue: 0,
    baseFee: 20000,
    perKmFee: 2000,
    bulkySurcharge: 15000,
    active: true,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockSlaWindows: DeliverySlaWindow[] = [
  {
    id: "e3333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    name: "Nội thành — giao trong ngày",
    zone: "inner",
    minDistanceKm: 0,
    maxDistanceKm: 15,
    promisedHours: 8,
    cutoffHour: 15,
    active: true,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

// ── Deliveries (functions) ─────────────────────────────────────────────────
export interface CreateDeliveryBody {
  sourceType: DeliverySourceType;
  sourceId: string;
  address: string;
  shippingFee?: number;
  codAmount?: number;
  shipperId?: string;
  shipperName?: string;
}

export async function listDeliveries(
  orgId: string,
  filter: {
    sourceType?: DeliverySourceType;
    sourceId?: string;
    status?: DeliveryStatus;
    shipperId?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Delivery>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockDeliveries.filter(
          d =>
            (!filter.sourceType || d.sourceType === filter.sourceType) &&
            (!filter.sourceId || d.sourceId === filter.sourceId) &&
            (!filter.status || d.status === filter.status) &&
            (!filter.shipperId || d.shipperId === filter.shipperId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Delivery>(`${base(orgId)}/deliveries`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getDelivery(
  orgId: string,
  deliveryId: string
): Promise<Delivery> {
  if (USE_MOCK) {
    return mockDelay(mockDeliveries.find(d => d.id === deliveryId) as Delivery);
  }
  return merGet<Delivery>(`${base(orgId)}/deliveries/${deliveryId}`);
}

export async function createDelivery(
  orgId: string,
  body: CreateDeliveryBody
): Promise<Delivery> {
  if (USE_MOCK) {
    const delivery: Delivery = {
      id: `e4444444-4444-4444-8444-${String(mockDeliveries.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `DL-${String(mockDeliveries.length + 1).padStart(4, "0")}`,
      sourceType: body.sourceType,
      sourceId: body.sourceId,
      shipperId: body.shipperId,
      shipperName: body.shipperName,
      address: body.address,
      shippingFee: body.shippingFee ?? 0,
      codAmount: body.codAmount ?? 0,
      status: "created",
      codStatus: (body.codAmount ?? 0) > 0 ? "pending" : "none",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockDeliveries = [delivery, ...mockDeliveries];
    return mockDelay(delivery);
  }
  return merPost<Delivery>(`${base(orgId)}/deliveries`, body);
}

async function deliveryAction(
  orgId: string,
  deliveryId: string,
  action: "assign" | "pick" | "dispatch" | "deliver" | "fail" | "return",
  body: Record<string, unknown> = {}
): Promise<Delivery> {
  if (USE_MOCK) {
    mockDeliveries = mockDeliveries.map(d => {
      if (d.id !== deliveryId) return d;
      const next: Delivery = { ...d, updatedAt: Date.now() };
      if (action === "assign") {
        next.shipperId = body.shipperId as string | undefined;
        next.shipperName = body.shipperName as string | undefined;
      }
      if (action === "pick") {
        next.status = "picked";
        next.pickedAt = Date.now();
      }
      if (action === "dispatch") next.status = "in-transit";
      if (action === "deliver") {
        next.status = "delivered";
        next.deliveredAt = Date.now();
        next.proof = {
          receiverName: body.receiverName as string,
          receivedAt: Date.now(),
          note: body.note as string | undefined,
        };
        if (next.codStatus === "pending") next.codStatus = "collected";
      }
      if (action === "fail") {
        next.status = "failed";
        next.failureReason = body.reason as string;
      }
      if (action === "return") next.status = "returned";
      return next;
    });
    return mockDelay(mockDeliveries.find(d => d.id === deliveryId) as Delivery);
  }
  return merPost<Delivery>(
    `${base(orgId)}/deliveries/${deliveryId}/${action}`,
    body
  );
}

export const assignShipper = (
  orgId: string,
  deliveryId: string,
  body: { shipperId?: string; shipperName?: string }
) => deliveryAction(orgId, deliveryId, "assign", body);

export const pickDelivery = (orgId: string, deliveryId: string) =>
  deliveryAction(orgId, deliveryId, "pick");

export const dispatchDelivery = (orgId: string, deliveryId: string) =>
  deliveryAction(orgId, deliveryId, "dispatch");

export const deliverDelivery = (
  orgId: string,
  deliveryId: string,
  body: { receiverName: string; note?: string }
) => deliveryAction(orgId, deliveryId, "deliver", body);

export const failDelivery = (
  orgId: string,
  deliveryId: string,
  reason: string
) => deliveryAction(orgId, deliveryId, "fail", { reason });

export const returnDelivery = (orgId: string, deliveryId: string) =>
  deliveryAction(orgId, deliveryId, "return");

// ── COD (logs) ─────────────────────────────────────────────────────────────
export async function getCodSummary(
  orgId: string,
  filter: { shipperId?: string; shipperName?: string } = {}
): Promise<CodSummary> {
  if (USE_MOCK) {
    const mine = mockDeliveries.filter(
      d =>
        (!filter.shipperId || d.shipperId === filter.shipperId) &&
        (!filter.shipperName || d.shipperName === filter.shipperName)
    );
    const collected = mine
      .filter(d => d.codStatus === "collected" || d.codStatus === "remitted")
      .reduce((s, d) => s + d.codAmount, 0);
    const remitted = mockRemittances
      .filter(
        r =>
          (!filter.shipperId || r.shipperId === filter.shipperId) &&
          (!filter.shipperName || r.shipperName === filter.shipperName)
      )
      .reduce((s, r) => s + r.remittedAmount, 0);
    return mockDelay({
      shipperId: filter.shipperId,
      shipperName: filter.shipperName,
      collected,
      remitted,
      outstanding: collected - remitted,
      deliveryCount: mine.length,
    });
  }
  return merGet<CodSummary>(`${base(orgId)}/cod/summary`, { params: filter });
}

export async function createRemittance(
  orgId: string,
  body: {
    shipperId?: string;
    shipperName?: string;
    deliveryIds: string[];
    remittedAmount: number;
  }
): Promise<CodRemittance> {
  if (USE_MOCK) {
    const expectedAmount = mockDeliveries
      .filter(d => body.deliveryIds.includes(d.id))
      .reduce((s, d) => s + d.codAmount, 0);
    const remittance: CodRemittance = {
      id: `e5555555-5555-4555-8555-${String(mockRemittances.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      shipperId: body.shipperId,
      shipperName: body.shipperName,
      deliveryIds: body.deliveryIds,
      expectedAmount,
      remittedAmount: body.remittedAmount,
      difference: body.remittedAmount - expectedAmount,
      createdAt: Date.now(),
    };
    mockRemittances = [remittance, ...mockRemittances];
    mockDeliveries = mockDeliveries.map(d =>
      body.deliveryIds.includes(d.id) && d.codStatus === "collected"
        ? { ...d, codStatus: "remitted" as const }
        : d
    );
    return mockDelay(remittance);
  }
  return merPost<CodRemittance>(`${base(orgId)}/cod/remittances`, body);
}

export async function listRemittances(
  orgId: string,
  filter: { shipperId?: string; shipperName?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CodRemittance>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockRemittances.filter(
          r =>
            (!filter.shipperId || r.shipperId === filter.shipperId) &&
            (!filter.shipperName || r.shipperName === filter.shipperName)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<CodRemittance>(`${base(orgId)}/cod/remittances`, {
    ...filter,
    page,
    pageSize,
  });
}

// ── Fee tables (settings, GAP-10) ──────────────────────────────────────────
export interface FeeTableBody {
  name: string;
  zone: string;
  minDistanceKm: number;
  maxDistanceKm: number;
  minOrderValue?: number;
  maxOrderValue?: number;
  baseFee: number;
  perKmFee?: number;
  bulkySurcharge?: number;
}

export async function listFeeTables(
  orgId: string,
  zone?: string
): Promise<DeliveryFeeTable[]> {
  if (USE_MOCK) {
    return mockDelay(mockFeeTables.filter(t => !zone || t.zone === zone));
  }
  return arrayOf<DeliveryFeeTable>(`${base(orgId)}/fee-tables`, { zone });
}

export async function getFeeTable(
  orgId: string,
  feeTableId: string
): Promise<DeliveryFeeTable> {
  if (USE_MOCK) {
    return mockDelay(
      mockFeeTables.find(t => t.id === feeTableId) as DeliveryFeeTable
    );
  }
  return merGet<DeliveryFeeTable>(`${base(orgId)}/fee-tables/${feeTableId}`);
}

export async function createFeeTable(
  orgId: string,
  body: FeeTableBody
): Promise<DeliveryFeeTable> {
  if (USE_MOCK) {
    const table: DeliveryFeeTable = {
      id: `e6666666-6666-4666-8666-${String(mockFeeTables.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      name: body.name,
      zone: body.zone,
      minDistanceKm: body.minDistanceKm,
      maxDistanceKm: body.maxDistanceKm,
      minOrderValue: body.minOrderValue ?? 0,
      maxOrderValue: body.maxOrderValue,
      baseFee: body.baseFee,
      perKmFee: body.perKmFee ?? 0,
      bulkySurcharge: body.bulkySurcharge ?? 0,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockFeeTables = [...mockFeeTables, table];
    return mockDelay(table);
  }
  return merPost<DeliveryFeeTable>(`${base(orgId)}/fee-tables`, body);
}

export async function updateFeeTable(
  orgId: string,
  feeTableId: string,
  body: {
    name?: string;
    baseFee?: number;
    perKmFee?: number;
    bulkySurcharge?: number;
    active?: boolean;
  }
): Promise<DeliveryFeeTable> {
  if (USE_MOCK) {
    mockFeeTables = mockFeeTables.map(t =>
      t.id === feeTableId ? { ...t, ...body, updatedAt: Date.now() } : t
    );
    return mockDelay(
      mockFeeTables.find(t => t.id === feeTableId) as DeliveryFeeTable
    );
  }
  return merPatch<DeliveryFeeTable>(
    `${base(orgId)}/fee-tables/${feeTableId}`,
    body
  );
}

export async function deleteFeeTable(
  orgId: string,
  feeTableId: string
): Promise<unknown> {
  if (USE_MOCK) {
    mockFeeTables = mockFeeTables.filter(t => t.id !== feeTableId);
    return mockDelay({ deleted: true });
  }
  return merDelete(`${base(orgId)}/fee-tables/${feeTableId}`);
}

// ── SLA windows (settings, GAP-10) ─────────────────────────────────────────
export interface SlaWindowBody {
  name: string;
  zone: string;
  minDistanceKm: number;
  maxDistanceKm: number;
  promisedHours: number;
  cutoffHour?: number;
}

export async function listSlaWindows(
  orgId: string,
  zone?: string
): Promise<DeliverySlaWindow[]> {
  if (USE_MOCK) {
    return mockDelay(mockSlaWindows.filter(w => !zone || w.zone === zone));
  }
  return arrayOf<DeliverySlaWindow>(`${base(orgId)}/sla-windows`, { zone });
}

export async function getSlaWindow(
  orgId: string,
  slaWindowId: string
): Promise<DeliverySlaWindow> {
  if (USE_MOCK) {
    return mockDelay(
      mockSlaWindows.find(w => w.id === slaWindowId) as DeliverySlaWindow
    );
  }
  return merGet<DeliverySlaWindow>(`${base(orgId)}/sla-windows/${slaWindowId}`);
}

export async function createSlaWindow(
  orgId: string,
  body: SlaWindowBody
): Promise<DeliverySlaWindow> {
  if (USE_MOCK) {
    const win: DeliverySlaWindow = {
      id: `e7777777-7777-4777-8777-${String(mockSlaWindows.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockSlaWindows = [...mockSlaWindows, win];
    return mockDelay(win);
  }
  return merPost<DeliverySlaWindow>(`${base(orgId)}/sla-windows`, body);
}

export async function updateSlaWindow(
  orgId: string,
  slaWindowId: string,
  body: { name?: string; promisedHours?: number; active?: boolean }
): Promise<DeliverySlaWindow> {
  if (USE_MOCK) {
    mockSlaWindows = mockSlaWindows.map(w =>
      w.id === slaWindowId ? { ...w, ...body, updatedAt: Date.now() } : w
    );
    return mockDelay(
      mockSlaWindows.find(w => w.id === slaWindowId) as DeliverySlaWindow
    );
  }
  return merPatch<DeliverySlaWindow>(
    `${base(orgId)}/sla-windows/${slaWindowId}`,
    body
  );
}

export async function deleteSlaWindow(
  orgId: string,
  slaWindowId: string
): Promise<unknown> {
  if (USE_MOCK) {
    mockSlaWindows = mockSlaWindows.filter(w => w.id !== slaWindowId);
    return mockDelay({ deleted: true });
  }
  return merDelete(`${base(orgId)}/sla-windows/${slaWindowId}`);
}
