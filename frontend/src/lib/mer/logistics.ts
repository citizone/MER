import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// logistics-fulfilment API surface (frontend Phase 3 — Supply group).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/supply/modules/
// logistics-fulfilment/domain/logistics.ts): one shipment model for
// every carrier. A shipment references the sale that caused it by id
// only, picks a carrier + service through a deterministic rate quote
// over the rate tables, then follows a standardized journey — the
// carrier's own status vocabulary is translated once, at the webhook
// edge. COD cash is reconciled per carrier against what the
// delivered shipments say was collected.
//
// API shape notes (honest): carriers / routing-rules have GET list
// endpoints, but rate tables, delivery promises and carrier services
// are POST-only in the backend — there is no list endpoint to read
// them back. Their settings screens therefore present the create
// rows are verifiable through the rate-quote tester.
//
// ─────────────────────────────────────────────────────────────────────────────

export type ShipmentSourceType = "pos-order" | "omni-order" | "manual";

export type ShipmentStatus =
  | "created"
  | "dispatched"
  | "in-transit"
  | "out-for-delivery"
  | "delivered"
  | "failed"
  | "returned"
  | "cancelled";

export interface Carrier {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CarrierService {
  id: string;
  tenantId: string;
  carrierId: string;
  code: string;
  name: string;
  estimatedTransitHours: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RateTable {
  id: string;
  tenantId: string;
  carrierId: string;
  serviceId?: string;
  zone: string;
  minDistanceKm: number;
  maxDistanceKm: number;
  minWeightGrams: number;
  maxWeightGrams: number;
  baseFee: number;
  perKmFee: number;
  perKgFee: number;
  bulkySurcharge: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DeliveryPromise {
  id: string;
  tenantId: string;
  carrierId: string;
  zone: string;
  minHours: number;
  maxHours: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ShipmentLine {
  sku: string;
  quantity: number;
}

export interface Shipment {
  id: string;
  tenantId: string;
  number: string;
  sourceType: ShipmentSourceType;
  sourceId?: string;
  carrierId?: string;
  serviceId?: string;
  warehouseId?: string;
  zone: string;
  distanceKm: number;
  weightGrams: number;
  bulky: boolean;
  lines: ShipmentLine[];
  address: string;
  shippingFee: number;
  actualFee?: number;
  codAmount: number;
  status: ShipmentStatus;
  trackingCode?: string;
  labelBatchId?: string;
  exceptionReason?: string;
  dispatchedAt?: number;
  deliveredAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type ShipmentEventSource = "api" | "webhook" | "event" | "system";

export interface ShipmentEvent {
  id: string;
  tenantId: string;
  shipmentId: string;
  status: ShipmentStatus;
  rawStatus?: string;
  note?: string;
  source: ShipmentEventSource;
  externalEventId?: string;
  occurredAt: number;
}

export interface TrackingView {
  shipment: Shipment;
  events: ShipmentEvent[];
}

export interface LabelBatch {
  id: string;
  tenantId: string;
  shipmentIds: string[];
  labels: {
    shipmentId: string;
    trackingCode: string;
    carrierCode?: string;
  }[];
  createdAt: number;
}

export type CodReconciliationStatus = "open" | "resolved";

export interface CodReconciliation {
  id: string;
  tenantId: string;
  carrierId: string;
  shipmentIds: string[];
  expectedAmount: number;
  remittedAmount: number;
  difference: number;
  status: CodReconciliationStatus;
  resolutionNote?: string;
  resolvedAt?: number;
  createdAt: number;
}

export interface WarehouseRoutingRule {
  id: string;
  tenantId: string;
  zone: string;
  warehouseId: string;
  distanceKm: number;
  priority: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RateQuote {
  carrierId: string;
  carrierCode: string;
  serviceId?: string;
  serviceCode?: string;
  fee: number;
  estimatedTransitHours?: number;
  promiseMinHours?: number;
  promiseMaxHours?: number;
  rateTableId: string;
}

export interface PlatformFeeQuote {
  feeTableId: string;
  fee: number;
  slaWindowId?: string;
  promisedHours?: number;
}

export interface RateQuoteInput {
  zone: string;
  distanceKm: number;
  weightGrams: number;
  bulky?: boolean;
  orderValue?: number;
  carrierId?: string;
}

export interface RateQuoteResult {
  quotes: RateQuote[];
  platformFee?: PlatformFeeQuote;
}

const base = (orgId: string) => `/orgs/${orgId}/logistics`;

export const logisticsOrgId = (): string => getDefaultOrgId();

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

async function arrayOf<T>(path: string): Promise<T[]> {
  const data: any = await merGet<any>(path);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Carriers (configuration) ───────────────────────────────────────────────
export async function listCarriers(orgId: string): Promise<Carrier[]> {
    return arrayOf<Carrier>(`${base(orgId)}/carriers`);
}

export async function getCarrier(
  orgId: string,
  carrierId: string
): Promise<Carrier> {
    return merGet<Carrier>(`${base(orgId)}/carriers/${carrierId}`);
}

export async function createCarrier(
  orgId: string,
  body: { code: string; name: string }
): Promise<Carrier> {
    return merPost<Carrier>(`${base(orgId)}/carriers`, body);
}

export async function updateCarrier(
  orgId: string,
  carrierId: string,
  body: { name?: string; active?: boolean }
): Promise<Carrier> {
    return merPatch<Carrier>(`${base(orgId)}/carriers/${carrierId}`, body);
}

export async function deleteCarrier(
  orgId: string,
  carrierId: string
): Promise<unknown> {
    return merDelete(`${base(orgId)}/carriers/${carrierId}`);
}

export async function createCarrierService(
  orgId: string,
  carrierId: string,
  body: { code: string; name: string; estimatedTransitHours: number }
): Promise<CarrierService> {
    return merPost<CarrierService>(
    `${base(orgId)}/carriers/${carrierId}/services`,
    body
  );
}

/** No GET endpoint exists yet; honest empty state instead of invented data. */
export async function listCreatedCarrierServices(
  orgId: string
): Promise<CarrierService[]> {
  void orgId;
    return [];
}

// ── Rate tables & promises (settings; POST-only in the backend) ──────────
export async function createRateTable(
  orgId: string,
  body: {
    carrierId: string;
    serviceId?: string;
    zone: string;
    minDistanceKm: number;
    maxDistanceKm: number;
    minWeightGrams?: number;
    maxWeightGrams?: number;
    baseFee: number;
    perKmFee?: number;
    perKgFee?: number;
    bulkySurcharge?: number;
  }
): Promise<RateTable> {
    return merPost<RateTable>(`${base(orgId)}/rate-tables`, body);
}

/** No GET endpoint exists yet; honest empty state instead of invented data. */
export async function listCreatedRateTables(
  orgId: string
): Promise<RateTable[]> {
  void orgId;
    return [];
}

export async function createPromise(
  orgId: string,
  body: { carrierId: string; zone: string; minHours: number; maxHours: number }
): Promise<DeliveryPromise> {
    return merPost<DeliveryPromise>(`${base(orgId)}/promises`, body);
}

/** No GET endpoint exists yet; honest empty state instead of invented data. */
export async function listCreatedPromises(
  orgId: string
): Promise<DeliveryPromise[]> {
  void orgId;
    return [];
}

// ── Rate quotes (functions) ────────────────────────────────────────────────
export async function quoteRates(
  orgId: string,
  input: RateQuoteInput
): Promise<RateQuoteResult> {
    return merPost<RateQuoteResult>(`${base(orgId)}/rate-quotes`, input);
}

// ── Shipments (functions) ──────────────────────────────────────────────────
export interface CreateShipmentBody {
  sourceType?: ShipmentSourceType;
  sourceId?: string;
  carrierId?: string;
  serviceId?: string;
  warehouseId?: string;
  zone: string;
  distanceKm?: number;
  weightGrams?: number;
  bulky?: boolean;
  lines?: ShipmentLine[];
  address: string;
  codAmount?: number;
  shippingFee?: number;
}

export async function listShipments(
  orgId: string,
  filter: {
    status?: ShipmentStatus;
    carrierId?: string;
    sourceType?: ShipmentSourceType;
    sourceId?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Shipment>> {
    return pageOf<Shipment>(`${base(orgId)}/shipments`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getShipment(
  orgId: string,
  shipmentId: string
): Promise<Shipment> {
    return merGet<Shipment>(`${base(orgId)}/shipments/${shipmentId}`);
}

export async function createShipment(
  orgId: string,
  body: CreateShipmentBody
): Promise<Shipment> {
    return merPost<Shipment>(`${base(orgId)}/shipments`, body);
}

export async function bulkDispatch(
  orgId: string,
  shipmentIds: string[]
): Promise<Shipment[]> {
    return merPost<Shipment[]>(`${base(orgId)}/shipments/bulk-dispatch`, {
    shipmentIds,
  });
}

export async function cancelShipment(
  orgId: string,
  shipmentId: string
): Promise<Shipment> {
    return merPost<Shipment>(`${base(orgId)}/shipments/${shipmentId}/cancel`, {});
}

// ── Tracking (logs) ────────────────────────────────────────────────────────
export async function getTracking(
  orgId: string,
  shipmentId: string
): Promise<TrackingView> {
    return merGet<TrackingView>(`${base(orgId)}/shipments/${shipmentId}/tracking`);
}

// ── Label batches (functions) ──────────────────────────────────────────────
export async function createLabelBatch(
  orgId: string,
  shipmentIds: string[]
): Promise<LabelBatch> {
    return merPost<LabelBatch>(`${base(orgId)}/label-batches`, { shipmentIds });
}

export async function getLabelBatch(
  orgId: string,
  batchId: string
): Promise<LabelBatch> {
    return merGet<LabelBatch>(`${base(orgId)}/label-batches/${batchId}`);
}

// ── COD reconciliations (logs) ─────────────────────────────────────────────
export async function createCodReconciliation(
  orgId: string,
  body: { carrierId: string; shipmentIds: string[]; remittedAmount: number }
): Promise<CodReconciliation> {
    return merPost<CodReconciliation>(`${base(orgId)}/cod-reconciliations`, body);
}

export async function listCodReconciliations(
  orgId: string,
  filter: { carrierId?: string; status?: CodReconciliationStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CodReconciliation>> {
    return pageOf<CodReconciliation>(`${base(orgId)}/cod-reconciliations`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function resolveCodReconciliation(
  orgId: string,
  reconciliationId: string,
  note?: string
): Promise<CodReconciliation> {
    return merPost<CodReconciliation>(
    `${base(orgId)}/cod-reconciliations/${reconciliationId}/resolve`,
    { note }
  );
}

// ── Routing rules (configuration) ──────────────────────────────────────────
export async function listRoutingRules(
  orgId: string,
  zone?: string
): Promise<WarehouseRoutingRule[]> {
    const data: any = await merGet<any>(`${base(orgId)}/routing-rules`, {
    params: zone ? { zone } : {},
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createRoutingRule(
  orgId: string,
  body: {
    zone: string;
    warehouseId: string;
    distanceKm: number;
    priority?: number;
  }
): Promise<WarehouseRoutingRule> {
    return merPost<WarehouseRoutingRule>(`${base(orgId)}/routing-rules`, body);
}

export async function updateRoutingRule(
  orgId: string,
  ruleId: string,
  body: { distanceKm?: number; priority?: number; active?: boolean }
): Promise<WarehouseRoutingRule> {
    return merPatch<WarehouseRoutingRule>(
    `${base(orgId)}/routing-rules/${ruleId}`,
    body
  );
}

export async function deleteRoutingRule(
  orgId: string,
  ruleId: string
): Promise<unknown> {
    return merDelete(`${base(orgId)}/routing-rules/${ruleId}`);
}
