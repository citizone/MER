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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
  entries: ScorecardEntry[];
}

const base = (orgId: string) => `/orgs/${orgId}/okr`;

export const okrOrgId = (): string => getDefaultOrgId();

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
const OBJ1 = "ob111111-1111-4111-8111-111111111111";
const KR1 = "kr111111-1111-4111-8111-111111111111";
const DEC1 = "dc111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockObjectives: OkrObjective[] = [
  {
    id: OBJ1,
    tenantId: "mock",
    cycleId: "2026-Q4",
    title: "Tăng doanh thu chuỗi lên 1,2 tỷ/quý",
    description: "Tập trung kênh online và khách quay lại.",
    ownerId: "ua111111-1111-4111-8111-111111111111",
    direction: "increase",
    weight: 1,
    allocationTarget: 1200000000,
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockKeyResults: KeyResult[] = [
  {
    id: KR1,
    tenantId: "mock",
    objectiveId: OBJ1,
    title: "Doanh thu quý đạt 1,2 tỷ",
    metricKey: "sales.total",
    unit: "VND",
    direction: "increase",
    baseline: 900000000,
    target: 1200000000,
    currentValue: 1040000000,
    weight: 1,
    targetHistory: [
      { target: 1200000000, reason: "Mục tiêu đầu chu kỳ", changedAt: T0 },
    ],
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockCheckIns: OkrCheckIn[] = [
  {
    id: "ci1",
    tenantId: "mock",
    keyResultId: KR1,
    value: 1040000000,
    confidence: 0.7,
    note: "Đang bám sát kế hoạch tháng 12.",
    targetAtTime: 1200000000,
    createdAt: T0,
  },
];

let mockInitiatives: OkrInitiative[] = [
  {
    id: "in1",
    tenantId: "mock",
    objectiveId: OBJ1,
    title: "Chiến dịch livestream cuối năm",
    ownerId: "ua111111-1111-4111-8111-111111111111",
    status: "in-progress",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockDecisions: DecisionRecord[] = [
  {
    id: DEC1,
    tenantId: "mock",
    title: "Mở thêm kênh livestream bán hàng",
    keyResultId: KR1,
    targetSnapshot: 1200000000,
    hypothesis: "Livestream đóng góp thêm 15% doanh thu quý.",
    ownerId: "ua111111-1111-4111-8111-111111111111",
    reviewCycle: "2027-Q1",
    status: "open",
    createdAt: T0,
    updatedAt: T0,
  },
];

const krProgress = (kr: KeyResult): number => {
  const span =
    kr.direction === "increase"
      ? kr.target - kr.baseline
      : kr.baseline - kr.target;
  if (span <= 0) return kr.currentValue >= kr.target ? 1 : 0;
  const raw =
    kr.direction === "increase"
      ? (kr.currentValue - kr.baseline) / span
      : (kr.baseline - kr.currentValue) / span;
  return Math.max(0, Math.min(1, Math.round(raw * 10000) / 10000));
};

// ── Objectives & key results ───────────────────────────────────────────────
export async function listObjectives(
  orgId: string,
  filter: { cycleId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<OkrObjective>> {
  if (USE_MOCK) {
    const all = mockObjectives.filter(
      o => !filter.cycleId || o.cycleId === filter.cycleId
    );
    return mockDelay(mockPage(all, page, pageSize));
  }
  return pageOf<OkrObjective>(`${base(orgId)}/objectives`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getObjective(
  orgId: string,
  objectiveId: string
): Promise<OkrObjective> {
  if (USE_MOCK) {
    return mockDelay(mockObjectives.find(o => o.id === objectiveId) ?? mockObjectives[0]);
  }
  return merGet<OkrObjective>(`${base(orgId)}/objectives/${objectiveId}`);
}

export async function createObjective(
  orgId: string,
  body: Partial<OkrObjective> & { cycleId: string; title: string; ownerId: string }
): Promise<OkrObjective> {
  if (USE_MOCK) {
    const o: OkrObjective = {
      id: `ob${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      direction: "increase",
      weight: 1,
      status: "draft",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as OkrObjective;
    mockObjectives = [o, ...mockObjectives];
    return mockDelay(o);
  }
  return merPost<OkrObjective>(`${base(orgId)}/objectives`, body);
}

export async function updateObjective(
  orgId: string,
  objectiveId: string,
  body: Partial<OkrObjective>
): Promise<OkrObjective> {
  if (USE_MOCK) {
    const o = mockObjectives.find(x => x.id === objectiveId) ?? mockObjectives[0];
    Object.assign(o, body, { updatedAt: Date.now() });
    return mockDelay(o);
  }
  return merPatch<OkrObjective>(`${base(orgId)}/objectives/${objectiveId}`, body);
}

export async function deleteObjective(
  orgId: string,
  objectiveId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockObjectives = mockObjectives.filter(o => o.id !== objectiveId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/objectives/${objectiveId}`);
}

export async function listKeyResults(
  orgId: string,
  objectiveId: string
): Promise<KeyResult[]> {
  if (USE_MOCK) {
    return mockDelay(mockKeyResults.filter(k => k.objectiveId === objectiveId));
  }
  const data: any = await merGet<any>(
    `${base(orgId)}/objectives/${objectiveId}/key-results`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createKeyResult(
  orgId: string,
  objectiveId: string,
  body: Partial<KeyResult> & { title: string }
): Promise<KeyResult> {
  if (USE_MOCK) {
    const kr: KeyResult = {
      id: `kr${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      objectiveId,
      unit: "VND",
      direction: "increase",
      baseline: 0,
      target: 0,
      currentValue: 0,
      weight: 1,
      targetHistory: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as KeyResult;
    mockKeyResults = [kr, ...mockKeyResults];
    return mockDelay(kr);
  }
  return merPost<KeyResult>(
    `${base(orgId)}/objectives/${objectiveId}/key-results`,
    body
  );
}

export async function updateKeyResult(
  orgId: string,
  keyResultId: string,
  body: Partial<KeyResult> & { targetChangeReason?: string }
): Promise<KeyResult> {
  if (USE_MOCK) {
    const kr = mockKeyResults.find(x => x.id === keyResultId) ?? mockKeyResults[0];
    Object.assign(kr, body, { updatedAt: Date.now() });
    return mockDelay(kr);
  }
  return merPatch<KeyResult>(`${base(orgId)}/key-results/${keyResultId}`, body);
}

export async function listCheckIns(
  orgId: string,
  keyResultId: string
): Promise<OkrCheckIn[]> {
  if (USE_MOCK) {
    return mockDelay(mockCheckIns.filter(c => c.keyResultId === keyResultId));
  }
  const data: any = await merGet<any>(
    `${base(orgId)}/key-results/${keyResultId}/check-ins`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createCheckIn(
  orgId: string,
  keyResultId: string,
  body: { value: number; confidence: number; note?: string; blocker?: string }
): Promise<OkrCheckIn> {
  if (USE_MOCK) {
    const kr = mockKeyResults.find(x => x.id === keyResultId);
    const ci: OkrCheckIn = {
      id: `ci${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      keyResultId,
      targetAtTime: kr?.target ?? 0,
      createdAt: Date.now(),
      ...body,
    };
    mockCheckIns = [ci, ...mockCheckIns];
    if (kr) kr.currentValue = body.value;
    return mockDelay(ci);
  }
  return merPost<OkrCheckIn>(
    `${base(orgId)}/key-results/${keyResultId}/check-ins`,
    body
  );
}

export async function getCycleScorecard(
  orgId: string,
  cycleId: string
): Promise<CycleScorecard> {
  if (USE_MOCK) {
    const entries: ScorecardEntry[] = mockObjectives
      .filter(o => o.cycleId === cycleId)
      .map(objective => {
        const krs = mockKeyResults
          .filter(k => k.objectiveId === objective.id)
          .map(kr => ({
            ...kr,
            progress: krProgress(kr),
            latestCheckIn: mockCheckIns.find(c => c.keyResultId === kr.id),
          }));
        const progress =
          krs.length === 0
            ? 0
            : krs.reduce((n, k) => n + k.progress, 0) / krs.length;
        return { objective, progress, keyResults: krs };
      });
    return mockDelay({
      cycleId,
      progress:
        entries.length === 0
          ? 0
          : entries.reduce((n, e) => n + e.progress, 0) / entries.length,
      entries,
    });
  }
  return merGet<CycleScorecard>(`${base(orgId)}/cycles/${cycleId}/scorecard`);
}

// ── Initiatives ────────────────────────────────────────────────────────────
export async function listInitiatives(
  orgId: string,
  objectiveId: string
): Promise<OkrInitiative[]> {
  if (USE_MOCK) {
    return mockDelay(mockInitiatives.filter(i => i.objectiveId === objectiveId));
  }
  const data: any = await merGet<any>(
    `${base(orgId)}/objectives/${objectiveId}/initiatives`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createInitiative(
  orgId: string,
  objectiveId: string,
  body: Partial<OkrInitiative> & { title: string; ownerId: string }
): Promise<OkrInitiative> {
  if (USE_MOCK) {
    const i: OkrInitiative = {
      id: `in${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      objectiveId,
      status: "planned",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as OkrInitiative;
    mockInitiatives = [i, ...mockInitiatives];
    return mockDelay(i);
  }
  return merPost<OkrInitiative>(
    `${base(orgId)}/objectives/${objectiveId}/initiatives`,
    body
  );
}

// ── Decisions ──────────────────────────────────────────────────────────────
export async function listDecisions(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<DecisionRecord>> {
  if (USE_MOCK) return mockDelay(mockPage(mockDecisions, page, pageSize));
  return pageOf<DecisionRecord>(`${base(orgId)}/decisions`, { page, pageSize });
}

export async function createDecision(
  orgId: string,
  body: Partial<DecisionRecord> & { title: string; ownerId: string; reviewCycle: string }
): Promise<DecisionRecord> {
  if (USE_MOCK) {
    const d: DecisionRecord = {
      id: `dc${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      status: "open",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as DecisionRecord;
    mockDecisions = [d, ...mockDecisions];
    return mockDelay(d);
  }
  return merPost<DecisionRecord>(`${base(orgId)}/decisions`, body);
}

export async function reviewDecision(
  orgId: string,
  decisionId: string,
  body: { status: DecisionStatus; outcome?: DecisionOutcome; note?: string }
): Promise<DecisionRecord> {
  if (USE_MOCK) {
    const d = mockDecisions.find(x => x.id === decisionId) ?? mockDecisions[0];
    if (d) {
      d.status = body.status;
      d.outcome = body.outcome;
      d.reviewedAt = Date.now();
    }
    return mockDelay(d);
  }
  return merPost<DecisionRecord>(
    `${base(orgId)}/decisions/${decisionId}/review`,
    body
  );
}
