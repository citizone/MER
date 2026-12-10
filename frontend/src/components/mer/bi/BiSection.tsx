"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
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
import { BudgetVarianceChart, ForecastChart } from "./BiCharts";
import {
  KPI_KINDS,
  addBudgetLine,
  biOrgId,
  createBudget,
  createKpi,
  createScenario,
  createWidget,
  deleteBudget,
  deleteKpi,
  deleteScenario,
  deleteWidget,
  getBudget,
  getBudgetVariance,
  getKpiValue,
  listBudgets,
  listKpis,
  listScenarios,
  listWidgets,
  projectScenario,
  runThreeScenarioForecast,
  updateBudget,
  updateKpi,
  updateScenario,
  updateWidget,
  type Budget,
  type BudgetVariance,
  type BudgetWithLines,
  type DashboardWidget,
  type KpiDefinition,
  type KpiKind,
  type KpiValue,
  type Scenario,
  type ScenarioProjection,
  type ThreeScenarioForecast,
} from "@/lib/mer/bi";

// ─────────────────────────────────────────────────────────────────────────────
// bi-budgeting admin screens (sprint 2 professionalization).
// Velzon list pattern via the shared CRUD components: KPI/stat cards
// and ApexCharts on real data lead each screen, auto-search
// (debounced, server-side `q`), newest first (budgets by period,
// widgets by layout position), create/edit modal with inline
// validation, delete confirmation, toasts. Status/kind/role keys are
// shown with vi/en labels, never raw. Sections: budgets / scenarios /
// kpis / widgets / forecasts.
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

const BUDGET_STATUS: Record<
  string,
  { color: "secondary" | "success" | "dark"; label: [string, string] }
> = {
  draft: { color: "secondary", label: ["Bản nháp", "Draft"] },
  active: { color: "success", label: ["Đang áp dụng", "Active"] },
  closed: { color: "dark", label: ["Đã đóng", "Closed"] },
};

const KPI_KIND_LABELS: Record<string, [string, string]> = {
  "ledger.balance": ["Số dư sổ cái", "Ledger balance"],
  "sales.total": ["Doanh thu", "Revenue"],
  "sales.orders": ["Số đơn hàng", "Orders"],
  "inventory.lowStockCount": ["SKU dưới ngưỡng tồn", "SKUs below stock threshold"],
};

const WIDGET_TYPE_LABELS: Record<string, [string, string]> = {
  kpi: ["Thẻ KPI", "KPI card"],
  chart: ["Biểu đồ", "Chart"],
  table: ["Bảng", "Table"],
};

const ROLE_LABELS: Record<string, [string, string]> = {
  owner: ["Chủ cửa hàng", "Owner"],
  admin: ["Quản trị viên", "Admin"],
  manager: ["Quản lý", "Manager"],
  cashier: ["Thu ngân", "Cashier"],
  accountant: ["Kế toán", "Accountant"],
};

const BASIS_LABELS: Record<string, [string, string]> = {
  revenue: ["Doanh thu", "Revenue"],
  cost: ["Chi phí", "Cost"],
  adjustment: ["Điều chỉnh riêng", "Adjustment"],
  flat: ["Giữ nguyên", "Flat"],
};

function useLabels() {
  const lang = useLang();
  const t = makeL(lang);
  const pairLabel = (
    map: Record<string, [string, string]>,
    key: string
  ): string => {
    const pair = map[key];
    return pair ? t(pair[0], pair[1]) : key;
  };
  return { lang, t, pairLabel };
}

function StatCards({ cards }: { cards: { label: string; value: string; sub?: string }[] }) {
  return (
    <Row>
      {cards.map(card => (
        <Col key={card.label} xl={3} md={6} className="mb-3">
          <Card className="card-animate mb-0 h-100">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                {card.label}
              </p>
              <h4 className="fs-22 fw-semibold ff-secondary mt-3 mb-2 text-truncate">
                {card.value}
              </h4>
              {card.sub && <p className="text-muted fs-12 mb-0">{card.sub}</p>}
            </CardBody>
          </Card>
        </Col>
      ))}
    </Row>
  );
}

const currentPeriod = (): string => new Date().toISOString().slice(0, 7);

// ── Budgets ─────────────────────────────────────────────────────────────────

function BudgetsView() {
  const orgId = useOrgId(biOrgId);
  const { t } = useLabels();
  const [rows, setRows] = useState<BudgetWithLines[]>([]);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<BudgetWithLines | null>(null);
  const [variance, setVariance] = useState<BudgetVariance | null>(null);
  const [editing, setEditing] = useState<Budget | "new" | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);
  const [addingLine, setAddingLine] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const p = await listBudgets(orgId, 1, 200, q);
      setRows(p.items);
      setError(null);
    } catch (e) {
      setError(errText(e, t("Không tải được ngân sách.", "Could not load budgets.")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (budget: Budget) => {
    setError(null);
    try {
      setSelected(await getBudget(orgId, budget.id));
      setVariance(await getBudgetVariance(orgId, budget.id));
    } catch (e) {
      setError(errText(e, t("Không mở được chi tiết ngân sách.", "Could not open budget detail.")));
    }
  };

  const fields: CrudField[] = [
    { name: "name", label: t("Tên ngân sách", "Budget name"), required: true, col: 6 },
    {
      name: "period",
      label: t("Kỳ (năm-tháng)", "Period (YYYY-MM)"),
      required: true,
      col: 3,
      disabled: editing !== "new",
      pattern: /^\d{4}-(0[1-9]|1[0-2])$/,
      patternMessage: t(
        "Kỳ phải có dạng năm-tháng, ví dụ 2026-12.",
        "Period must be YYYY-MM, e.g. 2026-12."
      ),
      placeholder: "2026-12",
    },
    {
      name: "varianceThresholdPct",
      label: t("Ngưỡng lệch cảnh báo (%)", "Variance alert threshold (%)"),
      type: "number",
      col: 3,
      required: true,
      min: 0,
      max: 100,
    },
    ...(editing !== "new"
      ? [
          {
            name: "status",
            label: t("Trạng thái", "Status"),
            type: "select" as const,
            col: 6,
            options: Object.entries(BUDGET_STATUS).map(([value, s]) => ({
              value,
              label: t(s.label[0], s.label[1]),
            })),
          },
        ]
      : []),
  ];

  const submit = async (values: CrudFormValues) => {
    if (editing === "new") {
      await createBudget(orgId, {
        name: String(values.name),
        period: String(values.period),
        varianceThresholdPct: Number(values.varianceThresholdPct),
      });
      notifySuccess(t("Đã tạo ngân sách (bản nháp).", "Budget created (draft)."));
    } else if (editing) {
      await updateBudget(orgId, editing.id, {
        name: String(values.name),
        status: String(values.status) as Budget["status"],
        varianceThresholdPct: Number(values.varianceThresholdPct),
      });
      notifySuccess(t("Đã cập nhật ngân sách.", "Budget updated."));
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
      <StatCards
        cards={[
          {
            label: t("Ngân sách", "Budgets"),
            value: fmtNum(rows.length),
            sub: t("Mới nhất theo kỳ lên trước", "Newest period first"),
          },
          {
            label: t("Đang áp dụng", "Active"),
            value: fmtNum(rows.filter(b => b.status === "active").length),
          },
          {
            label: t("Bản nháp", "Drafts"),
            value: fmtNum(rows.filter(b => b.status === "draft").length),
          },
          {
            label: t("Tổng hạn mức", "Total planned"),
            value: fmtVnd(
              rows.reduce(
                (sum, b) => sum + b.lines.reduce((s, l) => s + l.amount, 0),
                0
              )
            ),
          },
        ]}
      />
      <CrudDataTable
        title={t("Ngân sách", "Budgets")}
        rows={pageRows}
        rowKey={b => b.id}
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
        searchPlaceholder={t("Tìm theo tên / kỳ ngân sách…", "Search by name / period…")}
        onAdd={() => setEditing("new")}
        addLabel={t("Thêm ngân sách", "Add budget")}
        emptyTitle={t("Chưa có ngân sách", "No budgets yet")}
        emptyHint={t(
          "Tạo ngân sách theo kỳ để so sánh kế hoạch với thực tế từ sổ cái.",
          "Create a period budget to compare plan vs ledger actuals."
        )}
        selectedKey={selected?.id ?? null}
        columns={[
          { key: "name", header: t("Ngân sách", "Budget"), render: b => <span className="fw-medium">{b.name}</span> },
          { key: "period", header: t("Kỳ", "Period"), render: b => b.period },
          {
            key: "version",
            header: t("Phiên bản", "Version"),
            render: b => `${t("Bản", "v")}${fmtNum(b.version)}`,
          },
          {
            key: "total",
            header: t("Tổng hạn mức", "Planned total"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtVnd(b.lines.reduce((s, l) => s + l.amount, 0)),
          },
          {
            key: "threshold",
            header: t("Ngưỡng lệch", "Threshold"),
            render: b => `${fmtNum(b.varianceThresholdPct)}%`,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: b => {
              const st = BUDGET_STATUS[b.status];
              return st ? (
                <StatusBadge color={st.color}>{t(st.label[0], st.label[1])}</StatusBadge>
              ) : (
                b.status
              );
            },
          },
          {
            key: "actions",
            header: "",
            render: b => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Chi tiết & độ lệch", "Detail & variance"),
                    icon: "ri-bar-chart-2-line",
                    onClick: () => void open(b),
                  },
                  { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(b) },
                  ...(b.status === "draft"
                    ? [
                        {
                          label: t("Kích hoạt", "Activate"),
                          icon: "ri-check-line",
                          onClick: () =>
                            void (async () => {
                              try {
                                await updateBudget(orgId, b.id, { status: "active" });
                                notifySuccess(t("Đã kích hoạt ngân sách.", "Budget activated."));
                                await load();
                              } catch (e) {
                                notifyError(e, t("Không kích hoạt được ngân sách.", "Could not activate the budget."));
                              }
                            })(),
                        },
                      ]
                    : []),
                  { label: t("Xoá", "Delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(b) },
                ]}
              />
            ),
          },
        ]}
      />
      {selected && (
        <Card className="mt-3">
          <CardHeader className="align-items-center d-flex">
            <h4 className="card-title mb-0 flex-grow-1">
              {selected.name} — {t("dòng ngân sách & độ lệch", "lines & variance")} (
              {selected.period})
            </h4>
            <div className="flex-shrink-0 d-flex gap-1">
              {selected.status !== "closed" && (
                <Button size="sm" color="primary" onClick={() => setAddingLine(true)}>
                  <i className="ri-add-line align-bottom me-1"></i>
                  {t("Thêm dòng", "Add line")}
                </Button>
              )}
              <Button
                size="sm"
                color="light"
                onClick={() => {
                  setSelected(null);
                  setVariance(null);
                }}
              >
                {t("Đóng", "Close")}
              </Button>
            </div>
          </CardHeader>
          <CardBody>
            {variance && variance.lines.length > 0 && (
              <BudgetVarianceChart
                variance={variance}
                budgetLabel={t("Ngân sách", "Budget")}
                actualLabel={t("Thực tế", "Actual")}
              />
            )}
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead className="table-light text-muted">
                  <tr>
                    <th>{t("Tài khoản", "Account")}</th>
                    <th>{t("Nhóm", "Category")}</th>
                    <th className="text-end">{t("Ngân sách", "Budget")}</th>
                    <th className="text-end">{t("Thực tế", "Actual")}</th>
                    <th className="text-end">{t("Lệch", "Variance")}</th>
                    <th>{t("Ngưỡng", "Threshold")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(variance?.lines ?? []).map(l => (
                    <tr key={l.accountCode}>
                      <td className="fw-medium">{l.accountCode}</td>
                      <td>{l.category ?? "—"}</td>
                      <td className="text-end">{fmtVnd(l.budgetAmount)}</td>
                      <td className="text-end">{fmtVnd(l.actualAmount)}</td>
                      <td className={`text-end ${l.variance < 0 ? "text-danger" : ""}`}>
                        {fmtVnd(l.variance)}
                        {l.variancePct !== null ? ` (${l.variancePct}%)` : ""}
                      </td>
                      <td>
                        {l.breached ? (
                          <StatusBadge color="danger">{t("Vượt ngưỡng", "Breached")}</StatusBadge>
                        ) : (
                          <StatusBadge color="success">{t("Trong ngưỡng", "Within")}</StatusBadge>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(variance?.lines ?? []).length === 0 &&
                    selected.lines.map(l => (
                      <tr key={l.id}>
                        <td className="fw-medium">{l.accountCode}</td>
                        <td>{l.category ?? "—"}</td>
                        <td className="text-end">{fmtVnd(l.amount)}</td>
                        <td className="text-end">—</td>
                        <td className="text-end">—</td>
                        <td>—</td>
                      </tr>
                    ))}
                  {selected.lines.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        {t(
                          "Chưa có dòng ngân sách nào. Thêm dòng theo tài khoản để theo dõi độ lệch.",
                          "No budget lines yet. Add lines by account to track variance."
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
            {variance && (
              <p className="text-muted fs-13 mt-3 mb-0">
                {t("Tổng ngân sách", "Total budget")} {fmtVnd(variance.totalBudget)} ·{" "}
                {t("thực tế", "actual")} {fmtVnd(variance.totalActual)} ·{" "}
                {t("lệch", "variance")} {fmtVnd(variance.totalVariance)} ·{" "}
                {t("đánh giá lúc", "evaluated")} {fmtTime(variance.evaluatedAt)}.{" "}
                {t(
                  "Thực tế đọc trực tiếp từ sổ cái kế toán.",
                  "Actuals are read live from the accounting ledger."
                )}
              </p>
            )}
          </CardBody>
        </Card>
      )}
      <CrudFormModal
        isOpen={editing !== null}
        title={
          editing === "new"
            ? t("Thêm ngân sách", "Add budget")
            : t("Chỉnh sửa ngân sách", "Edit budget")
        }
        fields={fields}
        initialValues={
          editing && editing !== "new"
            ? {
                name: editing.name,
                period: editing.period,
                varianceThresholdPct: String(editing.varianceThresholdPct),
                status: editing.status,
              }
            : {
                name: "",
                period: currentPeriod(),
                varianceThresholdPct: "10",
                status: "draft",
              }
        }
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
      <CrudFormModal
        isOpen={addingLine}
        title={t("Thêm dòng ngân sách", "Add budget line")}
        fields={[
          {
            name: "accountCode",
            label: t("Mã tài khoản", "Account code"),
            required: true,
            col: 4,
            pattern: /^[0-9][0-9A-Za-z.-]*$/,
            patternMessage: t(
              "Mã tài khoản bắt đầu bằng số, ví dụ 511 hoặc 642.",
              "Account code starts with a digit, e.g. 511 or 642."
            ),
            placeholder: "511",
          },
          {
            name: "amount",
            label: t("Số tiền (đ)", "Amount (VND)"),
            type: "number",
            required: true,
            min: 0,
            col: 4,
          },
          { name: "category", label: t("Nhóm (tuỳ chọn)", "Category (optional)"), col: 4 },
          { name: "note", label: t("Ghi chú", "Note"), type: "textarea", col: 12 },
        ]}
        initialValues={{ accountCode: "", amount: "", category: "", note: "" }}
        submitLabel={t("Thêm dòng", "Add line")}
        onClose={() => setAddingLine(false)}
        onSubmit={async values => {
          if (!selected) return;
          await addBudgetLine(orgId, selected.id, {
            accountCode: String(values.accountCode),
            amount: Number(values.amount),
            category: String(values.category || "") || undefined,
            note: String(values.note || "") || undefined,
          });
          notifySuccess(t("Đã thêm dòng ngân sách.", "Budget line added."));
          await open(selected);
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("Xoá ngân sách?", "Delete budget?")}
        message={
          deleting
            ? t(
                `Ngân sách “${deleting.name}” (${deleting.period}) và các dòng của nó sẽ bị xoá.`,
                `“${deleting.name}” (${deleting.period}) and its lines will be deleted.`
              )
            : ""
        }
        confirmLabel={t("Xoá", "Delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteBudget(orgId, deleting.id);
          if (selected?.id === deleting.id) {
            setSelected(null);
            setVariance(null);
          }
          notifySuccess(t("Đã xoá ngân sách.", "Budget deleted."));
          await load();
        }}
      />
    </React.Fragment>
  );
}

// ── Scenarios ───────────────────────────────────────────────────────────────

function ScenariosView() {
  const orgId = useOrgId(biOrgId);
  const { t, pairLabel } = useLabels();
  const [rows, setRows] = useState<Scenario[]>([]);
  const [budgets, setBudgets] = useState<BudgetWithLines[]>([]);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projection, setProjection] = useState<ScenarioProjection | null>(null);
  const [editing, setEditing] = useState<Scenario | "new" | null>(null);
  const [deleting, setDeleting] = useState<Scenario | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const p = await listScenarios(orgId, 1, 200, q);
      setRows(p.items);
      setError(null);
    } catch (e) {
      setError(errText(e, t("Không tải được kịch bản.", "Could not load scenarios.")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, q]);

  useEffect(() => {
    void load();
    if (orgId) {
      listBudgets(orgId, 1, 100)
        .then(p => setBudgets(p.items))
        .catch(() => undefined);
    }
  }, [load, orgId]);

  const budgetName = (id: string): string => {
    const b = budgets.find(x => x.id === id);
    return b ? `${b.name} (${b.period})` : t("Ngân sách gốc", "Base budget");
  };

  const growthField = (name: string, label: string): CrudField => ({
    name,
    label,
    type: "number",
    required: true,
    col: 4,
    min: -99,
    max: 1000,
  });

  const fields: CrudField[] = [
    {
      name: "budgetId",
      label: t("Ngân sách gốc", "Base budget"),
      type: "select",
      required: true,
      col: 6,
      disabled: editing !== "new",
      options: budgets.map(b => ({
        value: b.id,
        label: `${b.name} (${b.period})`,
      })),
    },
    { name: "name", label: t("Tên kịch bản", "Scenario name"), required: true, col: 6 },
    growthField("revenueGrowthPct", t("Tăng trưởng doanh thu (%)", "Revenue growth (%)")),
    growthField("costGrowthPct", t("Tăng trưởng chi phí (%)", "Cost growth (%)")),
  ];

  const submit = async (values: CrudFormValues) => {
    const body = {
      name: String(values.name),
      revenueGrowthPct: Number(values.revenueGrowthPct),
      costGrowthPct: Number(values.costGrowthPct),
    };
    if (editing === "new") {
      await createScenario(orgId, {
        ...body,
        budgetId: String(values.budgetId),
        accountAdjustments: [],
      });
      notifySuccess(t("Đã tạo kịch bản.", "Scenario created."));
    } else if (editing) {
      await updateScenario(orgId, editing.id, body);
      notifySuccess(t("Đã cập nhật kịch bản.", "Scenario updated."));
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
        title={t("Kịch bản dự phóng", "What-if scenarios")}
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
        searchPlaceholder={t("Tìm theo tên kịch bản…", "Search by scenario name…")}
        onAdd={() => setEditing("new")}
        addLabel={t("Thêm kịch bản", "Add scenario")}
        emptyTitle={t("Chưa có kịch bản", "No scenarios yet")}
        emptyHint={t(
          "Tạo kịch bản từ một ngân sách gốc để dự phóng doanh thu và chi phí.",
          "Create a scenario from a base budget to project revenue and costs."
        )}
        columns={[
          {
            key: "name",
            header: t("Kịch bản", "Scenario"),
            render: s => (
              <div>
                <div className="fw-medium">{s.name}</div>
                <div className="text-muted fs-12">{budgetName(s.budgetId)}</div>
              </div>
            ),
          },
          {
            key: "revenue",
            header: t("Doanh thu", "Revenue"),
            render: s => `${s.revenueGrowthPct >= 0 ? "+" : ""}${fmtNum(s.revenueGrowthPct)}%`,
          },
          {
            key: "cost",
            header: t("Chi phí", "Cost"),
            render: s => `${s.costGrowthPct >= 0 ? "+" : ""}${fmtNum(s.costGrowthPct)}%`,
          },
          {
            key: "adjustments",
            header: t("Điều chỉnh tài khoản", "Account adjustments"),
            render: s => fmtNum(s.accountAdjustments.length),
          },
          {
            key: "actions",
            header: "",
            render: s => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Dự phóng", "Project"),
                    icon: "ri-line-chart-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          setProjection(await projectScenario(orgId, s.id));
                        } catch (e) {
                          notifyError(e, t("Không dự phóng được kịch bản.", "Could not project the scenario."));
                        }
                      })(),
                  },
                  { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(s) },
                  { label: t("Xoá", "Delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(s) },
                ]}
              />
            ),
          },
        ]}
      />
      {projection && (
        <Card className="mt-3">
          <CardHeader className="align-items-center d-flex">
            <h4 className="card-title mb-0 flex-grow-1">
              {t("Kết quả dự phóng", "Projection")} — {t("kỳ", "period")}{" "}
              {projection.period}
            </h4>
            <Button size="sm" color="light" onClick={() => setProjection(null)}>
              {t("Đóng", "Close")}
            </Button>
          </CardHeader>
          <CardBody>
            <div className="table-responsive">
              <Table hover className="align-middle mb-2">
                <thead className="table-light text-muted">
                  <tr>
                    <th>{t("Tài khoản", "Account")}</th>
                    <th>{t("Cơ sở", "Basis")}</th>
                    <th className="text-end">{t("Gốc", "Base")}</th>
                    <th className="text-end">{t("Dự phóng", "Projected")}</th>
                    <th className="text-end">{t("% áp dụng", "Applied %")}</th>
                  </tr>
                </thead>
                <tbody>
                  {projection.lines.map(l => (
                    <tr key={l.accountCode}>
                      <td className="fw-medium">
                        {l.category ? `${l.category} (${l.accountCode})` : l.accountCode}
                      </td>
                      <td>{pairLabel(BASIS_LABELS, l.basis)}</td>
                      <td className="text-end">{fmtVnd(l.baseAmount)}</td>
                      <td className="text-end fw-medium">{fmtVnd(l.projectedAmount)}</td>
                      <td className="text-end">
                        {l.appliedPct >= 0 ? "+" : ""}
                        {fmtNum(l.appliedPct)}%
                      </td>
                    </tr>
                  ))}
                  {projection.lines.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-3">
                        {t("Ngân sách gốc chưa có dòng nào.", "The base budget has no lines.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
            <p className="fs-13 mb-0">
              {t("Tổng gốc", "Base total")} {fmtVnd(projection.totalBase)} →{" "}
              {t("dự phóng", "projected")} {fmtVnd(projection.totalProjected)}.
            </p>
          </CardBody>
        </Card>
      )}
      <CrudFormModal
        isOpen={editing !== null}
        title={
          editing === "new"
            ? t("Thêm kịch bản dự phóng", "Add scenario")
            : t("Chỉnh sửa kịch bản", "Edit scenario")
        }
        fields={fields}
        initialValues={
          editing && editing !== "new"
            ? {
                budgetId: editing.budgetId,
                name: editing.name,
                revenueGrowthPct: String(editing.revenueGrowthPct),
                costGrowthPct: String(editing.costGrowthPct),
              }
            : {
                budgetId: budgets[0]?.id ?? "",
                name: "",
                revenueGrowthPct: "5",
                costGrowthPct: "3",
              }
        }
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("Xoá kịch bản?", "Delete scenario?")}
        message={
          deleting
            ? t(`Kịch bản “${deleting.name}” sẽ bị xoá.`, `“${deleting.name}” will be deleted.`)
            : ""
        }
        confirmLabel={t("Xoá", "Delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteScenario(orgId, deleting.id);
          notifySuccess(t("Đã xoá kịch bản.", "Scenario deleted."));
          await load();
        }}
      />
    </React.Fragment>
  );
}

// ── KPI dictionary ──────────────────────────────────────────────────────────

function KpisView() {
  const orgId = useOrgId(biOrgId);
  const { t, pairLabel } = useLabels();
  const [rows, setRows] = useState<KpiDefinition[]>([]);
  const [values, setValues] = useState<Record<string, KpiValue>>({});
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<KpiDefinition | "new" | null>(null);
  const [deleting, setDeleting] = useState<KpiDefinition | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const p = await listKpis(orgId, 1, 200, q);
      setRows(p.items);
      setError(null);
      const loaded: Record<string, KpiValue> = {};
      await Promise.all(
        p.items.slice(0, 24).map(async def => {
          try {
            loaded[def.key] = await getKpiValue(orgId, def.key);
          } catch {
            // A KPI whose source is unavailable shows as not computed.
          }
        })
      );
      setValues(loaded);
    } catch (e) {
      setError(errText(e, t("Không tải được KPI.", "Could not load KPIs.")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const fmtKpi = (def: KpiDefinition, value: number): string =>
    def.unit === "VND" ? fmtVnd(value) : fmtNum(value);

  const fields: CrudField[] = [
    {
      name: "key",
      label: t("Mã KPI", "KPI code"),
      required: true,
      col: 4,
      disabled: editing !== "new",
      pattern: /^[a-z0-9][a-z0-9-]*$/,
      patternMessage: t(
        "Mã KPI chỉ gồm chữ thường, số và dấu gạch ngang.",
        "KPI code is a lowercase slug (letters, digits, hyphens)."
      ),
      placeholder: "doanh-thu-thang",
    },
    { name: "name", label: t("Tên KPI", "KPI name"), required: true, col: 8 },
    {
      name: "kind",
      label: t("Chỉ số nguồn", "Source metric"),
      type: "select",
      col: 5,
      options: KPI_KINDS.map(k => ({
        value: k,
        label: pairLabel(KPI_KIND_LABELS, k),
      })),
    },
    {
      name: "accountCode",
      label: t("Tài khoản sổ cái (khi nguồn là số dư sổ cái)", "Ledger account (for ledger balance)"),
      col: 4,
      validate: (value, values) =>
        values.kind === "ledger.balance" && !value
          ? t("KPI số dư sổ cái cần mã tài khoản.", "Ledger-balance KPIs require an account code.")
          : null,
    },
    {
      name: "target",
      label: t("Mục tiêu kỳ", "Period target"),
      type: "number",
      col: 3,
      min: 0,
    },
  ];

  const submit = async (values: CrudFormValues) => {
    const kind = String(values.kind) as KpiKind;
    const body = {
      name: String(values.name),
      kind,
      accountCode: String(values.accountCode || "") || undefined,
      unit: (kind === "ledger.balance" || kind === "sales.total"
        ? "VND"
        : "count") as "VND" | "count",
      target: values.target === "" ? undefined : Number(values.target),
    };
    if (editing === "new") {
      await createKpi(orgId, { ...body, key: String(values.key) });
      notifySuccess(t("Đã tạo định nghĩa KPI.", "KPI definition created."));
    } else if (editing) {
      await updateKpi(orgId, editing.key, body);
      notifySuccess(t("Đã cập nhật định nghĩa KPI.", "KPI definition updated."));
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
      <Row>
        {rows.slice(0, 4).map(def => {
          const v = values[def.key];
          return (
            <Col key={def.id} xl={3} md={6} className="mb-3">
              <Card className="card-animate mb-0 h-100">
                <CardBody>
                  <p className="text-uppercase fw-medium text-muted text-truncate mb-0">
                    {def.name}
                  </p>
                  <h4 className="fs-22 fw-semibold ff-secondary mt-3 mb-2 text-truncate">
                    {v ? fmtKpi(def, v.value) : "—"}
                  </h4>
                  <p className="text-muted fs-12 mb-0">
                    {v
                      ? `${t("Kỳ", "Period")} ${v.period}${
                          v.deltaPct !== null
                            ? ` · ${v.deltaPct >= 0 ? "▲" : "▼"} ${Math.abs(v.deltaPct)}% ${t("so kỳ trước", "vs previous")}`
                            : ""
                        }`
                      : t("Chưa tính được giá trị kỳ này.", "Value not computed yet.")}
                  </p>
                </CardBody>
              </Card>
            </Col>
          );
        })}
      </Row>
      <CrudDataTable
        title={t("Từ điển KPI", "KPI dictionary")}
        rows={pageRows}
        rowKey={d => d.id}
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
        searchPlaceholder={t("Tìm theo tên / mã KPI…", "Search by KPI name / code…")}
        onAdd={() => setEditing("new")}
        addLabel={t("Thêm KPI", "Add KPI")}
        emptyTitle={t("Chưa có KPI", "No KPIs yet")}
        emptyHint={t(
          "Định nghĩa KPI để theo dõi doanh thu, đơn hàng, tồn kho và số dư sổ cái theo kỳ.",
          "Define KPIs to track revenue, orders, stock and ledger balance per period."
        )}
        columns={[
          {
            key: "name",
            header: "KPI",
            render: d => (
              <div>
                <div className="fw-medium">{d.name}</div>
                <div className="text-muted fs-12">
                  {pairLabel(KPI_KIND_LABELS, d.kind)}
                  {d.accountCode ? ` · ${t("TK", "Acct")} ${d.accountCode}` : ""}
                </div>
              </div>
            ),
          },
          {
            key: "value",
            header: t("Giá trị kỳ này", "Current value"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: d => {
              const v = values[d.key];
              return v ? fmtKpi(d, v.value) : "—";
            },
          },
          {
            key: "delta",
            header: t("So kỳ trước", "Vs previous"),
            render: d => {
              const v = values[d.key];
              if (!v || v.deltaPct === null) return "—";
              return (
                <span className={v.deltaPct >= 0 ? "text-success" : "text-danger"}>
                  {v.deltaPct >= 0 ? "▲" : "▼"} {Math.abs(v.deltaPct)}%
                </span>
              );
            },
          },
          {
            key: "target",
            header: t("Mục tiêu", "Target"),
            headerClassName: "text-end",
            className: "text-end",
            render: d => (d.target === undefined ? "—" : fmtKpi(d, d.target)),
          },
          {
            key: "quality",
            header: t("Chất lượng dữ liệu", "Data quality"),
            render: d => {
              const v = values[d.key];
              if (!v) return "—";
              const ok = v.quality.sources.every(s => s.status === "ok");
              return (
                <span>
                  <StatusBadge color={ok ? "success" : "warning"}>
                    {t("Phủ", "Coverage")} {fmtNum(v.quality.coveragePct)}%
                  </StatusBadge>
                  {v.quality.reconciliation && (
                    <span className="text-muted fs-12">
                      {" "}
                      ·{" "}
                      {v.quality.reconciliation.reconciled
                        ? t("đối chiếu khớp", "reconciled")
                        : t("đối chiếu lệch", "not reconciled")}
                    </span>
                  )}
                </span>
              );
            },
          },
          {
            key: "actions",
            header: "",
            render: d => (
              <CrudRowActions
                actions={[
                  { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(d) },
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
            ? t("Thêm định nghĩa KPI", "Add KPI definition")
            : t("Chỉnh sửa định nghĩa KPI", "Edit KPI definition")
        }
        fields={fields}
        initialValues={
          editing && editing !== "new"
            ? {
                key: editing.key,
                name: editing.name,
                kind: editing.kind,
                accountCode: editing.accountCode ?? "",
                target: editing.target === undefined ? "" : String(editing.target),
              }
            : { key: "", name: "", kind: "sales.total", accountCode: "", target: "" }
        }
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("Xoá KPI?", "Delete KPI?")}
        message={
          deleting
            ? t(`KPI “${deleting.name}” sẽ bị xoá khỏi từ điển.`, `“${deleting.name}” will be removed from the dictionary.`)
            : ""
        }
        confirmLabel={t("Xoá", "Delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteKpi(orgId, deleting.key);
          notifySuccess(t("Đã xoá KPI.", "KPI deleted."));
          await load();
        }}
      />
    </React.Fragment>
  );
}

// ── Dashboard widgets ───────────────────────────────────────────────────────

function WidgetsView() {
  const orgId = useOrgId(biOrgId);
  const { t, pairLabel } = useLabels();
  const [rows, setRows] = useState<DashboardWidget[]>([]);
  const [kpis, setKpis] = useState<KpiDefinition[]>([]);
  const [pageNum, setPageNum] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<DashboardWidget | "new" | null>(null);
  const [deleting, setDeleting] = useState<DashboardWidget | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const p = await listWidgets(orgId, { q: q.trim() || undefined }, 1, 200);
      setRows(p.items);
      setError(null);
    } catch (e) {
      setError(errText(e, t("Không tải được widget.", "Could not load widgets.")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, q]);

  useEffect(() => {
    void load();
    if (orgId) {
      listKpis(orgId, 1, 100)
        .then(p => setKpis(p.items))
        .catch(() => undefined);
    }
  }, [load, orgId]);

  const kpiName = (key?: string): string =>
    kpis.find(k => k.key === key)?.name ?? "—";

  const fields: CrudField[] = [
    { name: "title", label: t("Tiêu đề widget", "Widget title"), required: true, col: 6 },
    {
      name: "role",
      label: t("Vai trò xem", "Visible to role"),
      type: "select",
      col: 3,
      disabled: editing !== "new",
      options: Object.entries(ROLE_LABELS).map(([value, pair]) => ({
        value,
        label: t(pair[0], pair[1]),
      })),
    },
    {
      name: "type",
      label: t("Loại widget", "Widget type"),
      type: "select",
      col: 3,
      disabled: editing !== "new",
      options: Object.entries(WIDGET_TYPE_LABELS).map(([value, pair]) => ({
        value,
        label: t(pair[0], pair[1]),
      })),
    },
    {
      name: "kpiKey",
      label: t("KPI liên kết", "Linked KPI"),
      type: "select",
      col: 6,
      options: [
        { value: "", label: t("— Không liên kết —", "— None —") },
        ...kpis.map(k => ({ value: k.key, label: k.name })),
      ],
    },
    {
      name: "position",
      label: t("Vị trí hiển thị", "Display position"),
      type: "number",
      required: true,
      min: 0,
      col: 3,
    },
  ];

  const submit = async (values: CrudFormValues) => {
    if (editing === "new") {
      await createWidget(orgId, {
        role: String(values.role),
        type: String(values.type) as DashboardWidget["type"],
        title: String(values.title),
        kpiKey: String(values.kpiKey || "") || undefined,
        position: Number(values.position),
      });
      notifySuccess(t("Đã thêm widget.", "Widget added."));
    } else if (editing) {
      await updateWidget(orgId, editing.id, {
        title: String(values.title),
        kpiKey: String(values.kpiKey || "") || undefined,
        position: Number(values.position),
      });
      notifySuccess(t("Đã cập nhật widget.", "Widget updated."));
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
        title={t("Widget bảng điều khiển theo vai trò", "Dashboard widgets by role")}
        rows={pageRows}
        rowKey={w => w.id}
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
        searchPlaceholder={t("Tìm theo tiêu đề / vai trò…", "Search by title / role…")}
        onAdd={() => setEditing("new")}
        addLabel={t("Thêm widget", "Add widget")}
        emptyTitle={t("Chưa có widget", "No widgets yet")}
        columns={[
          {
            key: "position",
            header: t("Vị trí", "Position"),
            render: w => fmtNum(w.position),
          },
          { key: "title", header: t("Tiêu đề", "Title"), render: w => <span className="fw-medium">{w.title}</span> },
          { key: "role", header: t("Vai trò", "Role"), render: w => pairLabel(ROLE_LABELS, w.role) },
          { key: "type", header: t("Loại", "Type"), render: w => pairLabel(WIDGET_TYPE_LABELS, w.type) },
          { key: "kpi", header: "KPI", render: w => kpiName(w.kpiKey) },
          {
            key: "actions",
            header: "",
            render: w => (
              <CrudRowActions
                actions={[
                  { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(w) },
                  {
                    label: t("Lên 1 vị trí", "Move up"),
                    icon: "ri-arrow-up-line",
                    disabled: w.position <= 0,
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateWidget(orgId, w.id, {
                            position: Math.max(0, w.position - 1),
                          });
                          await load();
                        } catch (e) {
                          notifyError(e, t("Không cập nhật được widget.", "Could not update the widget."));
                        }
                      })(),
                  },
                  {
                    label: t("Xuống 1 vị trí", "Move down"),
                    icon: "ri-arrow-down-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateWidget(orgId, w.id, {
                            position: w.position + 1,
                          });
                          await load();
                        } catch (e) {
                          notifyError(e, t("Không cập nhật được widget.", "Could not update the widget."));
                        }
                      })(),
                  },
                  { label: t("Xoá", "Delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(w) },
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
            ? t("Thêm widget", "Add widget")
            : t("Chỉnh sửa widget", "Edit widget")
        }
        fields={fields}
        initialValues={
          editing && editing !== "new"
            ? {
                title: editing.title,
                role: editing.role,
                type: editing.type,
                kpiKey: editing.kpiKey ?? "",
                position: String(editing.position),
              }
            : { title: "", role: "owner", type: "kpi", kpiKey: "", position: "1" }
        }
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("Xoá widget?", "Delete widget?")}
        message={
          deleting
            ? t(`Widget “${deleting.title}” sẽ bị gỡ khỏi bảng điều khiển.`, `“${deleting.title}” will be removed from the dashboard.`)
            : ""
        }
        confirmLabel={t("Xoá", "Delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteWidget(orgId, deleting.id);
          notifySuccess(t("Đã xoá widget.", "Widget deleted."));
          await load();
        }}
      />
    </React.Fragment>
  );
}

// ── Three-scenario forecast ─────────────────────────────────────────────────

function ForecastsView() {
  const orgId = useOrgId(biOrgId);
  const { t } = useLabels();
  const [budgets, setBudgets] = useState<BudgetWithLines[]>([]);
  const [budgetId, setBudgetId] = useState("");
  const [months, setMonths] = useState("6");
  const [openingCash, setOpeningCash] = useState("0");
  const [monthsError, setMonthsError] = useState<string | null>(null);
  const [cashError, setCashError] = useState<string | null>(null);
  const [forecast, setForecast] = useState<ThreeScenarioForecast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    listBudgets(orgId, 1, 100)
      .then(p => {
        setBudgets(p.items);
        if (p.items[0]) setBudgetId(prev => prev || p.items[0]!.id);
      })
      .catch(e =>
        setError(errText(e, t("Không tải được ngân sách.", "Could not load budgets.")))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const scenarioLabels: Record<string, string> = {
    pessimistic: t("Bi quan", "Pessimistic"),
    base: t("Cơ sở", "Base"),
    optimistic: t("Lạc quan", "Optimistic"),
  };

  const run = async () => {
    if (monthsError || cashError || !budgetId) return;
    setBusy(true);
    setError(null);
    try {
      setForecast(
        await runThreeScenarioForecast(orgId, {
          budgetId,
          months: Number(months),
          openingCash: Number(openingCash) || 0,
        })
      );
    } catch (e) {
      setError(errText(e, t("Không chạy được dự báo.", "Could not run the forecast.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card className="mb-3">
        <CardBody>
          <h5 className="card-title mb-3">
            {t("Dự báo 3 kịch bản doanh thu & dòng tiền", "Three-scenario revenue & cash-flow forecast")}
          </h5>
          <Row>
            <Col md={5}>
              <FormGroup>
                <Label>{t("Ngân sách gốc", "Base budget")}</Label>
                <Input
                  type="select"
                  value={budgetId}
                  onChange={e => setBudgetId(e.target.value)}
                >
                  {budgets.length === 0 && (
                    <option value="">{t("Chưa có ngân sách", "No budgets")}</option>
                  )}
                  {budgets.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.period})
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("Số tháng dự báo", "Months")}</Label>
                <Input
                  type="number"
                  value={months}
                  invalid={!!monthsError}
                  onChange={e => {
                    const v = e.target.value;
                    setMonths(v);
                    const n = Number(v);
                    setMonthsError(
                      !Number.isInteger(n) || n < 1 || n > 24
                        ? t("Số tháng phải từ 1 đến 24.", "Months must be 1–24.")
                        : null
                    );
                  }}
                />
                {monthsError && (
                  <div className="invalid-feedback d-block">{monthsError}</div>
                )}
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>{t("Tiền mặt đầu kỳ (đ)", "Opening cash (VND)")}</Label>
                <Input
                  type="number"
                  value={openingCash}
                  invalid={!!cashError}
                  onChange={e => {
                    const v = e.target.value;
                    setOpeningCash(v);
                    setCashError(
                      v !== "" && Number.isNaN(Number(v))
                        ? t("Tiền mặt đầu kỳ phải là một số.", "Opening cash must be a number.")
                        : null
                    );
                  }}
                />
                {cashError && (
                  <div className="invalid-feedback d-block">{cashError}</div>
                )}
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end pb-3">
              <Button
                color="primary"
                disabled={busy || !budgetId || !!monthsError || !!cashError}
                onClick={() => void run()}
              >
                {busy ? <Spinner size="sm" /> : t("Chạy dự báo", "Run forecast")}
              </Button>
            </Col>
          </Row>
          <p className="text-muted fs-13 mb-0">
            {t(
              "Dự báo dựa trên dòng doanh thu và chi phí của ngân sách gốc; ba kịch bản bi quan, cơ sở và lạc quan dùng giả định tăng trưởng mặc định của hệ thống.",
              "Forecast from the base budget's revenue and cost lines; pessimistic, base and optimistic scenarios use the system's default growth assumptions."
            )}
          </p>
        </CardBody>
      </Card>
      {forecast && (
        <React.Fragment>
          <StatCards
            cards={[
              {
                label: t("Doanh thu gốc / kỳ", "Base revenue / period"),
                value: fmtVnd(forecast.baseRevenue),
                sub: `${t("Kỳ gốc", "Base period")} ${forecast.basePeriod}`,
              },
              {
                label: t("Chi phí gốc / kỳ", "Base cost / period"),
                value: fmtVnd(forecast.baseCost),
              },
              ...forecast.scenarios.slice(1, 2).map(s => ({
                label: t("Tiền cuối kỳ (cơ sở)", "Ending cash (base)"),
                value: fmtVnd(s.endingCash),
                sub: `${t("Thấp nhất", "Minimum")} ${fmtVnd(s.minimumCash)}`,
              })),
              ...forecast.scenarios.slice(2, 3).map(s => ({
                label: t("Tiền cuối kỳ (lạc quan)", "Ending cash (optimistic)"),
                value: fmtVnd(s.endingCash),
                sub: `${t("Thấp nhất", "Minimum")} ${fmtVnd(s.minimumCash)}`,
              })),
            ]}
          />
          <Card className="mb-3">
            <CardHeader className="align-items-center d-flex">
              <h4 className="card-title mb-0 flex-grow-1">
                {t("Tiền tích lũy theo kịch bản", "Cumulative cash by scenario")}
              </h4>
            </CardHeader>
            <CardBody>
              <ForecastChart forecast={forecast} labels={scenarioLabels} />
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <div className="table-responsive">
                <Table hover className="align-middle mb-0">
                  <thead className="table-light text-muted">
                    <tr>
                      <th>{t("Kịch bản", "Scenario")}</th>
                      <th>{t("Giả định", "Assumptions")}</th>
                      <th className="text-end">{t("Tổng doanh thu", "Total revenue")}</th>
                      <th className="text-end">{t("Tổng chi phí", "Total cost")}</th>
                      <th className="text-end">{t("Tiền cuối kỳ", "Ending cash")}</th>
                      <th className="text-end">{t("Tiền thấp nhất", "Minimum cash")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forecast.scenarios.map(s => (
                      <tr key={s.name}>
                        <td className="fw-medium">{scenarioLabels[s.name] ?? s.name}</td>
                        <td className="fs-13">
                          {t("Doanh thu", "Revenue")}{" "}
                          {s.assumptions.revenueGrowthPct >= 0 ? "+" : ""}
                          {fmtNum(s.assumptions.revenueGrowthPct)}% ·{" "}
                          {t("chi phí", "cost")}{" "}
                          {s.assumptions.costGrowthPct >= 0 ? "+" : ""}
                          {fmtNum(s.assumptions.costGrowthPct)}%
                        </td>
                        <td className="text-end">{fmtVnd(s.totalRevenue)}</td>
                        <td className="text-end">{fmtVnd(s.totalCost)}</td>
                        <td className="text-end fw-medium">{fmtVnd(s.endingCash)}</td>
                        <td className="text-end">{fmtVnd(s.minimumCash)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </CardBody>
          </Card>
        </React.Fragment>
      )}
    </React.Fragment>
  );
}

const BiSection = ({ section }: { section: string }) => {
  const { t } = useLabels();
  const titles: Record<string, string> = {
    budgets: t("Ngân sách & độ lệch", "Budgets & variance"),
    scenarios: t("Kịch bản dự phóng", "What-if scenarios"),
    kpis: "KPI",
    widgets: t("Widget bảng điều khiển", "Dashboard widgets"),
    forecasts: t("Dự báo", "Forecasts"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("BI & Ngân sách", "BI & Budgeting")}
          pageTitle={t("BI & Ngân sách", "BI & Budgeting")}
        />
        <CrudToastContainer />
        {section === "budgets" && <BudgetsView />}
        {section === "scenarios" && <ScenariosView />}
        {section === "kpis" && <KpisView />}
        {section === "widgets" && <WidgetsView />}
        {section === "forecasts" && <ForecastsView />}
        {!titles[section] && (
          <Alert color="warning">
            {t("Mục này chưa có màn hình.", "This section has no screen yet.")}
          </Alert>
        )}
      </div>
    </div>
  );
};

export default BiSection;
