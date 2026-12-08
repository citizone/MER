import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
let mockChannels: SalesChannel[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    type: "marketplace",
    name: "Shopee — MER Official",
    warehouseId: "11111111-1111-4111-8111-111111111111",
    stockBuffer: 2,
    active: true,
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    type: "web-storefront",
    name: "Website mer.example.com",
    warehouseId: "11111111-1111-4111-8111-111111111111",
    stockBuffer: 0,
    active: true,
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockOrders: ImportedOrder[] = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    channelId: mockChannels[0].id,
    externalOrderId: "SHP-20251207-001",
    customerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    warehouseId: "11111111-1111-4111-8111-111111111111",
    lines: [
      { sku: "IP15-128-BLK", quantity: 1, unitPrice: 20490000, vatRate: 0.1, subtotal: 20490000, vatAmount: 2049000, total: 22539000 },
    ],
    subtotal: 20490000,
    vatAmount: 2049000,
    total: 22539000,
    status: "imported",
    createdAt: 1733464000000,
  },
];

let mockPreOrders: PreOrder[] = [
  {
    id: "44444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    customerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    warehouseId: "11111111-1111-4111-8111-111111111111",
    sku: "SS-S24-256-WHT",
    quantity: 1,
    unitPrice: 18990000,
    depositAmount: 1000000,
    fulfillment: "store-pickup",
    status: "ready-for-pickup",
    holdUntil: 1733600000000,
    pickupCode: "PU-8241",
    createdAt: 1733460000000,
    updatedAt: 1733466000000,
    reservedAt: 1733461000000,
    readyAt: 1733466000000,
  },
];

let mockPrices: ChannelPrice[] = [
  { id: "cp-1", tenantId: "mock", channelId: mockChannels[0].id, sku: "IP15-128-BLK", price: 20490000, createdAt: 1733400000000, updatedAt: 1733400000000 },
  { id: "cp-2", tenantId: "mock", channelId: mockChannels[1].id, sku: "IP15-128-BLK", price: 19990000, createdAt: 1733400000000, updatedAt: 1733400000000 },
];

let mockPolicy: PriceSyncPolicy = { mode: "report-only", driftThresholdPercent: 0 };

let mockChangeLog: PriceChangeLogEntry[] = [
  { id: "pcl-1", tenantId: "mock", channelId: mockChannels[0].id, sku: "IP15-128-BLK", oldPrice: 20990000, newPrice: 20490000, source: "manual", correlationId: "mock-corr-0101", createdAt: 1733400000000 },
];

// ── Channels (configuration) ───────────────────────────────────────────────
export async function listChannels(
  orgId: string,
  filter: { type?: ChannelType } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SalesChannel>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockChannels.filter(c => !filter.type || c.type === filter.type),
        page,
        pageSize
      )
    );
  }
  return pageOf<SalesChannel>(`${base(orgId)}/channels`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getChannel(
  orgId: string,
  channelId: string
): Promise<SalesChannel> {
  if (USE_MOCK) {
    return mockDelay(mockChannels.find(c => c.id === channelId) as SalesChannel);
  }
  return merGet<SalesChannel>(`${base(orgId)}/channels/${channelId}`);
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
  if (USE_MOCK) {
    const channel: SalesChannel = {
      id: `55555555-5555-4555-8555-${String(mockChannels.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      stockBuffer: 0,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockChannels = [channel, ...mockChannels];
    return mockDelay(channel);
  }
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
  if (USE_MOCK) {
    mockChannels = mockChannels.map(c =>
      c.id === channelId ? { ...c, ...body, updatedAt: Date.now() } : c
    );
    return mockDelay(mockChannels.find(c => c.id === channelId) as SalesChannel);
  }
  return merPatch<SalesChannel>(`${base(orgId)}/channels/${channelId}`, body);
}

export async function getChannelAvailability(
  orgId: string,
  channelId: string
): Promise<ChannelAvailability[]> {
  if (USE_MOCK) {
    return mockDelay([
      { sku: "IP15-128-BLK", onHand: 42, available: 37, buffer: 2, channelAvailable: 35 },
      { sku: "SS-S24-256-WHT", onHand: 8, available: 8, buffer: 2, channelAvailable: 6 },
    ]);
  }
  const data: any = await merGet<any>(
    `${base(orgId)}/channels/${channelId}/availability`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Channel orders ─────────────────────────────────────────────────────────
export async function listChannelOrders(
  orgId: string,
  filter: { channelId?: string; customerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ImportedOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOrders.filter(
          o =>
            (!filter.channelId || o.channelId === filter.channelId) &&
            (!filter.customerId || o.customerId === filter.customerId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<ImportedOrder>(`${base(orgId)}/orders`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getChannelOrder(
  orgId: string,
  orderId: string
): Promise<ImportedOrder> {
  if (USE_MOCK) {
    return mockDelay(mockOrders.find(o => o.id === orderId) as ImportedOrder);
  }
  return merGet<ImportedOrder>(`${base(orgId)}/orders/${orderId}`);
}

// ── Pre-orders & click & collect ───────────────────────────────────────────
export async function listPreOrders(
  orgId: string,
  filter: { customerId?: string; channelId?: string; status?: PreOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PreOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockPreOrders.filter(
          p =>
            (!filter.customerId || p.customerId === filter.customerId) &&
            (!filter.channelId || p.channelId === filter.channelId) &&
            (!filter.status || p.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PreOrder>(`${base(orgId)}/pre-orders`, {
    ...filter,
    page,
    pageSize,
  });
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
  if (USE_MOCK) {
    const preOrder: PreOrder = {
      id: `66666666-6666-4666-8666-${String(mockPreOrders.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      warehouseId: body.warehouseId || "11111111-1111-4111-8111-111111111111",
      depositAmount: 0,
      fulfillment: "delivery",
      status: "pending",
      holdUntil: Date.now() + (body.holdDays ?? 3) * 86400000,
      pickupCode: `PU-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockPreOrders = [preOrder, ...mockPreOrders];
    return mockDelay(preOrder);
  }
  return merPost<PreOrder>(`${base(orgId)}/pre-orders`, body);
}

export async function reservePreOrder(
  orgId: string,
  preOrderId: string
): Promise<PreOrder> {
  if (USE_MOCK) {
    mockPreOrders = mockPreOrders.map(p =>
      p.id === preOrderId
        ? { ...p, status: "reserved" as PreOrderStatus, reservedAt: Date.now(), updatedAt: Date.now() }
        : p
    );
    return mockDelay(mockPreOrders.find(p => p.id === preOrderId) as PreOrder);
  }
  return merPost<PreOrder>(`${base(orgId)}/pre-orders/${preOrderId}/reserve`, {});
}

export async function cancelPreOrder(
  orgId: string,
  preOrderId: string
): Promise<PreOrder> {
  if (USE_MOCK) {
    mockPreOrders = mockPreOrders.map(p =>
      p.id === preOrderId
        ? { ...p, status: "cancelled" as PreOrderStatus, cancelledAt: Date.now(), updatedAt: Date.now() }
        : p
    );
    return mockDelay(mockPreOrders.find(p => p.id === preOrderId) as PreOrder);
  }
  return merPost<PreOrder>(`${base(orgId)}/pre-orders/${preOrderId}/cancel`, {});
}

export async function confirmPickup(
  orgId: string,
  preOrderId: string,
  pickupCode: string
): Promise<PreOrder> {
  if (USE_MOCK) {
    mockPreOrders = mockPreOrders.map(p =>
      p.id === preOrderId
        ? { ...p, status: "picked-up" as PreOrderStatus, pickedUpAt: Date.now(), updatedAt: Date.now() }
        : p
    );
    return mockDelay(mockPreOrders.find(p => p.id === preOrderId) as PreOrder);
  }
  return merPost<PreOrder>(`${base(orgId)}/pre-orders/${preOrderId}/pickup`, {
    pickupCode,
  });
}

export async function expireOverduePreOrders(
  orgId: string
): Promise<PreOrder[]> {
  if (USE_MOCK) return mockDelay([]);
  const data: any = await merPost<any>(`${base(orgId)}/pre-orders/expire-overdue`, {});
  return Array.isArray(data) ? data : (data?.items ?? data?.expired ?? []);
}

// ── Channel prices & price sync (OMNI-PRICE-01) ────────────────────────────
export async function listChannelPrices(
  orgId: string,
  channelId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ChannelPrice>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(mockPrices.filter(p => p.channelId === channelId), page, pageSize)
    );
  }
  return pageOf<ChannelPrice>(`${base(orgId)}/channels/${channelId}/prices`, {
    page,
    pageSize,
  });
}

export async function setChannelPrice(
  orgId: string,
  channelId: string,
  body: { sku: string; price: number }
): Promise<ChannelPrice> {
  if (USE_MOCK) {
    const existing = mockPrices.find(
      p => p.channelId === channelId && p.sku === body.sku
    );
    const record: ChannelPrice = existing
      ? { ...existing, price: body.price, updatedAt: Date.now() }
      : {
          id: `cp-${Date.now()}`,
          tenantId: "mock",
          channelId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          ...body,
        };
    mockPrices = existing
      ? mockPrices.map(p => (p.id === existing.id ? record : p))
      : [record, ...mockPrices];
    mockChangeLog = [
      {
        id: `pcl-${Date.now()}`,
        tenantId: "mock",
        channelId,
        sku: body.sku,
        oldPrice: existing?.price,
        newPrice: body.price,
        source: "manual",
        correlationId: `mock-corr-${Date.now()}`,
        createdAt: Date.now(),
      },
      ...mockChangeLog,
    ];
    return mockDelay(record);
  }
  return merPost<ChannelPrice>(`${base(orgId)}/channels/${channelId}/prices`, body);
}

export async function getPriceSyncPolicy(
  orgId: string
): Promise<PriceSyncPolicy> {
  if (USE_MOCK) return mockDelay({ ...mockPolicy });
  return merGet<PriceSyncPolicy>(`${base(orgId)}/price-sync/policy`);
}

export async function setPriceSyncPolicy(
  orgId: string,
  policy: PriceSyncPolicy
): Promise<PriceSyncPolicy> {
  if (USE_MOCK) {
    mockPolicy = { ...policy };
    return mockDelay({ ...mockPolicy });
  }
  return merPost<PriceSyncPolicy>(`${base(orgId)}/price-sync/policy`, policy);
}

export async function getPriceDrift(
  orgId: string,
  channelId?: string
): Promise<PriceDriftEntry[]> {
  if (USE_MOCK) {
    return mockDelay([
      { channelId: mockChannels[0].id, sku: "IP15-128-BLK", channelPrice: 20490000, masterPrice: 19990000, driftPercent: 2.5, status: "drifted" as const },
      { channelId: mockChannels[1].id, sku: "IP15-128-BLK", channelPrice: 19990000, masterPrice: 19990000, driftPercent: 0, status: "in-sync" as const },
    ]);
  }
  const data: any = await merGet<any>(`${base(orgId)}/price-sync/drift`, {
    params: channelId ? { channelId } : {},
  });
  return Array.isArray(data) ? data : (data?.entries ?? data?.items ?? []);
}

export async function runPriceSync(
  orgId: string,
  body: { channelId?: string; policy?: PriceSyncPolicy } = {}
): Promise<PriceSyncRun> {
  if (USE_MOCK) {
    return mockDelay({
      id: `run-${Date.now()}`,
      tenantId: "mock",
      policy: body.policy ?? { ...mockPolicy },
      channelId: body.channelId,
      checked: 2,
      drifted: 1,
      corrected: mockPolicy.mode === "apply-master" ? 1 : 0,
      entries: [
        { channelId: mockChannels[0].id, sku: "IP15-128-BLK", channelPrice: 20490000, masterPrice: 19990000, driftPercent: 2.5, status: mockPolicy.mode === "apply-master" ? "corrected" : "drifted" },
        { channelId: mockChannels[1].id, sku: "IP15-128-BLK", channelPrice: 19990000, masterPrice: 19990000, driftPercent: 0, status: "in-sync" },
      ],
      correlationId: `mock-corr-${Date.now()}`,
      createdAt: Date.now(),
    });
  }
  return merPost<PriceSyncRun>(`${base(orgId)}/price-sync/run`, body);
}

export async function listPriceChangeLog(
  orgId: string,
  filter: { channelId?: string; sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PriceChangeLogEntry>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockChangeLog.filter(
          e =>
            (!filter.channelId || e.channelId === filter.channelId) &&
            (!filter.sku || e.sku.includes(filter.sku))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PriceChangeLogEntry>(`${base(orgId)}/price-sync/change-log`, {
    ...filter,
    page,
    pageSize,
  });
}
