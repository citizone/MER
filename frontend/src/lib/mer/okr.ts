import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// strategy-okr API surface (frontend Phase 6 — FE-15).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// strategy-okr/domain/strategy-okr.ts): objectives, key results with
// versioned target history, check-ins that snapshot the target in
// force, initiatives (other modules' objects referenced by id only)
// and the executive decision log. Progress is the backend's
// deterministic function of baseline/target/current — the screens
// render the scorecard the API computes, never a local re-invention.
//
// ─────────────────────────────────────────────────────────────────────────────

export type OkrDirection = "increase" | "decrease";
export type ObjectiveStatus = "draft" | "active" | "closed";

export interface OkrObjective {
  id: string;
  tenantId: string;
  cycleId: string;
  title: string;
  description?: string;
  ownerId: string;
  parentObjectiveId?: string;
  unit?: string;
  direction: OkrDirection;
  weight: number;
  allocationTarget?: number;
  status: ObjectiveStatus;
  createdAt: number;
  updatedAt: number;
}

export interface TargetChange {
  target: number;
  reason: string;
  changedBy?: string;
  changedAt: number;
}

export interface KeyResult {
  id: string;
  tenantId: string;
  objectiveId: string;
  title: string;
  metricKey?: string;
  unit: string;
  direction: OkrDirection;
  baseline: number;
  target: number;
  currentValue: number;
  weight: number;
  targetHistory: TargetChange[];
  createdAt: number;
  updatedAt: number;
}

export interface OkrCheckIn {
  id: string;
  tenantId: string;
  keyResultId: string;
  value: number;
  confidence: number;
  note?: string;
  blocker?: string;
  targetAtTime: number;
  recordedBy?: string;
  createdAt: number;
}

export type InitiativeStatus = "planned" | "in-progress" | "done" | "dropped";

export interface OkrInitiative {
  id: string;
  tenantId: string;
  objectiveId: string;
  title: string;
  ownerId: string;
  status: InitiativeStatus;
  linkedProjectId?: string;
  linkedTaskId?: string;
  linkedCampaignId?: string;
  createdAt: number;
  updatedAt: number;
}

export type DecisionStatus = "open" | "continued" | "adjusted" | "stopped";
export type DecisionOutcome = "achieved" | "missed";

export interface DecisionRecord {
  id: string;
  tenantId: string;
  title: string;
  keyResultId?: string;
  kpiMetric?: string;
  targetSnapshot?: number;
  hypothesis?: string;
  evidenceSource?: string;
  ownerId: string;
  reviewCycle: string;
  status: DecisionStatus;
  outcome?: DecisionOutcome;
  previousDecisionId?: string;
  followUpDecisionId?: string;
  createdAt: number;
  updatedAt: number;
  reviewedAt?: number;
}

export interface ScorecardKeyResult extends KeyResult {
  progress: number;
  latestCheckIn?: OkrCheckIn;
}

export interface ScorecardEntry {
  objective: OkrObjective;
  progress: number;
  keyResults: ScorecardKeyResult[];
}

export interface CycleScorecard {
  cycleId: string;
  progress: number;
  objectives: ScorecardEntry[];
}

export interface ObjectiveView {
  objective: OkrObjective;
  progress: number;
  keyResults: (KeyResult & { progress: number })[];
  children: { objectiveId: string; allocationTarget?: number }[];
  allocation: { target?: number; allocated: number; remaining?: number };
}

const base = (orgId: string) => `/orgs/${orgId}/okr`;

export const okrOrgId = (): string => getDefaultOrgId();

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



// ── Objectives & key results ───────────────────────────────────────────────
export async function listObjectives(
  orgId: string,
  filter: { cycleId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<OkrObjective>> {
  const data: any = await merGet<any>(`${base(orgId)}/objectives`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<OkrObjective>(data, page, pageSize);
}

export async function getObjective(
  orgId: string,
  objectiveId: string
): Promise<ObjectiveView> {
    return merGet<ObjectiveView>(`${base(orgId)}/objectives/${encodeURIComponent(objectiveId)}`);
}

export async function createObjective(
  orgId: string,
  body: Partial<OkrObjective> & { cycleId: string; title: string; ownerId: string }
): Promise<OkrObjective> {
    return merPost<OkrObjective>(`${base(orgId)}/objectives`, body);
}

export async function updateObjective(
  orgId: string,
  objectiveId: string,
  body: Partial<OkrObjective>
): Promise<OkrObjective> {
    return merPatch<OkrObjective>(`${base(orgId)}/objectives/${encodeURIComponent(objectiveId)}`, body);
}

export async function deleteObjective(
  orgId: string,
  objectiveId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/objectives/${encodeURIComponent(objectiveId)}`);
}

export async function listKeyResults(
  orgId: string,
  objectiveId: string
): Promise<KeyResult[]> {
    const data: any = await merGet<any>(
    `${base(orgId)}/objectives/${encodeURIComponent(objectiveId)}/key-results`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createKeyResult(
  orgId: string,
  objectiveId: string,
  body: Partial<KeyResult> & { title: string }
): Promise<KeyResult> {
    return merPost<KeyResult>(
    `${base(orgId)}/objectives/${encodeURIComponent(objectiveId)}/key-results`,
    body
  );
}

export async function updateKeyResult(
  orgId: string,
  keyResultId: string,
  body: Partial<KeyResult> & { targetChangeReason?: string }
): Promise<KeyResult> {
    return merPatch<KeyResult>(`${base(orgId)}/key-results/${encodeURIComponent(keyResultId)}`, body);
}

export async function listCheckIns(
  orgId: string,
  keyResultId: string
): Promise<OkrCheckIn[]> {
    const data: any = await merGet<any>(
    `${base(orgId)}/key-results/${encodeURIComponent(keyResultId)}/check-ins`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createCheckIn(
  orgId: string,
  keyResultId: string,
  body: { value: number; confidence: number; note?: string; blocker?: string }
): Promise<OkrCheckIn> {
    return merPost<OkrCheckIn>(
    `${base(orgId)}/key-results/${encodeURIComponent(keyResultId)}/check-ins`,
    body
  );
}

export async function getCycleScorecard(
  orgId: string,
  cycleId: string
): Promise<CycleScorecard> {
    return merGet<CycleScorecard>(`${base(orgId)}/cycles/${encodeURIComponent(cycleId)}/scorecard`);
}

// ── Initiatives ────────────────────────────────────────────────────────────
export async function listInitiatives(
  orgId: string,
  objectiveId: string
): Promise<OkrInitiative[]> {
    const data: any = await merGet<any>(
    `${base(orgId)}/objectives/${encodeURIComponent(objectiveId)}/initiatives`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createInitiative(
  orgId: string,
  objectiveId: string,
  body: Partial<OkrInitiative> & { title: string; ownerId: string }
): Promise<OkrInitiative> {
    return merPost<OkrInitiative>(
    `${base(orgId)}/objectives/${encodeURIComponent(objectiveId)}/initiatives`,
    body
  );
}

// ── Decisions ──────────────────────────────────────────────────────────────
export async function listDecisions(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<DecisionRecord>> {
  const data: any = await merGet<any>(`${base(orgId)}/decisions`, {
    params: { page, pageSize },
  });
  return toPage<DecisionRecord>(data, page, pageSize);
}

export async function createDecision(
  orgId: string,
  body: Partial<DecisionRecord> & { title: string; ownerId: string; reviewCycle: string }
): Promise<DecisionRecord> {
    return merPost<DecisionRecord>(`${base(orgId)}/decisions`, body);
}

export type DecisionReviewAction = "continue" | "adjust" | "stop";

export interface ReviewDecisionResult {
  decision: DecisionRecord;
  followUp?: DecisionRecord;
}

export async function reviewDecision(
  orgId: string,
  decisionId: string,
  body: {
    status: DecisionStatus;
    outcome: DecisionOutcome;
    nextReviewCycle?: string;
  }
): Promise<ReviewDecisionResult> {
  const action: DecisionReviewAction =
    body.status === "adjusted"
      ? "adjust"
      : body.status === "stopped"
        ? "stop"
        : "continue";
  return merPost<ReviewDecisionResult>(
    `${base(orgId)}/decisions/${encodeURIComponent(decisionId)}/review`,
    {
      outcome: body.outcome,
      action,
      nextReviewCycle: body.nextReviewCycle,
    }
  );
}

// ── KPI sync, scenario simulation, verification board ─────────────────────
export interface KpiSyncResult {
  syncedAt: number;
  updated: {
    keyResultId: string;
    metricKey: string;
    value: number;
    progress: number;
    checkInId: string;
  }[];
  unmatched: string[];
}

export async function syncKpis(
  orgId: string,
  body: {
    metrics: { metricKey: string; value: number }[];
    confidence?: number;
  }
): Promise<KpiSyncResult> {
  return merPost<KpiSyncResult>(`${base(orgId)}/kpi-sync`, body);
}

export interface ScenarioSimulation {
  base: { revenue: number; cost: number; profit: number };
  scenarios: {
    name: string;
    revenue: number;
    cost: number;
    profit: number;
    marginPct: number;
    profitDeltaVsBase: number;
  }[];
}

export async function simulateScenarios(
  orgId: string,
  body: {
    baseRevenue: number;
    baseCost: number;
    scenarios: {
      name: string;
      revenueChangePct: number;
      costChangePct: number;
    }[];
  }
): Promise<ScenarioSimulation> {
  return merPost<ScenarioSimulation>(
    `${base(orgId)}/scenarios/simulate`,
    body
  );
}

export interface DecisionVerificationBoard {
  generatedAt: number;
  total: number;
  awaitingVerification: number;
  rows: {
    decisionId: string;
    title: string;
    status: DecisionStatus;
    outcome?: DecisionOutcome;
    reviewCycle: string;
    ownerId: string;
    needsVerification: boolean;
    targetSnapshot?: number;
    currentValue?: number;
    target?: number;
    progress?: number;
    followUpDecisionId?: string;
    reviewedAt?: number;
  }[];
}

export async function getDecisionVerificationBoard(
  orgId: string,
  cycleId?: string
): Promise<DecisionVerificationBoard> {
  return merGet<DecisionVerificationBoard>(
    `${base(orgId)}/decisions/verification-board`,
    { params: { cycleId } }
  );
}
