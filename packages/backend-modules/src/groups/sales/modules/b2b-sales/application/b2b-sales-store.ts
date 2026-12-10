import type {
	B2bInvoice,
	B2bOrder,
	CustomerCreditTerms,
	PriceListEntry,
	Quotation,
} from "../domain/b2b-sales";

export type SequenceKind = "quotation" | "order" | "invoice";

/**
 * Storage contract for the B2B sales module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface B2bSalesStore {
	upsertPriceListEntry(entry: PriceListEntry): void;
	listPriceList(tenantId: string): PriceListEntry[];
	insertQuotation(quotation: Quotation): void;
	updateQuotation(quotation: Quotation): void;
	listQuotations(tenantId: string): Quotation[];
	findQuotation(tenantId: string, quotationId: string): Quotation | undefined;
	insertOrder(order: B2bOrder): void;
	updateOrder(order: B2bOrder): void;
	listOrders(tenantId: string): B2bOrder[];
	findOrder(tenantId: string, orderId: string): B2bOrder | undefined;
	findOrderByQuotation(
		tenantId: string,
		quotationId: string,
	): B2bOrder | undefined;
	insertInvoice(invoice: B2bInvoice): void;
	updateInvoice(invoice: B2bInvoice): void;
	listInvoices(tenantId: string): B2bInvoice[];
	findInvoice(tenantId: string, invoiceId: string): B2bInvoice | undefined;
	findOrderByClientOrderId(
		tenantId: string,
		customerId: string,
		clientOrderId: string,
	): B2bOrder | undefined;
	upsertCreditTerms(terms: CustomerCreditTerms): void;
	findCreditTerms(
		tenantId: string,
		customerId: string,
	): CustomerCreditTerms | undefined;
	/** Next per-tenant document sequence (1-based) for a kind. */
	nextSequence(tenantId: string, kind: SequenceKind): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory B2bSalesStore keyed by tenant. */
export class InMemoryB2bSalesStore implements B2bSalesStore {
	private readonly priceList = new Map<string, PriceListEntry[]>();
	private readonly quotations = new Map<string, Quotation[]>();
	private readonly orders = new Map<string, B2bOrder[]>();
	private readonly invoices = new Map<string, B2bInvoice[]>();
	private readonly creditTerms = new Map<string, CustomerCreditTerms[]>();
	private readonly sequences = new Map<string, number>();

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

	upsertPriceListEntry(entry: PriceListEntry): void {
		const list = this.priceList.get(tenantKey(entry.tenantId)) ?? [];
		const index = list.findIndex(
			(row) =>
				row.segmentId === entry.segmentId &&
				(row.customerId ?? null) === (entry.customerId ?? null) &&
				row.sku === entry.sku,
		);
		if (index >= 0) list[index] = entry;
		else list.push(entry);
		this.priceList.set(tenantKey(entry.tenantId), list);
	}
	listPriceList(tenantId: string): PriceListEntry[] {
		return this.all(this.priceList, tenantId);
	}

	insertQuotation(quotation: Quotation): void {
		this.push(this.quotations, quotation.tenantId, quotation);
	}
	updateQuotation(quotation: Quotation): void {
		this.replace(this.quotations, quotation.tenantId, quotation);
	}
	listQuotations(tenantId: string): Quotation[] {
		return this.all(this.quotations, tenantId);
	}
	findQuotation(
		tenantId: string,
		quotationId: string,
	): Quotation | undefined {
		return this.listQuotations(tenantId).find(
			(quotation) => quotation.id === quotationId,
		);
	}

	insertOrder(order: B2bOrder): void {
		this.push(this.orders, order.tenantId, order);
	}
	updateOrder(order: B2bOrder): void {
		this.replace(this.orders, order.tenantId, order);
	}
	listOrders(tenantId: string): B2bOrder[] {
		return this.all(this.orders, tenantId);
	}
	findOrder(tenantId: string, orderId: string): B2bOrder | undefined {
		return this.listOrders(tenantId).find((order) => order.id === orderId);
	}
	findOrderByQuotation(
		tenantId: string,
		quotationId: string,
	): B2bOrder | undefined {
		return this.listOrders(tenantId).find(
			(order) => order.quotationId === quotationId,
		);
	}

	insertInvoice(invoice: B2bInvoice): void {
		this.push(this.invoices, invoice.tenantId, invoice);
	}
	updateInvoice(invoice: B2bInvoice): void {
		this.replace(this.invoices, invoice.tenantId, invoice);
	}
	listInvoices(tenantId: string): B2bInvoice[] {
		return this.all(this.invoices, tenantId);
	}
	findInvoice(tenantId: string, invoiceId: string): B2bInvoice | undefined {
		return this.listInvoices(tenantId).find(
			(invoice) => invoice.id === invoiceId,
		);
	}

	findOrderByClientOrderId(
		tenantId: string,
		customerId: string,
		clientOrderId: string,
	): B2bOrder | undefined {
		return this.listOrders(tenantId).find(
			(order) =>
				order.customerId === customerId &&
				order.clientOrderId === clientOrderId,
		);
	}

	upsertCreditTerms(terms: CustomerCreditTerms): void {
		const list = this.creditTerms.get(tenantKey(terms.tenantId)) ?? [];
		const index = list.findIndex(
			(row) => row.customerId === terms.customerId,
		);
		if (index >= 0) list[index] = terms;
		else list.push(terms);
		this.creditTerms.set(tenantKey(terms.tenantId), list);
	}

	findCreditTerms(
		tenantId: string,
		customerId: string,
	): CustomerCreditTerms | undefined {
		return (this.creditTerms.get(tenantKey(tenantId)) ?? []).find(
			(row) => row.customerId === customerId,
		);
	}

	nextSequence(tenantId: string, kind: SequenceKind): number {
		const key = `${tenantKey(tenantId)}:${kind}`;
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}
}
