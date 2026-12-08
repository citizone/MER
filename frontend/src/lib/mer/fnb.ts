import {
  merGet,
  merPost,
  merPut,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// fnb-kitchen API surface (frontend Phase 5 — Industry, FE-13 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/industry/modules/fnb-kitchen/
// domain/fnb-kitchen.ts): dining areas hold tables; opening an order
// on a table occupies it, delegates the sale to POS (COGS + revenue
// post exactly once there) and fans one kitchen ticket per dish out
// to the kitchen; the kitchen works tickets queued → cooking → served,
// and closing the order frees the table. Recipes (BOM per dish) drive
// the theoretical ingredient usage the warehouse compares against.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export interface DiningArea {
  id: string;
  tenantId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export type DiningTableStatus = "free" | "occupied" | "reserved";

export interface DiningTable {
  id: string;
  tenantId: string;
  areaId: string;
  code: string;
  seats: number;
  status: DiningTableStatus;
  currentOrderId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface RecipeIngredient {
  sku: string;
  quantity: number;
}

export interface Recipe {
  tenantId: string;
  dishSku: string;
  ingredients: RecipeIngredient[];
  updatedAt: number;
}

export type FnbOrderStatus = "open" | "closed";

export interface FnbOrder {
  id: string;
  tenantId: string;
  tableId: string;
  posOrderId: string;
  warehouseId: string;
  customerId: string;
  total: number;
  status: FnbOrderStatus;
  ticketIds: string[];
  closedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type KitchenTicketStatus = "queued" | "cooking" | "served" | "cancelled";

export interface KitchenTicketLine {
  dishSku: string;
  quantity: number;
}

export interface KitchenTicket {
  id: string;
  tenantId: string;
  number: string;
  orderId: string;
  posOrderId: string;
  tableId: string;
  warehouseId: string;
  lines: KitchenTicketLine[];
  status: KitchenTicketStatus;
  servedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface OrderLineInput {
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface OpenOrderBody {
  tableId: string;
  shiftId: string;
  warehouseId: string;
  customerId?: string;
  lines: OrderLineInput[];
  paymentMethod: string;
  vatRate?: number;
}

const base = (orgId: string) => `/orgs/${orgId}/fnb`;

export const fnbOrgId = (): string => getDefaultOrgId();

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
const AREA1 = "a1111111-1111-4111-8111-111111111111";
const AREA2 = "a2222222-2222-4222-8222-222222222222";
const TBL1 = "t1111111-1111-4111-8111-111111111111";
const TBL2 = "t2222222-2222-4222-8222-222222222222";
const ORD1 = "f1111111-1111-4111-8111-111111111111";
const TKT1 = "k1111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockAreas: DiningArea[] = [
  { id: AREA1, tenantId: "mock", name: "Tầng 1 — trong nhà", createdAt: T0, updatedAt: T0 },
  { id: AREA2, tenantId: "mock", name: "Sân vườn", createdAt: T0, updatedAt: T0 },
];

let mockTables: DiningTable[] = [
  {
    id: TBL1,
    tenantId: "mock",
    areaId: AREA1,
    code: "T01",
    seats: 4,
    status: "occupied",
    currentOrderId: ORD1,
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: TBL2,
    tenantId: "mock",
    areaId: AREA2,
    code: "V01",
    seats: 6,
    status: "free",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockRecipes: Recipe[] = [
  {
    tenantId: "mock",
    dishSku: "PHO-BO",
    ingredients: [
      { sku: "BEEF-RAW", quantity: 0.15 },
      { sku: "PHO-NOODLE", quantity: 0.2 },
    ],
    updatedAt: T0,
  },
  {
    tenantId: "mock",
    dishSku: "COM-GA",
    ingredients: [
      { sku: "CHICKEN-RAW", quantity: 0.25 },
      { sku: "RICE", quantity: 0.18 },
    ],
    updatedAt: T0,
  },
];

let mockOrders: FnbOrder[] = [
  {
    id: ORD1,
    tenantId: "mock",
    tableId: TBL1,
    posOrderId: "p1111111-1111-4111-8111-111111111111",
    warehouseId: "w1111111-1111-4111-8111-111111111111",
    customerId: "c1111111-1111-4111-8111-111111111111",
    total: 235000,
    status: "open",
    ticketIds: [TKT1],
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockTickets: KitchenTicket[] = [
  {
    id: TKT1,
    tenantId: "mock",
    number: "KT-0001",
    orderId: ORD1,
    posOrderId: "p1111111-1111-4111-8111-111111111111",
    tableId: TBL1,
    warehouseId: "w1111111-1111-4111-8111-111111111111",
    lines: [
      { dishSku: "PHO-BO", quantity: 2 },
      { dishSku: "COM-GA", quantity: 1 },
    ],
    status: "cooking",
    createdAt: T0,
    updatedAt: T0,
  },
];

// ── Areas (configuration) ──────────────────────────────────────────────────
export async function listAreas(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<DiningArea>> {
  if (USE_MOCK) return mockDelay(mockPage(mockAreas, page, pageSize));
  return pageOf<DiningArea>(`${base(orgId)}/areas`, { page, pageSize });
}

export async function createArea(orgId: string, name: string): Promise<DiningArea> {
  if (USE_MOCK) {
    const area: DiningArea = {
      id: `a0000000-0000-4000-8000-${String(mockAreas.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockAreas = [...mockAreas, area];
    return mockDelay(area);
  }
  return merPost<DiningArea>(`${base(orgId)}/areas`, { name });
}

// ── Tables (configuration) ─────────────────────────────────────────────────
export async function listTables(
  orgId: string,
  filter: { areaId?: string; status?: DiningTableStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DiningTable>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockTables.filter(
          t =>
            (!filter.areaId || t.areaId === filter.areaId) &&
            (!filter.status || t.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<DiningTable>(`${base(orgId)}/tables`, { ...filter, page, pageSize });
}

export async function createTable(
  orgId: string,
  body: { areaId: string; code: string; seats: number }
): Promise<DiningTable> {
  if (USE_MOCK) {
    const table: DiningTable = {
      id: `t0000000-0000-4000-8000-${String(mockTables.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      areaId: body.areaId,
      code: body.code,
      seats: body.seats,
      status: "free",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockTables = [...mockTables, table];
    return mockDelay(table);
  }
  return merPost<DiningTable>(`${base(orgId)}/tables`, body);
}

export async function closeTable(orgId: string, tableId: string): Promise<DiningTable> {
  if (USE_MOCK) {
    mockTables = mockTables.map(t =>
      t.id === tableId
        ? { ...t, status: "free" as const, currentOrderId: undefined, updatedAt: Date.now() }
        : t
    );
    mockOrders = mockOrders.map(o =>
      o.tableId === tableId && o.status === "open"
        ? { ...o, status: "closed" as const, closedAt: Date.now(), updatedAt: Date.now() }
        : o
    );
    return mockDelay(mockTables.find(t => t.id === tableId) as DiningTable);
  }
  return merPost<DiningTable>(`${base(orgId)}/tables/${tableId}/close`, {});
}

// ── Recipes (settings) ─────────────────────────────────────────────────────
export async function listRecipes(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<Recipe>> {
  if (USE_MOCK) return mockDelay(mockPage(mockRecipes, page, pageSize));
  return pageOf<Recipe>(`${base(orgId)}/recipes`, { page, pageSize });
}

export async function upsertRecipe(
  orgId: string,
  dishSku: string,
  ingredients: RecipeIngredient[]
): Promise<Recipe> {
  if (USE_MOCK) {
    const recipe: Recipe = { tenantId: "mock", dishSku, ingredients, updatedAt: Date.now() };
    mockRecipes = [
      ...mockRecipes.filter(r => r.dishSku !== dishSku),
      recipe,
    ];
    return mockDelay(recipe);
  }
  return merPut<Recipe>(`${base(orgId)}/recipes`, { dishSku, ingredients });
}

// ── Orders ─────────────────────────────────────────────────────────────────
export async function listOrders(
  orgId: string,
  filter: { tableId?: string; status?: FnbOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FnbOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOrders.filter(
          o =>
            (!filter.tableId || o.tableId === filter.tableId) &&
            (!filter.status || o.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<FnbOrder>(`${base(orgId)}/orders`, { ...filter, page, pageSize });
}

export async function openOrder(orgId: string, body: OpenOrderBody): Promise<FnbOrder> {
  if (USE_MOCK) {
    const total = body.lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
    const ticketId = `k0000000-0000-4000-8000-${String(mockTickets.length + 1).padStart(12, "0")}`;
    const order: FnbOrder = {
      id: `f0000000-0000-4000-8000-${String(mockOrders.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      tableId: body.tableId,
      posOrderId: "p0000000-0000-4000-8000-000000000001",
      warehouseId: body.warehouseId,
      customerId: body.customerId ?? "",
      total,
      status: "open",
      ticketIds: [ticketId],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockOrders = [...mockOrders, order];
    mockTables = mockTables.map(t =>
      t.id === body.tableId
        ? { ...t, status: "occupied" as const, currentOrderId: order.id, updatedAt: Date.now() }
        : t
    );
    mockTickets = [
      ...mockTickets,
      {
        id: ticketId,
        tenantId: "mock",
        number: `KT-${String(mockTickets.length + 1).padStart(4, "0")}`,
        orderId: order.id,
        posOrderId: order.posOrderId,
        tableId: body.tableId,
        warehouseId: body.warehouseId,
        lines: body.lines.map(l => ({ dishSku: l.sku, quantity: l.quantity })),
        status: "queued",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ];
    return mockDelay(order);
  }
  return merPost<FnbOrder>(`${base(orgId)}/orders`, body);
}

// ── Kitchen tickets ────────────────────────────────────────────────────────
export async function listTickets(
  orgId: string,
  filter: { tableId?: string; orderId?: string; status?: KitchenTicketStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<KitchenTicket>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockTickets.filter(
          t =>
            (!filter.tableId || t.tableId === filter.tableId) &&
            (!filter.orderId || t.orderId === filter.orderId) &&
            (!filter.status || t.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<KitchenTicket>(`${base(orgId)}/tickets`, { ...filter, page, pageSize });
}

async function ticketAction(
  orgId: string,
  ticketId: string,
  action: "start" | "complete" | "cancel",
  next: KitchenTicketStatus
): Promise<KitchenTicket> {
  if (USE_MOCK) {
    mockTickets = mockTickets.map(t =>
      t.id === ticketId
        ? {
            ...t,
            status: next,
            servedAt: next === "served" ? Date.now() : t.servedAt,
            updatedAt: Date.now(),
          }
        : t
    );
    return mockDelay(mockTickets.find(t => t.id === ticketId) as KitchenTicket);
  }
  return merPost<KitchenTicket>(`${base(orgId)}/tickets/${ticketId}/${action}`, {});
}

export const startTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "start", "cooking");
export const completeTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "complete", "served");
export const cancelTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "cancel", "cancelled");
