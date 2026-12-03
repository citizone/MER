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
import { FinanceReceivablesService } from "../../finance-receivables/public";
import {
    MockEInvoiceProviderAdapter,
    type EInvoice,
    type EInvoiceProviderAdapter,
    type EInvoiceSourceType,
    type PaymentMethodKind,
    type PaymentTransaction,
    type ProviderConfig,
    type ProviderKind,
    type ProviderStatementLine,
    type ReconciliationReport,
} from "../domain/integrations-invoicing";
import type { IntegrationsInvoicingStore } from "./integrations-invoicing-store";

export interface IntegrationsInvoicingServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    fin?: FinanceReceivablesService;
    einvoiceAdapter?: EInvoiceProviderAdapter;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

const DEFAULT_EINVOICE_PROVIDER = "mock-einvoice";
const DEFAULT_SERIES = "1C26TAA";

function assertMoney(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be a non-negative integer amount (VND)`,
            400,
        );
    }
    return value;
}

function assertPositiveMoney(value: unknown, field: string): number {
    const amount = assertMoney(value, field);
    if (amount === 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be greater than zero`,
            400,
        );
    }
    return amount;
}

/**
 * Integrations & invoicing application service (INT) — GAP-14.
 *
 * Two provider boundaries live here. Payments: every gateway
 * transaction is recorded once, keyed by (provider, providerReference),
 * so duplicate callbacks and client retries collapse onto one record;
 * success is an event the rest of the ERP can trust, and provider
 * statements reconcile against the ledger without side effects.
 * E-invoices: a draft is created from the source document (totals are
 * pulled from finance-receivables when the source is a finance
 * document, so the invoice can never disagree with the receivable),
 * issuance goes through the adapter and allocates the tenant's next
 * invoice number, and cancel/replace follow the usual tax-document
 * lifecycle. One live e-invoice exists per source document.
 */
export class IntegrationsInvoicingService {
    private readonly einvoiceAdapter: EInvoiceProviderAdapter;

    constructor(
        private readonly store: IntegrationsInvoicingStore,
        private readonly deps: IntegrationsInvoicingServiceDeps = {},
    ) {
        this.einvoiceAdapter =
            deps.einvoiceAdapter ?? new MockEInvoiceProviderAdapter();
    }

    // ── Provider configuration ──────────────────────────────────────────

    createProvider(
        tenantId: string,
        input: {
            kind: ProviderKind;
            provider: string;
            displayName: string;
            settings?: Record<string, unknown>;
        },
        options: CallOptions = {},
    ): ProviderConfig {
        const providerKey = assertNonEmptyString(input.provider, "provider");
        const duplicate = this.store
            .listProviders(tenantId)
            .find(
                (entry) =>
                    entry.kind === input.kind && entry.provider === providerKey,
            );
        if (duplicate) {
            throw new ApiError(
                "PROVIDER_ALREADY_CONFIGURED",
                `Provider ${providerKey} (${input.kind}) is already configured`,
                409,
                { provider: providerKey, kind: input.kind },
            );
        }
        const now = Date.now();
        const provider: ProviderConfig = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            kind: input.kind,
            provider: providerKey,
            displayName: assertNonEmptyString(input.displayName, "displayName"),
            settings: input.settings ?? {},
            active: true,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertProvider(provider);
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.provider-created",
            provider.id,
            { provider: providerKey, kind: input.kind },
        );
        return provider;
    }

    listProviders(
        tenantId: string,
        filter: { kind?: ProviderKind } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<ProviderConfig> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listProviders(tenantId)
            .filter(
                (provider) =>
                    filter.kind === undefined || provider.kind === filter.kind,
            )
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    updateProvider(
        tenantId: string,
        providerId: string,
        patch: {
            displayName?: string;
            settings?: Record<string, unknown>;
            active?: boolean;
        },
        options: CallOptions = {},
    ): ProviderConfig {
        const provider = this.store.findProvider(tenantId, providerId);
        if (!provider) {
            throw new ApiError(
                "PROVIDER_NOT_FOUND",
                "Provider configuration not found",
                404,
            );
        }
        const updated: ProviderConfig = {
            ...provider,
            displayName:
                patch.displayName !== undefined
                    ? assertNonEmptyString(patch.displayName, "displayName")
                    : provider.displayName,
            settings: patch.settings ?? provider.settings,
            active: patch.active ?? provider.active,
            updatedAt: Date.now(),
        };
        this.store.updateProvider(updated);
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.provider-updated",
            updated.id,
            {},
        );
        return updated;
    }

    // ── Payment transactions ────────────────────────────────────────────

    /**
     * Records a gateway transaction. Idempotent by
     * (provider, providerReference): a repeated callback returns the
     * stored transaction untouched.
     */
    createPayment(
        tenantId: string,
        input: {
            provider: string;
            method: PaymentMethodKind;
            amount: number;
            providerReference: string;
            referenceType?: string;
            referenceId?: string;
        },
        options: CallOptions = {},
    ): PaymentTransaction {
        const provider = assertNonEmptyString(input.provider, "provider");
        const providerReference = assertNonEmptyString(
            input.providerReference,
            "providerReference",
        );
        const existing = this.store.findTransactionByReference(
            tenantId,
            provider,
            providerReference,
        );
        if (existing) return existing;
        const now = Date.now();
        const sequence = this.store.nextTransactionSequence(tenantId);
        const transaction: PaymentTransaction = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            number: `PT-${String(sequence).padStart(4, "0")}`,
            provider,
            method: input.method,
            amount: assertPositiveMoney(input.amount, "amount"),
            providerReference,
            referenceType: input.referenceType,
            referenceId: input.referenceId,
            status: "pending",
            refundedAmount: 0,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertTransaction(transaction);
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.payment-created",
            transaction.id,
            {
                provider,
                providerReference,
                amount: transaction.amount,
            },
        );
        return transaction;
    }

    listPayments(
        tenantId: string,
        filter: {
            provider?: string;
            status?: PaymentTransaction["status"];
            referenceId?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PaymentTransaction> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listTransactions(tenantId)
            .filter((transaction) => {
                if (
                    filter.provider !== undefined &&
                    transaction.provider !== filter.provider
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    transaction.status !== filter.status
                )
                    return false;
                if (
                    filter.referenceId !== undefined &&
                    transaction.referenceId !== filter.referenceId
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

    getPayment(tenantId: string, transactionId: string): PaymentTransaction {
        const transaction = this.store.findTransaction(tenantId, transactionId);
        if (!transaction) {
            throw new ApiError(
                "PAYMENT_NOT_FOUND",
                "Payment transaction not found",
                404,
            );
        }
        return transaction;
    }

    /** Marks a transaction succeeded; repeats are no-ops (one event). */
    markPaymentSucceeded(
        tenantId: string,
        transactionId: string,
        options: CallOptions = {},
    ): PaymentTransaction {
        const transaction = this.getPayment(tenantId, transactionId);
        if (transaction.status === "succeeded") return transaction;
        if (transaction.status !== "pending") {
            throw new ApiError(
                "PAYMENT_NOT_SETTLEABLE",
                `Payment in status ${transaction.status} cannot succeed`,
                409,
                { transactionId, status: transaction.status },
            );
        }
        const updated: PaymentTransaction = {
            ...transaction,
            status: "succeeded",
            settledAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateTransaction(updated);
        const correlationId = options.correlationId ?? createCorrelationId();
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.payment-succeeded",
            updated.id,
            { amount: updated.amount },
        );
        if (options.emitSideEffects !== false) {
            this.deps.outbox?.append({
                eventId: `int.payment-succeeded:${updated.id}`,
                type: "int.payment-succeeded",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    transactionId: updated.id,
                    provider: updated.provider,
                    method: updated.method,
                    amount: updated.amount,
                    referenceType: updated.referenceType,
                    referenceId: updated.referenceId,
                },
            });
        }
        return updated;
    }

    markPaymentFailed(
        tenantId: string,
        transactionId: string,
        input: { reason: string },
        options: CallOptions = {},
    ): PaymentTransaction {
        const transaction = this.getPayment(tenantId, transactionId);
        if (transaction.status === "failed") return transaction;
        if (transaction.status !== "pending") {
            throw new ApiError(
                "PAYMENT_NOT_SETTLEABLE",
                `Payment in status ${transaction.status} cannot fail`,
                409,
                { transactionId, status: transaction.status },
            );
        }
        const updated: PaymentTransaction = {
            ...transaction,
            status: "failed",
            failureReason: assertNonEmptyString(input.reason, "reason"),
            updatedAt: Date.now(),
        };
        this.store.updateTransaction(updated);
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.payment-failed",
            updated.id,
            { reason: updated.failureReason },
        );
        return updated;
    }

    /** Refunds against a succeeded payment, partially or in full. */
    refundPayment(
        tenantId: string,
        transactionId: string,
        input: { amount: number },
        options: CallOptions = {},
    ): PaymentTransaction {
        const transaction = this.getPayment(tenantId, transactionId);
        if (
            transaction.status !== "succeeded" &&
            transaction.status !== "refunded"
        ) {
            throw new ApiError(
                "PAYMENT_NOT_REFUNDABLE",
                `Payment in status ${transaction.status} cannot be refunded`,
                409,
                { transactionId, status: transaction.status },
            );
        }
        const amount = assertPositiveMoney(input.amount, "amount");
        const refundedAmount = transaction.refundedAmount + amount;
        if (refundedAmount > transaction.amount) {
            throw new ApiError(
                "REFUND_EXCEEDS_AMOUNT",
                "Cumulative refunds cannot exceed the payment amount",
                409,
                { transactionId, amount: transaction.amount },
            );
        }
        const updated: PaymentTransaction = {
            ...transaction,
            refundedAmount,
            status:
                refundedAmount === transaction.amount
                    ? "refunded"
                    : transaction.status,
            updatedAt: Date.now(),
        };
        this.store.updateTransaction(updated);
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.payment-refunded",
            updated.id,
            { amount, refundedAmount },
        );
        return updated;
    }

    /**
     * Compares a provider statement with the module's ledger for that
     * provider. Pure read: nothing is created or settled here, the
     * report is the work product an accountant acts on.
     */
    reconcileProvider(
        tenantId: string,
        provider: string,
        lines: ProviderStatementLine[],
    ): ReconciliationReport {
        const providerKey = assertNonEmptyString(provider, "provider");
        const system = this.store
            .listTransactions(tenantId)
            .filter((transaction) => transaction.provider === providerKey);
        const byReference = new Map(
            system.map((transaction) => [
                transaction.providerReference,
                transaction,
            ]),
        );
        const report: ReconciliationReport = {
            provider: providerKey,
            matched: 0,
            missingInSystem: [],
            missingAtProvider: [],
            amountMismatches: [],
        };
        const seen = new Set<string>();
        for (const line of lines) {
            seen.add(line.providerReference);
            const transaction = byReference.get(line.providerReference);
            if (!transaction) {
                report.missingInSystem.push(line.providerReference);
                continue;
            }
            if (transaction.amount !== line.amount) {
                report.amountMismatches.push({
                    providerReference: line.providerReference,
                    systemAmount: transaction.amount,
                    providerAmount: line.amount,
                });
                continue;
            }
            report.matched += 1;
        }
        for (const transaction of system) {
            if (
                transaction.status === "succeeded" &&
                !seen.has(transaction.providerReference)
            ) {
                report.missingAtProvider.push(transaction.providerReference);
            }
        }
        return report;
    }

    // ── Electronic invoices ─────────────────────────────────────────────

    /**
     * Drafts an e-invoice from its source document. One live e-invoice
     * exists per source: re-drafting the same source returns it. When
     * the source is a finance document and finance-receivables is
     * wired, totals are taken from that document so the tax invoice
     * cannot disagree with the receivable.
     */
    createEInvoiceDraft(
        tenantId: string,
        input: {
            sourceType: EInvoiceSourceType;
            sourceId: string;
            buyerName?: string;
            buyerTaxCode?: string;
            subtotal?: number;
            vatAmount?: number;
            provider?: string;
            series?: string;
        },
        options: CallOptions = {},
    ): EInvoice {
        const sourceId = assertNonEmptyString(input.sourceId, "sourceId");
        const existing = this.store.findEInvoiceBySource(
            tenantId,
            input.sourceType,
            sourceId,
        );
        if (existing) return existing;
        let subtotal = input.subtotal;
        let vatAmount = input.vatAmount;
        if (input.sourceType === "finance-document" && this.deps.fin) {
            const document = this.deps.fin.getDocument(tenantId, sourceId);
            subtotal = document.subtotal;
            vatAmount = document.vatAmount;
        }
        if (subtotal === undefined || vatAmount === undefined) {
            throw new ApiError(
                "EINVOICE_TOTALS_REQUIRED",
                "subtotal and vatAmount are required when the source totals cannot be resolved",
                400,
            );
        }
        assertMoney(subtotal, "subtotal");
        assertMoney(vatAmount, "vatAmount");
        const now = Date.now();
        const invoice: EInvoice = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            series: input.series ?? DEFAULT_SERIES,
            sourceType: input.sourceType,
            sourceId,
            buyerName: input.buyerName,
            buyerTaxCode: input.buyerTaxCode,
            subtotal,
            vatAmount,
            total: subtotal + vatAmount,
            status: "draft",
            provider: input.provider ?? DEFAULT_EINVOICE_PROVIDER,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertEInvoice(invoice);
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.einvoice-drafted",
            invoice.id,
            { sourceType: input.sourceType, sourceId, total: invoice.total },
        );
        return invoice;
    }

    listEInvoices(
        tenantId: string,
        filter: { status?: EInvoice["status"]; sourceId?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<EInvoice> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listEInvoices(tenantId)
            .filter((invoice) => {
                if (
                    filter.status !== undefined &&
                    invoice.status !== filter.status
                )
                    return false;
                if (
                    filter.sourceId !== undefined &&
                    invoice.sourceId !== filter.sourceId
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

    getEInvoice(tenantId: string, einvoiceId: string): EInvoice {
        const invoice = this.store.findEInvoice(tenantId, einvoiceId);
        if (!invoice) {
            throw new ApiError(
                "EINVOICE_NOT_FOUND",
                "Electronic invoice not found",
                404,
            );
        }
        return invoice;
    }

    getEInvoiceByNumber(tenantId: string, invoiceNumber: string): EInvoice {
        const invoice = this.store.findEInvoiceByNumber(
            tenantId,
            invoiceNumber,
        );
        if (!invoice) {
            throw new ApiError(
                "EINVOICE_NOT_FOUND",
                "Electronic invoice not found",
                404,
                { invoiceNumber },
            );
        }
        return invoice;
    }

    /**
     * Issues a draft through the provider adapter: the tenant's next
     * invoice number is allocated and the provider's own id recorded.
     * Issuing an already-issued invoice returns it untouched, so the
     * number sequence never burns a number on a retry.
     */
    issueEInvoice(
        tenantId: string,
        einvoiceId: string,
        options: CallOptions = {},
    ): EInvoice {
        const invoice = this.getEInvoice(tenantId, einvoiceId);
        if (invoice.status === "issued") return invoice;
        if (invoice.status !== "draft") {
            throw new ApiError(
                "EINVOICE_NOT_ISSUABLE",
                `E-invoice in status ${invoice.status} cannot be issued`,
                409,
                { einvoiceId, status: invoice.status },
            );
        }
        const sequence = this.store.nextInvoiceSequence(tenantId);
        const invoiceNumber = String(sequence).padStart(7, "0");
        const issued = this.einvoiceAdapter.issue({
            invoiceNumber,
            series: invoice.series,
            total: invoice.total,
        });
        const updated: EInvoice = {
            ...invoice,
            invoiceNumber,
            providerInvoiceId: issued.providerInvoiceId,
            status: "issued",
            issuedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateEInvoice(updated);
        const correlationId = options.correlationId ?? createCorrelationId();
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.einvoice-issued",
            updated.id,
            { invoiceNumber, total: updated.total },
        );
        if (options.emitSideEffects !== false) {
            this.deps.outbox?.append({
                eventId: `int.einvoice-issued:${updated.id}`,
                type: "int.einvoice-issued",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    einvoiceId: updated.id,
                    invoiceNumber,
                    sourceType: updated.sourceType,
                    sourceId: updated.sourceId,
                    total: updated.total,
                },
            });
        }
        return updated;
    }

    cancelEInvoice(
        tenantId: string,
        einvoiceId: string,
        options: CallOptions = {},
    ): EInvoice {
        const invoice = this.getEInvoice(tenantId, einvoiceId);
        if (invoice.status === "cancelled") return invoice;
        if (invoice.status === "replaced") {
            throw new ApiError(
                "EINVOICE_NOT_CANCELLABLE",
                "A replaced e-invoice cannot be cancelled",
                409,
                { einvoiceId },
            );
        }
        const updated: EInvoice = {
            ...invoice,
            status: "cancelled",
            updatedAt: Date.now(),
        };
        this.store.updateEInvoice(updated);
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.einvoice-cancelled",
            updated.id,
            { invoiceNumber: updated.invoiceNumber },
        );
        return updated;
    }

    /**
     * Replaces an issued e-invoice: the original is marked replaced and
     * a fresh draft (same totals, correctable by the caller) takes its
     * place as the source's live invoice.
     */
    replaceEInvoice(
        tenantId: string,
        einvoiceId: string,
        options: CallOptions = {},
    ): EInvoice {
        const invoice = this.getEInvoice(tenantId, einvoiceId);
        if (invoice.status !== "issued") {
            throw new ApiError(
                "EINVOICE_NOT_REPLACEABLE",
                `E-invoice in status ${invoice.status} cannot be replaced`,
                409,
                { einvoiceId, status: invoice.status },
            );
        }
        const now = Date.now();
        const replacement: EInvoice = {
            id: randomUUID(),
            tenantId: invoice.tenantId,
            series: invoice.series,
            sourceType: invoice.sourceType,
            sourceId: invoice.sourceId,
            buyerName: invoice.buyerName,
            buyerTaxCode: invoice.buyerTaxCode,
            subtotal: invoice.subtotal,
            vatAmount: invoice.vatAmount,
            total: invoice.total,
            status: "draft",
            provider: invoice.provider,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertEInvoice(replacement);
        this.store.updateEInvoice({
            ...invoice,
            status: "replaced",
            replacedById: replacement.id,
            updatedAt: now,
        });
        this.audit(
            tenantId,
            options,
            "integrations-invoicing.einvoice-replaced",
            invoice.id,
            { replacementId: replacement.id },
        );
        return replacement;
    }

    // ── Internals ───────────────────────────────────────────────────────

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "integrations-invoicing",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
