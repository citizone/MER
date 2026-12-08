import { merGet, merPost, merPut, USE_MOCK } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// catalog-inventory API surface (reference module for the frontend waves).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/.../catalog-inventory/domain/inventory.ts):
// stock is an append-only movement ledger; balances are folds over it.
//
// Mock fallback follows the foundation convention: when
// NEXT_PUBLIC_USE_MOCK=true the functions below serve deterministic local
// fixtures (and mutate them in-memory for writes) so screens can be built
// and reviewed without a running API. With USE_MOCK=false every call goes
// to the real ARCH-03 endpoints through merApi.
// ─────────────────────────────────────────────────────────────────────────────

export interface Warehouse {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type StockMovementType =
  | "receipt"
  | "issue"
  | "adjustment"
  | "transfer-out"
  | "transfer-in"
  | "return"
  | "reserve"
  | "release";

export interface StockMovement {
  id: string;
  tenantId: string;
  warehouseId: string;
  sku: string;
  type: StockMovementType;
  quantityDelta: number;
  reservedDelta: number;
  referenceType?: string;
  referenceId?: string;
  reason?: string;
  actorId?: string;
  correlationId?: string;
  createdAt: number;
}

export interface StockBalance {
  tenantId: string;
  warehouseId: string;
  sku: string;
  onHand: number;
  reserved: number;
  available: number;
  lowStockThreshold?: number;
}

export interface ConditionStockRow extends StockBalance {
  condition: "new" | "used";
  grading?: string;
}

export interface ConditionStockReport {
  rows: ConditionStockRow[];
  totals: Record<
    "new" | "used",
    { onHand: number; reserved: number; available: number }
  >;
}

export interface MovementBody {
  warehouseId: string;
  sku: string;
  quantity: number;
  referenceType?: string;
  referenceId?: string;
  reason?: string;
}

const base = (orgId: string) => `/orgs/${orgId}/inventory`;

export const inventoryOrgId = (): string => getDefaultOrgId();

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const MOCK_WAREHOUSES: Warehouse[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    code: "KHO-HCM-01",
    name: "Kho tổng TP.HCM",
    active: true,
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    code: "KHO-HN-01",
    name: "Kho Hà Nội",
    active: true,
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockBalances: StockBalance[] = [
  { tenantId: "mock", warehouseId: MOCK_WAREHOUSES[0].id, sku: "IP15-128-BLK", onHand: 42, reserved: 5, available: 37, lowStockThreshold: 10 },
  { tenantId: "mock", warehouseId: MOCK_WAREHOUSES[0].id, sku: "SS-S24-256-WHT", onHand: 8, reserved: 0, available: 8, lowStockThreshold: 10 },
  { tenantId: "mock", warehouseId: MOCK_WAREHOUSES[0].id, sku: "USED-IP13-128-BLU", onHand: 3, reserved: 1, available: 2 },
  { tenantId: "mock", warehouseId: MOCK_WAREHOUSES[1].id, sku: "IP15-128-BLK", onHand: 15, reserved: 2, available: 13, lowStockThreshold: 10 },
];

let mockMovements: StockMovement[] = [
  { id: "m-3", tenantId: "mock", warehouseId: MOCK_WAREHOUSES[0].id, sku: "IP15-128-BLK", type: "reserve", quantityDelta: 0, reservedDelta: 5, referenceType: "order", referenceId: "ORD-100231", createdAt: 1733460000000 },
  { id: "m-2", tenantId: "mock", warehouseId: MOCK_WAREHOUSES[0].id, sku: "SS-S24-256-WHT", type: "issue", quantityDelta: -2, reservedDelta: 0, referenceType: "order", referenceId: "ORD-100228", createdAt: 1733450000000 },
  { id: "m-1", tenantId: "mock", warehouseId: MOCK_WAREHOUSES[0].id, sku: "IP15-128-BLK", type: "receipt", quantityDelta: 50, reservedDelta: 0, referenceType: "goods-receipt", referenceId: "GRN-0091", createdAt: 1733440000000 },
];

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

// ── Warehouses ─────────────────────────────────────────────────────────────
export async function listWarehouses(orgId: string): Promise<Warehouse[]> {
  if (USE_MOCK) return mockDelay([...MOCK_WAREHOUSES]);
  return merGet<Warehouse[]>(`${base(orgId)}/warehouses`);
}

export async function createWarehouse(
  orgId: string,
  body: { code: string; name: string }
): Promise<Warehouse> {
  if (USE_MOCK) {
    const wh: Warehouse = {
      id: `33333333-3333-4333-8333-${String(MOCK_WAREHOUSES.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    MOCK_WAREHOUSES.push(wh);
    return mockDelay(wh);
  }
  return merPost<Warehouse>(`${base(orgId)}/warehouses`, body);
}

// ── Balances ───────────────────────────────────────────────────────────────
export async function listBalances(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {}
): Promise<StockBalance[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockBalances.filter(
        b =>
          (!filter.warehouseId || b.warehouseId === filter.warehouseId) &&
          (!filter.sku || b.sku.includes(filter.sku))
      )
    );
  }
  const data: any = await merGet<any>(`${base(orgId)}/balances`, {
    params: { ...filter, page: 1, pageSize: 100 },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listBalancesByCondition(
  orgId: string,
  warehouseId?: string
): Promise<ConditionStockReport> {
  if (USE_MOCK) {
    const rows: ConditionStockRow[] = mockBalances
      .filter(b => !warehouseId || b.warehouseId === warehouseId)
      .map(b => ({
        ...b,
        condition: b.sku.startsWith("USED-") ? "used" : "new",
        grading: b.sku.startsWith("USED-") ? "B" : undefined,
      }));
    const totals = {
      new: { onHand: 0, reserved: 0, available: 0 },
      used: { onHand: 0, reserved: 0, available: 0 },
    };
    for (const r of rows) {
      totals[r.condition].onHand += r.onHand;
      totals[r.condition].reserved += r.reserved;
      totals[r.condition].available += r.available;
    }
    return mockDelay({ rows, totals });
  }
  return merGet<ConditionStockReport>(`${base(orgId)}/balances/by-condition`, {
    params: warehouseId ? { warehouseId } : {},
  });
}

// ── Movements (the module's log / tracking surface) ───────────────────────
export async function listMovements(
  orgId: string,
  filter: { warehouseId?: string; sku?: string; referenceId?: string } = {}
): Promise<StockMovement[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockMovements.filter(
        m =>
          (!filter.warehouseId || m.warehouseId === filter.warehouseId) &&
          (!filter.sku || m.sku.includes(filter.sku)) &&
          (!filter.referenceId || m.referenceId === filter.referenceId)
      )
    );
  }
  const data: any = await merGet<any>(`${base(orgId)}/movements`, {
    params: { ...filter, page: 1, pageSize: 100 },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Stock-changing operations ──────────────────────────────────────────────
function mockMovement(
  type: StockMovementType,
  body: MovementBody,
  quantityDelta: number,
  reservedDelta: number
): StockMovement {
  const mv: StockMovement = {
    id: `m-${Date.now()}`,
    tenantId: "mock",
    warehouseId: body.warehouseId,
    sku: body.sku,
    type,
    quantityDelta,
    reservedDelta,
    referenceType: body.referenceType,
    referenceId: body.referenceId,
    reason: body.reason,
    createdAt: Date.now(),
  };
  mockMovements = [mv, ...mockMovements];
  return mv;
}

export async function receiveStock(orgId: string, body: MovementBody) {
  if (USE_MOCK) return mockDelay(mockMovement("receipt", body, body.quantity, 0));
  return merPost(`${base(orgId)}/receipts`, body);
}

export async function issueStock(orgId: string, body: MovementBody) {
  if (USE_MOCK) return mockDelay(mockMovement("issue", body, -body.quantity, 0));
  return merPost(`${base(orgId)}/issues`, body);
}

export async function adjustStock(
  orgId: string,
  body: MovementBody & { delta: number }
) {
  if (USE_MOCK) return mockDelay(mockMovement("adjustment", body, body.delta, 0));
  return merPost(`${base(orgId)}/adjustments`, body);
}

export async function transferStock(
  orgId: string,
  body: { fromWarehouseId: string; toWarehouseId: string; sku: string; quantity: number }
) {
  if (USE_MOCK) {
    return mockDelay(
      mockMovement(
        "transfer-out",
        { warehouseId: body.fromWarehouseId, sku: body.sku, quantity: body.quantity },
        -body.quantity,
        0
      )
    );
  }
  return merPost(`${base(orgId)}/transfers`, body);
}

export async function reserveStock(orgId: string, body: MovementBody) {
  if (USE_MOCK) return mockDelay(mockMovement("reserve", body, 0, body.quantity));
  return merPost(`${base(orgId)}/reservations`, body);
}

export async function releaseReservation(orgId: string, body: MovementBody) {
  if (USE_MOCK) return mockDelay(mockMovement("release", body, 0, -body.quantity));
  return merPost(`${base(orgId)}/reservations/release`, body);
}

// ── Settings: low-stock thresholds ─────────────────────────────────────────
export async function setThreshold(
  orgId: string,
  body: { warehouseId: string; sku: string; threshold: number }
) {
  if (USE_MOCK) {
    mockBalances = mockBalances.map(b =>
      b.warehouseId === body.warehouseId && b.sku === body.sku
        ? { ...b, lowStockThreshold: body.threshold }
        : b
    );
    return mockDelay({ ...body });
  }
  return merPut(`${base(orgId)}/thresholds`, body);
}
