import { merGet, merPost, USE_MOCK } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// growth-ai API surface (GRW-01..14): the admin screens read each
// submenu's real GET endpoint and expose the human-approval actions
// (approve/reject) for the action queue. Write flows that need a
// payload (commands, forecasts, pricing...) stay API-driven; the
// screens show the live records those flows produce.
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export const growthAiOrgId = (): string => getDefaultOrgId();

const base = (orgId: string) => `/orgs/${orgId}/growth-ai`;

/** Submenu id -> GET path (relative to the growth-ai base) that lists it. */
export const GROWTH_AI_READ_PATHS: Record<string, string> = {
  models: "/models",
  prompts: "/prompts",
  usage: "/usage/summary",
  policy: "/policy",
  incidents: "/incidents",
  actions: "/actions",
  "seasonal-events": "/seasonal-events",
  inbox: "/inbox/messages",
  cdp: "/cdp/segments",
  documents: "/documents/drafts",
  offline: "/offline/batches",
  reconciliation: "/reconciliation/runs",
  tax: "/tax/alerts",
  partners: "/partners/apps",
  benchmarks: "/benchmarks/report",
  owner: "/owner/overview",
  social: "/social/performance",
  payments: "/payments",
};

export async function readGrowthAiSection(
  orgId: string,
  section: string
): Promise<unknown> {
  const path = GROWTH_AI_READ_PATHS[section];
  if (!path) return null;
  if (USE_MOCK) return [];
  return merGet<any>(`${base(orgId)}${path}`);
}

export async function approveGrowthAction(
  orgId: string,
  actionId: string
): Promise<unknown> {
  return merPost<any>(`${base(orgId)}/actions/${actionId}/approve`, {});
}

export async function rejectGrowthAction(
  orgId: string,
  actionId: string
): Promise<unknown> {
  return merPost<any>(`${base(orgId)}/actions/${actionId}/reject`, {});
}
