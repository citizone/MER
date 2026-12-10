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
import i18n from "@/components/Common/data/i18n";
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

type Lang = "vi" | "en";
type L = (vi: string, en: string) => string;

function useLang(): Lang {
  const [lang, setLang] = useState<Lang>(
    i18n.language?.startsWith("en") ? "en" : "vi"
  );
  useEffect(() => {
    const handler = (next: string) =>
      setLang(next.startsWith("en") ? "en" : "vi");
    i18n.on("languageChanged", handler);
    return () => {
      i18n.off("languageChanged", handler);
    };
  }, []);
  return lang;
}

const makeL =
  (lang: Lang): L =>
  (vi, en) =>
    lang === "en" ? en : vi;

function useDebounced(value: string, ms = 300): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

const PAGE_SIZE = 20;

const METRIC_LABELS: Record<string, [string, string]> = {
  "sales.total": ["Doanh thu", "Revenue"],
  "sales.orders": ["Số đơn hàng", "Orders"],
  "sales.vat": ["Thuế GTGT đầu ra", "Output VAT"],
  "inventory.availableUnits": ["Tồn khả dụng (đơn vị)", "Available stock (units)"],
  "inventory.lowStockCount": ["SKU dưới ngưỡng tồn", "SKUs below stock threshold"],
  "ledger.balance": ["Số dư sổ cái", "Ledger balance"],
  "purchasing.openOrders": ["Đơn mua đang mở", "Open purchase orders"],
  "purchasing.openValue": ["Giá trị đơn mua đang mở", "Open purchase value"],
};

const CATEGORY_LABELS: Record<string, [string, string]> = {
  sales: ["Bán hàng", "Sales"],
  inventory: ["Tồn kho", "Inventory"],
  finance: ["Tài chính", "Finance"],
  purchasing: ["Mua hàng", "Purchasing"],
};

const SEVERITY: Record<string, { color: "info" | "warning" | "danger"; label: [string, string] }> = {
  info: { color: "info", label: ["Thông tin", "Info"] },
  warning: { color: "warning", label: ["Cảnh báo", "Warning"] },
  critical: { color: "danger", label: ["Nghiêm trọng", "Critical"] },
};

const ALERT_STATUS: Record<string, { color: "danger" | "info" | "warning" | "success"; label: [string, string] }> = {
  open: { color: "danger", label: ["Đang mở", "Open"] },
  acknowledged: { color: "info", label: ["Đã tiếp nhận", "Acknowledged"] },
  escalated: { color: "warning", label: ["Đã leo thang", "Escalated"] },
  resolved: { color: "success", label: ["Đã xử lý", "Resolved"] },
};

const CHANNEL_LABELS: Record<string, [string, string]> = {
  "in-app": ["Trong ứng dụng", "In-app"],
  email: ["Email", "Email"],
  sms: ["SMS", "SMS"],
  zalo: ["Zalo", "Zalo"],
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
  const lang = useLang();
  const t = makeL(lang);
  const metricLabel = (metric: string): string => {
    const pair = METRIC_LABELS[metric];
    return pair ? t(pair[0], pair[1]) : t("Chỉ số khác", "Other metric");
  };
  const pairLabel = (
    map: Record<string, [string, string]>,
    key: string
  ): string => {
    const pair = map[key];
    return pair ? t(pair[0], pair[1]) : key;
  };
  return { lang, t, metricLabel, pairLabel };
}

const metricOptions = (metricLabel: (m: string) => string) =>
  METRIC_KEYS.map(m => ({ value: m, label: metricLabel(m) }));

const channelOptions = (t: L) =>
  (Object.keys(CHANNEL_LABELS) as ReportChannel[]).map(c => ({
    value: c,
    label: t(CHANNEL_LABELS[c]![0], CHANNEL_LABELS[c]![1]),
  }));

const recipientsField = (t: L): CrudField => ({
  name: "recipients",
  label: t("Người nhận (cách nhau bằng dấu phẩy)", "Recipients (comma-separated)"),
  col: 12,
  validate: (value, values) => {
    if (!value) return null;
    const parts = value.split(",").map(s => s.trim()).filter(Boolean);
    if (values.channel === "email") {
      const bad = parts.find(p => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p));
      if (bad)
        return t(
          `Địa chỉ email chưa đúng định dạng: ${bad}`,
          `Invalid email address: ${bad}`
        );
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
    <Row>
      {metrics.slice(0, 4).map(m => (
        <Col key={m.id} xl={3} md={6} className="mb-3">
          <Card className="card-animate mb-0 h-100">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                {metricLabel(m.metric)}
              </p>
              <h4 className="fs-22 fw-semibold ff-secondary mt-3 mb-2 text-truncate">
                {fmtMetric(m.metric, m.value)}
              </h4>
              <p className="text-muted fs-12 mb-0">
                {t("30 ngày gần nhất · tính lúc", "Last 30 days · computed")}{" "}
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
        setError(errText(e, t("Không tải được biểu đồ doanh thu.", "Could not load the revenue chart.")))
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  return (
    <Card className="mb-3">
      <CardHeader className="align-items-center d-flex">
        <h4 className="card-title mb-0 flex-grow-1">
          {t("Doanh thu & đơn hàng 14 ngày qua", "Revenue & orders, last 14 days")}
        </h4>
      </CardHeader>
      <CardBody>
        {loading ? (
          <div className="d-flex align-items-center gap-2 text-muted py-4">
            <Spinner size="sm" /> {t("Đang tải số liệu…", "Loading…")}
          </div>
        ) : error ? (
          <Alert color="danger" className="py-2 mb-0">{error}</Alert>
        ) : !total || total.orders === 0 ? (
          <div className="text-center text-muted py-4">
            <i className="ri-inbox-line fs-24 d-block mb-2"></i>
            <p className="mb-0">
              {t("Chưa có đơn hàng nào trong 14 ngày qua.", "No orders in the last 14 days.")}
            </p>
          </div>
        ) : (
          <React.Fragment>
            <RevenueOrdersChart points={points} />
            <p className="text-muted fs-12 mb-0">
              {t("Doanh thu", "Revenue")} {fmtVnd(total.revenue)} ·{" "}
              {fmtNum(total.orders)} {t("đơn (đơn đã trả toàn bộ không tính).", "orders (fully returned orders excluded).")}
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
      setError(errText(e, t("Không tải được định nghĩa báo cáo.", "Could not load report definitions.")));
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
      label: t("Mã báo cáo", "Report code"),
      required: true,
      col: 4,
      disabled: editing !== "new",
      pattern: /^[A-Za-z0-9][A-Za-z0-9-]*$/,
      patternMessage: t(
        "Mã chỉ gồm chữ, số và dấu gạch ngang.",
        "Code may only contain letters, digits and hyphens."
      ),
      placeholder: "RPT-DOANH-THU",
    },
    { name: "name", label: t("Tên báo cáo", "Report name"), required: true, col: 8 },
    {
      name: "category",
      label: t("Nhóm", "Category"),
      type: "select",
      col: 4,
      options: Object.keys(CATEGORY_LABELS).map(c => ({
        value: c,
        label: pairLabel(CATEGORY_LABELS, c),
      })),
    },
    {
      name: "metric",
      label: t("Chỉ số", "Metric"),
      type: "select",
      col: 4,
      disabled: editing !== "new",
      options: metricOptions(metricLabel),
    },
    {
      name: "windowDays",
      label: t("Cửa sổ mặc định (ngày)", "Default window (days)"),
      type: "number",
      col: 4,
      required: true,
      min: 1,
      max: 365,
    },
    {
      name: "accountCode",
      label: t("Tài khoản sổ cái (khi chỉ số là số dư sổ cái)", "Ledger account (for ledger balance)"),
      col: 6,
      validate: (value, values) =>
        values.metric === "ledger.balance" && !value
          ? t("Chỉ số số dư sổ cái cần mã tài khoản.", "Ledger balance requires an account code.")
          : null,
    },
    {
      name: "dashboard",
      label: t("Ghim lên bảng điều khiển", "Pin to dashboard"),
      type: "checkbox",
      col: 6,
    },
    ...(editing !== "new"
      ? [
          {
            name: "active",
            label: t("Đang bật", "Active"),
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
      notifySuccess(t("Đã tạo định nghĩa báo cáo.", "Report definition created."));
    } else if (editing) {
      await updateDefinition(orgId, editing.id, {
        ...body,
        active: values.active === true,
      });
      notifySuccess(t("Đã cập nhật định nghĩa báo cáo.", "Report definition updated."));
    }
    await load();
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Định nghĩa báo cáo", "Report definitions")}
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
        searchPlaceholder={t("Tìm theo tên / mã báo cáo…", "Search by name / code…")}
        onAdd={() => setEditing("new")}
        addLabel={t("Thêm báo cáo", "Add report")}
        emptyTitle={t("Chưa có định nghĩa báo cáo", "No report definitions yet")}
        emptyHint={t(
          "Tạo định nghĩa đầu tiên để chạy báo cáo và ghim chỉ số lên bảng điều khiển.",
          "Create the first definition to run reports and pin metrics."
        )}
        columns={[
          {
            key: "name",
            header: t("Báo cáo", "Report"),
            render: d => (
              <div>
                <div className="fw-medium">{d.name}</div>
                <div className="text-muted fs-12">
                  {d.code} · {pairLabel(CATEGORY_LABELS, d.category)}
                </div>
              </div>
            ),
          },
          { key: "metric", header: t("Chỉ số", "Metric"), render: d => metricLabel(d.metric) },
          {
            key: "window",
            header: t("Cửa sổ", "Window"),
            render: d => `${fmtNum(d.windowDays)} ${t("ngày", "days")}`,
          },
          {
            key: "dashboard",
            header: t("Ghim", "Pinned"),
            render: d =>
              d.dashboard ? (
                <StatusBadge color="primary">{t("Có", "Yes")}</StatusBadge>
              ) : (
                <span className="text-muted">—</span>
              ),
          },
          {
            key: "active",
            header: t("Trạng thái", "Status"),
            render: d => (
              <StatusBadge color={d.active ? "success" : "secondary"}>
                {d.active ? t("Đang bật", "Active") : t("Đã tắt", "Off")}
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
                    ? [{ label: t("Chạy báo cáo", "Run report"), icon: "ri-play-line", onClick: () => onRun(d) }]
                    : []),
                  { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(d) },
                  {
                    label: d.active ? t("Tắt", "Turn off") : t("Bật", "Turn on"),
                    icon: "ri-toggle-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateDefinition(orgId, d.id, { active: !d.active });
                          await load();
                        } catch (e) {
                          notifyError(e, t("Không cập nhật được định nghĩa.", "Could not update the definition."));
                        }
                      })(),
                  },
                  { label: t("Xoá", "Delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(d) },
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
            ? t("Thêm định nghĩa báo cáo", "Add report definition")
            : t("Chỉnh sửa định nghĩa báo cáo", "Edit report definition")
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
        title={t("Xoá định nghĩa báo cáo?", "Delete report definition?")}
        message={
          deleting
            ? t(
                `Định nghĩa “${deleting.name}” sẽ bị xoá. Lịch sử chạy đã có vẫn được giữ.`,
                `“${deleting.name}” will be deleted. Past runs are kept.`
              )
            : ""
        }
        confirmLabel={t("Xoá", "Delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteDefinition(orgId, deleting.id);
          notifySuccess(t("Đã xoá định nghĩa báo cáo.", "Report definition deleted."));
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
      setError(errText(e, t("Không tải được định nghĩa báo cáo.", "Could not load report definitions.")));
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
      setError(errText(e, t("Không chạy được báo cáo.", "Could not run the report.")));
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
          <h5 className="card-title mb-3">{t("Chạy báo cáo", "Run a report")}</h5>
          <div className="d-flex gap-2 align-items-end flex-wrap">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>{t("Báo cáo", "Report")}</Label>
              <Input
                type="select"
                value={selectedId}
                onChange={e => setSelectedId(e.target.value)}
              >
                {definitions.length === 0 && (
                  <option value="">
                    {t("Chưa có báo cáo đang bật", "No active reports")}
                  </option>
                )}
                {definitions.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {metricLabel(d.metric)}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <Button
              color="primary"
              disabled={busy || !selectedId}
              onClick={() => void run(selectedId)}
            >
              {busy ? <Spinner size="sm" /> : t("Chạy báo cáo", "Run report")}
            </Button>
          </div>
          {lastRun && (
            <div className="mt-4">
              <div className="d-flex align-items-start justify-content-between flex-wrap gap-2">
                <div>
                  <h4 className="mb-1">{fmtMetric(lastRun.metric, lastRun.value)}</h4>
                  <p className="text-muted fs-13 mb-0">
                    {metricLabel(lastRun.metric)} · {fmtTime(lastRun.from)} →{" "}
                    {fmtTime(lastRun.to)} · {t("từ", "from")}{" "}
                    {fmtNum(lastRun.sourceRefs.length)}{" "}
                    {t("chứng từ nguồn", "source documents")}
                  </p>
                </div>
                <Button color="light" size="sm" onClick={downloadCsv}>
                  <i className="ri-download-2-line me-1 align-middle"></i>
                  {t("Tải CSV", "Download CSV")}
                </Button>
              </div>
              <div className="table-responsive mt-3">
                <Table hover className="align-middle mb-0" style={{ maxWidth: 560 }}>
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{t("Ngày / lát cắt", "Day / slice")}</th>
                      <th className="text-end">{t("Giá trị", "Value")}</th>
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
                          {t("Không có dữ liệu trong kỳ.", "No data in this period.")}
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
      .catch(e => setError(errText(e, t("Không tải được chỉ số.", "Could not load metrics."))))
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
            {t("Chỉ số 30 ngày gần nhất", "Metrics, last 30 days")}
          </h5>
          {loading ? (
            <div className="d-flex align-items-center gap-2 text-muted py-3">
              <Spinner size="sm" /> {t("Đang tải số liệu…", "Loading…")}
            </div>
          ) : metrics.length === 0 ? (
            <p className="text-muted mb-0">
              {t("Chưa có chỉ số nào.", "No metrics yet.")}
            </p>
          ) : (
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead className="table-light text-muted">
                  <tr>
                    <th>{t("Chỉ số", "Metric")}</th>
                    <th className="text-end">{t("Giá trị", "Value")}</th>
                    <th>{t("Kỳ", "Period")}</th>
                    <th>{t("Tính lúc", "Computed at")}</th>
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

const DIMENSION_LABELS: Record<string, [string, string]> = {
  warehouse: ["Theo kho", "By warehouse"],
  paymentMethod: ["Theo phương thức thanh toán", "By payment method"],
  salesperson: ["Theo nhân viên bán hàng", "By salesperson"],
  sku: ["Theo sản phẩm (SKU)", "By product (SKU)"],
};

const PAYMENT_LABELS: Record<string, [string, string]> = {
  cash: ["Tiền mặt", "Cash"],
  "bank-transfer": ["Chuyển khoản", "Bank transfer"],
  card: ["Thẻ", "Card"],
  unassigned: ["Chưa gán", "Unassigned"],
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
      setError(errText(e, t("Không tải được phân tích doanh thu.", "Could not load revenue analysis.")));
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
        ? t("Chưa gán", "Unassigned")
        : t("Một kho / nhân viên", "One warehouse / salesperson");
    }
    return key;
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <span className="text-muted fs-13">
          {t("So sánh kỳ hiện tại với kỳ trước:", "Compare current vs previous period:")}
        </span>
        {[7, 14, 30].map(days => (
          <Button
            key={days}
            size="sm"
            color={windowDays === days ? "primary" : "light"}
            onClick={() => setWindowDays(days)}
          >
            {days} {t("ngày", "days")}
          </Button>
        ))}
      </div>
      {loading ? (
        <div className="d-flex align-items-center gap-2 text-muted py-4">
          <Spinner size="sm" /> {t("Đang tải số liệu…", "Loading…")}
        </div>
      ) : data ? (
        <React.Fragment>
          <Row>
            {[
              {
                label: t(`Doanh thu ${data.windowDays} ngày qua`, `Revenue, last ${data.windowDays} days`),
                value: fmtVnd(data.current.revenue),
                sub: `${fmtNum(data.current.orders)} ${t("đơn", "orders")} · ${t("trung bình", "avg")} ${fmtVnd(data.current.averageOrderValue)}/${t("đơn", "order")}`,
              },
              {
                label: t("Kỳ trước", "Previous period"),
                value: fmtVnd(data.previous.revenue),
                sub: `${fmtNum(data.previous.orders)} ${t("đơn", "orders")} · ${t("trung bình", "avg")} ${fmtVnd(data.previous.averageOrderValue)}/${t("đơn", "order")}`,
              },
              {
                label: t("Thay đổi", "Change"),
                value: `${data.delta >= 0 ? "+" : ""}${fmtVnd(data.delta)}`,
                sub:
                  data.deltaPct === null
                    ? t("Kỳ trước chưa có doanh thu", "No revenue in previous period")
                    : `${data.deltaPct >= 0 ? "▲" : "▼"} ${Math.abs(data.deltaPct)}%`,
              },
            ].map(card => (
              <Col key={card.label} xl={4} md={6} className="mb-3">
                <Card className="card-animate mb-0 h-100">
                  <CardBody>
                    <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                      {card.label}
                    </p>
                    <h4 className="fs-22 fw-semibold ff-secondary mt-3 mb-2">
                      {card.value}
                    </h4>
                    <p className="text-muted fs-12 mb-0">{card.sub}</p>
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
                    {t("Không có dữ liệu trong hai kỳ.", "No data in either period.")}
                  </p>
                ) : (
                  <div className="table-responsive">
                    <Table hover className="align-middle mb-0">
                      <thead className="table-light text-muted">
                        <tr>
                          <th>{t("Lát cắt", "Slice")}</th>
                          <th className="text-end">{t("Kỳ này", "Current")}</th>
                          <th className="text-end">{t("Kỳ trước", "Previous")}</th>
                          <th className="text-end">{t("Thay đổi", "Change")}</th>
                          <th className="text-end">{t("Đóng góp", "Contribution")}</th>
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
      setError(errText(e, t("Không tải được lịch báo cáo.", "Could not load schedules.")));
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
    definitions.find(d => d.id === id)?.name ?? t("Báo cáo", "Report");

  const fields: CrudField[] = [
    {
      name: "definitionId",
      label: t("Báo cáo", "Report"),
      type: "select",
      required: true,
      col: 6,
      disabled: editing !== "new",
      options: definitions.map(d => ({ value: d.id, label: d.name })),
    },
    { name: "name", label: t("Tên lịch", "Schedule name"), required: true, col: 6 },
    {
      name: "frequency",
      label: t("Tần suất", "Frequency"),
      type: "select",
      col: 4,
      options: [
        { value: "daily", label: t("Hằng ngày", "Daily") },
        { value: "weekly", label: t("Hằng tuần", "Weekly") },
      ],
    },
    {
      name: "channel",
      label: t("Kênh gửi", "Channel"),
      type: "select",
      col: 4,
      options: channelOptions(t),
    },
    ...(editing !== "new"
      ? [{ name: "active", label: t("Đang bật", "Active"), type: "checkbox" as const, col: 4 }]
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
      notifySuccess(t("Đã tạo lịch gửi báo cáo.", "Schedule created."));
    } else if (editing) {
      await updateSchedule(orgId, editing.id, {
        ...body,
        active: values.active === true,
      });
      notifySuccess(t("Đã cập nhật lịch báo cáo.", "Schedule updated."));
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
        title={t("Lịch báo cáo tự động", "Scheduled reports")}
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
        searchPlaceholder={t("Tìm theo tên lịch…", "Search by schedule name…")}
        onAdd={() => setEditing("new")}
        addLabel={t("Thêm lịch", "Add schedule")}
        toolbar={
          <Button
            color="light"
            disabled={busy}
            onClick={() =>
              void (async () => {
                setBusy(true);
                try {
                  await runDueSchedules(orgId);
                  notifySuccess(t("Đã chạy các lịch tới hạn.", "Due schedules processed."));
                  await load();
                } catch (e) {
                  notifyError(e, t("Không chạy được lịch tới hạn.", "Could not process due schedules."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : t("Chạy lịch tới hạn", "Run due now")}
          </Button>
        }
        emptyTitle={t("Chưa có lịch báo cáo", "No schedules yet")}
        columns={[
          {
            key: "name",
            header: t("Lịch", "Schedule"),
            render: s => (
              <div>
                <div className="fw-medium">{s.name}</div>
                <div className="text-muted fs-12">{definitionName(s.definitionId)}</div>
              </div>
            ),
          },
          {
            key: "frequency",
            header: t("Tần suất", "Frequency"),
            render: s =>
              s.frequency === "daily" ? t("Hằng ngày", "Daily") : t("Hằng tuần", "Weekly"),
          },
          {
            key: "channel",
            header: t("Kênh", "Channel"),
            render: s => t(CHANNEL_LABELS[s.channel]?.[0] ?? s.channel, CHANNEL_LABELS[s.channel]?.[1] ?? s.channel),
          },
          {
            key: "next",
            header: t("Lần chạy tới", "Next run"),
            render: s => <span className="fs-13">{fmtTime(s.nextRunAt)}</span>,
          },
          {
            key: "deliveries",
            header: t("Lượt gửi", "Deliveries"),
            render: s => fmtNum(s.deliveryLog.length),
          },
          {
            key: "active",
            header: t("Trạng thái", "Status"),
            render: s => (
              <StatusBadge color={s.active ? "success" : "secondary"}>
                {s.active ? t("Đang bật", "Active") : t("Đã tắt", "Off")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: s => (
              <CrudRowActions
                actions={[
                  { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(s) },
                  {
                    label: s.active ? t("Tắt", "Turn off") : t("Bật", "Turn on"),
                    icon: "ri-toggle-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateSchedule(orgId, s.id, { active: !s.active });
                          await load();
                        } catch (e) {
                          notifyError(e, t("Không cập nhật được lịch.", "Could not update the schedule."));
                        }
                      })(),
                  },
                  { label: t("Xoá", "Delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(s) },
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
            ? t("Thêm lịch báo cáo", "Add schedule")
            : t("Chỉnh sửa lịch báo cáo", "Edit schedule")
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
        title={t("Xoá lịch báo cáo?", "Delete schedule?")}
        message={
          deleting
            ? t(`Lịch “${deleting.name}” sẽ ngừng gửi báo cáo.`, `“${deleting.name}” will stop sending reports.`)
            : ""
        }
        confirmLabel={t("Xoá", "Delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteSchedule(orgId, deleting.id);
          notifySuccess(t("Đã xoá lịch báo cáo.", "Schedule deleted."));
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
      setError(errText(e, t("Không tải được luật cảnh báo.", "Could not load alert rules.")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const fields: CrudField[] = [
    { name: "name", label: t("Tên luật", "Rule name"), required: true, col: 6 },
    {
      name: "metric",
      label: t("Chỉ số", "Metric"),
      type: "select",
      col: 6,
      options: metricOptions(metricLabel),
    },
    {
      name: "mode",
      label: t("Chế độ", "Mode"),
      type: "select",
      col: 4,
      options: [
        { value: "threshold", label: t("Theo ngưỡng", "Threshold") },
        { value: "anomaly", label: t("Bất thường so với nền", "Anomaly vs baseline") },
      ],
    },
    {
      name: "operator",
      label: t("Điều kiện", "Condition"),
      type: "select",
      col: 4,
      options: [
        { value: "gt", label: t("Lớn hơn (>)", "Greater than (>)") },
        { value: "gte", label: t("Lớn hơn hoặc bằng (≥)", "At least (≥)") },
        { value: "lt", label: t("Nhỏ hơn (<)", "Less than (<)") },
        { value: "lte", label: t("Nhỏ hơn hoặc bằng (≤)", "At most (≤)") },
      ],
    },
    {
      name: "threshold",
      label: t("Ngưỡng", "Threshold"),
      type: "number",
      col: 4,
      validate: (value, values) =>
        values.mode === "threshold" && value === ""
          ? t("Luật theo ngưỡng cần giá trị ngưỡng.", "Threshold rules need a threshold value.")
          : null,
    },
    {
      name: "deviationPct",
      label: t("Độ lệch bất thường (%)", "Anomaly deviation (%)"),
      type: "number",
      col: 4,
      min: 0,
      validate: (value, values) =>
        values.mode === "anomaly" && value === ""
          ? t("Luật bất thường cần độ lệch (%).", "Anomaly rules need a deviation (%).")
          : null,
    },
    {
      name: "windowDays",
      label: t("Cửa sổ đánh giá (ngày)", "Evaluation window (days)"),
      type: "number",
      col: 4,
      required: true,
      min: 1,
      max: 365,
    },
    {
      name: "accountCode",
      label: t("Tài khoản sổ cái (khi chỉ số là số dư sổ cái)", "Ledger account (for ledger balance)"),
      col: 4,
      validate: (value, values) =>
        values.metric === "ledger.balance" && !value
          ? t("Chỉ số số dư sổ cái cần mã tài khoản.", "Ledger balance requires an account code.")
          : null,
    },
    {
      name: "severity",
      label: t("Mức độ", "Severity"),
      type: "select",
      col: 4,
      options: Object.entries(SEVERITY).map(([value, s]) => ({
        value,
        label: t(s.label[0], s.label[1]),
      })),
    },
    {
      name: "channel",
      label: t("Kênh gửi", "Channel"),
      type: "select",
      col: 4,
      options: channelOptions(t),
    },
    {
      name: "cooldownMinutes",
      label: t("Hồi chiêu (phút)", "Cooldown (minutes)"),
      type: "number",
      col: 4,
      required: true,
      min: 0,
      helpText: t(
        "Trong thời gian hồi chiêu, vi phạm lặp lại được gộp vào cùng một cảnh báo.",
        "Repeat breaches inside the cooldown fold into one alert."
      ),
    },
    recipientsField(t),
    ...(editing !== "new"
      ? [{ name: "active", label: t("Đang bật", "Active"), type: "checkbox" as const, col: 6 }]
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
      notifySuccess(t("Đã tạo luật cảnh báo.", "Alert rule created."));
    } else if (editing) {
      await updateAlertRule(orgId, editing.id, {
        ...body,
        active: values.active === true,
      });
      notifySuccess(t("Đã cập nhật luật cảnh báo.", "Alert rule updated."));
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
        title={t("Luật cảnh báo", "Alert rules")}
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
        searchPlaceholder={t("Tìm theo tên luật…", "Search by rule name…")}
        onAdd={() => setEditing("new")}
        addLabel={t("Thêm luật", "Add rule")}
        emptyTitle={t("Chưa có luật cảnh báo", "No alert rules yet")}
        emptyHint={t(
          "Tạo luật để hệ thống tự cảnh báo khi chỉ số vượt ngưỡng.",
          "Create a rule to get alerted when a metric crosses its threshold."
        )}
        columns={[
          { key: "name", header: t("Luật", "Rule"), render: r => <span className="fw-medium">{r.name}</span> },
          { key: "metric", header: t("Chỉ số", "Metric"), render: r => metricLabel(r.metric) },
          {
            key: "condition",
            header: t("Điều kiện", "Condition"),
            render: r =>
              r.mode === "anomaly"
                ? t(
                    `Bất thường ≥ ${r.deviationPct ?? "—"}%`,
                    `Anomaly ≥ ${r.deviationPct ?? "—"}%`
                  )
                : `${OPERATOR_LABELS[r.operator] ?? r.operator} ${fmtMetric(r.metric, r.threshold)}`,
          },
          {
            key: "severity",
            header: t("Mức độ", "Severity"),
            render: r => {
              const sev = SEVERITY[r.severity];
              return sev ? (
                <StatusBadge color={sev.color}>{t(sev.label[0], sev.label[1])}</StatusBadge>
              ) : (
                r.severity
              );
            },
          },
          {
            key: "active",
            header: t("Trạng thái", "Status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active ? t("Đang bật", "Active") : t("Đã tắt", "Off")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(r) },
                  {
                    label: r.active ? t("Tắt", "Turn off") : t("Bật", "Turn on"),
                    icon: "ri-toggle-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateAlertRule(orgId, r.id, { active: !r.active });
                          await load();
                        } catch (e) {
                          notifyError(e, t("Không cập nhật được luật.", "Could not update the rule."));
                        }
                      })(),
                  },
                  { label: t("Xoá", "Delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(r) },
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
            ? t("Thêm luật cảnh báo", "Add alert rule")
            : t("Chỉnh sửa luật cảnh báo", "Edit alert rule")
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
        title={t("Xoá luật cảnh báo?", "Delete alert rule?")}
        message={
          deleting
            ? t(`Luật “${deleting.name}” sẽ ngừng đánh giá.`, `“${deleting.name}” will stop evaluating.`)
            : ""
        }
        confirmLabel={t("Xoá", "Delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteAlertRule(orgId, deleting.id);
          notifySuccess(t("Đã xoá luật cảnh báo.", "Alert rule deleted."));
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
  const q = useDebounced(search).trim().toLowerCase();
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
      setError(errText(e, t("Không tải được cảnh báo.", "Could not load alerts.")));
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
      notifyError(e, t("Thao tác thất bại.", "Action failed."));
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const items = page?.items ?? [];
    if (!q) return items;
    return items.filter(i => metricLabel(i.metric).toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, q]);
  const rows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Cảnh báo", "Alerts")}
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
        searchPlaceholder={t("Tìm theo chỉ số…", "Search by metric…")}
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
              <option value="">{t("Mọi trạng thái", "All statuses")}</option>
              {Object.entries(ALERT_STATUS).map(([value, s]) => (
                <option key={value} value={value}>
                  {t(s.label[0], s.label[1])}
                </option>
              ))}
            </Input>
            <Button
              size="sm"
              color="primary"
              disabled={busy}
              onClick={() =>
                void act(
                  t("Đã đánh giá lại toàn bộ luật cảnh báo.", "All alert rules re-evaluated."),
                  () => evaluateAlerts(orgId)
                )
              }
            >
              {t("Đánh giá ngay", "Evaluate now")}
            </Button>
          </React.Fragment>
        }
        emptyTitle={t("Không có cảnh báo nào", "No alerts")}
        columns={[
          { key: "metric", header: t("Chỉ số", "Metric"), render: i => metricLabel(i.metric) },
          {
            key: "value",
            header: t("Giá trị / ngưỡng", "Value / limit"),
            render: i => `${fmtMetric(i.metric, i.value)} / ${fmtMetric(i.metric, i.limit)}`,
          },
          {
            key: "severity",
            header: t("Mức độ", "Severity"),
            render: i => {
              const sev = SEVERITY[i.severity];
              return sev ? (
                <StatusBadge color={sev.color}>{t(sev.label[0], sev.label[1])}</StatusBadge>
              ) : (
                i.severity
              );
            },
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: i => {
              const st = ALERT_STATUS[i.status];
              return (
                <span>
                  {st ? (
                    <StatusBadge color={st.color}>{t(st.label[0], st.label[1])}</StatusBadge>
                  ) : (
                    i.status
                  )}
                  {i.reopenedCount > 0 && (
                    <span className="text-muted fs-12">
                      {" "}
                      · {t("mở lại", "reopened")} {fmtNum(i.reopenedCount)}
                    </span>
                  )}
                </span>
              );
            },
          },
          {
            key: "count",
            header: t("Số lần", "Occurrences"),
            render: i => fmtNum(i.occurrenceCount),
          },
          {
            key: "last",
            header: t("Lần cuối", "Last seen"),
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
                      label: t("Tiếp nhận", "Acknowledge"),
                      icon: "ri-check-line",
                      disabled: busy,
                      onClick: () =>
                        void act(t("Đã tiếp nhận cảnh báo.", "Alert acknowledged."), () =>
                          acknowledgeAlert(orgId, i.id)
                        ),
                    },
                    {
                      label: t("Giao việc", "Assign task"),
                      icon: "ri-user-add-line",
                      disabled: busy,
                      onClick: () => setAssigning(i),
                    },
                    {
                      label: t("Leo thang", "Escalate"),
                      icon: "ri-arrow-up-circle-line",
                      disabled: busy,
                      onClick: () =>
                        void act(t("Đã leo thang cảnh báo.", "Alert escalated."), () =>
                          escalateAlert(orgId, i.id)
                        ),
                    },
                    {
                      label: t("Xử lý xong", "Resolve"),
                      icon: "ri-checkbox-circle-line",
                      color: "success" as const,
                      disabled: busy,
                      onClick: () =>
                        void act(t("Đã xử lý xong cảnh báo.", "Alert resolved."), () =>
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
        {t(
          "Cảnh báo được gộp theo luật và đối tượng: vi phạm lặp lại cộng dồn vào cùng một cảnh báo thay vì tạo thẻ mới.",
          "Alerts are grouped by rule and subject: repeat breaches fold into one alert instead of creating new cards."
        )}
      </p>
      <CrudFormModal
        isOpen={assigning !== null}
        title={t("Giao việc xử lý cảnh báo", "Assign alert task")}
        fields={[
          {
            name: "assignee",
            label: t("Người phụ trách (tên hoặc email)", "Assignee (name or email)"),
            required: true,
            col: 12,
          },
          {
            name: "dueDate",
            label: t("Hạn xử lý", "Due date"),
            type: "date",
            required: true,
            col: 6,
            validate: value =>
              value && new Date(value).getTime() < Date.now() - 86_400_000
                ? t("Hạn xử lý không được ở quá khứ.", "Due date cannot be in the past.")
                : null,
          },
          { name: "note", label: t("Ghi chú", "Note"), type: "textarea", col: 12 },
        ]}
        initialValues={{ assignee: "", dueDate: "", note: "" }}
        submitLabel={t("Giao việc", "Assign")}
        onClose={() => setAssigning(null)}
        onSubmit={async values => {
          if (!assigning) return;
          await assignAlertTask(orgId, assigning.id, {
            assigneeId: String(values.assignee),
            dueAt: new Date(String(values.dueDate)).getTime(),
            note: String(values.note || "") || undefined,
          });
          notifySuccess(t("Đã giao việc xử lý cảnh báo.", "Alert task assigned."));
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
  const q = useDebounced(search).trim().toLowerCase();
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
      setError(errText(e, t("Không tải được việc cảnh báo.", "Could not load alert tasks.")));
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
              r.assigneeId.toLowerCase().includes(q) ||
              (r.note ?? "").toLowerCase().includes(q)
          )
        : rows,
    [rows, q]
  );
  const pageRows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  const STATUS: Record<string, { color: "warning" | "success" | "danger"; label: [string, string] }> = {
    open: { color: "warning", label: ["Đang xử lý", "Open"] },
    done: { color: "success", label: ["Đã xong", "Done"] },
    overdue: { color: "danger", label: ["Quá hạn", "Overdue"] },
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Việc cảnh báo", "Alert tasks")}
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
        searchPlaceholder={t("Tìm theo người phụ trách / ghi chú…", "Search assignee / note…")}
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
            <option value="">{t("Mọi trạng thái", "All statuses")}</option>
            {Object.entries(STATUS).map(([value, s]) => (
              <option key={value} value={value}>
                {t(s.label[0], s.label[1])}
              </option>
            ))}
          </Input>
        }
        emptyTitle={t("Chưa có việc cảnh báo", "No alert tasks")}
        emptyHint={t(
          "Giao việc từ màn hình Cảnh báo để theo dõi người xử lý và hạn hoàn thành.",
          "Assign tasks from the Alerts screen to track owners and due dates."
        )}
        columns={[
          { key: "assignee", header: t("Người phụ trách", "Assignee"), render: r => <span className="fw-medium">{r.assigneeId}</span> },
          { key: "note", header: t("Ghi chú", "Note"), render: r => r.note ?? "—" },
          { key: "due", header: t("Hạn xử lý", "Due"), render: r => <span className="fs-13">{fmtTime(r.dueAt)}</span> },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: r => {
              const st = STATUS[r.status];
              return st ? (
                <StatusBadge color={st.color}>{t(st.label[0], st.label[1])}</StatusBadge>
              ) : (
                r.status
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
                      label: t("Hoàn thành", "Complete"),
                      icon: "ri-checkbox-circle-line",
                      color: "success" as const,
                      disabled: busy,
                      onClick: () =>
                        void (async () => {
                          setBusy(true);
                          try {
                            await completeAlertTask(orgId, r.id);
                            notifySuccess(t("Đã hoàn thành việc cảnh báo.", "Alert task completed."));
                            await load();
                          } catch (e) {
                            notifyError(e, t("Không hoàn thành được việc.", "Could not complete the task."));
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
  const q = useDebounced(search).trim().toLowerCase();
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
      setError(errText(e, t("Không tải được bản tổng hợp.", "Could not load digests.")));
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
      q ? rows.filter(r => r.subject.toLowerCase().includes(q)) : rows,
    [rows, q]
  );
  const pageRows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Bản tổng hợp", "Digests")}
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
        searchPlaceholder={t("Tìm theo tiêu đề…", "Search by subject…")}
        onAdd={() => setCreating(true)}
        addLabel={t("Tạo bản tổng hợp", "Create digest")}
        emptyTitle={t("Chưa có bản tổng hợp", "No digests yet")}
        columns={[
          { key: "subject", header: t("Tiêu đề", "Subject"), render: r => <span className="fw-medium">{r.subject}</span> },
          {
            key: "window",
            header: t("Cửa sổ", "Window"),
            render: r => `${fmtNum(r.windowDays)} ${t("ngày", "days")}`,
          },
          {
            key: "alerts",
            header: t("Cảnh báo mở", "Open alerts"),
            render: r =>
              `${fmtNum(r.openAlerts)} (${fmtNum(r.criticalAlerts)} ${t("nghiêm trọng", "critical")})`,
          },
          {
            key: "channel",
            header: t("Kênh", "Channel"),
            render: r => t(CHANNEL_LABELS[r.channel]?.[0] ?? r.channel, CHANNEL_LABELS[r.channel]?.[1] ?? r.channel),
          },
          {
            key: "delivery",
            header: t("Giao", "Delivery"),
            render: r => (
              <StatusBadge color={r.deliveryStatus === "in-app-ready" ? "success" : "warning"}>
                {r.deliveryStatus === "in-app-ready"
                  ? t("Sẵn sàng trong ứng dụng", "Ready in-app")
                  : t("Đang chờ gửi", "Queued")}
              </StatusBadge>
            ),
          },
          { key: "created", header: t("Tạo lúc", "Created"), render: r => <span className="fs-13">{fmtTime(r.createdAt)}</span> },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  { label: t("Xem nội dung", "View"), icon: "ri-eye-line", onClick: () => setViewing(r) },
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
              <h5 className="card-title mb-0">{viewing.subject}</h5>
              <Button size="sm" color="light" onClick={() => setViewing(null)}>
                {t("Đóng", "Close")}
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
            <p className="text-muted fs-13 mb-0">
              {t("Cảnh báo đang mở:", "Open alerts:")} {fmtNum(viewing.openAlerts)} ·{" "}
              {t("nghiêm trọng:", "critical:")} {fmtNum(viewing.criticalAlerts)}
            </p>
          </CardBody>
        </Card>
      )}
      <CrudFormModal
        isOpen={creating}
        title={t("Tạo bản tổng hợp", "Create digest")}
        fields={[
          {
            name: "windowDays",
            label: t("Cửa sổ (ngày)", "Window (days)"),
            type: "number",
            required: true,
            min: 1,
            max: 90,
            col: 6,
          },
          {
            name: "channel",
            label: t("Kênh gửi", "Channel"),
            type: "select",
            col: 6,
            options: channelOptions(t),
          },
          recipientsField(t),
        ]}
        initialValues={{ windowDays: "1", channel: "in-app", recipients: "" }}
        submitLabel={t("Tạo", "Create")}
        onClose={() => setCreating(false)}
        onSubmit={async values => {
          await runDigest(orgId, {
            windowDays: Number(values.windowDays),
            channel: String(values.channel) as ReportChannel,
            recipients: splitRecipients(values.recipients ?? ""),
          });
          notifySuccess(t("Đã tạo bản tổng hợp.", "Digest created."));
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
  const q = useDebounced(search).trim().toLowerCase();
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
      .catch(e => setError(errText(e, t("Không tải được lịch sử chạy.", "Could not load run history."))))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const filtered = useMemo(() => {
    const items = page?.items ?? [];
    return q
      ? items.filter(r => metricLabel(r.metric).toLowerCase().includes(q))
      : items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, q]);
  const rows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Lịch sử chạy báo cáo", "Report run history")}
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
        searchPlaceholder={t("Tìm theo chỉ số…", "Search by metric…")}
        emptyTitle={t("Chưa có lần chạy báo cáo nào", "No report runs yet")}
        columns={[
          { key: "time", header: t("Thời gian chạy", "Run at"), render: r => <span className="fs-13">{fmtTime(r.createdAt)}</span> },
          { key: "metric", header: t("Chỉ số", "Metric"), render: r => metricLabel(r.metric) },
          {
            key: "range",
            header: t("Khoảng dữ liệu", "Data range"),
            render: r => (
              <span className="fs-13">
                {fmtTime(r.from)} → {fmtTime(r.to)}
              </span>
            ),
          },
          {
            key: "value",
            header: t("Giá trị", "Value"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: r => fmtMetric(r.metric, r.value),
          },
          {
            key: "sources",
            header: t("Chứng từ nguồn", "Source documents"),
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
  const q = useDebounced(search).trim().toLowerCase();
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
      setError(errText(e, t("Không tải được gợi ý nhập hàng.", "Could not load purchase suggestions.")));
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
          ? t("Đã chấp nhận gợi ý.", "Suggestion accepted.")
          : t("Đã từ chối gợi ý.", "Suggestion rejected.")
      );
      await load();
    } catch (e) {
      notifyError(e, t("Không ghi nhận được phản hồi.", "Could not record feedback."));
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const items = page?.items ?? [];
    return q ? items.filter(s => s.sku.toLowerCase().includes(q)) : items;
  }, [page, q]);
  const rows = filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);

  const STATUS: Record<string, { color: "info" | "success" | "secondary"; label: [string, string] }> = {
    open: { color: "info", label: ["Đang mở", "Open"] },
    accepted: { color: "success", label: ["Đã chấp nhận", "Accepted"] },
    rejected: { color: "secondary", label: ["Đã từ chối", "Rejected"] },
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Gợi ý nhập hàng", "Purchase suggestions")}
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
        searchPlaceholder={t("Tìm theo SKU…", "Search by SKU…")}
        emptyTitle={t("Chưa có gợi ý nhập hàng", "No purchase suggestions")}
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
            header: t("Nhu cầu", "Demand"),
            render: s => `${fmtNum(s.demandUnits)} / ${fmtNum(s.windowDays)} ${t("ngày", "days")}`,
          },
          { key: "onHand", header: t("Tồn", "On hand"), render: s => fmtNum(s.onHand) },
          {
            key: "transit",
            header: t("Đang về (đúng hạn / trễ)", "In transit (on time / late)"),
            render: s => `${fmtNum(s.inTransitOnTime)} / ${fmtNum(s.inTransitLate)}`,
          },
          { key: "safety", header: t("Tồn an toàn", "Safety stock"), render: s => fmtNum(s.safetyStock) },
          {
            key: "suggested",
            header: t("Gợi ý nhập", "Suggested"),
            render: s => <span className="fw-bold">{fmtNum(s.suggestedQuantity)}</span>,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: s => {
              const st = STATUS[s.status];
              return st ? (
                <StatusBadge color={st.color}>{t(st.label[0], st.label[1])}</StatusBadge>
              ) : (
                s.status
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
                      label: t("Chấp nhận", "Accept"),
                      icon: "ri-check-line",
                      color: "success" as const,
                      disabled: busy,
                      onClick: () => void decide(s, "accepted"),
                    },
                    {
                      label: t("Từ chối", "Reject"),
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
      .catch(e => setError(errText(e, t("Không tải được chất lượng gợi ý.", "Could not load suggestion quality."))))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const cards: [string, string][] = quality
    ? [
        [t("Tổng gợi ý", "Total suggestions"), fmtNum(quality.total)],
        [t("Đang mở", "Open"), fmtNum(quality.open)],
        [t("Đã chấp nhận", "Accepted"), fmtNum(quality.accepted)],
        [t("Đã từ chối", "Rejected"), fmtNum(quality.rejected)],
        [
          t("Tỷ lệ chấp nhận", "Acceptance rate"),
          `${Math.round(quality.acceptanceRate * 1000) / 10}%`,
        ],
        [t("Độ lệch trung bình", "Mean deviation"), `${quality.meanDeviationPct}%`],
      ]
    : [];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      {loading ? (
        <div className="d-flex align-items-center gap-2 text-muted py-4">
          <Spinner size="sm" /> {t("Đang tải số liệu…", "Loading…")}
        </div>
      ) : (
        <React.Fragment>
          <Row>
            {cards.map(([label, value]) => (
              <Col key={label} md={4} xl={2} className="mb-3">
                <Card className="card-animate mb-0 h-100">
                  <CardBody>
                    <p className="text-uppercase fw-medium text-muted text-truncate mb-0 fs-12">
                      {label}
                    </p>
                    <h4 className="fs-22 fw-semibold ff-secondary mt-3 mb-0">
                      {value}
                    </h4>
                  </CardBody>
                </Card>
              </Col>
            ))}
          </Row>
          <p className="text-muted fs-13">
            {t(
              "Độ lệch đo chênh lệch giữa số thực đặt và số gợi ý trên các gợi ý đã có quyết định, dùng để hiệu chỉnh thuật toán gợi ý.",
              "Deviation measures actual ordered vs suggested quantity on decided suggestions, used to tune the suggestion algorithm."
            )}
          </p>
        </React.Fragment>
      )}
    </React.Fragment>
  );
}

const ReportingSection = ({ section }: { section: string }) => {
  const { t } = useLabels();
  const titles: Record<string, string> = {
    reports: t("Báo cáo", "Reports"),
    revenue: t("Doanh thu", "Revenue"),
    metrics: t("Chỉ số", "Metrics"),
    "purchase-suggestions": t("Gợi ý nhập hàng", "Purchase suggestions"),
    "suggestion-quality": t("Chất lượng gợi ý", "Suggestion quality"),
    definitions: t("Định nghĩa báo cáo", "Report definitions"),
    schedules: t("Lịch báo cáo tự động", "Scheduled reports"),
    "alert-rules": t("Luật cảnh báo", "Alert rules"),
    "alert-tasks": t("Việc cảnh báo", "Alert tasks"),
    digests: t("Bản tổng hợp", "Digests"),
    runs: t("Lịch sử chạy báo cáo", "Report run history"),
    alerts: t("Cảnh báo", "Alerts"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("Báo cáo & Cảnh báo", "Reporting & Alerts")}
          pageTitle={t("Báo cáo & Cảnh báo", "Reporting & Alerts")}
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
            {t("Mục này chưa có màn hình.", "This section has no screen yet.")}
          </Alert>
        )}
      </div>
    </div>
  );
};

export default ReportingSection;
