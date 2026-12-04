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
    B2bInvoiceIssuedPayload,
    DomainEventEnvelope,
} from "@mer/backend-platform/src/events/event-registry";
import { AccountingService } from "../../accounting/public";
import {
    AGING_BUCKETS,
    bucketFor,
    outstandingOf,
} from "../domain/finance-receivables";
import type {
    AgingBucket,
    BankStatementLine,
    FinanceDirection,
    FinanceDocument,
    FinanceDocumentStatus,
    FinancePayment,
    InstallmentContract,
    InstallmentContractStatus,
    InstallmentPeriod,
    InstallmentSource,
    PaymentAllocation,
    PaymentDirection,
    PaymentMethod,
} from "../domain/finance-receivables";
import type { FinanceReceivablesStore } from "./finance-receivables-store";

export interface FinanceReceivablesServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    accounting: AccountingService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

export interface CreateDocumentInput {
    sourceType: string;
    sourceId: string;
    counterpartyId: string;
    issueDate?: number;
    dueDate: number;
    subtotal: number;
    vatAmount: number;
}

export interface CreateInstallmentContractInput {
    source: InstallmentSource;
    provider: string;
    flatFeePercent?: number;
    orderReference: string;
    customerId: string;
    goodsAmount: number;
    downPayment?: number;
    termMonths: number;
    /** Epoch milliseconds of the first period's due date; defaults to
     * one month after creation. */
    firstDueDate?: number;
}

export interface AgingReport {
    asOf: number;
    receivables: Record<AgingBucket, number> & { total: number };
    payables: Record<AgingBucket, number> & { total: number };
    documents: {
        documentId: string;
        direction: FinanceDirection;
        counterpartyId: string;
        dueDate: number;
        outstanding: number;
        bucket: AgingBucket;
    }[];
}

const DAY_MS = 86_400_000;
/** Input VAT account (Vietnamese chart): deductible VAT on purchases. */
const INPUT_VAT_ACCOUNT = "133";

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
    if (amount <= 0)
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be greater than zero`,
            400,
        );
    return amount;
}

function statusFor(document: FinanceDocument): FinanceDocumentStatus {
    if (document.status === "void") return "void";
    if (document.paidAmount <= 0) return "open";
    if (document.paidAmount >= document.total) return "paid";
    return "partially-paid";
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * Finance receivables application service (FIN): the AR/AP subledger.
 *
 * Documents are created from source events — `pur.goods-received`
 * builds a payable (and the purchase journal Dr 156 / Dr 133 / Cr 331),
 * `b2b.invoice-issued` builds a receivable. Payments allocate across
 * documents, never beyond what is owed, and post their own journal
 * (Dr 111/112 – Cr 131 for receipts, Dr 331 – Cr 111/112 for payments
 * out) idempotently by payment id. Aging and a reduced bank
 * reconciliation sit on top of the same records.
 */
export class FinanceReceivablesService {
    constructor(
        private readonly store: FinanceReceivablesStore,
        private readonly deps: FinanceReceivablesServiceDeps,
    ) {}

    /**
     * Subscribes the event handlers that build the subledger from other
     * modules' facts. Registration is idempotent per outbox instance
     * (the POS checkout pattern); handlers are safe to re-deliver
     * because document creation and journals key off the source id.
     */
    registerOutboxHandlers(outbox: OutboxStore): void {
        if (registeredOutboxes.has(outbox)) return;
        registeredOutboxes.add(outbox);
        outbox.subscribe("pur.goods-received", (envelope) => {
            this.handleGoodsReceived(
                envelope as DomainEventEnvelope<"pur.goods-received">,
            );
        });
        outbox.subscribe("b2b.invoice-issued", (envelope) => {
            this.handleInvoiceIssued(
                envelope as DomainEventEnvelope<"b2b.invoice-issued">,
            );
        });
    }

    // ── Documents ───────────────────────────────────────────────────────

    createReceivable(
        tenantId: string,
        input: CreateDocumentInput,
        options: CallOptions = {},
    ): FinanceDocument {
        return this.createDocument(tenantId, "receivable", input, options);
    }

    createPayable(
        tenantId: string,
        input: CreateDocumentInput,
        options: CallOptions = {},
    ): FinanceDocument {
        return this.createDocument(tenantId, "payable", input, options);
    }

    /**
     * Creates a finance document. Idempotent by (sourceType, sourceId):
     * re-delivering the source event returns the existing document.
     */
    private createDocument(
        tenantId: string,
        direction: FinanceDirection,
        input: CreateDocumentInput,
        options: CallOptions,
    ): FinanceDocument {
        const sourceType = assertNonEmptyString(input.sourceType, "sourceType");
        const sourceId = assertNonEmptyString(input.sourceId, "sourceId");
        const existing = this.store.findDocumentBySource(
            tenantId,
            sourceType,
            sourceId,
        );
        if (existing) {
            if (existing.direction !== direction) {
                throw new ApiError(
                    "DOCUMENT_SOURCE_CONFLICT",
                    `Source ${sourceType}/${sourceId} already created a ${existing.direction}`,
                    409,
                );
            }
            return existing;
        }
        const subtotal = assertMoney(input.subtotal, "subtotal");
        const vatAmount = assertMoney(input.vatAmount, "vatAmount");
        if (!Number.isFinite(input.dueDate)) {
            throw new ApiError(
                "INVALID_DUE_DATE",
                "dueDate must be an epoch-millisecond timestamp",
                400,
            );
        }
        const document: FinanceDocument = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            direction,
            sourceType,
            sourceId,
            counterpartyId: assertNonEmptyString(
                input.counterpartyId,
                "counterpartyId",
            ),
            issueDate: input.issueDate ?? Date.now(),
            dueDate: input.dueDate,
            subtotal,
            vatAmount,
            total: subtotal + vatAmount,
            paidAmount: 0,
            status: "open",
            createdAt: Date.now(),
        };
        this.store.insertDocument(document);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: document.tenantId,
                actorId: options.actorId ?? "system",
                action:
                    direction === "receivable"
                        ? "finance.receivable-created"
                        : "finance.payable-created",
                objectType: "finance-document",
                objectId: document.id,
                correlationId: options.correlationId,
                after: {
                    sourceType,
                    sourceId,
                    total: document.total,
                    dueDate: document.dueDate,
                },
            });
        }
        return document;
    }

    getDocument(tenantId: string, documentId: string): FinanceDocument {
        const document = this.store.findDocument(tenantId, documentId);
        if (!document)
            throw new ApiError(
                "FINANCE_DOCUMENT_NOT_FOUND",
                "Finance document not found",
                404,
            );
        return document;
    }

    getDocumentBySource(
        tenantId: string,
        sourceType: string,
        sourceId: string,
    ): FinanceDocument | undefined {
        return this.store.findDocumentBySource(tenantId, sourceType, sourceId);
    }

    listDocuments(
        tenantId: string,
        filter: {
            direction?: FinanceDirection;
            status?: FinanceDocumentStatus;
            counterpartyId?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<FinanceDocument> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listDocuments(tenantId)
            .filter((document) => {
                if (
                    filter.direction !== undefined &&
                    document.direction !== filter.direction
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    document.status !== filter.status
                )
                    return false;
                if (
                    filter.counterpartyId !== undefined &&
                    document.counterpartyId !== filter.counterpartyId
                )
                    return false;
                return true;
            })
            .sort((a, b) => a.dueDate - b.dueDate);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    listReceivables(
        tenantId: string,
        filter: {
            status?: FinanceDocumentStatus;
            counterpartyId?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<FinanceDocument> {
        return this.listDocuments(
            tenantId,
            { ...filter, direction: "receivable" },
            pageInput,
        );
    }

    listPayables(
        tenantId: string,
        filter: {
            status?: FinanceDocumentStatus;
            counterpartyId?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<FinanceDocument> {
        return this.listDocuments(
            tenantId,
            { ...filter, direction: "payable" },
            pageInput,
        );
    }

    // ── Event handlers ──────────────────────────────────────────────────

    /**
     * pur.goods-received → accounts payable + purchase journal.
     * The payable's due date follows the supplier's payment terms from
     * the event payload. Both the document and the journal are keyed by
     * the receipt id, so re-delivery changes nothing.
     */
    handleGoodsReceived(
        envelope: DomainEventEnvelope<"pur.goods-received">,
    ): FinanceDocument {
        const payload = envelope.payload;
        const occurredAt = Date.parse(envelope.occurredAt);
        const document = this.createPayable(
            envelope.tenantId,
            {
                sourceType: "goods-receipt",
                sourceId: payload.receiptId,
                counterpartyId: payload.supplierId,
                issueDate: Number.isFinite(occurredAt)
                    ? occurredAt
                    : Date.now(),
                dueDate:
                    (Number.isFinite(occurredAt) ? occurredAt : Date.now()) +
                    payload.paymentTermDays * DAY_MS,
                subtotal: payload.subtotal,
                vatAmount: payload.vatAmount,
            },
            {
                actorId: envelope.actorId,
                correlationId: envelope.correlationId,
                emitSideEffects: false,
            },
        );
        this.postGoodsReceiptJournal(
            envelope.tenantId,
            {
                receiptId: payload.receiptId,
                subtotal: payload.subtotal,
                vatAmount: payload.vatAmount,
                total: payload.total,
            },
            {
                actorId: envelope.actorId,
                correlationId: envelope.correlationId,
            },
        );
        return document;
    }

    /** b2b.invoice-issued → accounts receivable (due date from the invoice). */
    handleInvoiceIssued(
        envelope: DomainEventEnvelope<"b2b.invoice-issued">,
    ): FinanceDocument {
        const payload: B2bInvoiceIssuedPayload = envelope.payload;
        return this.createReceivable(
            envelope.tenantId,
            {
                sourceType: "b2b-invoice",
                sourceId: payload.invoiceId,
                counterpartyId: payload.customerId,
                issueDate: Date.parse(envelope.occurredAt) || Date.now(),
                dueDate: Date.parse(payload.dueDate),
                subtotal: payload.subtotal,
                vatAmount: payload.vatAmount,
            },
            {
                actorId: envelope.actorId,
                correlationId: envelope.correlationId,
                emitSideEffects: false,
            },
        );
    }

    /**
     * Ensures the tenant's chart carries the input-VAT account 133 using
     * the accounting module's own extension mechanism (createAccount) —
     * the accounting module itself is never modified. Returns false when
     * the account cannot be made available.
     */
    private ensureInputVatAccount(tenantId: string): boolean {
        try {
            this.deps.accounting.getAccount(tenantId, INPUT_VAT_ACCOUNT);
            return true;
        } catch {
            try {
                this.deps.accounting.createAccount(tenantId, {
                    code: INPUT_VAT_ACCOUNT,
                    name: "VAT deductible (input VAT)",
                    type: "asset",
                    normalSide: "debit",
                });
                return true;
            } catch (error) {
                if (
                    error instanceof ApiError &&
                    error.code === "ACCOUNT_CODE_TAKEN"
                )
                    return true;
                return false;
            }
        }
    }

    /**
     * Purchase journal for a goods receipt: Dr 156 goods, Dr 133 input
     * VAT (when the amount is non-zero and the account is available),
     * Cr 331 supplier. When 133 is unavailable the VAT is capitalised
     * into inventory so the entry still balances. Idempotent by receipt
     * id through the accounting module's reference rule.
     */
    postGoodsReceiptJournal(
        tenantId: string,
        input: {
            receiptId: string;
            subtotal: number;
            vatAmount: number;
            total: number;
        },
        options: CallOptions = {},
    ): void {
        const lines: { accountCode: string; debit: number; credit: number }[] =
            [];
        const vatSeparated =
            input.vatAmount > 0 && this.ensureInputVatAccount(tenantId);
        if (vatSeparated) {
            lines.push({
                accountCode: "156",
                debit: input.subtotal,
                credit: 0,
            });
            lines.push({
                accountCode: INPUT_VAT_ACCOUNT,
                debit: input.vatAmount,
                credit: 0,
            });
        } else {
            lines.push({ accountCode: "156", debit: input.total, credit: 0 });
        }
        lines.push({ accountCode: "331", debit: 0, credit: input.total });
        this.deps.accounting.postEntry(
            tenantId,
            {
                memo: `Goods receipt ${input.receiptId}`,
                lines,
                referenceType: "goods-received",
                referenceId: input.receiptId,
            },
            {
                actorId: options.actorId,
                correlationId: options.correlationId,
                emitSideEffects: false,
            },
        );
    }

    // ── Payments ────────────────────────────────────────────────────────

    /**
     * Records a payment and allocates it across finance documents.
     * Allocations must sum exactly to the payment amount and may never
     * exceed a document's outstanding balance — both are validated
     * before anything is written. The cash journal is posted through the
     * accounting module, idempotent by payment id, and the matching
     * fin.payment-received / fin.payment-made event is emitted.
     */
    recordPayment(
        tenantId: string,
        input: {
            direction: PaymentDirection;
            counterpartyId: string;
            method: PaymentMethod;
            amount: number;
            allocations: PaymentAllocation[];
            reference?: string;
        },
        options: CallOptions = {},
    ): FinancePayment {
        const amount = assertPositiveMoney(input.amount, "amount");
        if (input.direction !== "in" && input.direction !== "out") {
            throw new ApiError(
                "INVALID_PAYMENT_DIRECTION",
                "direction must be 'in' or 'out'",
                400,
            );
        }
        if (input.method !== "cash" && input.method !== "bank-transfer") {
            throw new ApiError(
                "INVALID_PAYMENT_METHOD",
                "method must be 'cash' or 'bank-transfer'",
                400,
            );
        }
        if (
            !Array.isArray(input.allocations) ||
            input.allocations.length === 0
        ) {
            throw new ApiError(
                "EMPTY_ALLOCATIONS",
                "A payment must allocate to at least one document",
                400,
            );
        }
        const expectedDirection: FinanceDirection =
            input.direction === "in" ? "receivable" : "payable";
        const documents = input.allocations.map((allocation) => {
            const allocated = assertPositiveMoney(
                allocation.amount,
                "allocation.amount",
            );
            const document = this.getDocument(tenantId, allocation.documentId);
            if (document.direction !== expectedDirection) {
                throw new ApiError(
                    "ALLOCATION_DIRECTION_MISMATCH",
                    `Document ${document.id} is a ${document.direction}`,
                    400,
                );
            }
            if (document.status === "paid" || document.status === "void") {
                throw new ApiError(
                    "DOCUMENT_NOT_PAYABLE",
                    `Document ${document.id} is ${document.status}`,
                    409,
                );
            }
            if (allocated > outstandingOf(document)) {
                throw new ApiError(
                    "ALLOCATION_EXCEEDS_OUTSTANDING",
                    `Allocation exceeds the outstanding balance of document ${document.id}`,
                    409,
                    {
                        documentId: document.id,
                        outstanding: outstandingOf(document),
                        requested: allocated,
                    },
                );
            }
            return { document, amount: allocated };
        });
        const allocatedTotal = documents.reduce(
            (sum, entry) => sum + entry.amount,
            0,
        );
        if (allocatedTotal !== amount) {
            throw new ApiError(
                "PAYMENT_ALLOCATION_MISMATCH",
                "Allocations must sum exactly to the payment amount",
                400,
                {
                    paymentAmount: amount,
                    allocatedTotal,
                },
            );
        }

        const correlationId = options.correlationId ?? createCorrelationId();
        const payment: FinancePayment = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            direction: input.direction,
            counterpartyId: assertNonEmptyString(
                input.counterpartyId,
                "counterpartyId",
            ),
            method: input.method,
            amount,
            allocations: documents.map((entry) => ({
                documentId: entry.document.id,
                amount: entry.amount,
            })),
            reference: input.reference,
            actorId: options.actorId,
            correlationId,
            createdAt: Date.now(),
        };
        this.store.insertPayment(payment);
        for (const entry of documents) {
            const updated: FinanceDocument = {
                ...entry.document,
                paidAmount: entry.document.paidAmount + entry.amount,
            };
            updated.status = statusFor(updated);
            this.store.updateDocument(updated);
        }

        const cashAccount = input.method === "cash" ? "111" : "112";
        const lines =
            input.direction === "in"
                ? [
                      { accountCode: cashAccount, debit: amount, credit: 0 },
                      { accountCode: "131", debit: 0, credit: amount },
                  ]
                : [
                      { accountCode: "331", debit: amount, credit: 0 },
                      { accountCode: cashAccount, debit: 0, credit: amount },
                  ];
        this.deps.accounting.postEntry(
            tenantId,
            {
                memo:
                    input.direction === "in"
                        ? `Customer payment ${payment.id}`
                        : `Supplier payment ${payment.id}`,
                lines,
                referenceType: "fin-payment",
                referenceId: payment.id,
            },
            { actorId: options.actorId, correlationId, emitSideEffects: false },
        );

        if (options.emitSideEffects !== false) {
            const allocations = payment.allocations.map((allocation) => ({
                documentId: allocation.documentId,
                amount: allocation.amount,
            }));
            if (input.direction === "in") {
                this.deps.outbox?.append({
                    eventId: `fin.payment-received:${payment.id}`,
                    type: "fin.payment-received",
                    tenantId: payment.tenantId,
                    correlationId,
                    actorId: options.actorId,
                    payload: {
                        paymentId: payment.id,
                        customerId: payment.counterpartyId,
                        method: input.method,
                        amount,
                        allocations,
                    },
                });
            } else {
                this.deps.outbox?.append({
                    eventId: `fin.payment-made:${payment.id}`,
                    type: "fin.payment-made",
                    tenantId: payment.tenantId,
                    correlationId,
                    actorId: options.actorId,
                    payload: {
                        paymentId: payment.id,
                        supplierId: payment.counterpartyId,
                        method: input.method,
                        amount,
                        allocations,
                    },
                });
            }
            this.deps.audit?.append({
                tenantId: payment.tenantId,
                actorId: options.actorId ?? "system",
                action:
                    input.direction === "in"
                        ? "finance.payment-received"
                        : "finance.payment-made",
                objectType: "finance-payment",
                objectId: payment.id,
                correlationId,
                after: { amount, allocations: payment.allocations },
            });
        }
        return payment;
    }

    getPayment(tenantId: string, paymentId: string): FinancePayment {
        const payment = this.store.findPayment(tenantId, paymentId);
        if (!payment)
            throw new ApiError("PAYMENT_NOT_FOUND", "Payment not found", 404);
        return payment;
    }

    listPayments(
        tenantId: string,
        filter: { direction?: PaymentDirection; counterpartyId?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<FinancePayment> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listPayments(tenantId)
            .filter((payment) => {
                if (
                    filter.direction !== undefined &&
                    payment.direction !== filter.direction
                )
                    return false;
                if (
                    filter.counterpartyId !== undefined &&
                    payment.counterpartyId !== filter.counterpartyId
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

    // ── Aging ───────────────────────────────────────────────────────────

    /** Open-balance aging over both subledgers at a point in time. */
    getAging(tenantId: string, input: { asOf?: number } = {}): AgingReport {
        const asOf = input.asOf ?? Date.now();
        const empty = (): Record<AgingBucket, number> & { total: number } => ({
            current: 0,
            "1-30": 0,
            "31-60": 0,
            "61-90": 0,
            "90+": 0,
            total: 0,
        });
        const receivables = empty();
        const payables = empty();
        const documents: AgingReport["documents"] = [];
        for (const document of this.store.listDocuments(tenantId)) {
            const outstanding = outstandingOf(document);
            if (outstanding <= 0 || document.status === "void") continue;
            const bucket = bucketFor(document.dueDate, asOf);
            const target =
                document.direction === "receivable" ? receivables : payables;
            target[bucket] += outstanding;
            target.total += outstanding;
            documents.push({
                documentId: document.id,
                direction: document.direction,
                counterpartyId: document.counterpartyId,
                dueDate: document.dueDate,
                outstanding,
                bucket,
            });
        }
        documents.sort((a, b) => a.dueDate - b.dueDate);
        return { asOf, receivables, payables, documents };
    }

    // ── Bank reconciliation (reduced) ──────────────────────────────────

    importStatementLines(
        tenantId: string,
        lines: {
            date: number;
            amount: number;
            reference?: string;
            description?: string;
        }[],
    ): BankStatementLine[] {
        if (!Array.isArray(lines) || lines.length === 0) {
            throw new ApiError(
                "EMPTY_STATEMENT",
                "At least one statement line is required",
                400,
            );
        }
        return lines.map((line) => {
            if (!Number.isInteger(line.amount) || line.amount === 0) {
                throw new ApiError(
                    "INVALID_AMOUNT",
                    "Statement line amount must be a non-zero integer (signed VND)",
                    400,
                );
            }
            const record: BankStatementLine = {
                id: randomUUID(),
                tenantId: tenantId.trim().toLowerCase(),
                date: line.date,
                amount: line.amount,
                reference: line.reference,
                description: line.description,
                status: "unmatched",
                createdAt: Date.now(),
            };
            this.store.insertBankLine(record);
            return record;
        });
    }

    listStatementLines(
        tenantId: string,
        filter: { status?: BankStatementLine["status"] } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<BankStatementLine> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listBankLines(tenantId)
            .filter(
                (line) =>
                    filter.status === undefined ||
                    line.status === filter.status,
            )
            .sort((a, b) => a.date - b.date);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getStatementLine(tenantId: string, lineId: string): BankStatementLine {
        const line = this.store.findBankLine(tenantId, lineId);
        if (!line)
            throw new ApiError(
                "STATEMENT_LINE_NOT_FOUND",
                "Bank statement line not found",
                404,
            );
        return line;
    }

    matchStatementLine(
        tenantId: string,
        lineId: string,
        paymentId: string,
    ): BankStatementLine {
        const line = this.getStatementLine(tenantId, lineId);
        if (line.status === "matched") {
            throw new ApiError(
                "STATEMENT_LINE_ALREADY_MATCHED",
                "Statement line is already matched",
                409,
            );
        }
        const payment = this.getPayment(tenantId, paymentId);
        const expectedSign = payment.direction === "in" ? 1 : -1;
        if (
            Math.sign(line.amount) !== expectedSign ||
            Math.abs(line.amount) !== payment.amount
        ) {
            throw new ApiError(
                "STATEMENT_AMOUNT_MISMATCH",
                "Statement line amount does not match the payment",
                400,
            );
        }
        const updated: BankStatementLine = {
            ...line,
            status: "matched",
            matchedPaymentId: payment.id,
        };
        this.store.updateBankLine(updated);
        return updated;
    }

    /**
     * Automatic matching: an unmatched statement line matches the first
     * still-unmatched payment with the same absolute amount and sign
     * whose id — or whose allocated documents' source ids — appear in
     * the line's reference.
     */
    autoMatchStatement(tenantId: string): {
        matched: { lineId: string; paymentId: string }[];
        unmatchedCount: number;
    } {
        const payments = this.store.listPayments(tenantId);
        const usedPaymentIds = new Set(
            this.store
                .listBankLines(tenantId)
                .filter((line) => line.matchedPaymentId)
                .map((line) => line.matchedPaymentId!),
        );
        const matched: { lineId: string; paymentId: string }[] = [];
        for (const line of this.store.listBankLines(tenantId)) {
            if (line.status === "matched") continue;
            const candidate = payments.find((payment) => {
                if (usedPaymentIds.has(payment.id)) return false;
                const expectedSign = payment.direction === "in" ? 1 : -1;
                if (
                    Math.sign(line.amount) !== expectedSign ||
                    Math.abs(line.amount) !== payment.amount
                )
                    return false;
                if (!line.reference) return false;
                if (line.reference.includes(payment.id)) return true;
                return payment.allocations.some((allocation) => {
                    const document = this.store.findDocument(
                        tenantId,
                        allocation.documentId,
                    );
                    return (
                        document !== undefined &&
                        line.reference!.includes(document.sourceId)
                    );
                });
            });
            if (candidate) {
                this.store.updateBankLine({
                    ...line,
                    status: "matched",
                    matchedPaymentId: candidate.id,
                });
                usedPaymentIds.add(candidate.id);
                matched.push({ lineId: line.id, paymentId: candidate.id });
            }
        }
        const unmatchedCount = this.store
            .listBankLines(tenantId)
            .filter((line) => line.status === "unmatched").length;
        return { matched, unmatchedCount };
    }
    // ── Consumer installments (GAP-02) ──────────────────────────────

    /**
     * Creates a consumer installment contract in `pending-approval`.
     * The financed amount is split into `termMonths` monthly periods of
     * equal rounded amounts; the final period absorbs the remainder so
     * the schedule always sums exactly to `totalPayable`.
     */
    createInstallmentContract(
        tenantId: string,
        input: CreateInstallmentContractInput,
        options: CallOptions = {},
    ): { contract: InstallmentContract; periods: InstallmentPeriod[] } {
        if (
            input.source !== "credit-card" &&
            input.source !== "finance-company" &&
            input.source !== "bnpl"
        ) {
            throw new ApiError(
                "INVALID_INSTALLMENT_SOURCE",
                "source must be 'credit-card', 'finance-company' or 'bnpl'",
                400,
            );
        }
        const goodsAmount = assertPositiveMoney(
            input.goodsAmount,
            "goodsAmount",
        );
        const downPayment = assertMoney(input.downPayment ?? 0, "downPayment");
        if (downPayment >= goodsAmount) {
            throw new ApiError(
                "DOWN_PAYMENT_NOT_BELOW_TOTAL",
                "downPayment must be smaller than goodsAmount",
                400,
            );
        }
        if (
            !Number.isInteger(input.termMonths) ||
            input.termMonths < 3 ||
            input.termMonths > 18
        ) {
            throw new ApiError(
                "INVALID_INSTALLMENT_TERM",
                "termMonths must be an integer between 3 and 18",
                400,
            );
        }
        const flatFeePercent = input.flatFeePercent ?? 0;
        if (
            typeof flatFeePercent !== "number" ||
            !Number.isFinite(flatFeePercent) ||
            flatFeePercent < 0 ||
            flatFeePercent > 100
        ) {
            throw new ApiError(
                "INVALID_FEE_PERCENT",
                "flatFeePercent must be a number between 0 and 100",
                400,
            );
        }
        const financedAmount = goodsAmount - downPayment;
        const feeAmount = Math.round((financedAmount * flatFeePercent) / 100);
        const totalPayable = financedAmount + feeAmount;
        const now = Date.now();
        const firstDueDate = input.firstDueDate ?? now + 30 * DAY_MS;
        if (!Number.isFinite(firstDueDate)) {
            throw new ApiError(
                "INVALID_DUE_DATE",
                "firstDueDate must be epoch milliseconds",
                400,
            );
        }
        const correlationId = options.correlationId ?? createCorrelationId();
        const contract: InstallmentContract = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            source: input.source,
            provider: assertNonEmptyString(input.provider, "provider"),
            flatFeePercent,
            orderReference: assertNonEmptyString(
                input.orderReference,
                "orderReference",
            ),
            customerId: assertNonEmptyString(input.customerId, "customerId"),
            goodsAmount,
            downPayment,
            financedAmount,
            feeAmount,
            totalPayable,
            termMonths: input.termMonths,
            status: "pending-approval",
            actorId: options.actorId,
            correlationId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertInstallmentContract(contract);
        const perPeriod = Math.floor(totalPayable / input.termMonths);
        const periods: InstallmentPeriod[] = [];
        for (let index = 1; index <= input.termMonths; index += 1) {
            const amount =
                index < input.termMonths
                    ? perPeriod
                    : totalPayable - perPeriod * (input.termMonths - 1);
            const period: InstallmentPeriod = {
                id: randomUUID(),
                tenantId: contract.tenantId,
                contractId: contract.id,
                periodIndex: index,
                dueDate: firstDueDate + (index - 1) * 30 * DAY_MS,
                amount,
                status: "scheduled",
                createdAt: now,
                updatedAt: now,
            };
            this.store.insertInstallmentPeriod(period);
            periods.push(period);
        }
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: contract.tenantId,
                actorId: options.actorId ?? "system",
                action: "finance.installment-created",
                objectType: "installment-contract",
                objectId: contract.id,
                correlationId,
                after: {
                    source: contract.source,
                    provider: contract.provider,
                    orderReference: contract.orderReference,
                    totalPayable,
                    termMonths: contract.termMonths,
                },
            });
        }
        return { contract, periods };
    }

    getInstallmentContract(
        tenantId: string,
        contractId: string,
    ): { contract: InstallmentContract; periods: InstallmentPeriod[] } {
        const contract = this.requireInstallmentContract(tenantId, contractId);
        return {
            contract,
            periods: this.store.listInstallmentPeriodsByContract(
                tenantId,
                contract.id,
            ),
        };
    }

    listInstallmentContracts(
        tenantId: string,
        filter: {
            status?: InstallmentContractStatus;
            customerId?: string;
        } = {},
        pageInput?: { page?: string; pageSize?: string },
    ): PaginatedResult<InstallmentContract> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listInstallmentContracts(tenantId)
            .filter((contract) => {
                if (filter.status && contract.status !== filter.status)
                    return false;
                if (filter.customerId && contract.customerId !== filter.customerId)
                    return false;
                return true;
            });
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /** Approves (→ active) or rejects (→ cancelled) a pending contract. */
    decideInstallmentContract(
        tenantId: string,
        contractId: string,
        decision: "approve" | "reject",
        options: CallOptions = {},
    ): InstallmentContract {
        const contract = this.requireInstallmentContract(tenantId, contractId);
        if (contract.status !== "pending-approval") {
            throw new ApiError(
                "INSTALLMENT_NOT_PENDING",
                `Installment contract is ${contract.status}, not pending-approval`,
                409,
            );
        }
        const updated: InstallmentContract = {
            ...contract,
            status: decision === "approve" ? "active" : "cancelled",
            updatedAt: Date.now(),
        };
        this.store.updateInstallmentContract(updated);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action:
                    decision === "approve"
                        ? "finance.installment-approved"
                        : "finance.installment-rejected",
                objectType: "installment-contract",
                objectId: updated.id,
                correlationId: options.correlationId,
            });
        }
        return updated;
    }

    cancelInstallmentContract(
        tenantId: string,
        contractId: string,
        options: CallOptions = {},
    ): InstallmentContract {
        const contract = this.requireInstallmentContract(tenantId, contractId);
        if (contract.status === "completed" || contract.status === "cancelled") {
            throw new ApiError(
                "INSTALLMENT_NOT_CANCELLABLE",
                `Installment contract is ${contract.status}`,
                409,
            );
        }
        const settled = this.store
            .listInstallmentPeriodsByContract(tenantId, contract.id)
            .some((period) => period.status !== "scheduled");
        if (settled) {
            throw new ApiError(
                "INSTALLMENT_HAS_RECEIVABLES",
                "Installment contract already has generated or paid periods",
                409,
            );
        }
        const updated: InstallmentContract = {
            ...contract,
            status: "cancelled",
            updatedAt: Date.now(),
        };
        this.store.updateInstallmentContract(updated);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "finance.installment-cancelled",
                objectType: "installment-contract",
                objectId: updated.id,
                correlationId: options.correlationId,
            });
        }
        return updated;
    }

    /**
     * Turns every due, not-yet-generated period of every active
     * contract into a FIN receivable document (sourceType
     * 'installment-period', sourceId = period id), so the standard
     * payment/allocation flow settles it. Idempotent: a period whose
     * document already exists is never generated twice.
     */
    generateDueReceivables(
        tenantId: string,
        input: { asOf?: number } = {},
        options: CallOptions = {},
    ): { generated: FinanceDocument[] } {
        const asOf = input.asOf ?? Date.now();
        const generated: FinanceDocument[] = [];
        const contracts = this.store
            .listInstallmentContracts(tenantId)
            .filter((contract) => contract.status === "active");
        for (const contract of contracts) {
            const periods = this.store.listInstallmentPeriodsByContract(
                tenantId,
                contract.id,
            );
            for (const period of periods) {
                if (period.status !== "scheduled") continue;
                if (period.dueDate > asOf) continue;
                const existing = this.store.findDocumentBySource(
                    tenantId,
                    "installment-period",
                    period.id,
                );
                if (existing) {
                    this.store.updateInstallmentPeriod({
                        ...period,
                        status: "receivable-generated",
                        documentId: existing.id,
                        updatedAt: Date.now(),
                    });
                    continue;
                }
                const document = this.createReceivable(
                    tenantId,
                    {
                        sourceType: "installment-period",
                        sourceId: period.id,
                        counterpartyId: contract.customerId,
                        issueDate: period.dueDate,
                        dueDate: period.dueDate,
                        subtotal: period.amount,
                        vatAmount: 0,
                    },
                    options,
                );
                this.store.updateInstallmentPeriod({
                    ...period,
                    status: "receivable-generated",
                    documentId: document.id,
                    updatedAt: Date.now(),
                });
                generated.push(document);
            }
        }
        return { generated };
    }

    /**
     * Recomputes period + contract status from the settled state of the
     * period receivable documents. Call after payments allocate to
     * installment documents (payments themselves stay generic FIN
     * payments — this is the read-side sync that marks periods paid,
     * completes fully settled contracts and flags overdue active ones
     * as defaulted). Idempotent.
     */
    syncInstallmentStatuses(
        tenantId: string,
        input: { asOf?: number } = {},
    ): { contracts: InstallmentContract[] } {
        const asOf = input.asOf ?? Date.now();
        const touched: InstallmentContract[] = [];
        for (const contract of this.store.listInstallmentContracts(tenantId)) {
            if (contract.status !== "active" && contract.status !== "defaulted")
                continue;
            const periods = this.store.listInstallmentPeriodsByContract(
                tenantId,
                contract.id,
            );
            let allPaid = periods.length > 0;
            let hasOverdue = false;
            for (const period of periods) {
                if (period.status === "paid") continue;
                const document = period.documentId
                    ? this.store.findDocument(tenantId, period.documentId)
                    : this.store.findDocumentBySource(
                          tenantId,
                          "installment-period",
                          period.id,
                      );
                if (document && document.status === "paid") {
                    this.store.updateInstallmentPeriod({
                        ...period,
                        status: "paid",
                        documentId: document.id,
                        updatedAt: Date.now(),
                    });
                    continue;
                }
                allPaid = false;
                if (period.dueDate < asOf) hasOverdue = true;
            }
            const nextStatus: InstallmentContractStatus = allPaid
                ? "completed"
                : hasOverdue
                  ? "defaulted"
                  : "active";
            if (nextStatus !== contract.status) {
                const updated: InstallmentContract = {
                    ...contract,
                    status: nextStatus,
                    updatedAt: Date.now(),
                };
                this.store.updateInstallmentContract(updated);
                touched.push(updated);
            }
        }
        return { contracts: touched };
    }

    private requireInstallmentContract(
        tenantId: string,
        contractId: string,
    ): InstallmentContract {
        const contract = this.store.findInstallmentContract(
            tenantId,
            contractId,
        );
        if (!contract) {
            throw new ApiError(
                "INSTALLMENT_CONTRACT_NOT_FOUND",
                `Installment contract not found: ${contractId}`,
                404,
            );
        }
        return contract;
    }
}

export { AGING_BUCKETS };
