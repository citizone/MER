import {
  merGet,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// industry-packs API surface (frontend Phase 5 — Industry, FE-13 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/industry-packs/
// domain/industry-packs.ts): packs are platform-shipped templates —
// each names the modules a trade needs, the settings those modules
// should start with and the seed datasets to load. Applying a pack is
// recorded per tenant with a full settings snapshot (frozen, so a
// later template change never rewrites a running tenant); applying
// the same pack twice is idempotent, and the tenant configuration
// merges live applications in application order.
//
// The screens: the pack catalogue, a side-by-side compare, the
// tenant's effective configuration, and the application history.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export interface IndustryPack {
  code: string;
  name: string;
  industry: string;
  description: string;
  recommendedModules: string[];
  settings: Record<string, unknown>;
  seedDatasets: string[];
}

export type PackApplicationStatus = "applied" | "superseded";

export interface PackApplication {
  id: string;
  tenantId: string;
  packCode: string;
  status: PackApplicationStatus;
  enabledModules: string[];
  appliedSettings: Record<string, unknown>;
  appliedBy?: string;
  createdAt: number;
}

export interface PackSettingDiff {
  key: string;
  a: unknown;
  b: unknown;
}

export interface PackComparison {
  a: string;
  b: string;
  modulesOnlyInA: string[];
  modulesOnlyInB: string[];
  commonModules: string[];
  settingDiffs: PackSettingDiff[];
}

export interface TenantConfiguration {
  tenantId: string;
  applications: PackApplication[];
  enabledModules: string[];
  settings: Record<string, unknown>;
}

const base = (orgId: string) => `/orgs/${orgId}/industry-packs`;

export const industryPacksOrgId = (): string => getDefaultOrgId();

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

// ── Mock fixtures (USE_MOCK only) — trimmed mirrors of the templates ──────
const T0 = 1733500000000;

const mockPacks: IndustryPack[] = [
  {
    code: "retail-electronics",
    name: "Bán lẻ điện máy & điện thoại",
    industry: "retail",
    description:
      "Chuỗi bán lẻ điện máy/điện thoại: POS, kho theo serial/IMEI, trả góp, thu cũ đổi mới và bảo hành tại quầy.",
    recommendedModules: [
      "catalog-inventory",
      "pos-sales",
      "customer-crm",
      "trade-in",
      "support-warranty",
      "finance-receivables",
      "accounting",
    ],
    settings: {
      "pos-sales.requireSerialOnSale": true,
      "catalog-inventory.trackSerials": true,
      "support-warranty.defaultWarrantyMonths": 12,
    },
    seedDatasets: ["electronics-categories", "phone-brands", "warranty-policies"],
  },
  {
    code: "fnb",
    name: "Nhà hàng & quán cà phê (F&B)",
    industry: "fnb",
    description:
      "Vận hành F&B: sơ đồ bàn theo khu vực, phiếu bếp theo món, định lượng nguyên liệu (BOM món) và đối soát ca.",
    recommendedModules: [
      "catalog-inventory",
      "pos-sales",
      "fnb-kitchen",
      "customer-crm",
      "accounting",
    ],
    settings: {
      "fnb-kitchen.requireRecipeForDishes": true,
      "pos-sales.defaultVatRate": 0.08,
    },
    seedDatasets: ["fnb-menu-categories", "dining-areas"],
  },
  {
    code: "services",
    name: "Dịch vụ & đặt lịch",
    industry: "services",
    description:
      "Kinh doanh dịch vụ theo lịch hẹn: danh mục dịch vụ, đặt lịch theo nhân viên/nguồn lực, nhắc lịch và hoa hồng.",
    recommendedModules: [
      "services-booking",
      "customer-crm",
      "hrm-payroll",
      "accounting",
    ],
    settings: {
      "services-booking.defaultReminderOffsetMinutes": 120,
      "services-booking.defaultReminderChannel": "zalo",
    },
    seedDatasets: ["service-categories"],
  },
  {
    code: "manufacturing",
    name: "Sản xuất nhỏ & gia công",
    industry: "manufacturing",
    description:
      "Sản xuất theo định mức: BOM nhiều cấp, lệnh sản xuất, QC tại xưởng và quản lý tài sản/máy móc kèm lịch bảo trì.",
    recommendedModules: [
      "catalog-inventory",
      "manufacturing-quality",
      "assets-maintenance",
      "purchasing",
      "accounting",
    ],
    settings: {
      "manufacturing-quality.qcRequiredBeforeCompletion": true,
      "assets-maintenance.defaultDepreciationMonths": 60,
    },
    seedDatasets: ["manufacturing-categories"],
  },
];

let mockApplications: PackApplication[] = [
  {
    id: "pa111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    packCode: "retail-electronics",
    status: "applied",
    enabledModules: [...mockPacks[0].recommendedModules],
    appliedSettings: { ...mockPacks[0].settings },
    appliedBy: "admin",
    createdAt: T0,
  },
];

// ── Pack catalogue ─────────────────────────────────────────────────────────
export async function listPacks(orgId: string): Promise<IndustryPack[]> {
  if (USE_MOCK) return mockDelay([...mockPacks]);
  const data: any = await merGet<any>(base(orgId));
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getPack(orgId: string, code: string): Promise<IndustryPack> {
  if (USE_MOCK) {
    return mockDelay(mockPacks.find(p => p.code === code) as IndustryPack);
  }
  return merGet<IndustryPack>(`${base(orgId)}/${code}`);
}

export async function comparePacks(
  orgId: string,
  a: string,
  b: string
): Promise<PackComparison> {
  if (USE_MOCK) {
    const pa = mockPacks.find(p => p.code === a) as IndustryPack;
    const pb = mockPacks.find(p => p.code === b) as IndustryPack;
    const setA = new Set(pa.recommendedModules);
    const setB = new Set(pb.recommendedModules);
    const keys = new Set([...Object.keys(pa.settings), ...Object.keys(pb.settings)]);
    const settingDiffs: PackSettingDiff[] = [];
    keys.forEach(key => {
      if (JSON.stringify(pa.settings[key]) !== JSON.stringify(pb.settings[key])) {
        settingDiffs.push({ key, a: pa.settings[key], b: pb.settings[key] });
      }
    });
    return mockDelay({
      a,
      b,
      modulesOnlyInA: pa.recommendedModules.filter(s => !setB.has(s)),
      modulesOnlyInB: pb.recommendedModules.filter(s => !setA.has(s)),
      commonModules: pa.recommendedModules.filter(s => setB.has(s)),
      settingDiffs,
    });
  }
  return merGet<PackComparison>(`${base(orgId)}/compare`, { params: { a, b } });
}

export async function applyPack(
  orgId: string,
  code: string,
  actorId?: string
): Promise<PackApplication> {
  if (USE_MOCK) {
    const live = mockApplications.find(
      x => x.packCode === code && x.status === "applied"
    );
    if (live) return mockDelay(live);
    mockApplications = mockApplications.map(x =>
      x.packCode === code ? { ...x, status: "superseded" as const } : x
    );
    const pack = mockPacks.find(p => p.code === code) as IndustryPack;
    const application: PackApplication = {
      id: `pa000000-0000-4000-8000-${String(mockApplications.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      packCode: code,
      status: "applied",
      enabledModules: [...pack.recommendedModules],
      appliedSettings: { ...pack.settings },
      appliedBy: actorId,
      createdAt: Date.now(),
    };
    mockApplications = [...mockApplications, application];
    return mockDelay(application);
  }
  return merPost<PackApplication>(`${base(orgId)}/${code}/apply`, { actorId });
}

// ── Tenant configuration + application history ─────────────────────────────
export async function getConfiguration(
  orgId: string
): Promise<TenantConfiguration> {
  if (USE_MOCK) {
    const applications = mockApplications
      .filter(a => a.status === "applied")
      .sort((x, y) => x.createdAt - y.createdAt);
    const settings: Record<string, unknown> = {};
    const enabledModules: string[] = [];
    for (const application of applications) {
      Object.assign(settings, application.appliedSettings);
      for (const slug of application.enabledModules) {
        if (!enabledModules.includes(slug)) enabledModules.push(slug);
      }
    }
    return mockDelay({ tenantId: "mock", applications, enabledModules, settings });
  }
  return merGet<TenantConfiguration>(`${base(orgId)}/configuration`);
}

export async function listApplications(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PackApplication>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        [...mockApplications].sort((a, b) => a.createdAt - b.createdAt),
        page,
        pageSize
      )
    );
  }
  return pageOf<PackApplication>(`${base(orgId)}/applications`, { page, pageSize });
}
