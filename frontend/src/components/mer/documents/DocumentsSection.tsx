"use client";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";

import { useTranslation } from "react-i18next";
import { normalizeLegacySystemText } from "@/lib/mer/systemLabels";
import { matchesSearch } from "@/lib/mer/text";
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
import { ErrorNotice, PanelErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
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
  StatusPill,
  ValidatedInput,
  countBy,
  displayCode,
  newestFirst,
  type ConfirmState,
} from "./bizKit";

// Documents & approvals: KPI dashboard from real lists, Velzon CRUD table
// (auto-search, newest first), detail popup with versions/signatures,
// structured approval-step builder (no raw JSON), approval inbox with
// one-tap decide, bulk-signing batches and OCR jobs (provider seams stay
// "awaiting-provider" until a real callback — nothing is fabricated).

const DOC_STATUS = {
  draft: { labelKey: "mer.documents.draft", color: "warning" as const },
  "in-approval": { labelKey: "mer.documents.inApproval", color: "info" as const },
  approved: { labelKey: "mer.documents.approved", color: "success" as const },
  rejected: { labelKey: "mer.documents.rejected", color: "danger" as const },
};
const WF_STATUS = {
  "in-progress": { labelKey: "mer.documents.inProgress", color: "info" as const },
  approved: { labelKey: "mer.documents.approved3", color: "success" as const },
  rejected: { labelKey: "mer.documents.rejected3", color: "danger" as const },
  pending: { labelKey: "mer.documents.pending", color: "warning" as const },
};
const SEAM_STATUS = {
  "awaiting-provider": { labelKey: "mer.documents.awaitingProvider", color: "warning" as const },
  completed: { labelKey: "mer.documents.completed", color: "success" as const },
  signed: { labelKey: "mer.documents.signed2", color: "success" as const },
  failed: { labelKey: "mer.documents.failed", color: "danger" as const },
};

function useDocs() {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.documents.couldNotLoadDocuments")));
    } finally {
      setLoading(false);
    }
  }, [orgId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { orgId, docs, total, workflows, loading, error, load };
}

function Dashboard({ docs, total, workflows }: {
  docs: DocumentRecord[]; total: number; workflows: ApprovalWorkflow[];
}) {
  const { t } = useTranslation();
  const byStatus = countBy(docs, d => d.status);
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.documents.totalDocuments"), value: total, icon: "ri-file-text-line", color: "primary" },
        { label: t("mer.documents.pendingApproval"), value: workflows.filter(w => w.status === "in-progress").length, icon: "ri-time-line", color: "warning" },
        { label: t("mer.documents.approved"), value: byStatus.get("approved") ?? 0, icon: "ri-checkbox-circle-line", color: "success" },
        { label: t("mer.documents.rejected"), value: byStatus.get("rejected") ?? 0, icon: "ri-close-circle-line", color: "danger" },
      ]}
      chartTitle={t("mer.documents.documentsByStatus")}
      chart={Object.entries(DOC_STATUS).map(([k, v]) => ({
        label: t(v.labelKey),
        value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Documents ───────────────────────────────────────────────────────────────
const DocumentsView = () => {
  const { t } = useTranslation();
  const { orgId, docs, total, workflows, loading, error, load } = useDocs();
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
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});

  const filtered = useMemo(
    () =>
      docs.filter(
        d =>
          (!status || d.status === status) &&
          matchesSearch(search, d.title, d.documentType, d.sourceType, d.sourceId)
      ),
    [docs, search, status]
  );
  const pageRows = filtered.slice((page - 1) * 20, page * 20);

  const openDoc = async (d: DocumentRecord) => {
    setSelected(d);
    setSteps([]);
    setNewContent("");
    const {errors} = await settlePanelLoads([
      { key: "versions", load: () => listVersions(orgId, d.id), apply: vs => setVersions(newestFirst(vs)) },
      { key: "signatures", load: () => listSignatures(orgId, d.id), apply: (ss: SignatureRecord[]) => setSignatures(newestFirst(ss.map(x => ({ ...x, createdAt: x.signedAt })))) },
    ]);
    setPanelErrors(panelErrorTexts(errors, e => errText(e, t("mer.documents.couldNotLoadDocumentDetail"))));
  };

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />{Object.entries(panelErrors).map(([key,message]) => <PanelErrorNotice key={key} error={message} />)}
      <Dashboard docs={docs} total={total} workflows={workflows} />
      <CrudDataTable
        title={t("mer.documents.documents")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={20}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => { setSearch(v); setPage(1); }}
        searchPlaceholder={t("mer.documents.searchTitleTypeSource")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.documents.addDocument")}
        emptyTitle={t("mer.documents.noDocumentsYet")}
        onRowClick={d => void openDoc(d)}
        rowKey={d => d.id}
        toolbar={
          <Input
            type="select"
            style={{ width: 180 }}
            value={status}
            onChange={e => { setStatus(e.target.value); setPage(1); }}
            aria-label={t("mer.documents.filterByStatus")}
          >
            <option value="">{t("mer.documents.allStatuses")}</option>
            {Object.entries(DOC_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{t(v.labelKey)}</option>
            ))}
          </Input>
        }
        columns={[
          { key: "title", header: t("mer.documents.title"), render: d => <span className="fw-medium">{d.title}</span> },
          { key: "type", header: t("mer.documents.type"), render: d => d.documentType },
          { key: "source", header: t("mer.documents.source"), render: d => d.sourceType ?? "—" },
          { key: "version", header: t("mer.documents.version"), render: d => `v${d.currentVersion}` },
          { key: "created", header: t("mer.documents.created"), render: d => fmtTime(d.createdAt) },
          { key: "status", header: t("mer.documents.status"), render: d => <StatusPill status={d.status} map={DOC_STATUS} /> },
          {
            key: "actions", header: "",
            render: d => (
              <CrudRowActions actions={[
                { label: t("mer.documents.viewDetail"), icon: "ri-eye-fill", onClick: () => void openDoc(d) },
              ]} />
            ),
          },
        ]}
      />

      <CrudFormModal
        isOpen={createOpen}
        title={t("mer.documents.addDocument")}
        submitLabel={t("mer.documents.createDocument")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ title: "", documentType: "contract", sourceType: "", sourceId: "", content: "" }}
        fields={[
          { name: "title", label: t("mer.documents.title"), required: true, col: 8 },
          { name: "documentType", label: t("mer.documents.documentType"), required: true, col: 4, placeholder: "contract / policy / quote" },
          { name: "sourceType", label: t("mer.documents.sourceType"), col: 6 },
          { name: "sourceId", label: t("mer.documents.sourceCode"), col: 6 },
          { name: "content", label: t("mer.documents.version1Content"), type: "textarea", required: true },
        ]}
        onSubmit={async v => {
          await createDocument(orgId, {
            title: String(v.title),
            documentType: String(v.documentType),
            sourceType: String(v.sourceType) || undefined,
            sourceId: String(v.sourceId) || undefined,
            content: String(v.content),
          });
          notifySuccess(t("mer.documents.documentCreatedVersion1"));
          void load();
        }}
      />

      <DetailModal
        isOpen={!!selected}
        title={selected ? `${t("mer.documents.detail")} — ${selected.title}` : ""}
        onClose={() => setSelected(null)}
        size="xl"
      >
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [t("mer.documents.documentType"), selected.documentType],
              [t("mer.documents.status"), <StatusPill key="s" status={selected.status} map={DOC_STATUS} />],
              [t("mer.documents.currentVersion"), `v${selected.currentVersion}`],
              [t("mer.documents.created"), fmtTime(selected.createdAt)],
              [t("mer.documents.updated"), fmtTime(selected.updatedAt)],
            ]} />
            <Row className="mt-3">
              <Col md={7}>
                <h6>{t("mer.documents.versions")}</h6>
                <Table responsive className="align-middle">
                  <thead><tr>
                    <th>{t("mer.documents.ver")}</th>
                    <th>{t("mer.documents.contentExcerpt")}</th>
                    <th>{t("mer.documents.created")}</th>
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
                      <tr><td colSpan={3} className="text-muted">{t("mer.documents.noVersionsYet")}</td></tr>
                    )}
                  </tbody>
                </Table>
                <ValidatedInput
                  label={t("mer.documents.newVersionContent")}
                  type="textarea" rows={2} value={newContent} onChange={setNewContent}
                  validate={v => (v.trim() ? null : t("mer.documents.pleaseEnterContent"))}
                />
                <Button
                  color="primary" size="sm" disabled={!newContent.trim()}
                  onClick={async () => {
                    try {
                      const v = await addVersion(orgId, selected.id, { content: newContent });
                      notifySuccess(t("mer.documents.versionAdded", { v0: v.version }));
                      setSelected({ ...selected, currentVersion: v.version });
                      void openDoc({ ...selected, currentVersion: v.version });
                      void load();
                    } catch (e) {
                      notifyError(e, t("mer.documents.couldNotAddANewVersion"));
                    }
                  }}
                >
                  {t("mer.documents.addVersion")}
                </Button>
              </Col>
              <Col md={5}>
                <h6>{t("mer.documents.startApproval")}</h6>
                <p className="text-muted fs-12">
                  {t("mer.documents.addApprovalStepsInOrderByRole")}
                </p>
                {steps.map((s, i) => (
                  <div key={i} className="d-flex align-items-center gap-2 mb-2">
                    <span className="badge bg-primary-subtle text-primary">{i + 1}</span>
                    <span className="flex-grow-1">{s.role ?? displayCode(s.approverId, t("mer.documents.assignedApprover"))}</span>
                    <Button size="sm" color="light" onClick={() => setSteps(steps.filter((_, j) => j !== i))}>
                      <i className="ri-delete-bin-line"></i>
                    </Button>
                  </div>
                ))}
                <ValidatedInput
                  label={t("mer.documents.approverRole")}
                  value={stepRole} onChange={setStepRole} placeholder="truong-phong"
                />
                <ValidatedInput
                  label={t("mer.documents.orApproverCode")}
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
                    <i className="ri-add-line me-1"></i>{t("mer.documents.addStep")}
                  </Button>
                  <Button
                    size="sm" color="info" disabled={selected.status !== "draft" || steps.length === 0}
                    onClick={async () => {
                      try {
                        await startApproval(orgId, selected.id, steps);
                        notifySuccess(t("mer.documents.approvalWorkflowStarted"));
                        setSelected(null);
                        void load();
                      } catch (e) {
                        notifyError(e, t("mer.documents.couldNotStartApproval"));
                      }
                    }}
                  >
                    {t("mer.documents.startApproval2")}
                  </Button>
                </div>
                <h6>{t("mer.documents.electronicSignatureRecords")}</h6>
                <p className="text-muted fs-12">
                  {t("mer.documents.aSignatureRecordHoldsTheSignerTime")}
                </p>
                <Table responsive className="align-middle mb-0">
                  <thead><tr>
                    <th>{t("mer.documents.signer")}</th>
                    <th>{t("mer.documents.ver")}</th>
                    <th>{t("mer.documents.signed")}</th>
                  </tr></thead>
                  <tbody>
                    {signatures.map(s => (
                      <tr key={s.id}><td>{displayCode(s.signerId, t("mer.documents.approver"))}</td><td>v{s.version}</td><td>{fmtTime(s.signedAt)}</td></tr>
                    ))}
                    {signatures.length === 0 && (
                      <tr><td colSpan={3} className="text-muted">{t("mer.documents.noSignatureRecordsYet")}</td></tr>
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
  const { t } = useTranslation();
  const { orgId, docs, total, workflows, loading, error, load } = useDocs();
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

  const docTitle = (id: string) =>
    normalizeLegacySystemText(t, docs.find(d => d.id === id)?.title ?? t("mer.documents.relatedDocument"));
  const filtered = workflows.filter(w =>
    matchesSearch(search, docTitle(w.documentId), w.status)
  );

  const decide = (w: ApprovalWorkflow, decision: "approved" | "rejected") =>
    setConfirm({
      title: decision === "approved"
        ? t("mer.documents.approveThisStep")
        : t("mer.documents.rejectThisWorkflow"),
      message: (
        <React.Fragment>
          <p>{docTitle(w.documentId)} — {t("mer.documents.step", { v0: w.currentStep, v1: w.steps.length })}</p>
          <ValidatedInput
            label={t("mer.documents.note")} value={note} onChange={setNote}
          />
        </React.Fragment>
      ),
      confirmLabel: decision === "approved" ? t("mer.documents.approve") : t("mer.documents.reject"),
      color: decision === "approved" ? "success" : "danger",
      onConfirm: async () => {
        await decideWorkflow(orgId, w.id, { decision, note: note || undefined });
        setNote("");
        notifySuccess(t("mer.documents.approvalStepProcessed"));
        void load();
      },
    });

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard docs={docs} total={total} workflows={workflows} />
      {inbox.length > 0 && (
        <CrudDataTable
          title={t("mer.documents.myApprovalInbox")}
          rows={inbox}
          rowKey={i => i.workflowId}
          columns={[
            { key: "title", header: t("mer.documents.document"), render: i => <span className="fw-medium">{i.title}</span> },
            { key: "step", header: t("mer.documents.step2"), render: i => `${i.currentStep}/${i.totalSteps}` },
            { key: "amount", header: t("mer.documents.relatedAmount"), render: i => (i.context.maxAmount ? fmtVnd(i.context.maxAmount) : "—") },
            { key: "waiting", header: t("mer.documents.waitingSince"), render: i => fmtTime(i.waitingSince) },
            {
              key: "actions", header: "",
              render: i => (
                <div className="d-flex gap-1">
                  <Button size="sm" color="success" onClick={async () => {
                    try {
                      await decideOneTap(orgId, i.workflowId, { decision: "approved" });
                      notifySuccess(t("mer.documents.approved2"));
                      void load();
                    } catch (e) { notifyError(e); }
                  }}>{t("mer.documents.oneTapApprove")}</Button>
                  <Button size="sm" color="danger" outline onClick={async () => {
                    try {
                      await decideOneTap(orgId, i.workflowId, { decision: "rejected" });
                      notifySuccess(t("mer.documents.rejected2"));
                      void load();
                    } catch (e) { notifyError(e); }
                  }}>{t("mer.documents.reject")}</Button>
                </div>
              ),
            },
          ]}
        />
      )}
      <CrudDataTable
        title={t("mer.documents.approvalWorkflows")}
        loading={loading}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.documents.searchByDocument")}
        emptyTitle={t("mer.documents.noApprovalWorkflowsYet")}
        onRowClick={async w => {
          try { setSelected(await getWorkflow(orgId, w.id)); }
          catch (e) { notifyError(e); }
        }}
        rowKey={w => w.id}
        columns={[
          { key: "doc", header: t("mer.documents.document"), render: w => <span className="fw-medium">{docTitle(w.documentId)}</span> },
          { key: "status", header: t("mer.documents.status"), render: w => <StatusPill status={w.status} map={WF_STATUS} /> },
          { key: "step", header: t("mer.documents.currentStep"), render: w => (w.status === "in-progress" ? `${w.currentStep}/${w.steps.length}` : "—") },
          { key: "created", header: t("mer.documents.created"), render: w => fmtTime(w.createdAt) },
          {
            key: "actions", header: "",
            render: w => (
              <CrudRowActions actions={[
                { label: t("mer.documents.approveStep"), icon: "ri-check-line", hidden: w.status !== "in-progress", onClick: () => decide(w, "approved") },
                { label: t("mer.documents.reject"), icon: "ri-close-line", color: "danger", hidden: w.status !== "in-progress", onClick: () => decide(w, "rejected") },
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
              <th>{t("mer.documents.step2")}</th>
              <th>{t("mer.documents.approverRole2")}</th>
              <th>{t("mer.documents.status")}</th>
              <th>{t("mer.documents.decided")}</th>
              <th>{t("mer.documents.note")}</th>
            </tr></thead>
            <tbody>
              {selected.steps.map(s => (
                <tr key={s.stepOrder}>
                  <td>{s.stepOrder}</td>
                  <td>{s.role ?? displayCode(s.approverId, t("mer.documents.assignedApprover"))}</td>
                  <td><StatusPill status={s.status} map={WF_STATUS} /></td>
                  <td>{fmtTime(s.decidedAt)}</td>
                  <td>{s.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Signing batches ─────────────────────────────────────────────────────────
const SigningBatchesView = () => {
  const { t } = useTranslation();
  const { orgId, docs, total, workflows, error, load } = useDocs();
  const [batches, setBatches] = useState<SigningBatch[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<SigningBatch | null>(null);
  const loadBatches = useCallback(async () => {
    try { setBatches(newestFirst(await listSigningBatches(orgId))); }
    catch (e) { notifyError(e, t("mer.documents.couldNotLoadSigningBatches")); }
  }, [orgId]);
  useEffect(() => { void loadBatches(); }, [loadBatches]);

  const approved = docs.filter(d => d.status === "approved");
  const filtered = batches.filter(b => matchesSearch(search, b.provider, b.status));

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard docs={docs} total={total} workflows={workflows} />
      <CrudDataTable
        title={t("mer.documents.signingBatches")}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.documents.searchProviderStatus")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.documents.newSigningBatch")}
        emptyTitle={t("mer.documents.noSigningBatchesYet")}
        emptyHint={t("mer.documents.onlyApprovedDocumentsCanBeQueuedFor")}
        onRowClick={setSelected}
        rowKey={b => b.id}
        columns={[
          { key: "provider", header: t("mer.documents.provider"), render: b => b.provider },
          { key: "items", header: t("mer.documents.documents2"), render: b => b.items.length },
          { key: "status", header: t("mer.documents.status"), render: b => <StatusPill status={b.status} map={SEAM_STATUS} /> },
          { key: "created", header: t("mer.documents.created"), render: b => fmtTime(b.createdAt) },
        ]}
      />
      <CrudFormModal
        isOpen={createOpen}
        title={t("mer.documents.newSigningBatch2")}
        submitLabel={t("mer.documents.queueForSigning")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ documentId: approved[0]?.id ?? "", provider: "" }}
        fields={[
          {
            name: "documentId", label: t("mer.documents.approvedDocument"),
            type: "select", required: true,
            options: approved.map(d => ({ value: d.id, label: d.title })),
            validate: v => (v ? null : t("mer.documents.noApprovedDocumentAvailableToSign")),
          },
          { name: "provider", label: t("mer.documents.signingProvider") },
        ]}
        onSubmit={async v => {
          await requestBulkSigning(orgId, {
            documentIds: [String(v.documentId)],
            provider: String(v.provider) || undefined,
          });
          notifySuccess(t("mer.documents.signingBatchQueuedAwaitingProvider"));
          void loadBatches(); void load();
        }}
      />
      <DetailModal
        isOpen={!!selected}
        title={t("mer.documents.signingBatchDetail")}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <Table responsive className="align-middle mb-0">
            <thead><tr>
              <th>{t("mer.documents.document")}</th>
              <th>{t("mer.documents.version")}</th>
              <th>{t("mer.documents.status")}</th>
            </tr></thead>
            <tbody>
              {selected.items.map(i => (
                <tr key={i.documentId}>
                  <td>{normalizeLegacySystemText(t, docs.find(d => d.id === i.documentId)?.title ?? t("mer.documents.relatedDocument"))}</td>
                  <td>v{i.version}</td>
                  <td><StatusPill status={i.status} map={SEAM_STATUS} /></td>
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
  const { t } = useTranslation();
  const { orgId, docs, total, workflows, error } = useDocs();
  const [jobs, setJobs] = useState<OcrJob[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const loadJobs = useCallback(async () => {
    try { setJobs(newestFirst(await listOcrJobs(orgId))); }
    catch (e) { notifyError(e, t("mer.documents.couldNotLoadOcrJobs")); }
  }, [orgId]);
  useEffect(() => { void loadJobs(); }, [loadJobs]);
  const filtered = jobs.filter(j => matchesSearch(search, j.documentType, j.imageRef, j.status));
  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard docs={docs} total={total} workflows={workflows} />
      <CrudDataTable
        title={t("mer.documents.ocrJobs")}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.documents.searchDocumentTypeImage")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.documents.requestOcr")}
        emptyTitle={t("mer.documents.noOcrJobsYet")}
        rowKey={j => j.id}
        columns={[
          { key: "type", header: t("mer.documents.documentType"), render: j => j.documentType },
          { key: "image", header: t("mer.documents.documentImage"), render: j => j.imageRef },
          { key: "status", header: t("mer.documents.status"), render: j => <StatusPill status={j.status} map={SEAM_STATUS} /> },
          { key: "created", header: t("mer.documents.created"), render: j => fmtTime(j.createdAt) },
        ]}
      />
      <CrudFormModal
        isOpen={createOpen}
        title={t("mer.documents.requestDocumentOcr")}
        submitLabel={t("mer.documents.requestOcr")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ documentType: "invoice", imageRef: "" }}
        fields={[
          { name: "documentType", label: t("mer.documents.documentType"), required: true, col: 6 },
          { name: "imageRef", label: t("mer.documents.imageReference"), required: true, col: 6 },
        ]}
        onSubmit={async v => {
          await requestOcr(orgId, {
            documentType: String(v.documentType),
            imageRef: String(v.imageRef),
          });
          notifySuccess(t("mer.documents.ocrQueuedAwaitingProvider"));
          void loadJobs();
        }}
      />
    </React.Fragment>
  );
};

const DocumentsSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={t("mer.documents.documentsApprovals")}
          pageTitle={t("mer.documents.operations")}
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
