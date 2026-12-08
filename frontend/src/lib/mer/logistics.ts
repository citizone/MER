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
// forms (and, in mock mode, the rows created this session); created
// rows are verifiable through the rate-quote tester.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
let mockCarriers: Carrier[] = [
  { id: "g1111111-1111-4111-8111-111111111111", tenantId: "mock", code: "ghn", name: "Giao Hàng Nhanh", active: true, createdAt: 1732000000000, updatedAt: 1732000000000 },
  { id: "g2222222-2222-4222-8222-222222222222", tenantId: "mock", code: "ghtk", name: "Giao Hàng Tiết Kiệm", active: true, createdAt: 1732000000000, updatedAt: 1732000000000 },
];

let mockServices: CarrierService[] = [
  { id: "g2323232-3232-4232-8232-323232323232", tenantId: "mock", carrierId: mockCarriers[0].id, code: "express", name: "Hoả tốc", estimatedTransitHours: 24, active: true, createdAt: 1732000000000, updatedAt: 1732000000000 },
];

let mockRateTables: RateTable[] = [
  {
    id: "g3333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    carrierId: mockCarriers[0].id,
    zone: "inner",
    minDistanceKm: 0,
    maxDistanceKm: 20,
    minWeightGrams: 0,
    maxWeightGrams: 5000,
    baseFee: 22000,
    perKmFee: 1500,
    perKgFee: 3000,
    bulkySurcharge: 20000,
    active: true,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockPromises: DeliveryPromise[] = [
  { id: "g4545454-4545-4454-8454-545454545454", tenantId: "mock", carrierId: mockCarriers[0].id, zone: "inner", minHours: 4, maxHours: 24, active: true, createdAt: 1732000000000, updatedAt: 1732000000000 },
];

let mockShipments: Shipment[] = [
  {
    id: "g5555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    number: "SH-0001",
    sourceType: "pos-order",
    sourceId: "pos-0001",
    carrierId: mockCarriers[0].id,
    serviceId: mockServices[0].id,
    zone: "inner",
    distanceKm: 8,
    weightGrams: 800,
    bulky: false,
    lines: [{ sku: "IP15-128-BLK", quantity: 1 }],
    address: "123 Nguyễn Trãi, Quận 5, TP. Hồ Chí Minh",
    shippingFee: 37000,
    codAmount: 22539000,
    status: "in-transit",
    trackingCode: "GHN-SH0001",
    dispatchedAt: 1733470000000,
    createdAt: 1733464000000,
    updatedAt: 1733475000000,
  },
];

let mockEvents: ShipmentEvent[] = [
  { id: "ev-1", tenantId: "mock", shipmentId: mockShipments[0].id, status: "created", source: "api", occurredAt: 1733464000000 },
  { id: "ev-2", tenantId: "mock", shipmentId: mockShipments[0].id, status: "dispatched", source: "api", occurredAt: 1733470000000 },
  { id: "ev-3", tenantId: "mock", shipmentId: mockShipments[0].id, status: "in-transit", rawStatus: "in_transit", source: "webhook", externalEventId: "ghn-evt-991", occurredAt: 1733475000000 },
];

let mockLabelBatches: LabelBatch[] = [];
let mockReconciliations: CodReconciliation[] = [];

let mockRoutingRules: WarehouseRoutingRule[] = [
  { id: "g6666666-6666-4666-8666-666666666666", tenantId: "mock", zone: "inner", warehouseId: "11111111-1111-4111-8111-111111111111", distanceKm: 6, priority: 1, active: true, createdAt: 1732000000000, updatedAt: 1732000000000 },
];

// ── Carriers (configuration) ───────────────────────────────────────────────
export async function listCarriers(orgId: string): Promise<Carrier[]> {
  if (USE_MOCK) return mockDelay(mockCarriers);
  return arrayOf<Carrier>(`${base(orgId)}/carriers`);
}

export async function getCarrier(
  orgId: string,
  carrierId: string
): Promise<Carrier> {
  if (USE_MOCK) {
    return mockDelay(mockCarriers.find(c => c.id === carrierId) as Carrier);
  }
  return merGet<Carrier>(`${base(orgId)}/carriers/${carrierId}`);
}

export async function createCarrier(
  orgId: string,
  body: { code: string; name: string }
): Promise<Carrier> {
  if (USE_MOCK) {
    const carrier: Carrier = {
      id: `g7777777-7777-4777-8777-${String(mockCarriers.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCarriers = [...mockCarriers, carrier];
    return mockDelay(carrier);
  }
  return merPost<Carrier>(`${base(orgId)}/carriers`, body);
}

export async function updateCarrier(
  orgId: string,
  carrierId: string,
  body: { name?: string; active?: boolean }
): Promise<Carrier> {
  if (USE_MOCK) {
    mockCarriers = mockCarriers.map(c =>
      c.id === carrierId ? { ...c, ...body, updatedAt: Date.now() } : c
    );
    return mockDelay(mockCarriers.find(c => c.id === carrierId) as Carrier);
  }
  return merPatch<Carrier>(`${base(orgId)}/carriers/${carrierId}`, body);
}

export async function deleteCarrier(
  orgId: string,
  carrierId: string
): Promise<unknown> {
  if (USE_MOCK) {
    mockCarriers = mockCarriers.filter(c => c.id !== carrierId);
    return mockDelay({ deleted: true });
  }
  return merDelete(`${base(orgId)}/carriers/${carrierId}`);
}

export async function createCarrierService(
  orgId: string,
  carrierId: string,
  body: { code: string; name: string; estimatedTransitHours: number }
): Promise<CarrierService> {
  if (USE_MOCK) {
    const service: CarrierService = {
      id: `g7878787-7878-4787-8787-${String(mockServices.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      carrierId,
      ...body,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockServices = [...mockServices, service];
    return mockDelay(service);
  }
  return merPost<CarrierService>(
    `${base(orgId)}/carriers/${carrierId}/services`,
    body
  );
}

/** Mock-only session view of created services (no GET endpoint exists). */
export async function listCreatedCarrierServices(
  orgId: string
): Promise<CarrierService[]> {
  void orgId;
  if (USE_MOCK) return mockDelay(mockServices);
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
  if (USE_MOCK) {
    const table: RateTable = {
      id: `g8989898-8989-4898-8898-${String(mockRateTables.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      carrierId: body.carrierId,
      serviceId: body.serviceId,
      zone: body.zone,
      minDistanceKm: body.minDistanceKm,
      maxDistanceKm: body.maxDistanceKm,
      minWeightGrams: body.minWeightGrams ?? 0,
      maxWeightGrams: body.maxWeightGrams ?? 0,
      baseFee: body.baseFee,
      perKmFee: body.perKmFee ?? 0,
      perKgFee: body.perKgFee ?? 0,
      bulkySurcharge: body.bulkySurcharge ?? 0,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockRateTables = [...mockRateTables, table];
    return mockDelay(table);
  }
  return merPost<RateTable>(`${base(orgId)}/rate-tables`, body);
}

/** Mock-only session view of rate tables (no GET endpoint exists). */
export async function listCreatedRateTables(
  orgId: string
): Promise<RateTable[]> {
  void orgId;
  if (USE_MOCK) return mockDelay(mockRateTables);
  return [];
}

export async function createPromise(
  orgId: string,
  body: { carrierId: string; zone: string; minHours: number; maxHours: number }
): Promise<DeliveryPromise> {
  if (USE_MOCK) {
    const promise: DeliveryPromise = {
      id: `g9090909-9090-4909-8909-${String(mockPromises.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPromises = [...mockPromises, promise];
    return mockDelay(promise);
  }
  return merPost<DeliveryPromise>(`${base(orgId)}/promises`, body);
}

/** Mock-only session view of promises (no GET endpoint exists). */
export async function listCreatedPromises(
  orgId: string
): Promise<DeliveryPromise[]> {
  void orgId;
  if (USE_MOCK) return mockDelay(mockPromises);
  return [];
}

// ── Rate quotes (functions) ────────────────────────────────────────────────
export async function quoteRates(
  orgId: string,
  input: RateQuoteInput
): Promise<RateQuoteResult> {
  if (USE_MOCK) {
    const quotes: RateQuote[] = [];
    for (const row of mockRateTables) {
      if (!row.active) continue;
      if (input.carrierId && row.carrierId !== input.carrierId) continue;
      if (row.zone !== input.zone && row.zone !== "*") continue;
      if (input.distanceKm < row.minDistanceKm || input.distanceKm > row.maxDistanceKm) continue;
      if (input.weightGrams < row.minWeightGrams || input.weightGrams > row.maxWeightGrams) continue;
      const carrier = mockCarriers.find(c => c.id === row.carrierId);
      const promise = mockPromises.find(
        p => p.carrierId === row.carrierId && p.zone === input.zone
      );
      quotes.push({
        carrierId: row.carrierId,
        carrierCode: carrier?.code ?? row.carrierId,
        fee:
          row.baseFee +
          row.perKmFee * input.distanceKm +
          row.perKgFee * Math.ceil(input.weightGrams / 1000) +
          (input.bulky ? row.bulkySurcharge : 0),
        promiseMinHours: promise?.minHours,
        promiseMaxHours: promise?.maxHours,
        rateTableId: row.id,
      });
    }
    quotes.sort((a, b) => a.fee - b.fee);
    return mockDelay({ quotes });
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockShipments.filter(
          s =>
            (!filter.status || s.status === filter.status) &&
            (!filter.carrierId || s.carrierId === filter.carrierId) &&
            (!filter.sourceType || s.sourceType === filter.sourceType) &&
            (!filter.sourceId || s.sourceId === filter.sourceId)
        ),
        page,
        pageSize
      )
    );
  }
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
  if (USE_MOCK) {
    return mockDelay(mockShipments.find(s => s.id === shipmentId) as Shipment);
  }
  return merGet<Shipment>(`${base(orgId)}/shipments/${shipmentId}`);
}

export async function createShipment(
  orgId: string,
  body: CreateShipmentBody
): Promise<Shipment> {
  if (USE_MOCK) {
    const shipment: Shipment = {
      id: `g5656565-6565-4565-8565-${String(mockShipments.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `SH-${String(mockShipments.length + 1).padStart(4, "0")}`,
      sourceType: body.sourceType ?? "manual",
      sourceId: body.sourceId,
      carrierId: body.carrierId,
      serviceId: body.serviceId,
      warehouseId: body.warehouseId,
      zone: body.zone,
      distanceKm: body.distanceKm ?? 0,
      weightGrams: body.weightGrams ?? 0,
      bulky: body.bulky ?? false,
      lines: body.lines ?? [],
      address: body.address,
      shippingFee: body.shippingFee ?? 0,
      codAmount: body.codAmount ?? 0,
      status: "created",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockShipments = [shipment, ...mockShipments];
    return mockDelay(shipment);
  }
  return merPost<Shipment>(`${base(orgId)}/shipments`, body);
}

export async function bulkDispatch(
  orgId: string,
  shipmentIds: string[]
): Promise<Shipment[]> {
  if (USE_MOCK) {
    mockShipments = mockShipments.map(s =>
      shipmentIds.includes(s.id) && s.status === "created"
        ? {
            ...s,
            status: "dispatched" as const,
            trackingCode: s.trackingCode ?? `TRK-${s.number}`,
            dispatchedAt: Date.now(),
            updatedAt: Date.now(),
          }
        : s
    );
    return mockDelay(mockShipments.filter(s => shipmentIds.includes(s.id)));
  }
  return merPost<Shipment[]>(`${base(orgId)}/shipments/bulk-dispatch`, {
    shipmentIds,
  });
}

export async function cancelShipment(
  orgId: string,
  shipmentId: string
): Promise<Shipment> {
  if (USE_MOCK) {
    mockShipments = mockShipments.map(s =>
      s.id === shipmentId
        ? { ...s, status: "cancelled" as const, updatedAt: Date.now() }
        : s
    );
    return mockDelay(mockShipments.find(s => s.id === shipmentId) as Shipment);
  }
  return merPost<Shipment>(`${base(orgId)}/shipments/${shipmentId}/cancel`, {});
}

// ── Tracking (logs) ────────────────────────────────────────────────────────
export async function getTracking(
  orgId: string,
  shipmentId: string
): Promise<TrackingView> {
  if (USE_MOCK) {
    return mockDelay({
      shipment: mockShipments.find(s => s.id === shipmentId) as Shipment,
      events: mockEvents.filter(e => e.shipmentId === shipmentId),
    });
  }
  return merGet<TrackingView>(`${base(orgId)}/shipments/${shipmentId}/tracking`);
}

// ── Label batches (functions) ──────────────────────────────────────────────
export async function createLabelBatch(
  orgId: string,
  shipmentIds: string[]
): Promise<LabelBatch> {
  if (USE_MOCK) {
    const batch: LabelBatch = {
      id: `g6767676-6767-4676-8676-${String(mockLabelBatches.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      shipmentIds,
      labels: shipmentIds.map(id => {
        const s = mockShipments.find(x => x.id === id);
        const carrier = mockCarriers.find(c => c.id === s?.carrierId);
        return {
          shipmentId: id,
          trackingCode: s?.trackingCode ?? `TRK-${s?.number ?? id.slice(0, 6)}`,
          carrierCode: carrier?.code,
        };
      }),
      createdAt: Date.now(),
    };
    mockLabelBatches = [batch, ...mockLabelBatches];
    mockShipments = mockShipments.map(s =>
      shipmentIds.includes(s.id) ? { ...s, labelBatchId: batch.id } : s
    );
    return mockDelay(batch);
  }
  return merPost<LabelBatch>(`${base(orgId)}/label-batches`, { shipmentIds });
}

export async function getLabelBatch(
  orgId: string,
  batchId: string
): Promise<LabelBatch> {
  if (USE_MOCK) {
    return mockDelay(mockLabelBatches.find(b => b.id === batchId) as LabelBatch);
  }
  return merGet<LabelBatch>(`${base(orgId)}/label-batches/${batchId}`);
}

// ── COD reconciliations (logs) ─────────────────────────────────────────────
export async function createCodReconciliation(
  orgId: string,
  body: { carrierId: string; shipmentIds: string[]; remittedAmount: number }
): Promise<CodReconciliation> {
  if (USE_MOCK) {
    const expectedAmount = mockShipments
      .filter(s => body.shipmentIds.includes(s.id))
      .reduce((sum, s) => sum + s.codAmount, 0);
    const rec: CodReconciliation = {
      id: `g7878787-7878-4787-8787-${String(mockReconciliations.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      carrierId: body.carrierId,
      shipmentIds: body.shipmentIds,
      expectedAmount,
      remittedAmount: body.remittedAmount,
      difference: body.remittedAmount - expectedAmount,
      status: "open",
      createdAt: Date.now(),
    };
    mockReconciliations = [rec, ...mockReconciliations];
    return mockDelay(rec);
  }
  return merPost<CodReconciliation>(`${base(orgId)}/cod-reconciliations`, body);
}

export async function listCodReconciliations(
  orgId: string,
  filter: { carrierId?: string; status?: CodReconciliationStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CodReconciliation>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockReconciliations.filter(
          r =>
            (!filter.carrierId || r.carrierId === filter.carrierId) &&
            (!filter.status || r.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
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
  if (USE_MOCK) {
    mockReconciliations = mockReconciliations.map(r =>
      r.id === reconciliationId
        ? {
            ...r,
            status: "resolved" as const,
            resolutionNote: note,
            resolvedAt: Date.now(),
          }
        : r
    );
    return mockDelay(
      mockReconciliations.find(r => r.id === reconciliationId) as CodReconciliation
    );
  }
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
  if (USE_MOCK) {
    return mockDelay(mockRoutingRules.filter(r => !zone || r.zone === zone));
  }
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
  if (USE_MOCK) {
    const rule: WarehouseRoutingRule = {
      id: `g8989898-8989-4898-8898-${String(mockRoutingRules.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      priority: body.priority ?? 100,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockRoutingRules = [...mockRoutingRules, rule];
    return mockDelay(rule);
  }
  return merPost<WarehouseRoutingRule>(`${base(orgId)}/routing-rules`, body);
}

export async function updateRoutingRule(
  orgId: string,
  ruleId: string,
  body: { distanceKm?: number; priority?: number; active?: boolean }
): Promise<WarehouseRoutingRule> {
  if (USE_MOCK) {
    mockRoutingRules = mockRoutingRules.map(r =>
      r.id === ruleId ? { ...r, ...body, updatedAt: Date.now() } : r
    );
    return mockDelay(
      mockRoutingRules.find(r => r.id === ruleId) as WarehouseRoutingRule
    );
  }
  return merPatch<WarehouseRoutingRule>(
    `${base(orgId)}/routing-rules/${ruleId}`,
    body
  );
}

export async function deleteRoutingRule(
  orgId: string,
  ruleId: string
): Promise<unknown> {
  if (USE_MOCK) {
    mockRoutingRules = mockRoutingRules.filter(r => r.id !== ruleId);
    return mockDelay({ deleted: true });
  }
  return merDelete(`${base(orgId)}/routing-rules/${ruleId}`);
}
