import { merGet, merPost, merPut, type PageResult } from "./api";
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

function pageResult<T>(
  data: any,
  page: number,
  pageSize: number
): PageResult<T> {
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

// ── Areas (configuration) ──────────────────────────────────────────────────
export async function listAreas(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<DiningArea>> {
  const data: any = await merGet<any>(`${base(orgId)}/areas`, {
    params: { page, pageSize },
  });
  return pageResult<DiningArea>(data, page, pageSize);
}

export async function createArea(
  orgId: string,
  name: string
): Promise<DiningArea> {
  return merPost<DiningArea>(`${base(orgId)}/areas`, { name });
}

// ── Tables (configuration) ─────────────────────────────────────────────────
export async function listTables(
  orgId: string,
  filter: { areaId?: string; status?: DiningTableStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DiningTable>> {
  const data: any = await merGet<any>(`${base(orgId)}/tables`, {
    params: { ...filter, page, pageSize },
  });
  return pageResult<DiningTable>(data, page, pageSize);
}

export async function createTable(
  orgId: string,
  body: { areaId: string; code: string; seats: number }
): Promise<DiningTable> {
  return merPost<DiningTable>(`${base(orgId)}/tables`, body);
}

export async function closeTable(
  orgId: string,
  tableId: string
): Promise<DiningTable> {
  return merPost<DiningTable>(
    `${base(orgId)}/tables/${encodeURIComponent(tableId)}/close`,
    {}
  );
}

// ── Recipes (settings) ─────────────────────────────────────────────────────
export async function listRecipes(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<Recipe>> {
  const data: any = await merGet<any>(`${base(orgId)}/recipes`, {
    params: { page, pageSize },
  });
  return pageResult<Recipe>(data, page, pageSize);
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
  const data: any = await merGet<any>(`${base(orgId)}/orders`, {
    params: { ...filter, page, pageSize },
  });
  return pageResult<FnbOrder>(data, page, pageSize);
}

export async function openOrder(
  orgId: string,
  body: OpenOrderBody
): Promise<FnbOrder> {
  return merPost<FnbOrder>(`${base(orgId)}/orders`, body);
}

// ── Kitchen tickets ────────────────────────────────────────────────────────
export async function listTickets(
  orgId: string,
  filter: {
    tableId?: string;
    orderId?: string;
    status?: KitchenTicketStatus;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<KitchenTicket>> {
  const data: any = await merGet<any>(`${base(orgId)}/tickets`, {
    params: { ...filter, page, pageSize },
  });
  return pageResult<KitchenTicket>(data, page, pageSize);
}

async function ticketAction(
  orgId: string,
  ticketId: string,
  action: "start" | "complete" | "cancel",
  next: KitchenTicketStatus
): Promise<KitchenTicket> {
  return merPost<KitchenTicket>(
    `${base(orgId)}/tickets/${encodeURIComponent(ticketId)}/${encodeURIComponent(action)}`,
    {}
  );
}

export const startTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "start", "cooking");
export const completeTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "complete", "served");
export const cancelTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "cancel", "cancelled");

// ── Cafe operations on normalized Postgres tables (migration 016) ──
// Ingredients, recipes, shifts, cashbook debts and VietQR settings
// live in cafe_* tables; the admin reads/writes them through these
// endpoints instead of any spreadsheet.

export interface CafeIngredient {
  id: string;
  code: string;
  name: string;
  unit: string;
  stock_quantity: string;
  min_stock: string;
  unit_cost_vnd: string;
  supplier_name: string;
  status: string;
}

export interface CafeDebt {
  id: string;
  party_type: "customer" | "supplier";
  party_name: string;
  party_phone: string;
  reference_code: string;
  total_vnd: string;
  paid_vnd: string;
  remaining_vnd: string;
  status: string;
}

export async function listCafeIngredients(
  orgId: string
): Promise<CafeIngredient[]> {
  const data: any = await merGet<any>(`${base(orgId)}/cafe/ingredients`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function upsertCafeIngredient(
  orgId: string,
  body: {
    code: string;
    name: string;
    unit: string;
    stockQuantity?: number;
    minStock?: number;
    unitCostVnd?: number;
    supplierName?: string;
  }
): Promise<CafeIngredient> {
  return merPost<CafeIngredient>(`${base(orgId)}/cafe/ingredients`, body);
}

export async function upsertCafeRecipeLine(
  orgId: string,
  body: {
    dishSku: string;
    dishName?: string;
    ingredientCode: string;
    quantityPerDish: number;
    unit: string;
  }
): Promise<unknown> {
  return merPost(`${base(orgId)}/cafe/recipes`, body);
}

export async function openCafeShift(
  orgId: string,
  body: { code: string; openedBy?: string; openingCashVnd?: number }
): Promise<unknown> {
  return merPost(`${base(orgId)}/cafe/shifts`, body);
}

export async function closeCafeShift(
  orgId: string,
  code: string,
  actualCashVnd: number
): Promise<unknown> {
  return merPost(
    `${base(orgId)}/cafe/shifts/${encodeURIComponent(code)}/close`,
    { actualCashVnd }
  );
}

export async function listCafeDebts(orgId: string): Promise<CafeDebt[]> {
  const data: any = await merGet<any>(`${base(orgId)}/cafe/debts`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function saveCafeBankSettings(
  orgId: string,
  body: { bankBin: string; accountNumber: string; accountName: string }
): Promise<unknown> {
  return merPut(`${base(orgId)}/cafe/bank-settings`, body);
}

export async function cafeVietQrUrl(
  orgId: string,
  amountVnd: number,
  orderCode: string
): Promise<string | null> {
  const data: any = await merGet<any>(`${base(orgId)}/cafe/vietqr`, {
    params: { amountVnd, orderCode },
  });
  return data?.url ?? null;
}

export interface CafeDishCost {
  dish_sku: string;
  dish_name: string;
  ingredient_cost_per_dish_vnd: string;
}

/** Per-dish ingredient cost from cafe_recipes × cafe_ingredients. */
export async function listCafeDishCosts(
  orgId: string
): Promise<CafeDishCost[]> {
  const data: any = await merGet<any>(`${base(orgId)}/cafe/reports/dish-cost`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}
