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
	return { subtotal, vatAmount: Math.round(subtotal * vatRate) };
}
