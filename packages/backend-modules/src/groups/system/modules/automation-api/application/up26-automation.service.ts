import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import { ApiError, assertString } from "@mer/backend-platform";
import { DOMAIN_EVENT_TYPES } from "@mer/backend-platform/src/events/event-registry";
import {
	evaluateCondition,
	type AutomationRule,
	type RuleAction,
	type RuleCondition,
	type WebhookSubscription,
} from "../domain/automation-api";
import type {
	AutomationApiService,
	CallOptions,
} from "./automation-api.service";

/**
 * AUT-UP26 (P1): drag-and-drop automation templates (node/edge graph
 * the admin canvas renders, instantiable into a real rule), partner
 * API/event subscriptions on top of the existing webhook ledger, and
 * dry-run evaluation of a rule against sample events before enabling
 * it. Dry-run never creates executions, deliveries or tasks.
 */

export interface AutomationTemplateNode {
	id: string;
	kind: "trigger" | "condition" | "action";
	label: string;
	/** Locale key (mer.system.automation.*) for `label`; raw event type /
	 *  condition field / operator travel as labelEventKey /
	 *  labelFieldKey / labelOperatorKey for client translation. */
	labelKey?: string;
	labelParams?: Record<string, string | number>;
	labelEventKey?: string;
	labelFieldKey?: string;
	labelOperatorKey?: string;
	config: Record<string, unknown>;
}

export interface AutomationTemplate {
	id: string;
	name: string;
	/** Locale keys (mer.system.automation.template.* / .category.*). */
	nameKey?: string;
	description: string;
	descriptionKey?: string;
	category: string;
	categoryKey?: string;
	triggerEventType: string;
	condition?: RuleCondition;
	action: RuleAction;
	nodes: AutomationTemplateNode[];
	edges: { from: string; to: string }[];
	samplePayload: Record<string, unknown>;
}

function template(
	input: Omit<AutomationTemplate, "nodes" | "edges">,
): AutomationTemplate {
	const nodes: AutomationTemplateNode[] = [
		{
			id: "trigger",
			kind: "trigger",
			label: `When event occurs: ${input.triggerEventType}`,
			labelKey: "mer.system.automation.nodeTrigger",
			labelEventKey: `mer.system.automation.event.${input.triggerEventType}`,
			config: { eventType: input.triggerEventType },
		},
	];
	if (input.condition) {
		nodes.push({
			id: "condition",
			kind: "condition",
			label: `If ${input.condition.field} ${input.condition.operator} ${JSON.stringify(input.condition.value)}`,
			labelKey: "mer.system.automation.nodeCondition",
			labelParams: { v0: JSON.stringify(input.condition.value) },
			labelFieldKey: `mer.system.automation.field.${input.condition.field}`,
			labelOperatorKey: `mer.system.automation.operator.${input.condition.operator}`,
			config: { ...input.condition },
		});
	}
	nodes.push({
		id: "action",
		kind: "action",
		label:
			input.action.message ?? input.action.taskTitle ?? input.action.type,
		config: { ...input.action },
	});
	const edges = nodes.slice(1).map((node, index) => ({
		from: nodes[index]!.id,
		to: node.id,
	}));
	return {
		...input,
		nameKey: `mer.system.automation.template.${input.id}.name`,
		descriptionKey: `mer.system.automation.template.${input.id}.description`,
		categoryKey: `mer.system.automation.category.${input.category}`,
		nodes,
		edges,
	};
}

export const AUTOMATION_TEMPLATES: readonly AutomationTemplate[] = [
	template({
		id: "low-stock-alert",
		name: "Alert low stock",
		description: "Notify when stock hits the low threshold",
		category: "inventory",
		triggerEventType: "inventory.low-stock",
		action: {
			type: "notification",
			message: "SKU {{sku}} is low on stock at warehouse {{warehouseId}}",
		},
		samplePayload: {
			sku: "SKU-1",
			warehouseId: "WH-1",
			threshold: 5,
			available: 3,
		},
	}),
	template({
		id: "big-order-notify",
		name: "Large order manager alert",
		description: "Notify when a POS order exceeds 5.000.000đ",
		category: "sales",
		triggerEventType: "pos.order-completed",
		condition: { field: "total", operator: "gte", value: 5_000_000 },
		action: {
			type: "notification",
			message: "Large order {{orderId}}: {{total}} VND",
		},
		samplePayload: { orderId: "ord-1", total: 6_500_000 },
	}),
	template({
		id: "return-follow-up",
		name: "Return follow-up task",
		description: "Create a handling task when a customer requests a return",
		category: "service",
		triggerEventType: "selfservice.return-requested",
		action: {
			type: "create-task",
			taskTitle: "Handle return request {{returnRequestId}}",
		},
		samplePayload: { returnRequestId: "rr-1", customerId: "cus-1" },
	}),
	template({
		id: "budget-breach-alert",
		name: "Alert over budget",
		description: "Notify when spending exceeds the budget threshold",
		category: "finance",
		triggerEventType: "bi.budget-variance-breach",
		action: {
			type: "notification",
			message:
				"Account {{accountCode}} is over budget for period {{period}}",
		},
		samplePayload: {
			accountCode: "642",
			period: "2026-12",
			variancePct: 25,
		},
	}),
	template({
		id: "maintenance-due-task",
		name: "Due maintenance task",
		description: "Create tasks khi an asset is due for maintenance",
		category: "assets",
		triggerEventType: "ast.maintenance-due",
		action: {
			type: "create-task",
			taskTitle: "Maintain asset {{assetId}}",
		},
		samplePayload: { assetId: "ast-1", scheduleId: "sch-1" },
	}),
];

export interface PartnerSubscription {
	id: string;
	tenantId: string;
	partnerName: string;
	subscriptionId: string;
	eventTypes: string[];
	scopes: string[];
	createdAt: number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

export class Up26AutomationService {
	private readonly partners = new Map<string, PartnerSubscription[]>();

	constructor(
		private readonly automation: AutomationApiService,
		private readonly auditStore?: AuditStore,
	) {}
	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"address",
					"name",
					"partnerName",
					"message",
					"text",
					"body",
					"content",
					"caption",
					"note",
					"reason",
					"description",
					"secret",
					"token",
					"password",
					"apiKey",
					"keyHash",
					"webhookUrl",
					"url",
					"qrPayload",
					"errors",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			if (key === "validRows" && Array.isArray(entry)) {
				out.validRowCount = entry.length;
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
	): void {
		this.auditStore?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: actorId ?? "",
			action,
			objectType: "automation-api",
			objectId,
			module: "automation-api",
			result,
			before,
			after,
		});
	}

	listTemplates(): AutomationTemplate[] {
		return [...AUTOMATION_TEMPLATES];
	}

	getTemplate(templateId: string): AutomationTemplate {
		const found = AUTOMATION_TEMPLATES.find(
			(entry) => entry.id === templateId,
		);
		if (!found) {
			throw new ApiError(
				"TEMPLATE_NOT_FOUND",
				"Not found: automation template",
				404,
			);
		}
		return found;
	}

	instantiateTemplate(
		tenantId: string,
		templateId: string,
		input: {
			name?: string;
			conditionValue?: unknown;
			projectId?: string;
			startPaused?: boolean;
		} = {},
		options: CallOptions = {},
	): AutomationRule {
		const tpl = this.getTemplate(templateId);
		const condition = tpl.condition
			? {
					...tpl.condition,
					value:
						input.conditionValue !== undefined
							? input.conditionValue
							: tpl.condition.value,
				}
			: undefined;
		const action: RuleAction = {
			...tpl.action,
			projectId: input.projectId ?? tpl.action.projectId,
		};
		const rule = this.automation.createRule(
			tenantId,
			{
				name: input.name ?? tpl.name,
				triggerEventType: tpl.triggerEventType,
				condition,
				action,
			},
			options,
		);
		// Templates land paused by default so the owner dry-runs first.
		const result =
			input.startPaused === false
				? rule
				: this.automation.pauseRule(tenantId, rule.id, options);
		this.audit(
			tenantId,
			"automation-api.template-instantiated",
			result.id,
			{
				templateId: tpl.id,
				triggerEventType: tpl.triggerEventType,
				category: tpl.category,
				ruleId: result.id,
				status: result.status,
				hasCondition: Boolean(condition),
				conditionField: condition?.field,
				conditionOperator: condition?.operator,
				actionType: action.type,
				projectId: action.projectId,
				startPaused: input.startPaused !== false,
			},
			{ templateId: tpl.id, triggerEventType: tpl.triggerEventType },
			"allowed",
			options.actorId,
		);
		return result;
	}

	// ── Partner API / event subscriptions ───────────────────────────────

	partnerEventCatalog(): { eventTypes: readonly string[] } {
		return { eventTypes: DOMAIN_EVENT_TYPES };
	}

	createPartnerSubscription(
		tenantId: string,
		input: {
			partnerName: string;
			url: string;
			eventTypes: string[];
			secret: string;
			scopes?: string[];
		},
		options: CallOptions = {},
	): { partner: PartnerSubscription; subscription: WebhookSubscription } {
		const partnerName = assertString(input?.partnerName, "partnerName", {
			maxLength: 120,
		});
		const subscription = this.automation.createSubscription(
			tenantId,
			{
				url: input.url,
				eventTypes: input.eventTypes,
				secret: input.secret,
			},
			options,
		);
		const partner: PartnerSubscription = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			partnerName,
			subscriptionId: subscription.id,
			eventTypes: [...input.eventTypes],
			scopes: input.scopes ?? [],
			createdAt: Date.now(),
		};
		const list = this.partners.get(partner.tenantId) ?? [];
		list.push(partner);
		this.partners.set(partner.tenantId, list);
		this.audit(
			tenantId,
			"automation-api.partner-subscription-created",
			partner.id,
			{
				...this.snapshot(partner),
				hasPartnerName: Boolean(partnerName),
				subscriptionStatus: subscription.status,
				hasSecret: Boolean(input.secret),
			},
			undefined,
			"allowed",
			options.actorId,
		);
		return { partner, subscription };
	}

	listPartnerSubscriptions(tenantId: string) {
		const deliveries = this.automation.listDeliveries(
			tenantId,
			{},
			{ page: 1, pageSize: 200 },
		).items;
		return (this.partners.get(tenantKey(tenantId)) ?? []).map((partner) => {
			const own = deliveries.filter(
				(delivery) =>
					delivery.subscriptionId === partner.subscriptionId,
			);
			return {
				...partner,
				deliveryStats: {
					total: own.length,
					succeeded: own.filter((d) => d.status === "succeeded")
						.length,
					failed: own.filter((d) => d.status === "failed").length,
				},
			};
		});
	}

	// ── Dry-run ─────────────────────────────────────────────────────────

	dryRun(
		tenantId: string,
		input: {
			ruleId?: string;
			templateId?: string;
			draft?: {
				triggerEventType: string;
				condition?: RuleCondition;
				action: RuleAction;
			};
			events: { type: string; payload: Record<string, unknown> }[];
		},
	) {
		if (!Array.isArray(input?.events) || input.events.length === 0) {
			throw new ApiError(
				"DRY_RUN_EVENTS_REQUIRED",
				"events must have at least 1 sample event",
				400,
			);
		}
		let triggerEventType: string;
		let condition: RuleCondition | undefined;
		let action: RuleAction;
		if (input.ruleId) {
			const rule = this.automation.getRule(tenantId, input.ruleId);
			triggerEventType = rule.triggerEventType;
			condition = rule.condition;
			action = rule.action;
		} else if (input.templateId) {
			const tpl = this.getTemplate(input.templateId);
			triggerEventType = tpl.triggerEventType;
			condition = tpl.condition;
			action = tpl.action;
		} else if (input.draft) {
			triggerEventType = assertString(
				input.draft.triggerEventType,
				"draft.triggerEventType",
			);
			condition = input.draft.condition;
			action = input.draft.action;
		} else {
			throw new ApiError(
				"DRY_RUN_TARGET_REQUIRED",
				"Required: ruleId, templateId or a draft to test-run",
				400,
			);
		}
		const results = input.events.map((event, index) => {
			const triggerMatched = event.type === triggerEventType;
			const conditionMatched =
				triggerMatched &&
				(condition === undefined ||
					evaluateCondition(condition, event.payload ?? {}));
			return {
				index,
				eventType: event.type,
				triggerMatched,
				conditionMatched,
				wouldExecute: conditionMatched,
				actionPreview: conditionMatched
					? {
							type: action.type,
							message: action.message,
							taskTitle: action.taskTitle,
							projectId: action.projectId,
						}
					: undefined,
				reason: !triggerMatched
					? `Event ${event.type} does not match trigger ${triggerEventType}`
					: conditionMatched
						? "Conditions met; the workflow will run"
						: "Filter conditions not met",
			};
		});
		return {
			dryRun: true,
			sideEffects: "none" as const,
			triggerEventType,
			total: results.length,
			wouldExecute: results.filter((result) => result.wouldExecute)
				.length,
			results,
		};
	}
}
