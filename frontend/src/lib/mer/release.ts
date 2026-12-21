import {
  merGet,
  merPatch,
  merPost,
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

const REL1 = "rl111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── Templates & releases ───────────────────────────────────────────────────
export async function listGateTemplates(orgId: string): Promise<GateTemplate[]> {
    const data: any = await merGet<any>(`${base(orgId)}/gate-templates`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listReleases(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<Release>> {
    return toPage<Release>(await merGet<any>(`${base(orgId)}/releases`, { params: { page, pageSize } }), page, pageSize);
}

export async function getRelease(
  orgId: string,
  releaseId: string
): Promise<Release> {
    return merGet<Release>(`${base(orgId)}/releases/${encodeURIComponent(releaseId)}`);
}

export async function createRelease(
  orgId: string,
  body: { version: string; title: string; targetDate?: number; withStandardGates?: boolean }
): Promise<Release> {
    return merPost<Release>(`${base(orgId)}/releases`, body);
}

export async function updateRelease(
  orgId: string,
  releaseId: string,
  body: Partial<Release>
): Promise<Release> {
    return merPatch<Release>(`${base(orgId)}/releases/${encodeURIComponent(releaseId)}`, body);
}

// ── Gates ──────────────────────────────────────────────────────────────────
export async function listGates(
  orgId: string,
  releaseId: string
): Promise<ReleaseGate[]> {
    const data: any = await merGet<any>(`${base(orgId)}/releases/${encodeURIComponent(releaseId)}/gates`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function addGate(
  orgId: string,
  releaseId: string,
  body: { gateKey: string; title: string; required?: boolean }
): Promise<ReleaseGate> {
    return merPost<ReleaseGate>(`${base(orgId)}/releases/${encodeURIComponent(releaseId)}/gates`, body);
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
    return merPost<ReleaseGate>(
    `${base(orgId)}/releases/${encodeURIComponent(releaseId)}/gates/${encodeURIComponent(gateId)}/sign-off`,
    {
      decision: body.status,
      evidenceRef: body.evidenceRef,
      deviationNote: body.deviationNote,
      expectedSnapshot: body.expected,
      actualSnapshot: body.actual,
    }
  );
}

export async function getProgress(
  orgId: string,
  releaseId: string
): Promise<ReleaseProgress> {
    return merGet<ReleaseProgress>(`${base(orgId)}/releases/${encodeURIComponent(releaseId)}/progress`);
}

export async function getReleaseNotes(
  orgId: string,
  releaseId: string
): Promise<ReleaseNotes> {
    return merGet<ReleaseNotes>(`${base(orgId)}/releases/${encodeURIComponent(releaseId)}/notes`);
}
