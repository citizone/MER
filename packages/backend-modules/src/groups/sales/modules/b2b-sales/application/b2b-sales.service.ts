import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	applyRate,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
	DomainEventEnvelope,
	FinPaymentReceivedPayload,
} from "@mer/backend-platform/src/events/event-registry";
import { CustomerCrmService } from "../../customer-crm/public";
import type { Customer } from "../../customer-crm/public";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import { AccountingService } from "../../../../finance/modules/accounting/public";
import {
	FinanceReceivablesService,
	outstandingOf,
} from "../../../../finance/modules/finance-receivables/public";
import type {
	B2bInvoice,
	B2bInvoiceStatus,
	B2bLine,
	B2bOrder,
	B2bOrderStatus,
	CustomerCreditSummary,
	CustomerCreditTerms,
	DealerCatalogEntry,
	PriceListEntry,
	Quotation,
	QuotationStatus,
} from "../domain/b2b-sales";
import type { B2bSalesStore } from "./b2b-sales-store";

export interface B2bSalesServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	crm: CustomerCrmService;
	inventory: CatalogInventoryService;
	accounting: AccountingService;
	finance: FinanceReceivablesService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface QuotationLineInput {
	sku: string;
	quantity: number;
	/** Overrides the segment price list when given. */
	unitPrice?: number;
	vatRate?: number;
}

const DAY_MS = 86_400_000;
const DEFAULT_DUE_DAYS = 30;

function normalizeSku(value: unknown): string {
	return assertNonEmptyString(value, "sku").toUpperCase();
}

function priceLine(
	sku: string,
	quantity: number,
	unitPrice: number,
	vatRate: number,
): B2bLine {
	const subtotal = quantity * unitPrice;
	const vatAmount = applyRate(subtotal, vatRate);
	return {
		sku,
		quantity,
		unitPrice,
		vatRate,
		subtotal,
		vatAmount,
		total: subtotal + vatAmount,
	};
}

function totalsOf(lines: B2bLine[]): {
	subtotal: number;
	vatAmount: number;
	total: number;
} {
	return {
		subtotal: lines.reduce((sum, line) => sum + line.subtotal, 0),
		vatAmount: lines.reduce((sum, line) => sum + line.vatAmount, 0),
		total: lines.reduce((sum, line) => sum + line.total, 0),
	};
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * B2B sales application service (SAL). Runs the negotiated sales flow:
 * quotation (priced from the CRM segment price list) → acceptance →
 * order → delivery out of the inventory ledger → credit invoice. The
 * invoice posts revenue through accounting with the receivable account
 * (131) as counterpart and creates the FIN receivable directly
 * (idempotent by source, so the b2b.invoice-issued event FIN also
 * consumes can never duplicate it); FIN payment events then drive the
 * invoice/order payment status.
 */
export class B2bSalesService {
	constructor(
		private readonly store: B2bSalesStore,
		private readonly deps: B2bSalesServiceDeps,
	) {}

	/**
	 * Subscribes the fin.payment-received handler that mirrors payment
	 * status onto B2B invoices/orders. Idempotent per outbox instance.
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("fin.payment-received", (envelope) => {
			this.handlePaymentReceived(
				envelope as DomainEventEnvelope<"fin.payment-received">,
			);
		});
	}

	// ── Price list ──────────────────────────────────────────────────────

	/**
	 * Sets (or replaces) the price of one SKU: for one customer
	 * (customerId), for a segment (segmentId), or the default price.
	 * Customer price beats segment price beats default at resolution.
	 */
	setPriceListEntry(
		tenantId: string,
		input: {
			segmentId?: string | null;
			customerId?: string | null;
			sku: string;
			unitPrice: number;
		},
		options: CallOptions = {},
	): PriceListEntry {
		const sku = normalizeSku(input.sku);
		if (
			!Number.isInteger(input.unitPrice) ||
			input.unitPrice < 0 ||
			input.unitPrice > 999_999_999_999
		) {
			throw new ApiError(
				"INVALID_AMOUNT",
				"unitPrice must be a non-negative integer amount (VND)",
				400,
			);
		}
		const segmentId = input.segmentId ?? null;
		const customerId = input.customerId ?? null;
		if (customerId !== null && segmentId !== null) {
			throw new ApiError(
				"INVALID_PRICE_SCOPE",
				"A price is either customer-specific or segment-specific, not both",
				400,
			);
		}
		if (customerId !== null) {
			// Throws when the customer does not exist in this tenant.
			this.deps.crm.resolveCustomer(tenantId, customerId);
		}
		if (segmentId !== null) {
			const segment = this.deps.crm
				.listSegments(tenantId)
				.find((entry) => entry.id === segmentId);
			if (!segment)
				throw new ApiError(
					"SEGMENT_NOT_FOUND",
					"Customer segment not found",
					404,
				);
		}
		const existing = this.store
			.listPriceList(tenantId)
			.find(
				(entry) =>
					entry.segmentId === segmentId &&
					(entry.customerId ?? null) === customerId &&
					entry.sku === sku,
			);
		const now = Date.now();
		const entry: PriceListEntry = {
			id: existing?.id ?? randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			segmentId,
			customerId,
			sku,
			unitPrice: input.unitPrice,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		};
		this.store.upsertPriceListEntry(entry);
		this.audit(
			options,
			entry.tenantId,
			"b2b.price-list-entry-set",
			"b2b-price-list-entry",
			entry.id,
			this.priceEntrySnapshot(entry),
			existing ? this.priceEntrySnapshot(existing) : undefined,
		);
		return entry;
	}

	listPriceList(
		tenantId: string,
		filter: {
			segmentId?: string | null;
			customerId?: string | null;
			sku?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PriceListEntry> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPriceList(tenantId)
			.filter((entry) => {
				if (
					filter.segmentId !== undefined &&
					entry.segmentId !== filter.segmentId
				)
					return false;
				if (
					filter.customerId !== undefined &&
					(entry.customerId ?? null) !== filter.customerId
				)
					return false;
				if (
					filter.sku !== undefined &&
					entry.sku !== normalizeSku(filter.sku)
				)
					return false;
				return true;
			})
			.sort((a, b) => (a.sku < b.sku ? -1 : 1));
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Price resolution for one customer + SKU: customer-specific price
	 * first, then the customer's first matching segment, then default.
	 */
	resolvePrice(
		tenantId: string,
		customer: Customer,
		sku: string,
	): DealerCatalogEntry | undefined {
		const normalized = normalizeSku(sku);
		const entries = this.store.listPriceList(tenantId);
		const customerEntry = entries.find(
			(row) => row.customerId === customer.id && row.sku === normalized,
		);
		if (customerEntry)
			return {
				sku: normalized,
				unitPrice: customerEntry.unitPrice,
				priceSource: "customer",
			};
		for (const segmentId of customer.segmentIds) {
			const entry = entries.find(
				(row) =>
					row.segmentId === segmentId &&
					(row.customerId ?? null) === null &&
					row.sku === normalized,
			);
			if (entry)
				return {
					sku: normalized,
					unitPrice: entry.unitPrice,
					priceSource: "segment",
				};
		}
		const fallback = entries.find(
			(row) =>
				row.segmentId === null &&
				(row.customerId ?? null) === null &&
				row.sku === normalized,
		);
		return fallback
			? {
					sku: normalized,
					unitPrice: fallback.unitPrice,
					priceSource: "default",
				}
			: undefined;
	}

	resolveUnitPrice(
		tenantId: string,
		customer: Customer,
		sku: string,
	): number | undefined {
		return this.resolvePrice(tenantId, customer, sku)?.unitPrice;
	}

	// ── Quotations ──────────────────────────────────────────────────────

	createQuotation(
		tenantId: string,
		input: {
			customerId: string;
			warehouseId: string;
			lines: QuotationLineInput[];
			validUntil?: number;
			validityDays?: number;
		},
		options: CallOptions = {},
	): Quotation {
		const customer = this.deps.crm.resolveCustomer(
			tenantId,
			input.customerId,
		);
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_QUOTATION",
				"A quotation needs at least one line",
				400,
			);
		}
		const lines = input.lines.map((line) => {
			if (!line || typeof line !== "object") {
				throw new ApiError(
					"INVALID_LINE",
					"Each quotation line must be an object",
					400,
				);
			}
			const sku = normalizeSku(line.sku);
			if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
				throw new ApiError(
					"INVALID_QUANTITY",
					"quantity must be a positive integer",
					400,
				);
			}
			const unitPrice =
				line.unitPrice ??
				this.resolveUnitPrice(tenantId, customer, sku);
			if (unitPrice === undefined) {
				throw new ApiError(
					"PRICE_NOT_FOUND",
					`No price for SKU ${sku}: not on the segment price list and no explicit price given`,
					400,
					{ sku },
				);
			}
			if (
				!Number.isInteger(unitPrice) ||
				unitPrice < 0 ||
				unitPrice > 999_999_999_999
			) {
				throw new ApiError(
					"INVALID_AMOUNT",
					"unitPrice must be a non-negative integer amount (VND)",
					400,
				);
			}
			const vatRate = line.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
			if (typeof vatRate !== "number" || vatRate < 0 || vatRate > 1) {
				throw new ApiError(
					"INVALID_VAT_RATE",
					"vatRate must be between 0 and 1",
					400,
				);
			}
			return priceLine(sku, line.quantity, unitPrice, vatRate);
		});
		const now = Date.now();
		const sequence = this.store.nextSequence(tenantId, "quotation");
		const quotation: Quotation = {
			id: randomUUID(),
			tenantId: customer.tenantId,
			number: `QT-${String(sequence).padStart(4, "0")}`,
			customerId: customer.id,
			warehouseId: input.warehouseId,
			status: "draft",
			lines,
			...totalsOf(lines),
			validUntil:
				input.validUntil ??
				now + (input.validityDays ?? getNumberSetting(tenantId, "b2b.quoteValidityDays", 15)) * DAY_MS,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertQuotation(quotation);
		this.audit(
			options,
			quotation.tenantId,
			"b2b.quotation-created",
			"b2b-quotation",
			quotation.id,
			this.quotationSnapshot(quotation),
		);
		return quotation;
	}

	getQuotation(tenantId: string, quotationId: string): Quotation {
		const quotation = this.store.findQuotation(tenantId, quotationId);
		if (!quotation)
			throw new ApiError(
				"QUOTATION_NOT_FOUND",
				"Quotation not found",
				404,
			);
		return quotation;
	}

	listQuotations(
		tenantId: string,
		filter: { customerId?: string; status?: QuotationStatus } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Quotation> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listQuotations(tenantId)
			.filter((quotation) => {
				if (
					filter.customerId !== undefined &&
					quotation.customerId !== filter.customerId
				)
					return false;
				if (
					filter.status !== undefined &&
					quotation.status !== filter.status
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	sendQuotation(
		tenantId: string,
		quotationId: string,
		options: CallOptions = {},
	): Quotation {
		const quotation = this.getQuotation(tenantId, quotationId);
		if (quotation.status !== "draft") {
			throw new ApiError(
				"INVALID_QUOTATION_STATUS",
				`Only a draft quotation can be sent (current: ${quotation.status})`,
				409,
			);
		}
		if (Date.now() > quotation.validUntil) {
			const expired: Quotation = {
				...quotation,
				status: "expired",
				updatedAt: Date.now(),
			};
			this.store.updateQuotation(expired);
			this.audit(
				options,
				quotation.tenantId,
				"b2b.quotation-expired",
				"b2b-quotation",
				quotation.id,
				this.quotationSnapshot(expired),
				this.quotationSnapshot(quotation),
			);
			throw new ApiError(
				"QUOTATION_EXPIRED",
				"Quotation validity has already passed",
				409,
			);
		}
		const sent: Quotation = {
			...quotation,
			status: "sent",
			sentAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateQuotation(sent);
		this.audit(
			options,
			quotation.tenantId,
			"b2b.quotation-sent",
			"b2b-quotation",
			quotation.id,
			this.quotationSnapshot(sent),
			this.quotationSnapshot(quotation),
		);
		return sent;
	}

	acceptQuotation(
		tenantId: string,
		quotationId: string,
		options: CallOptions = {},
	): Quotation {
		const quotation = this.getQuotation(tenantId, quotationId);
		if (quotation.status !== "sent") {
			throw new ApiError(
				"INVALID_QUOTATION_STATUS",
				`Only a sent quotation can be accepted (current: ${quotation.status})`,
				409,
			);
		}
		if (Date.now() > quotation.validUntil) {
			const expired: Quotation = {
				...quotation,
				status: "expired",
				updatedAt: Date.now(),
			};
			this.store.updateQuotation(expired);
			this.audit(
				options,
				quotation.tenantId,
				"b2b.quotation-expired",
				"b2b-quotation",
				quotation.id,
				this.quotationSnapshot(expired),
				this.quotationSnapshot(quotation),
			);
			throw new ApiError(
				"QUOTATION_EXPIRED",
				"Quotation validity has passed; it can no longer be accepted",
				409,
			);
		}
		const accepted: Quotation = {
			...quotation,
			status: "accepted",
			acceptedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateQuotation(accepted);
		this.audit(
			options,
			quotation.tenantId,
			"b2b.quotation-accepted",
			"b2b-quotation",
			quotation.id,
			this.quotationSnapshot(accepted),
			this.quotationSnapshot(quotation),
		);
		return accepted;
	}

	// ── Orders ──────────────────────────────────────────────────────────

	/** Turns an accepted quotation into a confirmed order (one per quotation). */
	createOrderFromQuotation(
		tenantId: string,
		quotationId: string,
		options: CallOptions = {},
	): B2bOrder {
		const quotation = this.getQuotation(tenantId, quotationId);
		if (quotation.status !== "accepted") {
			throw new ApiError(
				"INVALID_QUOTATION_STATUS",
				`Only an accepted quotation can become an order (current: ${quotation.status})`,
				409,
			);
		}
		const existing = this.store.findOrderByQuotation(tenantId, quotationId);
		if (existing) {
			throw new ApiError(
				"ORDER_ALREADY_CREATED",
				`Quotation ${quotation.number} already produced order ${existing.number}`,
				409,
			);
		}
		this.assertCreditAllows(
			tenantId,
			quotation.customerId,
			quotation.total,
		);
		const correlationId = options.correlationId ?? createCorrelationId();
		const sequence = this.store.nextSequence(tenantId, "order");
		const order: B2bOrder = {
			id: randomUUID(),
			tenantId: quotation.tenantId,
			number: `SO-${String(sequence).padStart(4, "0")}`,
			quotationId: quotation.id,
			source: "quotation",
			customerId: quotation.customerId,
			warehouseId: quotation.warehouseId,
			status: "confirmed",
			lines: quotation.lines,
			subtotal: quotation.subtotal,
			vatAmount: quotation.vatAmount,
			total: quotation.total,
			createdAt: Date.now(),
		};
		this.store.insertOrder(order);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `b2b.order-confirmed:${order.id}`,
				type: "b2b.order-confirmed",
				tenantId: order.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					orderId: order.id,
					quotationId: quotation.id,
					customerId: order.customerId,
					warehouseId: order.warehouseId,
					subtotal: order.subtotal,
					vatAmount: order.vatAmount,
					total: order.total,
				},
			});
			this.audit(
				{ ...options, correlationId },
				order.tenantId,
				"b2b.order-confirmed",
				"b2b-order",
				order.id,
				this.orderSnapshot(order),
			);
			void this.deps.outbox?.dispatchPending();
		}
		return order;
	}

	getOrder(tenantId: string, orderId: string): B2bOrder {
		const order = this.store.findOrder(tenantId, orderId);
		if (!order)
			throw new ApiError(
				"B2B_ORDER_NOT_FOUND",
				"B2B order not found",
				404,
			);
		return order;
	}

	listOrders(
		tenantId: string,
		filter: { customerId?: string; status?: B2bOrderStatus } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<B2bOrder> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listOrders(tenantId)
			.filter((order) => {
				if (
					filter.customerId !== undefined &&
					order.customerId !== filter.customerId
				)
					return false;
				if (
					filter.status !== undefined &&
					order.status !== filter.status
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Delivers a confirmed order: the full demand is checked against
	 * the ledger first, then issued line by line through INV
	 * (reference `b2b-order`). No partial deliveries.
	 */
	deliverOrder(
		tenantId: string,
		orderId: string,
		options: CallOptions = {},
	): B2bOrder {
		const order = this.getOrder(tenantId, orderId);
		if (order.status !== "confirmed") {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				`Only a confirmed order can be delivered (current: ${order.status})`,
				409,
			);
		}
		const demand = new Map<string, number>();
		for (const line of order.lines)
			demand.set(line.sku, (demand.get(line.sku) ?? 0) + line.quantity);
		// Validate every line the way issueStock will (available AND
		// not-only-expired-lots) before issuing the first one, so a
		// blocked later line never leaves a half-delivered order.
		for (const [sku, quantity] of demand) {
			this.deps.inventory.assertSellable(
				tenantId,
				order.warehouseId,
				sku,
				quantity,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		for (const [sku, quantity] of demand) {
			this.deps.inventory.issueStock(tenantId, {
				warehouseId: order.warehouseId,
				sku,
				quantity,
				referenceType: "b2b-order",
				referenceId: order.id,
				actorId: options.actorId,
				correlationId,
				emitSideEffects: false,
			});
		}
		const delivered: B2bOrder = {
			...order,
			status: "delivered",
			deliveredAt: Date.now(),
		};
		this.store.updateOrder(delivered);
		this.audit(
			{ ...options, correlationId },
			order.tenantId,
			"b2b.order-delivered",
			"b2b-order",
			order.id,
			this.orderSnapshot(delivered),
			this.orderSnapshot(order),
		);
		return delivered;
	}

	// ── Invoices ────────────────────────────────────────────────────────

	/**
	 * Issues the credit invoice for a delivered order. Revenue is posted
	 * through accounting's sales-revenue helper with payment method
	 * 'credit' (counterpart account 131), the FIN receivable is created
	 * directly (idempotent by source), and `b2b.invoice-issued` is
	 * emitted for any other consumer. Re-issuing returns the existing
	 * invoice unchanged.
	 */
	issueInvoice(
		tenantId: string,
		orderId: string,
		input: { dueDays?: number } = {},
		options: CallOptions = {},
	): B2bInvoice {
		const order = this.getOrder(tenantId, orderId);
		if (order.invoiceId) {
			const existing = this.store.findInvoice(tenantId, order.invoiceId);
			if (existing) return existing;
		}
		if (order.status !== "delivered") {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				`Only a delivered order can be invoiced (current: ${order.status})`,
				409,
			);
		}
		const dueDays =
			input.dueDays ??
			this.store.findCreditTerms(tenantId, order.customerId)
				?.paymentTermDays ??
			getNumberSetting(tenantId, "b2b.paymentDueDays", DEFAULT_DUE_DAYS);
		if (!Number.isInteger(dueDays) || dueDays < 0) {
			throw new ApiError(
				"INVALID_DUE_DAYS",
				"dueDays must be a non-negative integer",
				400,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const now = Date.now();
		const sequence = this.store.nextSequence(tenantId, "invoice");
		const invoice: B2bInvoice = {
			id: randomUUID(),
			tenantId: order.tenantId,
			number: `INV-${String(sequence).padStart(4, "0")}`,
			orderId: order.id,
			customerId: order.customerId,
			status: "issued",
			subtotal: order.subtotal,
			vatAmount: order.vatAmount,
			total: order.total,
			dueDate: now + dueDays * DAY_MS,
			issuedAt: now,
		};
		this.store.insertInvoice(invoice);

		this.deps.accounting.postSalesRevenue(
			tenantId,
			{
				orderId: invoice.id,
				paymentMethod: "credit",
				goodsAmount: invoice.subtotal,
				vatAmount: invoice.vatAmount,
			},
			{ actorId: options.actorId, correlationId, emitSideEffects: false },
		);
		const document = this.deps.finance.createReceivable(
			tenantId,
			{
				sourceType: "b2b-invoice",
				sourceId: invoice.id,
				counterpartyId: invoice.customerId,
				issueDate: now,
				dueDate: invoice.dueDate,
				subtotal: invoice.subtotal,
				vatAmount: invoice.vatAmount,
			},
			{ actorId: options.actorId, correlationId, emitSideEffects: false },
		);
		const withDocument: B2bInvoice = {
			...invoice,
			financeDocumentId: document.id,
		};
		this.store.updateInvoice(withDocument);
		const invoicedOrder: B2bOrder = {
			...order,
			status: "invoiced",
			invoiceId: invoice.id,
			financeDocumentId: document.id,
			invoicedAt: now,
		};
		this.store.updateOrder(invoicedOrder);

		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `b2b.invoice-issued:${invoice.id}`,
				type: "b2b.invoice-issued",
				tenantId: invoice.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					invoiceId: invoice.id,
					orderId: order.id,
					customerId: invoice.customerId,
					dueDate: invoice.dueDate,
					subtotal: invoice.subtotal,
					vatAmount: invoice.vatAmount,
					total: invoice.total,
				},
			});
			this.audit(
				{ ...options, correlationId },
				invoice.tenantId,
				"b2b.invoice-issued",
				"b2b-invoice",
				invoice.id,
				this.invoiceSnapshot(withDocument),
			);
			this.audit(
				{ ...options, correlationId },
				order.tenantId,
				"b2b.order-invoiced",
				"b2b-order",
				order.id,
				this.orderSnapshot(invoicedOrder),
				this.orderSnapshot(order),
			);
			void this.deps.outbox?.dispatchPending();
		}
		return withDocument;
	}

	getInvoice(tenantId: string, invoiceId: string): B2bInvoice {
		const invoice = this.store.findInvoice(tenantId, invoiceId);
		if (!invoice)
			throw new ApiError(
				"B2B_INVOICE_NOT_FOUND",
				"B2B invoice not found",
				404,
			);
		return invoice;
	}

	listInvoices(
		tenantId: string,
		filter: {
			customerId?: string;
			status?: B2bInvoiceStatus;
			orderId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<B2bInvoice> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listInvoices(tenantId)
			.filter((invoice) => {
				if (
					filter.customerId !== undefined &&
					invoice.customerId !== filter.customerId
				)
					return false;
				if (
					filter.status !== undefined &&
					invoice.status !== filter.status
				)
					return false;
				if (
					filter.orderId !== undefined &&
					invoice.orderId !== filter.orderId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.issuedAt - a.issuedAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── SAL-UP26: interactive quotation approval / signature seam ─────

	/**
	 * Records the customer's own online decision on a sent quotation.
	 * Approval accepts the quotation — unless a digital signature is
	 * required, in which case the quotation stays "sent" with
	 * signature.status "awaiting-provider" (no provider is integrated
	 * yet, so nothing here fabricates signing evidence) and cannot
	 * become an order until a provider callback completes signing.
	 * Rejection is terminal for this quotation.
	 */
	recordCustomerDecision(
		tenantId: string,
		quotationId: string,
		input: {
			decision: "approved" | "rejected";
			decidedBy: string;
			comment?: string;
			requireSignature?: boolean;
		},
		options: CallOptions = {},
	): Quotation {
		const quotation = this.getQuotation(tenantId, quotationId);
		if (quotation.status !== "sent") {
			throw new ApiError(
				"INVALID_QUOTATION_STATUS",
				`Only a sent quotation can be decided by the customer (current: ${quotation.status})`,
				409,
			);
		}
		const decision = assertEnum(input.decision, "decision", [
			"approved",
			"rejected",
		] as const);
		const decidedBy = assertString(input.decidedBy, "decidedBy", {
			maxLength: 200,
		});
		const now = Date.now();
		if (now > quotation.validUntil) {
			const expired: Quotation = {
				...quotation,
				status: "expired",
				updatedAt: now,
			};
			this.store.updateQuotation(expired);
			this.audit(
				{ ...options, actorId: options.actorId ?? decidedBy },
				quotation.tenantId,
				"b2b.quotation-expired",
				"b2b-quotation",
				quotation.id,
				this.quotationSnapshot(expired),
				this.quotationSnapshot(quotation),
			);
			throw new ApiError(
				"QUOTATION_EXPIRED",
				"Quotation validity has passed; it can no longer be decided",
				409,
			);
		}
		const customerDecision = {
			decision,
			decidedBy,
			comment: input.comment?.trim() || undefined,
			decidedAt: now,
		};
		let updated: Quotation;
		if (decision === "rejected") {
			updated = {
				...quotation,
				status: "rejected",
				rejectedAt: now,
				customerDecision,
				updatedAt: now,
			};
		} else if (input.requireSignature) {
			updated = {
				...quotation,
				customerDecision,
				signature: {
					status: "awaiting-provider",
					provider: null,
					requestedAt: now,
				},
				updatedAt: now,
			};
		} else {
			updated = {
				...quotation,
				status: "accepted",
				acceptedAt: now,
				customerDecision,
				signature: quotation.signature ?? {
					status: "not-requested",
					provider: null,
				},
				updatedAt: now,
			};
		}
		this.store.updateQuotation(updated);
		this.audit(
			{ ...options, actorId: options.actorId ?? decidedBy },
			quotation.tenantId,
			`b2b.quotation-customer-${decision}`,
			"b2b-quotation",
			quotation.id,
			this.quotationSnapshot(updated),
			this.quotationSnapshot(quotation),
		);
		return updated;
	}

	/**
	 * Requests a digital signature on a sent quotation. SEAM: no
	 * signing provider is contracted yet, so this only records the
	 * explicit "awaiting-provider" state — provider stays null and no
	 * signedAt/evidenceRef is ever set here.
	 */
	requestQuotationSignature(
		tenantId: string,
		quotationId: string,
		options: CallOptions = {},
	): Quotation {
		const quotation = this.getQuotation(tenantId, quotationId);
		if (quotation.status !== "sent") {
			throw new ApiError(
				"INVALID_QUOTATION_STATUS",
				`Only a sent quotation can be sent for signing (current: ${quotation.status})`,
				409,
			);
		}
		if (quotation.signature?.status === "awaiting-provider") {
			return quotation;
		}
		const updated: Quotation = {
			...quotation,
			signature: {
				status: "awaiting-provider",
				provider: null,
				requestedAt: Date.now(),
			},
			updatedAt: Date.now(),
		};
		this.store.updateQuotation(updated);
		this.audit(
			options,
			quotation.tenantId,
			"b2b.quotation-signature-requested",
			"b2b-quotation",
			quotation.id,
			this.quotationSnapshot(updated),
			this.quotationSnapshot(quotation),
		);
		return updated;
	}

	// ── SAL-UP26: customer credit terms ────────────────────────────────

	setCreditTerms(
		tenantId: string,
		customerId: string,
		input: {
			creditLimit: number;
			paymentTermDays?: number;
			status?: "active" | "suspended";
			note?: string;
		},
		options: CallOptions = {},
	): CustomerCreditTerms {
		const customer = this.deps.crm.resolveCustomer(tenantId, customerId);
		const creditLimit = assertNumber(input.creditLimit, "creditLimit", {
			min: 0,
			integer: true,
		});
		const paymentTermDays =
			input.paymentTermDays === undefined
				? getNumberSetting(tenantId, "b2b.paymentDueDays", DEFAULT_DUE_DAYS)
				: assertNumber(input.paymentTermDays, "paymentTermDays", {
						min: 0,
						max: 365,
						integer: true,
					});
		const existing = this.store.findCreditTerms(tenantId, customer.id);
		const now = Date.now();
		const terms: CustomerCreditTerms = {
			id: existing?.id ?? randomUUID(),
			tenantId: customer.tenantId,
			customerId: customer.id,
			creditLimit,
			paymentTermDays,
			status:
				input.status === undefined
					? (existing?.status ?? "active")
					: assertEnum(input.status, "status", [
							"active",
							"suspended",
						] as const),
			note: input.note?.trim() || existing?.note,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		};
		this.store.upsertCreditTerms(terms);
		this.audit(
			options,
			terms.tenantId,
			"b2b.credit-terms-set",
			"b2b-credit-terms",
			terms.id,
			this.creditTermsSnapshot(terms),
			existing ? this.creditTermsSnapshot(existing) : undefined,
		);
		return terms;
	}

	/**
	 * Live credit picture: unpaid invoices (FIN outstanding when the
	 * receivable exists, else the invoice total) plus confirmed /
	 * delivered orders not yet invoiced. No terms = not governed.
	 */
	getCreditSummary(
		tenantId: string,
		customerId: string,
	): CustomerCreditSummary {
		const customer = this.deps.crm.resolveCustomer(tenantId, customerId);
		const terms = this.store.findCreditTerms(tenantId, customer.id) ?? null;
		let invoiceOutstanding = 0;
		for (const invoice of this.store.listInvoices(tenantId)) {
			if (invoice.customerId !== customer.id || invoice.status === "paid")
				continue;
			let outstanding = invoice.total;
			if (invoice.financeDocumentId) {
				try {
					outstanding = Math.max(
						0,
						outstandingOf(
							this.deps.finance.getDocument(
								tenantId,
								invoice.financeDocumentId,
							),
						),
					);
				} catch {
					// FIN document unreadable: fall back to invoice total.
				}
			}
			invoiceOutstanding += outstanding;
		}
		const openOrderTotal = this.store
			.listOrders(tenantId)
			.filter(
				(order) =>
					order.customerId === customer.id &&
					(order.status === "confirmed" ||
						order.status === "delivered"),
			)
			.reduce((sum, order) => sum + order.total, 0);
		const exposure = invoiceOutstanding + openOrderTotal;
		return {
			customerId: customer.id,
			terms,
			creditLimit: terms?.creditLimit ?? null,
			invoiceOutstanding,
			openOrderTotal,
			exposure,
			availableCredit: terms ? terms.creditLimit - exposure : null,
			overLimit: terms ? exposure > terms.creditLimit : false,
		};
	}

	/** Throws when a new commitment would breach the customer's terms. */
	private assertCreditAllows(
		tenantId: string,
		customerId: string,
		additionalAmount: number,
	): void {
		const summary = this.getCreditSummary(tenantId, customerId);
		if (!summary.terms) return;
		if (summary.terms.status === "suspended") {
			throw new ApiError(
				"CREDIT_SUSPENDED",
				"Credit is suspended for this customer",
				409,
				{ customerId },
			);
		}
		if (summary.exposure + additionalAmount > summary.terms.creditLimit) {
			throw new ApiError(
				"CREDIT_LIMIT_EXCEEDED",
				"Order would exceed the customer's credit limit",
				409,
				{
					customerId,
					creditLimit: summary.terms.creditLimit,
					exposure: summary.exposure,
					availableCredit: summary.availableCredit,
					requested: additionalAmount,
				},
			);
		}
	}

	// ── SAL-UP26: dealer portal self-ordering ──────────────────────────

	/** Resolved catalog for one dealer: one row per priced SKU. */
	getDealerCatalog(
		tenantId: string,
		customerId: string,
	): DealerCatalogEntry[] {
		const customer = this.deps.crm.resolveCustomer(tenantId, customerId);
		const skus = [
			...new Set(
				this.store.listPriceList(tenantId).map((entry) => entry.sku),
			),
		].sort();
		return skus
			.map((sku) => this.resolvePrice(tenantId, customer, sku))
			.filter(
				(entry): entry is DealerCatalogEntry => entry !== undefined,
			);
	}

	/**
	 * Dealer self-order: prices always come from the price list
	 * (customer > segment > default) — an explicit unitPrice from the
	 * portal is refused so a dealer can never name their own price.
	 * Credit terms are enforced, and `clientOrderId` makes retries
	 * idempotent per customer.
	 */
	createDealerOrder(
		tenantId: string,
		input: {
			customerId: string;
			warehouseId: string;
			lines: QuotationLineInput[];
			clientOrderId?: string;
		},
		options: CallOptions = {},
	): B2bOrder {
		const customer = this.deps.crm.resolveCustomer(
			tenantId,
			input.customerId,
		);
		const clientOrderId = input.clientOrderId?.trim() || undefined;
		if (clientOrderId) {
			const existing = this.store.findOrderByClientOrderId(
				tenantId,
				customer.id,
				clientOrderId,
			);
			if (existing) return existing;
		}
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_ORDER",
				"A dealer order needs at least one line",
				400,
			);
		}
		const lines = input.lines.map((line) => {
			if (line.unitPrice !== undefined) {
				throw new ApiError(
					"PRICE_NOT_ALLOWED",
					"Dealer orders are priced from the price list; unitPrice must not be supplied",
					400,
				);
			}
			const sku = normalizeSku(line.sku);
			const quantity = assertNumber(line.quantity, "quantity", {
				min: 1,
				integer: true,
			});
			const resolved = this.resolvePrice(tenantId, customer, sku);
			if (!resolved) {
				throw new ApiError(
					"PRICE_NOT_FOUND",
					`No price for SKU ${sku} for this customer`,
					400,
					{ sku },
				);
			}
			const vatRate = line.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
			if (typeof vatRate !== "number" || vatRate < 0 || vatRate > 1) {
				throw new ApiError(
					"INVALID_VAT_RATE",
					"vatRate must be between 0 and 1",
					400,
				);
			}
			return priceLine(sku, quantity, resolved.unitPrice, vatRate);
		});
		const totals = totalsOf(lines);
		this.assertCreditAllows(tenantId, customer.id, totals.total);
		const correlationId = options.correlationId ?? createCorrelationId();
		const sequence = this.store.nextSequence(tenantId, "order");
		const order: B2bOrder = {
			id: randomUUID(),
			tenantId: customer.tenantId,
			number: `SO-${String(sequence).padStart(4, "0")}`,
			quotationId: "",
			source: "dealer-portal",
			clientOrderId,
			customerId: customer.id,
			warehouseId: input.warehouseId,
			status: "confirmed",
			lines,
			...totals,
			createdAt: Date.now(),
		};
		this.store.insertOrder(order);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `b2b.order-confirmed:${order.id}`,
				type: "b2b.order-confirmed",
				tenantId: order.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					orderId: order.id,
					quotationId: order.quotationId,
					customerId: order.customerId,
					warehouseId: order.warehouseId,
					subtotal: order.subtotal,
					vatAmount: order.vatAmount,
					total: order.total,
				},
			});
			this.audit(
				{ ...options, correlationId },
				order.tenantId,
				"b2b.dealer-order-confirmed",
				"b2b-order",
				order.id,
				this.orderSnapshot(order),
			);
			void this.deps.outbox?.dispatchPending();
		}
		return order;
	}

	// ── Payment status mirroring ────────────────────────────────────────

	/**
	 * fin.payment-received → mirror settlement onto B2B invoices and
	 * orders. Allocations pointing at FIN documents whose source is not
	 * a B2B invoice are ignored; the FIN document itself is re-read so
	 * the mirrored status always reflects the subledger's truth.
	 */
	handlePaymentReceived(
		envelope: DomainEventEnvelope<"fin.payment-received">,
	): void {
		const payload: FinPaymentReceivedPayload = envelope.payload;
		for (const allocation of payload.allocations) {
			let document;
			try {
				document = this.deps.finance.getDocument(
					envelope.tenantId,
					allocation.documentId,
				);
			} catch {
				continue;
			}
			if (document.sourceType !== "b2b-invoice") continue;
			const invoice = this.store.findInvoice(
				envelope.tenantId,
				document.sourceId,
			);
			if (!invoice) continue;
			const status: B2bInvoiceStatus =
				outstandingOf(document) <= 0 ? "paid" : "partially-paid";
			if (invoice.status !== status) {
				const updatedInvoice = { ...invoice, status };
				this.store.updateInvoice(updatedInvoice);
				this.audit(
					{
						actorId: envelope.actorId,
						correlationId: envelope.correlationId,
					},
					invoice.tenantId,
					"b2b.invoice-payment-status",
					"b2b-invoice",
					invoice.id,
					this.invoiceSnapshot(updatedInvoice),
					this.invoiceSnapshot(invoice),
				);
			}
			const order = this.store.findOrder(
				envelope.tenantId,
				invoice.orderId,
			);
			if (
				order &&
				(order.status === "invoiced" ||
					order.status === "partially-paid")
			) {
				const orderStatus: B2bOrderStatus =
					status === "paid" ? "paid" : "partially-paid";
				if (order.status !== orderStatus) {
					const updatedOrder = { ...order, status: orderStatus };
					this.store.updateOrder(updatedOrder);
					this.audit(
						{
							actorId: envelope.actorId,
							correlationId: envelope.correlationId,
						},
						order.tenantId,
						"b2b.order-payment-status",
						"b2b-order",
						order.id,
						this.orderSnapshot(updatedOrder),
						this.orderSnapshot(order),
					);
				}
			}
		}
	}

	// ── Audit allowlist snapshots ─────────────────────────────────────
	// Free-text notes/comments stay out of the trail (presence only).

	private linesSnapshot(lines: B2bLine[]): Record<string, unknown>[] {
		return lines.map((line) => ({
			sku: line.sku,
			quantity: line.quantity,
			unitPrice: line.unitPrice,
			vatRate: line.vatRate,
			total: line.total,
		}));
	}

	private priceEntrySnapshot(entry: PriceListEntry): Record<string, unknown> {
		return {
			segmentId: entry.segmentId,
			customerId: entry.customerId ?? null,
			sku: entry.sku,
			unitPrice: entry.unitPrice,
		};
	}

	private quotationSnapshot(quotation: Quotation): Record<string, unknown> {
		return {
			number: quotation.number,
			customerId: quotation.customerId,
			warehouseId: quotation.warehouseId,
			status: quotation.status,
			subtotal: quotation.subtotal,
			vatAmount: quotation.vatAmount,
			total: quotation.total,
			validUntil: quotation.validUntil,
			lineCount: quotation.lines.length,
			lines: this.linesSnapshot(quotation.lines),
			decision: quotation.customerDecision?.decision ?? null,
			decidedBy: quotation.customerDecision?.decidedBy ?? null,
			hasDecisionComment:
				quotation.customerDecision?.comment !== undefined,
			signatureStatus: quotation.signature?.status ?? null,
		};
	}

	private orderSnapshot(order: B2bOrder): Record<string, unknown> {
		return {
			number: order.number,
			quotationId: order.quotationId || null,
			source: order.source,
			clientOrderId: order.clientOrderId ?? null,
			customerId: order.customerId,
			warehouseId: order.warehouseId,
			status: order.status,
			subtotal: order.subtotal,
			vatAmount: order.vatAmount,
			total: order.total,
			invoiceId: order.invoiceId ?? null,
			lineCount: order.lines.length,
			lines: this.linesSnapshot(order.lines),
		};
	}

	private invoiceSnapshot(invoice: B2bInvoice): Record<string, unknown> {
		return {
			number: invoice.number,
			orderId: invoice.orderId,
			customerId: invoice.customerId,
			status: invoice.status,
			subtotal: invoice.subtotal,
			vatAmount: invoice.vatAmount,
			total: invoice.total,
			dueDate: invoice.dueDate,
			financeDocumentId: invoice.financeDocumentId ?? null,
		};
	}

	private creditTermsSnapshot(
		terms: CustomerCreditTerms,
	): Record<string, unknown> {
		return {
			customerId: terms.customerId,
			creditLimit: terms.creditLimit,
			paymentTermDays: terms.paymentTermDays,
			status: terms.status,
			hasNote: terms.note !== undefined,
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "b2b-sales",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
