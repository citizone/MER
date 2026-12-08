import {
  merGet,
  merPost,
  merPut,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// support-warranty API surface (frontend Phase 5 — FE-14 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// support-warranty/domain/support-warranty.ts): every serialized
// product gets a serial record at sale time (POS / B2B / omnichannel
// register through the same service); a claim walks reported →
// diagnosed → in-repair → done (or rejected), the in/out-of-warranty
// decision prices the covered amount vs the customer charge, and an
// approved exchange swaps the unit — the old serial retires and the
// replacement inherits the remaining warranty. The exchange window is
// policy (per category), extended-warranty packs sell extra months,
// and support tickets carry an SLA deadline.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type SerialSourceType = "pos-order" | "b2b-order" | "omni-order" | "manual";
export type SerialStatus = "active" | "exchanged" | "retired";

export interface SerialRecord {
  id: string;
  tenantId: string;
  serial: string;
  sku: string;
  category?: string;
  customerId?: string;
  sourceType: SerialSourceType;
  sourceId?: string;
  parentSerialId?: string;
  soldAt: number;
  warrantyMonths: number;
  warrantyExpiresAt: number;
  status: SerialStatus;
  createdAt: number;
  updatedAt: number;
}

export type ClaimStatus =
  | "reported"
  | "diagnosed"
  | "in-repair"
  | "done"
  | "rejected";

export type ClaimIssueType =
  | "manufacturer-defect"
  | "accidental"
  | "wear"
  | "other";

export type ClaimOutcome = "repaired" | "replaced" | "rejected";

export interface WarrantyClaim {
  id: string;
  tenantId: string;
  number: string;
  serialId: string;
  customerId?: string;
  centerId?: string;
  issue: string;
  issueType: ClaimIssueType;
  status: ClaimStatus;
  inWarranty: boolean;
  diagnosis?: string;
  estimatedCost: number;
  actualCost?: number;
  coveredAmount: number;
  customerCharge: number;
  outcome?: ClaimOutcome;
  replacementSerialId?: string;
  rejectionReason?: string;
  reportedAt: number;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface WarrantyCenter {
  id: string;
  tenantId: string;
  name: string;
  address?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WarrantyPolicy {
  tenantId: string;
  exchangeWindowDays: number;
  categoryExchangeWindows: Record<string, number>;
  updatedAt: number;
}

export interface ExtendedWarrantyPack {
  id: string;
  tenantId: string;
  serialId: string;
  extraMonths: number;
  fee: number;
  soldAt: number;
  createdAt: number;
}

export type TicketPriority = "low" | "normal" | "high" | "urgent";
export type TicketStatus = "open" | "in-progress" | "resolved" | "closed";

export interface SupportTicket {
  id: string;
  tenantId: string;
  number: string;
  conversationId: string;
  orderId?: string;
  customerId?: string;
  subject: string;
  priority: TicketPriority;
  status: TicketStatus;
  slaDueAt: number;
  createdAt: number;
  updatedAt: number;
}

export type WarrantyCoverage =
  | "in-warranty"
  | "expired"
  | "exchanged"
  | "retired";

export interface SerialComponent {
  serial: string;
  sku: string;
  status: SerialStatus;
  warrantyExpiresAt: number;
}

export interface WarrantyLookup {
  serial: SerialRecord;
  coverage: WarrantyCoverage;
  components: SerialComponent[];
  claims: WarrantyClaim[];
}

const base = (orgId: string) => `/orgs/${orgId}/support`;

export const supportOrgId = (): string => getDefaultOrgId();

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
const SER1 = "ss111111-1111-4111-8111-111111111111";
const CLM1 = "sc111111-1111-4111-8111-111111111111";
const CTR1 = "sw111111-1111-4111-8111-111111111111";
const CUST = "c1111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;
const MONTH = 30 * 86400000;

let mockSerials: SerialRecord[] = [
  {
    id: SER1,
    tenantId: "mock",
    serial: "IMEI-356938035643809",
    sku: "DT-XIAOMI-14",
    category: "dien-thoai",
    customerId: CUST,
    sourceType: "pos-order",
    sourceId: "POS-2026-000123",
    soldAt: T0 - 60 * 86400000,
    warrantyMonths: 12,
    warrantyExpiresAt: T0 - 60 * 86400000 + 12 * MONTH,
    status: "active",
    createdAt: T0 - 60 * 86400000,
    updatedAt: T0 - 60 * 86400000,
  },
];

let mockClaims: WarrantyClaim[] = [
  {
    id: CLM1,
    tenantId: "mock",
    number: "WC-0001",
    serialId: SER1,
    customerId: CUST,
    centerId: CTR1,
    issue: "Màn hình sọc xanh khi mở máy lạnh",
    issueType: "manufacturer-defect",
    status: "diagnosed",
    inWarranty: true,
    diagnosis: "Lỗi panel — thay màn hình",
    estimatedCost: 1800000,
    coveredAmount: 1800000,
    customerCharge: 0,
    reportedAt: T0 - 86400000,
    createdAt: T0 - 86400000,
    updatedAt: T0,
  },
];

let mockCenters: WarrantyCenter[] = [
  {
    id: CTR1,
    tenantId: "mock",
    name: "Trung tâm bảo hành Quận 1",
    address: "123 Nguyễn Huệ, Q.1, TP.HCM",
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockPolicy: WarrantyPolicy = {
  tenantId: "mock",
  exchangeWindowDays: 30,
  categoryExchangeWindows: { "dien-thoai": 30, "phu-kien": 7 },
  updatedAt: T0,
};

let mockPacks: ExtendedWarrantyPack[] = [];

let mockTickets: SupportTicket[] = [
  {
    id: "st111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    number: "ST-0001",
    conversationId: "conv-8812",
    customerId: CUST,
    subject: "Khách hỏi tiến độ sửa chữa WC-0001",
    priority: "normal",
    status: "open",
    slaDueAt: T0 + 24 * 3600000,
    createdAt: T0,
    updatedAt: T0,
  },
];

// ── Centers ────────────────────────────────────────────────────────────────
export async function listCenters(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WarrantyCenter>> {
  if (USE_MOCK) return mockDelay(mockPage(mockCenters, page, pageSize));
  return pageOf<WarrantyCenter>(`${base(orgId)}/centers`, { page, pageSize });
}

export async function createCenter(
  orgId: string,
  body: { name: string; address?: string }
): Promise<WarrantyCenter> {
  if (USE_MOCK) {
    const center: WarrantyCenter = {
      id: `sw000000-0000-4000-8000-${String(mockCenters.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      name: body.name,
      address: body.address,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCenters = [...mockCenters, center];
    return mockDelay(center);
  }
  return merPost<WarrantyCenter>(`${base(orgId)}/centers`, body);
}

// ── Serials ────────────────────────────────────────────────────────────────
export interface SerialBody {
  serial: string;
  sku: string;
  category?: string;
  customerId?: string;
  sourceType?: SerialSourceType;
  sourceId?: string;
  parentSerial?: string;
  soldAt?: number;
  warrantyMonths?: number;
}

export async function listSerials(
  orgId: string,
  filter: { customerId?: string; sku?: string; status?: SerialStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SerialRecord>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockSerials.filter(
          s =>
            (!filter.customerId || s.customerId === filter.customerId) &&
            (!filter.sku || s.sku === filter.sku) &&
            (!filter.status || s.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<SerialRecord>(`${base(orgId)}/serials`, { ...filter, page, pageSize });
}

function buildSerial(body: SerialBody): SerialRecord {
  const soldAt = body.soldAt ?? Date.now();
  const months = body.warrantyMonths ?? 12;
  return {
    id: `ss000000-0000-4000-8000-${String(mockSerials.length + 1).padStart(12, "0")}`,
    tenantId: "mock",
    serial: body.serial,
    sku: body.sku,
    category: body.category,
    customerId: body.customerId,
    sourceType: body.sourceType ?? "manual",
    sourceId: body.sourceId,
    parentSerialId: body.parentSerial
      ? mockSerials.find(s => s.serial === body.parentSerial)?.id
      : undefined,
    soldAt,
    warrantyMonths: months,
    warrantyExpiresAt: soldAt + months * MONTH,
    status: "active",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function registerSerial(
  orgId: string,
  body: SerialBody
): Promise<SerialRecord> {
  if (USE_MOCK) {
    const record = buildSerial(body);
    mockSerials = [...mockSerials, record];
    return mockDelay(record);
  }
  return merPost<SerialRecord>(`${base(orgId)}/serials`, body);
}

export interface FromSaleBody {
  sourceType: SerialSourceType;
  sourceId: string;
  customerId?: string;
  soldAt?: number;
  lines: {
    serial: string;
    sku: string;
    category?: string;
    warrantyMonths?: number;
    parentSerial?: string;
  }[];
}

export async function registerSerialsFromSale(
  orgId: string,
  body: FromSaleBody
): Promise<SerialRecord[]> {
  if (USE_MOCK) {
    const records = body.lines.map(line =>
      buildSerial({
        ...line,
        sourceType: body.sourceType,
        sourceId: body.sourceId,
        customerId: body.customerId,
        soldAt: body.soldAt,
      })
    );
    mockSerials = [...mockSerials, ...records];
    return mockDelay(records);
  }
  return merPost<SerialRecord[]>(`${base(orgId)}/serials/from-sale`, body);
}

export async function lookupSerial(
  orgId: string,
  serial: string,
  at?: number
): Promise<WarrantyLookup> {
  if (USE_MOCK) {
    const record = mockSerials.find(s => s.serial === serial) as SerialRecord;
    const now = at ?? Date.now();
    const coverage: WarrantyCoverage =
      record.status === "exchanged"
        ? "exchanged"
        : record.status === "retired"
          ? "retired"
          : now <= record.warrantyExpiresAt
            ? "in-warranty"
            : "expired";
    return mockDelay({
      serial: record,
      coverage,
      components: mockSerials
        .filter(s => s.parentSerialId === record.id)
        .map(s => ({
          serial: s.serial,
          sku: s.sku,
          status: s.status,
          warrantyExpiresAt: s.warrantyExpiresAt,
        })),
      claims: mockClaims.filter(c => c.serialId === record.id),
    });
  }
  return merGet<WarrantyLookup>(
    `${base(orgId)}/lookup/${encodeURIComponent(serial)}`,
    { params: at ? { at } : {} }
  );
}

// ── Extended warranty packs ────────────────────────────────────────────────
export async function listPacks(
  orgId: string,
  filter: { serialId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ExtendedWarrantyPack>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockPacks.filter(p => !filter.serialId || p.serialId === filter.serialId),
        page,
        pageSize
      )
    );
  }
  return pageOf<ExtendedWarrantyPack>(`${base(orgId)}/packs`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function sellExtendedWarranty(
  orgId: string,
  serialId: string,
  body: { extraMonths: number; fee: number }
): Promise<ExtendedWarrantyPack> {
  if (USE_MOCK) {
    const pack: ExtendedWarrantyPack = {
      id: `sp000000-0000-4000-8000-${String(mockPacks.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      serialId,
      extraMonths: body.extraMonths,
      fee: body.fee,
      soldAt: Date.now(),
      createdAt: Date.now(),
    };
    mockPacks = [...mockPacks, pack];
    mockSerials = mockSerials.map(s =>
      s.id === serialId
        ? {
            ...s,
            warrantyMonths: s.warrantyMonths + body.extraMonths,
            warrantyExpiresAt: s.warrantyExpiresAt + body.extraMonths * MONTH,
            updatedAt: Date.now(),
          }
        : s
    );
    return mockDelay(pack);
  }
  return merPost<ExtendedWarrantyPack>(
    `${base(orgId)}/serials/${serialId}/extended-warranty`,
    body
  );
}

// ── Policy (settings) ──────────────────────────────────────────────────────
export async function getPolicy(orgId: string): Promise<WarrantyPolicy> {
  if (USE_MOCK) return mockDelay({ ...mockPolicy });
  return merGet<WarrantyPolicy>(`${base(orgId)}/policy`);
}

export async function updatePolicy(
  orgId: string,
  body: {
    exchangeWindowDays: number;
    categoryExchangeWindows: Record<string, number>;
  }
): Promise<WarrantyPolicy> {
  if (USE_MOCK) {
    mockPolicy = { ...mockPolicy, ...body, updatedAt: Date.now() };
    return mockDelay({ ...mockPolicy });
  }
  return merPut<WarrantyPolicy>(`${base(orgId)}/policy`, body);
}

// ── Claims ─────────────────────────────────────────────────────────────────
export async function listClaims(
  orgId: string,
  filter: { serialId?: string; customerId?: string; status?: ClaimStatus; centerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<WarrantyClaim>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockClaims.filter(
          c =>
            (!filter.serialId || c.serialId === filter.serialId) &&
            (!filter.customerId || c.customerId === filter.customerId) &&
            (!filter.status || c.status === filter.status) &&
            (!filter.centerId || c.centerId === filter.centerId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<WarrantyClaim>(`${base(orgId)}/claims`, { ...filter, page, pageSize });
}

export async function createClaim(
  orgId: string,
  body: {
    serial: string;
    issue: string;
    issueType?: ClaimIssueType;
    centerId?: string;
    reportedAt?: number;
  }
): Promise<WarrantyClaim> {
  if (USE_MOCK) {
    const record = mockSerials.find(s => s.serial === body.serial) as SerialRecord;
    const claim: WarrantyClaim = {
      id: `sc000000-0000-4000-8000-${String(mockClaims.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `WC-${String(mockClaims.length + 1).padStart(4, "0")}`,
      serialId: record.id,
      customerId: record.customerId,
      centerId: body.centerId,
      issue: body.issue,
      issueType: body.issueType ?? "other",
      status: "reported",
      inWarranty: Date.now() <= record.warrantyExpiresAt,
      estimatedCost: 0,
      coveredAmount: 0,
      customerCharge: 0,
      reportedAt: body.reportedAt ?? Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockClaims = [...mockClaims, claim];
    return mockDelay(claim);
  }
  return merPost<WarrantyClaim>(`${base(orgId)}/claims`, body);
}

function patchClaim(claimId: string, patch: Partial<WarrantyClaim>): WarrantyClaim {
  mockClaims = mockClaims.map(c =>
    c.id === claimId ? { ...c, ...patch, updatedAt: Date.now() } : c
  );
  return mockClaims.find(c => c.id === claimId) as WarrantyClaim;
}

export async function diagnoseClaim(
  orgId: string,
  claimId: string,
  body: { diagnosis: string; estimatedCost?: number }
): Promise<WarrantyClaim> {
  if (USE_MOCK) {
    const claim = mockClaims.find(c => c.id === claimId) as WarrantyClaim;
    const estimated = body.estimatedCost ?? 0;
    return mockDelay(
      patchClaim(claimId, {
        status: "diagnosed",
        diagnosis: body.diagnosis,
        estimatedCost: estimated,
        coveredAmount: claim.inWarranty ? estimated : 0,
        customerCharge: claim.inWarranty ? 0 : estimated,
      })
    );
  }
  return merPost<WarrantyClaim>(`${base(orgId)}/claims/${claimId}/diagnose`, body);
}

export async function startRepair(
  orgId: string,
  claimId: string
): Promise<WarrantyClaim> {
  if (USE_MOCK) return mockDelay(patchClaim(claimId, { status: "in-repair" }));
  return merPost<WarrantyClaim>(`${base(orgId)}/claims/${claimId}/start-repair`, {});
}

export async function completeClaim(
  orgId: string,
  claimId: string,
  actualCost: number
): Promise<WarrantyClaim> {
  if (USE_MOCK) {
    const claim = mockClaims.find(c => c.id === claimId) as WarrantyClaim;
    return mockDelay(
      patchClaim(claimId, {
        status: "done",
        outcome: "repaired",
        actualCost,
        coveredAmount: claim.inWarranty ? actualCost : claim.coveredAmount,
        customerCharge: claim.inWarranty ? 0 : actualCost - claim.coveredAmount,
        completedAt: Date.now(),
      })
    );
  }
  return merPost<WarrantyClaim>(`${base(orgId)}/claims/${claimId}/complete`, {
    actualCost,
  });
}

export async function rejectClaim(
  orgId: string,
  claimId: string,
  reason: string
): Promise<WarrantyClaim> {
  if (USE_MOCK) {
    return mockDelay(
      patchClaim(claimId, {
        status: "rejected",
        outcome: "rejected",
        rejectionReason: reason,
        completedAt: Date.now(),
      })
    );
  }
  return merPost<WarrantyClaim>(`${base(orgId)}/claims/${claimId}/reject`, { reason });
}

export async function approveExchange(
  orgId: string,
  claimId: string,
  replacementSerial?: string
): Promise<WarrantyClaim> {
  if (USE_MOCK) {
    return mockDelay(
      patchClaim(claimId, {
        status: "done",
        outcome: "replaced",
        completedAt: Date.now(),
      })
    );
  }
  return merPost<WarrantyClaim>(`${base(orgId)}/claims/${claimId}/approve-exchange`, {
    replacementSerial,
  });
}

// ── Support tickets ────────────────────────────────────────────────────────
export async function listTickets(
  orgId: string,
  filter: { status?: TicketStatus; customerId?: string; priority?: TicketPriority } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SupportTicket>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockTickets.filter(
          t =>
            (!filter.status || t.status === filter.status) &&
            (!filter.customerId || t.customerId === filter.customerId) &&
            (!filter.priority || t.priority === filter.priority)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<SupportTicket>(`${base(orgId)}/tickets`, { ...filter, page, pageSize });
}

export async function createTicketFromConversation(
  orgId: string,
  body: {
    conversationId: string;
    orderId?: string;
    customerId?: string;
    subject: string;
    priority?: TicketPriority;
  }
): Promise<SupportTicket> {
  if (USE_MOCK) {
    const ticket: SupportTicket = {
      id: `st000000-0000-4000-8000-${String(mockTickets.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `ST-${String(mockTickets.length + 1).padStart(4, "0")}`,
      conversationId: body.conversationId,
      orderId: body.orderId,
      customerId: body.customerId,
      subject: body.subject,
      priority: body.priority ?? "normal",
      status: "open",
      slaDueAt: Date.now() + 24 * 3600000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockTickets = [...mockTickets, ticket];
    return mockDelay(ticket);
  }
  return merPost<SupportTicket>(`${base(orgId)}/tickets/from-conversation`, body);
}

async function ticketAction(
  orgId: string,
  ticketId: string,
  action: "start" | "resolve" | "close",
  next: TicketStatus
): Promise<SupportTicket> {
  if (USE_MOCK) {
    mockTickets = mockTickets.map(t =>
      t.id === ticketId ? { ...t, status: next, updatedAt: Date.now() } : t
    );
    return mockDelay(mockTickets.find(t => t.id === ticketId) as SupportTicket);
  }
  return merPost<SupportTicket>(`${base(orgId)}/tickets/${ticketId}/${action}`, {});
}

export const startTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "start", "in-progress");
export const resolveTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "resolve", "resolved");
export const closeTicket = (orgId: string, ticketId: string) =>
  ticketAction(orgId, ticketId, "close", "closed");
