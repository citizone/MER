import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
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
const DEFAULT_VAT_RATE = 0.1;
const DEFAULT_VALIDITY_DAYS = 15;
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
    const vatAmount = Math.round(subtotal * vatRate);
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

    /** Sets (or replaces) the price of one SKU for a segment, or the default price. */
    setPriceListEntry(
        tenantId: string,
        input: { segmentId?: string | null; sku: string; unitPrice: number },
    ): PriceListEntry {
        const sku = normalizeSku(input.sku);
        if (!Number.isInteger(input.unitPrice) || input.unitPrice < 0) {
            throw new ApiError(
                "INVALID_AMOUNT",
                "unitPrice must be a non-negative integer amount (VND)",
                400,
            );
        }
        const segmentId = input.segmentId ?? null;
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
                (entry) => entry.segmentId === segmentId && entry.sku === sku,
            );
        const now = Date.now();
        const entry: PriceListEntry = {
            id: existing?.id ?? randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            segmentId,
            sku,
            unitPrice: input.unitPrice,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
        };
        this.store.upsertPriceListEntry(entry);
        return entry;
    }

    listPriceList(
        tenantId: string,
        filter: { segmentId?: string | null; sku?: string } = {},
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

    /** Segment price for the customer's first matching segment, else the default price. */
    resolveUnitPrice(
        tenantId: string,
        customer: Customer,
        sku: string,
    ): number | undefined {
        const normalized = normalizeSku(sku);
        const entries = this.store.listPriceList(tenantId);
        for (const segmentId of customer.segmentIds) {
            const entry = entries.find(
                (row) => row.segmentId === segmentId && row.sku === normalized,
            );
            if (entry) return entry.unitPrice;
        }
        return entries.find(
            (row) => row.segmentId === null && row.sku === normalized,
        )?.unitPrice;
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
            if (!Number.isInteger(unitPrice) || unitPrice < 0) {
                throw new ApiError(
                    "INVALID_AMOUNT",
                    "unitPrice must be a non-negative integer amount (VND)",
                    400,
                );
            }
            const vatRate = line.vatRate ?? DEFAULT_VAT_RATE;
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
                now + (input.validityDays ?? DEFAULT_VALIDITY_DAYS) * DAY_MS,
            createdBy: options.actorId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertQuotation(quotation);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: quotation.tenantId,
                actorId: options.actorId ?? "system",
                action: "b2b.quotation-created",
                objectType: "b2b-quotation",
                objectId: quotation.id,
                correlationId: options.correlationId,
                after: {
                    number: quotation.number,
                    customerId: customer.id,
                    total: quotation.total,
                },
            });
        }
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
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: quotation.tenantId,
                actorId: options.actorId ?? "system",
                action: "b2b.quotation-accepted",
                objectType: "b2b-quotation",
                objectId: quotation.id,
                correlationId: options.correlationId,
                after: { number: quotation.number, total: quotation.total },
            });
        }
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
        const correlationId = options.correlationId ?? createCorrelationId();
        const sequence = this.store.nextSequence(tenantId, "order");
        const order: B2bOrder = {
            id: randomUUID(),
            tenantId: quotation.tenantId,
            number: `SO-${String(sequence).padStart(4, "0")}`,
            quotationId: quotation.id,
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
            this.deps.audit?.append({
                tenantId: order.tenantId,
                actorId: options.actorId ?? "system",
                action: "b2b.order-confirmed",
                objectType: "b2b-order",
                objectId: order.id,
                correlationId,
                after: {
                    number: order.number,
                    quotationId: quotation.id,
                    total: order.total,
                },
            });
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
        for (const [sku, quantity] of demand) {
            const balance = this.deps.inventory.getBalance(
                tenantId,
                order.warehouseId,
                sku,
            );
            if (balance.available < quantity) {
                throw new ApiError(
                    "INSUFFICIENT_STOCK",
                    `Available stock is insufficient for SKU ${sku}`,
                    409,
                    {
                        sku,
                        warehouseId: order.warehouseId,
                        available: balance.available,
                        requested: quantity,
                    },
                );
            }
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
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: order.tenantId,
                actorId: options.actorId ?? "system",
                action: "b2b.order-delivered",
                objectType: "b2b-order",
                objectId: order.id,
                correlationId,
                after: { number: order.number },
            });
        }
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
        const dueDays = input.dueDays ?? DEFAULT_DUE_DAYS;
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
        this.store.updateOrder({
            ...order,
            status: "invoiced",
            invoiceId: invoice.id,
            financeDocumentId: document.id,
            invoicedAt: now,
        });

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
                    dueDate: new Date(invoice.dueDate).toISOString(),
                    subtotal: invoice.subtotal,
                    vatAmount: invoice.vatAmount,
                    total: invoice.total,
                },
            });
            this.deps.audit?.append({
                tenantId: invoice.tenantId,
                actorId: options.actorId ?? "system",
                action: "b2b.invoice-issued",
                objectType: "b2b-invoice",
                objectId: invoice.id,
                correlationId,
                after: {
                    number: invoice.number,
                    orderId: order.id,
                    total: invoice.total,
                    dueDate: invoice.dueDate,
                },
            });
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
                this.store.updateInvoice({ ...invoice, status });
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
                    this.store.updateOrder({ ...order, status: orderStatus });
                }
            }
        }
    }
}
