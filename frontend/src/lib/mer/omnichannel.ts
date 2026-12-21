import { merGet, merPatch, merPost, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// omnichannel API surface (frontend Phase 2 — Sales core wave, FE-12
// partial: this module's half of FE-12).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/ecommerce/modules/omnichannel/
// domain/omnichannel.ts): MER is the system of record for external
// channels; imported orders are deduplicated by (channel,
// externalOrderId); channel prices drift against the catalog MASTER
// price, which stays in the catalog module and is only ever compared
// against — never copied here (OMNI-PRICE-01).
//
// ─────────────────────────────────────────────────────────────────────────────

export type ChannelType = "web-storefront" | "marketplace" | "social";
export type PreOrderFulfillment = "store-pickup" | "delivery";
export type PreOrderStatus =
  | "pending"
  | "reserved"
  | "ready-for-pickup"
  | "picked-up"
  | "cancelled"
  | "expired";
export type PriceSyncMode = "report-only" | "apply-master";
export type PriceDriftStatus =
  "in-sync" | "drifted" | "corrected" | "no-master-price";

export interface SalesChannel {
  id: string;
  tenantId: string;
  type: ChannelType;
  name: string;
  warehouseId: string;
  stockBuffer: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ChannelAvailability {
  sku: string;
  onHand: number;
  available: number;
  buffer: number;
  channelAvailable: number;
}

export interface ImportedOrderLine {
  sku: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  subtotal: number;
  vatAmount: number;
  total: number;
}

export interface ImportedOrder {
  id: string;
  tenantId: string;
  channelId: string;
  externalOrderId: string;
  customerId: string;
  warehouseId: string;
  lines: ImportedOrderLine[];
  subtotal: number;
  vatAmount: number;
  total: number;
  status: "imported";
  createdAt: number;
}

export interface PreOrder {
  id: string;
  tenantId: string;
  customerId: string;
  warehouseId: string;
  channelId?: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  depositAmount: number;
  fulfillment: PreOrderFulfillment;
  status: PreOrderStatus;
  holdUntil: number;
  pickupCode: string;
  createdAt: number;
  updatedAt: number;
  reservedAt?: number;
  readyAt?: number;
  pickedUpAt?: number;
  cancelledAt?: number;
}

export interface ChannelPrice {
  id: string;
  tenantId: string;
  channelId: string;
  sku: string;
  price: number;
  createdAt: number;
  updatedAt: number;
}

export interface PriceSyncPolicy {
  mode: PriceSyncMode;
  driftThresholdPercent: number;
}

export interface PriceDriftEntry {
  channelId: string;
  sku: string;
  channelPrice: number;
  masterPrice?: number;
  driftPercent?: number;
  status: PriceDriftStatus;
}

export interface PriceSyncRun {
  id: string;
  tenantId: string;
  policy: PriceSyncPolicy;
  channelId?: string;
  checked: number;
  drifted: number;
  corrected: number;
  entries: PriceDriftEntry[];
  correlationId: string;
  createdAt: number;
}

export interface PriceChangeLogEntry {
  id: string;
  tenantId: string;
  channelId: string;
  sku: string;
  oldPrice?: number;
  newPrice: number;
  source: "manual" | "price-sync";
  runId?: string;
  correlationId: string;
  createdAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/omnichannel`;

export const omniOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  request: Promise<any>,
  page = 1,
  pageSize = 20
): Promise<PageResult<T>> {
  const data: any = await request;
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

// ── Channels (configuration) ───────────────────────────────────────────────
export async function listChannels(
  orgId: string,
  filter: { type?: ChannelType; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SalesChannel>> {
  return pageOf<SalesChannel>(merGet<any>(`${base(orgId)}/channels`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function getChannel(
  orgId: string,
  channelId: string
): Promise<SalesChannel> {
  return merGet<SalesChannel>(`${base(orgId)}/channels/${encodeURIComponent(channelId)}`);
}

export async function createChannel(
  orgId: string,
  body: {
    type: ChannelType;
    name: string;
    warehouseId: string;
    stockBuffer?: number;
  }
): Promise<SalesChannel> {
  return merPost<SalesChannel>(`${base(orgId)}/channels`, body);
}

export async function updateChannel(
  orgId: string,
  channelId: string,
  body: {
    name?: string;
    warehouseId?: string;
    stockBuffer?: number;
    active?: boolean;
  }
): Promise<SalesChannel> {
  return merPatch<SalesChannel>(`${base(orgId)}/channels/${encodeURIComponent(channelId)}`, body);
}

export async function getChannelAvailability(
  orgId: string,
  channelId: string
): Promise<ChannelAvailability[]> {
  const data: any = await merGet<any>(
    `${base(orgId)}/channels/${encodeURIComponent(channelId)}/availability`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Channel orders ─────────────────────────────────────────────────────────
export async function listChannelOrders(
  orgId: string,
  filter: { channelId?: string; customerId?: string; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ImportedOrder>> {
  return pageOf<ImportedOrder>(merGet<any>(`${base(orgId)}/orders`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function getChannelOrder(
  orgId: string,
  orderId: string
): Promise<ImportedOrder> {
  return merGet<ImportedOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}`);
}

// ── Pre-orders & click & collect ───────────────────────────────────────────
export async function listPreOrders(
  orgId: string,
  filter: {
    customerId?: string;
    channelId?: string;
    status?: PreOrderStatus;
    search?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PreOrder>> {
  return pageOf<PreOrder>(merGet<any>(`${base(orgId)}/pre-orders`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function createPreOrder(
  orgId: string,
  body: {
    customerId: string;
    warehouseId?: string;
    channelId?: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    depositAmount?: number;
    fulfillment?: PreOrderFulfillment;
    holdDays?: number;
  }
): Promise<PreOrder> {
  return merPost<PreOrder>(`${base(orgId)}/pre-orders`, body);
}

export async function reservePreOrder(
  orgId: string,
  preOrderId: string
): Promise<PreOrder> {
  return merPost<PreOrder>(
    `${base(orgId)}/pre-orders/${encodeURIComponent(preOrderId)}/reserve`,
    {}
  );
}

export async function cancelPreOrder(
  orgId: string,
  preOrderId: string
): Promise<PreOrder> {
  return merPost<PreOrder>(
    `${base(orgId)}/pre-orders/${encodeURIComponent(preOrderId)}/cancel`,
    {}
  );
}

export async function confirmPickup(
  orgId: string,
  preOrderId: string,
  pickupCode: string
): Promise<PreOrder> {
  return merPost<PreOrder>(`${base(orgId)}/pre-orders/${encodeURIComponent(preOrderId)}/pickup`, {
    pickupCode,
  });
}

export async function expireOverduePreOrders(
  orgId: string
): Promise<PreOrder[]> {
  const data: any = await merPost<any>(
    `${base(orgId)}/pre-orders/expire-overdue`,
    {}
  );
  return Array.isArray(data) ? data : (data?.items ?? data?.expired ?? []);
}

// ── Channel prices & price sync (OMNI-PRICE-01) ────────────────────────────
export async function listChannelPrices(
  orgId: string,
  channelId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ChannelPrice>> {
  return pageOf<ChannelPrice>(merGet<any>(`${base(orgId)}/channels/${encodeURIComponent(channelId)}/prices`, { params: {
    page,
    pageSize,
  } }), page, pageSize);
}

export async function setChannelPrice(
  orgId: string,
  channelId: string,
  body: { sku: string; price: number }
): Promise<ChannelPrice> {
  return merPost<ChannelPrice>(
    `${base(orgId)}/channels/${encodeURIComponent(channelId)}/prices`,
    body
  );
}

export async function getPriceSyncPolicy(
  orgId: string
): Promise<PriceSyncPolicy> {
  return merGet<PriceSyncPolicy>(`${base(orgId)}/price-sync/policy`);
}

export async function setPriceSyncPolicy(
  orgId: string,
  policy: PriceSyncPolicy
): Promise<PriceSyncPolicy> {
  return merPost<PriceSyncPolicy>(`${base(orgId)}/price-sync/policy`, policy);
}

export async function getPriceDrift(
  orgId: string,
  channelId?: string
): Promise<PriceDriftEntry[]> {
  const data: any = await merGet<any>(`${base(orgId)}/price-sync/drift`, {
    params: channelId ? { channelId } : {},
  });
  return Array.isArray(data) ? data : (data?.entries ?? data?.items ?? []);
}

export async function runPriceSync(
  orgId: string,
  body: { channelId?: string; policy?: PriceSyncPolicy } = {}
): Promise<PriceSyncRun> {
  return merPost<PriceSyncRun>(`${base(orgId)}/price-sync/run`, body);
}

export async function listPriceChangeLog(
  orgId: string,
  filter: { channelId?: string; sku?: string; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PriceChangeLogEntry>> {
  return pageOf<PriceChangeLogEntry>(merGet<any>(`${base(orgId)}/price-sync/change-log`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

// ── Admin mutations wired in sprint 2 (order import + fee statement
// reconciliation). ─────────────────────────────────────────────────────
export async function importChannelOrder(
  orgId: string,
  body: {
    channelId: string;
    externalOrderId: string;
    customerId?: string;
    customer?: { name: string; phone?: string; email?: string };
    lines: {
      sku: string;
      quantity: number;
      unitPrice: number;
      vatRate?: number;
    }[];
  }
): Promise<{ order: ImportedOrder; duplicated?: boolean }> {
  const data: any = await merPost<any>(`${base(orgId)}/orders/import`, body);
  return data?.order ? data : { order: data as ImportedOrder };
}

export type ChannelFeeStatus = "matched" | "discrepancy" | "unmatched";

export interface ChannelFeeStatement {
  id: string;
  tenantId: string;
  channelId: string;
  externalOrderId: string;
  orderId?: string;
  orderTotal?: number;
  feeAmount: number;
  payoutAmount: number;
  expectedPayout?: number;
  discrepancyAmount?: number;
  status: ChannelFeeStatus;
  importedAt: number;
}

export interface ChannelFeeReport {
  channelId?: string;
  statementCount: number;
  matchedCount: number;
  discrepancyCount: number;
  unmatchedCount: number;
  totalFees: number;
  totalPayout: number;
  totalExpectedPayout: number;
  totalDiscrepancy: number;
  totalAbsoluteDiscrepancy: number;
}

export async function importFeeStatement(
  orgId: string,
  body: {
    channelId: string;
    rows: {
      externalOrderId: string;
      feeAmount: number;
      payoutAmount: number;
    }[];
    toleranceAmount?: number;
  }
): Promise<{
  imported: number;
  duplicated: number;
  matched: number;
  discrepancy: number;
  unmatched: number;
}> {
  return merPost(`${base(orgId)}/fee-statements/import`, body);
}

export async function listFeeStatements(
  orgId: string,
  filter: { channelId?: string; status?: ChannelFeeStatus } = {}
): Promise<ChannelFeeStatement[]> {
  const data: any = await merGet<any>(`${base(orgId)}/fee-statements`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getFeeReport(
  orgId: string,
  channelId?: string
): Promise<ChannelFeeReport> {
  return merGet<ChannelFeeReport>(`${base(orgId)}/fee-statements/report`, {
    params: channelId ? { channelId } : {},
  });
}
