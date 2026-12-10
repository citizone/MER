import {
  merGet,
  merPost,
  merPut,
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

const AREA1 = "a1111111-1111-4111-8111-111111111111";
const AREA2 = "a2222222-2222-4222-8222-222222222222";
const TBL1 = "t1111111-1111-4111-8111-111111111111";
const TBL2 = "t2222222-2222-4222-8222-222222222222";
const ORD1 = "f1111111-1111-4111-8111-111111111111";
const TKT1 = "k1111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── Areas (configuration) ──────────────────────────────────────────────────
export async function listAreas(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<DiningArea>> {
    return pageOf<DiningArea>(`${base(orgId)}/areas`, { page, pageSize });
}

export async function createArea(orgId: string, name: string): Promise<DiningArea> {
    return merPost<DiningArea>(`${base(orgId)}/areas`, { name });
}

// ── Tables (configuration) ─────────────────────────────────────────────────
export async function listTables(
  orgId: string,
  filter: { areaId?: string; status?: DiningTableStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DiningTable>> {
    return pageOf<DiningTable>(`${base(orgId)}/tables`, { ...filter, page, pageSize });
}

export async function createTable(
  orgId: string,
  body: { areaId: string; code: string; seats: number }
): Promise<DiningTable> {
    return merPost<DiningTable>(`${base(orgId)}/tables`, body);
}

export async function closeTable(orgId: string, tableId: string): Promise<DiningTable> {
    return merPost<DiningTable>(`${base(orgId)}/tables/${tableId}/close`, {});
}

// ── Recipes (settings) ─────────────────────────────────────────────────────
export async function listRecipes(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<Recipe>> {
    return pageOf<Recipe>(`${base(orgId)}/recipes`, { page, pageSize });
}

export async function upsertRecipe(
  orgId: string,
  dishSku: string,
  ingredients: RecipeIngredient[]
): Promise<Recipe> {
    return merPut<Recipe>(`${base(orgId)}/recipes`, { dishSku, ingredients });
}

// ── Orders ─────────────────────────────────────────────────────────────────
export async function listOrders(
  orgId: string,
  filter: { tableId?: string; status?: FnbOrderStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FnbOrder>> {
    return pageOf<FnbOrder>(`${base(orgId)}/orders`, { ...filter, page, pageSize });
}

export async function openOrder(orgId: string, body: OpenOrderBody): Promise<FnbOrder> {
    return merPost<FnbOrder>(`${base(orgId)}/orders`, body);
}

// ── Kitchen tickets ────────────────────────────────────────────────────────
export async function listTickets(
  orgId: string,
  filter: { tableId?: string; orderId?: string; status?: KitchenTicketStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<KitchenTicket>> {
    return pageOf<KitchenTicket>(`${base(orgId)}/tickets`, { ...filter, page, pageSize });
}

async function ticketAction(
  orgId: string,
  ticketId: string,
  action: "start" | "complete" | "cancel",
  next: KitchenTicketStatus
): Promise<KitchenTicket> {
    return merPost<KitchenTicket>(`${base(orgId)}/tickets/${ticketId}/${action}`, {});
}

export const startTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "start", "cooking");
export const completeTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "complete", "served");
export const cancelTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "cancel", "cancelled");
