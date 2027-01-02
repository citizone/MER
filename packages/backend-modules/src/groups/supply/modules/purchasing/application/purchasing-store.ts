import type {
	DraftGoodsReceipt,
	GoodsReceipt,
	PurchaseReturn,
	PurchaseOrder,
	Supplier,
	SupplierInvoice,
	SupplierQuote,
} from "../domain/purchasing";

/**
 * Storage contract for the purchasing module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour — rows are
 * only ever visible to their own tenant.
 */
export interface PurchasingStore {
	insertSupplier(supplier: Supplier): void;
	updateSupplier(supplier: Supplier): void;
	deleteSupplier(tenantId: string, supplierId: string): void;
	listSuppliers(tenantId: string): Supplier[];
	findSupplier(tenantId: string, supplierId: string): Supplier | undefined;
	findSupplierByCode(tenantId: string, code: string): Supplier | undefined;
	insertOrder(order: PurchaseOrder): void;
	updateOrder(order: PurchaseOrder): void;
	deleteOrder(tenantId: string, orderId: string): void;
	listOrders(tenantId: string): PurchaseOrder[];
	findOrder(tenantId: string, orderId: string): PurchaseOrder | undefined;
	insertReceipt(receipt: GoodsReceipt): void;
	listReceipts(tenantId: string): GoodsReceipt[];
	findReceipt(tenantId: string, receiptId: string): GoodsReceipt | undefined;
	insertDraftReceipt(receipt: DraftGoodsReceipt): void;
	listDraftReceipts(tenantId: string): DraftGoodsReceipt[];
	findDraftReceipt(
		tenantId: string,
		receiptId: string,
	): DraftGoodsReceipt | undefined;
	findDraftReceiptByAsn(
		tenantId: string,
		asnId: string,
	): DraftGoodsReceipt | undefined;
	/** Next per-tenant purchase order sequence (1-based). */
	nextOrderSequence(tenantId: string): number;
	// MER-025: purchase returns (goods sent back to the supplier).
	insertReturn(purchaseReturn: PurchaseReturn): void;
	listReturns(tenantId: string): PurchaseReturn[];
	findReturn(
		tenantId: string,
		returnId: string,
	): PurchaseReturn | undefined;
	/** Next per-tenant purchase return sequence (1-based). */
	nextReturnSequence(tenantId: string): number;
	// PUR-UP26: supplier quotes + supplier invoices.
	insertQuote(quote: SupplierQuote): void;
	listQuotes(tenantId: string): SupplierQuote[];
	insertInvoice(invoice: SupplierInvoice): void;
	updateInvoice(invoice: SupplierInvoice): void;
	listInvoices(tenantId: string): SupplierInvoice[];
	findInvoice(
		tenantId: string,
		invoiceId: string,
	): SupplierInvoice | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory PurchasingStore keyed by tenant. */
export class InMemoryPurchasingStore implements PurchasingStore {
	private readonly suppliers = new Map<string, Supplier[]>();
	private readonly orders = new Map<string, PurchaseOrder[]>();
	private readonly receipts = new Map<string, GoodsReceipt[]>();
	private readonly draftReceipts = new Map<string, DraftGoodsReceipt[]>();
	private readonly sequences = new Map<string, number>();
	private readonly returns = new Map<string, PurchaseReturn[]>();
	private readonly returnSequences = new Map<string, number>();
	private readonly quotes = new Map<string, SupplierQuote[]>();
	private readonly invoices = new Map<string, SupplierInvoice[]>();

	insertSupplier(supplier: Supplier): void {
		const key = tenantKey(supplier.tenantId);
		const list = this.suppliers.get(key) ?? [];
		list.push(supplier);
		this.suppliers.set(key, list);
	}

	updateSupplier(supplier: Supplier): void {
		const list = this.suppliers.get(tenantKey(supplier.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === supplier.id);
		if (index >= 0) list[index] = supplier;
	}

	deleteSupplier(tenantId: string, supplierId: string): void {
		const key = tenantKey(tenantId);
		this.suppliers.set(
			key,
			(this.suppliers.get(key) ?? []).filter((s) => s.id !== supplierId),
		);
	}

	listSuppliers(tenantId: string): Supplier[] {
		return [...(this.suppliers.get(tenantKey(tenantId)) ?? [])];
	}

	findSupplier(tenantId: string, supplierId: string): Supplier | undefined {
		return this.listSuppliers(tenantId).find(
			(supplier) => supplier.id === supplierId,
		);
	}

	findSupplierByCode(tenantId: string, code: string): Supplier | undefined {
		return this.listSuppliers(tenantId).find(
			(supplier) => supplier.code === code,
		);
	}

	insertOrder(order: PurchaseOrder): void {
		const key = tenantKey(order.tenantId);
		const list = this.orders.get(key) ?? [];
		list.push(order);
		this.orders.set(key, list);
	}

	updateOrder(order: PurchaseOrder): void {
		const list = this.orders.get(tenantKey(order.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === order.id);
		if (index >= 0) list[index] = order;
	}

	deleteOrder(tenantId: string, orderId: string): void {
		const key = tenantKey(tenantId);
		this.orders.set(
			key,
			(this.orders.get(key) ?? []).filter((o) => o.id !== orderId),
		);
	}

	listOrders(tenantId: string): PurchaseOrder[] {
		return [...(this.orders.get(tenantKey(tenantId)) ?? [])];
	}

	findOrder(tenantId: string, orderId: string): PurchaseOrder | undefined {
		return this.listOrders(tenantId).find((order) => order.id === orderId);
	}

	insertReceipt(receipt: GoodsReceipt): void {
		const key = tenantKey(receipt.tenantId);
		const list = this.receipts.get(key) ?? [];
		list.push(receipt);
		this.receipts.set(key, list);
	}

	listReceipts(tenantId: string): GoodsReceipt[] {
		return [...(this.receipts.get(tenantKey(tenantId)) ?? [])];
	}

	findReceipt(tenantId: string, receiptId: string): GoodsReceipt | undefined {
		return this.listReceipts(tenantId).find(
			(receipt) => receipt.id === receiptId,
		);
	}

	insertDraftReceipt(receipt: DraftGoodsReceipt): void {
		const key = tenantKey(receipt.tenantId);
		const list = this.draftReceipts.get(key) ?? [];
		list.push(receipt);
		this.draftReceipts.set(key, list);
	}

	listDraftReceipts(tenantId: string): DraftGoodsReceipt[] {
		return [...(this.draftReceipts.get(tenantKey(tenantId)) ?? [])];
	}

	findDraftReceipt(
		tenantId: string,
		receiptId: string,
	): DraftGoodsReceipt | undefined {
		return this.listDraftReceipts(tenantId).find(
			(receipt) => receipt.id === receiptId,
		);
	}

	findDraftReceiptByAsn(
		tenantId: string,
		asnId: string,
	): DraftGoodsReceipt | undefined {
		return this.listDraftReceipts(tenantId).find(
			(receipt) => receipt.asnId === asnId,
		);
	}

	insertQuote(quote: SupplierQuote): void {
		const key = tenantKey(quote.tenantId);
		const list = this.quotes.get(key) ?? [];
		list.push(quote);
		this.quotes.set(key, list);
	}

	listQuotes(tenantId: string): SupplierQuote[] {
		return [...(this.quotes.get(tenantKey(tenantId)) ?? [])];
	}

	insertInvoice(invoice: SupplierInvoice): void {
		const key = tenantKey(invoice.tenantId);
		const list = this.invoices.get(key) ?? [];
		list.push(invoice);
		this.invoices.set(key, list);
	}

	updateInvoice(invoice: SupplierInvoice): void {
		const list = this.invoices.get(tenantKey(invoice.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === invoice.id);
		if (index >= 0) list[index] = invoice;
	}

	listInvoices(tenantId: string): SupplierInvoice[] {
		return [...(this.invoices.get(tenantKey(tenantId)) ?? [])];
	}

	findInvoice(
		tenantId: string,
		invoiceId: string,
	): SupplierInvoice | undefined {
		return this.listInvoices(tenantId).find(
			(invoice) => invoice.id === invoiceId,
		);
	}

	insertReturn(purchaseReturn: PurchaseReturn): void {
		const key = tenantKey(purchaseReturn.tenantId);
		const list = this.returns.get(key) ?? [];
		list.push(purchaseReturn);
		this.returns.set(key, list);
	}

	listReturns(tenantId: string): PurchaseReturn[] {
		return [...(this.returns.get(tenantKey(tenantId)) ?? [])];
	}

	findReturn(
		tenantId: string,
		returnId: string,
	): PurchaseReturn | undefined {
		return this.listReturns(tenantId).find(
			(entry) => entry.id === returnId,
		);
	}

	nextReturnSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.returnSequences.get(key) ?? 0) + 1;
		this.returnSequences.set(key, next);
		return next;
	}

	nextOrderSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}
}
