"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Col, Input, Row, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  CrudDataTable,
  CrudRowActions,
} from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  addVersion,
  createDocument,
  decideOneTap,
  decideWorkflow,
  docOrgId,
  getApprovalInbox,
  getWorkflow,
  listDocuments,
  listOcrJobs,
  listSignatures,
  listSigningBatches,
  listVersions,
  listWorkflows,
  requestBulkSigning,
  requestOcr,
  startApproval,
  type ApprovalInboxItem,
  type ApprovalWorkflow,
  type DocumentRecord,
  type DocumentVersion,
  type OcrJob,
  type SignatureRecord,
  type SigningBatch,
} from "@/lib/mer/documents";
import {
  ConfirmModal,
  DetailModal,
  DetailRows,
  KpiDashboard,
  L,
  StatusPill,
  ValidatedInput,
  countBy,
  displayCode,
  matchQuery,
  newestFirst,
  useLang,
  type ConfirmState,
  type Lang,
} from "./bizKit";

// Documents & approvals: KPI dashboard from real lists, Velzon CRUD table
// (auto-search, newest first), detail popup with versions/signatures,
// structured approval-step builder (no raw JSON), approval inbox with
// one-tap decide, bulk-signing batches and OCR jobs (provider seams stay
// "awaiting-provider" until a real callback — nothing is fabricated).

const DOC_STATUS = {
  draft: { vi: "Nháp", en: "Draft", color: "warning" as const },
  "in-approval": { vi: "Đang duyệt", en: "In approval", color: "info" as const },
  approved: { vi: "Đã duyệt", en: "Approved", color: "success" as const },
  rejected: { vi: "Bị từ chối", en: "Rejected", color: "danger" as const },
};
const WF_STATUS = {
  "in-progress": { vi: "Đang chờ duyệt", en: "In progress", color: "info" as const },
  approved: { vi: "Đã duyệt xong", en: "Approved", color: "success" as const },
  rejected: { vi: "Đã bị từ chối", en: "Rejected", color: "danger" as const },
  pending: { vi: "Chờ xử lý", en: "Pending", color: "warning" as const },
};
const SEAM_STATUS = {
  "awaiting-provider": { vi: "Chờ nhà cung cấp", en: "Awaiting provider", color: "warning" as const },
  completed: { vi: "Hoàn tất", en: "Completed", color: "success" as const },
  signed: { vi: "Đã ký", en: "Signed", color: "success" as const },
  failed: { vi: "Thất bại", en: "Failed", color: "danger" as const },
};

function useDocs(lang: Lang) {
  const orgId = docOrgId();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [workflows, setWorkflows] = useState<ApprovalWorkflow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [page, wfs] = await Promise.all([
        listDocuments(orgId, {}, 1, 100),
        listWorkflows(orgId),
      ]);
      setDocs(newestFirst(page.items));
      setTotal(page.total);
      setWorkflows(newestFirst(wfs));
    } catch (e) {
      setError(errText(e, L(lang, "Không tải được tài liệu.", "Could not load documents.")));
    } finally {
      setLoading(false);
    }
  }, [orgId, lang]);
  useEffect(() => {
    void load();
  }, [load]);
  return { orgId, docs, total, workflows, loading, error, load };
}

function Dashboard({ lang, docs, total, workflows }: {
  lang: Lang; docs: DocumentRecord[]; total: number; workflows: ApprovalWorkflow[];
}) {
  const byStatus = countBy(docs, d => d.status);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Tổng tài liệu", "Total documents"), value: total, icon: "ri-file-text-line", color: "primary" },
        { label: L(lang, "Đang chờ duyệt", "Pending approval"), value: workflows.filter(w => w.status === "in-progress").length, icon: "ri-time-line", color: "warning" },
        { label: L(lang, "Đã duyệt", "Approved"), value: byStatus.get("approved") ?? 0, icon: "ri-checkbox-circle-line", color: "success" },
        { label: L(lang, "Bị từ chối", "Rejected"), value: byStatus.get("rejected") ?? 0, icon: "ri-close-circle-line", color: "danger" },
      ]}
      chartTitle={L(lang, "Tài liệu theo trạng thái", "Documents by status")}
      chart={Object.entries(DOC_STATUS).map(([k, v]) => ({
        label: L(lang, v.vi, v.en),
        value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Documents ───────────────────────────────────────────────────────────────
const DocumentsView = () => {
  const lang = useLang();
  const { orgId, docs, total, workflows, loading, error, load } = useDocs(lang);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<DocumentRecord | null>(null);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [signatures, setSignatures] = useState<SignatureRecord[]>([]);
  const [newContent, setNewContent] = useState("");
  const [stepRole, setStepRole] = useState("");
  const [stepApprover, setStepApprover] = useState("");
  const [steps, setSteps] = useState<{ role?: string; approverId?: string }[]>([]);

  const filtered = useMemo(
    () =>
      docs.filter(
        d =>
          (!status || d.status === status) &&
          matchQuery(search, d.title, d.documentType, d.sourceType, d.sourceId)
      ),
    [docs, search, status]
  );
  const pageRows = filtered.slice((page - 1) * 20, page * 20);

  const openDoc = async (d: DocumentRecord) => {
    setSelected(d);
    setSteps([]);
    setNewContent("");
    try {
      const [vs, ss] = await Promise.all([
        listVersions(orgId, d.id),
        listSignatures(orgId, d.id),
      ]);
      setVersions(newestFirst(vs));
      setSignatures(newestFirst(ss.map(s => ({ ...s, createdAt: s.signedAt }))));
    } catch (e) {
      notifyError(e, L(lang, "Không tải được chi tiết tài liệu.", "Could not load document detail."));
    }
  };

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard lang={lang} docs={docs} total={total} workflows={workflows} />
      <CrudDataTable
        title={L(lang, "Tài liệu", "Documents")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={20}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => { setSearch(v); setPage(1); }}
        searchPlaceholder={L(lang, "Tìm tiêu đề, loại, nguồn…", "Search title, type, source…")}
        onAdd={() => setCreateOpen(true)}
        addLabel={L(lang, "Thêm tài liệu", "Add document")}
        emptyTitle={L(lang, "Chưa có tài liệu nào", "No documents yet")}
        onRowClick={d => void openDoc(d)}
        rowKey={d => d.id}
        toolbar={
          <Input
            type="select"
            style={{ width: 180 }}
            value={status}
            onChange={e => { setStatus(e.target.value); setPage(1); }}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}
          >
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(DOC_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>
            ))}
          </Input>
        }
        columns={[
          { key: "title", header: L(lang, "Tiêu đề", "Title"), render: d => <span className="fw-medium">{d.title}</span> },
          { key: "type", header: L(lang, "Loại", "Type"), render: d => d.documentType },
          { key: "source", header: L(lang, "Nguồn", "Source"), render: d => d.sourceType ?? "—" },
          { key: "version", header: L(lang, "Phiên bản", "Version"), render: d => `v${d.currentVersion}` },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: d => fmtTime(d.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: d => <StatusPill status={d.status} map={DOC_STATUS} lang={lang} /> },
          {
            key: "actions", header: "",
            render: d => (
              <CrudRowActions actions={[
                { label: L(lang, "Xem chi tiết", "View detail"), icon: "ri-eye-fill", onClick: () => void openDoc(d) },
              ]} />
            ),
          },
        ]}
      />

      <CrudFormModal
        isOpen={createOpen}
        title={L(lang, "Thêm tài liệu", "Add document")}
        submitLabel={L(lang, "Tạo tài liệu", "Create document")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ title: "", documentType: "contract", sourceType: "", sourceId: "", content: "" }}
        fields={[
          { name: "title", label: L(lang, "Tiêu đề", "Title"), required: true, col: 8 },
          { name: "documentType", label: L(lang, "Loại tài liệu", "Document type"), required: true, col: 4, placeholder: "contract / policy / quote" },
          { name: "sourceType", label: L(lang, "Đối tượng nguồn (loại)", "Source type"), col: 6 },
          { name: "sourceId", label: L(lang, "Đối tượng nguồn (mã)", "Source code"), col: 6 },
          { name: "content", label: L(lang, "Nội dung phiên bản 1", "Version 1 content"), type: "textarea", required: true },
        ]}
        onSubmit={async v => {
          await createDocument(orgId, {
            title: String(v.title),
            documentType: String(v.documentType),
            sourceType: String(v.sourceType) || undefined,
            sourceId: String(v.sourceId) || undefined,
            content: String(v.content),
          });
          notifySuccess(L(lang, "Đã tạo tài liệu (phiên bản 1).", "Document created (version 1)."));
          void load();
        }}
      />

      <DetailModal
        isOpen={!!selected}
        title={selected ? `${L(lang, "Chi tiết", "Detail")} — ${selected.title}` : ""}
        onClose={() => setSelected(null)}
        size="xl"
      >
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Loại tài liệu", "Document type"), selected.documentType],
              [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={DOC_STATUS} lang={lang} />],
              [L(lang, "Phiên bản hiện tại", "Current version"), `v${selected.currentVersion}`],
              [L(lang, "Tạo lúc", "Created"), fmtTime(selected.createdAt)],
              [L(lang, "Cập nhật", "Updated"), fmtTime(selected.updatedAt)],
            ]} />
            <Row className="mt-3">
              <Col md={7}>
                <h6>{L(lang, "Phiên bản", "Versions")}</h6>
                <Table responsive className="align-middle">
                  <thead><tr>
                    <th>{L(lang, "Bản", "Ver.")}</th>
                    <th>{L(lang, "Nội dung (rút gọn)", "Content (excerpt)")}</th>
                    <th>{L(lang, "Tạo lúc", "Created")}</th>
                  </tr></thead>
                  <tbody>
                    {versions.map(v => (
                      <tr key={v.id}>
                        <td>v{v.version}</td>
                        <td className="fs-12">{v.content.slice(0, 100)}{v.content.length > 100 ? "…" : ""}</td>
                        <td>{fmtTime(v.createdAt)}</td>
                      </tr>
                    ))}
                    {versions.length === 0 && (
                      <tr><td colSpan={3} className="text-muted">{L(lang, "Chưa có phiên bản nào.", "No versions yet.")}</td></tr>
                    )}
                  </tbody>
                </Table>
                <ValidatedInput
                  label={L(lang, "Nội dung phiên bản mới", "New version content")}
                  type="textarea" rows={2} value={newContent} onChange={setNewContent}
                  validate={v => (v.trim() ? null : L(lang, "Vui lòng nhập nội dung.", "Please enter content."))}
                />
                <Button
                  color="primary" size="sm" disabled={!newContent.trim()}
                  onClick={async () => {
                    try {
                      const v = await addVersion(orgId, selected.id, { content: newContent });
                      notifySuccess(L(lang, `Đã thêm phiên bản ${v.version}.`, `Version ${v.version} added.`));
                      setSelected({ ...selected, currentVersion: v.version });
                      void openDoc({ ...selected, currentVersion: v.version });
                      void load();
                    } catch (e) {
                      notifyError(e, L(lang, "Không thêm được phiên bản mới.", "Could not add a new version."));
                    }
                  }}
                >
                  {L(lang, "Thêm phiên bản", "Add version")}
                </Button>
              </Col>
              <Col md={5}>
                <h6>{L(lang, "Khởi tạo phê duyệt", "Start approval")}</h6>
                <p className="text-muted fs-12">
                  {L(lang, "Thêm từng bước duyệt theo thứ tự: theo vai trò hoặc người duyệt cụ thể.",
                     "Add approval steps in order: by role or by a specific approver.")}
                </p>
                {steps.map((s, i) => (
                  <div key={i} className="d-flex align-items-center gap-2 mb-2">
                    <span className="badge bg-primary-subtle text-primary">{i + 1}</span>
                    <span className="flex-grow-1">{s.role ?? displayCode(s.approverId, L(lang, "Người duyệt được chỉ định", "Assigned approver"))}</span>
                    <Button size="sm" color="light" onClick={() => setSteps(steps.filter((_, j) => j !== i))}>
                      <i className="ri-delete-bin-line"></i>
                    </Button>
                  </div>
                ))}
                <ValidatedInput
                  label={L(lang, "Vai trò duyệt", "Approver role")}
                  value={stepRole} onChange={setStepRole} placeholder="truong-phong"
                />
                <ValidatedInput
                  label={L(lang, "Hoặc mã người duyệt", "Or approver code")}
                  value={stepApprover} onChange={setStepApprover}
                />
                <div className="d-flex gap-2 mb-3">
                  <Button
                    size="sm" color="light" disabled={!stepRole.trim() && !stepApprover.trim()}
                    onClick={() => {
                      setSteps([...steps, stepRole.trim() ? { role: stepRole.trim() } : { approverId: stepApprover.trim() }]);
                      setStepRole(""); setStepApprover("");
                    }}
                  >
                    <i className="ri-add-line me-1"></i>{L(lang, "Thêm bước", "Add step")}
                  </Button>
                  <Button
                    size="sm" color="info" disabled={selected.status !== "draft" || steps.length === 0}
                    onClick={async () => {
                      try {
                        await startApproval(orgId, selected.id, steps);
                        notifySuccess(L(lang, "Đã khởi tạo luồng phê duyệt.", "Approval workflow started."));
                        setSelected(null);
                        void load();
                      } catch (e) {
                        notifyError(e, L(lang, "Không khởi tạo được luồng duyệt.", "Could not start approval."));
                      }
                    }}
                  >
                    {L(lang, "Bắt đầu duyệt", "Start approval")}
                  </Button>
                </div>
                <h6>{L(lang, "Hồ sơ ký điện tử (bản ghi)", "Electronic signature records")}</h6>
                <p className="text-muted fs-12">
                  {L(lang, "Bản ghi ký gồm người ký, thời gian và dấu vân nội dung của phiên bản đã duyệt.",
                     "A signature record holds the signer, time and content fingerprint of the approved version.")}
                </p>
                <Table responsive className="align-middle mb-0">
                  <thead><tr>
                    <th>{L(lang, "Người ký", "Signer")}</th>
                    <th>{L(lang, "Bản", "Ver.")}</th>
                    <th>{L(lang, "Ký lúc", "Signed")}</th>
                  </tr></thead>
                  <tbody>
                    {signatures.map(s => (
                      <tr key={s.id}><td>{displayCode(s.signerId, L(lang, "Người duyệt", "Approver"))}</td><td>v{s.version}</td><td>{fmtTime(s.signedAt)}</td></tr>
                    ))}
                    {signatures.length === 0 && (
                      <tr><td colSpan={3} className="text-muted">{L(lang, "Chưa có bản ghi ký nào.", "No signature records yet.")}</td></tr>
                    )}
                  </tbody>
                </Table>
              </Col>
            </Row>
          </React.Fragment>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Approvals + inbox ───────────────────────────────────────────────────────
const ApprovalsView = () => {
  const lang = useLang();
  const { orgId, docs, total, workflows, loading, error, load } = useDocs(lang);
  const [search, setSearch] = useState("");
  const [inbox, setInbox] = useState<ApprovalInboxItem[]>([]);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<ApprovalWorkflow | null>(null);

  useEffect(() => {
    getApprovalInbox(orgId)
      .then(r => setInbox(r.items))
      .catch(() => setInbox([]));
  }, [orgId, workflows]);

  const docTitle = (id: string) => docs.find(d => d.id === id)?.title ?? id;
  const filtered = workflows.filter(w =>
    matchQuery(search, docTitle(w.documentId), w.status)
  );

  const decide = (w: ApprovalWorkflow, decision: "approved" | "rejected") =>
    setConfirm({
      title: decision === "approved"
        ? L(lang, "Duyệt bước này?", "Approve this step?")
        : L(lang, "Từ chối luồng duyệt?", "Reject this workflow?"),
      message: (
        <React.Fragment>
          <p>{docTitle(w.documentId)} — {L(lang, `bước ${w.currentStep}/${w.steps.length}`, `step ${w.currentStep}/${w.steps.length}`)}</p>
          <ValidatedInput
            label={L(lang, "Ghi chú", "Note")} value={note} onChange={setNote}
          />
        </React.Fragment>
      ),
      confirmLabel: decision === "approved" ? L(lang, "Duyệt", "Approve") : L(lang, "Từ chối", "Reject"),
      color: decision === "approved" ? "success" : "danger",
      onConfirm: async () => {
        await decideWorkflow(orgId, w.id, { decision, note: note || undefined });
        setNote("");
        notifySuccess(L(lang, "Đã xử lý bước duyệt.", "Approval step processed."));
        void load();
      },
    });

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard lang={lang} docs={docs} total={total} workflows={workflows} />
      {inbox.length > 0 && (
        <CrudDataTable
          title={L(lang, "Hộp thư phê duyệt của tôi", "My approval inbox")}
          rows={inbox}
          rowKey={i => i.workflowId}
          columns={[
            { key: "title", header: L(lang, "Tài liệu", "Document"), render: i => <span className="fw-medium">{i.title}</span> },
            { key: "step", header: L(lang, "Bước", "Step"), render: i => `${i.currentStep}/${i.totalSteps}` },
            { key: "amount", header: L(lang, "Số tiền liên quan", "Related amount"), render: i => (i.context.maxAmount ? fmtVnd(i.context.maxAmount) : "—") },
            { key: "waiting", header: L(lang, "Chờ từ", "Waiting since"), render: i => fmtTime(i.waitingSince) },
            {
              key: "actions", header: "",
              render: i => (
                <div className="d-flex gap-1">
                  <Button size="sm" color="success" onClick={async () => {
                    try {
                      await decideOneTap(orgId, i.workflowId, { decision: "approved" });
                      notifySuccess(L(lang, "Đã duyệt.", "Approved."));
                      void load();
                    } catch (e) { notifyError(e); }
                  }}>{L(lang, "Duyệt nhanh", "One-tap approve")}</Button>
                  <Button size="sm" color="danger" outline onClick={async () => {
                    try {
                      await decideOneTap(orgId, i.workflowId, { decision: "rejected" });
                      notifySuccess(L(lang, "Đã từ chối.", "Rejected."));
                      void load();
                    } catch (e) { notifyError(e); }
                  }}>{L(lang, "Từ chối", "Reject")}</Button>
                </div>
              ),
            },
          ]}
        />
      )}
      <CrudDataTable
        title={L(lang, "Luồng phê duyệt", "Approval workflows")}
        loading={loading}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm theo tài liệu…", "Search by document…")}
        emptyTitle={L(lang, "Chưa có luồng phê duyệt nào", "No approval workflows yet")}
        onRowClick={async w => {
          try { setSelected(await getWorkflow(orgId, w.id)); }
          catch (e) { notifyError(e); }
        }}
        rowKey={w => w.id}
        columns={[
          { key: "doc", header: L(lang, "Tài liệu", "Document"), render: w => <span className="fw-medium">{docTitle(w.documentId)}</span> },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: w => <StatusPill status={w.status} map={WF_STATUS} lang={lang} /> },
          { key: "step", header: L(lang, "Bước hiện tại", "Current step"), render: w => (w.status === "in-progress" ? `${w.currentStep}/${w.steps.length}` : "—") },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: w => fmtTime(w.createdAt) },
          {
            key: "actions", header: "",
            render: w => (
              <CrudRowActions actions={[
                { label: L(lang, "Duyệt bước này", "Approve step"), icon: "ri-check-line", hidden: w.status !== "in-progress", onClick: () => decide(w, "approved") },
                { label: L(lang, "Từ chối", "Reject"), icon: "ri-close-line", color: "danger", hidden: w.status !== "in-progress", onClick: () => decide(w, "rejected") },
              ]} />
            ),
          },
        ]}
      />
      <DetailModal
        isOpen={!!selected}
        title={selected ? docTitle(selected.documentId) : ""}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <Table responsive className="align-middle mb-0">
            <thead><tr>
              <th>{L(lang, "Bước", "Step")}</th>
              <th>{L(lang, "Người / vai trò duyệt", "Approver / role")}</th>
              <th>{L(lang, "Trạng thái", "Status")}</th>
              <th>{L(lang, "Quyết định lúc", "Decided")}</th>
              <th>{L(lang, "Ghi chú", "Note")}</th>
            </tr></thead>
            <tbody>
              {selected.steps.map(s => (
                <tr key={s.stepOrder}>
                  <td>{s.stepOrder}</td>
                  <td>{s.role ?? displayCode(s.approverId, L(lang, "Người duyệt được chỉ định", "Assigned approver"))}</td>
                  <td><StatusPill status={s.status} map={WF_STATUS} lang={lang} /></td>
                  <td>{fmtTime(s.decidedAt)}</td>
                  <td>{s.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Signing batches ─────────────────────────────────────────────────────────
const SigningBatchesView = () => {
  const lang = useLang();
  const { orgId, docs, total, workflows, error, load } = useDocs(lang);
  const [batches, setBatches] = useState<SigningBatch[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<SigningBatch | null>(null);
  const loadBatches = useCallback(async () => {
    try { setBatches(newestFirst(await listSigningBatches(orgId))); }
    catch (e) { notifyError(e, L(lang, "Không tải được đợt ký số.", "Could not load signing batches.")); }
  }, [orgId, lang]);
  useEffect(() => { void loadBatches(); }, [loadBatches]);

  const approved = docs.filter(d => d.status === "approved");
  const filtered = batches.filter(b => matchQuery(search, b.provider, b.status));

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard lang={lang} docs={docs} total={total} workflows={workflows} />
      <CrudDataTable
        title={L(lang, "Đợt ký số", "Signing batches")}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm nhà cung cấp, trạng thái…", "Search provider, status…")}
        onAdd={() => setCreateOpen(true)}
        addLabel={L(lang, "Tạo đợt ký", "New signing batch")}
        emptyTitle={L(lang, "Chưa có đợt ký số nào", "No signing batches yet")}
        emptyHint={L(lang, "Chỉ tài liệu đã duyệt mới đưa vào đợt ký được.", "Only approved documents can be queued for signing.")}
        onRowClick={setSelected}
        rowKey={b => b.id}
        columns={[
          { key: "provider", header: L(lang, "Nhà cung cấp", "Provider"), render: b => b.provider },
          { key: "items", header: L(lang, "Số tài liệu", "Documents"), render: b => b.items.length },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: b => <StatusPill status={b.status} map={SEAM_STATUS} lang={lang} /> },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: b => fmtTime(b.createdAt) },
        ]}
      />
      <CrudFormModal
        isOpen={createOpen}
        title={L(lang, "Tạo đợt ký số", "New signing batch")}
        submitLabel={L(lang, "Gửi ký", "Queue for signing")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ documentId: approved[0]?.id ?? "", provider: "" }}
        fields={[
          {
            name: "documentId", label: L(lang, "Tài liệu đã duyệt", "Approved document"),
            type: "select", required: true,
            options: approved.map(d => ({ value: d.id, label: d.title })),
            validate: v => (v ? null : L(lang, "Chưa có tài liệu đã duyệt để ký.", "No approved document available to sign.")),
          },
          { name: "provider", label: L(lang, "Nhà cung cấp ký số", "Signing provider") },
        ]}
        onSubmit={async v => {
          await requestBulkSigning(orgId, {
            documentIds: [String(v.documentId)],
            provider: String(v.provider) || undefined,
          });
          notifySuccess(L(lang, "Đã gửi đợt ký, đang chờ nhà cung cấp.", "Signing batch queued, awaiting provider."));
          void loadBatches(); void load();
        }}
      />
      <DetailModal
        isOpen={!!selected}
        title={L(lang, "Chi tiết đợt ký", "Signing batch detail")}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <Table responsive className="align-middle mb-0">
            <thead><tr>
              <th>{L(lang, "Tài liệu", "Document")}</th>
              <th>{L(lang, "Phiên bản", "Version")}</th>
              <th>{L(lang, "Trạng thái", "Status")}</th>
            </tr></thead>
            <tbody>
              {selected.items.map(i => (
                <tr key={i.documentId}>
                  <td>{docs.find(d => d.id === i.documentId)?.title ?? i.documentId}</td>
                  <td>v{i.version}</td>
                  <td><StatusPill status={i.status} map={SEAM_STATUS} lang={lang} /></td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── OCR jobs ────────────────────────────────────────────────────────────────
const OcrJobsView = () => {
  const lang = useLang();
  const { orgId, docs, total, workflows, error } = useDocs(lang);
  const [jobs, setJobs] = useState<OcrJob[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const loadJobs = useCallback(async () => {
    try { setJobs(newestFirst(await listOcrJobs(orgId))); }
    catch (e) { notifyError(e, L(lang, "Không tải được tác vụ OCR.", "Could not load OCR jobs.")); }
  }, [orgId, lang]);
  useEffect(() => { void loadJobs(); }, [loadJobs]);
  const filtered = jobs.filter(j => matchQuery(search, j.documentType, j.imageRef, j.status));
  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard lang={lang} docs={docs} total={total} workflows={workflows} />
      <CrudDataTable
        title={L(lang, "Tác vụ OCR", "OCR jobs")}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm loại tài liệu, ảnh…", "Search document type, image…")}
        onAdd={() => setCreateOpen(true)}
        addLabel={L(lang, "Gửi OCR", "Request OCR")}
        emptyTitle={L(lang, "Chưa có tác vụ OCR nào", "No OCR jobs yet")}
        rowKey={j => j.id}
        columns={[
          { key: "type", header: L(lang, "Loại tài liệu", "Document type"), render: j => j.documentType },
          { key: "image", header: L(lang, "Ảnh tài liệu", "Document image"), render: j => j.imageRef },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: j => <StatusPill status={j.status} map={SEAM_STATUS} lang={lang} /> },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: j => fmtTime(j.createdAt) },
        ]}
      />
      <CrudFormModal
        isOpen={createOpen}
        title={L(lang, "Gửi OCR tài liệu", "Request document OCR")}
        submitLabel={L(lang, "Gửi OCR", "Request OCR")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ documentType: "invoice", imageRef: "" }}
        fields={[
          { name: "documentType", label: L(lang, "Loại tài liệu", "Document type"), required: true, col: 6 },
          { name: "imageRef", label: L(lang, "Tham chiếu ảnh", "Image reference"), required: true, col: 6 },
        ]}
        onSubmit={async v => {
          await requestOcr(orgId, {
            documentType: String(v.documentType),
            imageRef: String(v.imageRef),
          });
          notifySuccess(L(lang, "Đã gửi OCR, đang chờ nhà cung cấp.", "OCR queued, awaiting provider."));
          void loadJobs();
        }}
      />
    </React.Fragment>
  );
};

const DocumentsSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={L(lang, "Tài liệu & phê duyệt", "Documents & approvals")}
          pageTitle={L(lang, "Vận hành", "Operations")}
        />
        {section === "documents" && <DocumentsView />}
        {(section === "approvals" || section === "approval-inbox") && <ApprovalsView />}
        {section === "signing-batches" && <SigningBatchesView />}
        {section === "ocr-jobs" && <OcrJobsView />}
      </div>
    </div>
  );
};

export default DocumentsSection;
