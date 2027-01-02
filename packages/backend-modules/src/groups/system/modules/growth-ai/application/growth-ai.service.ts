import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	createCorrelationId,
	FieldValidator,
	paginate,
	parsePageQuery,
	normalizeSearchText,
	applyRate,
	divideTo,
	percentOf,
	roundTo,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type { AccountingService } from "../../../../finance/modules/accounting/application/accounting.service";
import type { PosSalesService } from "../../../../sales/modules/pos-sales/application/pos-sales.service";
import type { PosOrder } from "../../../../sales/modules/pos-sales/domain/order";
import type { CustomerCrmService } from "../../../../sales/modules/customer-crm/application/customer-crm.service";
import type { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import type { StockBalance } from "../../../../supply/modules/catalog-inventory/domain/inventory";
import type { PurchasingService } from "../../../../supply/modules/purchasing/application/purchasing.service";
import {
	DEFAULT_AI_MODELS,
	DEFAULT_SEASONAL_EVENTS,
	defaultPolicy,
	type AiIncident,
	type AiIncidentKind,
	type AiModelCapability,
	type AiModelRegistration,
	type AiUsageSummary,
	type GrowthActionKind,
	type GrowthActionSource,
	type PendingAction,
	type PromptTemplate,
	type SeasonalEvent,
	type TenantAiPolicy,
} from "../domain/growth-ai";
import {
	FORECAST_MAPE_THRESHOLD,
	type DemandForecastRun,
	type ForecastBacktest,
	type SkuForecast,
} from "../domain/forecast";
import type {
	CustomerInsight,
	CustomerSegment,
	InboxChannel,
	InboxMessage,
	InboxStats,
	NextBestAction,
	WinbackOffer,
} from "../domain/engagement";
import type { GrowthAiStore } from "./growth-ai-store";
import {
	DeterministicMockInboxAdapter,
	DeterministicMockNlAdapter,
	estimateTokens,
	type InboxAiAdapter,
	type NlCommandAdapter,
} from "./providers";

export interface GrowthAiServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Sales history is read from POS orders, never from POS tables. */
	posSales?: PosSalesService;
	/** Stock figures are read from inventory balances. */
	inventory?: CatalogInventoryService;
	/** Supplier / lead-time / cost context + PO execution. */
	purchasing?: PurchasingService;
	/** Journal posting on approved suggestions (GRW-08). */
	accounting?: AccountingService;
	/** Customer master data for CDP insights (GRW-09). */
	customerCrm?: CustomerCrmService;
	/** Inbox classifier seam; defaults to the deterministic mock. */
	inboxAi?: InboxAiAdapter;
	/** NL command parser seam; defaults to the deterministic mock. */
	nlParser?: NlCommandAdapter;
}

export interface GrowthCallOptions {
	actorId?: string;
	correlationId?: string;
	role?: string;
	/** When false, the orchestrating caller owns audit + events. */
	emitSideEffects?: boolean;
}

const DAY_MS = 86_400_000;
/** Churn risk at or above this flags the customer (GRW-09). */
export const CHURN_FLAG_THRESHOLD = 0.7;

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function dayKey(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

function assertMoney(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function assertConfidence(value: unknown, field: string): number {
	if (typeof value !== "number" || value < 0 || value > 1) {
		throw new ApiError(
			"INVALID_CONFIDENCE",
			`${field} must be a number between 0 and 1`,
			400,
		);
	}
	return value;
}

/**
 * Growth AI application service — the shared frame (GRW-NC01..NC03)
 * plus the forecasting (GRW-01), NL execution (GRW-02), AI inbox
 * (GRW-03) and CDP (GRW-09) features. The commerce features
 * (documents, pricing, offline sync, accounting–tax, partners,
 * benchmarks, owner, social, payments) live in the companion
 * GrowthCommerceService and draft their actions through this
 * service's frame, so every AI action in the module shares one
 * approval queue, one safety policy and one audit trail.
 */
export class GrowthAiService {
	private readonly inboxAi: InboxAiAdapter;
	private readonly nlParser: NlCommandAdapter;

	constructor(
		private readonly store: GrowthAiStore,
		private readonly deps: GrowthAiServiceDeps = {},
	) {
		this.inboxAi = deps.inboxAi ?? new DeterministicMockInboxAdapter();
		this.nlParser = deps.nlParser ?? new DeterministicMockNlAdapter();
	}

	// ── NC01: model registry ────────────────────────────────────────────

	/** Registers (or re-registers) a model for the tenant. */
	registerModel(
		tenantId: string,
		input: {
			key: string;
			displayName: string;
			capability: AiModelCapability;
			provider?: string;
			costPer1kInputTokens: number;
			costPer1kOutputTokens: number;
		},
		options: GrowthCallOptions = {},
	): AiModelRegistration {
		const key = assertNonEmptyString(input.key, "key");
		const existing = this.store.findModelByKey(tenantId, key);
		const now = Date.now();
		const model: AiModelRegistration = {
			id: existing?.id ?? randomUUID(),
			tenantId: tenantKey(tenantId),
			key,
			displayName: assertNonEmptyString(input.displayName, "displayName"),
			capability: input.capability,
			provider: input.provider ?? "deterministic-mock",
			costPer1kInputTokens: assertMoney(
				input.costPer1kInputTokens,
				"costPer1kInputTokens",
			),
			costPer1kOutputTokens: assertMoney(
				input.costPer1kOutputTokens,
				"costPer1kOutputTokens",
			),
			active: true,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		};
		if (existing) this.store.updateModel(model);
		else this.store.insertModel(model);
		this.audit(
			tenantId,
			options,
			"growth.model-registered",
			model.id,
			this.auditSnapshot(model),
			existing ? this.auditSnapshot(existing) : undefined,
		);
		return model;
	}

	listModels(tenantId: string): AiModelRegistration[] {
		this.ensureSeeded(tenantId);
		return this.store.listModels(tenantId);
	}

	/** The active registration for a model key (seeding defaults). */
	modelFor(tenantId: string, key: string): AiModelRegistration {
		this.ensureSeeded(tenantId);
		const model = this.store.findModelByKey(tenantId, key);
		if (!model || !model.active) {
			throw new ApiError(
				"AI_MODEL_NOT_REGISTERED",
				`AI model "${key}" is not registered for this tenant`,
				422,
			);
		}
		return model;
	}

	// ── NC01: prompt / tool governance ──────────────────────────────────

	/**
	 * Registers a prompt template. Registering an existing key again
	 * creates the next version; previous versions stay listed so any
	 * drafted action can be traced to its prompt version.
	 */
	registerPrompt(
		tenantId: string,
		input: { key: string; template: string; toolAllowlist?: string[] },
		options: GrowthCallOptions = {},
	): PromptTemplate {
		const key = assertNonEmptyString(input.key, "key");
		const existing = this.store
			.listPrompts(tenantId)
			.filter((p) => p.key === key);
		const prompt: PromptTemplate = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			key,
			version: existing.length + 1,
			template: assertNonEmptyString(input.template, "template"),
			toolAllowlist: input.toolAllowlist ?? [],
			active: true,
			createdAt: Date.now(),
		};
		this.store.insertPrompt(prompt);
		this.audit(
			tenantId,
			options,
			"growth.prompt-registered",
			prompt.id,
			this.auditSnapshot(prompt),
			existing.length
				? this.auditSnapshot(existing[existing.length - 1])
				: undefined,
		);
		return prompt;
	}

	listPrompts(tenantId: string): PromptTemplate[] {
		return this.store.listPrompts(tenantId);
	}

	// ── NC01: usage metering ────────────────────────────────────────────

	/**
	 * Records one metered AI call. Cost is computed from the model's
	 * registered rates at record time, so a later rate change never
	 * rewrites history. Every provider seam call in the module goes
	 * through here.
	 */
	recordUsage(
		tenantId: string,
		input: {
			modelKey: string;
			operation: string;
			inputText: string;
			outputText: string;
		},
		options: GrowthCallOptions = {},
	): void {
		const model = this.modelFor(tenantId, input.modelKey);
		const inputTokens = estimateTokens(input.inputText);
		const outputTokens = estimateTokens(input.outputText);
		const cost = roundTo(
			(inputTokens / 1000) * model.costPer1kInputTokens +
				(outputTokens / 1000) * model.costPer1kOutputTokens,
		);
		const usage = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			modelKey: model.key,
			operation: input.operation,
			inputTokens,
			outputTokens,
			cost,
			correlationId: options.correlationId,
			createdAt: Date.now(),
		};
		this.store.insertUsage(usage);
		this.audit(
			tenantId,
			options,
			"growth.usage-recorded",
			usage.id,
			this.auditSnapshot(usage),
			this.auditSnapshot(model),
		);
	}

	usageSummary(tenantId: string): AiUsageSummary {
		const records = this.store.listUsage(tenantId);
		const byModel = new Map<
			string,
			{
				calls: number;
				cost: number;
				inputTokens: number;
				outputTokens: number;
			}
		>();
		const byOperation = new Map<string, { calls: number; cost: number }>();
		let totalCost = 0;
		let totalInput = 0;
		let totalOutput = 0;
		for (const record of records) {
			totalCost += record.cost;
			totalInput += record.inputTokens;
			totalOutput += record.outputTokens;
			const m = byModel.get(record.modelKey) ?? {
				calls: 0,
				cost: 0,
				inputTokens: 0,
				outputTokens: 0,
			};
			m.calls += 1;
			m.cost += record.cost;
			m.inputTokens += record.inputTokens;
			m.outputTokens += record.outputTokens;
			byModel.set(record.modelKey, m);
			const o = byOperation.get(record.operation) ?? {
				calls: 0,
				cost: 0,
			};
			o.calls += 1;
			o.cost += record.cost;
			byOperation.set(record.operation, o);
		}
		return {
			tenantId: tenantKey(tenantId),
			totalCost,
			totalCalls: records.length,
			totalInputTokens: totalInput,
			totalOutputTokens: totalOutput,
			byModel: [...byModel.entries()].map(([modelKey, v]) => ({
				modelKey,
				...v,
			})),
			byOperation: [...byOperation.entries()].map(([operation, v]) => ({
				operation,
				...v,
			})),
		};
	}

	// ── NC03: safety policy + incidents ─────────────────────────────────

	getPolicy(tenantId: string): TenantAiPolicy {
		return (
			this.store.getPolicy(tenantId) ?? defaultPolicy(tenantKey(tenantId))
		);
	}

	updatePolicy(
		tenantId: string,
		patch: Partial<
			Pick<
				TenantAiPolicy,
				| "killSwitch"
				| "minConfidenceToExecute"
				| "blockedKinds"
				| "inboxAutomationLevel"
				| "inboxAutoSendMinConfidence"
			>
		>,
		options: GrowthCallOptions = {},
	): TenantAiPolicy {
		const current = this.getPolicy(tenantId);
		const next: TenantAiPolicy = {
			...current,
			tenantId: tenantKey(tenantId),
			killSwitch: patch.killSwitch ?? current.killSwitch,
			minConfidenceToExecute:
				patch.minConfidenceToExecute !== undefined
					? assertConfidence(
							patch.minConfidenceToExecute,
							"minConfidenceToExecute",
						)
					: current.minConfidenceToExecute,
			blockedKinds: patch.blockedKinds ?? current.blockedKinds,
			inboxAutomationLevel:
				patch.inboxAutomationLevel ?? current.inboxAutomationLevel,
			inboxAutoSendMinConfidence:
				patch.inboxAutoSendMinConfidence !== undefined
					? assertConfidence(
							patch.inboxAutoSendMinConfidence,
							"inboxAutoSendMinConfidence",
						)
					: current.inboxAutoSendMinConfidence,
			updatedBy: options.actorId,
			updatedAt: Date.now(),
		};
		this.store.setPolicy(next);
		this.audit(
			tenantId,
			options,
			"growth.policy-updated",
			next.tenantId,
			this.auditSnapshot(next),
			this.auditSnapshot(current),
		);
		return next;
	}

	/** Records an AI incident (also used internally for blocks). */
	recordIncident(
		tenantId: string,
		input: {
			kind: AiIncidentKind;
			actionId?: string;
			detail: string;
			detailKey?: string;
			detailParams?: Record<string, string | number>;
			detailKindKey?: string;
		},
		options: GrowthCallOptions = {},
	): AiIncident {
		const incident: AiIncident = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			kind: input.kind,
			actionId: input.actionId,
			detail: input.detail,
			detailKey: input.detailKey,
			detailParams: input.detailParams,
			detailKindKey: input.detailKindKey,
			reportedBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertIncident(incident);
		this.audit(
			tenantId,
			options,
			"growth.incident-recorded",
			incident.id,
			this.auditSnapshot(incident),
		);
		return incident;
	}

	listIncidents(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<AiIncident> {
		const query = parsePageQuery(pageInput ?? {});
		const all = this.store
			.listIncidents(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			all.slice(start, start + query.pageSize),
			all.length,
			query,
		);
	}

	// ── NC02: the pending-action frame ──────────────────────────────────

	/**
	 * Drafts an action into the approval queue. Policy gates apply at
	 * draft time (GRW-NC03): a killed tenant cannot draft, a blocked
	 * kind cannot draft, and a below-threshold confidence produces a
	 * suggestion-only action that approval will refuse.
	 */
	createAction(
		tenantId: string,
		input: {
			kind: GrowthActionKind;
			source: GrowthActionSource;
			title: string;
			titleKey?: string;
			titleParams?: Record<string, string | number>;
			titleChannelKey?: string;
			titleIntentKey?: string;
			explanation: string;
			payload: Record<string, unknown>;
			confidence: number;
		},
		options: GrowthCallOptions = {},
	): PendingAction {
		const policy = this.getPolicy(tenantId);
		if (policy.killSwitch) {
			this.audit(
				tenantId,
				options,
				"growth.action-drafted",
				input.kind,
				{
					kind: input.kind,
					source: input.source,
					confidence: input.confidence,
					payloadKeys: Object.keys(input.payload ?? {}),
					reasonCode: "AI_DISABLED_FOR_TENANT",
				},
				this.auditSnapshot(policy),
				"denied",
			);
			this.recordIncident(tenantId, {
				kind: "kill-switch-blocked",
				detail: `Draft of ${input.kind} blocked: AI kill switch is on for this tenant`,
				detailKey: "mer.system.growth.incidentDraftKillSwitch",
				detailKindKey: `mer.system.growth.actionKind.${input.kind}`,
			});
			throw new ApiError(
				"AI_DISABLED_FOR_TENANT",
				"AI execution is switched off for this tenant (GRW-NC03 kill switch)",
				403,
			);
		}
		if (policy.blockedKinds.includes(input.kind)) {
			this.audit(
				tenantId,
				options,
				"growth.action-drafted",
				input.kind,
				{
					kind: input.kind,
					source: input.source,
					confidence: input.confidence,
					payloadKeys: Object.keys(input.payload ?? {}),
					reasonCode: "ACTION_KIND_BLOCKED",
				},
				this.auditSnapshot(policy),
				"denied",
			);
			throw new ApiError(
				"ACTION_KIND_BLOCKED",
				`Action kind "${input.kind}" is blocked by the tenant AI policy`,
				422,
			);
		}
		const confidence = assertConfidence(input.confidence, "confidence");
		const executable = confidence >= policy.minConfidenceToExecute;
		const now = Date.now();
		const action: PendingAction = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			kind: input.kind,
			source: input.source,
			title: assertNonEmptyString(input.title, "title"),
			titleKey: input.titleKey,
			titleParams: input.titleParams,
			titleChannelKey: input.titleChannelKey,
			titleIntentKey: input.titleIntentKey,
			explanation: input.explanation,
			payload: input.payload,
			confidence,
			executable,
			status: executable ? "pending" : "suggested",
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertAction(action);
		if (!executable) {
			this.recordIncident(tenantId, {
				kind: "low-confidence-blocked",
				actionId: action.id,
				detail: `Confidence ${confidence} is below the tenant threshold ${policy.minConfidenceToExecute}: action stored as a suggestion only`,
				detailKey: "mer.system.growth.incidentLowConfidence",
				detailParams: {
					v0: confidence,
					v1: policy.minConfidenceToExecute,
				},
			});
		}
		this.audit(
			tenantId,
			options,
			"growth.action-drafted",
			action.id,
			this.auditSnapshot(action),
			this.auditSnapshot(policy),
		);
		return action;
	}

	listActions(
		tenantId: string,
		filter: { status?: string; kind?: string; source?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PendingAction> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listActions(tenantId)
			.filter((action) => {
				if (
					filter.status !== undefined &&
					action.status !== filter.status
				)
					return false;
				if (filter.kind !== undefined && action.kind !== filter.kind)
					return false;
				if (
					filter.source !== undefined &&
					action.source !== filter.source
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

	getAction(tenantId: string, actionId: string): PendingAction {
		const action = this.store.findAction(tenantId, actionId);
		if (!action) {
			throw new ApiError(
				"GROWTH_ACTION_NOT_FOUND",
				"Action not found",
				404,
			);
		}
		return action;
	}

	/**
	 * Approves and executes an action through its host module. The
	 * approval, the execution result (or failure) and the outbox
	 * event all carry the same correlation id, so the whole chain is
	 * traceable (GRW-NC02 acceptance).
	 */
	approveAction(
		tenantId: string,
		actionId: string,
		options: GrowthCallOptions = {},
	): PendingAction {
		const action = this.getAction(tenantId, actionId);
		if (action.status === "executed") return action;
		if (action.status !== "pending" && action.status !== "approved") {
			this.audit(
				tenantId,
				options,
				"growth.action-executed",
				action.id,
				{ status: "executed", reasonCode: "ACTION_NOT_PENDING" },
				this.auditSnapshot(action),
				"denied",
			);
			throw new ApiError(
				"ACTION_NOT_PENDING",
				`Action is ${action.status} and cannot be approved`,
				409,
			);
		}
		const policy = this.getPolicy(tenantId);
		if (policy.killSwitch) {
			this.audit(
				tenantId,
				options,
				"growth.action-executed",
				action.id,
				{ status: "executed", reasonCode: "AI_DISABLED_FOR_TENANT" },
				{
					...this.auditSnapshot(action),
					policy: this.auditSnapshot(policy),
				},
				"denied",
			);
			this.recordIncident(tenantId, {
				kind: "kill-switch-blocked",
				actionId: action.id,
				detail: "Approval blocked: AI kill switch is on for this tenant",
				detailKey: "mer.system.growth.incidentApprovalKillSwitch",
			});
			throw new ApiError(
				"AI_DISABLED_FOR_TENANT",
				"AI execution is switched off for this tenant (GRW-NC03 kill switch)",
				403,
			);
		}
		if (!action.executable) {
			this.audit(
				tenantId,
				options,
				"growth.action-executed",
				action.id,
				{
					status: "executed",
					confidence: action.confidence,
					minConfidenceToExecute: policy.minConfidenceToExecute,
					reasonCode: "CONFIDENCE_BELOW_THRESHOLD",
				},
				this.auditSnapshot(action),
				"denied",
			);
			this.recordIncident(tenantId, {
				kind: "low-confidence-blocked",
				actionId: action.id,
				detail: `Approval refused: confidence ${action.confidence} is below the tenant threshold ${policy.minConfidenceToExecute}`,
				detailKey: "mer.system.growth.incidentApprovalRefused",
				detailParams: {
					v0: action.confidence,
					v1: policy.minConfidenceToExecute,
				},
			});
			throw new ApiError(
				"CONFIDENCE_BELOW_THRESHOLD",
				"This action was drafted below the tenant confidence threshold and is a suggestion only (GRW-NC03)",
				422,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		try {
			const execution = this.executeAction(tenantId, action, {
				...options,
				correlationId,
			});
			const decided: PendingAction = {
				...action,
				status: "executed",
				decidedBy: options.actorId,
				decidedAt: Date.now(),
				execution: { ...execution, executedAt: Date.now() },
				executionError: undefined,
				updatedAt: Date.now(),
			};
			this.store.updateAction(decided);
			this.audit(
				tenantId,
				{ ...options, correlationId },
				"growth.action-executed",
				action.id,
				{
					...this.auditSnapshot(decided),
					hostModule: execution.hostModule,
					hostReferenceId: execution.hostReferenceId,
				},
				this.auditSnapshot(action),
			);
			if (options.emitSideEffects !== false) {
				this.deps.outbox?.append({
					eventId: `growth.action-executed:${action.id}`,
					type: "growth.action-executed",
					tenantId: tenantKey(tenantId),
					correlationId,
					actorId: options.actorId,
					payload: {
						actionId: action.id,
						kind: action.kind,
						hostModule: execution.hostModule,
						hostReferenceId: execution.hostReferenceId,
					},
				});
			}
			return decided;
		} catch (error) {
			const failed: PendingAction = {
				...action,
				status: "failed",
				decidedBy: options.actorId,
				decidedAt: Date.now(),
				executionError:
					error instanceof Error ? error.message : String(error),
				updatedAt: Date.now(),
			};
			this.store.updateAction(failed);
			this.recordIncident(tenantId, {
				kind: "execution-failed",
				actionId: action.id,
				detail: `Execution of ${action.kind} failed: ${failed.executionError}`,
				detailKey: "mer.system.growth.incidentExecutionFailed",
				detailParams: { v0: failed.executionError ?? "" },
				detailKindKey: `mer.system.growth.actionKind.${action.kind}`,
			});
			this.audit(
				tenantId,
				{ ...options, correlationId },
				"growth.action-failed",
				action.id,
				{
					...this.auditSnapshot(failed),
					executionError: undefined,
					reasonCode:
						error instanceof ApiError
							? error.code
							: "EXECUTION_FAILED",
				},
				this.auditSnapshot(action),
				"denied",
			);
			throw error;
		}
	}

	rejectAction(
		tenantId: string,
		actionId: string,
		options: GrowthCallOptions & { note?: string } = {},
	): PendingAction {
		const action = this.getAction(tenantId, actionId);
		if (action.status === "executed" || action.status === "rejected") {
			this.audit(
				tenantId,
				options,
				"growth.action-rejected",
				action.id,
				{
					status: "rejected",
					hasDecisionNote: Boolean(options.note),
					reasonCode: "ACTION_NOT_PENDING",
				},
				this.auditSnapshot(action),
				"denied",
			);
			throw new ApiError(
				"ACTION_NOT_PENDING",
				`Action is ${action.status} and cannot be rejected`,
				409,
			);
		}
		const decided: PendingAction = {
			...action,
			status: "rejected",
			decidedBy: options.actorId,
			decidedAt: Date.now(),
			decisionNote: options.note,
			updatedAt: Date.now(),
		};
		this.store.updateAction(decided);
		this.audit(
			tenantId,
			options,
			"growth.action-rejected",
			action.id,
			{
				...this.auditSnapshot(decided),
				hasDecisionNote: Boolean(options.note),
			},
			this.auditSnapshot(action),
		);
		return decided;
	}

	/**
	 * Executes one approved action through its host. Kinds with a
	 * host executor call the owning module's service; the rest are
	 * recorded executions whose payload travels on the
	 * growth.action-executed event for the host to consume.
	 */
	private executeAction(
		tenantId: string,
		action: PendingAction,
		options: GrowthCallOptions,
	): { hostModule: string; hostReferenceId: string } {
		const payload = action.payload;
		switch (action.kind) {
			case "purchase-order.create": {
				if (!this.deps.purchasing) {
					throw new ApiError(
						"HOST_UNAVAILABLE",
						"purchasing service is not wired",
						503,
					);
				}
				const order = this.deps.purchasing.createPurchaseOrder(
					tenantId,
					{
						supplierId: String(payload.supplierId ?? ""),
						warehouseId: String(payload.warehouseId ?? ""),
						lines:
							(payload.lines as {
								sku: string;
								quantity: number;
								unitCost: number;
								vatRate?: number;
							}[]) ?? [],
						expectedDate:
							typeof payload.expectedDate === "number"
								? payload.expectedDate
								: undefined,
						note: `Growth AI action ${action.id}: ${action.title}`,
					},
					{
						actorId: options.actorId,
						correlationId: options.correlationId,
					},
				);
				return { hostModule: "purchasing", hostReferenceId: order.id };
			}
			case "journal.post": {
				if (!this.deps.accounting) {
					throw new ApiError(
						"HOST_UNAVAILABLE",
						"accounting service is not wired",
						503,
					);
				}
				const entry = this.deps.accounting.postEntry(
					tenantId,
					{
						memo: String(payload.memo ?? action.title),
						lines:
							(payload.lines as {
								accountCode: string;
								debit: number;
								credit: number;
							}[]) ?? [],
						referenceType: "growth-ai",
						referenceId: action.id,
					},
					{
						actorId: options.actorId,
						correlationId: options.correlationId,
					},
				);
				return { hostModule: "accounting", hostReferenceId: entry.id };
			}
			case "document.book": {
				const draft = this.store.findDocumentDraft(
					tenantId,
					String(payload.draftId ?? ""),
				);
				if (!draft) {
					throw new ApiError(
						"DOCUMENT_DRAFT_NOT_FOUND",
						"Document draft not found",
						404,
					);
				}
				let hostReferenceId = draft.extractionId;
				let hostModule = "ai-copilot";
				if (
					draft.supplierId &&
					draft.warehouseId &&
					this.deps.purchasing
				) {
					const order = this.deps.purchasing.createPurchaseOrder(
						tenantId,
						{
							supplierId: draft.supplierId,
							warehouseId: draft.warehouseId,
							lines: draft.lines
								.filter((line) => line.sku)
								.map((line) => ({
									sku: line.sku!,
									quantity: line.quantity,
									unitCost: line.unitPrice,
								})),
							note: `Growth AI document draft ${draft.id} (invoice ${draft.invoiceNumber ?? "n/a"})`,
						},
						{
							actorId: options.actorId,
							correlationId: options.correlationId,
						},
					);
					hostModule = "purchasing";
					hostReferenceId = order.id;
				}
				const approvedDraft = {
					...draft,
					status: "approved" as const,
					updatedAt: Date.now(),
				};
				this.store.updateDocumentDraft(approvedDraft);
				this.audit(
					tenantId,
					options,
					"growth.document-approved",
					draft.id,
					{
						...this.auditSnapshot(approvedDraft),
						hostModule,
						hostReferenceId,
					},
					this.auditSnapshot(draft),
				);
				return { hostModule, hostReferenceId };
			}
			case "inbox.reply": {
				const message = this.store.findInboxMessage(
					tenantId,
					String(payload.messageId ?? ""),
				);
				if (message) {
					const replied = {
						...message,
						status: "replied" as const,
						sentReply: String(payload.reply ?? message.draftReply),
						updatedAt: Date.now(),
					};
					this.store.updateInboxMessage(replied);
					this.audit(
						tenantId,
						options,
						"growth.inbox-replied",
						message.id,
						this.auditSnapshot(replied),
						this.auditSnapshot(message),
					);
				}
				return {
					hostModule: "omnichannel",
					hostReferenceId: String(payload.messageId ?? action.id),
				};
			}
			case "customer.winback-offer":
				// Recorded execution (GRW-UP26): approval is the only
				// trigger that lets the host (marketing-automation /
				// CRM messaging) send the drafted offer; the payload
				// travels on growth.action-executed. Nothing was sent
				// while the action was pending.
				return {
					hostModule: "marketing-automation",
					hostReferenceId: String(payload.customerId ?? action.id),
				};
			case "price.change":
				return { hostModule: "catalog", hostReferenceId: action.id };
			case "stock.transfer":
				return {
					hostModule: "advanced-warehouse",
					hostReferenceId: action.id,
				};
			case "social.publish": {
				const variant = this.store.findSocialVariant(
					tenantId,
					String(payload.variantId ?? ""),
				);
				if (variant) {
					const published = {
						...variant,
						status: "published" as const,
						updatedAt: Date.now(),
					};
					this.store.updateSocialVariant(published);
					this.audit(
						tenantId,
						options,
						"growth.social-published",
						variant.id,
						this.auditSnapshot(published),
						this.auditSnapshot(variant),
					);
				}
				return {
					hostModule: "social-live-commerce",
					hostReferenceId: String(payload.variantId ?? action.id),
				};
			}
			default:
				throw new ApiError(
					"ACTION_KIND_UNSUPPORTED",
					`No executor for action kind "${action.kind}"`,
					422,
				);
		}
	}

	// ── GRW-01: seasonal events ─────────────────────────────────────────

	listSeasonalEvents(tenantId: string): SeasonalEvent[] {
		this.ensureSeeded(tenantId);
		return this.store
			.listSeasonalEvents(tenantId)
			.sort((a, b) => a.startDate.localeCompare(b.startDate));
	}

	createSeasonalEvent(
		tenantId: string,
		input: {
			name: string;
			startDate: string;
			endDate: string;
			upliftFactor: number;
		},
		options: GrowthCallOptions = {},
	): SeasonalEvent {
		if (
			!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ||
			!/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)
		) {
			throw new ApiError(
				"INVALID_DATE",
				"startDate and endDate must be YYYY-MM-DD",
				400,
			);
		}
		if (input.endDate < input.startDate) {
			throw new ApiError(
				"INVALID_DATE_RANGE",
				"endDate must not precede startDate",
				400,
			);
		}
		if (
			typeof input.upliftFactor !== "number" ||
			input.upliftFactor <= 0 ||
			input.upliftFactor > 5
		) {
			throw new ApiError(
				"INVALID_UPLIFT",
				"upliftFactor must be a number in (0, 5]",
				400,
			);
		}
		const event: SeasonalEvent = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			name: assertNonEmptyString(input.name, "name"),
			startDate: input.startDate,
			endDate: input.endDate,
			upliftFactor: input.upliftFactor,
			createdAt: Date.now(),
		};
		this.store.insertSeasonalEvent(event);
		this.audit(
			tenantId,
			options,
			"growth.seasonal-event-created",
			event.id,
			this.auditSnapshot(event),
		);
		return event;
	}

	deleteSeasonalEvent(
		tenantId: string,
		eventId: string,
		options: GrowthCallOptions = {},
	): { deleted: boolean } {
		const existing = this.store
			.listSeasonalEvents(tenantId)
			.find((event) => event.id === eventId);
		const deleted = this.store.deleteSeasonalEvent(tenantId, eventId);
		if (!deleted) {
			throw new ApiError(
				"SEASONAL_EVENT_NOT_FOUND",
				"Seasonal event not found",
				404,
			);
		}
		this.audit(
			tenantId,
			options,
			"growth.seasonal-event-deleted",
			eventId,
			{ deleted: true },
			existing ? this.auditSnapshot(existing) : undefined,
		);
		return { deleted: true };
	}

	// ── GRW-01: demand forecasts + reorder proposals ────────────────────

	/**
	 * Runs the deterministic demand forecast (method documented on
	 * the domain model). Reads POS orders + inventory balances +
	 * purchasing history through the owning modules' services and
	 * stores the run, including its self-backtest when the window
	 * carries enough history (GRW-NC04).
	 */
	runForecast(
		tenantId: string,
		input: { windowDays?: number; horizonDays?: number } = {},
		options: GrowthCallOptions = {},
	): DemandForecastRun {
		const windowDays = input.windowDays ?? getNumberSetting(tenantId, "growth.forecastWindowDays", 28);
		const horizonDays = input.horizonDays ?? getNumberSetting(tenantId, "growth.forecastHorizonDays", 14);
		if (
			windowDays < 7 ||
			windowDays > 180 ||
			horizonDays < 1 ||
			horizonDays > 60
		) {
			throw new ApiError(
				"INVALID_FORECAST_WINDOW",
				"windowDays must be 7..180 and horizonDays 1..60",
				400,
			);
		}
		this.ensureSeeded(tenantId);
		const skus = this.computeSkuForecasts(
			tenantId,
			windowDays,
			horizonDays,
		);
		const backtest = this.computeBacktest(tenantId, windowDays);
		const run: DemandForecastRun = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			windowDays,
			horizonDays,
			method: "baseline = mean daily POS velocity over the window; each day scaled by weekday seasonality and tenant seasonal-event uplift; order suggestion = horizon demand + one lead time of demand − available",
			skus,
			stockRisks: skus
				.filter(
					(s) =>
						s.daysOfCover !== null && s.daysOfCover <= horizonDays,
				)
				.map((s) => ({
					sku: s.sku,
					warehouseId: s.warehouseId,
					daysOfCover: s.daysOfCover!,
				})),
			backtest,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertForecastRun(run);
		this.recordUsage(
			tenantId,
			{
				modelKey: "mer-forecast-engine",
				operation: "forecast.run",
				inputText: `window=${windowDays} horizon=${horizonDays} skus=${skus.length}`,
				outputText: `risks=${run.stockRisks.length}`,
			},
			options,
		);
		this.audit(tenantId, options, "growth.forecast-run", run.id, {
			...this.auditSnapshot(run),
			skuCount: skus.length,
			stockRiskCount: run.stockRisks.length,
			backtestMape: backtest?.mape,
		});
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `growth.forecast-completed:${run.id}`,
				type: "growth.forecast-completed",
				tenantId: tenantKey(tenantId),
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					runId: run.id,
					horizonDays,
					skuCount: skus.length,
					proposalCount: 0,
				},
			});
		}
		return run;
	}

	getForecastRun(tenantId: string, runId: string): DemandForecastRun {
		const run = this.store.findForecastRun(tenantId, runId);
		if (!run) {
			throw new ApiError(
				"FORECAST_NOT_FOUND",
				"Forecast run not found",
				404,
			);
		}
		return run;
	}

	/**
	 * Turns a forecast run's order suggestions into pending actions
	 * (kind purchase-order.create). SKUs without purchasing history
	 * are skipped with an explicit reason — the frame never invents a
	 * supplier or a cost.
	 */
	createReorderProposals(
		tenantId: string,
		runId: string,
		options: GrowthCallOptions = {},
	): {
		created: PendingAction[];
		skipped: { sku: string; warehouseId: string; reason: string }[];
	} {
		const run = this.getForecastRun(tenantId, runId);
		const created: PendingAction[] = [];
		const skipped: { sku: string; warehouseId: string; reason: string }[] =
			[];
		for (const sku of run.skus) {
			if (sku.suggestedOrderQuantity <= 0) continue;
			if (!sku.supplierId || sku.lastUnitCost === undefined) {
				skipped.push({
					sku: sku.sku,
					warehouseId: sku.warehouseId,
					reason: "No purchasing history for this SKU: supplier and unit cost are unknown, so no order can be drafted",
				});
				continue;
			}
			const action = this.createAction(
				tenantId,
				{
					kind: "purchase-order.create",
					source: "forecast",
					title: `Import ${sku.suggestedOrderQuantity} × ${sku.sku} cho kho ${sku.warehouseId}`,
					titleKey: "mer.system.growth.importSkuToWarehouse",
					titleParams: {
						v0: sku.suggestedOrderQuantity,
						v1: sku.sku,
						v2: sku.warehouseId,
					},
					explanation: sku.explanation.join("; "),
					payload: {
						supplierId: sku.supplierId,
						warehouseId: sku.warehouseId,
						lines: [
							{
								sku: sku.sku,
								quantity: sku.suggestedOrderQuantity,
								unitCost: sku.lastUnitCost,
							},
						],
						forecastRunId: run.id,
					},
					confidence: sku.confidence,
				},
				options,
			);
			created.push(action);
			if (options.emitSideEffects !== false) {
				this.deps.outbox?.append({
					eventId: `growth.reorder-proposed:${action.id}`,
					type: "growth.reorder-proposed",
					tenantId: tenantKey(tenantId),
					correlationId:
						options.correlationId ?? createCorrelationId(),
					actorId: options.actorId,
					payload: {
						actionId: action.id,
						sku: sku.sku,
						warehouseId: sku.warehouseId,
						quantity: sku.suggestedOrderQuantity,
						supplierId: sku.supplierId,
					},
				});
			}
		}
		return { created, skipped };
	}

	// ── GRW-02: natural-language execution ──────────────────────────────

	/**
	 * Parses one Vietnamese command over the NL seam and drafts the
	 * corresponding action. Anything the parser cannot determine is
	 * returned as a clarification question — the module never guesses
	 * a SKU, a quantity or a supplier (GRW-02 acceptance).
	 */
	submitCommand(
		tenantId: string,
		input: { text: string },
		options: GrowthCallOptions = {},
	): {
		status: "drafted" | "clarification-needed";
		action?: PendingAction;
		question?: string;
		missing: string[];
	} {
		const text = assertNonEmptyString(input.text, "text");
		const parsed = this.nlParser.parse(text);
		this.recordUsage(
			tenantId,
			{
				modelKey: "mer-nl-executor",
				operation: "command.parse",
				inputText: text,
				outputText: JSON.stringify(parsed),
			},
			options,
		);
		if (parsed.kind === "unknown" || parsed.missing.length > 0) {
			const question =
				parsed.kind === "unknown"
					? "I did not understand this command. I can currently execute purchase commands, e.g. “nhập 50 SKU-001 from supplier ABC”. Please describe it in more detail."
					: `The command is missing information: ${parsed.missing.join(", ")}. Please add it so I can prepare the exact action.`;
			this.audit(
				tenantId,
				options,
				"growth.command-clarified",
				"",
				{
					textLength: text.length,
					kind: parsed.kind,
					sku: parsed.sku,
					quantity: parsed.quantity,
					missing: parsed.missing,
				},
				{ textLength: text.length },
			);
			return {
				status: "clarification-needed",
				question,
				missing: parsed.missing,
			};
		}
		// Resolve execution context from real module data: the
		// supplier + cost come from purchasing history, the warehouse
		// from live stock of the SKU (or the tenant's first warehouse
		// holding any balance).
		const purchase = this.purchaseContext(tenantId, parsed.sku!);
		if (!purchase.supplierId || purchase.lastUnitCost === undefined) {
			return {
				status: "clarification-needed",
				question: `No purchase history for ${parsed.sku} so the supplier and purchase price are unknown. Please provide the supplier for this item.`,
				missing: ["supplier"],
			};
		}
		const warehouseId = this.warehouseForSku(tenantId, parsed.sku!);
		if (!warehouseId) {
			return {
				status: "clarification-needed",
				question: `The receiving warehouse for ${parsed.sku}. could not be determined. Please provide the warehouse code.`,
				missing: ["warehouse"],
			};
		}
		const action = this.createAction(
			tenantId,
			{
				kind: "purchase-order.create",
				source: "command",
				title: `Import ${parsed.quantity} × ${parsed.sku} (command: “${text}”)`,
				titleKey: "mer.system.growth.importSkuFromCommand",
				titleParams: {
					v0: parsed.quantity ?? 0,
					v1: parsed.sku ?? "",
					v2: text,
				},
				explanation: `Prepared from a natural-language command via seam ${this.nlParser.name}; supplier + purchase price taken from the latest purchase history of ${parsed.sku}.`,
				payload: {
					supplierId: purchase.supplierId,
					warehouseId,
					lines: [
						{
							sku: parsed.sku,
							quantity: parsed.quantity,
							unitCost: purchase.lastUnitCost,
						},
					],
					commandText: text,
				},
				confidence: 0.9,
			},
			options,
		);
		return { status: "drafted", action, missing: [] };
	}

	// ── GRW-03: AI inbox ────────────────────────────────────────────────

	/**
	 * Classifies one inbound message, drafts its reply and routes it
	 * by the tenant automation level + sensitivity + confidence:
	 * sensitive messages always wait for a human; "auto" sends only
	 * low-risk intents at or above the auto-send threshold.
	 */
	ingestInboxMessage(
		tenantId: string,
		input: {
			channel: InboxChannel;
			conversationId: string;
			customerId?: string;
			text: string;
			productName?: string;
			shopName?: string;
		},
		options: GrowthCallOptions = {},
	): InboxMessage {
		const text = assertNonEmptyString(input.text, "text");
		const classification = this.inboxAi.classify(text);
		const draftReply = this.inboxAi.draftReply(classification.intent, {
			productName: input.productName,
			shopName: input.shopName,
		});
		this.recordUsage(
			tenantId,
			{
				modelKey: "mer-inbox-classifier",
				operation: "inbox.classify",
				inputText: text,
				outputText: `${classification.intent}:${draftReply}`,
			},
			options,
		);
		const policy = this.getPolicy(tenantId);
		const now = Date.now();
		const message: InboxMessage = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			channel: input.channel,
			conversationId: assertNonEmptyString(
				input.conversationId,
				"conversationId",
			),
			customerId: input.customerId,
			text,
			intent: classification.intent,
			confidence: classification.confidence,
			sensitive: classification.sensitive,
			draftReply,
			status: "drafted",
			createdAt: now,
			updatedAt: now,
		};
		const canAutoSend =
			policy.inboxAutomationLevel === "auto" &&
			!classification.sensitive &&
			(classification.intent === "greeting" ||
				classification.intent === "shipping-ask") &&
			classification.confidence >= policy.inboxAutoSendMinConfidence;
		if (canAutoSend) {
			message.status = "auto-sent";
			message.sentReply = draftReply;
		} else if (policy.inboxAutomationLevel !== "suggest") {
			const action = this.createAction(
				tenantId,
				{
					kind: "inbox.reply",
					source: "inbox",
					title: `Reply to message ${input.channel} (${classification.intent})`,
					titleKey: "mer.system.growth.replyToMessage",
					titleChannelKey: `mer.system.growth.channel.${input.channel}`,
					titleIntentKey: `mer.system.growth.intent.${classification.intent}`,
					explanation: classification.sensitive
						? "Sensitive message (complaint/price): human approval is required per GRW-03."
						: `Intent ${classification.intent}, confidence ${classification.confidence}.`,
					payload: { messageId: message.id, reply: draftReply },
					confidence: classification.confidence,
				},
				options,
			);
			message.status = "queued";
			message.actionId = action.id;
		}
		this.store.insertInboxMessage(message);
		this.audit(
			tenantId,
			options,
			"growth.inbox-classified",
			message.id,
			this.auditSnapshot(message),
			this.auditSnapshot(policy),
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `growth.inbox-message-classified:${message.id}`,
				type: "growth.inbox-message-classified",
				tenantId: tenantKey(tenantId),
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					messageId: message.id,
					channel: message.channel,
					intent: message.intent,
					confidence: message.confidence,
					requiresApproval: message.status !== "auto-sent",
				},
			});
		}
		return message;
	}

	listInboxMessages(
		tenantId: string,
		filter: { status?: string; intent?: string; channel?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<InboxMessage> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listInboxMessages(tenantId)
			.filter((m) => {
				if (filter.status !== undefined && m.status !== filter.status)
					return false;
				if (filter.intent !== undefined && m.intent !== filter.intent)
					return false;
				if (
					filter.channel !== undefined &&
					m.channel !== filter.channel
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

	inboxStats(tenantId: string): InboxStats {
		const messages = this.store.listInboxMessages(tenantId);
		const byIntent: Record<string, number> = {};
		const byStatus: Record<string, number> = {};
		let decided = 0;
		let accepted = 0;
		for (const message of messages) {
			byIntent[message.intent] = (byIntent[message.intent] ?? 0) + 1;
			byStatus[message.status] = (byStatus[message.status] ?? 0) + 1;
			if (
				message.status === "replied" ||
				message.status === "auto-sent"
			) {
				decided += 1;
				accepted += 1;
			} else if (message.status === "ignored") {
				decided += 1;
			}
		}
		return {
			tenantId: tenantKey(tenantId),
			total: messages.length,
			byIntent,
			byStatus,
			autoSent: byStatus["auto-sent"] ?? 0,
			acceptanceRate: decided === 0 ? 0 : accepted / decided,
		};
	}

	// ── GRW-09: CDP & churn ─────────────────────────────────────────────

	/**
	 * Recomputes customer insights from CRM master data + POS order
	 * history. Model (documented, deterministic): churnRisk grows
	 * with recency (days since last order, capped at 120) and falls
	 * with frequency; CLV projects the trailing window's monthly
	 * spend over 12 months. High-risk customers are flagged on the
	 * outbox so CRM-facing consumers can react (GRW-09 flow).
	 */
	refreshInsights(
		tenantId: string,
		input: { windowDays?: number } = {},
		options: GrowthCallOptions = {},
	): CustomerInsight[] {
		const windowDays = input.windowDays ?? getNumberSetting(tenantId, "growth.insightWindowDays", 180);
		const churnFlagThreshold = getNumberSetting(tenantId, "growth.churnFlagThreshold", CHURN_FLAG_THRESHOLD);
		const now = Date.now();
		const since = now - windowDays * DAY_MS;
		const customers = this.collectCustomers(tenantId);
		const orders = this.collectOrders(tenantId).filter(
			(o) => o.status !== "returned",
		);
		const byCustomer = new Map<string, PosOrder[]>();
		for (const order of orders) {
			const list = byCustomer.get(order.customerId) ?? [];
			list.push(order);
			byCustomer.set(order.customerId, list);
		}
		const insights: CustomerInsight[] = [];
		for (const customer of customers) {
			if (customer.status === "merged") continue;
			const mine = (byCustomer.get(customer.id) ?? []).sort(
				(a, b) => a.createdAt - b.createdAt,
			);
			const inWindow = mine.filter((o) => o.createdAt >= since);
			const frequency = inWindow.length;
			const monetary = inWindow.reduce((sum, o) => sum + o.total, 0);
			const last = mine[mine.length - 1];
			const recencyDays = last
				? Math.floor((now - last.createdAt) / DAY_MS)
				: null;
			const averageOrderValue =
				frequency > 0 ? divideTo(monetary, frequency) : 0;
			const recencyComponent =
				recencyDays === null ? 1 : Math.min(recencyDays, 120) / 120;
			const frequencyComponent = 1 - Math.min(frequency, 10) / 10;
			const churnRisk = Number(
				Math.min(
					1,
					0.65 * recencyComponent + 0.35 * frequencyComponent,
				).toFixed(4),
			);
			const monthsInWindow = Math.max(1, windowDays / 30);
			const clvEstimate = applyRate(monetary / monthsInWindow, 12);
			const segment = this.segmentFor({
				recencyDays,
				frequency,
				monetary,
				firstOrderAt: mine[0]?.createdAt,
				now,
			});
			const insight: CustomerInsight = {
				id: randomUUID(),
				tenantId: tenantKey(tenantId),
				customerId: customer.id,
				recencyDays,
				frequency,
				monetary,
				averageOrderValue,
				churnRisk,
				clvEstimate,
				segment,
				nextBestAction: this.nextBestActionFor(segment),
				explanation: [
					`Last purchase: ${recencyDays === null ? "never purchased" : `${recencyDays} days ago`}`,
					`${frequency} orders in ${windowDays} days, total ${monetary} VND`,
					`Churn risk ${churnRisk} per the RFM model (recency 65% + frequency 35%)`,
				],
				computedAt: now,
			};
			insights.push(insight);
			if (
				churnRisk >= churnFlagThreshold &&
				options.emitSideEffects !== false
			) {
				this.deps.outbox?.append({
					eventId: `growth.churn-flagged:${insight.id}`,
					type: "growth.churn-flagged",
					tenantId: tenantKey(tenantId),
					correlationId:
						options.correlationId ?? createCorrelationId(),
					actorId: options.actorId,
					payload: {
						customerId: customer.id,
						churnRisk,
						segment,
						nextBestAction: insight.nextBestAction,
					},
				});
			}
		}
		const previousInsights = this.store.listInsights(tenantId);
		this.store.replaceInsights(tenantId, insights);
		this.audit(
			tenantId,
			options,
			"growth.cdp-refreshed",
			tenantKey(tenantId),
			{
				windowDays,
				customers: insights.length,
				highRisk: insights.filter(
					(i) => i.churnRisk >= churnFlagThreshold,
				).length,
				totalClv: insights.reduce((sum, i) => sum + i.clvEstimate, 0),
			},
			{
				customers: previousInsights.length,
				highRisk: previousInsights.filter(
					(i) => i.churnRisk >= churnFlagThreshold,
				).length,
				totalClv: previousInsights.reduce(
					(sum, i) => sum + i.clvEstimate,
					0,
				),
			},
		);
		return insights;
	}

	listInsights(
		tenantId: string,
		filter: { segment?: string; minChurnRisk?: number } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CustomerInsight> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listInsights(tenantId)
			.filter((i) => {
				if (
					filter.segment !== undefined &&
					normalizeSearchText(i.segment) !==
						normalizeSearchText(filter.segment)
				)
					return false;
				if (
					filter.minChurnRisk !== undefined &&
					i.churnRisk < filter.minChurnRisk
				)
					return false;
				return true;
			})
			.sort((a, b) => b.churnRisk - a.churnRisk);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	segmentSummary(
		tenantId: string,
	): { segment: CustomerSegment; customers: number; totalClv: number }[] {
		const bySegment = new Map<
			CustomerSegment,
			{ customers: number; totalClv: number }
		>();
		for (const insight of this.store.listInsights(tenantId)) {
			const row = bySegment.get(insight.segment) ?? {
				customers: 0,
				totalClv: 0,
			};
			row.customers += 1;
			row.totalClv += insight.clvEstimate;
			bySegment.set(insight.segment, row);
		}
		return [...bySegment.entries()].map(([segment, v]) => ({
			segment,
			...v,
		}));
	}

	/**
	 * Drafts a personalised winback offer for one customer
	 * (GRW-UP26) and queues it as a pending action. The discount is
	 * sized deterministically from churn risk (5/10/15/20% tiers) and
	 * CLV (high-CLV customers may reach 25%, low-CLV capped at 10%;
	 * the VND cap is 2% of CLV clamped to 50k..500k). Nothing is sent
	 * to the customer here: only approval of the pending action lets
	 * the host send the drafted message.
	 */
	createWinbackOffer(
		tenantId: string,
		customerId: string,
		input: {
			channel?: WinbackOffer["channel"];
			maxDiscountPercent?: number;
			validDays?: number;
		} = {},
		options: GrowthCallOptions = {},
	): {
		insight: CustomerInsight;
		offer: WinbackOffer;
		action: PendingAction;
		sent: false;
	} {
		const validator = new FieldValidator();
		let channel: WinbackOffer["channel"] = "zalo";
		let validDays = 14;
		validator
			.check(() => {
				if (input.channel !== undefined) {
					channel = assertEnum(input.channel, "channel", [
						"zalo",
						"sms",
						"email",
					] as const);
				}
			})
			.check(() => {
				if (input.maxDiscountPercent !== undefined) {
					assertNumber(
						input.maxDiscountPercent,
						"maxDiscountPercent",
						{ min: 1, max: 50 },
					);
				}
			})
			.check(() => {
				if (input.validDays !== undefined) {
					validDays = assertNumber(input.validDays, "validDays", {
						integer: true,
						min: 1,
						max: 90,
					});
				}
			});
		validator.throwIfInvalid();
		let insight = this.store
			.listInsights(tenantId)
			.find((row) => row.customerId === customerId);
		if (!insight) {
			insight = this.refreshInsights(tenantId, {}, options).find(
				(row) => row.customerId === customerId,
			);
		}
		if (!insight) {
			throw new ApiError(
				"CUSTOMER_INSIGHT_NOT_FOUND",
				`Not found: customer ${customerId} in the CDP; check the customer code or run cdp/refresh`,
				404,
				{ customerId },
			);
		}
		const risk = insight.churnRisk;
		let discountPercent =
			risk >= 0.85 ? 20 : risk >= 0.7 ? 15 : risk >= 0.5 ? 10 : 5;
		if (insight.clvEstimate >= 20_000_000) discountPercent += 5;
		if (insight.clvEstimate < 2_000_000)
			discountPercent = Math.min(discountPercent, 10);
		discountPercent = Math.min(discountPercent, 25);
		if (input.maxDiscountPercent !== undefined) {
			discountPercent = Math.min(
				discountPercent,
				input.maxDiscountPercent,
			);
		}
		const maxDiscountAmount = Math.min(
			500_000,
			Math.max(
				50_000,
				divideTo(percentOf(insight.clvEstimate, 2), 10_000) * 10_000,
			),
		);
		const expiresAt = dayKey(Date.now() + validDays * DAY_MS);
		const voucherCode = `WINBACK-${
			customerId
				.replace(/[^a-zA-Z0-9]/g, "")
				.slice(-6)
				.toUpperCase() || "MER"
		}-${discountPercent}`;
		const offer: WinbackOffer = {
			customerId,
			segment: insight.segment,
			churnRisk: risk,
			clvEstimate: insight.clvEstimate,
			discountPercent,
			maxDiscountAmount,
			voucherCode,
			channel,
			messageDraft:
				`Chào bạn, chúng tôi rất nhớ bạn${insight.recencyDays !== null ? ` (đã ${insight.recencyDays} ngày từ lần mua gần nhất)` : ""}. ` +
				`Tặng bạn ưu đãi giảm ${discountPercent}% (tối đa ${maxDiscountAmount} VND) với mã ${voucherCode}, áp dụng tới ${expiresAt}. ` +
				`Rất mong được phục vụ bạn trở lại!`,
			expiresAt,
			explanation: [
				`Segment ${insight.segment}, churn risk ${risk}, estimated CLV ${insight.clvEstimate} VND`,
				`Discount of ${discountPercent}% per risk/CLV tier, capped at ${maxDiscountAmount} VND (2% CLV, clamped to 50.000–500.000)`,
				"The offer is only a draft in the approval queue; it has not been sent to the customer.",
			],
		};
		const action = this.createAction(
			tenantId,
			{
				kind: "customer.winback-offer",
				source: "cdp",
				title: `Customer retention offer ${customerId}: discount ${discountPercent}%`,
				titleKey: "mer.system.growth.retentionOffer",
				titleParams: { v0: customerId, v1: discountPercent },
				explanation: offer.explanation.join("; "),
				payload: { ...offer },
				confidence: Number(
					Math.min(0.95, 0.55 + 0.4 * risk).toFixed(4),
				),
			},
			options,
		);
		this.audit(
			tenantId,
			options,
			"growth.winback-offer-drafted",
			action.id,
			{ ...this.auditSnapshot(offer), actionId: action.id, sent: false },
			this.auditSnapshot(insight),
		);
		return { insight, offer, action, sent: false };
	}

	// ── Shared reads used by the commerce service ───────────────────────

	/** All POS orders of the tenant (paged through the POS service). */
	collectOrders(tenantId: string): PosOrder[] {
		if (!this.deps.posSales) return [];
		const orders: PosOrder[] = [];
		let page = 1;
		for (;;) {
			const result = this.deps.posSales.listOrders(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			orders.push(...result.items);
			if (orders.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return orders;
	}

	/** All stock balances of the tenant (paged through inventory). */
	collectBalances(tenantId: string): StockBalance[] {
		if (!this.deps.inventory) return [];
		const balances: StockBalance[] = [];
		let page = 1;
		for (;;) {
			const result = this.deps.inventory.listBalances(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			balances.push(...result.items);
			if (balances.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return balances;
	}

	/** Mean units sold per day per "warehouseId:sku" over the window. */
	salesVelocity(
		tenantId: string,
		windowDays: number,
		orders?: PosOrder[],
	): Map<string, number> {
		const since = Date.now() - windowDays * DAY_MS;
		const quantities = new Map<string, number>();
		for (const order of orders ?? this.collectOrders(tenantId)) {
			if (order.createdAt < since || order.status === "returned")
				continue;
			for (const line of order.lines) {
				const key = `${order.warehouseId}:${line.sku}`;
				quantities.set(key, (quantities.get(key) ?? 0) + line.quantity);
			}
		}
		const velocity = new Map<string, number>();
		for (const [key, quantity] of quantities.entries()) {
			velocity.set(key, quantity / windowDays);
		}
		return velocity;
	}

	/** Supplier + last unit cost + lead time for a SKU, from PO history. */
	purchaseContext(
		tenantId: string,
		sku: string,
	): { supplierId?: string; lastUnitCost?: number; leadTimeDays: number } {
		if (!this.deps.purchasing) return { leadTimeDays: 7 };
		let page = 1;
		let best:
			| { supplierId: string; lastUnitCost: number; leadTimeDays: number }
			| undefined;
		for (;;) {
			const result = this.deps.purchasing.listPurchaseOrders(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			for (const order of result.items) {
				const line = order.lines.find((l) => l.sku === sku);
				if (!line) continue;
				// First match wins: purchase orders list newest first.
				best = {
					supplierId: order.supplierId,
					lastUnitCost: line.unitCost,
					leadTimeDays: order.expectedDate
						? Math.max(
								1,
								Math.round(
									(order.expectedDate - order.createdAt) /
										DAY_MS,
								),
							)
						: 7,
				};
				break;
			}
			if (best || result.items.length === 0 || page * 200 >= result.total)
				break;
			page += 1;
		}
		return best ?? { leadTimeDays: 7 };
	}

	/** Allowlist-ish snapshot for audit: free text, payloads and secrets never land in the trail. */
	auditSnapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const omit = new Set([
			"tenantId",
			"createdAt",
			"updatedAt",
			"title",
			"titleParams",
			"explanation",
			"detail",
			"detailParams",
			"decisionNote",
			"note",
			"reason",
			"description",
			"supplierName",
			"customerName",
			"email",
			"phone",
			"address",
			"keyHash",
			"secret",
			"apiKey",
			"token",
			"accessToken",
			"refreshToken",
			"password",
			"rawPayload",
			"body",
			"content",
			"caption",
			"message",
			"reply",
			"webhookUrl",
			"qrPayload",
			"lowConfidenceFields",
		]);
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (omit.has(key)) continue;
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			if (key === "transaction" && entry && typeof entry === "object") {
				const tx = entry as Record<string, unknown>;
				out.transaction = {
					clientTxId: tx.clientTxId,
					warehouseId: tx.warehouseId,
					total: tx.total,
					lineCount: Array.isArray(tx.lines) ? tx.lines.length : 0,
				};
				continue;
			}
			if (
				[
					"template",
					"text",
					"draftReply",
					"sentReply",
					"messageDraft",
				].includes(key)
			) {
				out[`${key}Length`] =
					typeof entry === "string" ? entry.length : 0;
				continue;
			}
			if (
				(key === "voucherCode" || key === "code") &&
				typeof entry === "string"
			) {
				out[`${key}Last4`] = entry.slice(-4);
				continue;
			}
			if (key === "supplierTaxCode" && typeof entry === "string") {
				out.supplierTaxCodeLast4 = entry.slice(-4);
				continue;
			}
			if ((key === "lines" || key === "skus") && Array.isArray(entry)) {
				out[key] = entry.map((line) => {
					if (!line || typeof line !== "object") return line;
					const {
						description: _d,
						name: _n,
						explanation: _e,
						...rest
					} = line as Record<string, unknown>;
					return rest;
				});
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	/** Writes one row to the shared audit trail (audit-activity). */
	audit(
		tenantId: string,
		options: GrowthCallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantKey(tenantId),
			actorId: options.actorId ?? "system",
			action,
			objectType: "growth-ai",
			objectId,
			module: "growth-ai",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	// ── Internals ───────────────────────────────────────────────────────

	/** Seeds the default model registry + demand calendar, once. */
	private ensureSeeded(tenantId: string): void {
		const key = tenantKey(tenantId);
		if (this.store.listModels(key).length === 0) {
			const now = Date.now();
			for (const model of DEFAULT_AI_MODELS) {
				this.store.insertModel({
					id: randomUUID(),
					tenantId: key,
					key: model.key,
					displayName: model.displayName,
					capability: model.capability,
					provider: "deterministic-mock",
					costPer1kInputTokens: model.costPer1kInputTokens,
					costPer1kOutputTokens: model.costPer1kOutputTokens,
					active: true,
					createdAt: now,
					updatedAt: now,
				});
			}
		}
		if (this.store.listSeasonalEvents(key).length === 0) {
			const now = Date.now();
			const year = new Date(now).getUTCFullYear();
			for (const def of DEFAULT_SEASONAL_EVENTS) {
				if (def.name.startsWith("Ngày lương")) {
					// Payday windows recur monthly: seed all 12 months.
					for (let month = 1; month <= 12; month++) {
						const mm = String(month).padStart(2, "0");
						this.store.insertSeasonalEvent({
							id: randomUUID(),
							tenantId: key,
							name: def.name,
							startDate: `${year}-${mm}-${def.monthDayStart.slice(3)}`,
							endDate: `${year}-${mm}-${def.monthDayEnd.slice(3)}`,
							upliftFactor: def.upliftFactor,
							createdAt: now,
						});
					}
				} else {
					for (const y of [year, year + 1]) {
						// GRW-UP26: lunar-calendar events (Tết) seed
						// their exact per-year window when the table
						// has one; other years use the fallback range.
						const exact = def.exactDatesByYear?.[y];
						this.store.insertSeasonalEvent({
							id: randomUUID(),
							tenantId: key,
							name: def.name,
							startDate: `${y}-${exact?.monthDayStart ?? def.monthDayStart}`,
							endDate: `${y}-${exact?.monthDayEnd ?? def.monthDayEnd}`,
							upliftFactor: def.upliftFactor,
							createdAt: now,
						});
					}
				}
			}
		}
	}

	private computeSkuForecasts(
		tenantId: string,
		windowDays: number,
		horizonDays: number,
	): SkuForecast[] {
		const now = Date.now();
		const since = now - windowDays * DAY_MS;
		const orders = this.collectOrders(tenantId).filter(
			(o) => o.status !== "returned" && o.createdAt >= since,
		);
		const balances = this.collectBalances(tenantId);
		const events = this.store.listSeasonalEvents(tenantId);
		// Weekday seasonality per (warehouse, sku): weekday mean / overall mean.
		const perKeyWeekday = new Map<
			string,
			Map<number, { qty: number; days: Set<string> }>
		>();
		const perKeyTotal = new Map<string, number>();
		const perKeyDays = new Map<string, Set<string>>();
		for (const order of orders) {
			const date = new Date(order.createdAt);
			const weekday = date.getUTCDay();
			const dateStr = dayKey(order.createdAt);
			for (const line of order.lines) {
				const key = `${order.warehouseId}:${line.sku}`;
				perKeyTotal.set(
					key,
					(perKeyTotal.get(key) ?? 0) + line.quantity,
				);
				const days = perKeyDays.get(key) ?? new Set<string>();
				days.add(dateStr);
				perKeyDays.set(key, days);
				const weekdayMap = perKeyWeekday.get(key) ?? new Map();
				const cell = weekdayMap.get(weekday) ?? {
					qty: 0,
					days: new Set<string>(),
				};
				cell.qty += line.quantity;
				cell.days.add(dateStr);
				weekdayMap.set(weekday, cell);
				perKeyWeekday.set(key, weekdayMap);
			}
		}
		const forecasts: SkuForecast[] = [];
		for (const balance of balances) {
			const key = `${balance.warehouseId}:${balance.sku}`;
			const total = perKeyTotal.get(key) ?? 0;
			const baseline = total / windowDays;
			const purchase = this.purchaseContext(tenantId, balance.sku);
			const days: { date: string; quantity: number }[] = [];
			let totalForecast = 0;
			const appliedEvents = new Set<string>();
			for (let offset = 1; offset <= horizonDays; offset++) {
				const dateMs = now + offset * DAY_MS;
				const dateStr = dayKey(dateMs);
				const weekday = new Date(dateMs).getUTCDay();
				let factor = 1;
				if (baseline > 0) {
					const cell = perKeyWeekday.get(key)?.get(weekday);
					if (cell && cell.days.size > 0) {
						const weekdayMean = cell.qty / cell.days.size;
						const overallMean =
							total / (perKeyDays.get(key)?.size ?? windowDays);
						if (overallMean > 0) factor = weekdayMean / overallMean;
					}
				}
				let eventFactor = 1;
				for (const event of events) {
					if (
						dateStr >= event.startDate &&
						dateStr <= event.endDate
					) {
						eventFactor *= event.upliftFactor;
						appliedEvents.add(event.name);
					}
				}
				const quantity = Number(
					(baseline * factor * eventFactor).toFixed(3),
				);
				days.push({ date: dateStr, quantity });
				totalForecast += quantity;
			}
			totalForecast = Number(totalForecast.toFixed(2));
			const daysOfCover =
				baseline > 0
					? Number((balance.available / baseline).toFixed(2))
					: null;
			const suggestedOrderQuantity = Math.max(
				0,
				Math.ceil(
					totalForecast +
						baseline * purchase.leadTimeDays -
						balance.available,
				),
			);
			const activeDays = perKeyDays.get(key)?.size ?? 0;
			const confidence = Number(
				Math.min(0.95, 0.3 + 0.65 * (activeDays / windowDays)).toFixed(
					4,
				),
			);
			const explanation = [
				`Baseline sales rate ${baseline.toFixed(2)} sp/days trong ${windowDays} days qua`,
				`Available stock ${balance.available}, enough for ${daysOfCover === null ? "—" : `${daysOfCover} days`}`,
				`Supplier lead time ${purchase.leadTimeDays} days`,
			];
			if (appliedEvents.size > 0) {
				explanation.push(
					`Seasonal events in the forecast period: ${[...appliedEvents].join(", ")}`,
				);
			}
			if (suggestedOrderQuantity > 0) {
				explanation.push(
					`Suggested import of ${suggestedOrderQuantity} to cover ${horizonDays} days + 1 lead time`,
				);
			}
			forecasts.push({
				sku: balance.sku,
				warehouseId: balance.warehouseId,
				baselineDailySales: Number(baseline.toFixed(4)),
				days,
				totalForecast,
				available: balance.available,
				daysOfCover,
				leadTimeDays: purchase.leadTimeDays,
				supplierId: purchase.supplierId,
				lastUnitCost: purchase.lastUnitCost,
				suggestedOrderQuantity,
				confidence,
				explanation,
			});
		}
		return forecasts.sort(
			(a, b) => b.suggestedOrderQuantity - a.suggestedOrderQuantity,
		);
	}

	/**
	 * Self-backtest (GRW-NC04): re-forecasts the holdout tail of the
	 * window from the earlier part and compares per-SKU totals with
	 * what actually sold. Returns undefined when the window is too
	 * short or nothing sold in the holdout.
	 */
	private computeBacktest(
		tenantId: string,
		windowDays: number,
	): ForecastBacktest | undefined {
		const holdoutDays = Math.min(7, Math.floor(windowDays / 4));
		if (holdoutDays < 3) return undefined;
		const now = Date.now();
		const holdoutStart = now - holdoutDays * DAY_MS;
		const trainWindow = windowDays - holdoutDays;
		const orders = this.collectOrders(tenantId).filter(
			(o) => o.status !== "returned",
		);
		const actual = new Map<string, number>();
		const trained = new Map<string, number>();
		for (const order of orders) {
			for (const line of order.lines) {
				const key = `${order.warehouseId}:${line.sku}`;
				if (order.createdAt >= holdoutStart) {
					actual.set(key, (actual.get(key) ?? 0) + line.quantity);
				} else if (order.createdAt >= now - windowDays * DAY_MS) {
					trained.set(key, (trained.get(key) ?? 0) + line.quantity);
				}
			}
		}
		let errorSum = 0;
		let counted = 0;
		for (const [key, actualQty] of actual.entries()) {
			if (actualQty <= 0) continue;
			const predicted =
				((trained.get(key) ?? 0) / trainWindow) * holdoutDays;
			errorSum += Math.abs(actualQty - predicted) / actualQty;
			counted += 1;
		}
		if (counted === 0) return undefined;
		const mape = Number((errorSum / counted).toFixed(4));
		const mapeThreshold = getNumberSetting(tenantId, "growth.forecastMapeThreshold", FORECAST_MAPE_THRESHOLD);
		return {
			holdoutDays,
			mape,
			threshold: mapeThreshold,
			passed: mape <= mapeThreshold,
		};
	}

	private segmentFor(input: {
		recencyDays: number | null;
		frequency: number;
		monetary: number;
		firstOrderAt?: number;
		now: number;
	}): CustomerSegment {
		const { recencyDays, frequency, firstOrderAt, now } = input;
		if (recencyDays === null) return "churn-risk";
		const accountAgeDays = firstOrderAt
			? Math.floor((now - firstOrderAt) / DAY_MS)
			: 0;
		if (accountAgeDays <= 30 && frequency <= 2) return "new";
		if (recencyDays > 120) return "churn-risk";
		if (recencyDays > 60) return "at-risk";
		if (recencyDays <= 30 && frequency >= 8) return "champion";
		if (recencyDays <= 30 && frequency >= 4) return "loyal";
		return "regular";
	}

	private nextBestActionFor(segment: CustomerSegment): NextBestAction {
		switch (segment) {
			case "champion":
				return "upsell-bundle";
			case "loyal":
				return "cross-sell";
			case "at-risk":
				return "care-call";
			case "churn-risk":
				return "winback-offer";
			case "new":
				return "onboarding-offer";
			default:
				return "cross-sell";
		}
	}

	private collectCustomers(tenantId: string) {
		if (!this.deps.customerCrm) return [];
		const customers = [];
		let page = 1;
		for (;;) {
			const result = this.deps.customerCrm.listCustomers(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			customers.push(...result.items);
			if (customers.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return customers;
	}

	private warehouseForSku(tenantId: string, sku: string): string | undefined {
		const balances = this.collectBalances(tenantId);
		return (
			balances.find((b) => b.sku === sku)?.warehouseId ??
			balances[0]?.warehouseId
		);
	}
}
