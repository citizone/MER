import {
  merGet,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// documents-approvals API surface (frontend Phase 4 — Operations).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// documents-approvals/domain/documents-approvals.ts): document
// records with versions, strictly sequential multi-step approval
// workflows, and record-based electronic signatures. A document may
// reference its source object (sourceType + sourceId) without owning
// it; approving the final step approves the document, any rejection
// stops the workflow immediately. The signature here is a RECORD
// (signer + timestamp + SHA-256 of the approved version's content) —
// it proves what content was approved inside MER; it is NOT a
// qualified digital signature (no certificates, no CA).
//
// ─────────────────────────────────────────────────────────────────────────────

export type DocumentStatus = "draft" | "in-approval" | "approved" | "rejected";

export interface DocumentRecord {
  id: string;
  tenantId: string;
  title: string;
  documentType: string;
  sourceType?: string;
  sourceId?: string;
  currentVersion: number;
  status: DocumentStatus;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface DocumentVersion {
  id: string;
  tenantId: string;
  documentId: string;
  version: number;
  content: string;
  contentHash: string;
  storageRef?: string;
  createdBy?: string;
  createdAt: number;
}

export type ApprovalStepStatus = "pending" | "approved" | "rejected";

export interface ApprovalStep {
  stepOrder: number;
  approverId?: string;
  role?: string;
  status: ApprovalStepStatus;
  decidedBy?: string;
  decidedAt?: number;
  note?: string;
}

export type ApprovalWorkflowStatus = "in-progress" | "approved" | "rejected";

export interface ApprovalWorkflow {
  id: string;
  tenantId: string;
  documentId: string;
  status: ApprovalWorkflowStatus;
  currentStep: number;
  steps: ApprovalStep[];
  createdAt: number;
  updatedAt: number;
}

export interface SignatureRecord {
  id: string;
  tenantId: string;
  documentId: string;
  workflowId: string;
  signerId: string;
  contentHash: string;
  version: number;
  algorithm: "SHA-256";
  signedAt: number;
}

export interface ApprovalStepInput {
  approverId?: string;
  role?: string;
}

const base = (orgId: string) => `/orgs/${orgId}/documents`;

export const docOrgId = (): string => getDefaultOrgId();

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

async function listOf<T>(path: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const data: any = await merGet<any>(path, { params });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

const DOC_ID = "e1111111-1111-4111-8111-111111111111";
const WF_ID = "e2222222-2222-4222-8222-222222222222";

// ── Documents (+ versions + signatures) ────────────────────────────────────
export interface DocumentBody {
  title: string;
  documentType: string;
  sourceType?: string;
  sourceId?: string;
  content: string;
  storageRef?: string;
}

export async function listDocuments(
  orgId: string,
  filter: {
    sourceType?: string;
    sourceId?: string;
    status?: DocumentStatus;
    documentType?: string;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DocumentRecord>> {
    return pageOf<DocumentRecord>(base(orgId), { ...filter, page, pageSize });
}

export async function getDocument(
  orgId: string,
  documentId: string
): Promise<DocumentRecord> {
    return merGet<DocumentRecord>(`${base(orgId)}/${documentId}`);
}

export async function createDocument(
  orgId: string,
  body: DocumentBody
): Promise<DocumentRecord> {
    return merPost<DocumentRecord>(base(orgId), body);
}

export async function listVersions(
  orgId: string,
  documentId: string
): Promise<DocumentVersion[]> {
    return listOf<DocumentVersion>(`${base(orgId)}/${documentId}/versions`);
}

export async function addVersion(
  orgId: string,
  documentId: string,
  body: { content: string; storageRef?: string }
): Promise<DocumentVersion> {
    return merPost<DocumentVersion>(`${base(orgId)}/${documentId}/versions`, body);
}

export async function listSignatures(
  orgId: string,
  documentId: string
): Promise<SignatureRecord[]> {
    return listOf<SignatureRecord>(`${base(orgId)}/${documentId}/signatures`);
}

// ── Approval workflows ─────────────────────────────────────────────────────
export async function listWorkflows(
  orgId: string,
  filter: { documentId?: string } = {}
): Promise<ApprovalWorkflow[]> {
    return listOf<ApprovalWorkflow>(`${base(orgId)}/approvals`, filter);
}

export async function getWorkflow(
  orgId: string,
  workflowId: string
): Promise<ApprovalWorkflow> {
    return merGet<ApprovalWorkflow>(`${base(orgId)}/approvals/${workflowId}`);
}

export async function startApproval(
  orgId: string,
  documentId: string,
  steps: ApprovalStepInput[]
): Promise<ApprovalWorkflow> {
    return merPost<ApprovalWorkflow>(`${base(orgId)}/${documentId}/approvals`, {
    steps,
  });
}

export async function decideWorkflow(
  orgId: string,
  workflowId: string,
  body: { decision: "approved" | "rejected"; note?: string }
): Promise<ApprovalWorkflow> {
    return merPost<ApprovalWorkflow>(`${base(orgId)}/approvals/${workflowId}/decide`, body);
}
