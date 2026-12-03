/**
 * Accounting domain model (ACC): double-entry bookkeeping per tenant.
 *
 * The chart of accounts ships with a reduced Vietnamese default
 * (decision accounts used by the batch-1 flows: cash 111, bank 112,
 * receivables 131, inventory 156, payables 331, VAT payable 3331,
 * equity 411, revenue 511, COGS 632). Tenants may add their own
 * accounts; system accounts cannot collide with custom codes.
 *
 * A journal entry is only ever posted when total debit equals total
 * credit — the service enforces it, the store keeps entries immutable.
 */

export type AccountType =
    "asset" | "liability" | "equity" | "revenue" | "expense";
export type NormalSide = "debit" | "credit";

export interface LedgerAccount {
    tenantId: string;
    code: string;
    name: string;
    type: AccountType;
    normalSide: NormalSide;
    active: boolean;
    /** True for accounts seeded from DEFAULT_CHART_OF_ACCOUNTS. */
    system: boolean;
}

export interface ChartAccountSeed {
    code: string;
    name: string;
    type: AccountType;
    normalSide: NormalSide;
}

export const DEFAULT_CHART_OF_ACCOUNTS: readonly ChartAccountSeed[] = [
    { code: "111", name: "Cash on hand", type: "asset", normalSide: "debit" },
    { code: "112", name: "Bank deposits", type: "asset", normalSide: "debit" },
    {
        code: "131",
        name: "Accounts receivable",
        type: "asset",
        normalSide: "debit",
    },
    {
        code: "156",
        name: "Inventory goods",
        type: "asset",
        normalSide: "debit",
    },
    {
        code: "331",
        name: "Accounts payable",
        type: "liability",
        normalSide: "credit",
    },
    {
        code: "3331",
        name: "VAT payable",
        type: "liability",
        normalSide: "credit",
    },
    {
        code: "411",
        name: "Owner's equity",
        type: "equity",
        normalSide: "credit",
    },
    {
        code: "511",
        name: "Sales revenue",
        type: "revenue",
        normalSide: "credit",
    },
    {
        code: "515",
        name: "Financial income",
        type: "revenue",
        normalSide: "credit",
    },
    {
        code: "632",
        name: "Cost of goods sold",
        type: "expense",
        normalSide: "debit",
    },
    {
        code: "642",
        name: "Administrative expenses",
        type: "expense",
        normalSide: "debit",
    },
];

/** Account codes used by the automated sales postings. */
export const ACCOUNT_CODES = {
    cash: "111",
    bank: "112",
    receivable: "131",
    vatPayable: "3331",
    revenue: "511",
} as const;

export interface JournalLine {
    accountCode: string;
    /** Integer VND; exactly one of debit/credit is positive per line. */
    debit: number;
    credit: number;
}

export type JournalEntryStatus = "posted";

export interface JournalEntry {
    id: string;
    tenantId: string;
    /** Epoch milliseconds of the business date. */
    date: number;
    /** Accounting period, 'YYYY-MM' derived from date (UTC). */
    period: string;
    memo: string;
    referenceType?: string;
    referenceId?: string;
    lines: JournalLine[];
    totalDebit: number;
    totalCredit: number;
    status: JournalEntryStatus;
    correlationId?: string;
    createdBy?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

export function periodOf(dateMs: number): string {
    return new Date(dateMs).toISOString().slice(0, 7);
}

const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isPeriod(value: string): boolean {
    return PERIOD_PATTERN.test(value);
}
