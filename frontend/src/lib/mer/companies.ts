import {
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// multi-company API surface (frontend Phase 3 — system group screens).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/multi-company/
// domain/multi-company.ts): the registry of subsidiaries and branches
// inside one tenant, their ownership relations, intercompany
// transaction records, and a reduced consolidated report.
//
// Consolidation honesty (from the backend domain doc): the report is
// a plain SUM of the trial balances of the given org ids —
// intercompany eliminations are NOT performed, ownership percentages
// and minority interests are not modelled. The screens repeat that
// note instead of presenting the sum as a statutory consolidation.
//
// ─────────────────────────────────────────────────────────────────────────────

export type CompanyStatus = "active" | "inactive";

export interface Company {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  taxCode?: string;
  parentCompanyId?: string;
  status: CompanyStatus;
  createdAt: number;
  updatedAt: number;
}

export type IntercompanyTransactionType =
  | "sale"
  | "purchase"
  | "loan"
  | "service"
  | "dividend"
  | "other";

export interface IntercompanyTransaction {
  id: string;
  tenantId: string;
  fromCompanyId: string;
  toCompanyId: string;
  type: IntercompanyTransactionType;
  amount: number;
  date: number;
  reference?: string;
  note?: string;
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
  orgIds: string[];
  rows: ConsolidationRow[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
  generatedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/companies`;

export const companiesOrgId = (): string => getDefaultOrgId();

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

// ── Companies (functions) ──────────────────────────────────────────────────
export async function listCompanies(
  orgId: string,
  filter: { status?: CompanyStatus; parentCompanyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Company>> {
    return pageOf<Company>(`${base(orgId)}`, { ...filter, page, pageSize });
}

export async function registerCompany(
  orgId: string,
  body: {
    code: string;
    name: string;
    taxCode?: string;
    parentCompanyId?: string;
  }
): Promise<Company> {
    return merPost<Company>(`${base(orgId)}`, body);
}

export async function getCompany(
  orgId: string,
  companyId: string
): Promise<Company> {
    return merGet<Company>(`${base(orgId)}/${companyId}`);
}

export async function updateCompany(
  orgId: string,
  companyId: string,
  body: {
    name?: string;
    taxCode?: string;
    parentCompanyId?: string;
    status?: CompanyStatus;
  }
): Promise<Company> {
    return merPatch<Company>(`${base(orgId)}/${companyId}`, body);
}

export async function listSubsidiaries(
  orgId: string,
  companyId: string
): Promise<Company[]> {
    const data: any = await merGet<any>(`${base(orgId)}/${companyId}/subsidiaries`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Intercompany transactions (functions) ──────────────────────────────────
export async function recordIntercompanyTransaction(
  orgId: string,
  body: {
    fromCompanyId: string;
    toCompanyId: string;
    type: IntercompanyTransactionType;
    amount: number;
    date?: number;
    reference?: string;
    note?: string;
  }
): Promise<IntercompanyTransaction> {
    return merPost<IntercompanyTransaction>(
    `${base(orgId)}/intercompany-transactions`,
    body
  );
}

export async function listIntercompanyTransactions(
  orgId: string,
  filter: {
    fromCompanyId?: string;
    toCompanyId?: string;
    type?: IntercompanyTransactionType;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<IntercompanyTransaction>> {
    return pageOf<IntercompanyTransaction>(
    `${base(orgId)}/intercompany-transactions`,
    { ...filter, page, pageSize }
  );
}

// ── Consolidation (functions) ──────────────────────────────────────────────
export async function consolidate(
  orgId: string,
  orgIds: string[],
  period?: string
): Promise<ConsolidationReport> {
    return merPost<ConsolidationReport>(`${base(orgId)}/consolidation`, {
    orgIds,
    period,
  });
}

// ── Chain points settlements (functions, GAP-17) ───────────────────────────
export async function recordPointsSettlement(
  orgId: string,
  body: {
    chainId: string;
    fromCompanyId: string;
    toCompanyId: string;
    netPoints: number;
    pointsToVnd: number;
    reference?: string;
  }
): Promise<IntercompanyTransaction> {
    return merPost<IntercompanyTransaction>(
    `${base(orgId)}/points-settlements`,
    body
  );
}
