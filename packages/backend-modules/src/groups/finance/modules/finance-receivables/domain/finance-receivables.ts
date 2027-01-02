/**
 * Finance receivables/payables domain model (FIN): the AR/AP subledger.
 *
 * A finance document is one amount owed — by a customer (receivable,
 * AR) or to a supplier (payable, AP) — created from a source event in
 * another module (a goods receipt, a B2B invoice) and settled by
 * payments that allocate across one or many documents. The general
 * ledger in the accounting module stays the book of record; this
 * subledger tracks *who* owes *what* until *when*.
 */

import { percentOf } from "@mer/backend-platform/src/core";

export type FinanceDirection = "receivable" | "payable";

export type FinanceDocumentStatus = "open" | "partially-paid" | "paid" | "void";

export interface FinanceDocument {
    id: string;
    tenantId: string;
    direction: FinanceDirection;
    /** Source document kind, e.g. 'goods-receipt' or 'b2b-invoice'. */
    sourceType: string;
    /** Id of the source document in its owning module. */
    sourceId: string;
    /** Customer id (receivable) or supplier id (payable). */
    counterpartyId: string;
    /** Epoch milliseconds. */
    issueDate: number;
    /** Epoch milliseconds; payment is due by end of this instant. */
    dueDate: number;
    subtotal: number;
    vatAmount: number;
    /** subtotal + vatAmount, integer VND. */
    total: number;
    paidAmount: number;
    status: FinanceDocumentStatus;
    /** Epoch milliseconds. */
    createdAt: number;
}

/** Amount still owed on a document. */
export function outstandingOf(document: FinanceDocument): number {
    return document.total - document.paidAmount;
}

export interface PaymentAllocation {
    documentId: string;
    amount: number;
}

/** 'in' settles receivables (money from customers); 'out' settles payables. */
export type PaymentDirection = "in" | "out";

export type PaymentMethod = "cash" | "bank-transfer";

export interface FinancePayment {
    id: string;
    tenantId: string;
    direction: PaymentDirection;
    counterpartyId: string;
    method: PaymentMethod;
    amount: number;
    allocations: PaymentAllocation[];
    /** Free-text reference (bank transaction code, receipt number...). */
    reference?: string;
    actorId?: string;
    correlationId: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

export type BankLineStatus = "unmatched" | "matched";

/** One imported bank statement line, ready for reconciliation. */
export interface BankStatementLine {
    id: string;
    tenantId: string;
    /** Epoch milliseconds (statement date). */
    date: number;
    /** Signed amount: positive = money in, negative = money out. */
    amount: number;
    reference?: string;
    description?: string;
    status: BankLineStatus;
    matchedPaymentId?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

export type AgingBucket = "current" | "1-30" | "31-60" | "61-90" | "90+";

export const AGING_BUCKETS: AgingBucket[] = [
    "current",
    "1-30",
    "31-60",
    "61-90",
    "90+",
];

export function bucketFor(dueDate: number, asOf: number): AgingBucket {
    const daysOverdue = Math.floor((asOf - dueDate) / 86_400_000);
    if (daysOverdue <= 0) return "current";
    if (daysOverdue <= 30) return "1-30";
    if (daysOverdue <= 60) return "31-60";
    if (daysOverdue <= 90) return "61-90";
    return "90+";
}

// ── Consumer installments (GAP-02) ──────────────────────────────────

/** Who finances the purchase: the customer's card issuer, a finance
 * company, or a buy-now-pay-later provider. */
export type InstallmentSource = "credit-card" | "finance-company" | "bnpl";

export type InstallmentContractStatus =
    | "pending-approval"
    | "active"
    | "completed"
    | "defaulted"
    | "cancelled";

export type InstallmentPeriodStatus =
    | "scheduled"
    | "receivable-generated"
    | "paid";

/**
 * One consumer installment contract (GAP-02). A shopper buys goods now
 * and pays a provider over `termMonths` monthly periods; the provider's
 * flat fee is charged on the financed amount. Each period, once due,
 * becomes a regular FIN receivable document (sourceType
 * 'installment-period') so the existing payment/allocation machinery —
 * and its journals — settles it unchanged.
 */
export interface InstallmentContract {
    id: string;
    tenantId: string;
    source: InstallmentSource;
    /** Provider name as free text, e.g. the card issuer or finance company. */
    provider: string;
    /** Flat fee percent charged by the provider on the financed amount
     * (0 for 0%-interest card plans). */
    flatFeePercent: number;
    /** Order in the owning sales module this contract pays for. */
    orderReference: string;
    /** CRM customer id of the shopper. */
    customerId: string;
    /** Full price of the goods, integer VND. */
    goodsAmount: number;
    /** Paid up-front by the shopper, integer VND. */
    downPayment: number;
    /** goodsAmount - downPayment, integer VND. */
    financedAmount: number;
    /** Total flat fee over the whole term, integer VND. */
    feeAmount: number;
    /** financedAmount + feeAmount — what the periods sum to. */
    totalPayable: number;
    termMonths: number;
    status: InstallmentContractStatus;
    actorId?: string;
    correlationId: string;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

/** One monthly period of an installment contract. */
export interface InstallmentPeriod {
    id: string;
    tenantId: string;
    contractId: string;
    /** 1-based period number. */
    periodIndex: number;
    /** Epoch milliseconds; the period is due by end of this instant. */
    dueDate: number;
    /** Integer VND due this period. */
    amount: number;
    status: InstallmentPeriodStatus;
    /** FIN receivable document created for this period, once generated. */
    documentId?: string;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

// ── Debt reminders (FIN-REMIND-01, Phase-2 Batch 5) ─────────────────

export type DebtReminderTier = "before-due" | "due" | "overdue";

export type DebtReminderChannel = "email" | "sms" | "zalo" | "internal";

/**
 * One tiered reminder rule. `offsetDays` positions the tier: for
 * before-due it is how many days before the due date the reminder
 * fires; for overdue, how many days past due it must be before the
 * reminder fires; for the due tier it is ignored (the due date
 * itself). The template may use {counterpartyId}, {amount},
 * {dueDate}, {days} and {documentId} placeholders.
 */
export interface DebtReminderRule {
    id: string;
    tenantId: string;
    direction: FinanceDirection;
    tier: DebtReminderTier;
    offsetDays: number;
    channel: DebtReminderChannel;
    template: string;
    active: boolean;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

/** One reminder actually sent (or attempted) by a reminder run. */
export interface DebtReminderLog {
    id: string;
    tenantId: string;
    ruleId: string;
    documentId: string;
    counterpartyId: string;
    direction: FinanceDirection;
    tier: DebtReminderTier;
    channel: DebtReminderChannel;
    /** Outstanding amount at send time (VND). */
    outstanding: number;
    renderedMessage: string;
    status: "sent" | "failed";
    /** documentId + ruleId + run day — a debt is reminded at most
     * once per tier rule per day. */
    idempotencyKey: string;
    correlationId: string;
    /** Epoch milliseconds. */
    sentAt: number;
}

/**
 * The reminder tier of a document at a point in time, with the day
 * distance that positions it inside the tier (days before due for
 * before-due, days past due for overdue, 0 on the due date itself).
 */
export function reminderTierFor(
    dueDate: number,
    asOf: number,
): { tier: DebtReminderTier; days: number } {
    const daysOverdue = Math.floor((asOf - dueDate) / 86_400_000);
    if (daysOverdue < 0) return { tier: "before-due", days: -daysOverdue };
    if (daysOverdue === 0) return { tier: "due", days: 0 };
    return { tier: "overdue", days: daysOverdue };
}

// ── Agency bill collection (GAP-18, Phase-2 Batch 9) ───────────────

/**
 * A third-party service provider whose bills the store collects at
 * the counter (utilities, telecom, ...). The store is only an agent:
 * the cash it takes in is the partner's money, the store keeps a
 * commission and owes the rest. `commissionPercent` is a percentage
 * with up to two decimals (e.g. 1.5 = 1.5%).
 */
export interface AgencyPartner {
    id: string;
    tenantId: string;
    /** Short partner code, unique per tenant (e.g. EVN, VNPT). */
    code: string;
    name: string;
    commissionPercent: number;
    status: "active" | "inactive";
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

export type AgencyCollectionStatus = "collected" | "settled";

/**
 * One agency collection: cash taken from a walk-in customer for a
 * partner bill. The collection books a payable document of
 * `payableAmount` (= amount - commissionAmount) owed to the partner
 * and a journal (Dr cash / Cr payable / Cr service revenue for the
 * commission). Collections are idempotent by (partnerId,
 * externalReference): re-recording the same bill returns the
 * original record and never books twice.
 */
export interface AgencyCollection {
    id: string;
    tenantId: string;
    partnerId: string;
    /** Bill / service reference at the partner (e.g. the invoice code). */
    externalReference: string;
    /** Optional payer reference (customer code at the partner). */
    customerReference?: string;
    /** POS order that carried the collection line, when sold at the till. */
    posOrderId?: string;
    /** Cash collected from the customer (VND). */
    amount: number;
    /** Commission kept by the store (VND). */
    commissionAmount: number;
    /** Amount owed to the partner: amount - commissionAmount (VND). */
    payableAmount: number;
    /** Finance payable document carrying the amount owed. */
    payableDocumentId: string;
    status: AgencyCollectionStatus;
    /** Settlement run that settled this collection, once settled. */
    settlementRunId?: string;
    correlationId: string;
    createdBy?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

/**
 * One periodic settlement run over a partner's unsettled collections:
 * the totals the store must remit (totalPayable) and keeps
 * (totalCommission). Payment itself flows through the normal
 * recordPayment pipeline against the per-collection payable
 * documents; the run is the auditable grouping of what was settled.
 */
export interface AgencySettlementRun {
    id: string;
    tenantId: string;
    partnerId: string;
    collectionIds: string[];
    collectionCount: number;
    totalCollected: number;
    totalCommission: number;
    totalPayable: number;
    correlationId: string;
    createdBy?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

/** Commission for a collection: round(amount * percent / 100), integer VND. */
export function agencyCommission(amount: number, percent: number): number {
    return percentOf(amount, percent);
}

// ── FIN-UP26: cashflow forecast ──────────────────────────────────────

/** One forecast week; week 0 also carries everything already overdue. */
export interface CashflowForecastWeek {
    /** 0-based week index from the forecast start. */
    index: number;
    /** Epoch milliseconds, inclusive. */
    periodStart: number;
    /** Epoch milliseconds, exclusive. */
    periodEnd: number;
    /** Outstanding receivables due in this week (VND). */
    inflow: number;
    /** Outstanding payables due in this week (VND). */
    outflow: number;
    /** inflow - outflow. */
    net: number;
    /** Running sum of net from week 0 through this week. */
    cumulativeNet: number;
    receivableCount: number;
    payableCount: number;
}

export interface CashflowForecast {
    /** Epoch milliseconds the forecast was generated at. */
    generatedAt: number;
    weeks: CashflowForecastWeek[];
    totals: { inflow: number; outflow: number; net: number };
    /** Open documents due after the forecast horizon. */
    beyondHorizon: { inflow: number; outflow: number; documentCount: number };
    /** First week whose cumulative net is negative, or null. */
    firstNegativeWeek: number | null;
}

/**
 * Cashflow chart feeds for admin finance dashboard components
 * (ApexCharts line/bar/area/donut): money in/out/net from real
 * payments plus receivable/payable documents issued, per
 * day/week/month/quarter/year bucket. Void documents never count.
 * Empty buckets are real zeros.
 */
export type CashflowGranularity = "day" | "week" | "month" | "quarter" | "year";

export interface CashflowTimeSeries {
    granularity: CashflowGranularity;
    timezone: "UTC";
    range: { from: number; to: number };
    categories: { key: string; label: string; bucketStart: number }[];
    series: {
        key: "cashIn" | "cashOut" | "netCash" | "receivableIssued" | "payableIssued";
        unit: "VND";
        data: number[];
    }[];
    totals: {
        cashIn: number;
        cashOut: number;
        netCash: number;
        receivableIssued: number;
        payableIssued: number;
    };
}

export type CashflowBreakdownGroup = "paymentMethod" | "documentStatus" | "direction";

export interface CashflowBreakdown {
    groupBy: CashflowBreakdownGroup;
    range: { from: number; to: number };
    labels: string[];
    series: number[];
    items: { key: string; value: number; percent: number }[];
    total: number;
}
