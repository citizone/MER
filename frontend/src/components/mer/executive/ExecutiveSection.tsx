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
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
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
import {
  enumLabel,
  localizeBriefingLine,
  localizeRecordText,
  metricLabelText,
  normalizeLegacySystemText,
  sourceLabelText,
} from "@/lib/mer/systemLabels";
import { roundTo } from "@/lib/mer/core";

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

const SEVERITY_LABEL: Record<string, string> = {
  info: "mer.executive.severityInfo",
  warning: "mer.executive.severityWarning",
  critical: "mer.executive.severityCritical",
};

const pct = (v: number): string => `${roundTo(v * 100, 1)}%`;

const WorkspacesView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.executive.couldNotLoadWorkspaces")));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const split = (s: string) => s.split(",").map(x => x.trim()).filter(Boolean);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.executive.createRoleWorkspace")}</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.executive.role")}</Label>
                <Input value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="owner / manager…" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.executive.title")}</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("mer.executive.widgetsCommaSeparated")}</Label>
                <Input value={form.widgetKeys} onChange={e => setForm({ ...form, widgetKeys: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.executive.menuRoutes")}</Label>
                <Input value={form.menuRoutes} onChange={e => setForm({ ...form, menuRoutes: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.executive.actions")}</Label>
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
                  setSuccess(t("mer.executive.workspaceCreated"));
                  await load();
                } catch (e) {
                  setError(errText(e, t("mer.executive.couldNotCreateWorkspace")));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : t("mer.executive.createWorkspace")}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.executive.roleWorkspaces")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.executive.title")}</th>
                <th>{t("mer.executive.role")}</th>
                <th>{t("mer.executive.widgetCount")}</th>
                <th>{t("mer.executive.menuItemCount")}</th>
                <th>{t("mer.executive.actions")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(w => (
                <tr key={w.id}>
                  <td className="fw-medium">{w.title}</td>
                  <td>{enumLabel(t, w.role)}</td>
                  <td className="fs-12">{t("mer.executive.widgetsCount", { v0: w.widgetKeys.length })}</td>
                  <td className="fs-12">{w.menuRoutes.length}</td>
                  <td className="fs-12">{w.actions.map(a => enumLabel(t, a)).join(", ") || "—"}</td>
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
                            setError(errText(e, t("mer.executive.couldNotUpdateWorkspace")));
                          }
                        })()
                      }
                    >
                      {t("mer.executive.touchUpdate")}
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
  const { t } = useTranslation();
  const orgId = useOrgId(executiveOrgId);
  const [overview, setOverview] = useState<ExecutiveOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    getOverview(orgId)
      .then(setOverview)
      .catch(e => setError(errText(e, t("mer.executive.couldNotLoadOverview"))));
  }, [orgId]);

  if (!overview) {
    return (
      <React.Fragment>
        <ErrorNotice error={error} />
        <p className="text-muted">{t("mer.executive.loadingOverview")}</p>
      </React.Fragment>
    );
  }

  const cards: { label: string; value: string; source: string }[] = [
    { label: t("mer.executive.revenue"), value: fmtVnd(overview.revenue.value), source: sourceLabelText(t, overview.revenue.source) },
    { label: t("mer.executive.orders"), value: fmtNum(overview.orders.value), source: sourceLabelText(t, overview.orders.source) },
    {
      label: t("mer.executive.receivables"),
      value: t("mer.executive.overdueAmount", { v0: fmtVnd(overview.receivables.total), v1: fmtVnd(overview.receivables.overdue) }),
      source: sourceLabelText(t, overview.receivables.source),
    },
    {
      label: t("mer.executive.inventoryNeedingAttention"),
      value: t("mer.executive.inventoryAlertSummary", { v0: fmtNum(overview.inventoryAlerts.lowStockCount), v1: fmtNum(overview.inventoryAlerts.openAlertInstances) }),
      source: sourceLabelText(t, overview.inventoryAlerts.source),
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        {cards.map(c => (
          <Col key={c.label} md={6} xl={3} className="mb-3">
            <Card className="mb-0 h-100">
              <CardBody>
                <p className="text-muted fs-13 mb-1">{c.label}</p>
                <h5 className="mb-1">{c.value}</h5>
                <p className="text-muted fs-12 mb-0">{t("mer.executive.source", { v0: c.source })}</p>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.executive.progressAndApprovals")}</h5>
          <div className="d-flex gap-4 flex-wrap fs-13">
            <span>
              {t("mer.executive.pendingApprovals")} <strong>{fmtNum(overview.pendingApprovals)}</strong>
            </span>
            {overview.okrProgress && (
              <span>
                {t("mer.executive.currentOkrProgress")} <strong>{pct(overview.okrProgress.progress)}</strong>{" "}
                <span className="text-muted">{t("mer.executive.sourceInline", { v0: sourceLabelText(t, overview.okrProgress.source) })}</span>
              </span>
            )}
            <span className="text-muted">{t("mer.executive.compiledAt", { v0: fmtTime(overview.asOf) })}</span>
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const BriefingView = () => {
  const { t } = useTranslation();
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
      setError(errText(e, t("mer.executive.couldNotCreateBriefing")));
    } finally {
      setBusy(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">{t("mer.executive.executiveBriefing")}</h5>
            <Button size="sm" color="primary" disabled={busy} onClick={() => void load()}>
              {busy ? <Spinner size="sm" /> : t("mer.executive.regenerate")}
            </Button>
          </div>
          {briefing && (
            <React.Fragment>
              <ul className="fs-13">
                {briefing.lineItems && briefing.lineItems.length > 0
                  ? briefing.lineItems.map((line, i) => (
                      <li key={i}>{localizeBriefingLine(t, line)}</li>
                    ))
                  : briefing.lines.map((line, i) => <li key={i}>{normalizeLegacySystemText(t, line)}</li>)}
              </ul>
              {briefing.openAlerts.length > 0 && (
                <React.Fragment>
                  <h6>{t("mer.executive.openAlerts")}</h6>
                  <Table responsive size="sm" className="align-middle mb-0">
                    <thead>
                      <tr>
                        <th>{t("mer.executive.metric")}</th>
                        <th>{t("mer.executive.valueThreshold")}</th>
                        <th>{t("mer.executive.severity")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {briefing.openAlerts.map(a => (
                        <tr key={a.instanceId}>
                          <td className="fs-12">{metricLabelText(t, a.metric)}</td>
                          <td>
                            {fmtNum(a.value)} / {fmtNum(a.limit)}
                          </td>
                          <td>
                            <Badge color={SEVERITY_BADGE[a.severity] ?? "secondary"}>{SEVERITY_LABEL[a.severity] ? t(SEVERITY_LABEL[a.severity]) : enumLabel(t, a.severity)}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </React.Fragment>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                {t("mer.executive.briefingFootnote", { v0: fmtTime(briefing.generatedAt) })}
              </p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ApprovalsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(executiveOrgId);
  const [items, setItems] = useState<ApprovalInboxItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setItems(await listApprovals(orgId));
    } catch (e) {
      setError(errText(e, t("mer.executive.couldNotLoadApprovalInbox")));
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
      setSuccess(decision === "approved" ? t("mer.executive.approvedDocument", { v0: item.documentTitle }) : t("mer.executive.rejectedDocument", { v0: item.documentTitle }));
      await load();
    } catch (e) {
      setError(errText(e, t("mer.executive.couldNotDecideApproval")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.executive.executiveApprovalInbox")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.executive.document")}</th>
                <th>{t("mer.executive.type")}</th>
                <th>{t("mer.executive.step")}</th>
                <th>{t("mer.executive.approverRole")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.workflowId + item.documentId}>
                  <td className="fw-medium">
                    {normalizeLegacySystemText(t, item.documentTitle)}
                  </td>
                  <td>{enumLabel(t, item.documentType)}</td>
                  <td>
                    {item.currentStep}/{item.stepCount}
                  </td>
                  <td className="fs-13">{item.role ? enumLabel(t, item.role) : "—"}</td>
                  <td className="text-nowrap">
                    <Button size="sm" color="success" outline onClick={() => void decide(item, "approved")}>
                      {t("mer.executive.approve")}
                    </Button>{" "}
                    <Button size="sm" color="danger" outline onClick={() => void decide(item, "rejected")}>
                      {t("mer.executive.reject")}
                    </Button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted py-4">
                    {t("mer.executive.noPendingApprovals")}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <p className="text-muted fs-13 mt-3 mb-0">
            {t("mer.executive.approvalInboxNote")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ActionItemsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(executiveOrgId);
  const [items, setItems] = useState<ActionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listActionItems(orgId)
      .then(setItems)
      .catch(e => setError(errText(e, t("mer.executive.couldNotLoadActionItems"))));
  }, [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.executive.actionItems")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.executive.item")}</th>
                <th>{t("mer.executive.type")}</th>
                <th>{t("mer.executive.sourceColumn")}</th>
                <th>{t("mer.executive.severity")}</th>
                <th>{t("mer.executive.assignee")}</th>
                <th>{t("mer.executive.createdAt")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.key}>
                  <td className="fw-medium">
                    {localizeRecordText(t, item, "title")}
                  </td>
                  <td>
                    <Badge color={item.kind === "approval" ? "info" : "warning"}>{item.kind === "approval" ? t("mer.executive.kindApproval") : t("mer.executive.kindAlert")}</Badge>
                  </td>
                  <td className="fs-13">{enumLabel(t, item.sourceType)}</td>
                  <td>
                    {item.severity ? (
                      <Badge color={SEVERITY_BADGE[item.severity] ?? "secondary"}>{SEVERITY_LABEL[item.severity] ? t(SEVERITY_LABEL[item.severity]) : enumLabel(t, item.severity)}</Badge>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="fs-13">{item.assigneeId ? t("mer.executive.assigned") : t("mer.executive.unassigned")}</td>
                  <td className="fs-13">{fmtTime(item.createdAt)}</td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    {t("mer.executive.noActionItems")}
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
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    workspaces: t("mer.executive.roleWorkspaces"),
    overview: t("mer.executive.executiveOverview"),
    briefing: t("mer.executive.executiveBriefing"),
    approvals: t("mer.executive.approvalInbox"),
    "action-items": t("mer.executive.actionItems"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? t("mer.executive.executiveWorkspace")} pageTitle={t("mer.executive.executive")} />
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
