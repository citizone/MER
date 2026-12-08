import { merGet, merPost, USE_MOCK, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// automation-api API surface (frontend Phase 6 — FE-15 system screens).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/automation-api/
// domain/automation-api.ts): tenant API keys (only the SHA-256 hash is
// ever stored — the plain key is shown once at creation), outbound
// webhook subscriptions with a simulated delivery ledger (this module
// never performs real outbound HTTP; the ledger is the contract a real
// dispatcher fills) and event-driven automation rules with execution
// records. The screens state the simulated-delivery boundary honestly.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
  secretHash: string;
  status: WebhookStatus;
  createdAt: number;
  updatedAt: number;
}

export type WebhookDeliveryStatus = "succeeded" | "failed";

export interface WebhookDelivery {
  id: string;
  tenantId: string;
  subscriptionId: string;
  eventId: string;
  eventType: string;
  status: WebhookDeliveryStatus;
  attempts: number;
  simulatedStatusCode?: number;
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
const KEY1 = "ak111111-1111-4111-8111-111111111111";
const WH1 = "wh111111-1111-4111-8111-111111111111";
const RL1 = "ar111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockKeys: ApiKey[] = [
  {
    id: KEY1,
    tenantId: "mock",
    name: "Kết nối POS ngoài",
    prefix: "mer_live_9f3a",
    keyHash: "9f3a…c21e",
    scopes: ["pos-sales.read", "catalog-inventory.read"],
    rateLimitPerMinute: 120,
    status: "active",
    lastUsedAt: T0 + 5400000,
    createdAt: T0,
  },
];

let mockWebhooks: WebhookSubscription[] = [
  {
    id: WH1,
    tenantId: "mock",
    url: "https://hooks.example.com/mer",
    eventTypes: ["pos.order.completed"],
    secretHash: "b71c…09aa",
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockRules: AutomationRule[] = [
  {
    id: RL1,
    tenantId: "mock",
    name: "Đơn lớn thì báo quản lý",
    triggerEventType: "pos.order.completed",
    condition: { field: "total", operator: "gte", value: 50000000 },
    action: { type: "notification", message: "Đơn hàng giá trị lớn: {total}" },
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

const mockDeliveries: WebhookDelivery[] = [
  {
    id: "wd111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    subscriptionId: WH1,
    eventId: "ev-mock-1",
    eventType: "pos.order.completed",
    status: "succeeded",
    attempts: 1,
    simulatedStatusCode: 200,
    deliveredAt: T0 + 60000,
    createdAt: T0 + 59000,
  },
];

const mockExecutions: RuleExecution[] = [
  {
    id: "ax111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    ruleId: RL1,
    triggerEventId: "ev-mock-1",
    triggerEventType: "pos.order.completed",
    actionType: "notification",
    status: "succeeded",
    detail: "Đã tạo thông báo cho quản lý cửa hàng.",
    createdAt: T0 + 60000,
  },
];

// ── API keys ───────────────────────────────────────────────────────────────
export async function listApiKeys(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ApiKey>> {
  if (USE_MOCK) return mockDelay(mockPage(mockKeys, page, pageSize));
  return pageOf<ApiKey>(`${base(orgId)}/api-keys`, { page, pageSize });
}

export async function createApiKey(
  orgId: string,
  body: { name: string; scopes?: string[]; rateLimitPerMinute?: number }
): Promise<CreatedApiKey> {
  if (USE_MOCK) {
    const key: CreatedApiKey = {
      id: `ak${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      name: body.name,
      prefix: "mer_live_mock",
      keyHash: "mock…hash",
      scopes: body.scopes ?? [],
      rateLimitPerMinute: body.rateLimitPerMinute ?? 60,
      status: "active",
      createdAt: Date.now(),
      plainKey: "mer_live_mock_plain_key_shown_once",
    };
    mockKeys = [key, ...mockKeys];
    return mockDelay(key);
  }
  return merPost<CreatedApiKey>(`${base(orgId)}/api-keys`, body);
}

export async function verifyApiKey(
  orgId: string,
  apiKey: string
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ valid: apiKey.startsWith("mer_live_") });
  return merPost<Record<string, unknown>>(`${base(orgId)}/api-keys/verify`, {
    apiKey,
  });
}

export async function revokeApiKey(
  orgId: string,
  keyId: string
): Promise<ApiKey> {
  if (USE_MOCK) {
    const k = mockKeys.find(x => x.id === keyId) ?? mockKeys[0];
    if (k) {
      k.status = "revoked";
      k.revokedAt = Date.now();
    }
    return mockDelay(k);
  }
  return merPost<ApiKey>(`${base(orgId)}/api-keys/${keyId}/revoke`, {});
}

// ── Webhooks ───────────────────────────────────────────────────────────────
export async function listWebhooks(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WebhookSubscription>> {
  if (USE_MOCK) return mockDelay(mockPage(mockWebhooks, page, pageSize));
  return pageOf<WebhookSubscription>(`${base(orgId)}/webhooks`, {
    page,
    pageSize,
  });
}

export async function getWebhook(
  orgId: string,
  subscriptionId: string
): Promise<WebhookSubscription> {
  if (USE_MOCK) {
    return mockDelay(
      mockWebhooks.find(w => w.id === subscriptionId) ?? mockWebhooks[0]
    );
  }
  return merGet<WebhookSubscription>(`${base(orgId)}/webhooks/${subscriptionId}`);
}

export async function createWebhook(
  orgId: string,
  body: { url: string; eventTypes: string[]; secret: string }
): Promise<WebhookSubscription> {
  if (USE_MOCK) {
    const w: WebhookSubscription = {
      id: `wh${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      url: body.url,
      eventTypes: body.eventTypes,
      secretHash: "mock…hash",
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockWebhooks = [w, ...mockWebhooks];
    return mockDelay(w);
  }
  return merPost<WebhookSubscription>(`${base(orgId)}/webhooks`, body);
}

export async function setWebhookPaused(
  orgId: string,
  subscriptionId: string,
  paused: boolean
): Promise<WebhookSubscription> {
  if (USE_MOCK) {
    const w = mockWebhooks.find(x => x.id === subscriptionId) ?? mockWebhooks[0];
    if (w) w.status = paused ? "paused" : "active";
    return mockDelay(w);
  }
  return merPost<WebhookSubscription>(
    `${base(orgId)}/webhooks/${subscriptionId}/${paused ? "pause" : "resume"}`,
    {}
  );
}

export async function listWebhookDeliveries(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WebhookDelivery>> {
  if (USE_MOCK) return mockDelay(mockPage(mockDeliveries, page, pageSize));
  return pageOf<WebhookDelivery>(`${base(orgId)}/webhook-deliveries`, {
    page,
    pageSize,
  });
}

// ── Rules & executions ─────────────────────────────────────────────────────
export async function listRules(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AutomationRule>> {
  if (USE_MOCK) return mockDelay(mockPage(mockRules, page, pageSize));
  return pageOf<AutomationRule>(`${base(orgId)}/rules`, { page, pageSize });
}

export async function getRule(
  orgId: string,
  ruleId: string
): Promise<AutomationRule> {
  if (USE_MOCK) {
    return mockDelay(mockRules.find(r => r.id === ruleId) ?? mockRules[0]);
  }
  return merGet<AutomationRule>(`${base(orgId)}/rules/${ruleId}`);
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
  if (USE_MOCK) {
    const r: AutomationRule = {
      id: `ar${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      name: body.name,
      triggerEventType: body.triggerEventType,
      condition: body.condition,
      action: body.action,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockRules = [r, ...mockRules];
    return mockDelay(r);
  }
  return merPost<AutomationRule>(`${base(orgId)}/rules`, body);
}

export async function setRulePaused(
  orgId: string,
  ruleId: string,
  paused: boolean
): Promise<AutomationRule> {
  if (USE_MOCK) {
    const r = mockRules.find(x => x.id === ruleId) ?? mockRules[0];
    if (r) r.status = paused ? "paused" : "active";
    return mockDelay(r);
  }
  return merPost<AutomationRule>(
    `${base(orgId)}/rules/${ruleId}/${paused ? "pause" : "resume"}`,
    {}
  );
}

export async function listExecutions(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<RuleExecution>> {
  if (USE_MOCK) return mockDelay(mockPage(mockExecutions, page, pageSize));
  return pageOf<RuleExecution>(`${base(orgId)}/executions`, { page, pageSize });
}

export async function handleEvent(
  orgId: string,
  body: { type: string; payload: Record<string, unknown>; [key: string]: unknown }
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ handled: true, executions: 1 });
  return merPost<Record<string, unknown>>(`${base(orgId)}/events/handle`, body);
}
