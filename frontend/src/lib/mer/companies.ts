import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
let mockCompanies: Company[] = [
  {
    id: "c1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    code: "MER-HCM",
    name: "MER Sài Gòn",
    taxCode: "0312345678",
    status: "active",
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
  {
    id: "c2222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    code: "MER-HN",
    name: "MER Hà Nội",
    taxCode: "0109876543",
    parentCompanyId: "c1111111-1111-4111-8111-111111111111",
    status: "active",
    createdAt: 1732100000000,
    updatedAt: 1732100000000,
  },
];

let mockIntercompany: IntercompanyTransaction[] = [
  {
    id: "c3333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    fromCompanyId: mockCompanies[0].id,
    toCompanyId: mockCompanies[1].id,
    type: "sale",
    amount: 120000000,
    date: 1733000000000,
    reference: "IC-2024-001",
    mirrorNote:
      "MER Hà Nội ghi nhận mua hàng nội bộ 120.000.000 ₫ từ MER Sài Gòn.",
    createdAt: 1733000000000,
  },
];

// ── Companies (functions) ──────────────────────────────────────────────────
export async function listCompanies(
  orgId: string,
  filter: { status?: CompanyStatus; parentCompanyId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Company>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockCompanies.filter(
          c =>
            (!filter.status || c.status === filter.status) &&
            (!filter.parentCompanyId ||
              c.parentCompanyId === filter.parentCompanyId)
        ),
        page,
        pageSize
      )
    );
  }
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
  if (USE_MOCK) {
    const company: Company = {
      id: `c4444444-4444-4444-8444-${String(mockCompanies.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCompanies = [...mockCompanies, company];
    return mockDelay(company);
  }
  return merPost<Company>(`${base(orgId)}`, body);
}

export async function getCompany(
  orgId: string,
  companyId: string
): Promise<Company> {
  if (USE_MOCK) {
    return mockDelay(mockCompanies.find(c => c.id === companyId) as Company);
  }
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
  if (USE_MOCK) {
    mockCompanies = mockCompanies.map(c =>
      c.id === companyId ? { ...c, ...body, updatedAt: Date.now() } : c
    );
    return mockDelay(mockCompanies.find(c => c.id === companyId) as Company);
  }
  return merPatch<Company>(`${base(orgId)}/${companyId}`, body);
}

export async function listSubsidiaries(
  orgId: string,
  companyId: string
): Promise<Company[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockCompanies.filter(c => c.parentCompanyId === companyId)
    );
  }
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
  if (USE_MOCK) {
    const tx: IntercompanyTransaction = {
      id: `c5555555-5555-4555-8555-${String(mockIntercompany.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      date: body.date ?? Date.now(),
      mirrorNote: "Ghi nhận đối ứng tại công ty nhận (mock).",
      createdAt: Date.now(),
    };
    mockIntercompany = [tx, ...mockIntercompany];
    return mockDelay(tx);
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockIntercompany.filter(
          t =>
            (!filter.fromCompanyId || t.fromCompanyId === filter.fromCompanyId) &&
            (!filter.toCompanyId || t.toCompanyId === filter.toCompanyId) &&
            (!filter.type || t.type === filter.type)
        ),
        page,
        pageSize
      )
    );
  }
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
  if (USE_MOCK) {
    const rows: ConsolidationRow[] = [
      { accountCode: "111", name: "Tiền mặt", totalDebit: 850000000, totalCredit: 620000000 },
      { accountCode: "131", name: "Phải thu khách hàng", totalDebit: 430000000, totalCredit: 380000000 },
      { accountCode: "511", name: "Doanh thu bán hàng", totalDebit: 0, totalCredit: 1280000000 },
      { accountCode: "632", name: "Giá vốn hàng bán", totalDebit: 1000000000, totalCredit: 0 },
    ];
    const totalDebit = rows.reduce((s, r) => s + r.totalDebit, 0);
    const totalCredit = rows.reduce((s, r) => s + r.totalCredit, 0);
    return mockDelay({
      orgIds,
      rows,
      totalDebit,
      totalCredit,
      balanced: totalDebit === totalCredit,
      generatedAt: Date.now(),
    });
  }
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
  if (USE_MOCK) {
    const tx: IntercompanyTransaction = {
      id: `c6666666-6666-4666-8666-${String(mockIntercompany.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      fromCompanyId: body.fromCompanyId,
      toCompanyId: body.toCompanyId,
      type: "other",
      amount: Math.round(body.netPoints * body.pointsToVnd),
      date: Date.now(),
      reference: body.reference ?? `POINTS-${body.chainId}`,
      note: `Quyết toán điểm chuỗi ${body.chainId}: ${body.netPoints} điểm × ${body.pointsToVnd} ₫/điểm.`,
      mirrorNote: "Ghi nhận quyết toán điểm tại công ty nhận (mock).",
      createdAt: Date.now(),
    };
    mockIntercompany = [tx, ...mockIntercompany];
    return mockDelay(tx);
  }
  return merPost<IntercompanyTransaction>(
    `${base(orgId)}/points-settlements`,
    body
  );
}
