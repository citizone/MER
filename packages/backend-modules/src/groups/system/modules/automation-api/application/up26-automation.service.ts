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
	config: Record<string, unknown>;
}

export interface AutomationTemplate {
	id: string;
	name: string;
	description: string;
	category: string;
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
			label: `Khi có sự kiện ${input.triggerEventType}`,
			config: { eventType: input.triggerEventType },
		},
	];
	if (input.condition) {
		nodes.push({
			id: "condition",
			kind: "condition",
			label: `Nếu ${input.condition.field} ${input.condition.operator} ${JSON.stringify(input.condition.value)}`,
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
	return { ...input, nodes, edges };
}

export const AUTOMATION_TEMPLATES: readonly AutomationTemplate[] = [
	template({
		id: "low-stock-alert",
		name: "Cảnh báo sắp hết hàng",
		description: "Thông báo khi tồn kho chạm ngưỡng thấp",
		category: "inventory",
		triggerEventType: "inventory.low-stock",
		action: {
			type: "notification",
			message: "SKU {{sku}} sắp hết hàng tại kho {{warehouseId}}",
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
		name: "Đơn lớn báo quản lý",
		description: "Thông báo khi đơn POS vượt 5.000.000đ",
		category: "sales",
		triggerEventType: "pos.order-completed",
		condition: { field: "total", operator: "gte", value: 5_000_000 },
		action: {
			type: "notification",
			message: "Đơn lớn {{orderId}}: {{total}}đ",
		},
		samplePayload: { orderId: "ord-1", total: 6_500_000 },
	}),
	template({
		id: "return-follow-up",
		name: "Việc theo dõi đổi trả",
		description: "Tạo việc xử lý khi khách yêu cầu đổi trả",
		category: "service",
		triggerEventType: "selfservice.return-requested",
		action: {
			type: "create-task",
			taskTitle: "Xử lý yêu cầu đổi trả {{returnRequestId}}",
		},
		samplePayload: { returnRequestId: "rr-1", customerId: "cus-1" },
	}),
	template({
		id: "budget-breach-alert",
		name: "Cảnh báo vượt ngân sách",
		description: "Thông báo khi chi vượt ngưỡng ngân sách",
		category: "finance",
		triggerEventType: "bi.budget-variance-breach",
		action: {
			type: "notification",
			message: "Tài khoản {{accountCode}} vượt ngân sách kỳ {{period}}",
		},
		samplePayload: {
			accountCode: "642",
			period: "2026-12",
			variancePct: 25,
		},
	}),
	template({
		id: "maintenance-due-task",
		name: "Việc bảo trì đến hạn",
		description: "Tạo việc khi tài sản đến hạn bảo trì",
		category: "assets",
		triggerEventType: "ast.maintenance-due",
		action: {
			type: "create-task",
			taskTitle: "Bảo trì tài sản {{assetId}}",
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

	constructor(private readonly automation: AutomationApiService) {}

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
				"Không tìm thấy mẫu tự động hóa",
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
		return input.startPaused === false
			? rule
			: this.automation.pauseRule(tenantId, rule.id, options);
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
				"events phải có ít nhất 1 sự kiện mẫu",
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
				"Cần ruleId, templateId hoặc draft để chạy thử",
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
					? `Sự kiện ${event.type} không khớp trigger ${triggerEventType}`
					: conditionMatched
						? "Đủ điều kiện, quy trình sẽ chạy"
						: "Không thỏa điều kiện lọc",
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
