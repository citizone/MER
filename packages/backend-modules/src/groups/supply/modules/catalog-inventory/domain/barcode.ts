/**
 * Barcode label domain model (INV-BARCODE-01, Phase-2 Batch 10).
 *
 * Goods often arrive without a barcode (market stock, unbranded
 * imports). This slice gives every sellable SKU a scannable code and
 * prints shelf/receipt labels for it in bulk, straight from a goods
 * receipt. Three guarantees the card asks for:
 *
 * - One SKU, one code. Codes live in a per-tenant registry keyed by
 *   SKU; a reprint always resolves the SKU's existing code, so
 *   printing twice can never mint a duplicate (the acceptance
 *   criterion). Codes the registry generates are EAN-13 shaped with
 *   the in-store prefix "2" and a valid check digit, so any standard
 *   scanner reads them.
 * - The printed payload is deterministic. A print job renders its
 *   labels to ZPL text (the language shelf printers speak) from the
 *   template's size + field switches; the same job input always
 *   produces the same payload. Talking to a physical printer driver
 *   is deliberately out of scope — the job + payload + status are
 *   the deliverable.
 * - A scan resolves. Looking a code up returns the SKU and, through
 *   the catalog, the product/variant behind it.
 */

export interface BarcodeLabelTemplate {
	id: string;
	tenantId: string;
	name: string;
	/** Label stock size in millimetres (e.g. 40 x 30). */
	widthMm: number;
	heightMm: number;
	showName: boolean;
	showPrice: boolean;
	showSku: boolean;
	showExpiry: boolean;
	/** Copies printed per item when a job does not override them. */
	defaultCopies: number;
	createdAt: number;
	updatedAt: number;
}

/** The one code a SKU owns inside a tenant. */
export interface BarcodeAssignment {
	tenantId: string;
	sku: string;
	barcode: string;
	createdAt: number;
}

export interface LabelPrintJobItem {
	sku: string;
	barcode: string;
	/** Catalog display name when resolvable; the SKU otherwise. */
	name: string;
	/** Variant price (VND) when the catalog prices this SKU. */
	price?: number;
	copies: number;
}

export type LabelPrintJobStatus = "queued" | "printed";

export interface LabelPrintJob {
	id: string;
	tenantId: string;
	/** Human-facing job number, e.g. LBL-0001. */
	number: string;
	templateId: string;
	/** Goods receipt the labels were printed from (ID reference only). */
	goodsReceiptId?: string;
	items: LabelPrintJobItem[];
	/** Total physical labels across all items and copies. */
	totalLabels: number;
	/** Deterministic ZPL payload for the whole job. */
	payload: string;
	status: LabelPrintJobStatus;
	createdAt: number;
	printedAt?: number;
}

/** EAN-13 check digit over the first 12 digits. */
export function ean13CheckDigit(firstTwelve: string): number {
	let sum = 0;
	for (let index = 0; index < 12; index += 1) {
		const digit = Number(firstTwelve[index]);
		sum += index % 2 === 0 ? digit : digit * 3;
	}
	return (10 - (sum % 10)) % 10;
}

/**
 * The registry's code for a per-tenant sequence number: prefix "2"
 * (reserved for in-store use), the sequence zero-padded to 11
 * digits, and the EAN-13 check digit — 13 digits in total.
 */
export function internalBarcode(sequence: number): string {
	const body = `2${String(sequence).padStart(11, "0")}`;
	return `${body}${ean13CheckDigit(body)}`;
}
