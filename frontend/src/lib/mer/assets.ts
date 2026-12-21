import {
  merGet,
  merPatch,
  merPost,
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

function pageResult<T>(data: any, page: number, pageSize: number): PageResult<T> {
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
    const data: any = await merGet<any>(`${base(orgId)}`, { params: { ...filter, page, pageSize } });
    return pageResult<Asset>(data, page, pageSize);
}

export async function getAsset(orgId: string, assetId: string): Promise<Asset> {
    return merGet<Asset>(`${base(orgId)}/${encodeURIComponent(assetId)}`);
}

export async function createAsset(orgId: string, body: AssetBody): Promise<Asset> {
    return merPost<Asset>(`${base(orgId)}`, body);
}

export async function updateAsset(
  orgId: string,
  assetId: string,
  body: Partial<Pick<AssetBody, "name" | "category" | "location" | "departmentId">>
): Promise<Asset> {
    return merPatch<Asset>(`${base(orgId)}/${encodeURIComponent(assetId)}`, body);
}

export async function retireAsset(orgId: string, assetId: string): Promise<Asset> {
    return merPost<Asset>(`${base(orgId)}/${encodeURIComponent(assetId)}/retire`, {});
}

export async function getDepreciation(
  orgId: string,
  assetId: string,
  at?: number
): Promise<DepreciationSnapshot> {
    return merGet<DepreciationSnapshot>(`${base(orgId)}/${encodeURIComponent(assetId)}/depreciation`, {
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
    const data: any = await merGet<any>(`${base(orgId)}/schedules`, { params: {
    ...filter,
    page,
    pageSize,
  } });
    return pageResult<MaintenanceSchedule>(data, page, pageSize);
}

export async function createSchedule(
  orgId: string,
  body: { assetId: string; intervalMonths: number; firstDueAt?: number }
): Promise<MaintenanceSchedule> {
    return merPost<MaintenanceSchedule>(`${base(orgId)}/schedules`, body);
}

export async function checkDue(
  orgId: string,
  at?: number
): Promise<MaintenanceSchedule[]> {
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
    const data: any = await merGet<any>(`${base(orgId)}/maintenance`, { params: {
    ...filter,
    page,
    pageSize,
  } });
    return pageResult<MaintenanceTicket>(data, page, pageSize);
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
    return merPost<MaintenanceTicket>(`${base(orgId)}/maintenance`, body);
}

async function ticketAction(
  orgId: string,
  ticketId: string,
  action: "start"
): Promise<MaintenanceTicket> {
    return merPost<MaintenanceTicket>(
    `${base(orgId)}/maintenance/${encodeURIComponent(ticketId)}/${encodeURIComponent(action)}`,
    {}
  );
}

export const startTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "start");

export async function completeTicket(
  orgId: string,
  ticketId: string,
  cost: number
): Promise<MaintenanceTicket> {
    return merPost<MaintenanceTicket>(
    `${base(orgId)}/maintenance/${encodeURIComponent(ticketId)}/complete`,
    { cost }
  );
}

// ── Reminders / idle / lifecycle / journal proposals / QR (UP26) ───────────
export interface MaintenanceReminder {
  assetCode: string;
  assetName: string;
  reason: "date" | "usage";
  dueAt?: number;
  daysUntilDue?: number;
  severity: "due-soon" | "overdue";
}
export async function maintenanceReminders(
  orgId: string,
  withinDays = 30
): Promise<MaintenanceReminder[]> {
  const data: any = await merGet<any>(`${base(orgId)}/reminders`, {
    params: { withinDays },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}
export interface IdleAsset {
  code: string;
  name: string;
  location?: string;
  lastActivityAt: number;
  idleForDays: number;
  bookValue: number;
}
export async function idleAssets(orgId: string, idleDays = 90): Promise<IdleAsset[]> {
  const data: any = await merGet<any>(`${base(orgId)}/idle`, { params: { idleDays } });
  return Array.isArray(data) ? data : (data?.items ?? []);
}
export interface LifecycleCost {
  code: string;
  purchasePrice: number;
  maintenanceCost: number;
  completedTickets: number;
  openTickets: number;
  accumulatedDepreciation: number;
  bookValue: number;
  totalCostOfOwnership: number;
  costPerMonth: number;
}
export async function lifecycleCost(
  orgId: string,
  assetId: string
): Promise<LifecycleCost> {
  return merGet<LifecycleCost>(`${base(orgId)}/${encodeURIComponent(assetId)}/lifecycle-cost`);
}
export interface DepreciationJournalProposal {
  id: string;
  assetCode: string;
  period: string;
  amount: number;
  status: "proposed";
  createdAt: number;
}
export async function listJournalProposals(
  orgId: string
): Promise<DepreciationJournalProposal[]> {
  const data: any = await merGet<any>(`${base(orgId)}/depreciation-journal-proposals`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}
export async function createJournalProposal(
  orgId: string,
  assetId: string,
  period: string
): Promise<DepreciationJournalProposal> {
  return merPost<DepreciationJournalProposal>(
    `${base(orgId)}/${encodeURIComponent(assetId)}/depreciation-journal-proposal`,
    { period }
  );
}
export async function lookupAssetByQr(orgId: string, payload: string): Promise<Asset> {
  return merGet<Asset>(`${base(orgId)}/lookup/qr`, { params: { payload } });
}
