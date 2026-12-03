import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { ACCOUNT_CODES, isPeriod, periodOf } from "../domain/journal";
import type {
    AccountType,
    JournalEntry,
    JournalLine,
    LedgerAccount,
    NormalSide,
} from "../domain/journal";
import type { AccountingStore } from "./accounting-store";

export interface AccountingServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

export type SalesPaymentMethod = "cash" | "bank-transfer" | "card" | "credit";

function cashAccountFor(paymentMethod: SalesPaymentMethod): string {
    switch (paymentMethod) {
        case "cash":
            return ACCOUNT_CODES.cash;
        case "credit":
            return ACCOUNT_CODES.receivable;
        default:
            return ACCOUNT_CODES.bank;
    }
}

function assertAmount(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be a non-negative integer amount (VND)`,
            400,
        );
    }
    return value;
}

export interface PostEntryInput {
    date?: number;
    memo: string;
    lines: JournalLine[];
    referenceType?: string;
    referenceId?: string;
}

export interface LedgerLine {
    entryId: string;
    date: number;
    period: string;
    memo: string;
    debit: number;
    credit: number;
    /** Running balance signed by the account's normal side. */
    balance: number;
}

/**
 * Accounting application service (ACC). The ledger is the convergence
 * point of every money flow: source modules never write journals
 * directly for their own documents — they publish events and the
 * accounting handlers post standardized, balanced entries that trace
 * back to the source document by reference.
 */
export class AccountingService {
    constructor(
        private readonly store: AccountingStore,
        private readonly deps: AccountingServiceDeps = {},
    ) {}

    // ── Chart of accounts ───────────────────────────────────────────────

    listAccounts(tenantId: string): LedgerAccount[] {
        return this.store
            .listAccounts(tenantId)
            .sort((a, b) => (a.code < b.code ? -1 : 1));
    }

    getAccount(tenantId: string, code: string): LedgerAccount {
        const account = this.store.findAccount(tenantId, code);
        if (!account)
            throw new ApiError(
                "ACCOUNT_NOT_FOUND",
                `Account not found: ${code}`,
                404,
            );
        return account;
    }

    createAccount(
        tenantId: string,
        input: {
            code: string;
            name: string;
            type: AccountType;
            normalSide: NormalSide;
        },
    ): LedgerAccount {
        const code = assertNonEmptyString(input.code, "code");
        if (this.store.findAccount(tenantId, code)) {
            throw new ApiError(
                "ACCOUNT_CODE_TAKEN",
                `Account code already exists: ${code}`,
                409,
            );
        }
        const account: LedgerAccount = {
            tenantId: tenantId.trim().toLowerCase(),
            code,
            name: assertNonEmptyString(input.name, "name"),
            type: input.type,
            normalSide: input.normalSide,
            active: true,
            system: false,
        };
        this.store.insertAccount(account);
        return account;
    }

    // ── Journal ─────────────────────────────────────────────────────────

    /**
     * Posts a balanced double-entry journal. Posting is idempotent by
     * (referenceType, referenceId): re-processing the same source event
     * returns the original entry instead of duplicating it.
     */
    postEntry(
        tenantId: string,
        input: PostEntryInput,
        options: CallOptions = {},
    ): JournalEntry {
        if (input.referenceType && input.referenceId) {
            const existing = this.store
                .listEntries(tenantId)
                .find(
                    (entry) =>
                        entry.referenceType === input.referenceType &&
                        entry.referenceId === input.referenceId,
                );
            if (existing) return existing;
        }
        const memo = assertNonEmptyString(input.memo, "memo");
        if (!Array.isArray(input.lines) || input.lines.length < 2) {
            throw new ApiError(
                "JOURNAL_TOO_FEW_LINES",
                "A journal entry needs at least two lines",
                400,
            );
        }
        let totalDebit = 0;
        let totalCredit = 0;
        const lines: JournalLine[] = input.lines.map((line) => {
            const debit = assertAmount(line.debit, "debit");
            const credit = assertAmount(line.credit, "credit");
            if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0)) {
                throw new ApiError(
                    "JOURNAL_LINE_INVALID",
                    "Each line must carry exactly one of debit or credit",
                    400,
                );
            }
            const account = this.getAccount(tenantId, line.accountCode);
            if (!account.active) {
                throw new ApiError(
                    "ACCOUNT_INACTIVE",
                    `Account is inactive: ${line.accountCode}`,
                    409,
                );
            }
            totalDebit += debit;
            totalCredit += credit;
            return { accountCode: line.accountCode, debit, credit };
        });
        if (totalDebit !== totalCredit || totalDebit === 0) {
            throw new ApiError(
                "JOURNAL_NOT_BALANCED",
                "Total debit must equal total credit and be positive",
                422,
                {
                    totalDebit,
                    totalCredit,
                },
            );
        }
        const date = input.date ?? Date.now();
        const period = periodOf(date);
        if (this.store.isPeriodLocked(tenantId, period)) {
            throw new ApiError(
                "PERIOD_LOCKED",
                `Accounting period is locked: ${period}`,
                409,
                { period },
            );
        }
        const entryData: JournalEntry = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            date,
            period,
            memo,
            referenceType: input.referenceType,
            referenceId: input.referenceId,
            lines: lines.map((line) =>
                Object.freeze({ ...line }),
            ) as JournalLine[],
            totalDebit,
            totalCredit,
            status: "posted",
            correlationId: options.correlationId,
            createdBy: options.actorId,
            createdAt: Date.now(),
        };
        const entry: JournalEntry = Object.freeze(entryData);
        this.store.appendEntry(entry);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: entry.tenantId,
                actorId: options.actorId ?? "system",
                action: "accounting.journal-posted",
                objectType: "journal-entry",
                objectId: entry.id,
                correlationId: options.correlationId,
                after: {
                    period: entry.period,
                    totalDebit: entry.totalDebit,
                    totalCredit: entry.totalCredit,
                    referenceType: entry.referenceType,
                    referenceId: entry.referenceId,
                },
            });
            if (this.deps.outbox && options.correlationId) {
                this.deps.outbox.append({
                    type: "accounting.journal-posted",
                    tenantId: entry.tenantId,
                    correlationId: options.correlationId,
                    actorId: options.actorId,
                    payload: {
                        entryId: entry.id,
                        period: entry.period,
                        totalDebit: entry.totalDebit,
                        totalCredit: entry.totalCredit,
                        referenceType: entry.referenceType,
                        referenceId: entry.referenceId,
                    },
                });
            }
        }
        return entry;
    }

    getEntry(tenantId: string, entryId: string): JournalEntry {
        const entry = this.store.findEntry(tenantId, entryId);
        if (!entry)
            throw new ApiError(
                "JOURNAL_ENTRY_NOT_FOUND",
                "Journal entry not found",
                404,
            );
        return entry;
    }

    listEntries(
        tenantId: string,
        filter: {
            accountCode?: string;
            period?: string;
            referenceType?: string;
            referenceId?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<JournalEntry> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listEntries(tenantId)
            .filter((entry) => {
                if (
                    filter.period !== undefined &&
                    entry.period !== filter.period
                )
                    return false;
                if (
                    filter.referenceType !== undefined &&
                    entry.referenceType !== filter.referenceType
                )
                    return false;
                if (
                    filter.referenceId !== undefined &&
                    entry.referenceId !== filter.referenceId
                )
                    return false;
                if (
                    filter.accountCode !== undefined &&
                    !entry.lines.some(
                        (line) => line.accountCode === filter.accountCode,
                    )
                )
                    return false;
                return true;
            })
            .sort((a, b) => b.date - a.date || b.createdAt - a.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    // ── Ledger & trial balance ──────────────────────────────────────────

    getLedger(
        tenantId: string,
        accountCode: string,
        filter: { period?: string } = {},
    ): {
        account: LedgerAccount;
        lines: LedgerLine[];
        totalDebit: number;
        totalCredit: number;
        closingBalance: number;
    } {
        const account = this.getAccount(tenantId, accountCode);
        const entries = this.store
            .listEntries(tenantId)
            .filter(
                (entry) =>
                    filter.period === undefined ||
                    entry.period === filter.period,
            )
            .sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
        const lines: LedgerLine[] = [];
        let balance = 0;
        let totalDebit = 0;
        let totalCredit = 0;
        for (const entry of entries) {
            for (const line of entry.lines) {
                if (line.accountCode !== accountCode) continue;
                balance +=
                    account.normalSide === "debit"
                        ? line.debit - line.credit
                        : line.credit - line.debit;
                totalDebit += line.debit;
                totalCredit += line.credit;
                lines.push({
                    entryId: entry.id,
                    date: entry.date,
                    period: entry.period,
                    memo: entry.memo,
                    debit: line.debit,
                    credit: line.credit,
                    balance,
                });
            }
        }
        return {
            account,
            lines,
            totalDebit,
            totalCredit,
            closingBalance: balance,
        };
    }

    getTrialBalance(
        tenantId: string,
        filter: { period?: string } = {},
    ): {
        rows: {
            accountCode: string;
            name: string;
            totalDebit: number;
            totalCredit: number;
        }[];
        totalDebit: number;
        totalCredit: number;
    } {
        const totals = new Map<
            string,
            { totalDebit: number; totalCredit: number }
        >();
        for (const entry of this.store.listEntries(tenantId)) {
            if (filter.period !== undefined && entry.period !== filter.period)
                continue;
            for (const line of entry.lines) {
                const row = totals.get(line.accountCode) ?? {
                    totalDebit: 0,
                    totalCredit: 0,
                };
                row.totalDebit += line.debit;
                row.totalCredit += line.credit;
                totals.set(line.accountCode, row);
            }
        }
        const rows = [...totals.entries()]
            .map(([accountCode, row]) => ({
                accountCode,
                name: this.getAccount(tenantId, accountCode).name,
                totalDebit: row.totalDebit,
                totalCredit: row.totalCredit,
            }))
            .sort((a, b) => (a.accountCode < b.accountCode ? -1 : 1));
        return {
            rows,
            totalDebit: rows.reduce((sum, row) => sum + row.totalDebit, 0),
            totalCredit: rows.reduce((sum, row) => sum + row.totalCredit, 0),
        };
    }

    // ── Period locking ──────────────────────────────────────────────────

    lockPeriod(
        tenantId: string,
        period: string,
        options: CallOptions = {},
    ): { period: string; locked: true } {
        if (!isPeriod(period)) {
            throw new ApiError(
                "INVALID_PERIOD",
                "period must be formatted YYYY-MM",
                400,
            );
        }
        this.store.lockPeriod(tenantId, period);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: tenantId.trim().toLowerCase(),
                actorId: options.actorId ?? "system",
                action: "accounting.period-locked",
                objectType: "accounting-period",
                objectId: period,
                correlationId: options.correlationId,
            });
        }
        return { period, locked: true };
    }

    isPeriodLocked(tenantId: string, period: string): boolean {
        return this.store.isPeriodLocked(tenantId, period);
    }

    // ── Standardized sales postings (consumed from POS events) ─────────

    /**
     * Revenue posting for a completed POS sale:
     * Dr cash/bank/receivable (by payment method) for the grand total,
     * Cr sales revenue for the goods amount, Cr VAT payable for the tax.
     * Idempotent by orderId.
     */
    postSalesRevenue(
        tenantId: string,
        input: {
            orderId: string;
            paymentMethod: SalesPaymentMethod;
            goodsAmount: number;
            vatAmount: number;
            date?: number;
        },
        options: CallOptions = {},
    ): JournalEntry {
        const goodsAmount = assertAmount(input.goodsAmount, "goodsAmount");
        const vatAmount = assertAmount(input.vatAmount, "vatAmount");
        const lines: JournalLine[] = [
            {
                accountCode: cashAccountFor(input.paymentMethod),
                debit: goodsAmount + vatAmount,
                credit: 0,
            },
            {
                accountCode: ACCOUNT_CODES.revenue,
                debit: 0,
                credit: goodsAmount,
            },
        ];
        if (vatAmount > 0) {
            lines.push({
                accountCode: ACCOUNT_CODES.vatPayable,
                debit: 0,
                credit: vatAmount,
            });
        }
        return this.postEntry(
            tenantId,
            {
                date: input.date,
                memo: `POS sale ${input.orderId}`,
                lines,
                referenceType: "pos-order",
                referenceId: input.orderId,
            },
            options,
        );
    }

    /**
     * Reversal posting for a POS return: mirrors the sale entry so the
     * original document and its reversal both stay on the ledger.
     * Idempotent by returnId.
     */
    postSalesReversal(
        tenantId: string,
        input: {
            returnId: string;
            orderId: string;
            paymentMethod: SalesPaymentMethod;
            goodsAmount: number;
            vatAmount: number;
            date?: number;
        },
        options: CallOptions = {},
    ): JournalEntry {
        const goodsAmount = assertAmount(input.goodsAmount, "goodsAmount");
        const vatAmount = assertAmount(input.vatAmount, "vatAmount");
        const lines: JournalLine[] = [
            {
                accountCode: ACCOUNT_CODES.revenue,
                debit: goodsAmount,
                credit: 0,
            },
            {
                accountCode: cashAccountFor(input.paymentMethod),
                debit: 0,
                credit: goodsAmount + vatAmount,
            },
        ];
        if (vatAmount > 0) {
            lines.splice(1, 0, {
                accountCode: ACCOUNT_CODES.vatPayable,
                debit: vatAmount,
                credit: 0,
            });
        }
        return this.postEntry(
            tenantId,
            {
                date: input.date,
                memo: `POS return ${input.returnId} for order ${input.orderId}`,
                lines,
                referenceType: "pos-return",
                referenceId: input.returnId,
            },
            options,
        );
    }
}
