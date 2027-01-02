/**
 * Purchasing domain model (PUR): suppliers, purchase orders and goods
 * receipts per tenant.
 *
 * A purchase order is the commitment; a goods receipt is the fact.
 * Receipts move physical stock only through the catalog-inventory
 * ledger (INV) and announce `pur.goods-received`, from which finance
 * derives the payable and the purchase journal — purchasing itself
 * never writes stock or money books directly.
 */
import { applyRate } from "@mer/backend-platform/src/core";

export interface Supplier {
	id: string;
	tenantId: string;
	code: string;
	name: string;
	taxCode?: string;
	contactName?: string;
	email?: string;
	phone?: string;
	address?: string;
	/** Default days between goods receipt and the payable due date. */
	paymentTermDays: number;
	/** Default supplier lead time in days (PUR-UP26); quotes may override. */
	leadTimeDays?: number;
	active: boolean;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export type PurchaseOrderStatus =
	"draft" | "approved" | "partially-received" | "received" | "cancelled";

export interface PurchaseOrderLine {
	sku: string;
	quantity: number;
	/** Purchase price per unit before VAT (VND). */
	unitCost: number;
	vatRate: number;
	receivedQuantity: number;
	/** Quantity sent back to the supplier (MER-025); absent on legacy rows = 0. */
	returnedQuantity?: number;
}

export interface PurchaseOrder {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant sequence, e.g. PO-0001. */
	number: string;
	supplierId: string;
	warehouseId: string;
	status: PurchaseOrderStatus;
	lines: PurchaseOrderLine[];
	/** Sum of line goods amounts before VAT (VND). */
	subtotal: number;
	vatAmount: number;
	/** subtotal + vatAmount (VND). */
	total: number;
	expectedDate?: number;
	note?: string;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export interface GoodsReceiptLine {
	sku: string;
	quantity: number;
	unitCost: number;
	vatRate: number;
}

export interface GoodsReceipt {
	id: string;
	tenantId: string;
	purchaseOrderId: string;
	supplierId: string;
	warehouseId: string;
	lines: GoodsReceiptLine[];
	subtotal: number;
	vatAmount: number;
	total: number;
	receivedBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export interface PurchaseReturnLine {
	sku: string;
	quantity: number;
	unitCost: number;
	vatRate: number;
}

/**
 * Goods sent back to the supplier against a purchase order
 * (MER-025). The return is the reverse fact of a goods receipt:
 * stock leaves through the inventory ledger and
 * `pur.goods-returned` lets finance offset the payable (any excess
 * over open payables becomes a supplier receivable) and post the
 * reverse journal Dr 331 / Cr 156 / Cr 133. Priced from the PO
 * lines, never from caller-supplied prices.
 */
export interface PurchaseReturn {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant sequence, e.g. PRT-0001. */
	number: string;
	purchaseOrderId: string;
	supplierId: string;
	warehouseId: string;
	lines: PurchaseReturnLine[];
	subtotal: number;
	vatAmount: number;
	total: number;
	/** Why the goods go back (damaged, wrong item, expired, ...). */
	reason: string;
	returnedBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export interface DraftGoodsReceiptLine {
	sku: string;
	quantity: number;
	/** Supplier lot / batch code announced on the ASN, when tracked. */
	lot?: string;
	/** Epoch milliseconds; expiry of the lot, when applicable. */
	expiryDate?: number;
}

/**
 * A draft goods receipt prepared from a supplier's advance shipping
 * notice (Phase-2 Batch 5, SUP-03). It is a preparation artefact
 * only: no stock has moved and no payable exists until the warehouse
 * confirms the physical arrival through the regular goods-receipt
 * flow. Idempotent by ASN id — one announcement, one draft.
 */
export interface DraftGoodsReceipt {
	id: string;
	tenantId: string;
	/** The supplier-portal ASN this draft was prepared from. */
	asnId: string;
	purchaseOrderId: string;
	supplierId: string;
	warehouseId: string;
	lines: DraftGoodsReceiptLine[];
	status: "draft";
	/** Epoch milliseconds. */
	createdAt: number;
}

/** Goods amount and VAT for one priced line; VAT rounds to whole VND. */
export function priceLine(
	quantity: number,
	unitCost: number,
	vatRate: number,
): { subtotal: number; vatAmount: number } {
	const subtotal = quantity * unitCost;
	return { subtotal, vatAmount: applyRate(subtotal, vatRate) };
}

/**
 * One supplier price quote for one SKU (PUR-UP26). Quotes are the
 * comparison + price-alert source: the newest quote per
 * supplier+SKU is compared with the previous quote (or the last
 * purchase-order price when no previous quote exists).
 */
export interface SupplierQuote {
	id: string;
	tenantId: string;
	supplierId: string;
	sku: string;
	/** Quoted price per unit before VAT (VND). */
	unitCost: number;
	vatRate: number;
	/** Minimum order quantity the price applies from. */
	minQuantity: number;
	/** Days from order to delivery promised by this quote. */
	leadTimeDays: number;
	/** Epoch milliseconds; undefined = open-ended. */
	validUntil?: number;
	note?: string;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/** One ranked row of a quote comparison for a SKU (PUR-UP26). */
export interface QuoteComparisonRow {
	quoteId: string;
	supplierId: string;
	supplierCode: string;
	supplierName: string;
	sku: string;
	unitCost: number;
	vatRate: number;
	/** unitCost * (1 + vatRate), rounded to whole VND. */
	unitCostWithVat: number;
	minQuantity: number;
	leadTimeDays: number;
	validUntil?: number;
	expired: boolean;
	/** Whether minQuantity is met by the compared quantity. */
	meetsMinQuantity: boolean;
	/** Total for the compared quantity incl. VAT (VND). */
	totalForQuantity: number;
	/** % vs the cheapest eligible quote; 0 for the cheapest itself. */
	premiumPercentVsCheapest: number;
	/** % change vs this supplier's previous quote / last PO price. */
	priceChangePercent?: number;
	createdAt: number;
}

/** A supplier price-increase alert (PUR-UP26). */
export interface SupplierPriceAlert {
	supplierId: string;
	supplierCode: string;
	supplierName: string;
	sku: string;
	previousUnitCost: number;
	currentUnitCost: number;
	/** Positive % increase of current vs previous. */
	increasePercent: number;
	/** Where the previous price came from. */
	basis: "previous-quote" | "last-purchase-order";
	quoteId: string;
	quotedAt: number;
}

/**
 * One automatic purchase suggestion (PUR-UP26): stock/forecast
 * demand from inventory replenishment (or an explicit demand
 * forecast), net of quantities already on order, priced from the
 * best valid quote or the last purchase price.
 */
export interface PurchaseSuggestion {
	warehouseId: string;
	sku: string;
	available: number;
	dailyDemand: number;
	daysUntilStockout: number;
	estimatedStockoutAt: number;
	leadTimeDays: number;
	coverDays: number;
	/** Quantity already coming on approved / partially-received POs. */
	onOrderQuantity: number;
	/** Net quantity to order now (after on-order netting). */
	suggestedQuantity: number;
	/** Best-priced active supplier, when a quote / PO history exists. */
	supplierId?: string;
	supplierCode?: string;
	unitCost?: number;
	vatRate?: number;
	estimatedTotal?: number;
	priceSource?: "quote" | "last-purchase-order";
	/** Demand basis: trailing usage (INV) or caller-supplied forecast. */
	demandSource: "usage-history" | "forecast";
}

export interface PurchaseSuggestionReport {
	generatedAt: number;
	leadTimeDays: number;
	coverDays: number;
	rows: PurchaseSuggestion[];
	/** Rows grouped by suggested supplier for one PO per supplier. */
	bySupplier: {
		supplierId: string;
		supplierCode?: string;
		lineCount: number;
		estimatedTotal: number;
	}[];
}

export interface SupplierInvoiceLine {
	sku: string;
	quantity: number;
	unitCost: number;
	vatRate: number;
}

export type SupplierInvoiceMatchStatus =
	| "unmatched"
	| "matched"
	| "discrepancy";

/**
 * A supplier invoice recorded against a purchase order
 * (PUR-UP26). The invoice itself moves no money: finance owns the
 * payable; purchasing owns the three-way match verdict.
 */
export interface SupplierInvoice {
	id: string;
	tenantId: string;
	supplierId: string;
	purchaseOrderId: string;
	/** Supplier's invoice number, unique per supplier + tenant. */
	invoiceNumber: string;
	lines: SupplierInvoiceLine[];
	subtotal: number;
	vatAmount: number;
	total: number;
	/** Epoch milliseconds the supplier issued the invoice. */
	issuedAt?: number;
	matchStatus: SupplierInvoiceMatchStatus;
	matchedAt?: number;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export interface ThreeWayMatchLine {
	sku: string;
	orderedQuantity: number;
	receivedQuantity: number;
	invoicedQuantity: number;
	orderUnitCost?: number;
	invoiceUnitCost?: number;
	/** invoiceUnitCost - orderUnitCost (VND), when both exist. */
	priceDifference?: number;
	status: "matched" | "discrepancy";
}

export interface ThreeWayMatchDiscrepancy {
	code:
		| "SKU_NOT_IN_ORDER"
		| "INVOICE_QTY_EXCEEDS_RECEIVED"
		| "INVOICE_QTY_EXCEEDS_ORDERED"
		| "INVOICE_PRICE_DIFFERS"
		| "SUPPLIER_MISMATCH";
	sku?: string;
	message: string;
	/** Locale key (mer.system.purchasing.*) for `message`. */
	messageKey?: string;
	messageParams?: Record<string, string | number>;
}

export interface ThreeWayMatchResult {
	invoiceId: string;
	invoiceNumber: string;
	purchaseOrderId: string;
	purchaseOrderNumber: string;
	status: "matched" | "discrepancy";
	/** True when the invoice auto-matched with no manual review. */
	autoMatched: boolean;
	lines: ThreeWayMatchLine[];
	discrepancies: ThreeWayMatchDiscrepancy[];
	totals: {
		orderTotal: number;
		receivedTotal: number;
		invoiceTotal: number;
	};
	priceTolerancePercent: number;
	matchedAt: number;
}

/**
 * Purchasing chart feeds for admin dashboard components (ApexCharts
 * line/bar/donut): purchase-order value committed vs goods-receipt
 * value received per day/week/month/quarter/year bucket, plus
 * breakdown by supplier / PO status. Cancelled POs never count as
 * committed spend. Empty buckets are real zeros.
 */
export type PurchasingGranularity = "day" | "week" | "month" | "quarter" | "year";

export interface PurchasingTimeSeries {
	granularity: PurchasingGranularity;
	timezone: "UTC";
	range: { from: number; to: number };
	categories: { key: string; label: string; bucketStart: number }[];
	series: {
		key: "poValue" | "poCount" | "receiptValue" | "receiptCount";
		unit: "VND" | "count";
		data: number[];
	}[];
	totals: {
		poValue: number;
		poCount: number;
		receiptValue: number;
		receiptCount: number;
	};
}

export type PurchasingBreakdownGroup = "supplier" | "status" | "warehouse";

export interface PurchasingBreakdown {
	groupBy: PurchasingBreakdownGroup;
	range: { from: number; to: number };
	labels: string[];
	series: number[];
	items: { key: string; value: number; percent: number }[];
	total: number;
}
