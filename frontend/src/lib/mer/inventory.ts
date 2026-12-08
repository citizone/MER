import { merDelete, merGet, merPatch, merPost, merPut, USE_MOCK } from "./api";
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

// ── INV-EXPIRY-01: stock lots & expiry (Batch 10) ─────────────────────────
// Mirrors domain/inventory.ts: lots add the expiry dimension on top of
// the movement ledger; consumption follows FEFO (earliest expiry first,
// expired lots never consumed by a sale).

export interface StockLot {
  id: string;
  tenantId: string;
  warehouseId: string;
  sku: string;
  lotCode: string;
  expiryDate: number;
  receivedQuantity: number;
  consumedQuantity: number;
  referenceType?: string;
  referenceId?: string;
  createdAt: number;
}

export interface ExpiryThresholdRule {
  id: string;
  tenantId: string;
  categoryId: string;
  warningDays: number;
  createdAt: number;
  updatedAt: number;
}

export type ExpiryBucket = "expired" | "expiring";

export interface ExpiryReportRow {
  lotId: string;
  warehouseId: string;
  sku: string;
  lotCode: string;
  categoryId?: string;
  expiryDate: number;
  daysToExpiry: number;
  bucket: ExpiryBucket;
  remainingQuantity: number;
  thresholdDays: number;
}

export interface ExpiryReport {
  generatedAt: number;
  rows: ExpiryReportRow[];
  counts: Record<ExpiryBucket, number>;
}

export interface FefoAllocation {
  lotId: string;
  lotCode: string;
  expiryDate: number;
  quantity: number;
}

export interface FefoSuggestion {
  warehouseId: string;
  sku: string;
  requested: number;
  allocations: FefoAllocation[];
  shortfall: number;
  expiredSkipped: number;
}

let mockLots: StockLot[] = [
  {
    id: "lot-1",
    tenantId: "mock",
    warehouseId: MOCK_WAREHOUSES[0].id,
    sku: "IP15-128-BLK",
    lotCode: "LOT-2026-011",
    expiryDate: Date.now() + 12 * 86400000,
    receivedQuantity: 30,
    consumedQuantity: 4,
    referenceType: "goods-receipt",
    referenceId: "GRN-0091",
    createdAt: 1733440000000,
  },
  {
    id: "lot-2",
    tenantId: "mock",
    warehouseId: MOCK_WAREHOUSES[0].id,
    sku: "SS-S24-256-WHT",
    lotCode: "LOT-2025-204",
    expiryDate: Date.now() - 2 * 86400000,
    receivedQuantity: 10,
    consumedQuantity: 2,
    referenceType: "goods-receipt",
    referenceId: "GRN-0087",
    createdAt: 1733350000000,
  },
];

let mockExpiryThresholds: ExpiryThresholdRule[] = [
  {
    id: "et-1",
    tenantId: "mock",
    categoryId: "*",
    warningDays: 30,
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

export async function listLots(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {}
): Promise<StockLot[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockLots.filter(
        l =>
          (!filter.warehouseId || l.warehouseId === filter.warehouseId) &&
          (!filter.sku || l.sku.includes(filter.sku))
      )
    );
  }
  const data: any = await merGet<any>(`${base(orgId)}/lots`, { params: filter });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function receiveLot(
  orgId: string,
  body: MovementBody & { lotCode: string; expiryDate: number }
): Promise<StockLot> {
  if (USE_MOCK) {
    const lot: StockLot = {
      id: `lot-${Date.now()}`,
      tenantId: "mock",
      warehouseId: body.warehouseId,
      sku: body.sku,
      lotCode: body.lotCode,
      expiryDate: body.expiryDate,
      receivedQuantity: body.quantity,
      consumedQuantity: 0,
      referenceType: body.referenceType,
      referenceId: body.referenceId,
      createdAt: Date.now(),
    };
    mockLots = [lot, ...mockLots];
    return mockDelay(lot);
  }
  return merPost<StockLot>(`${base(orgId)}/lots`, body);
}

export async function listExpiryThresholds(
  orgId: string
): Promise<ExpiryThresholdRule[]> {
  if (USE_MOCK) return mockDelay([...mockExpiryThresholds]);
  const data: any = await merGet<any>(`${base(orgId)}/expiry-thresholds`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function setExpiryThreshold(
  orgId: string,
  body: { categoryId: string; warningDays: number }
): Promise<ExpiryThresholdRule> {
  if (USE_MOCK) {
    const existing = mockExpiryThresholds.find(r => r.categoryId === body.categoryId);
    if (existing) {
      existing.warningDays = body.warningDays;
      existing.updatedAt = Date.now();
      return mockDelay({ ...existing });
    }
    const rule: ExpiryThresholdRule = {
      id: `et-${Date.now()}`,
      tenantId: "mock",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockExpiryThresholds.push(rule);
    return mockDelay(rule);
  }
  return merPost<ExpiryThresholdRule>(`${base(orgId)}/expiry-thresholds`, body);
}

export async function deleteExpiryThreshold(orgId: string, categoryId: string) {
  if (USE_MOCK) {
    mockExpiryThresholds = mockExpiryThresholds.filter(r => r.categoryId !== categoryId);
    return mockDelay({ deleted: true });
  }
  return merDelete(`${base(orgId)}/expiry-thresholds/${encodeURIComponent(categoryId)}`);
}

export async function getExpiryReport(
  orgId: string,
  filter: { warehouseId?: string; withinDays?: number } = {}
): Promise<ExpiryReport> {
  if (USE_MOCK) {
    const now = Date.now();
    const rows: ExpiryReportRow[] = mockLots
      .map(l => {
        const daysToExpiry = Math.floor((l.expiryDate - now) / 86400000);
        return {
          lotId: l.id,
          warehouseId: l.warehouseId,
          sku: l.sku,
          lotCode: l.lotCode,
          expiryDate: l.expiryDate,
          daysToExpiry,
          bucket: (daysToExpiry < 0 ? "expired" : "expiring") as ExpiryBucket,
          remainingQuantity: l.receivedQuantity - l.consumedQuantity,
          thresholdDays: 30,
        };
      })
      .filter(r => r.daysToExpiry <= (filter.withinDays ?? 30))
      .sort((a, b) => a.expiryDate - b.expiryDate);
    return mockDelay({
      generatedAt: now,
      rows,
      counts: {
        expired: rows.filter(r => r.bucket === "expired").length,
        expiring: rows.filter(r => r.bucket === "expiring").length,
      },
    });
  }
  return merGet<ExpiryReport>(`${base(orgId)}/expiry-report`, { params: filter });
}

export async function getFefoSuggestion(
  orgId: string,
  params: { warehouseId: string; sku: string; quantity: number }
): Promise<FefoSuggestion> {
  if (USE_MOCK) {
    const now = Date.now();
    const live = mockLots
      .filter(l => l.warehouseId === params.warehouseId && l.sku === params.sku)
      .sort((a, b) => a.expiryDate - b.expiryDate);
    let remaining = params.quantity;
    const allocations: FefoAllocation[] = [];
    let expiredSkipped = 0;
    for (const lot of live) {
      const available = lot.receivedQuantity - lot.consumedQuantity;
      if (lot.expiryDate < now) {
        expiredSkipped += available;
        continue;
      }
      if (remaining <= 0) break;
      const take = Math.min(available, remaining);
      if (take > 0) {
        allocations.push({ lotId: lot.id, lotCode: lot.lotCode, expiryDate: lot.expiryDate, quantity: take });
        remaining -= take;
      }
    }
    return mockDelay({
      warehouseId: params.warehouseId,
      sku: params.sku,
      requested: params.quantity,
      allocations,
      shortfall: remaining,
      expiredSkipped,
    });
  }
  return merGet<FefoSuggestion>(`${base(orgId)}/fefo-suggestion`, { params });
}

export async function runExpiryScan(orgId: string): Promise<ExpiryReport> {
  if (USE_MOCK) return getExpiryReport(orgId, {});
  return merPost<ExpiryReport>(`${base(orgId)}/expiry-scan`, {});
}

// ── INV-BARCODE-01: label templates, print jobs, scan lookup (Batch 10) ──
// Mirrors domain/barcode.ts: one SKU owns one code; print jobs render a
// deterministic ZPL payload; a scan resolves the code back to the SKU.

export interface BarcodeLabelTemplate {
  id: string;
  tenantId: string;
  name: string;
  widthMm: number;
  heightMm: number;
  showName: boolean;
  showPrice: boolean;
  showSku: boolean;
  showExpiry: boolean;
  defaultCopies: number;
  createdAt: number;
  updatedAt: number;
}

export interface LabelPrintJobItem {
  sku: string;
  barcode: string;
  name: string;
  price?: number;
  copies: number;
}

export type LabelPrintJobStatus = "queued" | "printed";

export interface LabelPrintJob {
  id: string;
  tenantId: string;
  number: string;
  templateId: string;
  goodsReceiptId?: string;
  items: LabelPrintJobItem[];
  totalLabels: number;
  payload: string;
  status: LabelPrintJobStatus;
  createdAt: number;
  printedAt?: number;
}

export interface BarcodeLookup {
  sku: string;
  barcode: string;
  productId?: string;
  name?: string;
}

let mockTemplates: BarcodeLabelTemplate[] = [
  {
    id: "44444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    name: "Tem kệ 40×30",
    widthMm: 40,
    heightMm: 30,
    showName: true,
    showPrice: true,
    showSku: true,
    showExpiry: false,
    defaultCopies: 1,
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockPrintJobs: LabelPrintJob[] = [
  {
    id: "55555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    number: "LBL-0001",
    templateId: mockTemplates[0].id,
    goodsReceiptId: "GRN-0091",
    items: [{ sku: "IP15-128-BLK", barcode: "2000000000015", name: "IP15-128-BLK", copies: 50 }],
    totalLabels: 50,
    payload: "^XA^FO50,50^BCN,80,Y,N,N^FD2000000000015^FS^XZ",
    status: "queued",
    createdAt: 1733445000000,
  },
];

export async function listLabelTemplates(orgId: string): Promise<BarcodeLabelTemplate[]> {
  if (USE_MOCK) return mockDelay([...mockTemplates]);
  const data: any = await merGet<any>(`${base(orgId)}/label-templates`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createLabelTemplate(
  orgId: string,
  body: {
    name: string;
    widthMm: number;
    heightMm: number;
    showName?: boolean;
    showPrice?: boolean;
    showSku?: boolean;
    showExpiry?: boolean;
    defaultCopies?: number;
  }
): Promise<BarcodeLabelTemplate> {
  if (USE_MOCK) {
    const tpl: BarcodeLabelTemplate = {
      id: `tpl-${Date.now()}`,
      tenantId: "mock",
      showName: body.showName ?? true,
      showPrice: body.showPrice ?? true,
      showSku: body.showSku ?? true,
      showExpiry: body.showExpiry ?? false,
      defaultCopies: body.defaultCopies ?? 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      name: body.name,
      widthMm: body.widthMm,
      heightMm: body.heightMm,
    };
    mockTemplates.push(tpl);
    return mockDelay(tpl);
  }
  return merPost<BarcodeLabelTemplate>(`${base(orgId)}/label-templates`, body);
}

export async function updateLabelTemplate(
  orgId: string,
  templateId: string,
  body: Partial<BarcodeLabelTemplate>
): Promise<BarcodeLabelTemplate> {
  if (USE_MOCK) {
    const tpl = mockTemplates.find(t => t.id === templateId);
    if (!tpl) throw new Error("Không tìm thấy mẫu tem.");
    Object.assign(tpl, body, { updatedAt: Date.now() });
    return mockDelay({ ...tpl });
  }
  return merPatch<BarcodeLabelTemplate>(`${base(orgId)}/label-templates/${templateId}`, body);
}

export async function deleteLabelTemplate(orgId: string, templateId: string) {
  if (USE_MOCK) {
    mockTemplates = mockTemplates.filter(t => t.id !== templateId);
    return mockDelay({ deleted: true });
  }
  return merDelete(`${base(orgId)}/label-templates/${templateId}`);
}

export async function listLabelPrintJobs(
  orgId: string,
  status?: LabelPrintJobStatus
): Promise<LabelPrintJob[]> {
  if (USE_MOCK) {
    return mockDelay(mockPrintJobs.filter(j => !status || j.status === status));
  }
  const data: any = await merGet<any>(`${base(orgId)}/label-print-jobs`, {
    params: { ...(status ? { status } : {}), page: 1, pageSize: 100 },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createLabelPrintJob(
  orgId: string,
  body: { templateId: string; goodsReceiptId?: string; items: { sku: string; copies?: number }[] }
): Promise<LabelPrintJob> {
  if (USE_MOCK) {
    const items: LabelPrintJobItem[] = body.items.map((item, i) => ({
      sku: item.sku,
      barcode: `20000000000${String(10 + i).padStart(2, "0")}0`,
      name: item.sku,
      copies: item.copies ?? 1,
    }));
    const job: LabelPrintJob = {
      id: `job-${Date.now()}`,
      tenantId: "mock",
      number: `LBL-${String(mockPrintJobs.length + 1).padStart(4, "0")}`,
      templateId: body.templateId,
      goodsReceiptId: body.goodsReceiptId,
      items,
      totalLabels: items.reduce((sum, i) => sum + i.copies, 0),
      payload: items.map(i => `^XA^BCN,80,Y,N,N^FD${i.barcode}^FS^XZ`).join("\n"),
      status: "queued",
      createdAt: Date.now(),
    };
    mockPrintJobs = [job, ...mockPrintJobs];
    return mockDelay(job);
  }
  return merPost<LabelPrintJob>(`${base(orgId)}/label-print-jobs`, body);
}

export async function markLabelPrintJobPrinted(
  orgId: string,
  jobId: string
): Promise<LabelPrintJob> {
  if (USE_MOCK) {
    const job = mockPrintJobs.find(j => j.id === jobId);
    if (!job) throw new Error("Không tìm thấy lệnh in.");
    job.status = "printed";
    job.printedAt = Date.now();
    return mockDelay({ ...job });
  }
  return merPost<LabelPrintJob>(`${base(orgId)}/label-print-jobs/${jobId}/mark-printed`, {});
}

export async function lookupBarcode(orgId: string, code: string): Promise<BarcodeLookup> {
  if (USE_MOCK) {
    const job = mockPrintJobs.find(j => j.items.some(i => i.barcode === code));
    const item = job?.items.find(i => i.barcode === code);
    if (!item) throw new Error("Không tìm thấy mã vạch này trong đăng ký.");
    return mockDelay({ sku: item.sku, barcode: item.barcode, name: item.name });
  }
  return merGet<BarcodeLookup>(`${base(orgId)}/barcodes/${encodeURIComponent(code)}`);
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
