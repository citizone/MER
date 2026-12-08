import {
  merGet,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
}

export interface InputInvoiceValidation {
  valid: boolean;
  invoiceNumber: string;
  supplierTaxCode: string;
  issues: InputInvoiceIssue[];
}

const base = (orgId: string) => `/orgs/${orgId}/accounting`;

export const accOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
let mockAccounts: LedgerAccount[] = [
  { tenantId: "mock", code: "111", name: "Tiền mặt", type: "asset", normalSide: "debit", active: true, system: true },
  { tenantId: "mock", code: "112", name: "Tiền gửi ngân hàng", type: "asset", normalSide: "debit", active: true, system: true },
  { tenantId: "mock", code: "131", name: "Phải thu khách hàng", type: "asset", normalSide: "debit", active: true, system: true },
  { tenantId: "mock", code: "156", name: "Hàng hoá", type: "asset", normalSide: "debit", active: true, system: true },
  { tenantId: "mock", code: "331", name: "Phải trả nhà cung cấp", type: "liability", normalSide: "credit", active: true, system: true },
  { tenantId: "mock", code: "3331", name: "Thuế GTGT phải nộp", type: "liability", normalSide: "credit", active: true, system: true },
  { tenantId: "mock", code: "411", name: "Vốn chủ sở hữu", type: "equity", normalSide: "credit", active: true, system: true },
  { tenantId: "mock", code: "511", name: "Doanh thu bán hàng", type: "revenue", normalSide: "credit", active: true, system: true },
  { tenantId: "mock", code: "632", name: "Giá vốn hàng bán", type: "expense", normalSide: "debit", active: true, system: true },
  { tenantId: "mock", code: "642", name: "Chi phí quản lý", type: "expense", normalSide: "debit", active: true, system: true },
];

let mockEntries: JournalEntry[] = [
  {
    id: "a1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    date: 1733464000000,
    period: "2024-12",
    memo: "Bán hàng tại quầy — đơn POS-0001",
    referenceType: "pos-order",
    referenceId: "pos-0001",
    lines: [
      { accountCode: "111", debit: 22539000, credit: 0 },
      { accountCode: "511", debit: 0, credit: 20490000 },
      { accountCode: "3331", debit: 0, credit: 2049000 },
    ],
    totalDebit: 22539000,
    totalCredit: 22539000,
    status: "posted",
    correlationId: "mock-corr-acc-1",
    createdAt: 1733464000000,
  },
  {
    id: "a2222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    date: 1733380000000,
    period: "2024-12",
    memo: "Nhập hàng theo PO-0001",
    referenceType: "goods-receipt",
    referenceId: "gr-0001",
    lines: [
      { accountCode: "156", debit: 150000000, credit: 0 },
      { accountCode: "331", debit: 0, credit: 150000000 },
    ],
    totalDebit: 150000000,
    totalCredit: 150000000,
    status: "posted",
    correlationId: "mock-corr-acc-2",
    createdAt: 1733380000000,
  },
];

let mockLockedPeriods: string[] = [];

// ── Chart of accounts (configuration) ──────────────────────────────────────
export async function listAccounts(
  orgId: string,
  page = 1,
  pageSize = 100
): Promise<PageResult<LedgerAccount>> {
  if (USE_MOCK) {
    return mockDelay(mockPage(mockAccounts, page, pageSize));
  }
  return pageOf<LedgerAccount>(`${base(orgId)}/accounts`, { page, pageSize });
}

export async function getAccount(
  orgId: string,
  accountCode: string
): Promise<LedgerAccount> {
  if (USE_MOCK) {
    return mockDelay(
      mockAccounts.find(a => a.code === accountCode) as LedgerAccount
    );
  }
  return merGet<LedgerAccount>(`${base(orgId)}/accounts/${accountCode}`);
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
  if (USE_MOCK) {
    const account: LedgerAccount = {
      tenantId: "mock",
      ...body,
      active: true,
      system: false,
    };
    mockAccounts = [...mockAccounts, account].sort((a, b) =>
      a.code < b.code ? -1 : 1
    );
    return mockDelay(account);
  }
  return merPost<LedgerAccount>(`${base(orgId)}/accounts`, body);
}

// ── Journal entries (functions) ────────────────────────────────────────────
export async function listEntries(
  orgId: string,
  filter: { accountCode?: string; period?: string; referenceId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<JournalEntry>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockEntries.filter(
          e =>
            (!filter.period || e.period === filter.period) &&
            (!filter.referenceId || e.referenceId === filter.referenceId) &&
            (!filter.accountCode ||
              e.lines.some(l => l.accountCode === filter.accountCode))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<JournalEntry>(`${base(orgId)}/journal-entries`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getEntry(
  orgId: string,
  entryId: string
): Promise<JournalEntry> {
  if (USE_MOCK) {
    return mockDelay(mockEntries.find(e => e.id === entryId) as JournalEntry);
  }
  return merGet<JournalEntry>(`${base(orgId)}/journal-entries/${entryId}`);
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
  if (USE_MOCK) {
    const totalDebit = body.lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = body.lines.reduce((s, l) => s + l.credit, 0);
    if (totalDebit !== totalCredit) {
      throw new Error(
        `Bút toán không cân: tổng Nợ ${totalDebit} ≠ tổng Có ${totalCredit}.`
      );
    }
    const date = body.date ?? Date.now();
    const entry: JournalEntry = {
      id: `a3333333-3333-4333-8333-${String(mockEntries.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      date,
      period: new Date(date).toISOString().slice(0, 7),
      memo: body.memo,
      referenceType: body.referenceType,
      referenceId: body.referenceId,
      lines: body.lines,
      totalDebit,
      totalCredit,
      status: "posted",
      createdAt: Date.now(),
    };
    mockEntries = [entry, ...mockEntries];
    return mockDelay(entry);
  }
  return merPost<JournalEntry>(`${base(orgId)}/journal-entries`, body);
}

// ── Ledger & trial balance (functions) ─────────────────────────────────────
export async function getLedger(
  orgId: string,
  accountCode: string,
  period?: string
): Promise<LedgerView> {
  if (USE_MOCK) {
    const account = mockAccounts.find(
      a => a.code === accountCode
    ) as LedgerAccount;
    let balance = 0;
    let totalDebit = 0;
    let totalCredit = 0;
    const lines: LedgerLine[] = [];
    const entries = [...mockEntries]
      .filter(e => !period || e.period === period)
      .sort((a, b) => a.date - b.date);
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
    return mockDelay({
      account,
      lines,
      totalDebit,
      totalCredit,
      closingBalance: balance,
    });
  }
  return merGet<LedgerView>(`${base(orgId)}/ledger/${accountCode}`, {
    params: period ? { period } : {},
  });
}

export async function getTrialBalance(
  orgId: string,
  period?: string
): Promise<TrialBalance> {
  if (USE_MOCK) {
    const totals = new Map<string, TrialBalanceRow>();
    for (const entry of mockEntries) {
      if (period && entry.period !== period) continue;
      for (const line of entry.lines) {
        const row = totals.get(line.accountCode) ?? {
          accountCode: line.accountCode,
          name:
            mockAccounts.find(a => a.code === line.accountCode)?.name ??
            line.accountCode,
          totalDebit: 0,
          totalCredit: 0,
        };
        row.totalDebit += line.debit;
        row.totalCredit += line.credit;
        totals.set(line.accountCode, row);
      }
    }
    const rows = [...totals.values()].sort((a, b) =>
      a.accountCode < b.accountCode ? -1 : 1
    );
    return mockDelay({
      rows,
      totalDebit: rows.reduce((s, r) => s + r.totalDebit, 0),
      totalCredit: rows.reduce((s, r) => s + r.totalCredit, 0),
    });
  }
  return merGet<TrialBalance>(`${base(orgId)}/trial-balance`, {
    params: period ? { period } : {},
  });
}

// ── Periods (settings) ─────────────────────────────────────────────────────
export async function lockPeriod(
  orgId: string,
  period: string
): Promise<{ period: string; locked: true }> {
  if (USE_MOCK) {
    if (!mockLockedPeriods.includes(period)) {
      mockLockedPeriods = [...mockLockedPeriods, period];
    }
    return mockDelay({ period, locked: true as const });
  }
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
  if (USE_MOCK) {
    const issues: InputInvoiceIssue[] = [];
    if (!body.invoiceNumber.trim()) {
      issues.push({
        code: "missing-invoice-number",
        message: "Thiếu số hoá đơn đầu vào.",
      });
    }
    if (!/^\d{10}(-\d{3})?$/.test(body.supplierTaxCode.trim())) {
      issues.push({
        code: "invalid-tax-code",
        message: "Mã số thuế không đúng định dạng (10 số, hoặc 10 số + -NNN).",
      });
    }
    return mockDelay({
      valid: issues.length === 0,
      invoiceNumber: body.invoiceNumber,
      supplierTaxCode: body.supplierTaxCode,
      issues,
    });
  }
  return merPost<InputInvoiceValidation>(
    `${base(orgId)}/input-invoices/validate`,
    body
  );
}
