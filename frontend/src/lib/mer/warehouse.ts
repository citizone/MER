import {
  merGet,
  merPost,
  merPut,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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

async function arrayOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const data: any = await merGet<any>(path, { params });
  return Array.isArray(data) ? data : (data?.items ?? []);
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
const WH = "11111111-1111-4111-8111-111111111111";

let mockZones: WarehouseZone[] = [
  { id: "d1111111-1111-4111-8111-111111111111", tenantId: "mock", warehouseId: WH, code: "A", name: "Khu A — Hàng điện tử", createdAt: 1732000000000 },
  { id: "d2222222-2222-4222-8222-222222222222", tenantId: "mock", warehouseId: WH, code: "B", name: "Khu B — Phụ kiện", createdAt: 1732000000000 },
];

let mockBins: StorageBin[] = [
  { id: "d3333333-3333-4333-8333-333333333333", tenantId: "mock", warehouseId: WH, zoneId: mockZones[0].id, code: "A-01-01", createdAt: 1732000000000 },
  { id: "d3434343-3434-4343-8343-434343434343", tenantId: "mock", warehouseId: WH, zoneId: mockZones[0].id, code: "A-01-02", createdAt: 1732000000000 },
];

let mockAssignments: BinAssignment[] = [
  { id: "d4444444-4444-4444-8444-444444444444", tenantId: "mock", warehouseId: WH, binId: mockBins[0].id, sku: "IP15-128-BLK", assignedAt: 1732100000000 },
];

let mockSuggestions: PutawaySuggestion[] = [
  { id: "d5555555-5555-4555-8555-555555555555", tenantId: "mock", warehouseId: WH, sku: "IP15-128-BLK", quantity: 10, suggestedBinId: mockBins[0].id, movementId: "mov-mock-1", createdAt: 1733400000000 },
];

let mockPickTasks: PickTask[] = [
  {
    id: "d6666666-6666-4666-8666-666666666666",
    tenantId: "mock",
    warehouseId: WH,
    referenceType: "pos-order",
    referenceId: "pos-0001",
    lines: [{ sku: "IP15-128-BLK", quantity: 1, binId: mockBins[0].id }],
    status: "pending",
    createdAt: 1733460000000,
  },
];

let mockCountSessions: CountSession[] = [
  {
    id: "d7777777-7777-4777-8777-777777777777",
    tenantId: "mock",
    number: "CC-0001",
    warehouseId: WH,
    status: "open",
    lines: [
      { sku: "IP15-128-BLK", binId: mockBins[0].id, expectedQuantity: 25 },
    ],
    createdAt: 1733300000000,
  },
];

// ── Zones & bins (configuration) ───────────────────────────────────────────
export async function listZones(
  orgId: string,
  warehouseId?: string
): Promise<WarehouseZone[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockZones.filter(z => !warehouseId || z.warehouseId === warehouseId)
    );
  }
  return arrayOf<WarehouseZone>(`${base(orgId)}/zones`, { warehouseId });
}

export async function getZone(
  orgId: string,
  zoneId: string
): Promise<WarehouseZone> {
  if (USE_MOCK) {
    return mockDelay(mockZones.find(z => z.id === zoneId) as WarehouseZone);
  }
  return merGet<WarehouseZone>(`${base(orgId)}/zones/${zoneId}`);
}

export async function createZone(
  orgId: string,
  body: { warehouseId: string; code: string; name: string }
): Promise<WarehouseZone> {
  if (USE_MOCK) {
    const zone: WarehouseZone = {
      id: `d8888888-8888-4888-8888-${String(mockZones.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
    };
    mockZones = [...mockZones, zone];
    return mockDelay(zone);
  }
  return merPost<WarehouseZone>(`${base(orgId)}/zones`, body);
}

export async function listBins(
  orgId: string,
  filter: { warehouseId?: string; zoneId?: string } = {}
): Promise<StorageBin[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockBins.filter(
        b =>
          (!filter.warehouseId || b.warehouseId === filter.warehouseId) &&
          (!filter.zoneId || b.zoneId === filter.zoneId)
      )
    );
  }
  return arrayOf<StorageBin>(`${base(orgId)}/bins`, filter);
}

export async function getBin(orgId: string, binId: string): Promise<StorageBin> {
  if (USE_MOCK) {
    return mockDelay(mockBins.find(b => b.id === binId) as StorageBin);
  }
  return merGet<StorageBin>(`${base(orgId)}/bins/${binId}`);
}

export async function createBin(
  orgId: string,
  body: { zoneId: string; code: string }
): Promise<StorageBin> {
  if (USE_MOCK) {
    const zone = mockZones.find(z => z.id === body.zoneId);
    const bin: StorageBin = {
      id: `d9999999-9999-4999-8999-${String(mockBins.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      warehouseId: zone?.warehouseId ?? WH,
      zoneId: body.zoneId,
      code: body.code,
      createdAt: Date.now(),
    };
    mockBins = [...mockBins, bin];
    return mockDelay(bin);
  }
  return merPost<StorageBin>(`${base(orgId)}/bins`, body);
}

// ── Assignments & putaway (functions) ──────────────────────────────────────
export async function listAssignments(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<BinAssignment>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockAssignments.filter(
          a =>
            (!filter.warehouseId || a.warehouseId === filter.warehouseId) &&
            (!filter.sku || a.sku === filter.sku)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<BinAssignment>(`${base(orgId)}/assignments`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function assignBin(
  orgId: string,
  body: { binId: string; sku: string }
): Promise<BinAssignment> {
  if (USE_MOCK) {
    const bin = mockBins.find(b => b.id === body.binId);
    const existing = mockAssignments.find(
      a => a.binId === body.binId && a.sku === body.sku
    );
    if (existing) return mockDelay(existing);
    const assignment: BinAssignment = {
      id: `d1212121-1212-4121-8121-${String(mockAssignments.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      warehouseId: bin?.warehouseId ?? WH,
      binId: body.binId,
      sku: body.sku,
      assignedAt: Date.now(),
    };
    mockAssignments = [...mockAssignments, assignment];
    return mockDelay(assignment);
  }
  return merPut<BinAssignment>(`${base(orgId)}/assignments`, body);
}

export async function listPutawaySuggestions(
  orgId: string,
  filter: { warehouseId?: string; sku?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PutawaySuggestion>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockSuggestions.filter(
          s =>
            (!filter.warehouseId || s.warehouseId === filter.warehouseId) &&
            (!filter.sku || s.sku === filter.sku)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PutawaySuggestion>(`${base(orgId)}/putaway-suggestions`, {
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
  if (USE_MOCK) {
    const task: PickTask = {
      id: `d2323232-3232-4232-8232-${String(mockPickTasks.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      warehouseId: body.warehouseId,
      referenceType: body.referenceType,
      referenceId: body.referenceId,
      lines: body.lines.map(l => {
        const assignment = mockAssignments.find(a => a.sku === l.sku);
        return { ...l, binId: assignment?.binId };
      }),
      status: "pending",
      createdAt: Date.now(),
    };
    mockPickTasks = [task, ...mockPickTasks];
    return mockDelay(task);
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockPickTasks.filter(
          t =>
            (!filter.warehouseId || t.warehouseId === filter.warehouseId) &&
            (!filter.status || t.status === filter.status) &&
            (!filter.referenceId || t.referenceId === filter.referenceId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PickTask>(`${base(orgId)}/pick-tasks`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getPickTask(
  orgId: string,
  taskId: string
): Promise<PickTask> {
  if (USE_MOCK) {
    return mockDelay(mockPickTasks.find(t => t.id === taskId) as PickTask);
  }
  return merGet<PickTask>(`${base(orgId)}/pick-tasks/${taskId}`);
}

async function pickTaskAction(
  orgId: string,
  taskId: string,
  action: "confirm" | "cancel"
): Promise<PickTask> {
  if (USE_MOCK) {
    mockPickTasks = mockPickTasks.map(t =>
      t.id === taskId
        ? {
            ...t,
            status: action === "confirm" ? ("picked" as const) : ("cancelled" as const),
            pickedAt: action === "confirm" ? Date.now() : t.pickedAt,
          }
        : t
    );
    return mockDelay(mockPickTasks.find(t => t.id === taskId) as PickTask);
  }
  return merPost<PickTask>(`${base(orgId)}/pick-tasks/${taskId}/${action}`, {});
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
  if (USE_MOCK) {
    const session: CountSession = {
      id: `d3434343-3434-4343-8343-${String(mockCountSessions.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `CC-${String(mockCountSessions.length + 1).padStart(4, "0")}`,
      warehouseId: body.warehouseId,
      status: "open",
      lines: (body.skus ?? []).map(sku => ({ sku, expectedQuantity: 0 })),
      createdAt: Date.now(),
    };
    mockCountSessions = [session, ...mockCountSessions];
    return mockDelay(session);
  }
  return merPost<CountSession>(`${base(orgId)}/count-sessions`, body);
}

export async function listCountSessions(
  orgId: string,
  filter: { warehouseId?: string; status?: CountSessionStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CountSession>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockCountSessions.filter(
          s =>
            (!filter.warehouseId || s.warehouseId === filter.warehouseId) &&
            (!filter.status || s.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<CountSession>(`${base(orgId)}/count-sessions`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getCountSession(
  orgId: string,
  sessionId: string
): Promise<CountSession> {
  if (USE_MOCK) {
    return mockDelay(
      mockCountSessions.find(s => s.id === sessionId) as CountSession
    );
  }
  return merGet<CountSession>(`${base(orgId)}/count-sessions/${sessionId}`);
}

export async function recordCount(
  orgId: string,
  sessionId: string,
  body: { sku: string; countedQuantity: number }
): Promise<CountSession> {
  if (USE_MOCK) {
    mockCountSessions = mockCountSessions.map(s => {
      if (s.id !== sessionId) return s;
      return {
        ...s,
        lines: s.lines.map(l =>
          l.sku === body.sku
            ? {
                ...l,
                countedQuantity: body.countedQuantity,
                variance: body.countedQuantity - l.expectedQuantity,
              }
            : l
        ),
      };
    });
    return mockDelay(
      mockCountSessions.find(s => s.id === sessionId) as CountSession
    );
  }
  return merPost<CountSession>(
    `${base(orgId)}/count-sessions/${sessionId}/counts`,
    body
  );
}

export async function closeCountSession(
  orgId: string,
  sessionId: string
): Promise<CountSession> {
  if (USE_MOCK) {
    mockCountSessions = mockCountSessions.map(s =>
      s.id === sessionId
        ? { ...s, status: "closed" as const, closedAt: Date.now() }
        : s
    );
    return mockDelay(
      mockCountSessions.find(s => s.id === sessionId) as CountSession
    );
  }
  return merPost<CountSession>(
    `${base(orgId)}/count-sessions/${sessionId}/close`,
    {}
  );
}
