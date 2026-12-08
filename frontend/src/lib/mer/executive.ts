import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
const WS1 = "ws111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockWorkspaces: WorkspaceConfig[] = [
  {
    id: WS1,
    tenantId: "mock",
    role: "owner",
    title: "Cockpit chủ cửa hàng",
    widgetKeys: ["revenue", "orders", "receivables", "low-stock", "okr"],
    menuRoutes: ["/modules/pos-sales/shifts", "/modules/reporting-alerts/metrics"],
    actions: ["approve", "acknowledge-alert"],
    createdAt: T0,
    updatedAt: T0,
  },
];

const mockOverview: ExecutiveOverview = {
  asOf: T0,
  revenue: { value: 482500000, source: "reporting-alerts:sales.total" },
  orders: { value: 137, source: "reporting-alerts:sales.orders" },
  receivables: {
    total: 268000000,
    overdue: 41500000,
    source: "finance-receivables:aging",
  },
  inventoryAlerts: {
    lowStockCount: 14,
    openAlertInstances: 3,
    source: "reporting-alerts:alerts",
  },
  okrProgress: { cycleId: "2026-Q4", progress: 0.47, source: "strategy-okr:scorecard" },
  pendingApprovals: 4,
};

let mockApprovals: ApprovalInboxItem[] = [
  {
    workflowId: "wf111111-1111-4111-8111-111111111111",
    documentId: "doc-1001",
    documentTitle: "Đơn mua hàng PO-2026-031",
    documentType: "purchase-order",
    currentStep: 2,
    stepCount: 3,
    role: "owner",
    deeplink: "/modules/purchasing/purchase-orders",
  },
];

const mockActionItems: ActionItem[] = [
  {
    key: "reporting-alerts:ai111111",
    kind: "alert",
    title: "Cảnh báo tồn kho thấp (14 SKU)",
    sourceType: "alert-instance",
    sourceId: "ai111111-1111-4111-8111-111111111111",
    deeplink: "/modules/reporting-alerts/alerts",
    severity: "warning",
    createdAt: T0,
  },
];

// ── Workspace registry ─────────────────────────────────────────────────────
export async function listWorkspaces(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WorkspaceConfig>> {
  if (USE_MOCK) return mockDelay(mockPage(mockWorkspaces, page, pageSize));
  return pageOf<WorkspaceConfig>(`${base(orgId)}/workspaces`, { page, pageSize });
}

export async function getWorkspace(
  orgId: string,
  workspaceId: string
): Promise<WorkspaceConfig> {
  if (USE_MOCK) {
    return mockDelay(mockWorkspaces.find(w => w.id === workspaceId) ?? mockWorkspaces[0]);
  }
  return merGet<WorkspaceConfig>(`${base(orgId)}/workspaces/${workspaceId}`);
}

export async function createWorkspace(
  orgId: string,
  body: Partial<WorkspaceConfig> & { role: string; title: string }
): Promise<WorkspaceConfig> {
  if (USE_MOCK) {
    const w: WorkspaceConfig = {
      id: `ws${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      widgetKeys: [],
      menuRoutes: [],
      actions: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as WorkspaceConfig;
    mockWorkspaces = [w, ...mockWorkspaces];
    return mockDelay(w);
  }
  return merPost<WorkspaceConfig>(`${base(orgId)}/workspaces`, body);
}

export async function updateWorkspace(
  orgId: string,
  workspaceId: string,
  body: Partial<WorkspaceConfig>
): Promise<WorkspaceConfig> {
  if (USE_MOCK) {
    const w = mockWorkspaces.find(x => x.id === workspaceId) ?? mockWorkspaces[0];
    Object.assign(w, body, { updatedAt: Date.now() });
    return mockDelay(w);
  }
  return merPatch<WorkspaceConfig>(`${base(orgId)}/workspaces/${workspaceId}`, body);
}

// ── Overview, briefing, approvals, action items ────────────────────────────
export async function getOverview(orgId: string): Promise<ExecutiveOverview> {
  if (USE_MOCK) return mockDelay({ ...mockOverview, asOf: Date.now() });
  return merGet<ExecutiveOverview>(`${base(orgId)}/overview`);
}

export async function getBriefing(orgId: string): Promise<ExecutiveBriefing> {
  if (USE_MOCK) {
    return mockDelay({
      generatedAt: Date.now(),
      cycleId: "2026-Q4",
      lines: [
        "Doanh thu kỳ này 482,5 triệu ₫ từ 137 đơn hàng.",
        "Công nợ quá hạn 41,5 triệu ₫ — cần nhắc nợ trong tuần.",
        "14 SKU dưới ngưỡng tồn; 3 cảnh báo đang mở.",
        "Tiến độ OKR chu kỳ 2026-Q4 đạt 47%.",
      ],
      overview: mockOverview,
      openAlerts: [
        {
          instanceId: "ai111111-1111-4111-8111-111111111111",
          metric: "inventory.lowStockCount",
          severity: "warning",
          value: 14,
          limit: 10,
        },
      ],
    });
  }
  return merGet<ExecutiveBriefing>(`${base(orgId)}/briefing`);
}

export async function listApprovals(
  orgId: string,
  filter: { approverId?: string; role?: string } = {}
): Promise<ApprovalInboxItem[]> {
  if (USE_MOCK) return mockDelay(mockApprovals);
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
  if (USE_MOCK) {
    mockApprovals = mockApprovals.filter(a => a.workflowId !== workflowId);
    return mockDelay({ decided: body.decision });
  }
  return merPost<Record<string, unknown>>(
    `${base(orgId)}/approvals/${workflowId}/decide`,
    body
  );
}

export async function listActionItems(
  orgId: string,
  filter: { actorId?: string; role?: string } = {}
): Promise<ActionItem[]> {
  if (USE_MOCK) return mockDelay(mockActionItems);
  const data: any = await merGet<any>(`${base(orgId)}/action-items`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}
