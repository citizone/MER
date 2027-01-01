import type {
	ApiKey,
	AutomationRule,
	RuleExecution,
	WebhookDelivery,
	WebhookSubscription,
} from "../domain/automation-api";

/**
 * Storage contract for the automation-api module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface AutomationApiStore {
	insertApiKey(key: ApiKey): void;
	updateApiKey(key: ApiKey): void;
	listApiKeys(tenantId: string): ApiKey[];
	findApiKey(tenantId: string, keyId: string): ApiKey | undefined;
	findApiKeyByHash(tenantId: string, keyHash: string): ApiKey | undefined;
	insertSubscription(subscription: WebhookSubscription): void;
	updateSubscription(subscription: WebhookSubscription): void;
	deleteSubscription(tenantId: string, subscriptionId: string): boolean;
	listSubscriptions(tenantId: string): WebhookSubscription[];
	findSubscription(
		tenantId: string,
		subscriptionId: string,
	): WebhookSubscription | undefined;
	insertDelivery(delivery: WebhookDelivery): void;
	updateDelivery(delivery: WebhookDelivery): void;
	listDeliveries(tenantId: string): WebhookDelivery[];
	findDelivery(
		tenantId: string,
		deliveryId: string,
	): WebhookDelivery | undefined;
	insertRule(rule: AutomationRule): void;
	updateRule(rule: AutomationRule): void;
	listRules(tenantId: string): AutomationRule[];
	findRule(tenantId: string, ruleId: string): AutomationRule | undefined;
	insertExecution(execution: RuleExecution): void;
	listExecutions(tenantId: string): RuleExecution[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory AutomationApiStore keyed by tenant. */
export class InMemoryAutomationApiStore implements AutomationApiStore {
	private readonly apiKeys = new Map<string, ApiKey[]>();
	private readonly subscriptions = new Map<string, WebhookSubscription[]>();
	private readonly deliveries = new Map<string, WebhookDelivery[]>();
	private readonly rules = new Map<string, AutomationRule[]>();
	private readonly executions = new Map<string, RuleExecution[]>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private replace<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		row: T,
	): void {
		const list = map.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	insertApiKey(key: ApiKey): void {
		this.push(this.apiKeys, key.tenantId, key);
	}
	updateApiKey(key: ApiKey): void {
		this.replace(this.apiKeys, key.tenantId, key);
	}
	listApiKeys(tenantId: string): ApiKey[] {
		return this.all(this.apiKeys, tenantId);
	}
	findApiKey(tenantId: string, keyId: string): ApiKey | undefined {
		return this.listApiKeys(tenantId).find((key) => key.id === keyId);
	}
	findApiKeyByHash(tenantId: string, keyHash: string): ApiKey | undefined {
		return this.listApiKeys(tenantId).find(
			(key) => key.keyHash === keyHash,
		);
	}

	insertSubscription(subscription: WebhookSubscription): void {
		this.push(this.subscriptions, subscription.tenantId, subscription);
	}
	updateSubscription(subscription: WebhookSubscription): void {
		this.replace(this.subscriptions, subscription.tenantId, subscription);
	}
	listSubscriptions(tenantId: string): WebhookSubscription[] {
		return this.all(this.subscriptions, tenantId);
	}
	findSubscription(
		tenantId: string,
		subscriptionId: string,
	): WebhookSubscription | undefined {
		return this.listSubscriptions(tenantId).find(
			(subscription) => subscription.id === subscriptionId,
		);
	}

	deleteSubscription(tenantId: string, subscriptionId: string): boolean {
		const list = this.subscriptions.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === subscriptionId);
		if (index < 0) return false;
		list.splice(index, 1);
		return true;
	}

	insertDelivery(delivery: WebhookDelivery): void {
		this.push(this.deliveries, delivery.tenantId, delivery);
	}
	updateDelivery(delivery: WebhookDelivery): void {
		this.replace(this.deliveries, delivery.tenantId, delivery);
	}
	findDelivery(
		tenantId: string,
		deliveryId: string,
	): WebhookDelivery | undefined {
		return this.listDeliveries(tenantId).find(
			(delivery) => delivery.id === deliveryId,
		);
	}
	listDeliveries(tenantId: string): WebhookDelivery[] {
		return this.all(this.deliveries, tenantId);
	}

	insertRule(rule: AutomationRule): void {
		this.push(this.rules, rule.tenantId, rule);
	}
	updateRule(rule: AutomationRule): void {
		this.replace(this.rules, rule.tenantId, rule);
	}
	listRules(tenantId: string): AutomationRule[] {
		return this.all(this.rules, tenantId);
	}
	findRule(tenantId: string, ruleId: string): AutomationRule | undefined {
		return this.listRules(tenantId).find((rule) => rule.id === ruleId);
	}

	insertExecution(execution: RuleExecution): void {
		this.push(this.executions, execution.tenantId, execution);
	}
	listExecutions(tenantId: string): RuleExecution[] {
		return this.all(this.executions, tenantId);
	}
}
