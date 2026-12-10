import { merGet, USE_MOCK, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// architecture-operations API surface (ARCH-18): tenant traces, the
// tenant metrics snapshot and the module registry. Read-only platform
// views; mirrors the operations/traces controllers 1:1.
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export interface TraceStep {
  name: string;
  status: string;
  durationMs?: number;
  [key: string]: unknown;
}

export interface TraceView {
  tenantId: string;
  correlationId: string;
  steps: TraceStep[];
  totalDurationMs: number;
  lastError?: { category: string; message: string };
}

export interface MetricPoint {
  name: string;
  labels: Record<string, string>;
  value: number;
}

export interface ModuleClassification {
  slug: string;
  name: string;
  group: string;
  tier: string;
  packageTiers: string[];
  dependencies: string[];
  folder: string;
}

export const operationsOrgId = (): string => getDefaultOrgId();

export async function listTraces(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<TraceView>> {
  if (USE_MOCK)
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  const data: any = await merGet<any>(`/orgs/${orgId}/traces`, {
    params: { page, pageSize },
  });
  const items: TraceView[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getMetricsSnapshot(
  orgId: string
): Promise<MetricPoint[]> {
  if (USE_MOCK) return [];
  const data: any = await merGet<any>(`/orgs/${orgId}/operations/metrics`);
  return Array.isArray(data) ? data : [];
}

export async function listModuleRegistry(
  orgId: string
): Promise<ModuleClassification[]> {
  if (USE_MOCK) return [];
  const data: any = await merGet<any>(`/orgs/${orgId}/operations/modules`);
  return Array.isArray(data) ? data : [];
}
