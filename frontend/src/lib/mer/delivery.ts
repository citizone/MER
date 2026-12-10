import {
  merDelete,
  merGet,
  merPatch,
  merPost,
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
    return merGet<Delivery>(`${base(orgId)}/deliveries/${deliveryId}`);
}

export async function createDelivery(
  orgId: string,
  body: CreateDeliveryBody
): Promise<Delivery> {
    return merPost<Delivery>(`${base(orgId)}/deliveries`, body);
}

async function deliveryAction(
  orgId: string,
  deliveryId: string,
  action: "assign" | "pick" | "dispatch" | "deliver" | "fail" | "return",
  body: Record<string, unknown> = {}
): Promise<Delivery> {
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
    return merPost<CodRemittance>(`${base(orgId)}/cod/remittances`, body);
}

export async function listRemittances(
  orgId: string,
  filter: { shipperId?: string; shipperName?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CodRemittance>> {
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
    return arrayOf<DeliveryFeeTable>(`${base(orgId)}/fee-tables`, { zone });
}

export async function getFeeTable(
  orgId: string,
  feeTableId: string
): Promise<DeliveryFeeTable> {
    return merGet<DeliveryFeeTable>(`${base(orgId)}/fee-tables/${feeTableId}`);
}

export async function createFeeTable(
  orgId: string,
  body: FeeTableBody
): Promise<DeliveryFeeTable> {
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
    return merPatch<DeliveryFeeTable>(
    `${base(orgId)}/fee-tables/${feeTableId}`,
    body
  );
}

export async function deleteFeeTable(
  orgId: string,
  feeTableId: string
): Promise<unknown> {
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
    return arrayOf<DeliverySlaWindow>(`${base(orgId)}/sla-windows`, { zone });
}

export async function getSlaWindow(
  orgId: string,
  slaWindowId: string
): Promise<DeliverySlaWindow> {
    return merGet<DeliverySlaWindow>(`${base(orgId)}/sla-windows/${slaWindowId}`);
}

export async function createSlaWindow(
  orgId: string,
  body: SlaWindowBody
): Promise<DeliverySlaWindow> {
    return merPost<DeliverySlaWindow>(`${base(orgId)}/sla-windows`, body);
}

export async function updateSlaWindow(
  orgId: string,
  slaWindowId: string,
  body: { name?: string; promisedHours?: number; active?: boolean }
): Promise<DeliverySlaWindow> {
    return merPatch<DeliverySlaWindow>(
    `${base(orgId)}/sla-windows/${slaWindowId}`,
    body
  );
}

export async function deleteSlaWindow(
  orgId: string,
  slaWindowId: string
): Promise<unknown> {
    return merDelete(`${base(orgId)}/sla-windows/${slaWindowId}`);
}
