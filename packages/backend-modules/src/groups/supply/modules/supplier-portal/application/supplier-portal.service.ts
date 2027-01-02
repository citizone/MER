import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	divideTo,
	roundTo,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
	DomainEventEnvelope,
	FinPaymentMadePayload,
	PurGoodsReceivedPayload,
	PurGoodsReturnedPayload,
	PurOrderApprovedPayload,
} from "@mer/backend-platform/src/events/event-registry";
import { FinanceReceivablesService } from "../../../../finance/modules/finance-receivables/public";
import { PurchasingService } from "../../purchasing/public";
import type { PurchaseOrder } from "../../purchasing/public";
import {
	SUPPLIER_DOCUMENT_CONTENT_TYPES,
	SUPPLIER_DOCUMENT_MAX_BYTES,
} from "../domain/supplier-portal";
import type {
	AsnLine,
	AsnNotice,
	PayableStatement,
	PoConfirmation,
	PoConfirmationLine,
	PoConfirmationMode,
	SupplierAccount,
	SupplierDocument,
	SupplierDocumentKind,
	SupplierNotification,
} from "../domain/supplier-portal";
import type { SupplierPortalStore } from "./supplier-portal-store";

export interface SupplierPortalServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Purchase orders and suppliers are owned by purchasing. */
	purchasing: PurchasingService;
	/** Payables are owned by finance-receivables. */
	finance: FinanceReceivablesService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface ConfirmPurchaseOrderInput {
	mode?: PoConfirmationMode;
	lines?: PoConfirmationLine[];
	newExpectedDate?: number;
	reason?: string;
}

export interface CreateAsnInput {
	purchaseOrderId: string;
	packageCount: number;
	lines: AsnLine[];
	expectedArrivalDate?: number;
	note?: string;
}

export interface UploadDocumentInput {
	kind: SupplierDocumentKind;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	purchaseOrderId?: string;
}

const CONFIRMABLE_STATUSES: PurchaseOrder["status"][] = [
	"approved",
	"partially-received",
];

/** Statuses a supplier may see: an order becomes visible once issued. */
const SUPPLIER_VISIBLE_STATUSES: PurchaseOrder["status"][] = [
	"approved",
	"partially-received",
	"received",
];

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function assertPositiveQuantity(value: unknown, field = "quantity"): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_QUANTITY",
			`${field} must be a positive integer`,
			400,
		);
	}
	return value;
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * Supplier portal application service (SUP). Every supplier-facing
 * method first resolves the caller's portal account from the
 * authenticated user id and then scopes all reads and writes to that
 * account's supplier id (SUP-01) — there is no code path by which a
 * portal caller can name another supplier. Orders are read through
 * the purchasing service and payables through finance-receivables;
 * the portal never touches either module's store.
 */
export class SupplierPortalService {
	constructor(
		private readonly store: SupplierPortalStore,
		private readonly deps: SupplierPortalServiceDeps,
	) {}

	/**
	 * Subscribes the two-way notification handlers (SUP-06): when
	 * purchasing issues an order to a supplier or receives goods
	 * against it, every active portal account of that supplier gets a
	 * notification. Registration is idempotent per outbox instance and
	 * notifications are idempotent per (account, kind, reference).
	 * The payment notification joined in Phase-2 Batch 9, once the
	 * fin.payment-made payload grew its generic counterpartyId (it
	 * previously carried only direction-specific fields the portal
	 * could not rely on).
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("fin.payment-made", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"fin.payment-made">
			).payload as FinPaymentMadePayload;
			this.notifySupplier(
				envelope.tenantId,
				payload.counterpartyId,
				"payment-made",
				payload.paymentId,
				`Payment ${payload.paymentId} of ${payload.amount} was made to your company`,
			);
		});
		outbox.subscribe("pur.order-approved", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"pur.order-approved">
			).payload as PurOrderApprovedPayload;
			this.notifySupplier(
				envelope.tenantId,
				payload.supplierId,
				"order-issued",
				payload.purchaseOrderId,
				`Purchase order ${payload.purchaseOrderId} was issued to your company`,
			);
		});
		outbox.subscribe("pur.goods-returned", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"pur.goods-returned">
			).payload as PurGoodsReturnedPayload;
			this.notifySupplier(
				envelope.tenantId,
				payload.supplierId,
				"goods-returned",
				payload.returnId,
				`Goods return ${payload.returnId} was recorded for purchase order ${payload.purchaseOrderId}: ${payload.reason}`,
			);
		});
		outbox.subscribe("pur.goods-received", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"pur.goods-received">
			).payload as PurGoodsReceivedPayload;
			this.notifySupplier(
				envelope.tenantId,
				payload.supplierId,
				"goods-received",
				payload.receiptId,
				`Goods receipt ${payload.receiptId} was recorded for purchase order ${payload.purchaseOrderId}`,
			);
		});
	}

	private notifySupplier(
		tenantId: string,
		supplierId: string,
		kind: SupplierNotification["kind"],
		referenceId: string,
		message: string,
	): void {
		for (const account of this.store.listAccounts(tenantId)) {
			if (account.supplierId !== supplierId || !account.active) continue;
			if (
				this.store.findNotificationByKey(
					tenantId,
					account.id,
					kind,
					referenceId,
				)
			) {
				continue;
			}
			this.store.insertNotification({
				id: randomUUID(),
				tenantId: normalizeTenant(tenantId),
				accountId: account.id,
				supplierId,
				kind,
				referenceId,
				message,
				createdAt: Date.now(),
			});
		}
	}

	// ── Accounts (tenant admin side) ────────────────────────────────────

	createAccount(
		tenantId: string,
		input: {
			userId: string;
			supplierId: string;
			displayName?: string;
			email?: string;
		},
		options: CallOptions = {},
	): SupplierAccount {
		const userId = assertNonEmptyString(input.userId, "userId");
		// The supplier must exist in purchasing, its owning module.
		const supplier = this.deps.purchasing.getSupplier(
			tenantId,
			input.supplierId,
		);
		const existing = this.store.findAccountByUser(tenantId, userId);
		if (existing && existing.active) {
			throw new ApiError(
				"SUPPLIER_ACCOUNT_EXISTS",
				`User ${userId} already has an active supplier portal account`,
				409,
				{ accountId: existing.id },
			);
		}
		const now = Date.now();
		const account: SupplierAccount = existing ?? {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			userId,
			supplierId: supplier.id,
			displayName: input.displayName,
			email: input.email,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		if (existing) {
			// Reactivating a deactivated account rebinds it to the
			// supplier named in this request (SUP-07 recovery path).
			account.supplierId = supplier.id;
			account.displayName = input.displayName ?? account.displayName;
			account.email = input.email ?? account.email;
			account.active = true;
			account.updatedAt = now;
			this.store.updateAccount(account);
		} else {
			this.store.insertAccount(account);
		}
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: account.tenantId,
				actorId: options.actorId ?? "system",
				action: "supplier-portal.account-created",
				module: "supplier-portal",
				result: "allowed",
				objectType: "supplier-account",
				objectId: account.id,
				correlationId: options.correlationId,
				after: { userId, supplierId: supplier.id },
			});
		}
		return account;
	}

	listAccounts(
		tenantId: string,
		filter: { supplierId?: string; active?: boolean } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SupplierAccount> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listAccounts(tenantId)
			.filter((account) => {
				if (
					filter.supplierId !== undefined &&
					account.supplierId !== filter.supplierId
				)
					return false;
				if (
					filter.active !== undefined &&
					account.active !== filter.active
				)
					return false;
				return true;
			})
			.sort((a, b) => a.createdAt - b.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Deactivation takes effect immediately (SUP-07): a locked account
	 * fails every subsequent portal call, even mid-collaboration.
	 */
	deactivateAccount(
		tenantId: string,
		accountId: string,
		options: CallOptions = {},
	): SupplierAccount {
		const account = this.store.findAccount(tenantId, accountId);
		if (!account)
			throw new ApiError(
				"SUPPLIER_ACCOUNT_NOT_FOUND",
				"Supplier portal account not found",
				404,
			);
		const updated: SupplierAccount = {
			...account,
			active: false,
			updatedAt: Date.now(),
		};
		this.store.updateAccount(updated);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: updated.tenantId,
				actorId: options.actorId ?? "system",
				action: "supplier-portal.account-deactivated",
				module: "supplier-portal",
				result: "allowed",
				objectType: "supplier-account",
				objectId: updated.id,
				correlationId: options.correlationId,
				before: { supplierId: account.supplierId, active: account.active },
				after: { supplierId: updated.supplierId, active: updated.active },
			});
		}
		return updated;
	}

	/**
	 * Resolves the portal account for an authenticated user. This is
	 * the single gate every supplier-facing method passes through:
	 * no account (or a deactivated one) means no access at all.
	 */
	resolveAccount(tenantId: string, userId: string): SupplierAccount {
		const account = this.store.findAccountByUser(
			tenantId,
			assertNonEmptyString(userId, "userId"),
		);
		if (!account) {
			throw new ApiError(
				"SUPPLIER_ACCESS_DENIED",
				"No supplier portal account is linked to this user",
				403,
			);
		}
		if (!account.active) {
			throw new ApiError(
				"SUPPLIER_ACCOUNT_INACTIVE",
				"This supplier portal account has been deactivated",
				403,
			);
		}
		return account;
	}

	/**
	 * Loads an order through purchasing and enforces the isolation
	 * scope: an order of another supplier is reported as not found,
	 * so its existence never leaks across the portal boundary.
	 */
	private getOwnOrder(
		tenantId: string,
		account: SupplierAccount,
		orderId: string,
	): PurchaseOrder {
		const order = this.deps.purchasing.getPurchaseOrder(tenantId, orderId);
		if (order.supplierId !== account.supplierId) {
			throw new ApiError(
				"PURCHASE_ORDER_NOT_FOUND",
				"Purchase order not found",
				404,
			);
		}
		return order;
	}

	// ── Purchase orders ─────────────────────────────────────────────────

	listOwnPurchaseOrders(
		tenantId: string,
		userId: string,
		filter: { status?: PurchaseOrder["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PurchaseOrder> {
		const account = this.resolveAccount(tenantId, userId);
		const query = parsePageQuery(pageInput ?? {});
		const all = this.deps.purchasing.listPurchaseOrders(
			tenantId,
			{ supplierId: account.supplierId },
			{ page: 1, pageSize: 1000 },
		);
		const matched = all.items
			.filter((order) => SUPPLIER_VISIBLE_STATUSES.includes(order.status))
			.filter(
				(order) =>
					filter.status === undefined ||
					order.status === filter.status,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * SUP-02: confirms an issued order in full, in part, or with a new
	 * delivery date. Any deviation from the order as issued — partial
	 * quantities or a changed date — requires a reason. Repeated
	 * partial confirmations are allowed, but the cumulative confirmed
	 * quantity per SKU can never exceed the ordered quantity.
	 */
	confirmPurchaseOrder(
		tenantId: string,
		userId: string,
		orderId: string,
		input: ConfirmPurchaseOrderInput,
		options: CallOptions = {},
	): PoConfirmation {
		const account = this.resolveAccount(tenantId, userId);
		const order = this.getOwnOrder(tenantId, account, orderId);
		if (!CONFIRMABLE_STATUSES.includes(order.status)) {
			throw new ApiError(
				"ORDER_NOT_CONFIRMABLE",
				`A purchase order in status ${order.status} cannot be confirmed`,
				409,
				{ status: order.status },
			);
		}
		// Merge duplicate SKUs (in the request and on the PO itself)
		// before comparing against the ordered quantity: per-line
		// checks let 6+6 confirm against an order of 10.
		const mergedConfirm = new Map<string, number>();
		for (const line of input.lines ??
			order.lines.map((entry) => ({
				sku: entry.sku,
				quantity: entry.quantity,
			}))) {
			const sku = assertNonEmptyString(line.sku, "sku").toUpperCase();
			mergedConfirm.set(
				sku,
				(mergedConfirm.get(sku) ?? 0) +
					assertPositiveQuantity(line.quantity),
			);
		}
		const lines: PoConfirmationLine[] = [...mergedConfirm.entries()].map(
			([sku, quantity]) => ({ sku, quantity }),
		);
		if (lines.length === 0) {
			throw new ApiError(
				"EMPTY_CONFIRMATION",
				"A confirmation needs at least one line",
				400,
			);
		}
		const confirmedSoFar = new Map<string, number>();
		for (const prior of this.store.listConfirmations(tenantId)) {
			if (prior.purchaseOrderId !== order.id) continue;
			for (const line of prior.lines) {
				confirmedSoFar.set(
					line.sku,
					(confirmedSoFar.get(line.sku) ?? 0) + line.quantity,
				);
			}
		}
		let deviates = false;
		for (const line of lines) {
			const ordered = order.lines
				.filter((entry) => entry.sku === line.sku)
				.reduce((sum, entry) => sum + entry.quantity, 0);
			if (ordered === 0) {
				throw new ApiError(
					"CONFIRMATION_LINE_NOT_IN_ORDER",
					`SKU was not part of the purchase order: ${line.sku}`,
					400,
				);
			}
			if ((confirmedSoFar.get(line.sku) ?? 0) + line.quantity > ordered) {
				throw new ApiError(
					"CONFIRMATION_EXCEEDS_ORDER",
					"Confirmed quantity exceeds the ordered quantity",
					409,
					{
						sku: line.sku,
						ordered,
						alreadyConfirmed: confirmedSoFar.get(line.sku) ?? 0,
						requested: line.quantity,
					},
				);
			}
			if (line.quantity !== ordered) deviates = true;
		}
		const dateChanged =
			input.newExpectedDate !== undefined &&
			input.newExpectedDate !== order.expectedDate;
		if (dateChanged) deviates = true;
		const mode: PoConfirmationMode =
			input.mode ??
			(dateChanged ? "reschedule" : deviates ? "partial" : "full");
		if ((mode !== "full" || deviates) && !input.reason?.trim()) {
			throw new ApiError(
				"CONFIRMATION_REASON_REQUIRED",
				"A reason is required when the confirmation changes quantities or the delivery date",
				400,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const confirmation: PoConfirmation = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			purchaseOrderId: order.id,
			supplierId: account.supplierId,
			accountId: account.id,
			mode,
			lines,
			newExpectedDate: input.newExpectedDate,
			reason: input.reason?.trim(),
			correlationId,
			createdAt: Date.now(),
		};
		this.store.insertConfirmation(confirmation);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: confirmation.tenantId,
				actorId: options.actorId ?? userId,
				action: "supplier-portal.po-confirmed",
				module: "supplier-portal",
				result: "allowed",
				objectType: "purchase-order",
				objectId: order.id,
				correlationId,
				before: {
					expectedDate: order.expectedDate,
					lineCount: order.lines.length,
				},
				after: {
					mode,
					lineCount: lines.length,
					newExpectedDate: input.newExpectedDate,
					confirmationId: confirmation.id,
				},
			});
			this.deps.outbox?.append({
				eventId: `supplier.po-confirmed:${confirmation.id}`,
				type: "supplier.po-confirmed",
				tenantId: confirmation.tenantId,
				correlationId,
				actorId: options.actorId ?? userId,
				payload: {
					confirmationId: confirmation.id,
					purchaseOrderId: order.id,
					supplierId: account.supplierId,
					mode,
					lines,
					newExpectedDate: input.newExpectedDate,
					reason: confirmation.reason,
				},
			});
		}
		return confirmation;
	}

	listOwnConfirmations(
		tenantId: string,
		userId: string,
		filter: { purchaseOrderId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PoConfirmation> {
		const account = this.resolveAccount(tenantId, userId);
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listConfirmations(tenantId)
			.filter(
				(confirmation) =>
					confirmation.supplierId === account.supplierId,
			)
			.filter(
				(confirmation) =>
					filter.purchaseOrderId === undefined ||
					confirmation.purchaseOrderId === filter.purchaseOrderId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Advance shipping notices ────────────────────────────────────────

	/**
	 * SUP-03: announces a shipment against an issued order. Announced
	 * quantities are validated against what is still outstanding
	 * (ordered − received − already announced), so an over-shipment
	 * is rejected up front (SUP-07). The `supplier.asn-created` event
	 * lets purchasing prepare a draft goods receipt.
	 */
	createAsn(
		tenantId: string,
		userId: string,
		input: CreateAsnInput,
		options: CallOptions = {},
	): AsnNotice {
		const account = this.resolveAccount(tenantId, userId);
		const order = this.getOwnOrder(
			tenantId,
			account,
			input.purchaseOrderId,
		);
		if (!CONFIRMABLE_STATUSES.includes(order.status)) {
			throw new ApiError(
				"ORDER_NOT_SHIPPABLE",
				`Cannot announce a shipment for an order in status ${order.status}`,
				409,
				{ status: order.status },
			);
		}
		const packageCount = assertPositiveQuantity(
			input.packageCount,
			"packageCount",
		);
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_ASN",
				"An advance shipping notice needs at least one line",
				400,
			);
		}
		const lines: AsnLine[] = input.lines.map((line) => ({
			sku: assertNonEmptyString(line.sku, "sku").toUpperCase(),
			quantity: assertPositiveQuantity(line.quantity),
			lot: line.lot,
			expiryDate: line.expiryDate,
		}));
		const announced = new Map<string, number>();
		for (const prior of this.store.listAsns(tenantId)) {
			if (
				prior.purchaseOrderId !== order.id ||
				prior.status !== "announced"
			)
				continue;
			for (const line of prior.lines) {
				announced.set(
					line.sku,
					(announced.get(line.sku) ?? 0) + line.quantity,
				);
			}
		}
		for (const line of lines) {
			// Aggregate across duplicate PO lines, and count lines
			// earlier in this same ASN: 6+6 must not announce 12
			// against an outstanding 10.
			const matching = order.lines.filter(
				(entry) => entry.sku === line.sku,
			);
			if (matching.length === 0) {
				throw new ApiError(
					"ASN_LINE_NOT_IN_ORDER",
					`SKU was not part of the purchase order: ${line.sku}`,
					400,
				);
			}
			const outstanding =
				matching.reduce((sum, entry) => sum + entry.quantity, 0) -
				matching.reduce(
					(sum, entry) => sum + entry.receivedQuantity,
					0,
				) -
				(announced.get(line.sku) ?? 0);
			if (line.quantity > outstanding) {
				throw new ApiError(
					"ASN_EXCEEDS_ORDER",
					"Announced quantity exceeds the outstanding ordered quantity",
					409,
					{ sku: line.sku, outstanding, requested: line.quantity },
				);
			}
			announced.set(
				line.sku,
				(announced.get(line.sku) ?? 0) + line.quantity,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const sequence = this.store.nextAsnSequence(tenantId);
		const asn: AsnNotice = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			number: `ASN-${String(sequence).padStart(4, "0")}`,
			purchaseOrderId: order.id,
			supplierId: account.supplierId,
			accountId: account.id,
			packageCount,
			lines,
			expectedArrivalDate: input.expectedArrivalDate,
			note: input.note,
			status: "announced",
			correlationId,
			createdAt: Date.now(),
		};
		this.store.insertAsn(asn);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: asn.tenantId,
				actorId: options.actorId ?? userId,
				action: "supplier-portal.asn-created",
				module: "supplier-portal",
				result: "allowed",
				objectType: "asn",
				objectId: asn.id,
				correlationId,
				after: {
					number: asn.number,
					purchaseOrderId: order.id,
					packageCount,
				},
			});
			this.deps.outbox?.append({
				eventId: `supplier.asn-created:${asn.id}`,
				type: "supplier.asn-created",
				tenantId: asn.tenantId,
				correlationId,
				actorId: options.actorId ?? userId,
				payload: {
					asnId: asn.id,
					asnNumber: asn.number,
					purchaseOrderId: order.id,
					supplierId: account.supplierId,
					warehouseId: order.warehouseId,
					packageCount,
					lines,
				},
			});
			void this.deps.outbox?.dispatchPending();
		}
		return asn;
	}

	listOwnAsns(
		tenantId: string,
		userId: string,
		filter: { purchaseOrderId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<AsnNotice> {
		const account = this.resolveAccount(tenantId, userId);
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listAsns(tenantId)
			.filter((asn) => asn.supplierId === account.supplierId)
			.filter(
				(asn) =>
					filter.purchaseOrderId === undefined ||
					asn.purchaseOrderId === filter.purchaseOrderId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Documents ───────────────────────────────────────────────────────

	/**
	 * SUP-04/SUP-07: records an uploaded document's metadata. Format
	 * and size are validated before anything is stored — an
	 * unsupported type or an oversized file is rejected with a clear
	 * error, never silently accepted.
	 */
	uploadDocument(
		tenantId: string,
		userId: string,
		input: UploadDocumentInput,
		options: CallOptions = {},
	): SupplierDocument {
		const account = this.resolveAccount(tenantId, userId);
		if (input.purchaseOrderId) {
			this.getOwnOrder(tenantId, account, input.purchaseOrderId);
		}
		if (!SUPPLIER_DOCUMENT_CONTENT_TYPES.includes(input.contentType)) {
			throw new ApiError(
				"UNSUPPORTED_DOCUMENT_TYPE",
				`Document content type is not accepted: ${input.contentType}`,
				400,
				{ accepted: [...SUPPLIER_DOCUMENT_CONTENT_TYPES] },
			);
		}
		if (
			!Number.isInteger(input.sizeBytes) ||
			input.sizeBytes <= 0 ||
			input.sizeBytes > SUPPLIER_DOCUMENT_MAX_BYTES
		) {
			throw new ApiError(
				"DOCUMENT_TOO_LARGE",
				`Document size must be between 1 and ${SUPPLIER_DOCUMENT_MAX_BYTES} bytes`,
				413,
				{ sizeBytes: input.sizeBytes },
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const now = Date.now();
		const document: SupplierDocument = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			supplierId: account.supplierId,
			accountId: account.id,
			purchaseOrderId: input.purchaseOrderId,
			kind: input.kind,
			fileName: assertNonEmptyString(input.fileName, "fileName"),
			contentType: input.contentType,
			sizeBytes: input.sizeBytes,
			status: "uploaded",
			correlationId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertDocument(document);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: document.tenantId,
				actorId: options.actorId ?? userId,
				action: "supplier-portal.document-uploaded",
				module: "supplier-portal",
				result: "allowed",
				objectType: "supplier-document",
				objectId: document.id,
				correlationId,
				after: {
					kind: document.kind,
					fileName: document.fileName,
					purchaseOrderId: document.purchaseOrderId,
				},
			});
		}
		return document;
	}

	/**
	 * Document list. With a portal user id the list is scoped to that
	 * supplier (SUP-01); the tenant admin side may list across
	 * suppliers, optionally filtered to one.
	 */
	listDocuments(
		tenantId: string,
		scope: { userId?: string; supplierId?: string },
		filter: { purchaseOrderId?: string; status?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SupplierDocument> {
		let supplierId = scope.supplierId;
		if (scope.userId) {
			supplierId = this.resolveAccount(tenantId, scope.userId).supplierId;
		}
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listDocuments(tenantId)
			.filter(
				(document) =>
					supplierId === undefined ||
					document.supplierId === supplierId,
			)
			.filter(
				(document) =>
					filter.purchaseOrderId === undefined ||
					document.purchaseOrderId === filter.purchaseOrderId,
			)
			.filter(
				(document) =>
					filter.status === undefined ||
					document.status === filter.status,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Tenant side of SUP-04: verifies or rejects an uploaded document.
	 * The new status is visible to the supplier on its next list call
	 * and is also pushed as a portal notification.
	 */
	updateDocumentStatus(
		tenantId: string,
		documentId: string,
		input: { status: "verified" | "rejected"; note?: string },
		options: CallOptions = {},
	): SupplierDocument {
		if (input.status !== "verified" && input.status !== "rejected") {
			throw new ApiError(
				"INVALID_DOCUMENT_STATUS",
				"Document status must be verified or rejected",
				400,
			);
		}
		const document = this.store.findDocument(tenantId, documentId);
		if (!document)
			throw new ApiError(
				"SUPPLIER_DOCUMENT_NOT_FOUND",
				"Supplier document not found",
				404,
			);
		const updated: SupplierDocument = {
			...document,
			status: input.status,
			statusNote: input.note,
			updatedAt: Date.now(),
		};
		this.store.updateDocument(updated);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: updated.tenantId,
				actorId: options.actorId ?? "system",
				action: `supplier-portal.document-${input.status}`,
				module: "supplier-portal",
				result: "allowed",
				objectType: "supplier-document",
				objectId: updated.id,
				correlationId: options.correlationId,
				before: {
					status: document.status,
					supplierId: document.supplierId,
					noteLength: document.statusNote?.length ?? 0,
				},
				after: {
					status: input.status,
					supplierId: updated.supplierId,
					noteLength: input.note?.length ?? 0,
				},
			});
		}
		this.notifySupplier(
			tenantId,
			updated.supplierId,
			"document-status",
			updated.id,
			`Document ${updated.fileName} was ${input.status}`,
		);
		return updated;
	}

	// ── Payables ────────────────────────────────────────────────────────

	/**
	 * SUP-05: the supplier's own payables statement — documents owed
	 * to it, what has been paid, and the expected payment date (the
	 * document due date). Read through finance-receivables, filtered
	 * by the account's supplier id and nothing else.
	 */
	getOwnPayables(tenantId: string, userId: string): PayableStatement {
		const account = this.resolveAccount(tenantId, userId);
		const page = this.deps.finance.listPayables(
			tenantId,
			{ counterpartyId: account.supplierId },
			{ page: 1, pageSize: 1000 },
		);
		const documents = page.items.map((document) => ({
			documentId: document.id,
			sourceType: document.sourceType,
			sourceId: document.sourceId,
			issueDate: document.issueDate,
			expectedPaymentDate: document.dueDate,
			total: document.total,
			paidAmount: document.paidAmount,
			outstanding: document.total - document.paidAmount,
			status: document.status,
		}));
		return {
			supplierId: account.supplierId,
			documents,
			totalOutstanding: documents.reduce(
				(sum, line) => sum + line.outstanding,
				0,
			),
			totalPaid: documents.reduce(
				(sum, line) => sum + line.paidAmount,
				0,
			),
		};
	}

	// ── Notifications ───────────────────────────────────────────────────

	listOwnNotifications(
		tenantId: string,
		userId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SupplierNotification> {
		const account = this.resolveAccount(tenantId, userId);
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listNotifications(tenantId)
			.filter((notification) => notification.accountId === account.id)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── SUPP-UP26-P1: transparent payment schedule + supplier scoring ──
	// (Order confirmation, ASN delivery notice, invoice attachment already in SUP-02/03/04.)

	getPaymentSchedule(tenantId: string, userId: string, input: { at?: number } = {}) {
		const at = input.at ?? Date.now();
		const statement = this.getOwnPayables(tenantId, userId);
		const DAY = 86_400_000;
		const open = statement.documents.filter((d) => d.outstanding > 0)
			.sort((a, b) => a.expectedPaymentDate - b.expectedPaymentDate)
			.map((d) => ({ ...d, daysUntilDue: Math.floor((d.expectedPaymentDate - at) / DAY),
				bucket: d.expectedPaymentDate < at ? "overdue"
					: d.expectedPaymentDate <= at + 7 * DAY ? "due-7-days"
					: d.expectedPaymentDate <= at + 30 * DAY ? "due-30-days" : "later" }));
		const sum = (bucket: string) => open.filter((d) => d.bucket === bucket)
			.reduce((a, d) => a + d.outstanding, 0);
		return { supplierId: statement.supplierId, generatedAt: at,
			totalOutstanding: statement.totalOutstanding, totalPaid: statement.totalPaid,
			buckets: { overdue: sum("overdue"), due7Days: sum("due-7-days"),
				due30Days: sum("due-30-days"), later: sum("later") },
			lines: open };
	}

	/** Score suppliers by on-time delivery, correct order confirmation and document quality. */
	getSupplierScorecard(tenantId: string, userId: string) {
		const account = this.resolveAccount(tenantId, userId);
		const supplierId = account.supplierId;
		const orders = this.deps.purchasing.listPurchaseOrders(tenantId,
			{ supplierId }, { page: 1, pageSize: 1000 }).items
			.filter((o) => SUPPLIER_VISIBLE_STATUSES.includes(o.status));
		const asns = this.store.listAsns(tenantId).filter((a) => a.supplierId === supplierId && a.status === "announced");
		const confirmations = this.store.listConfirmations(tenantId).filter((c) => c.supplierId === supplierId);
		const documents = this.store.listDocuments(tenantId).filter((d) => d.supplierId === supplierId);
		const orderById = new Map(orders.map((o) => [o.id, o]));
		const timed = asns.filter((a) => a.expectedArrivalDate && orderById.get(a.purchaseOrderId)?.expectedDate);
		const onTime = timed.filter((a) => (a.expectedArrivalDate as number) <= (orderById.get(a.purchaseOrderId)?.expectedDate as number)).length;
		const onTimeRate = timed.length ? onTime / timed.length : null;
		const fullRate = confirmations.length
			? confirmations.filter((c) => c.mode === "full").length / confirmations.length : null;
		const decided = documents.filter((d) => d.status !== "uploaded");
		const qualityRate = decided.length
			? decided.filter((d) => d.status === "verified").length / decided.length : null;
		const parts: { weight: number; rate: number }[] = [];
		if (onTimeRate !== null) parts.push({ weight: 0.5, rate: onTimeRate });
		if (fullRate !== null) parts.push({ weight: 0.25, rate: fullRate });
		if (qualityRate !== null) parts.push({ weight: 0.25, rate: qualityRate });
		const totalWeight = parts.reduce((a, x) => a + x.weight, 0);
		const score = totalWeight
			? divideTo(parts.reduce((a, x) => a + x.weight * x.rate, 0) * 100, totalWeight, 2) : null;
		const receivedLines = orders.flatMap((o) => o.lines);
		const fillRate = receivedLines.length
			? receivedLines.reduce((a, l) => a + Math.min(l.receivedQuantity, l.quantity), 0) /
				Math.max(1, receivedLines.reduce((a, l) => a + l.quantity, 0)) : null;
		return { supplierId, generatedAt: Date.now(), score,
			grade: score === null ? "insufficient-data" : score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : "D",
			onTimeRate, fullConfirmationRate: fullRate, documentQualityRate: qualityRate,
			fillRate: fillRate === null ? null : roundTo(fillRate, 4),
			counts: { orders: orders.length, asns: asns.length,
				confirmations: confirmations.length, documents: documents.length } };
	}
}
