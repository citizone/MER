"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { matchesSearch, normalizeSearchText } from "@/lib/mer/text";
import { useTranslation } from "react-i18next";
import {
  ErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
  type CrudFormValues,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import RevenueOrdersChart from "@/components/mer/dashboard/RevenueOrdersChart";
import type { DailySalesPoint } from "@/lib/mer/dashboardSeries";
import type { PageResult } from "@/lib/mer/api";
import {
  METRIC_KEYS,
  acknowledgeAlert,
  assignAlertTask,
  completeAlertTask,
  createAlertRule,
  createDefinition,
  createSchedule,
  deleteAlertRule,
  deleteDefinition,
  deleteSchedule,
  escalateAlert,
  evaluateAlerts,
  getRevenueRootCause,
  getSalesTimeSeries,
  getSuggestionQuality,
  listAlertInstances,
  listAlertRules,
  listAlertTasks,
  listDefinitions,
  listDigests,
  listMetrics,
  listPurchaseSuggestions,
  listRuns,
  listSchedules,
  reportingOrgId,
  resolveAlert,
  runDigest,
  runDueSchedules,
  runReport,
  suggestionFeedback,
  updateAlertRule,
  updateDefinition,
  updateSchedule,
  type AlertInstance,
  type AlertRule,
  type AlertTask,
  type MetricKey,
  type MetricSnapshot,
  type PurchaseSuggestion,
  type ReportChannel,
  type ReportDefinition,
  type ReportDigest,
  type ReportRun,
  type RevenueRootCause,
  type ScheduledReport,
  type SuggestionQuality,
} from "@/lib/mer/reporting";
import {
  enumLabel,
  localizeBriefingLine,
  localizeRecordText,
  localizeSystemName,
  normalizeLegacySystemText,
} from "@/lib/mer/systemLabels";

// ─────────────────────────────────────────────────────────────────────────────
// reporting-alerts admin screens (sprint 2 professionalization).
// Velzon list pattern via the shared CRUD components: auto-search
// (debounced, server-side `q`), newest first, create/edit modal with
// inline validation, delete confirmation, toasts. Every figure is
// real API data; metric/status/channel keys are shown with vi/en
// labels, never raw. Sections: reports (KPI + chart lead) / revenue /
// metrics / definitions / schedules / alert-rules / alerts /
// alert-tasks / digests / runs / purchase-suggestions /
// suggestion-quality.
// ─────────────────────────────────────────────────────────────────────────────


function useDebounced(value: string, ms = 300): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

const PAGE_SIZE = 20;

const METRIC_LABELS: Record<string, string> = {
  "sales.total": "mer.reporting.revenue",
  "sales.orders": "mer.reporting.orders2",
  "sales.vat": "mer.reporting.outputVAT",
  "inventory.availableUnits": "mer.reporting.availableStockUnits",
  "inventory.lowStockCount": "mer.reporting.skusBelowStockThreshold",
  "ledger.balance": "mer.reporting.ledgerBalance",
  "purchasing.openOrders": "mer.reporting.openPurchaseOrders",
  "purchasing.openValue": "mer.reporting.openPurchaseValue",
};

const CATEGORY_LABELS: Record<string, string> = {
  sales: "mer.reporting.sales",
  inventory: "mer.reporting.inventory",
  finance: "mer.reporting.finance",
  purchasing: "mer.reporting.purchasing",
};

const SEVERITY: Record<string, { color: "info" | "warning" | "danger"; label: string }> = {
  info: { color: "info", label: "mer.reporting.info" },
  warning: { color: "warning", label: "mer.reporting.warning" },
  critical: { color: "danger", label: "mer.reporting.critical3" },
};

const ALERT_STATUS: Record<string, { color: "danger" | "info" | "warning" | "success"; label: string }> = {
  open: { color: "danger", label: "mer.reporting.open" },
  acknowledged: { color: "info", label: "mer.reporting.acknowledged" },
  escalated: { color: "warning", label: "mer.reporting.escalated" },
  resolved: { color: "success", label: "mer.reporting.resolved" },
};

const CHANNEL_LABELS: Record<string, string> = {
  "in-app": "mer.reporting.inApp",
  email: "mer.reporting.email",
  sms: "mer.reporting.sms",
  zalo: "mer.reporting.zalo",
};

const OPERATOR_LABELS: Record<string, string> = {
  gt: ">",
  gte: "≥",
  lt: "<",
  lte: "≤",
};

const isMoney = (metric: string): boolean =>
  metric === "sales.total" ||
  metric === "sales.vat" ||
  metric === "ledger.balance" ||
  metric === "purchasing.openValue";

const fmtMetric = (metric: string, value: number): string =>
  isMoney(metric) ? fmtVnd(value) : fmtNum(value);

function useLabels() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "vi";
  const metricLabel = (metric: string): string => {
    const pair = METRIC_LABELS[metric];
    return pair ? t(pair) : t("mer.reporting.otherMetric");
  };
  const pairLabel = (
    map: Record<string, string>,
    key: string
  ): string => {
    const pair = map[key];
    return pair ? t(pair) : enumLabel(t, key);
  };
  return { lang, t, metricLabel, pairLabel };
}

const metricOptions = (metricLabel: (m: string) => string) =>
  METRIC_KEYS.map(m => ({ value: m, label: metricLabel(m) }));

const channelOptions = (t: (key: string, options?: Record<string, string | number>) => string) =>
  (Object.keys(CHANNEL_LABELS) as ReportChannel[]).map(c => ({
    value: c,
    label: t(CHANNEL_LABELS[c]!),
  }));

const recipientsField = (t: (key: string, options?: Record<string, string | number>) => string): CrudField => ({
  name: "recipients",
  label: t("mer.reporting.recipientsCommaSeparated"),
  col: 12,
  validate: (value, values) => {
    if (!value) return null;
    const parts = value.split(",").map(s => s.trim()).filter(Boolean);
    if (values.channel === "email") {
      const bad = parts.find(p => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p));
      if (bad)
        return t("mer.reporting.invalidEmailAddress", { v0: bad });
    }
    return null;
  },
});

const splitRecipients = (value: string | boolean): string[] =>
  typeof value === "string"
    ? value.split(",").map(s => s.trim()).filter(Boolean)
    : [];

/** KPI stat cards (Velzon card-animate) from live metric snapshots. */
function MetricCards({ metrics }: { metrics: MetricSnapshot[] }) {
  const { t, metricLabel } = useLabels();
  if (metrics.length === 0) return null;
  return (
    <Row className="g-3 mb-3">
      {metrics.slice(0, 4).map(m => (
        <Col key={m.id} xl={3} md={6} sm={6} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={metricLabel(m.metric)}>
                {metricLabel(m.metric)}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">{fmtMetric(m.metric, m.value)}</h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                {t("mer.reporting.last30DaysComputed")}{" "}
                {fmtTime(m.computedAt)}
              </p>
            </CardBody>
          </Card>
        </Col>
      ))}
    </Row>
  );
}

function SalesChartCard() {
  const orgId = useOrgId(reportingOrgId);
  const { t } = useLabels();
  const [points, setPoints] = useState<DailySalesPoint[]>([]);
  const [total, setTotal] = useState<{ revenue: number; orders: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orgId) return;
    getSalesTimeSeries(orgId, 14)
      .then(series => {
        setPoints(
          series.points.map(p => ({
            dateKey: p.date,
            label: `${p.date.slice(8, 10)}/${p.date.slice(5, 7)}`,
            revenue: p.revenue,
            orders: p.orders,
          }))
        );
        setTotal({ revenue: series.totalRevenue, orders: series.totalOrders });
      })
      .catch(e =>
        setError(errText(e, t("mer.reporting.couldNotLoadTheRevenueChart")))
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  return (
    <Card className="mb-3">
      <CardHeader className="align-items-center d-flex">
        <h4 className="card-title mb-0 flex-grow-1">
          {t("mer.reporting.revenueOrdersLast14Days")}
        </h4>
      </CardHeader>
      <CardBody>
        {loading ? (
          <div className="d-flex align-items-center gap-2 text-muted py-4">
            <Spinner size="sm" /> {t("mer.reporting.loading")}
          </div>
        ) : error ? (
          <Alert color="danger" className="py-2 mb-0">{error}</Alert>
        ) : !total || total.orders === 0 ? (
          <div className="text-center text-muted py-4">
            <i className="ri-inbox-line fs-24 d-block mb-2"></i>
            <p className="mb-0">
              {t("mer.reporting.noOrdersInTheLast14Days")}
            </p>
          </div>
        ) : (
          <React.Fragment>
            <RevenueOrdersChart points={points} />
            <p className="text-muted fs-12 mb-0">
              {t("mer.reporting.revenue")} {fmtVnd(total.revenue)} ·{" "}
              {fmtNum(total.orders)} {t("mer.reporting.ordersFullyReturnedOrdersExcluded")}
            </p>
          </React.Fragment>
        )}
      </CardBody>
    </Card>
  );
}

// ── Report definitions CRUD ─────────────────────────────────────────────────

function DefinitionsView({ onRun }: { onRun?: (d: ReportDefinition) => void }) {
  const orgId = useOrgId(reportingOrgId);
  const { t, metricLabel, pairLabel } = useLabels();
  const [page, setPage] = useState<PageResult<ReportDefinition> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ReportDefinition | "new" | null>(null);
  const [deleting, setDeleting] = useState<ReportDefinition | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      setPage(await listDefinitions(orgId, pageNum, PAGE_SIZE, q));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadReportDefinitions")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, pageNum, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const fields: CrudField[] = [
    {
      name: "code",
      label: t("mer.reporting.reportCode"),
      required: true,
      col: 4,
      disabled: editing !== "new",
      pattern: /^[A-Za-z0-9][A-Za-z0-9-]*$/,
      patternMessage: t("mer.reporting.codeMayOnlyContainLettersDigitsAndHyphens"),
      placeholder: "RPT-DOANH-THU",
    },
    { name: "name", label: t("mer.reporting.reportName"), required: true, col: 8 },
    {
      name: "category",
      label: t("mer.reporting.category"),
      type: "select",
      col: 4,
      options: Object.keys(CATEGORY_LABELS).map(c => ({
        value: c,
        label: pairLabel(CATEGORY_LABELS, c),
      })),
    },
    {
      name: "metric",
      label: t("mer.reporting.metric"),
      type: "select",
      col: 4,
      disabled: editing !== "new",
      options: metricOptions(metricLabel),
    },
    {
      name: "windowDays",
      label: t("mer.reporting.defaultWindowDays"),
      type: "number",
      col: 4,
      required: true,
      min: 1,
      max: 365,
    },
    {
      name: "accountCode",
      label: t("mer.reporting.ledgerAccountForLedgerBalance"),
      col: 6,
      validate: (value, values) =>
        values.metric === "ledger.balance" && !value
          ? t("mer.reporting.ledgerBalanceRequiresAnAccountCode")
          : null,
    },
    {
      name: "dashboard",
      label: t("mer.reporting.pinToDashboard"),
      type: "checkbox",
      col: 6,
    },
    ...(editing !== "new"
      ? [
          {
            name: "active",
            label: t("mer.reporting.active"),
            type: "checkbox" as const,
            col: 6,
          },
        ]
      : []),
  ];

  const submit = async (values: CrudFormValues) => {
    const body = {
      name: String(values.name),
      category: String(values.category),
      windowDays: Number(values.windowDays),
      accountCode: String(values.accountCode || "") || undefined,
      dashboard: values.dashboard === true,
    };
    if (editing === "new") {
      await createDefinition(orgId, {
        ...body,
        code: String(values.code),
        metric: String(values.metric) as MetricKey,
      });
      notifySuccess(t("mer.reporting.reportDefinitionCreated"));
    } else if (editing) {
      await updateDefinition(orgId, editing.id, {
        ...body,
        active: values.active === true,
      });
      notifySuccess(t("mer.reporting.reportDefinitionUpdated"));
    }
    await load();
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.reportDefinitions")}
        rows={page?.items ?? []}
        rowKey={d => d.id}
        loading={loading}
        total={page?.total ?? 0}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchByNameCode")}
        onAdd={() => setEditing("new")}
        addLabel={t("mer.reporting.addReport")}
        emptyTitle={t("mer.reporting.noReportDefinitionsYet")}
        emptyHint={t("mer.reporting.createTheFirstDefinitionToRunReportsAnd")}
        columns={[
          {
            key: "name",
            header: t("mer.reporting.report"),
            render: d => (
              <div>
                <div className="fw-medium">{localizeSystemName(t, d)}</div>
                <div className="text-muted fs-12">
                  {d.code} · {pairLabel(CATEGORY_LABELS, d.category)}
                </div>
              </div>
            ),
          },
          { key: "metric", header: t("mer.reporting.metric"), render: d => metricLabel(d.metric) },
          {
            key: "window",
            header: t("mer.reporting.window"),
            render: d => `${fmtNum(d.windowDays)} ${t("mer.reporting.days")}`,
          },
          {
            key: "dashboard",
            header: t("mer.reporting.pinned"),
            render: d =>
              d.dashboard ? (
                <StatusBadge color="primary">{t("mer.reporting.yes")}</StatusBadge>
              ) : (
                <span className="text-muted">—</span>
              ),
          },
          {
            key: "active",
            header: t("mer.reporting.status"),
            render: d => (
              <StatusBadge color={d.active ? "success" : "secondary"}>
                {d.active ? t("mer.reporting.active") : t("mer.reporting.off")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: d => (
              <CrudRowActions
                actions={[
                  ...(onRun
                    ? [{ label: t("mer.reporting.runReport"), icon: "ri-play-line", onClick: () => onRun(d) }]
                    : []),
                  { label: t("mer.reporting.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(d) },
                  {
                    label: d.active ? t("mer.reporting.turnOff") : t("mer.reporting.turnOn"),
                    icon: "ri-toggle-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateDefinition(orgId, d.id, { active: !d.active });
                          await load();
                        } catch (e) {
                          notifyError(e, t("mer.reporting.couldNotUpdateTheDefinition"));
                        }
                      })(),
                  },
                  { label: t("mer.reporting.delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(d) },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={editing !== null}
        title={
          editing === "new"
            ? t("mer.reporting.addReportDefinition")
            : t("mer.reporting.editReportDefinition")
        }
        fields={fields}
        initialValues={
          editing && editing !== "new"
            ? {
                code: editing.code,
                name: editing.name,
                category: editing.category,
                metric: editing.metric,
                windowDays: String(editing.windowDays),
                accountCode: editing.accountCode ?? "",
                dashboard: editing.dashboard,
                active: editing.active,
              }
            : {
                code: "",
                name: "",
                category: "sales",
                metric: "sales.total",
                windowDays: "30",
                accountCode: "",
                dashboard: false,
                active: true,
              }
        }
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.reporting.deleteReportDefinition")}
        message={
          deleting
            ? t("mer.reporting.willBeDeletedPastRunsAreKept", { v0: deleting.name })
            : ""
        }
        confirmLabel={t("mer.reporting.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteDefinition(orgId, deleting.id);
          notifySuccess(t("mer.reporting.reportDefinitionDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
}

function ReportsView() {
  const orgId = useOrgId(reportingOrgId);
  const { t, metricLabel } = useLabels();
  const [metrics, setMetrics] = useState<MetricSnapshot[]>([]);
  const [definitions, setDefinitions] = useState<ReportDefinition[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [lastRun, setLastRun] = useState<ReportRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadDefinitions = useCallback(async () => {
    if (!orgId) return;
    try {
      const p = await listDefinitions(orgId, 1, 100);
      setDefinitions(p.items.filter(d => d.active));
      if (p.items[0]) setSelectedId(prev => prev || p.items[0]!.id);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadReportDefinitions")));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  useEffect(() => {
    void loadDefinitions();
    if (orgId) {
      listMetrics(orgId).then(setMetrics).catch(() => undefined);
    }
  }, [loadDefinitions, orgId]);

  const run = async (definitionId: string) => {
    setBusy(true);
    setError(null);
    try {
      setLastRun(await runReport(orgId, definitionId));
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotRunTheReport")));
    } finally {
      setBusy(false);
    }
  };

  const downloadCsv = () => {
    if (!lastRun) return;
    const blob = new Blob([lastRun.csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-${lastRun.metric}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <MetricCards metrics={metrics} />
      <SalesChartCard />
      <Card className="mb-3">
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.reporting.runAReport")}</h5>
          <div className="d-flex gap-2 align-items-end flex-wrap">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("mer.reporting.report")}</Label>
              <Input
                type="select"
                value={selectedId}
                onChange={e => setSelectedId(e.target.value)}
              >
                {definitions.length === 0 && (
                  <option value="">
                    {t("mer.reporting.noActiveReports")}
                  </option>
                )}
                {definitions.map(d => (
                  <option key={d.id} value={d.id}>
                    {localizeSystemName(t, d)} — {metricLabel(d.metric)}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <Button
              color="primary"
              disabled={busy || !selectedId}
              onClick={() => void run(selectedId)}
            >
              {busy ? <Spinner size="sm" /> : t("mer.reporting.runReport")}
            </Button>
          </div>
          {lastRun && (
            <div className="mt-4">
              <div className="d-flex align-items-start justify-content-between flex-wrap gap-2">
                <div>
                  <h4 className="mb-1">{fmtMetric(lastRun.metric, lastRun.value)}</h4>
                  <p className="text-muted fs-13 mb-0">
                    {metricLabel(lastRun.metric)} · {fmtTime(lastRun.from)} →{" "}
                    {fmtTime(lastRun.to)} · {t("mer.reporting.from")}{" "}
                    {fmtNum(lastRun.sourceRefs.length)}{" "}
                    {t("mer.reporting.sourceDocuments")}
                  </p>
                </div>
                <Button color="light" size="sm" onClick={downloadCsv}>
                  <i className="ri-download-2-line me-1 align-middle"></i>
                  {t("mer.reporting.downloadCSV")}
                </Button>
              </div>
              <div className="table-responsive mt-3">
                <Table responsive hover className="align-middle mb-0" style={{ maxWidth: 560 }}>
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{t("mer.reporting.daySlice")}</th>
                      <th className="text-end">{t("mer.reporting.value")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lastRun.breakdown.map(row => (
                      <tr key={row.key}>
                        <td>{row.key}</td>
                        <td className="text-end">
                          {fmtMetric(lastRun.metric, row.value)}
                        </td>
                      </tr>
                    ))}
                    {lastRun.breakdown.length === 0 && (
                      <tr>
                        <td colSpan={2} className="text-center text-muted py-3">
                          {t("mer.reporting.noDataInThisPeriod")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
      <DefinitionsView
        onRun={d => {
          setSelectedId(d.id);
          void run(d.id);
        }}
      />
    </React.Fragment>
  );
}

function MetricsView() {
  const orgId = useOrgId(reportingOrgId);
  const { t, metricLabel } = useLabels();
  const [metrics, setMetrics] = useState<MetricSnapshot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orgId) return;
    listMetrics(orgId)
      .then(setMetrics)
      .catch(e => setError(errText(e, t("mer.reporting.couldNotLoadMetrics"))))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <MetricCards metrics={metrics} />
      <SalesChartCard />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("mer.reporting.metricsLast30Days")}
          </h5>
          {loading ? (
            <div className="d-flex align-items-center gap-2 text-muted py-3">
              <Spinner size="sm" /> {t("mer.reporting.loading")}
            </div>
          ) : metrics.length === 0 ? (
            <p className="text-muted mb-0">
              {t("mer.reporting.noMetricsYet")}
            </p>
          ) : (
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead className="table-light text-muted">
                  <tr>
                    <th>{t("mer.reporting.metric")}</th>
                    <th className="text-end">{t("mer.reporting.value")}</th>
                    <th>{t("mer.reporting.period")}</th>
                    <th>{t("mer.reporting.computedAt")}</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map(m => (
                    <tr key={m.id}>
                      <td className="fw-medium">{metricLabel(m.metric)}</td>
                      <td className="text-end">{fmtMetric(m.metric, m.value)}</td>
                      <td className="fs-13">
                        {fmtTime(m.from)} → {fmtTime(m.to)}
                      </td>
                      <td className="fs-13">{fmtTime(m.computedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Revenue root-cause ──────────────────────────────────────────────────────

const DIMENSION_LABELS: Record<string, string> = {
  warehouse: "mer.reporting.byWarehouse",
  paymentMethod: "mer.reporting.byPaymentMethod",
  salesperson: "mer.reporting.bySalesperson",
  sku: "mer.reporting.byProductSKU",
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: "mer.reporting.cash",
  "bank-transfer": "mer.reporting.bankTransfer",
  card: "mer.reporting.card",
  unassigned: "mer.reporting.unassigned",
};

function RevenueView() {
  const orgId = useOrgId(reportingOrgId);
  const { t, pairLabel } = useLabels();
  const [windowDays, setWindowDays] = useState(7);
  const [data, setData] = useState<RevenueRootCause | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      setData(await getRevenueRootCause(orgId, windowDays));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadRevenueAnalysis")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, windowDays]);

  useEffect(() => {
    void load();
  }, [load]);

  const rowLabel = (dimension: string, key: string): string => {
    if (dimension === "paymentMethod") return pairLabel(PAYMENT_LABELS, key);
    if (dimension === "warehouse" || dimension === "salesperson") {
      // Source payloads carry ids only; never show raw UUIDs.
      return key === "unassigned"
        ? t("mer.reporting.unassigned")
        : t("mer.reporting.oneWarehouseSalesperson");
    }
    return key;
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <span className="text-muted fs-13">
          {t("mer.reporting.compareCurrentVsPreviousPeriod")}
        </span>
        {[7, 14, 30].map(days => (
          <Button
            key={days}
            size="sm"
            color={windowDays === days ? "primary" : "light"}
            onClick={() => setWindowDays(days)}
          >
            {days} {t("mer.reporting.days")}
          </Button>
        ))}
      </div>
      {loading ? (
        <div className="d-flex align-items-center gap-2 text-muted py-4">
          <Spinner size="sm" /> {t("mer.reporting.loading")}
        </div>
      ) : data ? (
        <React.Fragment>
          <Row className="g-3 mb-3">
            {[
              {
                label: t("mer.reporting.revenueLastDays", { v0: data.windowDays }),
                value: fmtVnd(data.current.revenue),
                sub: `${fmtNum(data.current.orders)} ${t("mer.reporting.orders")} · ${t("mer.reporting.avg")} ${fmtVnd(data.current.averageOrderValue)}/${t("mer.reporting.order")}`,
              },
              {
                label: t("mer.reporting.previousPeriod"),
                value: fmtVnd(data.previous.revenue),
                sub: `${fmtNum(data.previous.orders)} ${t("mer.reporting.orders")} · ${t("mer.reporting.avg")} ${fmtVnd(data.previous.averageOrderValue)}/${t("mer.reporting.order")}`,
              },
              {
                label: t("mer.reporting.change"),
                value: `${data.delta >= 0 ? "+" : ""}${fmtVnd(data.delta)}`,
                sub:
                  data.deltaPct === null
                    ? t("mer.reporting.noRevenueInPreviousPeriod")
                    : `${data.deltaPct >= 0 ? "▲" : "▼"} ${Math.abs(data.deltaPct)}%`,
              },
            ].map(card => (
              <Col key={card.label} xl={4} md={6} sm={6} className="d-flex">
                <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
                  <CardBody>
                    <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={card.label}>
                      {card.label}
                    </p>
                    <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">{card.value}</h4>
                    <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                      {card.sub || "\u00a0"}
                    </p>
                  </CardBody>
                </Card>
              </Col>
            ))}
          </Row>
          {data.dimensions.map(dim => (
            <Card key={dim.dimension} className="mb-3">
              <CardBody>
                <h5 className="card-title mb-3">
                  {pairLabel(DIMENSION_LABELS, dim.dimension)}
                </h5>
                {dim.rows.length === 0 ? (
                  <p className="text-muted mb-0">
                    {t("mer.reporting.noDataInEitherPeriod")}
                  </p>
                ) : (
                  <div className="table-responsive">
                    <Table hover className="align-middle mb-0">
                      <thead className="table-light text-muted">
                        <tr>
                          <th>{t("mer.reporting.slice")}</th>
                          <th className="text-end">{t("mer.reporting.current")}</th>
                          <th className="text-end">{t("mer.reporting.previous")}</th>
                          <th className="text-end">{t("mer.reporting.change")}</th>
                          <th className="text-end">{t("mer.reporting.contribution")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dim.rows.map((row, idx) => (
                          <tr key={`${row.key}-${idx}`}>
                            <td className="fw-medium">
                              {rowLabel(dim.dimension, row.key)}
                            </td>
                            <td className="text-end">{fmtVnd(row.current)}</td>
                            <td className="text-end">{fmtVnd(row.previous)}</td>
                            <td
                              className={`text-end ${row.delta < 0 ? "text-danger" : row.delta > 0 ? "text-success" : ""}`}
                            >
                              {row.delta >= 0 ? "+" : ""}
                              {fmtVnd(row.delta)}
                            </td>
                            <td className="text-end">{row.contributionPct}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                )}
              </CardBody>
            </Card>
          ))}
        </React.Fragment>
      ) : null}
    </React.Fragment>
  );
}

// ── Schedules CRUD ──────────────────────────────────────────────────────────

function SchedulesView() {
  const orgId = useOrgId(reportingOrgId);
  const { t } = useLabels();
  const [rows, setRows] = useState<ScheduledReport[]>([]);
  const [definitions, setDefinitions] = useState<ReportDefinition[]>([]);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ScheduledReport | "new" | null>(null);
  const [deleting, setDeleting] = useState<ScheduledReport | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const p = await listSchedules(orgId, 1, 200, q);
      setRows(p.items);
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadSchedules")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, q]);

  useEffect(() => {
    void load();
    if (orgId) {
      listDefinitions(orgId, 1, 100)
        .then(p => setDefinitions(p.items))
        .catch(() => undefined);
    }
  }, [load, orgId]);

  const definitionName = (id: string): string =>
    definitions.find(d => d.id === id)?.name ?? t("mer.reporting.report");

  const fields: CrudField[] = [
    {
      name: "definitionId",
      label: t("mer.reporting.report"),
      type: "select",
      required: true,
      col: 6,
      disabled: editing !== "new",
      options: definitions.map(d => ({ value: d.id, label: localizeSystemName(t, d) })),
    },
    { name: "name", label: t("mer.reporting.scheduleName"), required: true, col: 6 },
    {
      name: "frequency",
      label: t("mer.reporting.frequency"),
      type: "select",
      col: 4,
      options: [
        { value: "daily", label: t("mer.reporting.daily") },
        { value: "weekly", label: t("mer.reporting.weekly") },
      ],
    },
    {
      name: "channel",
      label: t("mer.reporting.channel"),
      type: "select",
      col: 4,
      options: channelOptions(t),
    },
    ...(editing !== "new"
      ? [{ name: "active", label: t("mer.reporting.active"), type: "checkbox" as const, col: 4 }]
      : []),
    recipientsField(t),
  ];

  const submit = async (values: CrudFormValues) => {
    const body = {
      name: String(values.name),
      frequency: String(values.frequency) as ScheduledReport["frequency"],
      channel: String(values.channel) as ReportChannel,
      recipients: splitRecipients(values.recipients ?? ""),
    };
    if (editing === "new") {
      await createSchedule(orgId, {
        ...body,
        definitionId: String(values.definitionId),
      });
      notifySuccess(t("mer.reporting.scheduleCreated"));
    } else if (editing) {
      await updateSchedule(orgId, editing.id, {
        ...body,
        active: values.active === true,
      });
      notifySuccess(t("mer.reporting.scheduleUpdated"));
    }
    await load();
  };

  const pageRows = useMemo(
    () => rows.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE),
    [rows, pageNum]
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.scheduledReports")}
        rows={pageRows}
        rowKey={s => s.id}
        loading={loading}
        total={rows.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchByScheduleName")}
        onAdd={() => setEditing("new")}
        addLabel={t("mer.reporting.addSchedule")}
        toolbar={
          <Button
            color="light"
            disabled={busy}
            onClick={() =>
              void (async () => {
                setBusy(true);
                try {
                  await runDueSchedules(orgId);
                  notifySuccess(t("mer.reporting.dueSchedulesProcessed"));
                  await load();
                } catch (e) {
                  notifyError(e, t("mer.reporting.couldNotProcessDueSchedules"));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : t("mer.reporting.runDueNow")}
          </Button>
        }
        emptyTitle={t("mer.reporting.noSchedulesYet")}
        columns={[
          {
            key: "name",
            header: t("mer.reporting.schedule"),
            render: s => (
              <div>
                <div className="fw-medium">{localizeSystemName(t, s)}</div>
                <div className="text-muted fs-12">{definitionName(s.definitionId)}</div>
              </div>
            ),
          },
          {
            key: "frequency",
            header: t("mer.reporting.frequency"),
            render: s =>
              s.frequency === "daily" ? t("mer.reporting.daily") : t("mer.reporting.weekly"),
          },
          {
            key: "channel",
            header: t("mer.reporting.channel2"),
            render: s => (CHANNEL_LABELS[s.channel] ? t(CHANNEL_LABELS[s.channel]) : enumLabel(t, s.channel)),
          },
          {
            key: "next",
            header: t("mer.reporting.nextRun"),
            render: s => <span className="fs-13">{fmtTime(s.nextRunAt)}</span>,
          },
          {
            key: "deliveries",
            header: t("mer.reporting.deliveries"),
            render: s => fmtNum(s.deliveryLog.length),
          },
          {
            key: "active",
            header: t("mer.reporting.status"),
            render: s => (
              <StatusBadge color={s.active ? "success" : "secondary"}>
                {s.active ? t("mer.reporting.active") : t("mer.reporting.off")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: s => (
              <CrudRowActions
                actions={[
                  { label: t("mer.reporting.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(s) },
                  {
                    label: s.active ? t("mer.reporting.turnOff") : t("mer.reporting.turnOn"),
                    icon: "ri-toggle-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateSchedule(orgId, s.id, { active: !s.active });
                          await load();
                        } catch (e) {
                          notifyError(e, t("mer.reporting.couldNotUpdateTheSchedule"));
                        }
                      })(),
                  },
                  { label: t("mer.reporting.delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(s) },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={editing !== null}
        title={
          editing === "new"
            ? t("mer.reporting.addSchedule2")
            : t("mer.reporting.editSchedule")
        }
        fields={fields}
        initialValues={
          editing && editing !== "new"
            ? {
                definitionId: editing.definitionId,
                name: editing.name,
                frequency: editing.frequency,
                channel: editing.channel,
                recipients: editing.recipients.join(", "),
                active: editing.active,
              }
            : {
                definitionId: definitions[0]?.id ?? "",
                name: "",
                frequency: "daily",
                channel: "in-app",
                recipients: "",
                active: true,
              }
        }
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.reporting.deleteSchedule")}
        message={
          deleting
            ? t("mer.reporting.willStopSendingReports", { v0: deleting.name })
            : ""
        }
        confirmLabel={t("mer.reporting.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteSchedule(orgId, deleting.id);
          notifySuccess(t("mer.reporting.scheduleDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
}

// ── Alert rules CRUD ────────────────────────────────────────────────────────

function AlertRulesView() {
  const orgId = useOrgId(reportingOrgId);
  const { t, metricLabel } = useLabels();
  const [rows, setRows] = useState<AlertRule[]>([]);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AlertRule | "new" | null>(null);
  const [deleting, setDeleting] = useState<AlertRule | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const p = await listAlertRules(orgId, 1, 200, q);
      setRows(p.items);
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadAlertRules")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const fields: CrudField[] = [
    { name: "name", label: t("mer.reporting.ruleName"), required: true, col: 6 },
    {
      name: "metric",
      label: t("mer.reporting.metric"),
      type: "select",
      col: 6,
      options: metricOptions(metricLabel),
    },
    {
      name: "mode",
      label: t("mer.reporting.mode"),
      type: "select",
      col: 4,
      options: [
        { value: "threshold", label: t("mer.reporting.threshold") },
        { value: "anomaly", label: t("mer.reporting.anomalyVsBaseline") },
      ],
    },
    {
      name: "operator",
      label: t("mer.reporting.condition"),
      type: "select",
      col: 4,
      options: [
        { value: "gt", label: t("mer.reporting.greaterThan") },
        { value: "gte", label: t("mer.reporting.atLeast") },
        { value: "lt", label: t("mer.reporting.lessThan") },
        { value: "lte", label: t("mer.reporting.atMost") },
      ],
    },
    {
      name: "threshold",
      label: t("mer.reporting.threshold2"),
      type: "number",
      col: 4,
      validate: (value, values) =>
        values.mode === "threshold" && value === ""
          ? t("mer.reporting.thresholdRulesNeedAThresholdValue")
          : null,
    },
    {
      name: "deviationPct",
      label: t("mer.reporting.anomalyDeviation"),
      type: "number",
      col: 4,
      min: 0,
      validate: (value, values) =>
        values.mode === "anomaly" && value === ""
          ? t("mer.reporting.anomalyRulesNeedADeviation")
          : null,
    },
    {
      name: "windowDays",
      label: t("mer.reporting.evaluationWindowDays"),
      type: "number",
      col: 4,
      required: true,
      min: 1,
      max: 365,
    },
    {
      name: "accountCode",
      label: t("mer.reporting.ledgerAccountForLedgerBalance"),
      col: 4,
      validate: (value, values) =>
        values.metric === "ledger.balance" && !value
          ? t("mer.reporting.ledgerBalanceRequiresAnAccountCode")
          : null,
    },
    {
      name: "severity",
      label: t("mer.reporting.severity"),
      type: "select",
      col: 4,
      options: Object.entries(SEVERITY).map(([value, s]) => ({
        value,
        label: t(s.label),
      })),
    },
    {
      name: "channel",
      label: t("mer.reporting.channel"),
      type: "select",
      col: 4,
      options: channelOptions(t),
    },
    {
      name: "cooldownMinutes",
      label: t("mer.reporting.cooldownMinutes"),
      type: "number",
      col: 4,
      required: true,
      min: 0,
      helpText: t("mer.reporting.repeatBreachesInsideTheCooldownFoldIntoOne"),
    },
    recipientsField(t),
    ...(editing !== "new"
      ? [{ name: "active", label: t("mer.reporting.active"), type: "checkbox" as const, col: 6 }]
      : []),
  ];

  const submit = async (values: CrudFormValues) => {
    const body = {
      name: String(values.name),
      metric: String(values.metric) as MetricKey,
      mode: String(values.mode) as AlertRule["mode"],
      operator: String(values.operator) as AlertRule["operator"],
      threshold: values.threshold === "" ? 0 : Number(values.threshold),
      deviationPct:
        values.deviationPct === "" ? undefined : Number(values.deviationPct),
      windowDays: Number(values.windowDays),
      accountCode: String(values.accountCode || "") || undefined,
      severity: String(values.severity) as AlertRule["severity"],
      channel: String(values.channel) as ReportChannel,
      cooldownMinutes: Number(values.cooldownMinutes),
      recipients: splitRecipients(values.recipients ?? ""),
    };
    if (editing === "new") {
      await createAlertRule(orgId, body);
      notifySuccess(t("mer.reporting.alertRuleCreated"));
    } else if (editing) {
      await updateAlertRule(orgId, editing.id, {
        ...body,
        active: values.active === true,
      });
      notifySuccess(t("mer.reporting.alertRuleUpdated"));
    }
    await load();
  };

  const pageRows = useMemo(
    () => rows.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE),
    [rows, pageNum]
  );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.alertRules")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={rows.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchByRuleName")}
        onAdd={() => setEditing("new")}
        addLabel={t("mer.reporting.addRule")}
        emptyTitle={t("mer.reporting.noAlertRulesYet")}
        emptyHint={t("mer.reporting.createARuleToGetAlertedWhenA")}
        columns={[
          { key: "name", header: t("mer.reporting.rule"), render: r => <span className="fw-medium">{localizeSystemName(t, r)}</span> },
          { key: "metric", header: t("mer.reporting.metric"), render: r => metricLabel(r.metric) },
          {
            key: "condition",
            header: t("mer.reporting.condition"),
            render: r =>
              r.mode === "anomaly"
                ? t("mer.reporting.anomaly", { v0: r.deviationPct ?? "—" })
                : `${OPERATOR_LABELS[r.operator] ?? r.operator} ${fmtMetric(r.metric, r.threshold)}`,
          },
          {
            key: "severity",
            header: t("mer.reporting.severity"),
            render: r => {
              const sev = SEVERITY[r.severity];
              return sev ? (
                <StatusBadge color={sev.color}>{t(sev.label)}</StatusBadge>
              ) : (
                enumLabel(t, r.severity)
              );
            },
          },
          {
            key: "active",
            header: t("mer.reporting.status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? t("mer.reporting.active") : t("mer.reporting.off")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  { label: t("mer.reporting.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(r) },
                  {
                    label: r.active ? t("mer.reporting.turnOff") : t("mer.reporting.turnOn"),
                    icon: "ri-toggle-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateAlertRule(orgId, r.id, { active: !r.active });
                          await load();
                        } catch (e) {
                          notifyError(e, t("mer.reporting.couldNotUpdateTheRule"));
                        }
                      })(),
                  },
                  { label: t("mer.reporting.delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(r) },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={editing !== null}
        title={
          editing === "new"
            ? t("mer.reporting.addAlertRule")
            : t("mer.reporting.editAlertRule")
        }
        fields={fields}
        size="lg"
        initialValues={
          editing && editing !== "new"
            ? {
                name: editing.name,
                metric: editing.metric,
                mode: editing.mode,
                operator: editing.operator,
                threshold: String(editing.threshold),
                deviationPct:
                  editing.deviationPct === undefined
                    ? ""
                    : String(editing.deviationPct),
                windowDays: String(editing.windowDays),
                accountCode: editing.accountCode ?? "",
                severity: editing.severity,
                channel: editing.channel,
                cooldownMinutes: String(editing.cooldownMinutes),
                recipients: editing.recipients.join(", "),
                active: editing.active,
              }
            : {
                name: "",
                metric: "inventory.lowStockCount",
                mode: "threshold",
                operator: "gt",
                threshold: "10",
                deviationPct: "",
                windowDays: "1",
                accountCode: "",
                severity: "warning",
                channel: "in-app",
                cooldownMinutes: "240",
                recipients: "",
                active: true,
              }
        }
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.reporting.deleteAlertRule")}
        message={
          deleting
            ? t("mer.reporting.willStopEvaluating", { v0: deleting.name })
            : ""
        }
        confirmLabel={t("mer.reporting.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteAlertRule(orgId, deleting.id);
          notifySuccess(t("mer.reporting.alertRuleDeleted"));
          await load();
        }}
      />
    </React.Fragment>
  );
}

// ── Alert instances + assign task ───────────────────────────────────────────

function AlertsView() {
  const orgId = useOrgId(reportingOrgId);
  const { t, metricLabel } = useLabels();
  const [page, setPage] = useState<PageResult<AlertInstance> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const q = normalizeSearchText(useDebounced(search));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [assigning, setAssigning] = useState<AlertInstance | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      // Newest 200, searched/paginated client-side so vi/en metric
      // labels are searchable.
      setPage(
        await listAlertInstances(
          orgId,
          { status: (statusFilter || undefined) as AlertInstance["status"] },
          1,
          200
        )
      );
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadAlerts")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (label: string, run: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await run();
      notifySuccess(label);
      await load();
    } catch (e) {
      notifyError(e, t("mer.reporting.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const items = page?.items ?? [];
    if (!q) return items;
    return items.filter(i => matchesSearch(q, metricLabel(i.metric)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, q]);
  const rows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.alerts")}
        rows={rows}
        rowKey={i => i.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchByMetric")}
        toolbar={
          <React.Fragment>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 180 }}
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">{t("mer.reporting.allStatuses")}</option>
              {Object.entries(ALERT_STATUS).map(([value, s]) => (
                <option key={value} value={value}>
                  {t(s.label)}
                </option>
              ))}
            </Input>
            <Button
              size="sm"
              color="primary"
              disabled={busy}
              onClick={() =>
                void act(
                  t("mer.reporting.allAlertRulesReEvaluated"),
                  () => evaluateAlerts(orgId)
                )
              }
            >
              {t("mer.reporting.evaluateNow")}
            </Button>
          </React.Fragment>
        }
        emptyTitle={t("mer.reporting.noAlerts")}
        columns={[
          { key: "metric", header: t("mer.reporting.metric"), render: i => metricLabel(i.metric) },
          {
            key: "value",
            header: t("mer.reporting.valueLimit"),
            render: i => `${fmtMetric(i.metric, i.value)} / ${fmtMetric(i.metric, i.limit)}`,
          },
          {
            key: "severity",
            header: t("mer.reporting.severity"),
            render: i => {
              const sev = SEVERITY[i.severity];
              return sev ? (
                <StatusBadge color={sev.color}>{t(sev.label)}</StatusBadge>
              ) : (
                enumLabel(t, i.severity)
              );
            },
          },
          {
            key: "status",
            header: t("mer.reporting.status"),
            render: i => {
              const st = ALERT_STATUS[i.status];
              return (
                <span>
                  {st ? (
                    <StatusBadge color={st.color}>{t(st.label)}</StatusBadge>
                  ) : (
                    enumLabel(t, i.status)
                  )}
                  {i.reopenedCount > 0 && (
                    <span className="text-muted fs-12">
                      {" "}
                      · {t("mer.reporting.reopened")} {fmtNum(i.reopenedCount)}
                    </span>
                  )}
                </span>
              );
            },
          },
          {
            key: "count",
            header: t("mer.reporting.occurrences"),
            render: i => fmtNum(i.occurrenceCount),
          },
          {
            key: "last",
            header: t("mer.reporting.lastSeen"),
            render: i => <span className="fs-13">{fmtTime(i.lastSeenAt)}</span>,
          },
          {
            key: "actions",
            header: "",
            render: i =>
              i.status === "resolved" ? null : (
                <CrudRowActions
                  actions={[
                    {
                      label: t("mer.reporting.acknowledge"),
                      icon: "ri-check-line",
                      disabled: busy,
                      onClick: () =>
                        void act(t("mer.reporting.alertAcknowledged"), () =>
                          acknowledgeAlert(orgId, i.id)
                        ),
                    },
                    {
                      label: t("mer.reporting.assignTask"),
                      icon: "ri-user-add-line",
                      disabled: busy,
                      onClick: () => setAssigning(i),
                    },
                    {
                      label: t("mer.reporting.escalate"),
                      icon: "ri-arrow-up-circle-line",
                      disabled: busy,
                      onClick: () =>
                        void act(t("mer.reporting.alertEscalated"), () =>
                          escalateAlert(orgId, i.id)
                        ),
                    },
                    {
                      label: t("mer.reporting.resolve"),
                      icon: "ri-checkbox-circle-line",
                      color: "success" as const,
                      disabled: busy,
                      onClick: () =>
                        void act(t("mer.reporting.alertResolved"), () =>
                          resolveAlert(orgId, i.id)
                        ),
                    },
                  ]}
                />
              ),
          },
        ]}
      />
      <p className="text-muted fs-13 mt-2">
        {t("mer.reporting.alertsAreGroupedByRuleAndSubjectRepeat")}
      </p>
      <CrudFormModal
        isOpen={assigning !== null}
        title={t("mer.reporting.assignAlertTask")}
        fields={[
          {
            name: "assignee",
            label: t("mer.reporting.assigneeNameOrEmail"),
            required: true,
            col: 12,
          },
          {
            name: "dueDate",
            label: t("mer.reporting.dueDate"),
            type: "date",
            required: true,
            col: 6,
            validate: value =>
              value && new Date(value).getTime() < Date.now() - 86_400_000
                ? t("mer.reporting.dueDateCannotBeInThePast")
                : null,
          },
          { name: "note", label: t("mer.reporting.note"), type: "textarea", col: 12 },
        ]}
        initialValues={{ assignee: "", dueDate: "", note: "" }}
        submitLabel={t("mer.reporting.assign")}
        onClose={() => setAssigning(null)}
        onSubmit={async values => {
          if (!assigning) return;
          await assignAlertTask(orgId, assigning.id, {
            assigneeId: String(values.assignee),
            dueAt: new Date(String(values.dueDate)).getTime(),
            note: String(values.note || "") || undefined,
          });
          notifySuccess(t("mer.reporting.alertTaskAssigned"));
          await load();
        }}
      />
    </React.Fragment>
  );
}

function AlertTasksView() {
  const orgId = useOrgId(reportingOrgId);
  const { t } = useLabels();
  const [rows, setRows] = useState<AlertTask[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const q = normalizeSearchText(useDebounced(search));
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      setRows(
        await listAlertTasks(orgId, {
          status: (statusFilter || undefined) as AlertTask["status"],
        })
      );
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadAlertTasks")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      q
        ? rows.filter(
            r =>
              matchesSearch(q, r.assigneeId) ||
              matchesSearch(q, r.note ?? "")
          )
        : rows,
    [rows, q]
  );
  const pageRows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  const STATUS: Record<string, { color: "warning" | "success" | "danger"; label: string }> = {
    open: { color: "warning", label: "mer.reporting.open2" },
    done: { color: "success", label: "mer.reporting.done" },
    overdue: { color: "danger", label: "mer.reporting.overdue" },
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.alertTasks")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchAssigneeNote")}
        toolbar={
          <Input
            type="select"
            bsSize="sm"
            style={{ width: 180 }}
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value);
              setPageNum(1);
            }}
          >
            <option value="">{t("mer.reporting.allStatuses")}</option>
            {Object.entries(STATUS).map(([value, s]) => (
              <option key={value} value={value}>
                {t(s.label)}
              </option>
            ))}
          </Input>
        }
        emptyTitle={t("mer.reporting.noAlertTasks")}
        emptyHint={t("mer.reporting.assignTasksFromTheAlertsScreenToTrack")}
        columns={[
          { key: "assignee", header: t("mer.reporting.assignee"), render: r => <span className="fw-medium">{r.assigneeId ? t("mer.reporting.assignedUser") : "—"}</span> },
          { key: "note", header: t("mer.reporting.note"), render: r => r.note ?? "—" },
          { key: "due", header: t("mer.reporting.due"), render: r => <span className="fs-13">{fmtTime(r.dueAt)}</span> },
          {
            key: "status",
            header: t("mer.reporting.status"),
            render: r => {
              const st = STATUS[r.status];
              return st ? (
                <StatusBadge color={st.color}>{t(st.label)}</StatusBadge>
              ) : (
                enumLabel(t, r.status)
              );
            },
          },
          {
            key: "actions",
            header: "",
            render: r =>
              r.status === "done" ? null : (
                <CrudRowActions
                  actions={[
                    {
                      label: t("mer.reporting.complete"),
                      icon: "ri-checkbox-circle-line",
                      color: "success" as const,
                      disabled: busy,
                      onClick: () =>
                        void (async () => {
                          setBusy(true);
                          try {
                            await completeAlertTask(orgId, r.id);
                            notifySuccess(t("mer.reporting.alertTaskCompleted"));
                            await load();
                          } catch (e) {
                            notifyError(e, t("mer.reporting.couldNotCompleteTheTask"));
                          } finally {
                            setBusy(false);
                          }
                        })(),
                    },
                  ]}
                />
              ),
          },
        ]}
      />
    </React.Fragment>
  );
}

function DigestsView() {
  const orgId = useOrgId(reportingOrgId);
  const { t, metricLabel } = useLabels();
  const [rows, setRows] = useState<ReportDigest[]>([]);
  const [search, setSearch] = useState("");
  const q = normalizeSearchText(useDebounced(search));
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<ReportDigest | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      setRows(await listDigests(orgId));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadDigests")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      q ? rows.filter(r => matchesSearch(q, r.subject)) : rows,
    [rows, q]
  );
  const pageRows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.digests")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchBySubject")}
        onAdd={() => setCreating(true)}
        addLabel={t("mer.reporting.createDigest")}
        emptyTitle={t("mer.reporting.noDigestsYet")}
        columns={[
          { key: "subject", header: t("mer.reporting.subject"), render: r => <span className="fw-medium">{localizeRecordText(t, r, "subject")}</span> },
          {
            key: "window",
            header: t("mer.reporting.window"),
            render: r => `${fmtNum(r.windowDays)} ${t("mer.reporting.days")}`,
          },
          {
            key: "alerts",
            header: t("mer.reporting.openAlerts"),
            render: r =>
              `${fmtNum(r.openAlerts)} (${fmtNum(r.criticalAlerts)} ${t("mer.reporting.critical")})`,
          },
          {
            key: "channel",
            header: t("mer.reporting.channel2"),
            render: r => (CHANNEL_LABELS[r.channel] ? t(CHANNEL_LABELS[r.channel]) : enumLabel(t, r.channel)),
          },
          {
            key: "delivery",
            header: t("mer.reporting.delivery"),
            render: r => (
              <StatusBadge color={r.deliveryStatus === "in-app-ready" ? "success" : "warning"}>
                {r.deliveryStatus === "in-app-ready"
                  ? t("mer.reporting.readyInApp")
                  : t("mer.reporting.queued")}
              </StatusBadge>
            ),
          },
          { key: "created", header: t("mer.reporting.created"), render: r => <span className="fs-13">{fmtTime(r.createdAt)}</span> },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  { label: t("mer.reporting.view"), icon: "ri-eye-line", onClick: () => setViewing(r) },
                ]}
              />
            ),
          },
        ]}
      />
      {viewing && (
        <Card className="mt-3">
          <CardBody>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <h5 className="card-title mb-0">{localizeRecordText(t, viewing, "subject")}</h5>
              <Button size="sm" color="light" onClick={() => setViewing(null)}>
                {t("mer.reporting.close")}
              </Button>
            </div>
            <Row>
              {viewing.metrics.map(m => (
                <Col key={m.metric} md={3} className="mb-2">
                  <p className="text-muted fs-12 mb-0">{metricLabel(m.metric)}</p>
                  <div className="fw-medium">{fmtMetric(m.metric, m.value)}</div>
                </Col>
              ))}
            </Row>
            {(viewing.bodyLines && viewing.bodyLines.length > 0) || viewing.body ? (
              <ul className="fs-13 mb-2">
                {(viewing.bodyLines && viewing.bodyLines.length > 0
                  ? viewing.bodyLines.map(line => localizeBriefingLine(t, line))
                  : viewing.body.split("\n").map(line => normalizeLegacySystemText(t, line))
                ).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            ) : null}
            <p className="text-muted fs-13 mb-0">
              {t("mer.reporting.openAlerts2")} {fmtNum(viewing.openAlerts)} ·{" "}
              {t("mer.reporting.critical2")} {fmtNum(viewing.criticalAlerts)}
            </p>
          </CardBody>
        </Card>
      )}
      <CrudFormModal
        isOpen={creating}
        title={t("mer.reporting.createDigest")}
        fields={[
          {
            name: "windowDays",
            label: t("mer.reporting.windowDays"),
            type: "number",
            required: true,
            min: 1,
            max: 90,
            col: 6,
          },
          {
            name: "channel",
            label: t("mer.reporting.channel"),
            type: "select",
            col: 6,
            options: channelOptions(t),
          },
          recipientsField(t),
        ]}
        initialValues={{ windowDays: "1", channel: "in-app", recipients: "" }}
        submitLabel={t("mer.reporting.create")}
        onClose={() => setCreating(false)}
        onSubmit={async values => {
          await runDigest(orgId, {
            windowDays: Number(values.windowDays),
            channel: String(values.channel) as ReportChannel,
            recipients: splitRecipients(values.recipients ?? ""),
          });
          notifySuccess(t("mer.reporting.digestCreated"));
          await load();
        }}
      />
    </React.Fragment>
  );
}

function RunsView() {
  const orgId = useOrgId(reportingOrgId);
  const { t, metricLabel } = useLabels();
  const [page, setPage] = useState<PageResult<ReportRun> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = normalizeSearchText(useDebounced(search));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    setLoading(true);
    listRuns(orgId, 1, 200)
      .then(p => {
        setPage(p);
        setError(null);
      })
      .catch(e => setError(errText(e, t("mer.reporting.couldNotLoadRunHistory"))))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const filtered = useMemo(() => {
    const items = page?.items ?? [];
    return q
      ? items.filter(r => matchesSearch(q, metricLabel(r.metric)))
      : items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, q]);
  const rows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.reportRunHistory")}
        rows={rows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchByMetric")}
        emptyTitle={t("mer.reporting.noReportRunsYet")}
        columns={[
          { key: "time", header: t("mer.reporting.runAt"), render: r => <span className="fs-13">{fmtTime(r.createdAt)}</span> },
          { key: "metric", header: t("mer.reporting.metric"), render: r => metricLabel(r.metric) },
          {
            key: "range",
            header: t("mer.reporting.dataRange"),
            render: r => (
              <span className="fs-13">
                {fmtTime(r.from)} → {fmtTime(r.to)}
              </span>
            ),
          },
          {
            key: "value",
            header: t("mer.reporting.value"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: r => fmtMetric(r.metric, r.value),
          },
          {
            key: "sources",
            header: t("mer.reporting.sourceDocuments2"),
            render: r => fmtNum(r.sourceRefs.length),
          },
        ]}
      />
    </React.Fragment>
  );
}

// ── Purchase suggestions + quality ──────────────────────────────────────────

function SuggestionsView() {
  const orgId = useOrgId(reportingOrgId);
  const { t } = useLabels();
  const [page, setPage] = useState<PageResult<PurchaseSuggestion> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = normalizeSearchText(useDebounced(search));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      setPage(await listPurchaseSuggestions(orgId, 1, 200));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.reporting.couldNotLoadPurchaseSuggestions")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (s: PurchaseSuggestion, status: "accepted" | "rejected") => {
    setBusy(true);
    try {
      await suggestionFeedback(orgId, s.id, { status });
      notifySuccess(
        status === "accepted"
          ? t("mer.reporting.suggestionAccepted")
          : t("mer.reporting.suggestionRejected")
      );
      await load();
    } catch (e) {
      notifyError(e, t("mer.reporting.couldNotRecordFeedback"));
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const items = page?.items ?? [];
    return q ? items.filter(s => matchesSearch(q, s.sku)) : items;
  }, [page, q]);
  const rows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  const STATUS: Record<string, { color: "info" | "success" | "secondary"; label: string }> = {
    open: { color: "info", label: "mer.reporting.open" },
    accepted: { color: "success", label: "mer.reporting.accepted" },
    rejected: { color: "secondary", label: "mer.reporting.rejected" },
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.reporting.purchaseSuggestions")}
        rows={rows}
        rowKey={s => s.id}
        loading={loading}
        total={filtered.length}
        page={pageNum}
        pageSize={PAGE_SIZE}
        onPageChange={setPageNum}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPageNum(1);
        }}
        searchPlaceholder={t("mer.reporting.searchBySKU")}
        emptyTitle={t("mer.reporting.noPurchaseSuggestions")}
        columns={[
          {
            key: "sku",
            header: "SKU",
            render: s => (
              <div>
                <div className="fw-medium">{s.sku}</div>
                <div className="text-muted fs-12">{s.explanation}</div>
              </div>
            ),
          },
          {
            key: "demand",
            header: t("mer.reporting.demand"),
            render: s => `${fmtNum(s.demandUnits)} / ${fmtNum(s.windowDays)} ${t("mer.reporting.days")}`,
          },
          { key: "onHand", header: t("mer.reporting.onHand"), render: s => fmtNum(s.onHand) },
          {
            key: "transit",
            header: t("mer.reporting.inTransitOnTimeLate"),
            render: s => `${fmtNum(s.inTransitOnTime)} / ${fmtNum(s.inTransitLate)}`,
          },
          { key: "safety", header: t("mer.reporting.safetyStock"), render: s => fmtNum(s.safetyStock) },
          {
            key: "suggested",
            header: t("mer.reporting.suggested"),
            render: s => <span className="fw-bold">{fmtNum(s.suggestedQuantity)}</span>,
          },
          {
            key: "status",
            header: t("mer.reporting.status"),
            render: s => {
              const st = STATUS[s.status];
              return st ? (
                <StatusBadge color={st.color}>{t(st.label)}</StatusBadge>
              ) : (
                enumLabel(t, s.status)
              );
            },
          },
          {
            key: "actions",
            header: "",
            render: s =>
              s.status !== "open" ? null : (
                <CrudRowActions
                  actions={[
                    {
                      label: t("mer.reporting.accept"),
                      icon: "ri-check-line",
                      color: "success" as const,
                      disabled: busy,
                      onClick: () => void decide(s, "accepted"),
                    },
                    {
                      label: t("mer.reporting.reject"),
                      icon: "ri-close-line",
                      disabled: busy,
                      onClick: () => void decide(s, "rejected"),
                    },
                  ]}
                />
              ),
          },
        ]}
      />
    </React.Fragment>
  );
}

function QualityView() {
  const orgId = useOrgId(reportingOrgId);
  const { t } = useLabels();
  const [quality, setQuality] = useState<SuggestionQuality | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orgId) return;
    getSuggestionQuality(orgId)
      .then(setQuality)
      .catch(e => setError(errText(e, t("mer.reporting.couldNotLoadSuggestionQuality"))))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const cards: [string, string][] = quality
    ? [
        [t("mer.reporting.totalSuggestions"), fmtNum(quality.total)],
        [t("mer.reporting.open"), fmtNum(quality.open)],
        [t("mer.reporting.accepted"), fmtNum(quality.accepted)],
        [t("mer.reporting.rejected"), fmtNum(quality.rejected)],
        [
          t("mer.reporting.acceptanceRate"),
          `${Math.round(quality.acceptanceRate * 1000) / 10}%`,
        ],
        [t("mer.reporting.meanDeviation"), `${quality.meanDeviationPct}%`],
      ]
    : [];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      {loading ? (
        <div className="d-flex align-items-center gap-2 text-muted py-4">
          <Spinner size="sm" /> {t("mer.reporting.loading")}
        </div>
      ) : (
        <React.Fragment>
          <Row className="g-3 mb-3">
            {cards.map(([label, value]) => (
              <Col key={label} md={4} xl={2} sm={6} className="d-flex">
                <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
                  <CardBody>
                    <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={label}>
                      {label}
                    </p>
                    <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">{value}</h4>
                    <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
                  </CardBody>
                </Card>
              </Col>
            ))}
          </Row>
          <p className="text-muted fs-13">
            {t("mer.reporting.deviationMeasuresActualOrderedVsSuggestedQuantityOn")}
          </p>
        </React.Fragment>
      )}
    </React.Fragment>
  );
}

const ReportingSection = ({ section }: { section: string }) => {
  const { t } = useLabels();
  const titles: Record<string, string> = {
    reports: t("mer.reporting.reports"),
    revenue: t("mer.reporting.revenue"),
    metrics: t("mer.reporting.metrics"),
    "purchase-suggestions": t("mer.reporting.purchaseSuggestions"),
    "suggestion-quality": t("mer.reporting.suggestionQuality"),
    definitions: t("mer.reporting.reportDefinitions"),
    schedules: t("mer.reporting.scheduledReports"),
    "alert-rules": t("mer.reporting.alertRules"),
    "alert-tasks": t("mer.reporting.alertTasks"),
    digests: t("mer.reporting.digests"),
    runs: t("mer.reporting.reportRunHistory"),
    alerts: t("mer.reporting.alerts"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.reporting.reportingAlerts")}
          pageTitle={t("mer.reporting.reportingAlerts")}
        />
        <CrudToastContainer />
        {section === "reports" && <ReportsView />}
        {section === "revenue" && <RevenueView />}
        {section === "metrics" && <MetricsView />}
        {section === "purchase-suggestions" && <SuggestionsView />}
        {section === "suggestion-quality" && <QualityView />}
        {section === "definitions" && <DefinitionsView />}
        {section === "schedules" && <SchedulesView />}
        {section === "alert-rules" && <AlertRulesView />}
        {section === "alert-tasks" && <AlertTasksView />}
        {section === "digests" && <DigestsView />}
        {section === "runs" && <RunsView />}
        {section === "alerts" && <AlertsView />}
        {!titles[section] && (
          <Alert color="warning">
            {t("mer.reporting.thisSectionHasNoScreenYet")}
          </Alert>
        )}
      </div>
    </div>
  );
};

export default ReportingSection;
