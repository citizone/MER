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
// advanced-warehouse API surface (frontend Phase 3 — Supply group,
// FE-10 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/supply/modules/
// advanced-warehouse/domain/advanced-warehouse.ts): the physical
// layout of a warehouse (zones and bins), putaway suggestions,
// picking tasks and cycle counts. WMS never keeps its own stock
// numbers — the catalog-inventory ledger is the single source of
// truth; this module only knows *where* goods live and *what work*
// humans still have to do.
//
// ─────────────────────────────────────────────────────────────────────────────

export interface WarehouseZone {
  id: string;
  tenantId: string;
  warehouseId: string;
  code: string;
  name: string;
  createdAt: number;
}

export interface StorageBin {
  id: string;
  tenantId: string;
  warehouseId: string;
  zoneId: string;
  code: string;
  createdAt: number;
}

export interface BinAssignment {
  id: string;
  tenantId: string;
  warehouseId: string;
  binId: string;
  sku: string;
  assignedAt: number;
}

export interface PutawaySuggestion {
  id: string;
  tenantId: string;
  warehouseId: string;
  sku: string;
  quantity: number;
  suggestedBinId?: string;
  movementId: string;
  createdAt: number;
}

export type PickTaskStatus = "pending" | "picked" | "cancelled";

export interface PickTaskLine {
  sku: string;
  quantity: number;
  binId?: string;
}

export interface PickTask {
  id: string;
  tenantId: string;
  warehouseId: string;
  referenceType: string;
  referenceId: string;
  lines: PickTaskLine[];
  status: PickTaskStatus;
  createdBy?: string;
  pickedBy?: string;
  createdAt: number;
  pickedAt?: number;
}

export type CountSessionStatus = "open" | "closed";

export interface CountLine {
  sku: string;
  binId?: string;
  expectedQuantity: number;
  countedQuantity?: number;
  variance?: number;
}

export interface CountSession {
  id: string;
  tenantId: string;
  number: string;
  warehouseId: string;
  status: CountSessionStatus;
  lines: CountLine[];
  createdBy?: string;
  createdAt: number;
  closedAt?: number;
}

const base = (orgId: string) => `/orgs/${orgId}/warehouse`;

export const wmsOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  dataPromise: Promise<any>,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await dataPromise;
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

async function arrayOf<T>(dataPromise: Promise<any>): Promise<T[]> {
  const data: any = await dataPromise;
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Zones & bins (configuration) ───────────────────────────────────────────
export async function listZones(
  orgId: string,
  warehouseId?: string
): Promise<WarehouseZone[]> {
  return arrayOf<WarehouseZone>(merGet<any>(`${base(orgId)}/zones`, { params: { warehouseId } }));
}

export async function getZone(
  orgId: string,
  zoneId: string
): Promise<WarehouseZone> {
  return merGet<WarehouseZone>(`${base(orgId)}/zones/${encodeURIComponent(zoneId)}`);
}

export async function createZone(
  orgId: string,
  body: { warehouseId: string; code: string; name: string }
): Promise<WarehouseZone> {
  return merPost<WarehouseZone>(`${base(orgId)}/zones`, body);
}

export async function updateZone(
  orgId: string,
  zoneId: string,
  body: { code?: string; name?: string }
): Promise<WarehouseZone> {
  return merPatch<WarehouseZone>(`${base(orgId)}/zones/${encodeURIComponent(zoneId)}`, body);
}

export async function deleteZone(
  orgId: string,
  zoneId: string
): Promise<WarehouseZone> {
  return merDelete<WarehouseZone>(`${base(orgId)}/zones/${encodeURIComponent(zoneId)}`);
}

export async function listBins(
  orgId: string,
  filter: { warehouseId?: string; zoneId?: string } = {}
): Promise<StorageBin[]> {
  return arrayOf<StorageBin>(merGet<any>(`${base(orgId)}/bins`, { params: filter }));
}

export async function getBin(
  orgId: string,
  binId: string
): Promise<StorageBin> {
  return merGet<StorageBin>(`${base(orgId)}/bins/${encodeURIComponent(binId)}`);
}

export async function createBin(
  orgId: string,
  body: { zoneId: string; code: string }
): Promise<StorageBin> {
  return merPost<StorageBin>(`${base(orgId)}/bins`, body);
}

export async function updateBin(
  orgId: string,
  binId: string,
  body: { code?: string; zoneId?: string }
): Promise<StorageBin> {
  return merPatch<StorageBin>(`${base(orgId)}/bins/${encodeURIComponent(binId)}`, body);
}

export async function deleteBin(
  orgId: string,
  binId: string
): Promise<StorageBin> {
  return merDelete<StorageBin>(`${base(orgId)}/bins/${encodeURIComponent(binId)}`);
}

// ── Assignments & putaway (functions) ──────────────────────────────────────
export async function listAssignments(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<BinAssignment>> {
  return pageOf<BinAssignment>(merGet<any>(`${base(orgId)}/assignments`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function assignBin(
  orgId: string,
  body: { binId: string; sku: string }
): Promise<BinAssignment> {
  return merPut<BinAssignment>(`${base(orgId)}/assignments`, body);
}

export async function listPutawaySuggestions(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PutawaySuggestion>> {
  return pageOf<PutawaySuggestion>(merGet<any>(`${base(orgId)}/putaway-suggestions`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

// ── Pick tasks (functions) ─────────────────────────────────────────────────
export async function createPickTask(
  orgId: string,
  body: {
    warehouseId: string;
    referenceType: string;
    referenceId: string;
    lines: { sku: string; quantity: number }[];
  }
): Promise<PickTask> {
  return merPost<PickTask>(`${base(orgId)}/pick-tasks`, body);
}

export async function listPickTasks(
  orgId: string,
  filter: {
    warehouseId?: string;
    status?: PickTaskStatus;
    referenceId?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PickTask>> {
  return pageOf<PickTask>(merGet<any>(`${base(orgId)}/pick-tasks`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getPickTask(
  orgId: string,
  taskId: string
): Promise<PickTask> {
  return merGet<PickTask>(`${base(orgId)}/pick-tasks/${encodeURIComponent(taskId)}`);
}

async function pickTaskAction(
  orgId: string,
  taskId: string,
  action: "confirm" | "cancel"
): Promise<PickTask> {
  return merPost<PickTask>(`${base(orgId)}/pick-tasks/${encodeURIComponent(taskId)}/${encodeURIComponent(action)}`, {});
}

export const confirmPickTask = (orgId: string, taskId: string) =>
  pickTaskAction(orgId, taskId, "confirm");

export const cancelPickTask = (orgId: string, taskId: string) =>
  pickTaskAction(orgId, taskId, "cancel");

// ── Count sessions (functions) ─────────────────────────────────────────────
export async function createCountSession(
  orgId: string,
  body: { warehouseId: string; skus?: string[] }
): Promise<CountSession> {
  return merPost<CountSession>(`${base(orgId)}/count-sessions`, body);
}

export async function listCountSessions(
  orgId: string,
  filter: { warehouseId?: string; status?: CountSessionStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CountSession>> {
  return pageOf<CountSession>(merGet<any>(`${base(orgId)}/count-sessions`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getCountSession(
  orgId: string,
  sessionId: string
): Promise<CountSession> {
  return merGet<CountSession>(`${base(orgId)}/count-sessions/${encodeURIComponent(sessionId)}`);
}

export async function recordCount(
  orgId: string,
  sessionId: string,
  body: { sku: string; countedQuantity: number }
): Promise<CountSession> {
  return merPost<CountSession>(
    `${base(orgId)}/count-sessions/${encodeURIComponent(sessionId)}/counts`,
    body
  );
}

export async function closeCountSession(
  orgId: string,
  sessionId: string
): Promise<CountSession> {
  return merPost<CountSession>(
    `${base(orgId)}/count-sessions/${encodeURIComponent(sessionId)}/close`,
    {}
  );
}
