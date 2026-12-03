/**
 * Multi-company domain model (GOV): the registry of subsidiaries and
 * branches inside one tenant, their ownership relations, intercompany
 * transaction records, and a reduced consolidated report.
 *
 * Consolidation limits (also in the README): the consolidated report
 * is a plain SUM of the trial balances of the given org ids, read
 * through one AccountingService — it therefore only covers companies
 * whose books live in the same process and accounting store.
 * Intercompany eliminations are NOT performed: internal sales/purchases
 * between group companies are summed gross, not netted out. Ownership
 * percentages and minority interests are not modelled.
 */

export type CompanyStatus = "active" | "inactive";

export interface Company {
    id: string;
    tenantId: string;
    /** Company code, unique per tenant (e.g. MER-HCM). */
    code: string;
    name: string;
    /** Tax code, stored as plain text. */
    taxCode?: string;
    /** Owning company (another registry entry), when this is a subsidiary. */
    parentCompanyId?: string;
    status: CompanyStatus;
    createdAt: number;
    updatedAt: number;
}

export type IntercompanyTransactionType =
    "sale" | "purchase" | "loan" | "service" | "dividend" | "other";

export interface IntercompanyTransaction {
    id: string;
    tenantId: string;
    fromCompanyId: string;
    toCompanyId: string;
    type: IntercompanyTransactionType;
    /** Integer VND. */
    amount: number;
    /** Business date, epoch milliseconds. */
    date: number;
    reference?: string;
    note?: string;
    /**
     * Human-readable description of the mirror booking the counterparty
     * company is expected to record — this module records the fact, the
     * mirror journal itself stays in each company's own books.
     */
    mirrorNote: string;
    createdBy?: string;
    createdAt: number;
}

export interface ConsolidationRow {
    accountCode: string;
    name: string;
    totalDebit: number;
    totalCredit: number;
}

export interface ConsolidationReport {
    /** Org (tenant) ids whose trial balances were summed. */
    orgIds: string[];
    rows: ConsolidationRow[];
    totalDebit: number;
    totalCredit: number;
    /** True when the summed debits equal the summed credits. */
    balanced: boolean;
    generatedAt: number;
}
