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

const CYCLE_ID = "c1111111-1111-4111-8111-111111111111";
const EMP_ID = "b3333333-3333-4333-8333-333333333333";
const GOAL_ID = "c2222222-2222-4222-8222-222222222222";

// ── Review cycles ──────────────────────────────────────────────────────────
export interface CycleBody {
  name: string;
  period: string;
  startsAt?: number;
  endsAt?: number;
}

export async function listCycles(orgId: string): Promise<ReviewCycle[]> {
    return listOf<ReviewCycle>(`${base(orgId)}/cycles`);
}

export async function createCycle(
  orgId: string,
  body: CycleBody
): Promise<ReviewCycle> {
    return merPost<ReviewCycle>(`${base(orgId)}/cycles`, body);
}

async function cycleAction(
  orgId: string,
  cycleId: string,
  action: "open" | "close"
): Promise<ReviewCycle> {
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
    return listOf<PerformanceGoal>(`${base(orgId)}/goals`, filter);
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
    return merGet<PerformanceReview>(`${base(orgId)}/reviews/${reviewId}`);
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
    `${base(orgId)}/reviews/${reviewId}/self-assessment`,
    body
  );
}

export async function submitManagerReview(
  orgId: string,
  reviewId: string,
  body: AssessmentBody
): Promise<PerformanceReview> {
    return merPost<PerformanceReview>(
    `${base(orgId)}/reviews/${reviewId}/manager-review`,
    body
  );
}

export async function completeReview(
  orgId: string,
  reviewId: string
): Promise<PerformanceReview> {
    return merPost<PerformanceReview>(`${base(orgId)}/reviews/${reviewId}/complete`, {});
}

export async function getEmployeeHistory(
  orgId: string,
  employeeId: string
): Promise<PerformanceReview[]> {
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
    return listOf<CommissionRule>(`${base(orgId)}/commission-rules`);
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
    return merPatch<CommissionRule>(`${base(orgId)}/commission-rules/${ruleId}`, body);
}

export async function deleteCommissionRule(
  orgId: string,
  ruleId: string
): Promise<{ deleted: boolean }> {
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
    return merGet<SalesKpi>(`${base(orgId)}/salespeople/${employeeId}/sales-kpi`, {
    params: { period },
  });
}
