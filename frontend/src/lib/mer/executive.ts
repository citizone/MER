import {
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// executive-workspace API surface (frontend Phase 6 — FE-15).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// executive-workspace/domain/executive-workspace.ts): a read and
// delegation layer, never a second source of truth — figures come
// live from reporting-alerts, finance-receivables,
// documents-approvals and strategy-okr. The only owned state is the
// workspace registry: which widgets, menu routes and actions a role
// sees (WS-01/WS-02).
//
// ─────────────────────────────────────────────────────────────────────────────

export interface WorkspaceConfig {
  id: string;
  tenantId: string;
  role: string;
  title: string;
  widgetKeys: string[];
  menuRoutes: string[];
  actions: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ExecutiveOverview {
  asOf: number;
  revenue: { value: number; source: string };
  orders: { value: number; source: string };
  receivables: { total: number; overdue: number; source: string };
  inventoryAlerts: {
    lowStockCount: number;
    openAlertInstances: number;
    source: string;
  };
  okrProgress?: { cycleId: string; progress: number; source: string };
  pendingApprovals: number;
}

export interface ApprovalInboxItem {
  workflowId: string;
  documentId: string;
  documentTitle: string;
  documentType: string;
  sourceType?: string;
  sourceId?: string;
  currentStep: number;
  stepCount: number;
  approverId?: string;
  role?: string;
  deeplink: string;
}

export interface ActionItem {
  key: string;
  kind: "approval" | "alert";
  title: string;
  /** Locale key for system-composed titles; absent for user titles. */
  titleKey?: string;
  titleParams?: Record<string, string | number>;
  sourceType: string;
  sourceId: string;
  deeplink: string;
  assigneeId?: string;
  severity?: string;
  createdAt: number;
}

export interface ExecutiveBriefing {
  generatedAt: number;
  cycleId?: string;
  lines: string[];
  /** Same lines as locale keys + params (mer.system.briefing.*). */
  lineItems?: { key: string; params: Record<string, string | number>; text: string }[];
  overview: ExecutiveOverview;
  openAlerts: {
    instanceId: string;
    metric: string;
    severity: string;
    value: number;
    limit: number;
  }[];
}

const base = (orgId: string) => `/orgs/${orgId}/executive`;

export const executiveOrgId = (): string => getDefaultOrgId();

function toPage<T>(
  data: any,
  params: Record<string, unknown> = {}
): PageResult<T> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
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

const WS1 = "ws111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── Workspace registry ─────────────────────────────────────────────────────
export async function listWorkspaces(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WorkspaceConfig>> {
    return toPage<WorkspaceConfig>(await merGet<any>(`${base(orgId)}/workspaces`, { params: { page, pageSize } }), { page, pageSize });
}

export async function getWorkspace(
  orgId: string,
  workspaceId: string
): Promise<WorkspaceConfig> {
    return merGet<WorkspaceConfig>(`${base(orgId)}/workspaces/${encodeURIComponent(workspaceId)}`);
}

export async function createWorkspace(
  orgId: string,
  body: Partial<WorkspaceConfig> & { role: string; title: string }
): Promise<WorkspaceConfig> {
    return merPost<WorkspaceConfig>(`${base(orgId)}/workspaces`, body);
}

export async function updateWorkspace(
  orgId: string,
  workspaceId: string,
  body: Partial<WorkspaceConfig>
): Promise<WorkspaceConfig> {
    return merPatch<WorkspaceConfig>(`${base(orgId)}/workspaces/${encodeURIComponent(workspaceId)}`, body);
}

// ── Overview, briefing, approvals, action items ────────────────────────────
export async function getOverview(orgId: string): Promise<ExecutiveOverview> {
    return merGet<ExecutiveOverview>(`${base(orgId)}/overview`);
}

export async function getBriefing(orgId: string): Promise<ExecutiveBriefing> {
    return merGet<ExecutiveBriefing>(`${base(orgId)}/briefing`);
}

export async function listApprovals(
  orgId: string,
  filter: { approverId?: string; role?: string } = {}
): Promise<ApprovalInboxItem[]> {
    const data: any = await merGet<any>(`${base(orgId)}/approvals`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function decideApproval(
  orgId: string,
  workflowId: string,
  body: { decision: "approved" | "rejected"; note?: string }
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(
    `${base(orgId)}/approvals/${encodeURIComponent(workflowId)}/decide`,
    body
  );
}

export async function listActionItems(
  orgId: string,
  filter: { actorId?: string; role?: string } = {}
): Promise<ActionItem[]> {
    const data: any = await merGet<any>(`${base(orgId)}/action-items`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export interface ExecutiveDigest {
  [key: string]: unknown;
}

export async function getDigest(
  orgId: string,
  cycleId?: string
): Promise<ExecutiveDigest> {
  return merGet<ExecutiveDigest>(`${base(orgId)}/digest`, {
    params: cycleId ? { cycleId } : {},
  });
}

export async function askMetrics(
  orgId: string,
  body: { question: string; cycleId?: string }
): Promise<Record<string, unknown>> {
  return merPost<Record<string, unknown>>(`${base(orgId)}/ask`, body);
}

export async function listPrioritizedInbox(
  orgId: string,
  filter: { actorId?: string; role?: string } = {}
): Promise<Record<string, unknown>> {
  return merGet<Record<string, unknown>>(`${base(orgId)}/prioritized-inbox`, {
    params: filter,
  });
}
