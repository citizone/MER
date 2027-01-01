import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// catalog-inventory API surface (reference module for the frontend waves).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/.../catalog-inventory/domain/inventory.ts):
// stock is an append-only movement ledger; balances are folds over it.
//
// fixtures (and mutate them in-memory for writes) so screens can be built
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

// ── Warehouses ─────────────────────────────────────────────────────────────
export async function listWarehouses(orgId: string): Promise<Warehouse[]> {
  return merGet<Warehouse[]>(`${base(orgId)}/warehouses`);
}

export async function createWarehouse(
  orgId: string,
  body: { code: string; name: string }
): Promise<Warehouse> {
  return merPost<Warehouse>(`${base(orgId)}/warehouses`, body);
}

export async function updateWarehouse(
  orgId: string,
  warehouseId: string,
  body: { name?: string; active?: boolean }
): Promise<Warehouse> {
  return merPatch<Warehouse>(`${base(orgId)}/warehouses/${encodeURIComponent(warehouseId)}`, body);
}

/** Soft delete: deactivates; backend refuses (409) while stock remains. */
export async function deleteWarehouse(
  orgId: string,
  warehouseId: string
): Promise<Warehouse> {
  return merDelete<Warehouse>(`${base(orgId)}/warehouses/${encodeURIComponent(warehouseId)}`);
}

// ── Balances ───────────────────────────────────────────────────────────────
export async function listBalances(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {}
): Promise<StockBalance[]> {
  const data: any = await merGet<any>(`${base(orgId)}/balances`, {
    params: { ...filter, page: 1, pageSize: 100 },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

/**
 * Paged balances with the total, for callers that must know whether they
 * saw every balance (e.g. the dashboard low-stock widget: balances are
 * sorted by SKU server-side, so one page can hide low-stock rows).
 * Backend caps pageSize at 200 (parsePageQuery MAX_PAGE_SIZE).
 */
export async function listBalancesPage(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {},
  page = 1,
  pageSize = 200
): Promise<PageResult<StockBalance>> {
  const data: any = await merGet<any>(`${base(orgId)}/balances`, {
    params: { ...filter, page, pageSize },
  });
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: StockBalance[] = data?.items ?? [];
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

export async function listBalancesByCondition(
  orgId: string,
  warehouseId?: string
): Promise<ConditionStockReport> {
  return merGet<ConditionStockReport>(`${base(orgId)}/balances/by-condition`, {
    params: warehouseId ? { warehouseId } : {},
  });
}

// ── Movement chart (stock in/out/net by day/week/month/quarter/year) ──────
export interface MovementTimeSeries {
  granularity: "day" | "week" | "month" | "quarter" | "year";
  timezone: "UTC";
  range: { from: number; to: number };
  categories: { key: string; label: string; bucketStart: number }[];
  series: {
    key: "in" | "out" | "net" | "movements";
    unit: "units" | "count";
    data: number[];
  }[];
  totals: { in: number; out: number; net: number; movements: number };
}

export async function getMovementTimeSeries(
  orgId: string,
  query: {
    granularity?: MovementTimeSeries["granularity"];
    /** yyyy-mm-dd (to inclusive), ISO datetime, or epoch ms. */
    from?: string;
    to?: string;
    warehouseId?: string;
    sku?: string;
    type?: string;
  } = {}
): Promise<MovementTimeSeries> {
  return merGet<MovementTimeSeries>(`${base(orgId)}/movements/time-series`, {
    params: { ...query },
  });
}

// ── Movements (the module's log / tracking surface) ───────────────────────
export async function listMovements(
  orgId: string,
  filter: { warehouseId?: string; sku?: string; referenceId?: string } = {}
): Promise<StockMovement[]> {
  const data: any = await merGet<any>(`${base(orgId)}/movements`, {
    params: { ...filter, page: 1, pageSize: 100 },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

/** Paged movements (newest first server-side) for list screens. */
export async function listMovementsPage(
  orgId: string,
  filter: { warehouseId?: string; sku?: string; referenceId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<StockMovement>> {
  const data: any = await merGet<any>(`${base(orgId)}/movements`, {
    params: { ...filter, page, pageSize },
  });
  if (Array.isArray(data)) {
    const sorted = [...data].sort((a, b) => b.createdAt - a.createdAt);
    return {
      items: sorted.slice((page - 1) * pageSize, page * pageSize),
      total: sorted.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(sorted.length / pageSize)),
    };
  }
  const items: StockMovement[] = data?.items ?? [];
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

// ── Stock-changing operations ──────────────────────────────────────────────

export async function receiveStock(orgId: string, body: MovementBody) {
  return merPost(`${base(orgId)}/receipts`, body);
}

export async function issueStock(orgId: string, body: MovementBody) {
  return merPost(`${base(orgId)}/issues`, body);
}

export async function adjustStock(
  orgId: string,
  body: MovementBody & { delta: number }
) {
  return merPost(`${base(orgId)}/adjustments`, body);
}

export async function transferStock(
  orgId: string,
  body: {
    fromWarehouseId: string;
    toWarehouseId: string;
    sku: string;
    quantity: number;
  }
) {
  return merPost(`${base(orgId)}/transfers`, body);
}

export async function reserveStock(orgId: string, body: MovementBody) {
  return merPost(`${base(orgId)}/reservations`, body);
}

export async function releaseReservation(orgId: string, body: MovementBody) {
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

export async function listLots(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {}
): Promise<StockLot[]> {
  const data: any = await merGet<any>(`${base(orgId)}/lots`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function receiveLot(
  orgId: string,
  body: MovementBody & { lotCode: string; expiryDate: number }
): Promise<StockLot> {
  const data: any = await merPost<any>(`${base(orgId)}/lots`, body);
  return (data?.lot ?? data) as StockLot;
}

export async function listExpiryThresholds(
  orgId: string
): Promise<ExpiryThresholdRule[]> {
  const data: any = await merGet<any>(`${base(orgId)}/expiry-thresholds`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function setExpiryThreshold(
  orgId: string,
  body: { categoryId: string; warningDays: number }
): Promise<ExpiryThresholdRule> {
  return merPost<ExpiryThresholdRule>(`${base(orgId)}/expiry-thresholds`, body);
}

export async function deleteExpiryThreshold(orgId: string, categoryId: string) {
  const encodedCategoryId = encodeURIComponent(categoryId);
  return merDelete(`${base(orgId)}/expiry-thresholds/${encodeURIComponent(encodedCategoryId)}`);
}

export async function getExpiryReport(
  orgId: string,
  filter: { warehouseId?: string; withinDays?: number } = {}
): Promise<ExpiryReport> {
  return merGet<ExpiryReport>(`${base(orgId)}/expiry-report`, {
    params: filter,
  });
}

export async function getFefoSuggestion(
  orgId: string,
  params: { warehouseId: string; sku: string; quantity: number }
): Promise<FefoSuggestion> {
  return merGet<FefoSuggestion>(`${base(orgId)}/fefo-suggestion`, { params });
}

export async function runExpiryScan(orgId: string): Promise<ExpiryReport> {
  // Backend scan returns { warned } (newly warned rows); the screen
  // renders an ExpiryReport, so map counts from the warned rows.
  const data: any = await merPost<any>(`${base(orgId)}/expiry-scan`, {});
  if (Array.isArray(data?.rows)) return data as ExpiryReport;
  const rows: ExpiryReportRow[] = data?.warned ?? [];
  return {
    generatedAt: Date.now(),
    rows,
    counts: {
      expired: rows.filter((r) => r.bucket === "expired").length,
      expiring: rows.filter((r) => r.bucket === "expiring").length,
    },
  };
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

export async function listLabelTemplates(
  orgId: string
): Promise<BarcodeLabelTemplate[]> {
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
  return merPost<BarcodeLabelTemplate>(`${base(orgId)}/label-templates`, body);
}

export async function updateLabelTemplate(
  orgId: string,
  templateId: string,
  body: Partial<BarcodeLabelTemplate>
): Promise<BarcodeLabelTemplate> {
  return merPatch<BarcodeLabelTemplate>(
    `${base(orgId)}/label-templates/${encodeURIComponent(templateId)}`,
    body
  );
}

export async function deleteLabelTemplate(orgId: string, templateId: string) {
  return merDelete(`${base(orgId)}/label-templates/${encodeURIComponent(templateId)}`);
}

export async function listLabelPrintJobs(
  orgId: string,
  status?: LabelPrintJobStatus
): Promise<LabelPrintJob[]> {
  const data: any = await merGet<any>(`${base(orgId)}/label-print-jobs`, {
    params: { ...(status ? { status } : {}), page: 1, pageSize: 100 },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createLabelPrintJob(
  orgId: string,
  body: {
    templateId: string;
    goodsReceiptId?: string;
    items: { sku: string; copies?: number }[];
  }
): Promise<LabelPrintJob> {
  return merPost<LabelPrintJob>(`${base(orgId)}/label-print-jobs`, body);
}

export async function markLabelPrintJobPrinted(
  orgId: string,
  jobId: string
): Promise<LabelPrintJob> {
  return merPost<LabelPrintJob>(
    `${base(orgId)}/label-print-jobs/${encodeURIComponent(jobId)}/mark-printed`,
    {}
  );
}

export async function lookupBarcode(
  orgId: string,
  code: string
): Promise<BarcodeLookup> {
  const encodedCode = encodeURIComponent(code);
  return merGet<BarcodeLookup>(`${base(orgId)}/barcodes/${encodeURIComponent(encodedCode)}`);
}

// ── Settings: low-stock thresholds ─────────────────────────────────────────
export async function setThreshold(
  orgId: string,
  body: { warehouseId: string; sku: string; threshold: number }
) {
  return merPut(`${base(orgId)}/thresholds`, body);
}
