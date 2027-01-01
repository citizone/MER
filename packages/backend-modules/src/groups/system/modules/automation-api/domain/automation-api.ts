import { matchesSearch } from "@mer/backend-platform/src/text-normalize";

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
 * - Webhooks subscribe an external URL to outbox event types. Each
 *   event is delivered as a real signed HTTP POST (HMAC-SHA256,
 *   SSRF-guarded, retried — see application/webhook-dispatcher) and
 *   the delivery ledger records attempts and outcome. The signing
 *   secret is stored AES-256-GCM-encrypted (never returned by the
 *   API); secretHash is kept only as a fingerprint.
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
	/** SHA-256 hex fingerprint of the signing secret. */
	secretHash: string;
	/**
	 * AES-256-GCM ciphertext of the signing secret (needed to sign
	 * deliveries). Internal only — stripped from every API response.
	 * Absent on subscriptions created before real dispatch existed;
	 * those fail delivery until the secret is rotated.
	 */
	secretCiphertext?: string;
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
	/** Dispatch attempts made (retries included). */
	attempts: number;
	/** HTTP status code of the final attempt, when one was received. */
	statusCode?: number;
	/** @deprecated Pre-real-dispatch alias of statusCode. */
	simulatedStatusCode?: number;
	error?: string;
	/** Envelope data snapshot, kept so a failed delivery can redeliver. */
	payload?: Record<string, unknown>;
	deliveredAt?: number;
	createdAt: number;
	updatedAt?: number;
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
				matchesSearch(expected, actual)
			);
		default:
			return false;
	}
}
