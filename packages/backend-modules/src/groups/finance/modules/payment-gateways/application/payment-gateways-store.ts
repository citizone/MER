import type {
	PaymentConnection,
	PaymentRefund,
	PaymentSettings,
	PaymentTransaction,
	ReconciliationItem,
	WebhookEvent,
} from "../domain/payment-gateways";

/**
 * Storage contract for the payment gateways engine. One store instance
 * is shared by payment-gateways, wallet-payments and bank-qr-payments
 * (facades import PaymentGatewaysModule) so state is never duplicated.
 * Registered via registerPersistentStore for snapshot durability.
 */
export interface PaymentGatewaysStore {
	insertConnection(row: PaymentConnection): void;
	updateConnection(row: PaymentConnection): void;
	deleteConnection(orgId: string, id: string): void;
	listConnections(orgId: string): PaymentConnection[];
	findConnection(orgId: string, id: string): PaymentConnection | undefined;
	insertTransaction(row: PaymentTransaction): void;
	updateTransaction(row: PaymentTransaction): void;
	listTransactions(orgId: string): PaymentTransaction[];
	findTransaction(orgId: string, id: string): PaymentTransaction | undefined;
	insertRefund(row: PaymentRefund): void;
	updateRefund(row: PaymentRefund): void;
	listRefunds(orgId: string): PaymentRefund[];
	findRefund(orgId: string, id: string): PaymentRefund | undefined;
	insertWebhookEvent(row: WebhookEvent): void;
	listWebhookEvents(orgId: string): WebhookEvent[];
	insertReconciliation(row: ReconciliationItem): void;
	updateReconciliation(row: ReconciliationItem): void;
	listReconciliation(orgId: string): ReconciliationItem[];
	findReconciliation(
		orgId: string,
		id: string,
	): ReconciliationItem | undefined;
	getSettings(orgId: string): PaymentSettings | undefined;
	setSettings(orgId: string, settings: PaymentSettings): void;
}

function orgKey(orgId: string): string {
	return orgId.trim().toLowerCase();
}

/** In-memory PaymentGatewaysStore keyed by tenant (org). */
export class InMemoryPaymentGatewaysStore implements PaymentGatewaysStore {
	private readonly connections = new Map<string, PaymentConnection[]>();
	private readonly transactions = new Map<string, PaymentTransaction[]>();
	private readonly refunds = new Map<string, PaymentRefund[]>();
	private readonly webhookEvents = new Map<string, WebhookEvent[]>();
	private readonly reconciliation = new Map<string, ReconciliationItem[]>();
	private readonly settings = new Map<string, PaymentSettings>();

	private push<T extends { orgId: string }>(
		map: Map<string, T[]>,
		row: T,
	): void {
		const key = orgKey(row.orgId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private replace<T extends { id: string; orgId: string }>(
		map: Map<string, T[]>,
		row: T,
	): void {
		const list = map.get(orgKey(row.orgId)) ?? [];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
		else list.push(row);
		map.set(orgKey(row.orgId), list);
	}

	private all<T>(map: Map<string, T[]>, orgId: string): T[] {
		return [...(map.get(orgKey(orgId)) ?? [])];
	}

	insertConnection(row: PaymentConnection): void {
		this.push(this.connections, row);
	}
	updateConnection(row: PaymentConnection): void {
		this.replace(this.connections, row);
	}
	deleteConnection(orgId: string, id: string): void {
		const key = orgKey(orgId);
		this.connections.set(
			key,
			(this.connections.get(key) ?? []).filter((row) => row.id !== id),
		);
	}
	listConnections(orgId: string): PaymentConnection[] {
		return this.all(this.connections, orgId);
	}
	findConnection(orgId: string, id: string): PaymentConnection | undefined {
		return this.listConnections(orgId).find((row) => row.id === id);
	}
	insertTransaction(row: PaymentTransaction): void {
		this.push(this.transactions, row);
	}
	updateTransaction(row: PaymentTransaction): void {
		this.replace(this.transactions, row);
	}
	listTransactions(orgId: string): PaymentTransaction[] {
		return this.all(this.transactions, orgId);
	}
	findTransaction(orgId: string, id: string): PaymentTransaction | undefined {
		return this.listTransactions(orgId).find((row) => row.id === id);
	}
	insertRefund(row: PaymentRefund): void {
		this.push(this.refunds, row);
	}
	updateRefund(row: PaymentRefund): void {
		this.replace(this.refunds, row);
	}
	listRefunds(orgId: string): PaymentRefund[] {
		return this.all(this.refunds, orgId);
	}
	findRefund(orgId: string, id: string): PaymentRefund | undefined {
		return this.listRefunds(orgId).find((row) => row.id === id);
	}
	insertWebhookEvent(row: WebhookEvent): void {
		this.push(this.webhookEvents, row);
	}
	listWebhookEvents(orgId: string): WebhookEvent[] {
		return this.all(this.webhookEvents, orgId);
	}
	insertReconciliation(row: ReconciliationItem): void {
		this.push(this.reconciliation, row);
	}
	updateReconciliation(row: ReconciliationItem): void {
		this.replace(this.reconciliation, row);
	}
	listReconciliation(orgId: string): ReconciliationItem[] {
		return this.all(this.reconciliation, orgId);
	}
	findReconciliation(
		orgId: string,
		id: string,
	): ReconciliationItem | undefined {
		return this.listReconciliation(orgId).find((row) => row.id === id);
	}
	getSettings(orgId: string): PaymentSettings | undefined {
		const found = this.settings.get(orgKey(orgId));
		return found ? { ...found } : undefined;
	}
	setSettings(orgId: string, settings: PaymentSettings): void {
		this.settings.set(orgKey(orgId), { ...settings });
	}
}
