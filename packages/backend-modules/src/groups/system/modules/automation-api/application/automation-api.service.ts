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
import { ProjectsTasksService } from "../../../../operations/modules/projects-tasks/public";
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
import {
	assertWebhookUrl,
	HttpWebhookDispatcher,
	type WebhookDispatcher,
	type WebhookEnvelope,
} from "./webhook-dispatcher";
import {
	decryptWebhookSecret,
	encryptWebhookSecret,
} from "./webhook-secret";

export interface AutomationApiServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	projects?: ProjectsTasksService;
	/** Outbound webhook dispatcher; defaults to real signed HTTP. */
	dispatcher?: WebhookDispatcher;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

const KEY_PREFIX = "mer_live_";
const DEFAULT_RATE_LIMIT = 60;
/** Event type used by the send-test-delivery endpoint. */
export const WEBHOOK_TEST_EVENT_TYPE = "webhook.test";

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
 * the tenant's webhook subscriptions (real signed HTTP deliveries,
 * SSRF-guarded and retried) and automation rules (execution records).
 * The module never fires
 * on its own `aut.*` events, so its output cannot loop back into
 * itself, and both fan-outs are idempotent per event id — a redelivered
 * envelope produces no second delivery and no second execution.
 */
export class AutomationApiService {
	private readonly dispatcher: WebhookDispatcher;
	private readonly inFlight = new Set<Promise<void>>();

	constructor(
		private readonly store: AutomationApiStore,
		private readonly deps: AutomationApiServiceDeps = {},
	) {
		this.dispatcher = deps.dispatcher ?? new HttpWebhookDispatcher();
	}

	/** Resolves when every scheduled webhook delivery has settled. */
	async settleDeliveries(): Promise<void> {
		while (this.inFlight.size > 0) {
			await Promise.allSettled([...this.inFlight]);
		}
	}

	/** Subscribes webhook delivery + rule execution to the outbox. */
	registerOutboxHandlers(outbox: OutboxStore): void {
		outbox.subscribe("*", (envelope) => {
			if (envelope.type.startsWith("aut.")) return;
			this.handleEvent(envelope.tenantId, {
				eventId: envelope.eventId,
				type: envelope.type,
				payload: envelope.payload as unknown as Record<string, unknown>,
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
		const name = assertNonEmptyString(input?.name, "name");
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
			.sort((a, b) => b.createdAt - a.createdAt);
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
				// 403, not 401: the session is valid, the presented key is
				// not — a 401 would make the admin client wipe its session.
				403,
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
		const url = assertNonEmptyString(input?.url, "url");
		assertWebhookUrl(url);
		if (!Array.isArray(input?.eventTypes) || input.eventTypes.length === 0) {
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
		const secret = assertNonEmptyString(input?.secret, "secret");
		const now = Date.now();
		const id = randomUUID();
		const normalizedTenant = tenantId.trim().toLowerCase();
		const subscription: WebhookSubscription = {
			id,
			tenantId: normalizedTenant,
			url,
			eventTypes: input.eventTypes,
			secretHash: sha256(secret),
			secretCiphertext: encryptWebhookSecret(secret, normalizedTenant, id),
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
			.sort((a, b) => b.createdAt - a.createdAt);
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

	/**
	 * Update a subscription's URL/event types in place (secret hash is
	 * kept). Same boundary validation as createSubscription.
	 */
	updateSubscription(
		tenantId: string,
		subscriptionId: string,
		input: { url?: unknown; eventTypes?: unknown; secret?: unknown },
		options: CallOptions = {},
	): WebhookSubscription {
		const subscription = this.getSubscription(tenantId, subscriptionId);
		let url = subscription.url;
		if (input?.url !== undefined) {
			url = assertNonEmptyString(input.url, "url");
			assertWebhookUrl(url);
		}
		let eventTypes = subscription.eventTypes;
		if (input?.eventTypes !== undefined) {
			if (!Array.isArray(input.eventTypes) || input.eventTypes.length === 0) {
				throw new ApiError(
					"EVENT_TYPES_REQUIRED",
					"A webhook needs at least one event type (or '*')",
					400,
				);
			}
			for (const type of input.eventTypes) {
				if (type !== "*" && !isDomainEventType(type as string)) {
					throw new ApiError(
						"UNKNOWN_EVENT_TYPE",
						`Unknown domain event type: ${String(type)}`,
						400,
						{ type },
					);
				}
			}
			eventTypes = input.eventTypes as string[];
		}
		let secretHash = subscription.secretHash;
		let secretCiphertext = subscription.secretCiphertext;
		if (input?.secret !== undefined) {
			const secret = assertNonEmptyString(input.secret, "secret");
			secretHash = sha256(secret);
			secretCiphertext = encryptWebhookSecret(
				secret,
				subscription.tenantId,
				subscription.id,
			);
		}
		const updated: WebhookSubscription = {
			...subscription,
			url,
			eventTypes,
			secretHash,
			secretCiphertext,
			updatedAt: Date.now(),
		};
		this.store.updateSubscription(updated);
		this.audit(
			tenantId,
			options,
			"automation-api.subscription-updated",
			updated.id,
			{ url, eventTypes, secretRotated: input?.secret !== undefined },
		);
		return updated;
	}

	deleteSubscription(
		tenantId: string,
		subscriptionId: string,
		options: CallOptions = {},
	): WebhookSubscription {
		const subscription = this.getSubscription(tenantId, subscriptionId);
		this.store.deleteSubscription(tenantId, subscriptionId);
		this.audit(
			tenantId,
			options,
			"automation-api.subscription-deleted",
			subscription.id,
			{ url: subscription.url },
		);
		return subscription;
	}

	getDelivery(tenantId: string, deliveryId: string): WebhookDelivery {
		const delivery = this.store.findDelivery(tenantId, deliveryId);
		if (!delivery) {
			throw new ApiError(
				"DELIVERY_NOT_FOUND",
				"Webhook delivery not found",
				404,
			);
		}
		return delivery;
	}

	/**
	 * Sends a signed `webhook.test` envelope to one subscription so an
	 * admin can verify the receiver + signature end to end. Awaits the
	 * dispatch so the response carries the real outcome.
	 */
	async sendTestDelivery(
		tenantId: string,
		subscriptionId: string,
		options: CallOptions = {},
	): Promise<WebhookDelivery> {
		const subscription = this.getSubscription(tenantId, subscriptionId);
		const delivery = this.createDelivery(subscription, {
			eventId: `webhook.test:${randomUUID()}`,
			type: WEBHOOK_TEST_EVENT_TYPE,
			payload: { message: "MER webhook test delivery" },
		});
		this.scheduleDelivery(subscription, delivery, options);
		await this.settleDeliveries();
		return this.getDelivery(tenantId, delivery.id);
	}

	/**
	 * Redelivers a failed delivery with the same delivery/event ids
	 * (receivers dedupe on x-mer-delivery-id). A succeeded or pending
	 * delivery is returned unchanged — redelivery is idempotent.
	 */
	async redeliverDelivery(
		tenantId: string,
		deliveryId: string,
		options: CallOptions = {},
	): Promise<WebhookDelivery> {
		const delivery = this.getDelivery(tenantId, deliveryId);
		if (delivery.status !== "failed") return delivery;
		const subscription = this.getSubscription(
			tenantId,
			delivery.subscriptionId,
		);
		const reset: WebhookDelivery = {
			...delivery,
			status: "pending",
			error: undefined,
			updatedAt: Date.now(),
		};
		this.store.updateDelivery(reset);
		this.scheduleDelivery(subscription, reset, options);
		await this.settleDeliveries();
		return this.getDelivery(tenantId, deliveryId);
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
			.sort((a, b) => b.createdAt - a.createdAt);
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
		const name = assertNonEmptyString(input?.name, "name");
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
			.sort((a, b) => b.createdAt - a.createdAt);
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
			.sort((a, b) => b.createdAt - a.createdAt);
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
		// Boundary validation: an unnamed/unknown event must not fan out
		// to wildcard subscriptions or pollute the delivery ledger.
		assertNonEmptyString(event?.eventId, "eventId");
		const type = assertNonEmptyString(event?.type, "type");
		if (!isDomainEventType(type)) {
			throw new ApiError("UNKNOWN_EVENT_TYPE", `Unknown domain event type: ${type}`, 400, { type });
		}
		if (!event.payload || typeof event.payload !== "object" || Array.isArray(event.payload)) {
			throw new ApiError("VALIDATION_FAILED", "payload must be an object", 400, {
				fields: [{ field: "payload", code: "INVALID_OBJECT", message: "payload must be an object" }],
			});
		}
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

	/**
	 * handleEvent + wait for the scheduled HTTP deliveries to settle,
	 * returning the final delivery records. The events/handle endpoint
	 * uses this so admins see the real outcome, not "pending".
	 */
	async handleEventAsync(
		tenantId: string,
		event: AutomationEventInput,
		options: CallOptions = {},
	): Promise<{ deliveries: WebhookDelivery[]; executions: RuleExecution[] }> {
		const result = this.handleEvent(tenantId, event, options);
		await this.settleDeliveries();
		return {
			deliveries: result.deliveries.map(
				(delivery) =>
					this.store.findDelivery(tenantId, delivery.id) ?? delivery,
			),
			executions: result.executions,
		};
	}

	// ── Internals ───────────────────────────────────────────────────────

	/**
	 * Creates the pending delivery record and schedules the real
	 * signed HTTP dispatch. Idempotent per (subscription, event): a
	 * redelivered event returns no new record.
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
		const delivery = this.createDelivery(subscription, event);
		this.scheduleDelivery(subscription, delivery, options);
		return delivery;
	}

	private createDelivery(
		subscription: WebhookSubscription,
		event: AutomationEventInput,
	): WebhookDelivery {
		const now = Date.now();
		// JSON round-trip snapshot: detaches the record from caller
		// mutation and drops non-JSON values before signing.
		const payload = JSON.parse(
			JSON.stringify(event.payload ?? {}),
		) as Record<string, unknown>;
		const delivery: WebhookDelivery = {
			id: randomUUID(),
			tenantId: subscription.tenantId,
			subscriptionId: subscription.id,
			eventId: event.eventId,
			eventType: event.type,
			status: "pending",
			attempts: 0,
			payload,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertDelivery(delivery);
		return delivery;
	}

	private scheduleDelivery(
		subscription: WebhookSubscription,
		delivery: WebhookDelivery,
		options: CallOptions,
	): void {
		const run = this.runDelivery(subscription, delivery, options).catch(
			() => {
				// runDelivery records failures on the delivery itself;
				// nothing here may escape into the outbox dispatcher.
			},
		);
		this.inFlight.add(run);
		void run.finally(() => this.inFlight.delete(run));
	}

	private async runDelivery(
		subscription: WebhookSubscription,
		delivery: WebhookDelivery,
		options: CallOptions,
	): Promise<void> {
		const secret = decryptWebhookSecret(
			subscription.secretCiphertext,
			subscription.tenantId,
			subscription.id,
		);
		let updated: WebhookDelivery;
		if (!secret) {
			updated = {
				...delivery,
				status: "failed",
				attempts: 0,
				error:
					"Webhook signing secret is unavailable (created before real dispatch or key rotated); rotate the secret to resume delivery",
				updatedAt: Date.now(),
			};
		} else {
			const envelope: WebhookEnvelope = {
				id: delivery.eventId,
				type: delivery.eventType,
				tenantId: delivery.tenantId,
				apiVersion: "v1",
				createdAt: new Date(delivery.createdAt).toISOString(),
				data: delivery.payload ?? {},
			};
			const result = await this.dispatcher.dispatch({
				url: subscription.url,
				secret,
				deliveryId: delivery.id,
				envelope,
			});
			const now = Date.now();
			updated = {
				...delivery,
				status: result.status,
				attempts: delivery.attempts + result.attempts,
				statusCode: result.statusCode,
				simulatedStatusCode: result.statusCode,
				error: result.error,
				deliveredAt: result.status === "succeeded" ? now : undefined,
				updatedAt: now,
			};
		}
		this.store.updateDelivery(updated);
		if (updated.status === "succeeded" && options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `aut.webhook-delivered:${delivery.id}`,
				type: "aut.webhook-delivered",
				tenantId: delivery.tenantId,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					deliveryId: delivery.id,
					subscriptionId: subscription.id,
					eventType: delivery.eventType,
				},
			});
		}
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
