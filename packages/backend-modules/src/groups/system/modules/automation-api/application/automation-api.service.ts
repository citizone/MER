import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { isDomainEventType } from "@mer/backend-platform/src/events/event-registry";
import { ProjectsTasksService } from "../../../operations/modules/projects-tasks/public";
import {
    evaluateCondition,
    type ApiKey,
    type AutomationRule,
    type RuleAction,
    type RuleCondition,
    type RuleExecution,
    type WebhookDelivery,
    type WebhookSubscription,
} from "../domain/automation-api";
import type { AutomationApiStore } from "./automation-api-store";

export interface AutomationApiServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    projects?: ProjectsTasksService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

const KEY_PREFIX = "mer_live_";
const DEFAULT_RATE_LIMIT = 60;
const MAX_DELIVERY_ATTEMPTS = 3;
/** URL marker the simulated dispatcher treats as an unreachable host. */
const UNREACHABLE_MARKER = "unreachable";

function sha256(value: string): string {
    return createHash("sha256").update(value, "utf8").digest("hex");
}

function assertPositiveInt(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new ApiError(
            "INVALID_QUANTITY",
            `${field} must be a positive integer`,
            400,
        );
    }
    return value;
}

/** The event shape automation consumes; structurally the outbox envelope. */
export interface AutomationEventInput {
    eventId: string;
    type: string;
    payload: Record<string, unknown>;
}

/**
 * Automation & API application service (AUT).
 *
 * API keys are capability tokens for machines: creation returns the
 * plain key exactly once, storage keeps only its hash, and verification
 * is a hash lookup that refuses revoked keys. Webhooks and rules both
 * hang off the outbox: `registerOutboxHandlers` subscribes the module
 * to every event type, and each envelope that arrives is fanned out to
 * the tenant's webhook subscriptions (as simulated delivery records)
 * and automation rules (as execution records). The module never fires
 * on its own `aut.*` events, so its output cannot loop back into
 * itself, and both fan-outs are idempotent per event id — a redelivered
 * envelope produces no second delivery and no second execution.
 */
export class AutomationApiService {
    constructor(
        private readonly store: AutomationApiStore,
        private readonly deps: AutomationApiServiceDeps = {},
    ) {}

    /** Subscribes webhook delivery + rule execution to the outbox. */
    registerOutboxHandlers(outbox: OutboxStore): void {
        outbox.subscribe("*", (envelope) => {
            if (envelope.type.startsWith("aut.")) return;
            this.handleEvent(envelope.tenantId, {
                eventId: envelope.eventId,
                type: envelope.type,
                payload: envelope.payload as Record<string, unknown>,
            });
        });
    }

    // ── API keys ────────────────────────────────────────────────────────

    createApiKey(
        tenantId: string,
        input: {
            name: string;
            scopes?: string[];
            rateLimitPerMinute?: number;
        },
        options: CallOptions = {},
    ): { apiKey: ApiKey; plainKey: string } {
        const name = assertNonEmptyString(input.name, "name");
        const plainKey = `${KEY_PREFIX}${randomBytes(24).toString("hex")}`;
        const now = Date.now();
        const apiKey: ApiKey = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            name,
            prefix: plainKey.slice(0, KEY_PREFIX.length + 4),
            keyHash: sha256(plainKey),
            scopes: input.scopes ?? [],
            rateLimitPerMinute:
                input.rateLimitPerMinute !== undefined
                    ? assertPositiveInt(
                          input.rateLimitPerMinute,
                          "rateLimitPerMinute",
                      )
                    : DEFAULT_RATE_LIMIT,
            status: "active",
            createdAt: now,
        };
        this.store.insertApiKey(apiKey);
        this.audit(tenantId, options, "automation-api.key-created", apiKey.id, {
            name,
            prefix: apiKey.prefix,
            scopes: apiKey.scopes,
        });
        return { apiKey, plainKey };
    }

    listApiKeys(
        tenantId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<ApiKey> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listApiKeys(tenantId)
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /**
     * Verifies a presented plain key for this tenant and stamps its
     * last use. Unknown keys and revoked keys are both refused — the
     * caller cannot tell which, by design.
     */
    verifyApiKey(tenantId: string, plainKey: string): ApiKey {
        const presented = assertNonEmptyString(plainKey, "apiKey");
        const key = this.store.findApiKeyByHash(tenantId, sha256(presented));
        if (!key || key.status !== "active") {
            throw new ApiError(
                "API_KEY_INVALID",
                "API key is unknown or revoked",
                401,
            );
        }
        const updated: ApiKey = { ...key, lastUsedAt: Date.now() };
        this.store.updateApiKey(updated);
        return updated;
    }

    revokeApiKey(
        tenantId: string,
        keyId: string,
        options: CallOptions = {},
    ): ApiKey {
        const key = this.store.findApiKey(tenantId, keyId);
        if (!key) {
            throw new ApiError("API_KEY_NOT_FOUND", "API key not found", 404);
        }
        if (key.status === "revoked") return key;
        const updated: ApiKey = {
            ...key,
            status: "revoked",
            revokedAt: Date.now(),
        };
        this.store.updateApiKey(updated);
        this.audit(tenantId, options, "automation-api.key-revoked", key.id, {});
        return updated;
    }

    // ── Webhooks ────────────────────────────────────────────────────────

    createSubscription(
        tenantId: string,
        input: { url: string; eventTypes: string[]; secret: string },
        options: CallOptions = {},
    ): WebhookSubscription {
        const url = assertNonEmptyString(input.url, "url");
        if (!Array.isArray(input.eventTypes) || input.eventTypes.length === 0) {
            throw new ApiError(
                "EVENT_TYPES_REQUIRED",
                "A webhook needs at least one event type (or '*')",
                400,
            );
        }
        for (const type of input.eventTypes) {
            if (type !== "*" && !isDomainEventType(type)) {
                throw new ApiError(
                    "UNKNOWN_EVENT_TYPE",
                    `Unknown domain event type: ${type}`,
                    400,
                    { type },
                );
            }
        }
        const secret = assertNonEmptyString(input.secret, "secret");
        const now = Date.now();
        const subscription: WebhookSubscription = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            url,
            eventTypes: input.eventTypes,
            secretHash: sha256(secret),
            status: "active",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertSubscription(subscription);
        this.audit(
            tenantId,
            options,
            "automation-api.subscription-created",
            subscription.id,
            { url, eventTypes: input.eventTypes },
        );
        return subscription;
    }

    listSubscriptions(
        tenantId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<WebhookSubscription> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listSubscriptions(tenantId)
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getSubscription(
        tenantId: string,
        subscriptionId: string,
    ): WebhookSubscription {
        const subscription = this.store.findSubscription(
            tenantId,
            subscriptionId,
        );
        if (!subscription) {
            throw new ApiError(
                "SUBSCRIPTION_NOT_FOUND",
                "Webhook subscription not found",
                404,
            );
        }
        return subscription;
    }

    pauseSubscription(
        tenantId: string,
        subscriptionId: string,
        options: CallOptions = {},
    ): WebhookSubscription {
        return this.transitionSubscription(
            tenantId,
            subscriptionId,
            "paused",
            options,
        );
    }

    resumeSubscription(
        tenantId: string,
        subscriptionId: string,
        options: CallOptions = {},
    ): WebhookSubscription {
        return this.transitionSubscription(
            tenantId,
            subscriptionId,
            "active",
            options,
        );
    }

    listDeliveries(
        tenantId: string,
        filter: { subscriptionId?: string; eventType?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<WebhookDelivery> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listDeliveries(tenantId)
            .filter((delivery) => {
                if (
                    filter.subscriptionId !== undefined &&
                    delivery.subscriptionId !== filter.subscriptionId
                )
                    return false;
                if (
                    filter.eventType !== undefined &&
                    delivery.eventType !== filter.eventType
                )
                    return false;
                return true;
            })
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    // ── Automation rules ────────────────────────────────────────────────

    createRule(
        tenantId: string,
        input: {
            name: string;
            triggerEventType: string;
            condition?: RuleCondition;
            action: RuleAction;
        },
        options: CallOptions = {},
    ): AutomationRule {
        const name = assertNonEmptyString(input.name, "name");
        if (!isDomainEventType(input.triggerEventType)) {
            throw new ApiError(
                "UNKNOWN_EVENT_TYPE",
                `Unknown domain event type: ${input.triggerEventType}`,
                400,
                { triggerEventType: input.triggerEventType },
            );
        }
        this.assertAction(input.action);
        const now = Date.now();
        const rule: AutomationRule = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            name,
            triggerEventType: input.triggerEventType,
            condition: input.condition,
            action: input.action,
            status: "active",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertRule(rule);
        this.audit(tenantId, options, "automation-api.rule-created", rule.id, {
            name,
            triggerEventType: rule.triggerEventType,
            actionType: rule.action.type,
        });
        return rule;
    }

    listRules(
        tenantId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AutomationRule> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listRules(tenantId)
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getRule(tenantId: string, ruleId: string): AutomationRule {
        const rule = this.store.findRule(tenantId, ruleId);
        if (!rule) {
            throw new ApiError(
                "RULE_NOT_FOUND",
                "Automation rule not found",
                404,
            );
        }
        return rule;
    }

    pauseRule(
        tenantId: string,
        ruleId: string,
        options: CallOptions = {},
    ): AutomationRule {
        return this.transitionRule(tenantId, ruleId, "paused", options);
    }

    resumeRule(
        tenantId: string,
        ruleId: string,
        options: CallOptions = {},
    ): AutomationRule {
        return this.transitionRule(tenantId, ruleId, "active", options);
    }

    listExecutions(
        tenantId: string,
        filter: { ruleId?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<RuleExecution> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listExecutions(tenantId)
            .filter(
                (execution) =>
                    filter.ruleId === undefined ||
                    execution.ruleId === filter.ruleId,
            )
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    // ── Event fan-out ───────────────────────────────────────────────────

    /**
     * Runs one event through the tenant's webhook subscriptions and
     * automation rules, returning everything it produced. This is the
     * single entry point both the outbox handler and the simulate
     * endpoint call, so behaviour cannot drift between them.
     */
    handleEvent(
        tenantId: string,
        event: AutomationEventInput,
        options: CallOptions = {},
    ): { deliveries: WebhookDelivery[]; executions: RuleExecution[] } {
        const deliveries: WebhookDelivery[] = [];
        for (const subscription of this.store.listSubscriptions(tenantId)) {
            if (subscription.status !== "active") continue;
            if (
                !subscription.eventTypes.includes("*") &&
                !subscription.eventTypes.includes(event.type)
            ) {
                continue;
            }
            const delivery = this.dispatchToSubscription(
                tenantId,
                subscription,
                event,
                options,
            );
            if (delivery) deliveries.push(delivery);
        }
        const executions: RuleExecution[] = [];
        for (const rule of this.store.listRules(tenantId)) {
            if (rule.status !== "active") continue;
            if (rule.triggerEventType !== event.type) continue;
            executions.push(this.executeRule(tenantId, rule, event, options));
        }
        return { deliveries, executions };
    }

    // ── Internals ───────────────────────────────────────────────────────

    /**
     * Simulated dispatch: a subscription whose URL contains the
     * unreachable marker fails after the full retry budget; everything
     * else succeeds on the first attempt with a 200. Idempotent per
     * (subscription, event): a redelivered event returns no new record.
     */
    private dispatchToSubscription(
        tenantId: string,
        subscription: WebhookSubscription,
        event: AutomationEventInput,
        options: CallOptions,
    ): WebhookDelivery | undefined {
        const existing = this.store
            .listDeliveries(tenantId)
            .find(
                (delivery) =>
                    delivery.subscriptionId === subscription.id &&
                    delivery.eventId === event.eventId,
            );
        if (existing) return undefined;
        const unreachable = subscription.url.includes(UNREACHABLE_MARKER);
        const now = Date.now();
        const delivery: WebhookDelivery = {
            id: randomUUID(),
            tenantId: subscription.tenantId,
            subscriptionId: subscription.id,
            eventId: event.eventId,
            eventType: event.type,
            status: unreachable ? "failed" : "succeeded",
            attempts: unreachable ? MAX_DELIVERY_ATTEMPTS : 1,
            simulatedStatusCode: unreachable ? 503 : 200,
            error: unreachable
                ? "Simulated unreachable host after retries"
                : undefined,
            deliveredAt: unreachable ? undefined : now,
            createdAt: now,
        };
        this.store.insertDelivery(delivery);
        if (!unreachable && options.emitSideEffects !== false) {
            this.deps.outbox?.append({
                eventId: `aut.webhook-delivered:${delivery.id}`,
                type: "aut.webhook-delivered",
                tenantId: delivery.tenantId,
                correlationId: options.correlationId ?? createCorrelationId(),
                actorId: options.actorId,
                payload: {
                    deliveryId: delivery.id,
                    subscriptionId: subscription.id,
                    eventType: event.type,
                },
            });
        }
        return delivery;
    }

    private executeRule(
        tenantId: string,
        rule: AutomationRule,
        event: AutomationEventInput,
        options: CallOptions,
    ): RuleExecution {
        const existing = this.store
            .listExecutions(tenantId)
            .find(
                (execution) =>
                    execution.ruleId === rule.id &&
                    execution.triggerEventId === event.eventId,
            );
        if (existing) return existing;
        let status: RuleExecution["status"] = "succeeded";
        let detail = "";
        if (
            rule.condition &&
            !evaluateCondition(rule.condition, event.payload)
        ) {
            status = "skipped";
            detail = `Condition not met: ${rule.condition.field} ${rule.condition.operator} ${JSON.stringify(rule.condition.value)}`;
        } else {
            try {
                detail = this.runAction(tenantId, rule, event, options);
            } catch (error) {
                status = "failed";
                detail = error instanceof Error ? error.message : String(error);
            }
        }
        const execution: RuleExecution = {
            id: randomUUID(),
            tenantId: rule.tenantId,
            ruleId: rule.id,
            triggerEventId: event.eventId,
            triggerEventType: event.type,
            actionType: rule.action.type,
            status,
            detail,
            createdAt: Date.now(),
        };
        this.store.insertExecution(execution);
        if (status === "succeeded" && options.emitSideEffects !== false) {
            this.deps.outbox?.append({
                eventId: `aut.rule-executed:${execution.id}`,
                type: "aut.rule-executed",
                tenantId: execution.tenantId,
                correlationId: options.correlationId ?? createCorrelationId(),
                actorId: options.actorId,
                payload: {
                    ruleId: rule.id,
                    executionId: execution.id,
                    triggerEventType: event.type,
                    actionType: rule.action.type,
                },
            });
        }
        return execution;
    }

    private runAction(
        tenantId: string,
        rule: AutomationRule,
        event: AutomationEventInput,
        options: CallOptions,
    ): string {
        switch (rule.action.type) {
            case "notification":
                return `Notification raised: ${rule.action.message ?? rule.name} (event ${event.type})`;
            case "action-log":
                return `Action logged: ${rule.action.message ?? rule.name} (event ${event.type})`;
            case "create-task": {
                if (!this.deps.projects) {
                    throw new Error(
                        "projects-tasks is not wired into automation-api",
                    );
                }
                if (!rule.action.projectId) {
                    throw new Error(
                        "create-task action has no projectId configured",
                    );
                }
                const task = this.deps.projects.createTask(
                    tenantId,
                    rule.action.projectId,
                    {
                        title:
                            rule.action.taskTitle ?? `Automation: ${rule.name}`,
                        description: `Created by automation rule ${rule.name} from event ${event.type} (${event.eventId})`,
                    },
                    { actorId: options.actorId, emitSideEffects: false },
                );
                return `Task created: ${task.id}`;
            }
        }
    }

    private assertAction(action: RuleAction): void {
        if (
            action.type !== "notification" &&
            action.type !== "create-task" &&
            action.type !== "action-log"
        ) {
            throw new ApiError(
                "INVALID_RULE_ACTION",
                `Unknown rule action type: ${String(action.type)}`,
                400,
            );
        }
        if (action.type === "create-task" && !action.projectId) {
            throw new ApiError(
                "INVALID_RULE_ACTION",
                "create-task actions need a projectId",
                400,
            );
        }
    }

    private transitionSubscription(
        tenantId: string,
        subscriptionId: string,
        status: WebhookSubscription["status"],
        options: CallOptions,
    ): WebhookSubscription {
        const subscription = this.getSubscription(tenantId, subscriptionId);
        if (subscription.status === status) return subscription;
        const updated: WebhookSubscription = {
            ...subscription,
            status,
            updatedAt: Date.now(),
        };
        this.store.updateSubscription(updated);
        this.audit(
            tenantId,
            options,
            `automation-api.subscription-${status}`,
            updated.id,
            {},
        );
        return updated;
    }

    private transitionRule(
        tenantId: string,
        ruleId: string,
        status: AutomationRule["status"],
        options: CallOptions,
    ): AutomationRule {
        const rule = this.getRule(tenantId, ruleId);
        if (rule.status === status) return rule;
        const updated: AutomationRule = {
            ...rule,
            status,
            updatedAt: Date.now(),
        };
        this.store.updateRule(updated);
        this.audit(
            tenantId,
            options,
            `automation-api.rule-${status}`,
            updated.id,
            {},
        );
        return updated;
    }

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "automation-api",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
