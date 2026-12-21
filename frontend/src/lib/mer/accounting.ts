import {
  merGet,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// accounting API surface (frontend Phase 3 — Finance group, FE-09 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/finance/modules/accounting/
// domain/journal.ts): double-entry bookkeeping per tenant. A journal
// entry posts only when total debit equals total credit; the chart of
// accounts ships with a reduced Vietnamese default and tenants may add
// their own accounts. The ledger and trial balance are computed views
// over the posted entries — this module is the book of record every
// other finance screen converges on.
//
// ─────────────────────────────────────────────────────────────────────────────

export type AccountType =
  | "asset"
  | "liability"
  | "equity"
  | "revenue"
  | "expense";
export type NormalSide = "debit" | "credit";

export interface LedgerAccount {
  tenantId: string;
  code: string;
  name: string;
  type: AccountType;
  normalSide: NormalSide;
  active: boolean;
  system: boolean;
}

export interface JournalLine {
  accountCode: string;
  debit: number;
  credit: number;
}

export type JournalEntryStatus = "posted";

export interface JournalEntry {
  id: string;
  tenantId: string;
  date: number;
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
  createdAt: number;
}

export interface LedgerLine {
  entryId: string;
  date: number;
  period: string;
  memo: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface LedgerView {
  account: LedgerAccount;
  lines: LedgerLine[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}

export interface TrialBalanceRow {
  accountCode: string;
  name: string;
  totalDebit: number;
  totalCredit: number;
}

export interface TrialBalance {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
}

export type InputInvoiceIssueCode =
  | "missing-invoice-number"
  | "invalid-tax-code"
  | "duplicate-invoice"
  | "supplier-on-risk-list";

export interface InputInvoiceIssue {
  code: InputInvoiceIssueCode;
  message: string;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
}

export interface InputInvoiceValidation {
  valid: boolean;
  invoiceNumber: string;
  supplierTaxCode: string;
  issues: InputInvoiceIssue[];
}

const base = (orgId: string) => `/orgs/${orgId}/accounting`;

export const accOrgId = (): string => getDefaultOrgId();

function toPage<T>(
  data: any,
  params: Record<string, unknown> = {}
): PageResult<T> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

// ── Chart of accounts (configuration) ──────────────────────────────────────
export async function listAccounts(
  orgId: string,
  page = 1,
  pageSize = 100
): Promise<PageResult<LedgerAccount>> {
    return toPage<LedgerAccount>(await merGet<any>(`${base(orgId)}/accounts`, { params: { page, pageSize } }), { page, pageSize });
}

export async function getAccount(
  orgId: string,
  accountCode: string
): Promise<LedgerAccount> {
    return merGet<LedgerAccount>(`${base(orgId)}/accounts/${encodeURIComponent(accountCode)}`);
}

export async function createAccount(
  orgId: string,
  body: {
    code: string;
    name: string;
    type: AccountType;
    normalSide: NormalSide;
  }
): Promise<LedgerAccount> {
    return merPost<LedgerAccount>(`${base(orgId)}/accounts`, body);
}

// ── Journal entries (functions) ────────────────────────────────────────────
export async function listEntries(
  orgId: string,
  filter: { accountCode?: string; period?: string; referenceId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<JournalEntry>> {
    return toPage<JournalEntry>(await merGet<any>(`${base(orgId)}/journal-entries`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getEntry(
  orgId: string,
  entryId: string
): Promise<JournalEntry> {
    return merGet<JournalEntry>(`${base(orgId)}/journal-entries/${encodeURIComponent(entryId)}`);
}

export async function postEntry(
  orgId: string,
  body: {
    date?: number;
    memo: string;
    lines: JournalLine[];
    referenceType?: string;
    referenceId?: string;
  }
): Promise<JournalEntry> {
    return merPost<JournalEntry>(`${base(orgId)}/journal-entries`, body);
}

// ── Ledger & trial balance (functions) ─────────────────────────────────────
export async function getLedger(
  orgId: string,
  accountCode: string,
  period?: string
): Promise<LedgerView> {
    return merGet<LedgerView>(`${base(orgId)}/ledger/${encodeURIComponent(accountCode)}`, {
    params: period ? { period } : {},
  });
}

export async function getTrialBalance(
  orgId: string,
  period?: string
): Promise<TrialBalance> {
    return merGet<TrialBalance>(`${base(orgId)}/trial-balance`, {
    params: period ? { period } : {},
  });
}

// ── Periods (settings) ─────────────────────────────────────────────────────
export async function lockPeriod(
  orgId: string,
  period: string
): Promise<{ period: string; locked: true }> {
    return merPost<{ period: string; locked: true }>(
    `${base(orgId)}/periods/${period}/lock`,
    {}
  );
}

// ── Input invoice validation (ACC-EINVOICE-01) ─────────────────────────────
export async function validateInputInvoice(
  orgId: string,
  body: {
    invoiceNumber: string;
    supplierTaxCode: string;
    supplierName?: string;
    totalAmount?: number;
  }
): Promise<InputInvoiceValidation> {
    return merPost<InputInvoiceValidation>(
    `${base(orgId)}/input-invoices/validate`,
    body
  );
}

export interface AccountingHealthIssue {
  code: string;
  severity: string;
  message: string;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
  suggestion?: string;
  suggestionKey?: string;
  suggestionParams?: Record<string, string | number>;
  [key: string]: unknown;
}

export interface AccountingHealthReport {
  period?: string;
  issues: AccountingHealthIssue[];
  [key: string]: unknown;
}

export async function getHealthCheck(
  orgId: string,
  period?: string
): Promise<AccountingHealthReport> {
  return merGet<AccountingHealthReport>(`${base(orgId)}/health-check`, {
    params: period ? { period } : {},
  });
}
