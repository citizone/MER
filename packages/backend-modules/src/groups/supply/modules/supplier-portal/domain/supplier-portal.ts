/**
 * Supplier portal domain model (SUP): the restricted self-service
 * surface a supplier (NCC) uses to work with one tenant.
 *
 * Isolation is the core invariant of this module (SUP-01): a portal
 * account links exactly one login user to exactly one supplier record
 * owned by purchasing, and every portal read or write is scoped by
 * that link — a supplier can only ever see its own purchase orders,
 * ASNs, documents and payables. Business records stay with their
 * owning modules: purchase orders and goods receipts belong to
 * purchasing, payables belong to finance-receivables; the portal keeps
 * only the collaboration artefacts created through it.
 */

export interface SupplierAccount {
	id: string;
	tenantId: string;
	/** Login user id (user-accounts) this portal account belongs to. */
	userId: string;
	/** Purchasing supplier id — the isolation scope of the account. */
	supplierId: string;
	displayName?: string;
	email?: string;
	active: boolean;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export type PoConfirmationMode = "full" | "partial" | "reschedule";

export interface PoConfirmationLine {
	sku: string;
	quantity: number;
}

/**
 * One supplier confirmation of an issued purchase order (SUP-02):
 * full, partial (a subset of the ordered quantities) or rescheduled
 * (a new expected delivery date). A reason is mandatory whenever the
 * confirmation deviates from the order as issued.
 */
export interface PoConfirmation {
	id: string;
	tenantId: string;
	purchaseOrderId: string;
	supplierId: string;
	accountId: string;
	mode: PoConfirmationMode;
	lines: PoConfirmationLine[];
	newExpectedDate?: number;
	reason?: string;
	correlationId: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export interface AsnLine {
	sku: string;
	quantity: number;
	/** Supplier lot / batch code, when the goods are lot-tracked. */
	lot?: string;
	/** Epoch milliseconds; expiry of the lot, when applicable. */
	expiryDate?: number;
}

export type AsnStatus = "announced" | "cancelled";

/**
 * Advance shipping notice (SUP-03): the supplier announces packages
 * before they travel. Purchasing turns the announcement into a DRAFT
 * goods receipt (via the `supplier.asn-created` event) so the
 * warehouse only has to verify and confirm on arrival.
 */
export interface AsnNotice {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant sequence, e.g. ASN-0001. */
	number: string;
	purchaseOrderId: string;
	supplierId: string;
	accountId: string;
	packageCount: number;
	lines: AsnLine[];
	expectedArrivalDate?: number;
	note?: string;
	status: AsnStatus;
	correlationId: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export type SupplierDocumentKind =
	"invoice" | "delivery-note" | "quality-certificate" | "other";

export type SupplierDocumentStatus = "uploaded" | "verified" | "rejected";

/**
 * Document metadata uploaded through the portal (SUP-04). The binary
 * lives in the platform file store; the portal records metadata and a
 * two-sided verification status — the supplier sees the same status
 * the tenant's purchasing team sets.
 */
export interface SupplierDocument {
	id: string;
	tenantId: string;
	supplierId: string;
	accountId: string;
	purchaseOrderId?: string;
	kind: SupplierDocumentKind;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	status: SupplierDocumentStatus;
	statusNote?: string;
	correlationId: string;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export type SupplierNotificationKind =
	"order-issued"
	| "goods-received"
	| "goods-returned"
	| "document-status"
	| "payment-made";

/**
 * Two-way order-status notification (SUP-06): entries are created
 * from backbone events (a purchase order issued to the supplier,
 * goods received against it, a document status change) and are
 * visible only to the accounts of that one supplier.
 */
export interface SupplierNotification {
	id: string;
	tenantId: string;
	accountId: string;
	supplierId: string;
	kind: SupplierNotificationKind;
	/** Id of the business record the notification is about. */
	referenceId: string;
	message: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/** One payable line of the supplier's own statement (SUP-05). */
export interface PayableStatementLine {
	documentId: string;
	sourceType: string;
	sourceId: string;
	issueDate: number;
	/** The expected payment date is the document's due date. */
	expectedPaymentDate: number;
	total: number;
	paidAmount: number;
	outstanding: number;
	status: string;
}

/** The supplier's own payables statement, read from finance. */
export interface PayableStatement {
	supplierId: string;
	documents: PayableStatementLine[];
	totalOutstanding: number;
	totalPaid: number;
}

/** Content types accepted for portal document uploads (SUP-07). */
export const SUPPLIER_DOCUMENT_CONTENT_TYPES: readonly string[] = [
	"application/pdf",
	"image/jpeg",
	"image/png",
	"application/vnd.ms-excel",
	"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

/** Maximum accepted document size: 25 MiB (SUP-07/SUP-08). */
export const SUPPLIER_DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;
