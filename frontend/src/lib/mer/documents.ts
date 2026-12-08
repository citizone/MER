import {
  merGet,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const DOC_ID = "e1111111-1111-4111-8111-111111111111";
const WF_ID = "e2222222-2222-4222-8222-222222222222";

let mockDocuments: DocumentRecord[] = [
  {
    id: DOC_ID,
    tenantId: "mock",
    title: "Hợp đồng cung cấp hàng Q1/2027",
    documentType: "contract",
    sourceType: "supplier",
    currentVersion: 2,
    status: "in-approval",
    createdBy: "mua-hang-1",
    createdAt: 1733000000000,
    updatedAt: 1733600000000,
  },
  {
    id: "e1313131-3131-4131-8131-313131313131",
    tenantId: "mock",
    title: "Chính sách đổi trả 2027",
    documentType: "policy",
    currentVersion: 1,
    status: "approved",
    createdAt: 1732000000000,
    updatedAt: 1732500000000,
  },
];

let mockVersions: DocumentVersion[] = [
  {
    id: "e3333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    documentId: DOC_ID,
    version: 1,
    content: "Điều 1: Phạm vi cung cấp… (bản đầu)",
    contentHash: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    createdAt: 1733000000000,
  },
  {
    id: "e3434343-4343-4434-8434-343434343434",
    tenantId: "mock",
    documentId: DOC_ID,
    version: 2,
    content: "Điều 1: Phạm vi cung cấp… Điều 5: Thanh toán trong 30 ngày.",
    contentHash: "2c26b46b68ffc68ff99b453c1d304134f3677516599b250b0d0e4b0b0e4b0e4b",
    createdAt: 1733500000000,
  },
];

let mockWorkflows: ApprovalWorkflow[] = [
  {
    id: WF_ID,
    tenantId: "mock",
    documentId: DOC_ID,
    status: "in-progress",
    currentStep: 2,
    steps: [
      {
        stepOrder: 1,
        role: "truong-phong-mua",
        status: "approved",
        decidedBy: "mua-lead",
        decidedAt: 1733550000000,
      },
      { stepOrder: 2, approverId: "giam-doc", status: "pending" },
    ],
    createdAt: 1733520000000,
    updatedAt: 1733550000000,
  },
];

let mockSignatures: SignatureRecord[] = [
  {
    id: "e5555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    documentId: "e1313131-3131-4131-8131-313131313131",
    workflowId: "e2424242-4242-4424-8424-242424242424",
    signerId: "giam-doc",
    contentHash: "fcde2b2edba56bf408601fb721fe9b5c338d18d0d0e4b0e4b0e4b0e4b0e4b0e",
    version: 1,
    algorithm: "SHA-256",
    signedAt: 1732500000000,
  },
];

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
  if (USE_MOCK) {
    const items = mockDocuments.filter(
      d =>
        (!filter.status || d.status === filter.status) &&
        (!filter.documentType || d.documentType === filter.documentType) &&
        (!filter.sourceType || d.sourceType === filter.sourceType) &&
        (!filter.sourceId || d.sourceId === filter.sourceId)
    );
    const total = items.length;
    return mockDelay({
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  }
  return pageOf<DocumentRecord>(base(orgId), { ...filter, page, pageSize });
}

export async function getDocument(
  orgId: string,
  documentId: string
): Promise<DocumentRecord> {
  if (USE_MOCK) {
    return mockDelay(mockDocuments.find(d => d.id === documentId) as DocumentRecord);
  }
  return merGet<DocumentRecord>(`${base(orgId)}/${documentId}`);
}

export async function createDocument(
  orgId: string,
  body: DocumentBody
): Promise<DocumentRecord> {
  if (USE_MOCK) {
    const doc: DocumentRecord = {
      id: `e1000000-0000-4000-8000-${String(mockDocuments.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      title: body.title,
      documentType: body.documentType,
      sourceType: body.sourceType,
      sourceId: body.sourceId,
      currentVersion: 1,
      status: "draft",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockDocuments = [...mockDocuments, doc];
    mockVersions = [
      ...mockVersions,
      {
        id: `e3000000-0000-4000-8000-${String(mockVersions.length + 1).padStart(12, "0")}`,
        tenantId: "mock",
        documentId: doc.id,
        version: 1,
        content: body.content,
        contentHash: "mock-hash-v1",
        storageRef: body.storageRef,
        createdAt: Date.now(),
      },
    ];
    return mockDelay(doc);
  }
  return merPost<DocumentRecord>(base(orgId), body);
}

export async function listVersions(
  orgId: string,
  documentId: string
): Promise<DocumentVersion[]> {
  if (USE_MOCK) {
    return mockDelay(mockVersions.filter(v => v.documentId === documentId));
  }
  return listOf<DocumentVersion>(`${base(orgId)}/${documentId}/versions`);
}

export async function addVersion(
  orgId: string,
  documentId: string,
  body: { content: string; storageRef?: string }
): Promise<DocumentVersion> {
  if (USE_MOCK) {
    const doc = mockDocuments.find(d => d.id === documentId) as DocumentRecord;
    const version: DocumentVersion = {
      id: `e3000000-0000-4000-8000-${String(mockVersions.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      documentId,
      version: doc.currentVersion + 1,
      content: body.content,
      contentHash: `mock-hash-v${doc.currentVersion + 1}`,
      storageRef: body.storageRef,
      createdAt: Date.now(),
    };
    mockVersions = [...mockVersions, version];
    mockDocuments = mockDocuments.map(d =>
      d.id === documentId
        ? { ...d, currentVersion: version.version, updatedAt: Date.now() }
        : d
    );
    return mockDelay(version);
  }
  return merPost<DocumentVersion>(`${base(orgId)}/${documentId}/versions`, body);
}

export async function listSignatures(
  orgId: string,
  documentId: string
): Promise<SignatureRecord[]> {
  if (USE_MOCK) {
    return mockDelay(mockSignatures.filter(s => s.documentId === documentId));
  }
  return listOf<SignatureRecord>(`${base(orgId)}/${documentId}/signatures`);
}

// ── Approval workflows ─────────────────────────────────────────────────────
export async function listWorkflows(
  orgId: string,
  filter: { documentId?: string } = {}
): Promise<ApprovalWorkflow[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockWorkflows.filter(w => !filter.documentId || w.documentId === filter.documentId)
    );
  }
  return listOf<ApprovalWorkflow>(`${base(orgId)}/approvals`, filter);
}

export async function getWorkflow(
  orgId: string,
  workflowId: string
): Promise<ApprovalWorkflow> {
  if (USE_MOCK) {
    return mockDelay(mockWorkflows.find(w => w.id === workflowId) as ApprovalWorkflow);
  }
  return merGet<ApprovalWorkflow>(`${base(orgId)}/approvals/${workflowId}`);
}

export async function startApproval(
  orgId: string,
  documentId: string,
  steps: ApprovalStepInput[]
): Promise<ApprovalWorkflow> {
  if (USE_MOCK) {
    const workflow: ApprovalWorkflow = {
      id: `e2000000-0000-4000-8000-${String(mockWorkflows.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      documentId,
      status: "in-progress",
      currentStep: 1,
      steps: steps.map((s, i) => ({ stepOrder: i + 1, ...s, status: "pending" as const })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockWorkflows = [...mockWorkflows, workflow];
    mockDocuments = mockDocuments.map(d =>
      d.id === documentId ? { ...d, status: "in-approval" as const, updatedAt: Date.now() } : d
    );
    return mockDelay(workflow);
  }
  return merPost<ApprovalWorkflow>(`${base(orgId)}/${documentId}/approvals`, {
    steps,
  });
}

export async function decideWorkflow(
  orgId: string,
  workflowId: string,
  body: { decision: "approved" | "rejected"; note?: string }
): Promise<ApprovalWorkflow> {
  if (USE_MOCK) {
    mockWorkflows = mockWorkflows.map(w => {
      if (w.id !== workflowId || w.status !== "in-progress") return w;
      const steps = w.steps.map(s =>
        s.stepOrder === w.currentStep
          ? { ...s, status: body.decision, note: body.note, decidedAt: Date.now() }
          : s
      );
      const finished =
        body.decision === "rejected" || w.currentStep >= w.steps.length;
      const status: ApprovalWorkflowStatus =
        body.decision === "rejected"
          ? "rejected"
          : finished
            ? "approved"
            : "in-progress";
      const next: ApprovalWorkflow = {
        ...w,
        steps,
        status,
        currentStep: finished ? 0 : w.currentStep + 1,
        updatedAt: Date.now(),
      };
      if (status !== "in-progress") {
        mockDocuments = mockDocuments.map(d =>
          d.id === w.documentId
            ? {
                ...d,
                status: status === "approved" ? ("approved" as const) : ("rejected" as const),
                updatedAt: Date.now(),
              }
            : d
        );
      }
      if (status === "approved") {
        const doc = mockDocuments.find(d => d.id === w.documentId);
        const version = mockVersions
          .filter(v => v.documentId === w.documentId)
          .sort((a, b) => b.version - a.version)[0];
        mockSignatures = [
          ...mockSignatures,
          {
            id: `e5000000-0000-4000-8000-${String(mockSignatures.length + 1).padStart(12, "0")}`,
            tenantId: "mock",
            documentId: w.documentId,
            workflowId: w.id,
            signerId: "mock-approver",
            contentHash: version?.contentHash ?? "",
            version: doc?.currentVersion ?? 1,
            algorithm: "SHA-256",
            signedAt: Date.now(),
          },
        ];
      }
      return next;
    });
    return mockDelay(mockWorkflows.find(w => w.id === workflowId) as ApprovalWorkflow);
  }
  return merPost<ApprovalWorkflow>(`${base(orgId)}/approvals/${workflowId}/decide`, body);
}
