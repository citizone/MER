import { merDelete, merGet, merPost, merPut, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// growth-ai API surface: owner overview, demand forecasts, smart pricing
// and the human-in-the-loop action queue (approve/reject). Provider
// seams (real AI models) are not connected yet — registered models show
// their provider name so the UI can say so honestly.

export const growthAiOrgId = (): string => getDefaultOrgId();
const base = (orgId: string) => `/orgs/${orgId}/growth-ai`;

function listResult<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  return data?.items ?? [];
}
function pageResult<T>(data: any, page = 1, pageSize = 100): PageResult<T> {
  if (Array.isArray(data)) return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return { items, total, page: data?.page ?? page, pageSize: data?.pageSize ?? pageSize, totalPages: data?.totalPages ?? Math.max(1, Math.ceil(total / pageSize)) };
}

export interface OwnerOverview {
  revenueToday: number;
  ordersToday: number;
  pendingActions: number;
  lowStockSkus: number;
  churnHighRisk: number;
  computedAt: number;
}
export type GrowthActionStatus = "pending" | "suggested" | "approved" | "rejected" | "executed" | "failed";
export interface GrowthAction {
  id: string;
  kind: string;
  source: string;
  title: string;
  titleKey?: string;
  titleParams?: Record<string, string | number>;
  titleChannelKey?: string;
  titleIntentKey?: string;
  explanation: string;
  confidence: number;
  executable: boolean;
  status: GrowthActionStatus;
  decisionNote?: string;
  executionError?: string;
  createdAt: number;
  updatedAt: number;
}
export interface SkuForecast {
  sku: string;
  baselineDailySales: number;
  totalForecast: number;
  available: number;
  daysOfCover: number | null;
  leadTimeDays: number;
  suggestedOrderQuantity: number;
  confidence: number;
  explanation: string[];
  days: { date: string; quantity: number }[];
}
export interface DemandForecastRun {
  id: string;
  windowDays: number;
  horizonDays: number;
  method: string;
  skus: SkuForecast[];
  stockRisks: { sku: string; daysOfCover: number }[];
  backtest?: { holdoutDays: number; mape: number; threshold: number; passed: boolean };
  createdAt: number;
}
export interface PricingSimulation {
  id: string;
  sku: string;
  currentPrice: number;
  costPrice: number;
  candidatePrice: number;
  marginNowPct: number;
  marginCandidatePct: number;
  priceChangePct: number;
  demandChangePct: number;
  projectedMonthlyVolume: number;
  projectedProfitNow: number;
  projectedProfitCandidate: number;
  lossBlocked: boolean;
  explanation: string[];
  createdAt: number;
}
export interface AiModelRegistration {
  id: string; key: string; displayName: string; capability: string;
  provider: string; costPer1kInputTokens: number; costPer1kOutputTokens: number;
  active: boolean; createdAt: number;
}
export interface PromptTemplate {
  id: string; key: string; version: number; template: string;
  toolAllowlist: string[]; active: boolean; createdAt: number;
}
export interface AiUsageSummary {
  totalCost: number; totalCalls: number; totalInputTokens: number; totalOutputTokens: number;
  byModel: { modelKey: string; calls: number; cost: number }[];
  byOperation: { operation: string; calls: number; cost: number }[];
}
export interface TenantAiPolicy {
  killSwitch: boolean; minConfidenceToExecute: number; blockedKinds: string[];
  inboxAutomationLevel: "suggest" | "draft" | "auto";
  inboxAutoSendMinConfidence: number; updatedAt: number;
}
export interface AiIncident {
  id: string; kind: string; detail: string;
  detailKey?: string; detailParams?: Record<string, string | number>; detailKindKey?: string;
  createdAt: number;
}
export interface SeasonalEvent {
  id: string; name: string; startDate: string; endDate: string;
  upliftFactor: number; createdAt: number;
}

export const getOwnerOverview = (orgId: string) =>
  merGet<OwnerOverview>(`${base(orgId)}/owner/overview`);
export const listGrowthActions = async (orgId: string, status?: GrowthActionStatus) =>
  pageResult<GrowthAction>(await merGet<any>(`${base(orgId)}/actions`, { params: { ...(status ? { status } : {}), page: 1, pageSize: 100 } }));
export const approveGrowthAction = (orgId: string, actionId: string) =>
  merPost<GrowthAction>(`${base(orgId)}/actions/${encodeURIComponent(actionId)}/approve`, {});
export const rejectGrowthAction = (orgId: string, actionId: string, note?: string) =>
  merPost<GrowthAction>(`${base(orgId)}/actions/${encodeURIComponent(actionId)}/reject`, { note });
export const runGrowthForecast = (orgId: string, body: { windowDays?: number; horizonDays?: number }) =>
  merPost<DemandForecastRun>(`${base(orgId)}/forecasts/run`, body);
export const createReorderProposals = (orgId: string, runId: string) =>
  merPost<unknown>(`${base(orgId)}/forecasts/${encodeURIComponent(runId)}/reorder-proposals`, {});
export const simulatePricing = (orgId: string, body: {
  sku: string; currentPrice: number; costPrice: number;
  candidatePrice?: number; discountPercent?: number; monthlyVolume?: number;
}) => merPost<PricingSimulation>(`${base(orgId)}/pricing/simulate`, body);
export const listAiModels = async (orgId: string) => listResult<AiModelRegistration>(await merGet<any>(`${base(orgId)}/models`));
export const registerAiModel = (orgId: string, body: {
  key: string; displayName: string; capability: string;
  costPer1kInputTokens: number; costPer1kOutputTokens: number;
}) => merPost<AiModelRegistration>(`${base(orgId)}/models`, body);
export const listPrompts = async (orgId: string) => listResult<PromptTemplate>(await merGet<any>(`${base(orgId)}/prompts`));
export const registerPrompt = (orgId: string, body: { key: string; template: string }) =>
  merPost<PromptTemplate>(`${base(orgId)}/prompts`, body);
export const getUsageSummary = (orgId: string) =>
  merGet<AiUsageSummary>(`${base(orgId)}/usage/summary`);
export const getAiPolicy = (orgId: string) => merGet<TenantAiPolicy>(`${base(orgId)}/policy`);
export const updateAiPolicy = (orgId: string, body: Partial<TenantAiPolicy>) =>
  merPut<TenantAiPolicy>(`${base(orgId)}/policy`, body);
export const listAiIncidents = async (orgId: string) =>
  pageResult<AiIncident>(await merGet<any>(`${base(orgId)}/incidents`, { params: { page: 1, pageSize: 100 } }));
export const reportAiIncident = (orgId: string, detail: string) =>
  merPost<AiIncident>(`${base(orgId)}/incidents`, { detail });
export const listSeasonalEvents = async (orgId: string) =>
  listResult<SeasonalEvent>(await merGet<any>(`${base(orgId)}/seasonal-events`));
export const createSeasonalEvent = (orgId: string, body: {
  name: string; startDate: string; endDate: string; upliftFactor: number;
}) => merPost<SeasonalEvent>(`${base(orgId)}/seasonal-events`, body);
export const deleteSeasonalEvent = (orgId: string, eventId: string) =>
  merDelete<unknown>(`${base(orgId)}/seasonal-events/${encodeURIComponent(eventId)}`);
export const submitGrowthCommand = (orgId: string, text: string) =>
  merPost<any>(`${base(orgId)}/commands`, { text });
export const listInboxMessages = async (orgId: string) =>
  pageResult<any>(await merGet<any>(`${base(orgId)}/inbox/messages`, { params: { page: 1, pageSize: 100 } }));
