import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// release-progress API surface (frontend Phase 6 — FE-15).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// release-progress/domain/release-progress.ts): a release is a
// versioned delivery unit decided by quality gates; each gate is a
// checklist item with an explicit sign-off and, for data gates, an
// expected-vs-actual snapshot whose mismatches are stored as
// deviations and block a "passed" sign-off (REL-02-T2). Progress is
// the backend's deterministic rollup of gate states.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type ReleaseStatus = "planning" | "in-gates" | "released" | "postponed";

export interface Release {
  id: string;
  tenantId: string;
  version: string;
  title: string;
  status: ReleaseStatus;
  targetDate?: number;
  createdAt: number;
  updatedAt: number;
}

export type GateStatus = "pending" | "passed" | "failed" | "waived";

export interface GateDeviation {
  field: string;
  expected: number;
  actual: number;
}

export interface ReleaseGate {
  id: string;
  tenantId: string;
  releaseId: string;
  gateKey: string;
  title: string;
  required: boolean;
  status: GateStatus;
  evidenceRef?: string;
  deviationNote?: string;
  deviations: GateDeviation[];
  signedOffBy?: string;
  signedOffAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface GateTemplate {
  gateKey: string;
  title: string;
  card: string;
  required: boolean;
}

export interface ReleaseProgress {
  releaseId: string;
  totalGates: number;
  passed: number;
  failed: number;
  waived: number;
  pending: number;
  requiredTotal: number;
  requiredPassed: number;
  progressPct: number;
  readyToRelease: boolean;
}

export interface ReleaseNotes {
  releaseId: string;
  version: string;
  lines?: string[];
  gates?: { gateKey: string; title: string; status: GateStatus }[];
  [key: string]: unknown;
}

const base = (orgId: string) => `/orgs/${orgId}/release`;

export const releaseOrgId = (): string => getDefaultOrgId();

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
const REL1 = "rl111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

const mockTemplates: GateTemplate[] = [
  { gateKey: "security-tenant-rbac", title: "Gate bảo mật tenant và RBAC", card: "REL-01", required: true },
  { gateKey: "e2e-transactions", title: "Gate giao dịch end-to-end", card: "REL-02", required: true },
  { gateKey: "backup-migration-rollback", title: "Gate backup, migration và rollback", card: "REL-03", required: true },
  { gateKey: "data-import", title: "Gate import dữ liệu", card: "REL-04", required: true },
  { gateKey: "kpi-baseline-pilot", title: "Baseline KPI và chạy pilot có kiểm soát", card: "REL-05", required: true },
  { gateKey: "invoice-connector", title: "Gate phát hành connector hóa đơn", card: "REL-06", required: true },
];

let mockReleases: Release[] = [
  {
    id: REL1,
    tenantId: "mock",
    version: "2026.12",
    title: "Phát hành tháng 12/2026 — Phase 2",
    status: "in-gates",
    targetDate: T0 + 14 * 86400000,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockGates: ReleaseGate[] = mockTemplates.map((t, i) => ({
  id: `gt${i + 1}`,
  tenantId: "mock",
  releaseId: REL1,
  gateKey: t.gateKey,
  title: t.title,
  required: t.required,
  status: i === 0 ? "passed" : "pending",
  deviations: [],
  signedOffBy: i === 0 ? "ua111111-1111-4111-8111-111111111111" : undefined,
  signedOffAt: i === 0 ? T0 : undefined,
  createdAt: T0,
  updatedAt: T0,
}));

// ── Templates & releases ───────────────────────────────────────────────────
export async function listGateTemplates(orgId: string): Promise<GateTemplate[]> {
  if (USE_MOCK) return mockDelay(mockTemplates);
  const data: any = await merGet<any>(`${base(orgId)}/gate-templates`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listReleases(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<Release>> {
  if (USE_MOCK) return mockDelay(mockPage(mockReleases, page, pageSize));
  return pageOf<Release>(`${base(orgId)}/releases`, { page, pageSize });
}

export async function getRelease(
  orgId: string,
  releaseId: string
): Promise<Release> {
  if (USE_MOCK) {
    return mockDelay(mockReleases.find(r => r.id === releaseId) ?? mockReleases[0]);
  }
  return merGet<Release>(`${base(orgId)}/releases/${releaseId}`);
}

export async function createRelease(
  orgId: string,
  body: { version: string; title: string; targetDate?: number }
): Promise<Release> {
  if (USE_MOCK) {
    const r: Release = {
      id: `rl${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      status: "planning",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockReleases = [r, ...mockReleases];
    return mockDelay(r);
  }
  return merPost<Release>(`${base(orgId)}/releases`, body);
}

export async function updateRelease(
  orgId: string,
  releaseId: string,
  body: Partial<Release>
): Promise<Release> {
  if (USE_MOCK) {
    const r = mockReleases.find(x => x.id === releaseId) ?? mockReleases[0];
    Object.assign(r, body, { updatedAt: Date.now() });
    return mockDelay(r);
  }
  return merPatch<Release>(`${base(orgId)}/releases/${releaseId}`, body);
}

// ── Gates ──────────────────────────────────────────────────────────────────
export async function listGates(
  orgId: string,
  releaseId: string
): Promise<ReleaseGate[]> {
  if (USE_MOCK) {
    return mockDelay(mockGates.filter(g => g.releaseId === releaseId));
  }
  const data: any = await merGet<any>(`${base(orgId)}/releases/${releaseId}/gates`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function addGate(
  orgId: string,
  releaseId: string,
  body: { gateKey: string; title: string; required?: boolean }
): Promise<ReleaseGate> {
  if (USE_MOCK) {
    const g: ReleaseGate = {
      id: `gt${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      releaseId,
      required: body.required ?? true,
      status: "pending",
      deviations: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      gateKey: body.gateKey,
      title: body.title,
    };
    mockGates = [...mockGates, g];
    return mockDelay(g);
  }
  return merPost<ReleaseGate>(`${base(orgId)}/releases/${releaseId}/gates`, body);
}

export async function signOffGate(
  orgId: string,
  releaseId: string,
  gateId: string,
  body: {
    status: "passed" | "failed" | "waived";
    evidenceRef?: string;
    deviationNote?: string;
    expected?: Record<string, number>;
    actual?: Record<string, number>;
  }
): Promise<ReleaseGate> {
  if (USE_MOCK) {
    const g = mockGates.find(x => x.id === gateId) ?? mockGates[0];
    if (g) {
      g.status = body.status;
      g.evidenceRef = body.evidenceRef;
      g.deviationNote = body.deviationNote;
      g.signedOffAt = Date.now();
      if (body.expected && body.actual) {
        g.deviations = Object.keys(body.expected)
          .filter(k => body.actual?.[k] !== body.expected?.[k])
          .map(k => ({
            field: k,
            expected: body.expected![k],
            actual: body.actual![k] ?? Number.NaN,
          }));
      }
    }
    return mockDelay(g);
  }
  return merPost<ReleaseGate>(
    `${base(orgId)}/releases/${releaseId}/gates/${gateId}/sign-off`,
    body
  );
}

export async function getProgress(
  orgId: string,
  releaseId: string
): Promise<ReleaseProgress> {
  if (USE_MOCK) {
    const gates = mockGates.filter(g => g.releaseId === releaseId);
    const passed = gates.filter(g => g.status === "passed").length;
    const waived = gates.filter(g => g.status === "waived").length;
    const required = gates.filter(g => g.required);
    const requiredPassed = required.filter(
      g => g.status === "passed" || g.status === "waived"
    ).length;
    return mockDelay({
      releaseId,
      totalGates: gates.length,
      passed,
      failed: gates.filter(g => g.status === "failed").length,
      waived,
      pending: gates.filter(g => g.status === "pending").length,
      requiredTotal: required.length,
      requiredPassed,
      progressPct:
        gates.length === 0
          ? 0
          : Math.round(((passed + waived) / gates.length) * 10000) / 100,
      readyToRelease: required.length > 0 && requiredPassed === required.length,
    });
  }
  return merGet<ReleaseProgress>(`${base(orgId)}/releases/${releaseId}/progress`);
}

export async function getReleaseNotes(
  orgId: string,
  releaseId: string
): Promise<ReleaseNotes> {
  if (USE_MOCK) {
    const r = mockReleases.find(x => x.id === releaseId) ?? mockReleases[0];
    return mockDelay({
      releaseId,
      version: r.version,
      lines: [`Bản phát hành ${r.version}: ${r.title}`],
      gates: mockGates
        .filter(g => g.releaseId === releaseId)
        .map(g => ({ gateKey: g.gateKey, title: g.title, status: g.status })),
    });
  }
  return merGet<ReleaseNotes>(`${base(orgId)}/releases/${releaseId}/notes`);
}
