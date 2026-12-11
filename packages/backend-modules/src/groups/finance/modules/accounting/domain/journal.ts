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

/**
 * One input (purchase) invoice the tenant has recorded, used by the
 * ACC-EINVOICE-01 validation: a second invoice carrying the same
 * number + supplier tax code is a duplicate and must not be posted.
 */
export interface InputInvoiceRecord {
	tenantId: string;
	invoiceNumber: string;
	/** Supplier tax code (MST), normalized: digits and optional -NNN. */
	supplierTaxCode: string;
	supplierName?: string;
	/** Grand total of the invoice, integer VND. */
	totalAmount: number;
	/** Where the record came from: a validation call or an AI proposal. */
	source: "validation" | "ai-proposal";
	/** Epoch milliseconds. */
	recordedAt: number;
}

export type InputInvoiceIssueCode =
	| "missing-invoice-number"
	| "invalid-tax-code"
	| "duplicate-invoice"
	| "supplier-on-risk-list";

export interface InputInvoiceIssue {
	code: InputInvoiceIssueCode;
	message: string;
	/** Locale key (mer.system.accounting.*) for `message`. */
	messageKey?: string;
	messageParams?: Record<string, string | number>;
}

/** Result of ACC-EINVOICE-01 validation: valid only with zero issues. */
export interface InputInvoiceValidation {
	valid: boolean;
	invoiceNumber: string;
	supplierTaxCode: string;
	issues: InputInvoiceIssue[];
}

/**
 * Vietnamese tax code (MST) shape: 10 digits for the head office,
 * optionally followed by a dash and a 3-digit branch suffix.
 */
const TAX_CODE_PATTERN = /^\d{10}(-\d{3})?$/;

export function isValidTaxCode(value: string): boolean {
	return TAX_CODE_PATTERN.test(value.trim());
}

export function periodOf(dateMs: number): string {
	return new Date(dateMs).toISOString().slice(0, 7);
}

const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isPeriod(value: string): boolean {
	return PERIOD_PATTERN.test(value);
}

// ── ACC-UP26: ledger health check ────────────────────────────────────

export type AccountingHealthIssueCode =
	| "MISSING_REFERENCE"
	| "UNKNOWN_ACCOUNT"
	| "POSTED_INTO_LOCKED_PERIOD"
	| "NEGATIVE_REVENUE"
	| "DUPLICATE_REFERENCE";

/**
 * One anomaly found by the health check. The check is read-only: it
 * reports the entry and a suggested fix, it never edits the ledger.
 */
export interface AccountingHealthIssue {
	code: AccountingHealthIssueCode;
	severity: "warning" | "error";
	entryId: string;
	period: string;
	/** Business date of the entry, epoch milliseconds. */
	date: number;
	memo: string;
	accountCode?: string;
	referenceType?: string;
	referenceId?: string;
	message: string;
	/** Locale key (mer.system.accounting.*) for `message`. */
	messageKey?: string;
	messageParams?: Record<string, string | number>;
	/** Suggested fix for the accountant; never applied automatically. */
	suggestion: string;
	/** Locale key (mer.system.accounting.*) for `suggestion`. */
	suggestionKey?: string;
}

export interface AccountingHealthReport {
	/** Epoch milliseconds the report was generated at. */
	generatedAt: number;
	/** Period filter applied, when the caller scoped the scan. */
	period?: string;
	scannedEntries: number;
	healthy: boolean;
	countsByCode: Partial<Record<AccountingHealthIssueCode, number>>;
	issues: AccountingHealthIssue[];
}
