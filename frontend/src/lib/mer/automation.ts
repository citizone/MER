import { merDelete, merGet, merPatch, merPost, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// automation-api API surface (frontend Phase 6 — FE-15 system screens).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/automation-api/
// domain/automation-api.ts): tenant API keys (only the SHA-256 hash is
// ever stored — the plain key is shown once at creation), outbound
// webhook subscriptions with real signed HTTP delivery (HMAC-SHA256,
// SSRF-guarded, retried) and event-driven automation rules with
// execution records. Signing secrets never leave the server.
//
// ─────────────────────────────────────────────────────────────────────────────

export type ApiKeyStatus = "active" | "revoked";

export interface ApiKey {
  id: string;
  tenantId: string;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: string[];
  rateLimitPerMinute: number;
  status: ApiKeyStatus;
  lastUsedAt?: number;
  createdAt: number;
  revokedAt?: number;
}

/** Creation response: the only moment the plain key exists client-side. */
export interface CreatedApiKey extends ApiKey {
  plainKey?: string;
  apiKey?: string;
}

export type WebhookStatus = "active" | "paused";

export interface WebhookSubscription {
  id: string;
  tenantId: string;
  url: string;
  eventTypes: string[];
  /** True when an encrypted signing secret is stored server-side. */
  secretConfigured: boolean;
  status: WebhookStatus;
  createdAt: number;
  updatedAt: number;
}

export type WebhookDeliveryStatus = "pending" | "succeeded" | "failed";

export interface WebhookDelivery {
  id: string;
  tenantId: string;
  subscriptionId: string;
  eventId: string;
  eventType: string;
  status: WebhookDeliveryStatus;
  attempts: number;
  statusCode?: number;
  error?: string;
  deliveredAt?: number;
  createdAt: number;
}

export type RuleConditionOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "contains";

export interface RuleCondition {
  field: string;
  operator: RuleConditionOperator;
  value: unknown;
}

export type RuleActionType = "notification" | "create-task" | "action-log";

export interface RuleAction {
  type: RuleActionType;
  message?: string;
  projectId?: string;
  taskTitle?: string;
}

export type RuleStatus = "active" | "paused";

export interface AutomationRule {
  id: string;
  tenantId: string;
  name: string;
  triggerEventType: string;
  condition?: RuleCondition;
  action: RuleAction;
  status: RuleStatus;
  createdAt: number;
  updatedAt: number;
}

export type RuleExecutionStatus = "succeeded" | "skipped" | "failed";

export interface RuleExecution {
  id: string;
  tenantId: string;
  ruleId: string;
  triggerEventId: string;
  triggerEventType: string;
  actionType: RuleActionType;
  status: RuleExecutionStatus;
  detail: string;
  createdAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/automation`;

export const automationOrgId = (): string => getDefaultOrgId();

function pageResult<T>(
  data: any,
  page: number,
  pageSize: number
): PageResult<T> {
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

const KEY1 = "ak111111-1111-4111-8111-111111111111";
const WH1 = "wh111111-1111-4111-8111-111111111111";
const RL1 = "ar111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── API keys ───────────────────────────────────────────────────────────────
export async function listApiKeys(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ApiKey>> {
    const data: any = await merGet<any>(`${base(orgId)}/api-keys`, { params: { page, pageSize } });
  return pageResult<ApiKey>(data, page, pageSize);
}

export async function createApiKey(
  orgId: string,
  body: { name: string; scopes?: string[]; rateLimitPerMinute?: number }
): Promise<CreatedApiKey> {
    return merPost<CreatedApiKey>(`${base(orgId)}/api-keys`, body);
}

export async function verifyApiKey(
  orgId: string,
  apiKey: string
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/api-keys/verify`, {
    apiKey,
  });
}

export async function revokeApiKey(
  orgId: string,
  keyId: string
): Promise<ApiKey> {
    return merPost<ApiKey>(`${base(orgId)}/api-keys/${encodeURIComponent(keyId)}/revoke`, {});
}

// ── Webhooks ───────────────────────────────────────────────────────────────
export async function listWebhooks(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WebhookSubscription>> {
    const data: any = await merGet<any>(`${base(orgId)}/webhooks`, { params: { page, pageSize } });
  return pageResult<WebhookSubscription>(data, page, pageSize);
}

export async function getWebhook(
  orgId: string,
  subscriptionId: string
): Promise<WebhookSubscription> {
    return merGet<WebhookSubscription>(`${base(orgId)}/webhooks/${encodeURIComponent(subscriptionId)}`);
}

export async function createWebhook(
  orgId: string,
  body: { url: string; eventTypes: string[]; secret: string }
): Promise<WebhookSubscription> {
    return merPost<WebhookSubscription>(`${base(orgId)}/webhooks`, body);
}

export async function setWebhookPaused(
  orgId: string,
  subscriptionId: string,
  paused: boolean
): Promise<WebhookSubscription> {
    return merPost<WebhookSubscription>(
    `${base(orgId)}/webhooks/${encodeURIComponent(subscriptionId)}/${paused ? "pause" : "resume"}`,
    {}
  );
}

export async function updateWebhook(
  orgId: string,
  subscriptionId: string,
  body: { url?: string; eventTypes?: string[]; secret?: string }
): Promise<WebhookSubscription> {
  return merPatch<WebhookSubscription>(
    `${base(orgId)}/webhooks/${encodeURIComponent(subscriptionId)}`,
    body
  );
}

export async function deleteWebhook(
  orgId: string,
  subscriptionId: string
): Promise<WebhookSubscription> {
  return merDelete<WebhookSubscription>(
    `${base(orgId)}/webhooks/${encodeURIComponent(subscriptionId)}`
  );
}

export async function sendTestWebhook(
  orgId: string,
  subscriptionId: string
): Promise<WebhookDelivery> {
  return merPost<WebhookDelivery>(
    `${base(orgId)}/webhooks/${encodeURIComponent(subscriptionId)}/test`,
    {}
  );
}

export async function redeliverWebhookDelivery(
  orgId: string,
  deliveryId: string
): Promise<WebhookDelivery> {
  return merPost<WebhookDelivery>(
    `${base(orgId)}/webhook-deliveries/${encodeURIComponent(deliveryId)}/redeliver`,
    {}
  );
}

export async function listWebhookDeliveries(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WebhookDelivery>> {
    const data: any = await merGet<any>(`${base(orgId)}/webhook-deliveries`, { params: { page, pageSize } });
  return pageResult<WebhookDelivery>(data, page, pageSize);
}

// ── Rules & executions ─────────────────────────────────────────────────────
export async function listRules(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AutomationRule>> {
    const data: any = await merGet<any>(`${base(orgId)}/rules`, { params: { page, pageSize } });
  return pageResult<AutomationRule>(data, page, pageSize);
}

export async function getRule(
  orgId: string,
  ruleId: string
): Promise<AutomationRule> {
    return merGet<AutomationRule>(`${base(orgId)}/rules/${encodeURIComponent(ruleId)}`);
}

export async function createRule(
  orgId: string,
  body: {
    name: string;
    triggerEventType: string;
    condition?: RuleCondition;
    action: RuleAction;
  }
): Promise<AutomationRule> {
    return merPost<AutomationRule>(`${base(orgId)}/rules`, body);
}

export async function setRulePaused(
  orgId: string,
  ruleId: string,
  paused: boolean
): Promise<AutomationRule> {
    return merPost<AutomationRule>(
    `${base(orgId)}/rules/${encodeURIComponent(ruleId)}/${paused ? "pause" : "resume"}`,
    {}
  );
}

export async function listExecutions(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<RuleExecution>> {
    const data: any = await merGet<any>(`${base(orgId)}/executions`, { params: { page, pageSize } });
  return pageResult<RuleExecution>(data, page, pageSize);
}

export async function handleEvent(
  orgId: string,
  body: { type: string; payload: Record<string, unknown>; [key: string]: unknown }
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/events/handle`, body);
}
