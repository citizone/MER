import {
  merGet,
  merPost,
  merPut,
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

function pageResult<T>(data: any, page: number, pageSize: number): PageResult<T> {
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


// ── Centers ────────────────────────────────────────────────────────────────
export async function listCenters(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WarrantyCenter>> {
    const data: any = await merGet<any>(`${base(orgId)}/centers`, { params: { page, pageSize } });
    return pageResult<WarrantyCenter>(data, page, pageSize);
}

export async function createCenter(
  orgId: string,
  body: { name: string; address?: string }
): Promise<WarrantyCenter> {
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
    const data: any = await merGet<any>(`${base(orgId)}/serials`, { params: { ...filter, page, pageSize } });
    return pageResult<SerialRecord>(data, page, pageSize);
}


export async function registerSerial(
  orgId: string,
  body: SerialBody
): Promise<SerialRecord> {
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
    return merPost<SerialRecord[]>(`${base(orgId)}/serials/from-sale`, body);
}

export async function lookupSerial(
  orgId: string,
  serial: string,
  at?: number
): Promise<WarrantyLookup> {
    const encodedSerial = encodeURIComponent(serial);
    return merGet<WarrantyLookup>(
    `${base(orgId)}/lookup/${encodeURIComponent(encodedSerial)}`,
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
    const data: any = await merGet<any>(`${base(orgId)}/packs`, { params: {
    ...filter,
    page,
    pageSize,
  } });
    return pageResult<ExtendedWarrantyPack>(data, page, pageSize);
}

export async function sellExtendedWarranty(
  orgId: string,
  serialId: string,
  body: { extraMonths: number; fee: number }
): Promise<ExtendedWarrantyPack> {
    return merPost<ExtendedWarrantyPack>(
    `${base(orgId)}/serials/${encodeURIComponent(serialId)}/extended-warranty`,
    body
  );
}

// ── Policy (settings) ──────────────────────────────────────────────────────
export async function getPolicy(orgId: string): Promise<WarrantyPolicy> {
    return merGet<WarrantyPolicy>(`${base(orgId)}/policy`);
}

export async function updatePolicy(
  orgId: string,
  body: {
    exchangeWindowDays: number;
    categoryExchangeWindows: Record<string, number>;
  }
): Promise<WarrantyPolicy> {
    return merPut<WarrantyPolicy>(`${base(orgId)}/policy`, body);
}

// ── Claims ─────────────────────────────────────────────────────────────────
export async function listClaims(
  orgId: string,
  filter: { serialId?: string; customerId?: string; status?: ClaimStatus; centerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<WarrantyClaim>> {
    const data: any = await merGet<any>(`${base(orgId)}/claims`, { params: { ...filter, page, pageSize } });
    return pageResult<WarrantyClaim>(data, page, pageSize);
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
    return merPost<WarrantyClaim>(`${base(orgId)}/claims`, body);
}


export async function diagnoseClaim(
  orgId: string,
  claimId: string,
  body: { diagnosis: string; estimatedCost?: number }
): Promise<WarrantyClaim> {
    return merPost<WarrantyClaim>(`${base(orgId)}/claims/${encodeURIComponent(claimId)}/diagnose`, body);
}

export async function startRepair(
  orgId: string,
  claimId: string
): Promise<WarrantyClaim> {
    return merPost<WarrantyClaim>(`${base(orgId)}/claims/${encodeURIComponent(claimId)}/start-repair`, {});
}

export async function completeClaim(
  orgId: string,
  claimId: string,
  actualCost: number
): Promise<WarrantyClaim> {
    return merPost<WarrantyClaim>(`${base(orgId)}/claims/${encodeURIComponent(claimId)}/complete`, {
    actualCost,
  });
}

export async function rejectClaim(
  orgId: string,
  claimId: string,
  reason: string
): Promise<WarrantyClaim> {
    return merPost<WarrantyClaim>(`${base(orgId)}/claims/${encodeURIComponent(claimId)}/reject`, { reason });
}

export async function approveExchange(
  orgId: string,
  claimId: string,
  replacementSerial?: string
): Promise<WarrantyClaim> {
    return merPost<WarrantyClaim>(`${base(orgId)}/claims/${encodeURIComponent(claimId)}/approve-exchange`, {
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
    const data: any = await merGet<any>(`${base(orgId)}/tickets`, { params: { ...filter, page, pageSize } });
    return pageResult<SupportTicket>(data, page, pageSize);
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
    return merPost<SupportTicket>(`${base(orgId)}/tickets/from-conversation`, body);
}


// NOTE: the backend exposes no ticket status-transition endpoint yet
// (open → in-progress → resolved → closed); tickets are create/list only
// here until that route lands. Do not invent client-side transitions.

// ── SLA alerts / satisfaction surveys / reply suggestions (UP26) ───────────
export interface SlaAlert {
  number: string;
  subject: string;
  priority: TicketPriority;
  status: TicketStatus;
  slaDueAt: number;
  overdue: boolean;
  minutesRemaining: number;
}
export async function slaAlerts(
  orgId: string,
  withinHours = 4
): Promise<{ overdue: number; alerts: SlaAlert[] }> {
  return merGet(`${base(orgId)}/sla-alerts`, { params: { withinHours } });
}
export interface SurveySummary {
  total: number;
  submitted: number;
  pending: number;
  averageScore: number | null;
}
export async function surveySummary(orgId: string): Promise<SurveySummary> {
  return merGet<SurveySummary>(`${base(orgId)}/surveys/summary`);
}
export async function createClaimSurvey(
  orgId: string,
  claimId: string
): Promise<Record<string, unknown>> {
  return merPost(`${base(orgId)}/claims/${encodeURIComponent(claimId)}/survey`, {});
}
export interface ReplySuggestion {
  number: string;
  issue: string;
  diagnosis?: string;
  suggestedReply: string;
}
export async function replySuggestions(
  orgId: string,
  issue: string
): Promise<{ suggestions: ReplySuggestion[] }> {
  return merPost(`${base(orgId)}/reply-suggestions`, { issue });
}
export async function lookupWarranty(
  orgId: string,
  body: { phone?: string; serial?: string }
): Promise<{ matchedBy: string; results: WarrantyLookup[] }> {
  return merPost(`${base(orgId)}/lookup`, body);
}
