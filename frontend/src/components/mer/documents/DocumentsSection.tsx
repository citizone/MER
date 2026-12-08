"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  addVersion,
  createDocument,
  decideWorkflow,
  docOrgId,
  getWorkflow,
  listDocuments,
  listSignatures,
  listVersions,
  listWorkflows,
  startApproval,
  type ApprovalStepInput,
  type ApprovalWorkflow,
  type DocumentRecord,
  type DocumentVersion,
  type SignatureRecord,
} from "@/lib/mer/documents";
import type { PageResult } from "@/lib/mer/api";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
} from "@/components/mer/shared";

const DOC_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Nháp", color: "warning" },
  "in-approval": { label: "Đang duyệt", color: "info" },
  approved: { label: "Đã duyệt", color: "success" },
  rejected: { label: "Bị từ chối", color: "danger" },
};

const WF_STATUS: Record<string, { label: string; color: string }> = {
  "in-progress": { label: "Đang chờ duyệt", color: "info" },
  approved: { label: "Đã duyệt xong", color: "success" },
  rejected: { label: "Đã bị từ chối", color: "danger" },
};

// ── Documents (+ versions + signatures + start approval) ───────────────────
const DocumentsView = () => {
  const orgId = docOrgId();
  const [page, setPage] = useState<PageResult<DocumentRecord> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState("contract");
  const [sourceType, setSourceType] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [content, setContent] = useState("");
  const [selected, setSelected] = useState<DocumentRecord | null>(null);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [signatures, setSignatures] = useState<SignatureRecord[]>([]);
  const [newContent, setNewContent] = useState("");
  const [stepsJson, setStepsJson] = useState(
    '[{"role":"truong-phong"},{"approverId":""}]'
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listDocuments(
          orgId,
          statusFilter
            ? { status: statusFilter as DocumentRecord["status"] }
            : {},
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được tài liệu."));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createDocument(orgId, {
        title,
        documentType,
        sourceType: sourceType || undefined,
        sourceId: sourceId || undefined,
        content,
      });
      setNotice("Đã tạo tài liệu (phiên bản 1).");
      setTitle("");
      setContent("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được tài liệu."));
    }
  };

  const openDoc = async (d: DocumentRecord) => {
    setSelected(d);
    setError(null);
    try {
      const [vs, ss] = await Promise.all([
        listVersions(orgId, d.id),
        listSignatures(orgId, d.id),
      ]);
      setVersions(vs);
      setSignatures(ss);
    } catch (e) {
      setError(errText(e, "Không tải được chi tiết tài liệu."));
    }
  };

  const addVer = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      const v = await addVersion(orgId, selected.id, { content: newContent });
      setNotice(`Đã thêm phiên bản ${v.version}.`);
      setNewContent("");
      void openDoc({ ...selected, currentVersion: v.version });
      void load();
    } catch (e) {
      setError(errText(e, "Không thêm được phiên bản mới (tài liệu đang duyệt không sửa được)."));
    }
  };

  const start = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      const steps = JSON.parse(stepsJson || "[]") as ApprovalStepInput[];
      await startApproval(orgId, selected.id, steps);
      setNotice("Đã khởi tạo luồng phê duyệt.");
      void load();
    } catch (e) {
      setError(errText(e, "Không khởi tạo được luồng duyệt (kiểm tra JSON các bước)."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tài liệu</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tiêu đề</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Loại tài liệu</Label>
                <Input value={documentType} onChange={e => setDocumentType(e.target.value)} placeholder="contract / policy / quote…" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Đối tượng nguồn (loại)</Label>
                <Input value={sourceType} onChange={e => setSourceType(e.target.value)} placeholder="supplier…" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Đối tượng nguồn (ID)</Label>
                <Input value={sourceId} onChange={e => setSourceId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!title || !content}>
                Tạo
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3">
            <Label>Nội dung phiên bản 1</Label>
            <Input
              type="textarea"
              rows={3}
              value={content}
              onChange={e => setContent(e.target.value)}
            />
          </FormGroup>
          <FormGroup className="mb-3" style={{ maxWidth: 240 }}>
            <Label>Lọc trạng thái</Label>
            <Input
              type="select"
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setPageNo(1);
              }}
            >
              <option value="">Tất cả</option>
              {Object.entries(DOC_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Input>
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tiêu đề</th>
                  <th>Loại</th>
                  <th>Nguồn</th>
                  <th>Phiên bản hiện tại</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(d => (
                  <tr key={d.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openDoc(d)}>
                        {d.title}
                      </Button>
                    </td>
                    <td>{d.documentType}</td>
                    <td>
                      {d.sourceType ? `${d.sourceType}${d.sourceId ? ` · ${d.sourceId}` : ""}` : "—"}
                    </td>
                    <td>v{d.currentVersion}</td>
                    <td>
                      <Badge color={DOC_STATUS[d.status]?.color ?? "secondary"}>
                        {DOC_STATUS[d.status]?.label ?? d.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có tài liệu nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>

      {selected && (
        <Card className="mt-3">
          <CardBody>
            <h5 className="card-title mb-3">Chi tiết — {selected.title}</h5>
            <Row>
              <Col md={7}>
                <h6>Phiên bản</h6>
                <Table responsive className="align-middle">
                  <thead>
                    <tr>
                      <th>Bản</th>
                      <th>Nội dung (rút gọn)</th>
                      <th>SHA-256</th>
                      <th>Tạo lúc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {versions.map(v => (
                      <tr key={v.id}>
                        <td>v{v.version}</td>
                        <td className="fs-12">{v.content.slice(0, 80)}…</td>
                        <td className="fs-12">{v.contentHash.slice(0, 16)}…</td>
                        <td>{fmtTime(v.createdAt)}</td>
                      </tr>
                    ))}
                    {versions.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          Chưa có phiên bản nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
                <FormGroup className="mb-2">
                  <Label>Nội dung phiên bản mới</Label>
                  <Input
                    type="textarea"
                    rows={2}
                    value={newContent}
                    onChange={e => setNewContent(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" size="sm" onClick={() => void addVer()} disabled={!newContent}>
                  Thêm phiên bản
                </Button>
              </Col>
              <Col md={5}>
                <h6>Khởi tạo phê duyệt</h6>
                <FormGroup className="mb-2">
                  <Label>Các bước duyệt (JSON: approverId hoặc role, theo thứ tự)</Label>
                  <Input
                    type="textarea"
                    rows={2}
                    value={stepsJson}
                    onChange={e => setStepsJson(e.target.value)}
                  />
                </FormGroup>
                <Button
                  color="info"
                  size="sm"
                  className="mb-3"
                  onClick={() => void start()}
                  disabled={selected.status !== "draft"}
                >
                  Bắt đầu duyệt
                </Button>
                <h6>Hồ sơ ký điện tử (bản ghi)</h6>
                <p className="text-muted fs-12">
                  Bản ghi ký gồm người ký + thời gian + SHA-256 của nội dung phiên bản
                  đã duyệt — chứng minh nội dung được duyệt trong MER, không phải chữ
                  ký số có chứng thư (CA).
                </p>
                <Table responsive className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Người ký</th>
                      <th>Bản</th>
                      <th>SHA-256</th>
                      <th>Ký lúc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signatures.map(s => (
                      <tr key={s.id}>
                        <td>{s.signerId}</td>
                        <td>v{s.version}</td>
                        <td className="fs-12">{s.contentHash.slice(0, 16)}…</td>
                        <td>{fmtTime(s.signedAt)}</td>
                      </tr>
                    ))}
                    {signatures.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          Chưa có bản ghi ký nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </Col>
            </Row>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

// ── Approval workflows (pending approvals + decide) ────────────────────────
const ApprovalsView = () => {
  const orgId = docOrgId();
  const [items, setItems] = useState<ApprovalWorkflow[]>([]);
  const [documentFilter, setDocumentFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<ApprovalWorkflow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(
        await listWorkflows(orgId, documentFilter ? { documentId: documentFilter } : {})
      );
    } catch (e) {
      setError(errText(e, "Không tải được luồng phê duyệt."));
    } finally {
      setLoading(false);
    }
  }, [orgId, documentFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (w: ApprovalWorkflow, decision: "approved" | "rejected") => {
    setError(null);
    setNotice(null);
    try {
      const next = await decideWorkflow(orgId, w.id, {
        decision,
        note: notes[w.id] || undefined,
      });
      setNotice(
        next.status === "approved"
          ? "Luồng duyệt đã hoàn tất — tài liệu được duyệt và bản ghi ký đã được tạo."
          : decision === "rejected"
            ? "Đã từ chối — luồng duyệt dừng ngay."
            : "Đã duyệt bước hiện tại, chuyển sang bước tiếp theo."
      );
      void load();
    } catch (e) {
      setError(errText(e, "Không xử lý được bước duyệt."));
    }
  };

  const openWorkflow = async (w: ApprovalWorkflow) => {
    setError(null);
    try {
      setSelected(await getWorkflow(orgId, w.id));
    } catch (e) {
      setError(errText(e, "Không tải được chi tiết luồng duyệt."));
    }
  };

  const pending = items.filter(w => w.status === "in-progress");

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            Luồng phê duyệt {pending.length > 0 && <Badge color="info">{pending.length} đang chờ</Badge>}
          </h5>
          <FormGroup className="mb-3" style={{ maxWidth: 360 }}>
            <Label>Lọc theo tài liệu (ID)</Label>
            <Input value={documentFilter} onChange={e => setDocumentFilter(e.target.value)} />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tài liệu</th>
                  <th>Trạng thái</th>
                  <th>Bước hiện tại</th>
                  <th>Các bước</th>
                  <th>Quyết định bước hiện tại</th>
                </tr>
              </thead>
              <tbody>
                {items.map(w => (
                  <tr key={w.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openWorkflow(w)}>
                        {w.documentId}
                      </Button>
                    </td>
                    <td>
                      <Badge color={WF_STATUS[w.status]?.color ?? "secondary"}>
                        {WF_STATUS[w.status]?.label ?? w.status}
                      </Badge>
                    </td>
                    <td>{w.status === "in-progress" ? `Bước ${w.currentStep}/${w.steps.length}` : "—"}</td>
                    <td className="fs-12">
                      {w.steps
                        .map(
                          s =>
                            `${s.stepOrder}. ${s.approverId ?? s.role ?? "?"} [${s.status}]`
                        )
                        .join(" · ")}
                    </td>
                    <td>
                      {w.status === "in-progress" && (
                        <div className="d-flex gap-1" style={{ minWidth: 240 }}>
                          <Input
                            bsSize="sm"
                            placeholder="Ghi chú…"
                            value={notes[w.id] ?? ""}
                            onChange={e => setNotes(p => ({ ...p, [w.id]: e.target.value }))}
                          />
                          <Button size="sm" color="success" onClick={() => void decide(w, "approved")}>
                            Duyệt
                          </Button>
                          <Button size="sm" color="danger" outline onClick={() => void decide(w, "rejected")}>
                            Từ chối
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có luồng phê duyệt nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          {selected && (
            <p className="text-muted fs-13 mt-3 mb-0">
              Luồng {selected.id}: tạo lúc {fmtTime(selected.createdAt)}, cập nhật{" "}
              {fmtTime(selected.updatedAt)} ·{" "}
              {selected.steps
                .filter(s => s.decidedAt)
                .map(s => `Bước ${s.stepOrder} quyết bởi ${s.decidedBy ?? "—"} lúc ${fmtTime(s.decidedAt)}`)
                .join(" · ") || "Chưa có bước nào được quyết."}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const DocumentsSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Tài liệu & phê duyệt" pageTitle="Vận hành" />
          {section === "documents" && <DocumentsView />}
          {section === "approvals" && <ApprovalsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default DocumentsSection;
