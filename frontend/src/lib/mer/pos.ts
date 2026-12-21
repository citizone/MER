import { merGet, merPost, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// pos-sales API surface (frontend Phase 2 — Sales core wave).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/sales/modules/pos-sales/domain/
// order.ts): money is integer VND; an order's totals are computed once
// by the checkout pipeline and only READ here. The admin does not run
// checkout (that is the POS terminal surface) — the orders screens are
// list / detail / receipt / customer-display state. Shift open/close,
// returns listing, buy-backs and build orders are the management
// surfaces this module exposes to the admin.
//
// ─────────────────────────────────────────────────────────────────────────────

export type PaymentMethod = "cash" | "bank-transfer" | "card";
export type ShiftStatus = "open" | "closed";
export type OrderStatus = "completed" | "partially-returned" | "returned";
export type OrderLineType = "goods" | "agency-collection" | "digital-service";
export type BuildOrderStatus = "reserved" | "completed" | "cancelled";

export interface Shift {
  id: string;
  tenantId: string;
  cashierId: string;
  employeeId?: string;
  status: ShiftStatus;
  openingCash: number;
  openedAt: number;
  closedAt?: number;
  closingCash?: number;
  expectedCash?: number;
  countedCash?: number;
  cashVariance?: number;
  paymentReconciliation?: {
    method: PaymentMethod;
    orderCount: number;
    gross: number;
    refunds: number;
    net: number;
  }[];
}

export interface OrderLine {
  sku: string;
  name?: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
  lineType?: OrderLineType;
  agencyPartnerId?: string;
  externalReference?: string;
  comboComponents?: { sku: string; quantity: number }[];
  comboVersion?: number;
}

export interface PosOrder {
  id: string;
  /** Human-readable order code (DH-000123); UUID stays in detail/tooltip. */
  code?: string;
  tenantId: string;
  shiftId: string;
  customerId: string;
  warehouseId: string;
  lines: OrderLine[];
  subtotal: number;
  discountTotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
  salespersonId?: string;
  installmentContractId?: string;
  pointsSpent?: number;
  pointsDiscount?: number;
  tierDiscount?: number;
  tierApplied?: string;
}

export interface PosReturn {
  id: string;
  tenantId: string;
  orderId: string;
  lines: { sku: string; quantity: number }[];
  refundSubtotal: number;
  vatRefund: number;
  refundTotal: number;
  reason: string;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
}

export interface PosExchange {
  id: string;
  tenantId: string;
  orderId: string;
  category?: string;
  policyWindowDays: number;
  returnedLines: { sku: string; quantity: number }[];
  newLines: OrderLine[];
  returnedSubtotal: number;
  returnedVat: number;
  returnedTotal: number;
  newSubtotal: number;
  newVat: number;
  newTotal: number;
  priceDifference: number;
  settlement: "customer-pays" | "refund-due" | "even";
  reason: string;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
}

export interface OrderReceipt {
  order: PosOrder;
  shift: Shift;
  returns: PosReturn[];
}

export interface OrderDisplayState {
  orderId: string;
  status: OrderStatus;
  lines: OrderLine[];
  subtotal: number;
  discountTotal: number;
  vatAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  pointsSpent?: number;
  pointsDiscount?: number;
  tierDiscount?: number;
  updatedAt: number;
}

export interface UpsellSuggestion {
  productId: string;
  sku: string;
  name: string;
  reason: "same-category" | "same-brand" | "same-category-and-brand";
  available?: number;
}

export interface PosBuyBack {
  id: string;
  tenantId: string;
  orderId?: string;
  tradeInValuationId?: string;
  customerId?: string;
  warehouseId: string;
  sku: string;
  quantity: number;
  amount: number;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
}

export interface BuildOrderComponent {
  slotKey: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  warrantyMonths?: number;
}

export interface PosBuildOrder {
  id: string;
  tenantId: string;
  buildProductId: string;
  buildProductSku: string;
  buildProductName: string;
  warehouseId: string;
  customerId?: string;
  quantity: number;
  components: BuildOrderComponent[];
  componentsTotal: number;
  assemblyFee: number;
  totalPrice: number;
  status: BuildOrderStatus;
  orderId?: string;
  unitSerial?: string;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/pos`;

export const posOrgId = (): string => getDefaultOrgId();

// List endpoints return the ARCH-03 PaginatedResult as the data payload
// ({ items, page, pageSize, total, totalPages }); normalize defensively
// the same way src/lib/mer/inventory.ts does.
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

// ── Shifts ─────────────────────────────────────────────────────────────────
export async function listShifts(
  orgId: string,
  filter: { cashierId?: string; status?: ShiftStatus; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Shift>> {
  return pageOf<Shift>(merGet<any>(`${base(orgId)}/shifts`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function openShift(
  orgId: string,
  body: { cashierId: string; openingCash: number; employeeId?: string }
): Promise<Shift> {
  return merPost<Shift>(`${base(orgId)}/shifts`, body);
}

export async function closeShift(
  orgId: string,
  shiftId: string,
  body: { closingCash?: number; countedCash?: number } = {}
): Promise<Shift> {
  return merPost<Shift>(`${base(orgId)}/shifts/${encodeURIComponent(shiftId)}/close`, body);
}

// ── Orders (read-only in the admin) ────────────────────────────────────────
export async function listOrders(
  orgId: string,
  filter: {
    shiftId?: string;
    customerId?: string;
    status?: OrderStatus;
    search?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PosOrder>> {
  return pageOf<PosOrder>(merGet<any>(`${base(orgId)}/orders`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function getOrder(
  orgId: string,
  orderId: string
): Promise<PosOrder> {
  return merGet<PosOrder>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}`);
}

export async function getReceipt(
  orgId: string,
  orderId: string
): Promise<OrderReceipt> {
  return merGet<OrderReceipt>(`${base(orgId)}/orders/${encodeURIComponent(orderId)}/receipt`);
}

export async function getDisplayState(
  orgId: string,
  orderId: string
): Promise<OrderDisplayState> {
  return merGet<OrderDisplayState>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/display-state`
  );
}

export async function listOrderReturns(
  orgId: string,
  orderId: string
): Promise<PosReturn[]> {
  const data: any = await merGet<any>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/returns`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listOrderExchanges(
  orgId: string,
  orderId: string
): Promise<PosExchange[]> {
  const data: any = await merGet<any>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/exchanges`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Product tools (upsell + combo availability) ────────────────────────────
export async function getUpsellSuggestions(
  orgId: string,
  productId: string,
  filter: { warehouseId?: string; limit?: number } = {}
): Promise<UpsellSuggestion[]> {
  const data: any = await merGet<any>(
    `${base(orgId)}/products/${encodeURIComponent(productId)}/upsell-suggestions`,
    { params: filter }
  );
  return Array.isArray(data) ? data : (data?.suggestions ?? data?.items ?? []);
}

export interface ComboAvailability {
  productId: string;
  warehouseId: string;
  available: number;
  limitingComponents?: { sku: string; available: number; required: number }[];
  [key: string]: unknown;
}

export async function getComboAvailability(
  orgId: string,
  productId: string,
  warehouseId: string
): Promise<ComboAvailability> {
  const data: any = await merGet<any>(
    `${base(orgId)}/products/${encodeURIComponent(productId)}/combo-availability`,
    { params: { warehouseId } }
  );
  return { ...data, available: data?.available ?? data?.combosAvailable ?? 0 };
}

// ── Buy-backs ──────────────────────────────────────────────────────────────
export async function listBuyBacks(
  orgId: string,
  filter: { customerId?: string; orderId?: string; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PosBuyBack>> {
  return pageOf<PosBuyBack>(merGet<any>(`${base(orgId)}/buy-backs`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function createBuyBack(
  orgId: string,
  body: {
    warehouseId: string;
    sku: string;
    quantity: number;
    amount: number;
    customerId?: string;
    orderId?: string;
    tradeInValuationId?: string;
  }
): Promise<PosBuyBack> {
  return merPost<PosBuyBack>(`${base(orgId)}/buy-backs`, body);
}

// ── Build orders (GAP-16) ──────────────────────────────────────────────────
export async function listBuildOrders(
  orgId: string,
  filter: {
    status?: BuildOrderStatus;
    customerId?: string;
    search?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PosBuildOrder>> {
  return pageOf<PosBuildOrder>(merGet<any>(`${base(orgId)}/build-orders`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function getBuildOrder(
  orgId: string,
  buildOrderId: string
): Promise<PosBuildOrder> {
  return merGet<PosBuildOrder>(`${base(orgId)}/build-orders/${encodeURIComponent(buildOrderId)}`);
}

export async function cancelBuildOrder(
  orgId: string,
  buildOrderId: string
): Promise<PosBuildOrder> {
  return merPost<PosBuildOrder>(
    `${base(orgId)}/build-orders/${encodeURIComponent(buildOrderId)}/cancel`,
    {}
  );
}

// ── Admin mutations wired in sprint 2 (checkout / return / exchange /
// build-order lifecycle). All go through the same transactional
// backend pipeline as the POS terminal. ────────────────────────────────
export interface CheckoutLineInput {
  sku: string;
  name?: string;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
}

export async function checkoutOrder(
  orgId: string,
  body: {
    shiftId: string;
    warehouseId: string;
    customerId?: string;
    lines: CheckoutLineInput[];
    paymentMethod: PaymentMethod;
    vatRate?: number;
  }
): Promise<PosOrder> {
  const data: any = await merPost<any>(`${base(orgId)}/orders`, body);
  return (data?.order ?? data) as PosOrder;
}

export async function getShift(orgId: string, shiftId: string): Promise<Shift> {
  return merGet<Shift>(`${base(orgId)}/shifts/${encodeURIComponent(shiftId)}`);
}

export async function createReturn(
  orgId: string,
  orderId: string,
  body: { lines: { sku: string; quantity: number }[]; reason: string }
): Promise<PosReturn> {
  const data: any = await merPost<any>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/returns`,
    body
  );
  return (data?.return ?? data?.record ?? data) as PosReturn;
}

export async function createExchange(
  orgId: string,
  orderId: string,
  body: {
    returnedLines: { sku: string; quantity: number }[];
    newLines: CheckoutLineInput[];
    reason: string;
  }
): Promise<PosExchange> {
  return merPost<PosExchange>(
    `${base(orgId)}/orders/${encodeURIComponent(orderId)}/exchanges`,
    body
  );
}

export async function createBuildOrder(
  orgId: string,
  body: {
    buildProductId: string;
    selections: { slotKey: string; sku: string }[];
    warehouseId: string;
    customerId?: string;
    quantity?: number;
  }
): Promise<PosBuildOrder> {
  return merPost<PosBuildOrder>(`${base(orgId)}/build-orders`, body);
}

export async function completeBuildOrder(
  orgId: string,
  buildOrderId: string,
  body: {
    shiftId: string;
    paymentMethod: PaymentMethod;
    vatRate?: number;
    unitSerial?: string;
  }
): Promise<PosBuildOrder> {
  const data: any = await merPost<any>(
    `${base(orgId)}/build-orders/${encodeURIComponent(buildOrderId)}/complete`,
    body
  );
  return (data?.buildOrder ?? data) as PosBuildOrder;
}
