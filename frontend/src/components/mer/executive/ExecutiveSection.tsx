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
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  createWorkspace,
  decideApproval,
  executiveOrgId,
  getBriefing,
  getOverview,
  listActionItems,
  listApprovals,
  listWorkspaces,
  updateWorkspace,
  type ActionItem,
  type ApprovalInboxItem,
  type ExecutiveBriefing,
  type ExecutiveOverview,
  type WorkspaceConfig,
} from "@/lib/mer/executive";

// ─────────────────────────────────────────────────────────────────────────────
// executive-workspace admin screens (frontend Phase 6 — FE-15).
// Submenus (from the generated menu map): workspaces / overview /
// briefing / approvals / action-items. The workspace is read-mostly:
// it composes figures through the owning modules' public surfaces,
// each figure carrying its source label, and never re-implements
// their calculations.
// ─────────────────────────────────────────────────────────────────────────────

const SEVERITY_BADGE: Record<string, string> = {
  info: "info",
  warning: "warning",
  critical: "danger",
};

const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

const WorkspacesView = () => {
  const orgId = useOrgId(executiveOrgId);
  const [page, setPage] = useState<PageResult<WorkspaceConfig> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ role: "", title: "", widgetKeys: "", menuRoutes: "", actions: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listWorkspaces(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được không gian làm việc."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const split = (s: string) => s.split(",").map(x => x.trim()).filter(Boolean);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo không gian theo vai trò</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>Vai trò</Label>
                <Input value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="owner / manager…" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tiêu đề</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Widget (khoá, cách nhau dấu phẩy)</Label>
                <Input value={form.widgetKeys} onChange={e => setForm({ ...form, widgetKeys: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Route menu</Label>
                <Input value={form.menuRoutes} onChange={e => setForm({ ...form, menuRoutes: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Hành động</Label>
                <Input value={form.actions} onChange={e => setForm({ ...form, actions: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.role || !form.title}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await createWorkspace(orgId, {
                    role: form.role,
                    title: form.title,
                    widgetKeys: split(form.widgetKeys),
                    menuRoutes: split(form.menuRoutes),
                    actions: split(form.actions),
                  });
                  setSuccess("Đã tạo không gian làm việc.");
                  await load();
                } catch (e) {
                  setError(errText(e, "Không tạo được không gian."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Tạo không gian"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Không gian theo vai trò</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tiêu đề</th>
                <th>Vai trò</th>
                <th>Widget</th>
                <th>Route</th>
                <th>Hành động</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(w => (
                <tr key={w.id}>
                  <td className="fw-medium">{w.title}</td>
                  <td>{w.role}</td>
                  <td className="fs-12">{w.widgetKeys.join(", ") || "—"}</td>
                  <td className="fs-12">{w.menuRoutes.length}</td>
                  <td className="fs-12">{w.actions.join(", ") || "—"}</td>
                  <td>
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await updateWorkspace(orgId, w.id, { title: `${w.title} ` });
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không cập nhật được không gian."));
                          }
                        })()
                      }
                    >
                      Chạm cập nhật
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const OverviewView = () => {
  const orgId = useOrgId(executiveOrgId);
  const [overview, setOverview] = useState<ExecutiveOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    getOverview(orgId)
      .then(setOverview)
      .catch(e => setError(errText(e, "Không tải được tổng quan điều hành.")));
  }, [orgId]);

  if (!overview) {
    return (
      <React.Fragment>
        <MockNotice />
        <ErrorNotice error={error} />
        <p className="text-muted">Đang tải tổng quan…</p>
      </React.Fragment>
    );
  }

  const cards: { label: string; value: string; source: string }[] = [
    { label: "Doanh thu", value: fmtVnd(overview.revenue.value), source: overview.revenue.source },
    { label: "Đơn hàng", value: fmtNum(overview.orders.value), source: overview.orders.source },
    {
      label: "Công nợ phải thu",
      value: `${fmtVnd(overview.receivables.total)} (quá hạn ${fmtVnd(overview.receivables.overdue)})`,
      source: overview.receivables.source,
    },
    {
      label: "Tồn kho cần chú ý",
      value: `${fmtNum(overview.inventoryAlerts.lowStockCount)} SKU dưới ngưỡng · ${fmtNum(overview.inventoryAlerts.openAlertInstances)} cảnh báo mở`,
      source: overview.inventoryAlerts.source,
    },
  ];

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        {cards.map(c => (
          <Col key={c.label} md={6} xl={3} className="mb-3">
            <Card className="mb-0 h-100">
              <CardBody>
                <p className="text-muted fs-13 mb-1">{c.label}</p>
                <h5 className="mb-1">{c.value}</h5>
                <p className="text-muted fs-12 mb-0">Nguồn: {c.source}</p>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tiến độ & phê duyệt</h5>
          <div className="d-flex gap-4 flex-wrap fs-13">
            <span>
              Việc chờ duyệt: <strong>{fmtNum(overview.pendingApprovals)}</strong>
            </span>
            {overview.okrProgress && (
              <span>
                OKR chu kỳ {overview.okrProgress.cycleId}: <strong>{pct(overview.okrProgress.progress)}</strong>{" "}
                <span className="text-muted">(nguồn: {overview.okrProgress.source})</span>
              </span>
            )}
            <span className="text-muted">Tổng hợp lúc {fmtTime(overview.asOf)}</span>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const BriefingView = () => {
  const orgId = useOrgId(executiveOrgId);
  const [briefing, setBriefing] = useState<ExecutiveBriefing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      setBriefing(await getBriefing(orgId));
    } catch (e) {
      setError(errText(e, "Không tạo được bản tóm tắt điều hành."));
    } finally {
      setBusy(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">Tóm tắt điều hành</h5>
            <Button size="sm" color="primary" disabled={busy} onClick={() => void load()}>
              {busy ? <Spinner size="sm" /> : "Tạo lại"}
            </Button>
          </div>
          {briefing && (
            <React.Fragment>
              <ul className="fs-13">
                {briefing.lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              {briefing.openAlerts.length > 0 && (
                <React.Fragment>
                  <h6>Cảnh báo đang mở</h6>
                  <Table size="sm" className="align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Chỉ số</th>
                        <th>Giá trị / ngưỡng</th>
                        <th>Mức độ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {briefing.openAlerts.map(a => (
                        <tr key={a.instanceId}>
                          <td className="fs-12">{a.metric}</td>
                          <td>
                            {fmtNum(a.value)} / {fmtNum(a.limit)}
                          </td>
                          <td>
                            <Badge color={SEVERITY_BADGE[a.severity] ?? "secondary"}>{a.severity}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </React.Fragment>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                Tạo lúc {fmtTime(briefing.generatedAt)}
                {briefing.cycleId ? ` · chu kỳ ${briefing.cycleId}` : ""} · các dòng tóm tắt được soạn từ số liệu
                thật của các module sở hữu (không dùng mô hình AI bên ngoài).
              </p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ApprovalsView = () => {
  const orgId = useOrgId(executiveOrgId);
  const [items, setItems] = useState<ApprovalInboxItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setItems(await listApprovals(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được hộp duyệt."));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (item: ApprovalInboxItem, decision: "approved" | "rejected") => {
    setError(null);
    setSuccess(null);
    try {
      await decideApproval(orgId, item.workflowId, { decision });
      setSuccess(`Đã ${decision === "approved" ? "duyệt" : "từ chối"}: ${item.documentTitle}.`);
      await load();
    } catch (e) {
      setError(errText(e, "Không quyết định được — việc duyệt thật thuộc module Chứng từ & Phê duyệt."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hộp phê duyệt điều hành</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Chứng từ</th>
                <th>Loại</th>
                <th>Bước</th>
                <th>Người duyệt / vai trò</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.workflowId + item.documentId}>
                  <td className="fw-medium">
                    {item.documentTitle}
                    <div className="text-muted fs-12">{item.deeplink}</div>
                  </td>
                  <td>{item.documentType}</td>
                  <td>
                    {item.currentStep}/{item.stepCount}
                  </td>
                  <td className="fs-13">{item.approverId ?? item.role ?? "—"}</td>
                  <td className="text-nowrap">
                    <Button size="sm" color="success" outline onClick={() => void decide(item, "approved")}>
                      Duyệt
                    </Button>{" "}
                    <Button size="sm" color="danger" outline onClick={() => void decide(item, "rejected")}>
                      Từ chối
                    </Button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted py-4">
                    Không có việc chờ duyệt.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <p className="text-muted fs-13 mt-3 mb-0">
            Hộp duyệt tổng hợp các luồng phê duyệt của module Chứng từ &amp; Phê duyệt; quyết định được chuyển tiếp về
            đúng luồng gốc.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ActionItemsView = () => {
  const orgId = useOrgId(executiveOrgId);
  const [items, setItems] = useState<ActionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listActionItems(orgId)
      .then(setItems)
      .catch(e => setError(errText(e, "Không tải được việc cần xử lý.")));
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Việc cần xử lý</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Việc</th>
                <th>Loại</th>
                <th>Nguồn</th>
                <th>Mức độ</th>
                <th>Người phụ trách</th>
                <th>Tạo lúc</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.key}>
                  <td className="fw-medium">
                    {item.title}
                    <div className="text-muted fs-12">{item.deeplink}</div>
                  </td>
                  <td>
                    <Badge color={item.kind === "approval" ? "info" : "warning"}>{item.kind}</Badge>
                  </td>
                  <td className="fs-13">
                    {item.sourceType} · {item.sourceId}
                  </td>
                  <td>
                    {item.severity ? (
                      <Badge color={SEVERITY_BADGE[item.severity] ?? "secondary"}>{item.severity}</Badge>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="fs-13">{item.assigneeId ?? "—"}</td>
                  <td className="fs-13">{fmtTime(item.createdAt)}</td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    Không có việc cần xử lý.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ExecutiveSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    workspaces: "Không gian theo vai trò",
    overview: "Tổng quan điều hành",
    briefing: "Tóm tắt điều hành",
    approvals: "Hộp phê duyệt",
    "action-items": "Việc cần xử lý",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? "Không gian điều hành"} pageTitle="Điều hành" />
        {section === "workspaces" && <WorkspacesView />}
        {section === "overview" && <OverviewView />}
        {section === "briefing" && <BriefingView />}
        {section === "approvals" && <ApprovalsView />}
        {section === "action-items" && <ActionItemsView />}
      </div>
    </div>
  );
};

export default ExecutiveSection;
