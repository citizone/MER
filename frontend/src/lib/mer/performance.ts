import {
  merDelete,
  merGet,
  merPatch,
  merPost,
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

function toPage<T>(data: any, page: number, pageSize: number): PageResult<T> {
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

function toList<T>(data: any): T[] {
  return Array.isArray(data) ? data : (data?.items ?? []);
}


// ── Review cycles ──────────────────────────────────────────────────────────
export interface CycleBody {
  name: string;
  period: string;
  startsAt?: number;
  endsAt?: number;
}

export async function listCycles(orgId: string): Promise<ReviewCycle[]> {
    const data: any = await merGet<any>(`${base(orgId)}/cycles`);
  return toList<ReviewCycle>(data);
}

export async function createCycle(
  orgId: string,
  body: CycleBody
): Promise<ReviewCycle> {
    return merPost<ReviewCycle>(`${base(orgId)}/cycles`, body);
}

export async function openCycle(
  orgId: string,
  cycleId: string
): Promise<ReviewCycle> {
  return merPost<ReviewCycle>(`${base(orgId)}/cycles/${encodeURIComponent(cycleId)}/open`, {});
}

export async function closeCycle(
  orgId: string,
  cycleId: string
): Promise<ReviewCycle> {
  return merPost<ReviewCycle>(`${base(orgId)}/cycles/${encodeURIComponent(cycleId)}/close`, {});
}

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
    const data: any = await merGet<any>(`${base(orgId)}/goals`, { params: filter });
  return toList<PerformanceGoal>(data);
}

export async function createGoal(
  orgId: string,
  body: GoalBody
): Promise<PerformanceGoal> {
    return merPost<PerformanceGoal>(`${base(orgId)}/goals`, body);
}

// ── Reviews ────────────────────────────────────────────────────────────────
export async function listReviews(
  orgId: string,
  filter: { cycleId?: string; employeeId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PerformanceReview>> {
  const data: any = await merGet<any>(`${base(orgId)}/reviews`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<PerformanceReview>(data, page, pageSize);
}

export async function getReview(
  orgId: string,
  reviewId: string
): Promise<PerformanceReview> {
    return merGet<PerformanceReview>(`${base(orgId)}/reviews/${encodeURIComponent(reviewId)}`);
}

export async function createReview(
  orgId: string,
  body: { cycleId: string; employeeId: string; reviewerId?: string }
): Promise<PerformanceReview> {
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
    return merPost<PerformanceReview>(
    `${base(orgId)}/reviews/${encodeURIComponent(reviewId)}/self-assessment`,
    body
  );
}

export async function submitManagerReview(
  orgId: string,
  reviewId: string,
  body: AssessmentBody
): Promise<PerformanceReview> {
    return merPost<PerformanceReview>(
    `${base(orgId)}/reviews/${encodeURIComponent(reviewId)}/manager-review`,
    body
  );
}

export async function completeReview(
  orgId: string,
  reviewId: string
): Promise<PerformanceReview> {
    return merPost<PerformanceReview>(`${base(orgId)}/reviews/${encodeURIComponent(reviewId)}/complete`, {});
}

export async function getEmployeeHistory(
  orgId: string,
  employeeId: string
): Promise<PerformanceReview[]> {
  const data: any = await merGet<any>(
    `${base(orgId)}/employees/${encodeURIComponent(employeeId)}/history`
  );
  return toList<PerformanceReview>(data);
}

// ── Commission rules (settings) ────────────────────────────────────────────
export interface CommissionRuleBody {
  name: string;
  ratePercent: number;
  categoryId?: string;
  minOrderTotal?: number;
}

export async function listCommissionRules(orgId: string): Promise<CommissionRule[]> {
    const data: any = await merGet<any>(`${base(orgId)}/commission-rules`);
  return toList<CommissionRule>(data);
}

export async function createCommissionRule(
  orgId: string,
  body: CommissionRuleBody
): Promise<CommissionRule> {
    return merPost<CommissionRule>(`${base(orgId)}/commission-rules`, body);
}

export async function updateCommissionRule(
  orgId: string,
  ruleId: string,
  body: Partial<CommissionRuleBody> & { active?: boolean }
): Promise<CommissionRule> {
    return merPatch<CommissionRule>(`${base(orgId)}/commission-rules/${encodeURIComponent(ruleId)}`, body);
}

export async function deleteCommissionRule(
  orgId: string,
  ruleId: string
): Promise<CommissionRule> {
    return merDelete<CommissionRule>(`${base(orgId)}/commission-rules/${encodeURIComponent(ruleId)}`, {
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
  const data: any = await merGet<any>(`${base(orgId)}/commission-accruals`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<CommissionAccrual>(data, page, pageSize);
}

export async function getSalesKpi(
  orgId: string,
  employeeId: string,
  period?: string
): Promise<SalesKpi> {
    return merGet<SalesKpi>(`${base(orgId)}/salespeople/${encodeURIComponent(employeeId)}/sales-kpi`, {
    params: { period },
  });
}

// ── Detail getters, KPI summaries, alerts, quick assessments, PIP ─────────
export async function getCycle(
  orgId: string,
  cycleId: string
): Promise<ReviewCycle> {
  return merGet<ReviewCycle>(`${base(orgId)}/cycles/${encodeURIComponent(cycleId)}`);
}

export async function getGoal(
  orgId: string,
  goalId: string
): Promise<PerformanceGoal> {
  return merGet<PerformanceGoal>(`${base(orgId)}/goals/${encodeURIComponent(goalId)}`);
}

export async function getCommissionRule(
  orgId: string,
  ruleId: string
): Promise<CommissionRule> {
  return merGet<CommissionRule>(`${base(orgId)}/commission-rules/${encodeURIComponent(ruleId)}`);
}

export interface EmployeeKpiSummary {
  employeeId: string;
  period: string | null;
  sales: SalesKpi;
  reviews: {
    completedCount: number;
    latestFinalScore: number | null;
    latestRating: PerformanceRating | null;
    previousFinalScore: number | null;
    scoreTrend: number | null;
    averageFinalScore: number | null;
  };
  goals: {
    totalGoals: number;
    latestCycleGoalCount: number;
    latestGoalScore: number | null;
  };
  quickAssessments: {
    count: number;
    latestScore: number | null;
    averageScore: number | null;
  };
  dataSources: string[];
  computedAt: number;
}

export async function listEmployeeKpis(
  orgId: string,
  period?: string
): Promise<EmployeeKpiSummary[]> {
  const data: any = await merGet<any>(`${base(orgId)}/kpi/employees`, {
    params: { period },
  });
  return toList<EmployeeKpiSummary>(data);
}

export async function getEmployeeKpi(
  orgId: string,
  employeeId: string,
  period?: string
): Promise<EmployeeKpiSummary> {
  return merGet<EmployeeKpiSummary>(
    `${base(orgId)}/kpi/employees/${encodeURIComponent(employeeId)}`,
    { params: { period } }
  );
}

export interface PerformanceAlert {
  employeeId: string;
  type: "outstanding" | "resignation-risk";
  severity: "info" | "warning" | "critical";
  reasons: {
    code: string;
    message: string;
    messageKey?: string;
    messageParams?: Record<string, string | number>;
    metrics: Record<string, number>;
  }[];
  latestFinalScore: number | null;
  latestRating: PerformanceRating | null;
  computedAt: number;
}

export async function listPerformanceAlerts(
  orgId: string
): Promise<PerformanceAlert[]> {
  const data: any = await merGet<any>(`${base(orgId)}/alerts`);
  return toList<PerformanceAlert>(data);
}

export interface QuickAssessment {
  id: string;
  tenantId: string;
  employeeId: string;
  reviewerId?: string;
  score: number;
  strengths?: string;
  concerns?: string;
  createdAt: number;
  updatedAt: number;
}

export async function createQuickAssessment(
  orgId: string,
  body: {
    employeeId: string;
    reviewerId?: string;
    score: number;
    strengths?: string;
    concerns?: string;
  }
): Promise<QuickAssessment> {
  return merPost<QuickAssessment>(`${base(orgId)}/quick-assessments`, body);
}

export async function listQuickAssessments(
  orgId: string,
  filter: { employeeId?: string } = {}
): Promise<QuickAssessment[]> {
  const data: any = await merGet<any>(`${base(orgId)}/quick-assessments`, {
    params: filter,
  });
  return toList<QuickAssessment>(data);
}

export interface ImprovementAction {
  id: string;
  title: string;
  dueAt?: number;
  status: "pending" | "done";
  completedAt?: number;
}

export interface ImprovementPlan {
  id: string;
  tenantId: string;
  employeeId: string;
  reviewId?: string;
  title: string;
  reason: string;
  actions: ImprovementAction[];
  checkIns: {
    at: number;
    by?: string;
    note: string;
    progressPercent: number;
    completedActionIds: string[];
  }[];
  status: "active" | "completed" | "cancelled";
  createdBy?: string;
  dueAt?: number;
  completedAt?: number;
  cancelledAt?: number;
  createdAt: number;
  updatedAt: number;
}

export async function createImprovementPlan(
  orgId: string,
  body: {
    employeeId: string;
    reviewId?: string;
    title: string;
    reason: string;
    actions: { title: string; dueAt?: number }[];
    createdBy?: string;
    dueAt?: number;
  }
): Promise<ImprovementPlan> {
  return merPost<ImprovementPlan>(`${base(orgId)}/improvement-plans`, body);
}

export async function listImprovementPlans(
  orgId: string,
  filter: { employeeId?: string; status?: string } = {}
): Promise<ImprovementPlan[]> {
  const data: any = await merGet<any>(`${base(orgId)}/improvement-plans`, {
    params: filter,
  });
  return toList<ImprovementPlan>(data);
}

export async function getImprovementPlan(
  orgId: string,
  planId: string
): Promise<ImprovementPlan> {
  return merGet<ImprovementPlan>(`${base(orgId)}/improvement-plans/${encodeURIComponent(planId)}`);
}

export async function checkInImprovementPlan(
  orgId: string,
  planId: string,
  body: {
    note: string;
    progressPercent: number;
    completedActionIds?: string[];
    by?: string;
  }
): Promise<ImprovementPlan> {
  return merPost<ImprovementPlan>(
    `${base(orgId)}/improvement-plans/${encodeURIComponent(planId)}/check-ins`,
    body
  );
}

export async function completeImprovementPlan(
  orgId: string,
  planId: string
): Promise<ImprovementPlan> {
  return merPost<ImprovementPlan>(
    `${base(orgId)}/improvement-plans/${encodeURIComponent(planId)}/complete`,
    {}
  );
}

export async function cancelImprovementPlan(
  orgId: string,
  planId: string
): Promise<ImprovementPlan> {
  return merPost<ImprovementPlan>(
    `${base(orgId)}/improvement-plans/${encodeURIComponent(planId)}/cancel`,
    {}
  );
}
