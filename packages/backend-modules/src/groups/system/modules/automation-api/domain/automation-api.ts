/**
 * Automation & API domain model (AUT) — tenant API keys, outbound
 * webhooks and simple event-driven automation rules.
 *
 * Three surfaces let a tenant (and its other systems) work with MER
 * without a human in the loop:
 *
 * - API keys authenticate machine clients. Only the SHA-256 hash of a
 *   key is ever stored; the plain key is shown once at creation. Keys
 *   carry scopes and a per-minute rate-limit setting.
 * - Webhooks subscribe an external URL to outbox event types. Delivery
 *   is modelled as records — attempts, retries, outcome — produced by a
 *   simulated dispatch: this module never performs real outbound HTTP,
 *   the delivery ledger is the contract a real dispatcher would fill.
 * - Automation rules are the no-code layer on the same backbone:
 *   when an event of a type arrives and its payload matches a simple
 *   field condition, an internal action runs (raise a notification
 *   record, create a project task, or just log the action). Every run
 *   leaves an execution record, and a rule never fires twice for the
 *   same event.
 */

export type ApiKeyStatus = "active" | "revoked";

export interface ApiKey {
    id: string;
    tenantId: string;
    name: string;
    /** Display prefix of the plain key, e.g. "mer_live_9f3a". */
    prefix: string;
    /** SHA-256 hex of the plain key — the only form ever stored. */
    keyHash: string;
    scopes: string[];
    rateLimitPerMinute: number;
    status: ApiKeyStatus;
    lastUsedAt?: number;
    createdAt: number;
    revokedAt?: number;
}

export type WebhookStatus = "active" | "paused";

export interface WebhookSubscription {
    id: string;
    tenantId: string;
    url: string;
    /** Domain event types to deliver; "*" means every type. */
    eventTypes: string[];
    /** SHA-256 hex of the signing secret — never the secret itself. */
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
    /** Dispatch attempts made (simulated retries included). */
    attempts: number;
    /** Simulated HTTP status code of the final attempt. */
    simulatedStatusCode?: number;
    error?: string;
    deliveredAt?: number;
    createdAt: number;
}

export type RuleConditionOperator =
    "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "contains";

export interface RuleCondition {
    /** Dot path into the event payload, e.g. "total" or "customer.id". */
    field: string;
    operator: RuleConditionOperator;
    value: unknown;
}

export type RuleActionType = "notification" | "create-task" | "action-log";

export interface RuleAction {
    type: RuleActionType;
    /** Message template for notification / action-log actions. */
    message?: string;
    /** Project the task is created in (create-task actions). */
    projectId?: string;
    /** Title template for the created task (create-task actions). */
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
    /** Human-readable outcome (message raised, task id, skip reason). */
    detail: string;
    createdAt: number;
}

/** Reads a dot path ("a.b.c") out of a plain payload object. */
export function readPayloadField(
    payload: Record<string, unknown>,
    field: string,
): unknown {
    let current: unknown = payload;
    for (const part of field.split(".")) {
        if (current === null || typeof current !== "object") return undefined;
        current = (current as Record<string, unknown>)[part];
    }
    return current;
}

/** Evaluates one rule condition against an event payload. */
export function evaluateCondition(
    condition: RuleCondition,
    payload: Record<string, unknown>,
): boolean {
    const actual = readPayloadField(payload, condition.field);
    const expected = condition.value;
    switch (condition.operator) {
        case "eq":
            return actual === expected;
        case "neq":
            return actual !== expected;
        case "gt":
            return (
                typeof actual === "number" &&
                typeof expected === "number" &&
                actual > expected
            );
        case "gte":
            return (
                typeof actual === "number" &&
                typeof expected === "number" &&
                actual >= expected
            );
        case "lt":
            return (
                typeof actual === "number" &&
                typeof expected === "number" &&
                actual < expected
            );
        case "lte":
            return (
                typeof actual === "number" &&
                typeof expected === "number" &&
                actual <= expected
            );
        case "contains":
            return (
                typeof actual === "string" &&
                typeof expected === "string" &&
                actual.includes(expected)
            );
        default:
            return false;
    }
}
