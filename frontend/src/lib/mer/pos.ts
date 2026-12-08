import { merGet, merPost, USE_MOCK, type PageResult } from "./api";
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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

function mockPage<T>(
  all: T[],
  page = 1,
  pageSize = 20
): PageResult<T> {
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
const MOCK_SHIFT_OPEN: Shift = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  tenantId: "mock",
  cashierId: "thu-ngan-01",
  status: "open",
  openingCash: 2000000,
  openedAt: 1733460000000,
};

const MOCK_SHIFT_CLOSED: Shift = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  tenantId: "mock",
  cashierId: "thu-ngan-02",
  status: "closed",
  openingCash: 2000000,
  openedAt: 1733370000000,
  closedAt: 1733400000000,
  closingCash: 8450000,
  expectedCash: 8400000,
};

let mockShifts: Shift[] = [MOCK_SHIFT_OPEN, MOCK_SHIFT_CLOSED];

const MOCK_ORDER: PosOrder = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  tenantId: "mock",
  shiftId: MOCK_SHIFT_OPEN.id,
  customerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  warehouseId: "11111111-1111-4111-8111-111111111111",
  lines: [
    {
      sku: "IP15-128-BLK",
      name: "iPhone 15 128GB Đen",
      quantity: 1,
      unitPrice: 19990000,
      discountAmount: 0,
      lineTotal: 19990000,
    },
    {
      sku: "OP-LUNG-IP15",
      name: "Ốp lưng iPhone 15",
      quantity: 1,
      unitPrice: 250000,
      discountAmount: 25000,
      lineTotal: 225000,
    },
  ],
  subtotal: 20215000,
  discountTotal: 25000,
  vatRate: 0.1,
  vatAmount: 2021500,
  total: 22236500,
  paymentMethod: "card",
  status: "completed",
  correlationId: "mock-corr-0001",
  createdAt: 1733465000000,
};

const MOCK_ORDER_2: PosOrder = {
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  tenantId: "mock",
  shiftId: MOCK_SHIFT_OPEN.id,
  customerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  warehouseId: "11111111-1111-4111-8111-111111111111",
  lines: [
    {
      sku: "NAP-DT-50000",
      name: "Nạp tiền điện thoại 50.000",
      quantity: 1,
      unitPrice: 50000,
      discountAmount: 0,
      lineTotal: 50000,
      lineType: "agency-collection",
      externalReference: "0901234567",
    },
  ],
  subtotal: 50000,
  discountTotal: 0,
  vatRate: 0,
  vatAmount: 0,
  total: 50000,
  paymentMethod: "cash",
  status: "completed",
  correlationId: "mock-corr-0002",
  createdAt: 1733468000000,
};

let mockOrders: PosOrder[] = [MOCK_ORDER_2, MOCK_ORDER];

let mockBuyBacks: PosBuyBack[] = [
  {
    id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    tenantId: "mock",
    customerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    warehouseId: "11111111-1111-4111-8111-111111111111",
    sku: "USED-IP13-128-BLU",
    quantity: 1,
    amount: 8500000,
    correlationId: "mock-corr-0003",
    createdAt: 1733462000000,
  },
];

let mockBuildOrders: PosBuildOrder[] = [
  {
    id: "12121212-1212-4121-8121-121212121212",
    tenantId: "mock",
    buildProductId: "34343434-3434-4343-8343-343434343434",
    buildProductSku: "PC-BUILD-GAMING-01",
    buildProductName: "PC Gaming lắp ráp 01",
    warehouseId: "11111111-1111-4111-8111-111111111111",
    customerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    quantity: 1,
    components: [
      { slotKey: "cpu", sku: "CPU-I5-13400F", quantity: 1, unitPrice: 5200000, warrantyMonths: 36 },
      { slotKey: "mainboard", sku: "MB-B760M", quantity: 1, unitPrice: 3100000, warrantyMonths: 36 },
      { slotKey: "ram", sku: "RAM-16G-DDR4", quantity: 2, unitPrice: 950000, warrantyMonths: 36 },
    ],
    componentsTotal: 10200000,
    assemblyFee: 500000,
    totalPrice: 10700000,
    status: "reserved",
    correlationId: "mock-corr-0004",
    createdAt: 1733469000000,
    updatedAt: 1733469000000,
  },
];

// ── Shifts ─────────────────────────────────────────────────────────────────
export async function listShifts(
  orgId: string,
  filter: { cashierId?: string; status?: ShiftStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Shift>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockShifts.filter(
          s =>
            (!filter.cashierId || s.cashierId.includes(filter.cashierId)) &&
            (!filter.status || s.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Shift>(`${base(orgId)}/shifts`, { ...filter, page, pageSize });
}

export async function openShift(
  orgId: string,
  body: { cashierId: string; openingCash: number; employeeId?: string }
): Promise<Shift> {
  if (USE_MOCK) {
    const shift: Shift = {
      id: `99999999-9999-4999-8999-${String(mockShifts.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      status: "open",
      openedAt: Date.now(),
      ...body,
    };
    mockShifts = [shift, ...mockShifts];
    return mockDelay(shift);
  }
  return merPost<Shift>(`${base(orgId)}/shifts`, body);
}

export async function closeShift(
  orgId: string,
  shiftId: string,
  body: { closingCash?: number } = {}
): Promise<Shift> {
  if (USE_MOCK) {
    mockShifts = mockShifts.map(s =>
      s.id === shiftId
        ? { ...s, status: "closed", closedAt: Date.now(), closingCash: body.closingCash, expectedCash: s.openingCash }
        : s
    );
    return mockDelay(mockShifts.find(s => s.id === shiftId) as Shift);
  }
  return merPost<Shift>(`${base(orgId)}/shifts/${shiftId}/close`, body);
}

// ── Orders (read-only in the admin) ────────────────────────────────────────
export async function listOrders(
  orgId: string,
  filter: { shiftId?: string; customerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PosOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOrders.filter(
          o =>
            (!filter.shiftId || o.shiftId === filter.shiftId) &&
            (!filter.customerId || o.customerId === filter.customerId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PosOrder>(`${base(orgId)}/orders`, { ...filter, page, pageSize });
}

export async function getOrder(
  orgId: string,
  orderId: string
): Promise<PosOrder> {
  if (USE_MOCK) {
    return mockDelay(mockOrders.find(o => o.id === orderId) as PosOrder);
  }
  return merGet<PosOrder>(`${base(orgId)}/orders/${orderId}`);
}

export async function getReceipt(
  orgId: string,
  orderId: string
): Promise<OrderReceipt> {
  if (USE_MOCK) {
    const order = mockOrders.find(o => o.id === orderId) as PosOrder;
    const shift = mockShifts.find(s => s.id === order.shiftId) as Shift;
    return mockDelay({ order, shift, returns: [] });
  }
  return merGet<OrderReceipt>(`${base(orgId)}/orders/${orderId}/receipt`);
}

export async function getDisplayState(
  orgId: string,
  orderId: string
): Promise<OrderDisplayState> {
  if (USE_MOCK) {
    const o = mockOrders.find(x => x.id === orderId) as PosOrder;
    return mockDelay({
      orderId: o.id,
      status: o.status,
      lines: o.lines,
      subtotal: o.subtotal,
      discountTotal: o.discountTotal,
      vatAmount: o.vatAmount,
      total: o.total,
      paymentMethod: o.paymentMethod,
      updatedAt: o.createdAt,
    });
  }
  return merGet<OrderDisplayState>(
    `${base(orgId)}/orders/${orderId}/display-state`
  );
}

export async function listOrderReturns(
  orgId: string,
  orderId: string
): Promise<PosReturn[]> {
  if (USE_MOCK) return mockDelay([]);
  const data: any = await merGet<any>(`${base(orgId)}/orders/${orderId}/returns`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listOrderExchanges(
  orgId: string,
  orderId: string
): Promise<PosExchange[]> {
  if (USE_MOCK) return mockDelay([]);
  const data: any = await merGet<any>(
    `${base(orgId)}/orders/${orderId}/exchanges`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Product tools (upsell + combo availability) ────────────────────────────
export async function getUpsellSuggestions(
  orgId: string,
  productId: string,
  filter: { warehouseId?: string; limit?: number } = {}
): Promise<UpsellSuggestion[]> {
  if (USE_MOCK) {
    return mockDelay([
      {
        productId: "56565656-5656-4565-8565-565656565656",
        sku: "TAI-NGHE-AIRPODS-PRO",
        name: "Tai nghe AirPods Pro",
        reason: "same-category" as const,
        available: filter.warehouseId ? 12 : undefined,
      },
      {
        productId: "78787878-7878-4787-8787-787878787878",
        sku: "SAC-NHANH-20W",
        name: "Củ sạc nhanh 20W",
        reason: "same-brand" as const,
        available: filter.warehouseId ? 40 : undefined,
      },
    ]);
  }
  const data: any = await merGet<any>(
    `${base(orgId)}/products/${productId}/upsell-suggestions`,
    { params: filter }
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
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
  if (USE_MOCK) {
    return mockDelay({
      productId,
      warehouseId,
      available: 3,
      limitingComponents: [
        { sku: "RAM-16G-DDR4", available: 7, required: 2 },
      ],
    });
  }
  return merGet<ComboAvailability>(
    `${base(orgId)}/products/${productId}/combo-availability`,
    { params: { warehouseId } }
  );
}

// ── Buy-backs ──────────────────────────────────────────────────────────────
export async function listBuyBacks(
  orgId: string,
  filter: { customerId?: string; orderId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PosBuyBack>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockBuyBacks.filter(
          b =>
            (!filter.customerId || b.customerId === filter.customerId) &&
            (!filter.orderId || b.orderId === filter.orderId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PosBuyBack>(`${base(orgId)}/buy-backs`, {
    ...filter,
    page,
    pageSize,
  });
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
  if (USE_MOCK) {
    const record: PosBuyBack = {
      id: `abababab-abab-4aba-8aba-${String(mockBuyBacks.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      correlationId: `mock-corr-${Date.now()}`,
      createdAt: Date.now(),
      ...body,
    };
    mockBuyBacks = [record, ...mockBuyBacks];
    return mockDelay(record);
  }
  return merPost<PosBuyBack>(`${base(orgId)}/buy-backs`, body);
}

// ── Build orders (GAP-16) ──────────────────────────────────────────────────
export async function listBuildOrders(
  orgId: string,
  filter: { status?: BuildOrderStatus; customerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PosBuildOrder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockBuildOrders.filter(
          b =>
            (!filter.status || b.status === filter.status) &&
            (!filter.customerId || b.customerId === filter.customerId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PosBuildOrder>(`${base(orgId)}/build-orders`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getBuildOrder(
  orgId: string,
  buildOrderId: string
): Promise<PosBuildOrder> {
  if (USE_MOCK) {
    return mockDelay(
      mockBuildOrders.find(b => b.id === buildOrderId) as PosBuildOrder
    );
  }
  return merGet<PosBuildOrder>(`${base(orgId)}/build-orders/${buildOrderId}`);
}

export async function cancelBuildOrder(
  orgId: string,
  buildOrderId: string
): Promise<PosBuildOrder> {
  if (USE_MOCK) {
    mockBuildOrders = mockBuildOrders.map(b =>
      b.id === buildOrderId
        ? { ...b, status: "cancelled" as BuildOrderStatus, updatedAt: Date.now() }
        : b
    );
    return mockDelay(mockBuildOrders.find(b => b.id === buildOrderId) as PosBuildOrder);
  }
  return merPost<PosBuildOrder>(
    `${base(orgId)}/build-orders/${buildOrderId}/cancel`,
    {}
  );
}
