import type {
	CashRegister,
	CashRegisterBatch,
	EInvoice,
	PaymentTransaction,
	ProviderConfig,
} from "../domain/integrations-invoicing";

/**
 * Storage contract for the integrations-invoicing module. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface IntegrationsInvoicingStore {
	insertProvider(provider: ProviderConfig): void;
	updateProvider(provider: ProviderConfig): void;
	listProviders(tenantId: string): ProviderConfig[];
	findProvider(
		tenantId: string,
		providerId: string,
	): ProviderConfig | undefined;
	insertTransaction(transaction: PaymentTransaction): void;
	updateTransaction(transaction: PaymentTransaction): void;
	listTransactions(tenantId: string): PaymentTransaction[];
	findTransaction(
		tenantId: string,
		transactionId: string,
	): PaymentTransaction | undefined;
	findTransactionByReference(
		tenantId: string,
		provider: string,
		providerReference: string,
	): PaymentTransaction | undefined;
	insertEInvoice(invoice: EInvoice): void;
	updateEInvoice(invoice: EInvoice): void;
	listEInvoices(tenantId: string): EInvoice[];
	findEInvoice(tenantId: string, einvoiceId: string): EInvoice | undefined;
	findEInvoiceByNumber(
		tenantId: string,
		invoiceNumber: string,
	): EInvoice | undefined;
	findEInvoiceBySource(
		tenantId: string,
		sourceType: string,
		sourceId: string,
	): EInvoice | undefined;
	/** Next per-tenant payment transaction sequence (1-based). */
	nextTransactionSequence(tenantId: string): number;
	/** Next per-tenant e-invoice number sequence (1-based). */
	nextInvoiceSequence(tenantId: string): number;
	// EINV-CASHREG-01 (Phase-2 Batch 10): registers + batches.
	insertCashRegister(register: CashRegister): void;
	updateCashRegister(register: CashRegister): void;
	listCashRegisters(tenantId: string): CashRegister[];
	findCashRegister(
		tenantId: string,
		registerId: string,
	): CashRegister | undefined;
	findCashRegisterByCode(
		tenantId: string,
		code: string,
	): CashRegister | undefined;
	insertCashRegisterBatch(batch: CashRegisterBatch): void;
	updateCashRegisterBatch(batch: CashRegisterBatch): void;
	listCashRegisterBatches(tenantId: string): CashRegisterBatch[];
	findCashRegisterBatch(
		tenantId: string,
		batchId: string,
	): CashRegisterBatch | undefined;
	findCashRegisterBatchByPeriod(
		tenantId: string,
		registerId: string,
		periodStart: string,
		periodEnd: string,
	): CashRegisterBatch | undefined;
	/** Next per-tenant cash-register batch sequence (1-based). */
	nextCashRegisterBatchSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory IntegrationsInvoicingStore keyed by tenant. */
export class InMemoryIntegrationsInvoicingStore implements IntegrationsInvoicingStore {
	private readonly providers = new Map<string, ProviderConfig[]>();
	private readonly transactions = new Map<string, PaymentTransaction[]>();
	private readonly einvoices = new Map<string, EInvoice[]>();
	private readonly transactionSequences = new Map<string, number>();
	private readonly invoiceSequences = new Map<string, number>();
	private readonly cashRegisters = new Map<string, CashRegister[]>();
	private readonly cashRegisterBatches = new Map<
		string,
		CashRegisterBatch[]
	>();
	private readonly cashRegisterBatchSequences = new Map<string, number>();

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

	insertProvider(provider: ProviderConfig): void {
		this.push(this.providers, provider.tenantId, provider);
	}
	updateProvider(provider: ProviderConfig): void {
		this.replace(this.providers, provider.tenantId, provider);
	}
	listProviders(tenantId: string): ProviderConfig[] {
		return this.all(this.providers, tenantId);
	}
	findProvider(
		tenantId: string,
		providerId: string,
	): ProviderConfig | undefined {
		return this.listProviders(tenantId).find(
			(provider) => provider.id === providerId,
		);
	}

	insertTransaction(transaction: PaymentTransaction): void {
		this.push(this.transactions, transaction.tenantId, transaction);
	}
	updateTransaction(transaction: PaymentTransaction): void {
		this.replace(this.transactions, transaction.tenantId, transaction);
	}
	listTransactions(tenantId: string): PaymentTransaction[] {
		return this.all(this.transactions, tenantId);
	}
	findTransaction(
		tenantId: string,
		transactionId: string,
	): PaymentTransaction | undefined {
		return this.listTransactions(tenantId).find(
			(transaction) => transaction.id === transactionId,
		);
	}
	findTransactionByReference(
		tenantId: string,
		provider: string,
		providerReference: string,
	): PaymentTransaction | undefined {
		return this.listTransactions(tenantId).find(
			(transaction) =>
				transaction.provider === provider &&
				transaction.providerReference === providerReference,
		);
	}

	insertEInvoice(invoice: EInvoice): void {
		this.push(this.einvoices, invoice.tenantId, invoice);
	}
	updateEInvoice(invoice: EInvoice): void {
		this.replace(this.einvoices, invoice.tenantId, invoice);
	}
	listEInvoices(tenantId: string): EInvoice[] {
		return this.all(this.einvoices, tenantId);
	}
	findEInvoice(tenantId: string, einvoiceId: string): EInvoice | undefined {
		return this.listEInvoices(tenantId).find(
			(invoice) => invoice.id === einvoiceId,
		);
	}
	findEInvoiceByNumber(
		tenantId: string,
		invoiceNumber: string,
	): EInvoice | undefined {
		return this.listEInvoices(tenantId).find(
			(invoice) => invoice.invoiceNumber === invoiceNumber,
		);
	}
	findEInvoiceBySource(
		tenantId: string,
		sourceType: string,
		sourceId: string,
	): EInvoice | undefined {
		return this.listEInvoices(tenantId).find(
			(invoice) =>
				invoice.sourceType === sourceType &&
				invoice.sourceId === sourceId &&
				invoice.status !== "cancelled" &&
				invoice.status !== "replaced",
		);
	}

	insertCashRegister(register: CashRegister): void {
		this.push(this.cashRegisters, register.tenantId, register);
	}
	updateCashRegister(register: CashRegister): void {
		this.replace(this.cashRegisters, register.tenantId, register);
	}
	listCashRegisters(tenantId: string): CashRegister[] {
		return this.all(this.cashRegisters, tenantId);
	}
	findCashRegister(
		tenantId: string,
		registerId: string,
	): CashRegister | undefined {
		return this.listCashRegisters(tenantId).find(
			(register) => register.id === registerId,
		);
	}
	findCashRegisterByCode(
		tenantId: string,
		code: string,
	): CashRegister | undefined {
		return this.listCashRegisters(tenantId).find(
			(register) => register.code === code,
		);
	}

	insertCashRegisterBatch(batch: CashRegisterBatch): void {
		this.push(this.cashRegisterBatches, batch.tenantId, batch);
	}
	updateCashRegisterBatch(batch: CashRegisterBatch): void {
		this.replace(this.cashRegisterBatches, batch.tenantId, batch);
	}
	listCashRegisterBatches(tenantId: string): CashRegisterBatch[] {
		return this.all(this.cashRegisterBatches, tenantId);
	}
	findCashRegisterBatch(
		tenantId: string,
		batchId: string,
	): CashRegisterBatch | undefined {
		return this.listCashRegisterBatches(tenantId).find(
			(batch) => batch.id === batchId,
		);
	}
	findCashRegisterBatchByPeriod(
		tenantId: string,
		registerId: string,
		periodStart: string,
		periodEnd: string,
	): CashRegisterBatch | undefined {
		return this.listCashRegisterBatches(tenantId).find(
			(batch) =>
				batch.registerId === registerId &&
				batch.periodStart === periodStart &&
				batch.periodEnd === periodEnd,
		);
	}
	nextCashRegisterBatchSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.cashRegisterBatchSequences.get(key) ?? 0) + 1;
		this.cashRegisterBatchSequences.set(key, next);
		return next;
	}

	nextTransactionSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.transactionSequences.get(key) ?? 0) + 1;
		this.transactionSequences.set(key, next);
		return next;
	}
	nextInvoiceSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.invoiceSequences.get(key) ?? 0) + 1;
		this.invoiceSequences.set(key, next);
		return next;
	}
}
