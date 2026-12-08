import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// performance API surface (frontend Phase 4 — HR group, FE-11 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/people/modules/performance/
// domain/performance.ts): review cycles, per-employee goals/KPIs,
// self + manager assessments, and a weighted final score (goals 70%
// + manager 30%) mapped to a rating band. The self-assessment is
// recorded for the conversation but never counts into the final
// score. Also the sales→payroll spine (Phase-2 Batch 1): commission
// rules price completed POS orders, accruals are idempotent by order
// id, and the per-salesperson KPI aggregates them by period.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type ReviewCycleStatus = "draft" | "open" | "closed";

export interface ReviewCycle {
  id: string;
  tenantId: string;
  name: string;
  period: string;
  status: ReviewCycleStatus;
  startsAt?: number;
  endsAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface PerformanceGoal {
  id: string;
  tenantId: string;
  cycleId: string;
  employeeId: string;
  title: string;
  description?: string;
  weight: number;
  target?: string;
  createdAt: number;
  updatedAt: number;
}

export interface GoalScore {
  goalId: string;
  score: number;
}

export type PerformanceRating =
  | "outstanding"
  | "good"
  | "meets"
  | "needs-improvement";

export type ReviewStatus =
  | "draft"
  | "self-submitted"
  | "manager-submitted"
  | "completed";

export interface PerformanceReview {
  id: string;
  tenantId: string;
  cycleId: string;
  employeeId: string;
  reviewerId?: string;
  status: ReviewStatus;
  selfScore?: number;
  selfGoalScores: GoalScore[];
  selfComment?: string;
  managerScore?: number;
  managerGoalScores: GoalScore[];
  managerComment?: string;
  finalScore?: number;
  rating?: PerformanceRating;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CommissionRule {
  id: string;
  tenantId: string;
  name: string;
  ratePercent: number;
  categoryId?: string;
  minOrderTotal?: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type CommissionAccrualStatus = "accrued" | "included-in-payroll";

export interface CommissionAccrual {
  id: string;
  tenantId: string;
  salespersonId: string;
  orderId: string;
  ruleId?: string;
  ratePercent: number;
  orderTotal: number;
  amount: number;
  period: string;
  status: CommissionAccrualStatus;
  payrollRunId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SalesKpi {
  salespersonId: string;
  period: string | null;
  orderCount: number;
  grossSales: number;
  commissionTotal: number;
  commissionPending: number;
  commissionIncluded: number;
}

const base = (orgId: string) => `/orgs/${orgId}/performance`;

export const perfOrgId = (): string => getDefaultOrgId();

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

async function listOf<T>(path: string, params: Record<string, unknown> = {}): Promise<T[]> {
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
const CYCLE_ID = "c1111111-1111-4111-8111-111111111111";
const EMP_ID = "b3333333-3333-4333-8333-333333333333";
const GOAL_ID = "c2222222-2222-4222-8222-222222222222";

let mockCycles: ReviewCycle[] = [
  {
    id: CYCLE_ID,
    tenantId: "mock",
    name: "Đánh giá Q4/2026",
    period: "2026-Q4",
    status: "open",
    startsAt: 1733000000000,
    createdAt: 1732900000000,
    updatedAt: 1733000000000,
  },
];

let mockGoals: PerformanceGoal[] = [
  {
    id: GOAL_ID,
    tenantId: "mock",
    cycleId: CYCLE_ID,
    employeeId: EMP_ID,
    title: "Doanh số cá nhân đạt 500 triệu",
    weight: 60,
    target: "500.000.000 ₫",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
  {
    id: "c2323232-3232-4232-8232-323232323232",
    tenantId: "mock",
    cycleId: CYCLE_ID,
    employeeId: EMP_ID,
    title: "Tỉ lệ khách quay lại ≥ 30%",
    weight: 40,
    target: "30%",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockReviews: PerformanceReview[] = [
  {
    id: "c3333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    cycleId: CYCLE_ID,
    employeeId: EMP_ID,
    status: "self-submitted",
    selfScore: 85,
    selfGoalScores: [{ goalId: GOAL_ID, score: 90 }],
    selfComment: "Hoàn thành vượt chỉ tiêu doanh số tháng 11.",
    managerGoalScores: [],
    createdAt: 1733400000000,
    updatedAt: 1733600000000,
  },
];

let mockRules: CommissionRule[] = [
  {
    id: "c4444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    name: "Hoa hồng bán lẻ chuẩn 2%",
    ratePercent: 2,
    minOrderTotal: 100000,
    active: true,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockAccruals: CommissionAccrual[] = [
  {
    id: "c5555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    salespersonId: EMP_ID,
    orderId: "order-mock-0001",
    ruleId: mockRules[0].id,
    ratePercent: 2,
    orderTotal: 21990000,
    amount: 439800,
    period: "2026-11",
    status: "accrued",
    createdAt: 1733600000000,
    updatedAt: 1733600000000,
  },
];

// ── Review cycles ──────────────────────────────────────────────────────────
export interface CycleBody {
  name: string;
  period: string;
  startsAt?: number;
  endsAt?: number;
}

export async function listCycles(orgId: string): Promise<ReviewCycle[]> {
  if (USE_MOCK) return mockDelay([...mockCycles]);
  return listOf<ReviewCycle>(`${base(orgId)}/cycles`);
}

export async function createCycle(
  orgId: string,
  body: CycleBody
): Promise<ReviewCycle> {
  if (USE_MOCK) {
    const cycle: ReviewCycle = {
      id: `c1000000-0000-4000-8000-${String(mockCycles.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "draft",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCycles = [...mockCycles, cycle];
    return mockDelay(cycle);
  }
  return merPost<ReviewCycle>(`${base(orgId)}/cycles`, body);
}

async function cycleAction(
  orgId: string,
  cycleId: string,
  action: "open" | "close"
): Promise<ReviewCycle> {
  if (USE_MOCK) {
    mockCycles = mockCycles.map(c =>
      c.id === cycleId
        ? { ...c, status: action === "open" ? ("open" as const) : ("closed" as const), updatedAt: Date.now() }
        : c
    );
    return mockDelay(mockCycles.find(c => c.id === cycleId) as ReviewCycle);
  }
  return merPost<ReviewCycle>(`${base(orgId)}/cycles/${cycleId}/${action}`, {});
}

export const openCycle = (orgId: string, cycleId: string) =>
  cycleAction(orgId, cycleId, "open");
export const closeCycle = (orgId: string, cycleId: string) =>
  cycleAction(orgId, cycleId, "close");

// ── Goals / KPIs ───────────────────────────────────────────────────────────
export interface GoalBody {
  cycleId: string;
  employeeId: string;
  title: string;
  description?: string;
  weight?: number;
  target?: string;
}

export async function listGoals(
  orgId: string,
  filter: { cycleId?: string; employeeId?: string } = {}
): Promise<PerformanceGoal[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockGoals.filter(
        g =>
          (!filter.cycleId || g.cycleId === filter.cycleId) &&
          (!filter.employeeId || g.employeeId === filter.employeeId)
      )
    );
  }
  return listOf<PerformanceGoal>(`${base(orgId)}/goals`, filter);
}

export async function createGoal(
  orgId: string,
  body: GoalBody
): Promise<PerformanceGoal> {
  if (USE_MOCK) {
    const goal: PerformanceGoal = {
      id: `c2000000-0000-4000-8000-${String(mockGoals.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      weight: body.weight ?? 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockGoals = [...mockGoals, goal];
    return mockDelay(goal);
  }
  return merPost<PerformanceGoal>(`${base(orgId)}/goals`, body);
}

// ── Reviews ────────────────────────────────────────────────────────────────
export async function listReviews(
  orgId: string,
  filter: { cycleId?: string; employeeId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PerformanceReview>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockReviews.filter(
          r =>
            (!filter.cycleId || r.cycleId === filter.cycleId) &&
            (!filter.employeeId || r.employeeId === filter.employeeId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PerformanceReview>(`${base(orgId)}/reviews`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getReview(
  orgId: string,
  reviewId: string
): Promise<PerformanceReview> {
  if (USE_MOCK) {
    return mockDelay(mockReviews.find(r => r.id === reviewId) as PerformanceReview);
  }
  return merGet<PerformanceReview>(`${base(orgId)}/reviews/${reviewId}`);
}

export async function createReview(
  orgId: string,
  body: { cycleId: string; employeeId: string; reviewerId?: string }
): Promise<PerformanceReview> {
  if (USE_MOCK) {
    const review: PerformanceReview = {
      id: `c3000000-0000-4000-8000-${String(mockReviews.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "draft",
      selfGoalScores: [],
      managerGoalScores: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockReviews = [...mockReviews, review];
    return mockDelay(review);
  }
  return merPost<PerformanceReview>(`${base(orgId)}/reviews`, body);
}

export interface AssessmentBody {
  score?: number;
  goalScores?: GoalScore[];
  comment?: string;
  reviewerId?: string;
}

export async function submitSelfAssessment(
  orgId: string,
  reviewId: string,
  body: AssessmentBody
): Promise<PerformanceReview> {
  if (USE_MOCK) {
    mockReviews = mockReviews.map(r =>
      r.id === reviewId
        ? {
            ...r,
            status: "self-submitted" as const,
            selfScore: body.score,
            selfGoalScores: body.goalScores ?? r.selfGoalScores,
            selfComment: body.comment,
            updatedAt: Date.now(),
          }
        : r
    );
    return mockDelay(mockReviews.find(r => r.id === reviewId) as PerformanceReview);
  }
  return merPost<PerformanceReview>(
    `${base(orgId)}/reviews/${reviewId}/self-assessment`,
    body
  );
}

export async function submitManagerReview(
  orgId: string,
  reviewId: string,
  body: AssessmentBody
): Promise<PerformanceReview> {
  if (USE_MOCK) {
    mockReviews = mockReviews.map(r =>
      r.id === reviewId
        ? {
            ...r,
            status: "manager-submitted" as const,
            managerScore: body.score,
            managerGoalScores: body.goalScores ?? r.managerGoalScores,
            managerComment: body.comment,
            reviewerId: body.reviewerId ?? r.reviewerId,
            updatedAt: Date.now(),
          }
        : r
    );
    return mockDelay(mockReviews.find(r => r.id === reviewId) as PerformanceReview);
  }
  return merPost<PerformanceReview>(
    `${base(orgId)}/reviews/${reviewId}/manager-review`,
    body
  );
}

export async function completeReview(
  orgId: string,
  reviewId: string
): Promise<PerformanceReview> {
  if (USE_MOCK) {
    mockReviews = mockReviews.map(r => {
      if (r.id !== reviewId) return r;
      const goals = mockGoals.filter(g => g.cycleId === r.cycleId && g.employeeId === r.employeeId);
      let goalScore: number | undefined;
      if (r.managerGoalScores.length > 0) {
        let weighted = 0;
        let weights = 0;
        for (const g of goals) {
          const scored = r.managerGoalScores.find(s => s.goalId === g.id);
          if (!scored) continue;
          weighted += scored.score * g.weight;
          weights += g.weight;
        }
        if (weights > 0) goalScore = weighted / weights;
      }
      const raw =
        goalScore !== undefined && r.managerScore !== undefined
          ? goalScore * 0.7 + r.managerScore * 0.3
          : (goalScore ?? r.managerScore);
      const finalScore = raw === undefined ? undefined : Math.round(raw * 10) / 10;
      const rating: PerformanceRating | undefined =
        finalScore === undefined
          ? undefined
          : finalScore >= 90
            ? "outstanding"
            : finalScore >= 75
              ? "good"
              : finalScore >= 60
                ? "meets"
                : "needs-improvement";
      return {
        ...r,
        status: "completed" as const,
        finalScore,
        rating,
        completedAt: Date.now(),
        updatedAt: Date.now(),
      };
    });
    return mockDelay(mockReviews.find(r => r.id === reviewId) as PerformanceReview);
  }
  return merPost<PerformanceReview>(`${base(orgId)}/reviews/${reviewId}/complete`, {});
}

export async function getEmployeeHistory(
  orgId: string,
  employeeId: string
): Promise<PerformanceReview[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockReviews.filter(r => r.employeeId === employeeId && r.status === "completed")
    );
  }
  return listOf<PerformanceReview>(`${base(orgId)}/employees/${employeeId}/history`);
}

// ── Commission rules (settings) ────────────────────────────────────────────
export interface CommissionRuleBody {
  name: string;
  ratePercent: number;
  categoryId?: string;
  minOrderTotal?: number;
}

export async function listCommissionRules(orgId: string): Promise<CommissionRule[]> {
  if (USE_MOCK) return mockDelay([...mockRules]);
  return listOf<CommissionRule>(`${base(orgId)}/commission-rules`);
}

export async function createCommissionRule(
  orgId: string,
  body: CommissionRuleBody
): Promise<CommissionRule> {
  if (USE_MOCK) {
    const rule: CommissionRule = {
      id: `c4000000-0000-4000-8000-${String(mockRules.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockRules = [...mockRules, rule];
    return mockDelay(rule);
  }
  return merPost<CommissionRule>(`${base(orgId)}/commission-rules`, body);
}

export async function updateCommissionRule(
  orgId: string,
  ruleId: string,
  body: Partial<CommissionRuleBody> & { active?: boolean }
): Promise<CommissionRule> {
  if (USE_MOCK) {
    mockRules = mockRules.map(r =>
      r.id === ruleId ? { ...r, ...body, updatedAt: Date.now() } : r
    );
    return mockDelay(mockRules.find(r => r.id === ruleId) as CommissionRule);
  }
  return merPatch<CommissionRule>(`${base(orgId)}/commission-rules/${ruleId}`, body);
}

export async function deleteCommissionRule(
  orgId: string,
  ruleId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockRules = mockRules.filter(r => r.id !== ruleId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/commission-rules/${ruleId}`, {
    data: {},
  });
}

// ── Commission accruals (logs) + sales KPI ─────────────────────────────────
export async function listCommissionAccruals(
  orgId: string,
  filter: {
    salespersonId?: string;
    period?: string;
    status?: CommissionAccrualStatus;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CommissionAccrual>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockAccruals.filter(
          a =>
            (!filter.salespersonId || a.salespersonId === filter.salespersonId) &&
            (!filter.period || a.period === filter.period) &&
            (!filter.status || a.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<CommissionAccrual>(`${base(orgId)}/commission-accruals`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getSalesKpi(
  orgId: string,
  employeeId: string,
  period?: string
): Promise<SalesKpi> {
  if (USE_MOCK) {
    const rows = mockAccruals.filter(
      a => a.salespersonId === employeeId && (!period || a.period === period)
    );
    return mockDelay({
      salespersonId: employeeId,
      period: period ?? null,
      orderCount: rows.length,
      grossSales: rows.reduce((s, a) => s + a.orderTotal, 0),
      commissionTotal: rows.reduce((s, a) => s + a.amount, 0),
      commissionPending: rows
        .filter(a => a.status === "accrued")
        .reduce((s, a) => s + a.amount, 0),
      commissionIncluded: rows
        .filter(a => a.status === "included-in-payroll")
        .reduce((s, a) => s + a.amount, 0),
    });
  }
  return merGet<SalesKpi>(`${base(orgId)}/salespeople/${employeeId}/sales-kpi`, {
    params: { period },
  });
}
