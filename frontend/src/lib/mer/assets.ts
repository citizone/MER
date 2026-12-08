import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// assets-maintenance API surface (frontend Phase 5 — Industry, FE-13).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/industry/modules/
// assets-maintenance/domain/assets-maintenance.ts): the asset register
// owns the facts of each fixed asset (purchase price, useful life,
// department), computes straight-line depreciation snapshots on
// demand, runs recurring maintenance schedules (a due check marks
// schedules due exactly once per cycle) and tracks maintenance
// tickets from report to completion with their repair cost. Fixed-
// asset depreciation journals themselves stay in accounting — this
// module is the operational register behind them.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type AssetStatus = "active" | "retired";

export interface Asset {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  category: string;
  purchasedAt: number;
  purchasePrice: number;
  depreciationMonths: number;
  departmentId?: string;
  location?: string;
  status: AssetStatus;
  retiredAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface DepreciationSnapshot {
  assetId: string;
  at: number;
  monthlyAmount: number;
  elapsedMonths: number;
  accumulated: number;
  bookValue: number;
  fullyDepreciated: boolean;
}

export interface MaintenanceSchedule {
  id: string;
  tenantId: string;
  assetId: string;
  intervalMonths: number;
  nextDueAt: number;
  lastDoneAt?: number;
  lastNotifiedDueAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type MaintenanceTicketStatus =
  | "reported"
  | "in-progress"
  | "done"
  | "cancelled";

export interface MaintenanceTicket {
  id: string;
  tenantId: string;
  number: string;
  assetId: string;
  scheduleId?: string;
  title: string;
  description?: string;
  status: MaintenanceTicketStatus;
  cost: number;
  assigneeId?: string;
  reportedAt: number;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/assets`;

export const assetsOrgId = (): string => getDefaultOrgId();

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
const AST1 = "a1111111-1111-4111-8111-111111111111";
const AST2 = "a2222222-2222-4222-8222-222222222222";
const SCH1 = "s1111111-1111-4111-8111-111111111111";
const TKT1 = "m1111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockAssets: Asset[] = [
  {
    id: AST1,
    tenantId: "mock",
    code: "TS-001",
    name: "Máy lạnh Daikin 2HP — showroom",
    category: "Thiết bị văn phòng",
    purchasedAt: T0 - 365 * 86400000,
    purchasePrice: 24000000,
    depreciationMonths: 60,
    location: "Showroom tầng 1",
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: AST2,
    tenantId: "mock",
    code: "TS-002",
    name: "Xe tải giao hàng 1.5T",
    category: "Phương tiện",
    purchasedAt: T0 - 200 * 86400000,
    purchasePrice: 420000000,
    depreciationMonths: 96,
    location: "Kho trung tâm",
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockSchedules: MaintenanceSchedule[] = [
  {
    id: SCH1,
    tenantId: "mock",
    assetId: AST1,
    intervalMonths: 6,
    nextDueAt: T0 + 30 * 86400000,
    lastDoneAt: T0 - 150 * 86400000,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockTickets: MaintenanceTicket[] = [
  {
    id: TKT1,
    tenantId: "mock",
    number: "MT-0001",
    assetId: AST2,
    title: "Thay nhớt + kiểm tra phanh định kỳ",
    status: "in-progress",
    cost: 0,
    reportedAt: T0,
    createdAt: T0,
    updatedAt: T0,
  },
];

// ── Assets ─────────────────────────────────────────────────────────────────
export interface AssetBody {
  code: string;
  name: string;
  category: string;
  purchasedAt: number;
  purchasePrice: number;
  depreciationMonths: number;
  departmentId?: string;
  location?: string;
}

export async function listAssets(
  orgId: string,
  filter: { status?: AssetStatus; category?: string; departmentId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Asset>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockAssets.filter(
          a =>
            (!filter.status || a.status === filter.status) &&
            (!filter.category || a.category === filter.category) &&
            (!filter.departmentId || a.departmentId === filter.departmentId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Asset>(base(orgId), { ...filter, page, pageSize });
}

export async function getAsset(orgId: string, assetId: string): Promise<Asset> {
  if (USE_MOCK) {
    return mockDelay(mockAssets.find(a => a.id === assetId) as Asset);
  }
  return merGet<Asset>(`${base(orgId)}/${assetId}`);
}

export async function createAsset(orgId: string, body: AssetBody): Promise<Asset> {
  if (USE_MOCK) {
    const asset: Asset = {
      id: `a0000000-0000-4000-8000-${String(mockAssets.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockAssets = [...mockAssets, asset];
    return mockDelay(asset);
  }
  return merPost<Asset>(base(orgId), body);
}

export async function updateAsset(
  orgId: string,
  assetId: string,
  body: Partial<Pick<AssetBody, "name" | "category" | "location" | "departmentId">>
): Promise<Asset> {
  if (USE_MOCK) {
    mockAssets = mockAssets.map(a =>
      a.id === assetId ? { ...a, ...body, updatedAt: Date.now() } : a
    );
    return mockDelay(mockAssets.find(a => a.id === assetId) as Asset);
  }
  return merPatch<Asset>(`${base(orgId)}/${assetId}`, body);
}

export async function retireAsset(orgId: string, assetId: string): Promise<Asset> {
  if (USE_MOCK) {
    mockAssets = mockAssets.map(a =>
      a.id === assetId
        ? { ...a, status: "retired" as const, retiredAt: Date.now(), updatedAt: Date.now() }
        : a
    );
    return mockDelay(mockAssets.find(a => a.id === assetId) as Asset);
  }
  return merPost<Asset>(`${base(orgId)}/${assetId}/retire`, {});
}

export async function getDepreciation(
  orgId: string,
  assetId: string,
  at?: number
): Promise<DepreciationSnapshot> {
  if (USE_MOCK) {
    const asset = mockAssets.find(a => a.id === assetId) as Asset;
    const when = at ?? Date.now();
    const monthly = Math.floor(asset.purchasePrice / asset.depreciationMonths);
    const elapsed = Math.min(
      asset.depreciationMonths,
      Math.max(0, Math.floor((when - asset.purchasedAt) / (30 * 86400000)))
    );
    const accumulated = monthly * elapsed;
    return mockDelay({
      assetId,
      at: when,
      monthlyAmount: monthly,
      elapsedMonths: elapsed,
      accumulated,
      bookValue: asset.purchasePrice - accumulated,
      fullyDepreciated: elapsed >= asset.depreciationMonths,
    });
  }
  return merGet<DepreciationSnapshot>(`${base(orgId)}/${assetId}/depreciation`, {
    params: at ? { at } : {},
  });
}

// ── Maintenance schedules (configuration) ──────────────────────────────────
export async function listSchedules(
  orgId: string,
  filter: { assetId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<MaintenanceSchedule>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockSchedules.filter(s => !filter.assetId || s.assetId === filter.assetId),
        page,
        pageSize
      )
    );
  }
  return pageOf<MaintenanceSchedule>(`${base(orgId)}/schedules`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createSchedule(
  orgId: string,
  body: { assetId: string; intervalMonths: number; firstDueAt?: number }
): Promise<MaintenanceSchedule> {
  if (USE_MOCK) {
    const schedule: MaintenanceSchedule = {
      id: `s0000000-0000-4000-8000-${String(mockSchedules.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      assetId: body.assetId,
      intervalMonths: body.intervalMonths,
      nextDueAt: body.firstDueAt ?? Date.now() + body.intervalMonths * 30 * 86400000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockSchedules = [...mockSchedules, schedule];
    return mockDelay(schedule);
  }
  return merPost<MaintenanceSchedule>(`${base(orgId)}/schedules`, body);
}

export async function checkDue(
  orgId: string,
  at?: number
): Promise<MaintenanceSchedule[]> {
  if (USE_MOCK) {
    const now = at ?? Date.now();
    const due = mockSchedules.filter(
      s => s.nextDueAt <= now && s.lastNotifiedDueAt !== s.nextDueAt
    );
    mockSchedules = mockSchedules.map(s =>
      due.some(d => d.id === s.id)
        ? { ...s, lastNotifiedDueAt: s.nextDueAt, updatedAt: Date.now() }
        : s
    );
    return mockDelay(due);
  }
  return merPost<MaintenanceSchedule[]>(`${base(orgId)}/schedules/check-due`, {
    at,
  });
}

// ── Maintenance tickets ────────────────────────────────────────────────────
export async function listTickets(
  orgId: string,
  filter: { assetId?: string; status?: MaintenanceTicketStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<MaintenanceTicket>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockTickets.filter(
          t =>
            (!filter.assetId || t.assetId === filter.assetId) &&
            (!filter.status || t.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<MaintenanceTicket>(`${base(orgId)}/maintenance`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createTicket(
  orgId: string,
  body: {
    assetId: string;
    title: string;
    description?: string;
    assigneeId?: string;
    scheduleId?: string;
  }
): Promise<MaintenanceTicket> {
  if (USE_MOCK) {
    const ticket: MaintenanceTicket = {
      id: `m0000000-0000-4000-8000-${String(mockTickets.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `MT-${String(mockTickets.length + 1).padStart(4, "0")}`,
      assetId: body.assetId,
      scheduleId: body.scheduleId,
      title: body.title,
      description: body.description,
      status: "reported",
      cost: 0,
      assigneeId: body.assigneeId,
      reportedAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockTickets = [...mockTickets, ticket];
    return mockDelay(ticket);
  }
  return merPost<MaintenanceTicket>(`${base(orgId)}/maintenance`, body);
}

async function ticketAction(
  orgId: string,
  ticketId: string,
  action: "start" | "cancel",
  next: MaintenanceTicketStatus
): Promise<MaintenanceTicket> {
  if (USE_MOCK) {
    mockTickets = mockTickets.map(t =>
      t.id === ticketId ? { ...t, status: next, updatedAt: Date.now() } : t
    );
    return mockDelay(mockTickets.find(t => t.id === ticketId) as MaintenanceTicket);
  }
  return merPost<MaintenanceTicket>(
    `${base(orgId)}/maintenance/${ticketId}/${action}`,
    {}
  );
}

export const startTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "start", "in-progress");
export const cancelTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "cancel", "cancelled");

export async function completeTicket(
  orgId: string,
  ticketId: string,
  cost: number
): Promise<MaintenanceTicket> {
  if (USE_MOCK) {
    mockTickets = mockTickets.map(t =>
      t.id === ticketId
        ? { ...t, status: "done" as const, cost, completedAt: Date.now(), updatedAt: Date.now() }
        : t
    );
    return mockDelay(mockTickets.find(t => t.id === ticketId) as MaintenanceTicket);
  }
  return merPost<MaintenanceTicket>(
    `${base(orgId)}/maintenance/${ticketId}/complete`,
    { cost }
  );
}
