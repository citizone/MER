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
import { useTranslation } from "react-i18next";
import {
  ErrorNotice,
  PanelErrorNotice,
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
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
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
import { enumLabel, localizeSystemName } from "@/lib/mer/systemLabels";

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
  { color: "secondary" | "success" | "dark"; label: string }
> = {
  draft: { color: "secondary", label: "mer.bi.draft" },
  active: { color: "success", label: "mer.bi.active" },
  closed: { color: "dark", label: "mer.bi.closed" },
};

const KPI_KIND_LABELS: Record<string, string> = {
  "ledger.balance": "mer.bi.ledgerBalance",
  "sales.total": "mer.bi.revenue",
  "sales.orders": "mer.bi.orders",
  "inventory.lowStockCount": "mer.bi.skusBelowStockThreshold",
};

const WIDGET_TYPE_LABELS: Record<string, string> = {
  kpi: "mer.bi.kpiCard",
  chart: "mer.bi.chart",
  table: "mer.bi.table",
};

const ROLE_LABELS: Record<string, string> = {
  owner: "mer.bi.owner",
  admin: "mer.bi.admin",
  manager: "mer.bi.manager",
  cashier: "mer.bi.cashier",
  accountant: "mer.bi.accountant",
};

const BASIS_LABELS: Record<string, string> = {
  revenue: "mer.bi.revenue",
  cost: "mer.bi.cost",
  adjustment: "mer.bi.adjustment",
  flat: "mer.bi.flat",
};

function useLabels() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "vi";
  const pairLabel = (
    map: Record<string, string>,
    key: string
  ): string => {
    const pair = map[key];
    return pair ? t(pair) : enumLabel(t, key);
  };
  return { lang, t, pairLabel };
}

function StatCards({ cards }: { cards: { label: string; value: string; sub?: string }[] }) {
  return (
    <Row className="g-3 mb-3">
      {cards.map(card => (
        <Col key={card.label} xl={3} md={6} sm={6} className="d-flex">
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
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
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
      setError(errText(e, t("mer.bi.couldNotLoadBudgets")));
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
    setPanelErrors({});
    // The budget is the primary record (its failure keeps the
    // page-wide error); variance is a related panel, so its failure
    // is scoped to the detail card. Capture locally first so a
    // failed primary never shows another budget's variance.
    let fresh: BudgetWithLines | null = null;
    let freshVariance: BudgetVariance | null = null;
    const { errors } = await settlePanelLoads([
      {
        key: "budget",
        load: () => getBudget(orgId, budget.id),
        apply: (value: BudgetWithLines) => {
          fresh = value;
        },
      },
      {
        key: "variance",
        load: () => getBudgetVariance(orgId, budget.id),
        apply: (value: BudgetVariance) => {
          freshVariance = value;
        },
      },
    ]);
    const texts = panelErrorTexts(errors, e =>
      errText(e, t("mer.bi.couldNotOpenBudgetDetail"))
    );
    if (texts.budget || !fresh) {
      setError(texts.budget ?? t("mer.bi.couldNotOpenBudgetDetail"));
      return;
    }
    setSelected(fresh);
    setVariance(freshVariance);
    const { budget: _budget, ...rest } = texts;
    setPanelErrors(rest);
  };

  const fields: CrudField[] = [
    { name: "name", label: t("mer.bi.budgetName"), required: true, col: 6 },
    {
      name: "period",
      label: t("mer.bi.periodYYYYMM"),
      required: true,
      col: 3,
      disabled: editing !== "new",
      pattern: /^\d{4}-(0[1-9]|1[0-2])$/,
      patternMessage: t("mer.bi.periodMustBeYYYYMMEG2026"),
      placeholder: "2026-12",
    },
    {
      name: "varianceThresholdPct",
      label: t("mer.bi.varianceAlertThreshold"),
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
            label: t("mer.bi.status"),
            type: "select" as const,
            col: 6,
            options: Object.entries(BUDGET_STATUS).map(([value, s]) => ({
              value,
              label: t(s.label),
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
      notifySuccess(t("mer.bi.budgetCreatedDraft"));
    } else if (editing) {
      await updateBudget(orgId, editing.id, {
        name: String(values.name),
        status: String(values.status) as Budget["status"],
        varianceThresholdPct: Number(values.varianceThresholdPct),
      });
      notifySuccess(t("mer.bi.budgetUpdated"));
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
            label: t("mer.bi.budgets"),
            value: fmtNum(rows.length),
            sub: t("mer.bi.newestPeriodFirst"),
          },
          {
            label: t("mer.bi.active"),
            value: fmtNum(rows.filter(b => b.status === "active").length),
          },
          {
            label: t("mer.bi.drafts"),
            value: fmtNum(rows.filter(b => b.status === "draft").length),
          },
          {
            label: t("mer.bi.totalPlanned"),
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
        title={t("mer.bi.budgets")}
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
        searchPlaceholder={t("mer.bi.searchByNamePeriod")}
        onAdd={() => setEditing("new")}
        addLabel={t("mer.bi.addBudget")}
        emptyTitle={t("mer.bi.noBudgetsYet")}
        emptyHint={t("mer.bi.createAPeriodBudgetToComparePlanVs")}
        selectedKey={selected?.id ?? null}
        columns={[
          { key: "name", header: t("mer.bi.budget"), render: b => <span className="fw-medium">{localizeSystemName(t, b)}</span> },
          { key: "period", header: t("mer.bi.period"), render: b => b.period },
          {
            key: "version",
            header: t("mer.bi.version"),
            render: b => `${t("mer.bi.v")}${fmtNum(b.version)}`,
          },
          {
            key: "total",
            header: t("mer.bi.plannedTotal"),
            headerClassName: "text-end",
            className: "text-end",
            render: b => fmtVnd(b.lines.reduce((s, l) => s + l.amount, 0)),
          },
          {
            key: "threshold",
            header: t("mer.bi.threshold"),
            render: b => `${fmtNum(b.varianceThresholdPct)}%`,
          },
          {
            key: "status",
            header: t("mer.bi.status"),
            render: b => {
              const st = BUDGET_STATUS[b.status];
              return st ? (
                <StatusBadge color={st.color}>{t(st.label)}</StatusBadge>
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
                    label: t("mer.bi.detailVariance"),
                    icon: "ri-bar-chart-2-line",
                    onClick: () => void open(b),
                  },
                  { label: t("mer.bi.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(b) },
                  ...(b.status === "draft"
                    ? [
                        {
                          label: t("mer.bi.activate"),
                          icon: "ri-check-line",
                          onClick: () =>
                            void (async () => {
                              try {
                                await updateBudget(orgId, b.id, { status: "active" });
                                notifySuccess(t("mer.bi.budgetActivated"));
                                await load();
                              } catch (e) {
                                notifyError(e, t("mer.bi.couldNotActivateTheBudget"));
                              }
                            })(),
                        },
                      ]
                    : []),
                  { label: t("mer.bi.delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(b) },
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
              {localizeSystemName(t, selected)} — {t("mer.bi.linesVariance")} (
              {selected.period})
            </h4>
            <div className="flex-shrink-0 d-flex gap-1">
              {selected.status !== "closed" && (
                <Button size="sm" color="primary" onClick={() => setAddingLine(true)}>
                  <i className="ri-add-line align-bottom me-1"></i>
                  {t("mer.bi.addLine")}
                </Button>
              )}
              <Button
                size="sm"
                color="light"
                onClick={() => {
                  setSelected(null);
                  setVariance(null);
                  setPanelErrors({});
                }}
              >
                {t("mer.bi.close")}
              </Button>
            </div>
          </CardHeader>
          <CardBody>
            <PanelErrorNotice
              error={panelErrors.variance ?? null}
              onRetry={() => void open(selected)}
            />
            {variance && variance.lines.length > 0 && (
              <BudgetVarianceChart
                variance={variance}
                budgetLabel={t("mer.bi.budget")}
                actualLabel={t("mer.bi.actual")}
              />
            )}
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead className="table-light text-muted">
                  <tr>
                    <th>{t("mer.bi.account")}</th>
                    <th>{t("mer.bi.category")}</th>
                    <th className="text-end">{t("mer.bi.budget")}</th>
                    <th className="text-end">{t("mer.bi.actual")}</th>
                    <th className="text-end">{t("mer.bi.variance")}</th>
                    <th>{t("mer.bi.threshold2")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(variance?.lines ?? []).map(l => (
                    <tr key={l.accountCode}>
                      <td className="fw-medium">{l.accountCode}</td>
                      <td>{l.category ? localizeSystemName(t, l) : "—"}</td>
                      <td className="text-end">{fmtVnd(l.budgetAmount)}</td>
                      <td className="text-end">{fmtVnd(l.actualAmount)}</td>
                      <td className={`text-end ${l.variance < 0 ? "text-danger" : ""}`}>
                        {fmtVnd(l.variance)}
                        {l.variancePct !== null ? ` (${l.variancePct}%)` : ""}
                      </td>
                      <td>
                        {l.breached ? (
                          <StatusBadge color="danger">{t("mer.bi.breached")}</StatusBadge>
                        ) : (
                          <StatusBadge color="success">{t("mer.bi.within")}</StatusBadge>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(variance?.lines ?? []).length === 0 &&
                    selected.lines.map(l => (
                      <tr key={l.id}>
                        <td className="fw-medium">{l.accountCode}</td>
                        <td>{l.category ? localizeSystemName(t, l) : "—"}</td>
                        <td className="text-end">{fmtVnd(l.amount)}</td>
                        <td className="text-end">—</td>
                        <td className="text-end">—</td>
                        <td>—</td>
                      </tr>
                    ))}
                  {selected.lines.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        {t("mer.bi.noBudgetLinesYetAddLinesByAccount")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
            {variance && (
              <p className="text-muted fs-13 mt-3 mb-0">
                {t("mer.bi.totalBudget")} {fmtVnd(variance.totalBudget)} ·{" "}
                {t("mer.bi.actual2")} {fmtVnd(variance.totalActual)} ·{" "}
                {t("mer.bi.variance2")} {fmtVnd(variance.totalVariance)} ·{" "}
                {t("mer.bi.evaluated")} {fmtTime(variance.evaluatedAt)}.{" "}
                {t("mer.bi.actualsAreReadLiveFromTheAccountingLedger")}
              </p>
            )}
          </CardBody>
        </Card>
      )}
      <CrudFormModal
        isOpen={editing !== null}
        title={
          editing === "new"
            ? t("mer.bi.addBudget")
            : t("mer.bi.editBudget")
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
        title={t("mer.bi.addBudgetLine")}
        fields={[
          {
            name: "accountCode",
            label: t("mer.bi.accountCode"),
            required: true,
            col: 4,
            pattern: /^[0-9][0-9A-Za-z.-]*$/,
            patternMessage: t("mer.bi.accountCodeStartsWithADigitEG"),
            placeholder: "511",
          },
          {
            name: "amount",
            label: t("mer.bi.amountVND"),
            type: "number",
            required: true,
            min: 0,
            col: 4,
          },
          { name: "category", label: t("mer.bi.categoryOptional"), col: 4 },
          { name: "note", label: t("mer.bi.note"), type: "textarea", col: 12 },
        ]}
        initialValues={{ accountCode: "", amount: "", category: "", note: "" }}
        submitLabel={t("mer.bi.addLine")}
        onClose={() => setAddingLine(false)}
        onSubmit={async values => {
          if (!selected) return;
          await addBudgetLine(orgId, selected.id, {
            accountCode: String(values.accountCode),
            amount: Number(values.amount),
            category: String(values.category || "") || undefined,
            note: String(values.note || "") || undefined,
          });
          notifySuccess(t("mer.bi.budgetLineAdded"));
          await open(selected);
          await load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.bi.deleteBudget")}
        message={
          deleting
            ? t("mer.bi.andItsLinesWillBeDeleted", { v0: deleting.name, v1: deleting.period })
            : ""
        }
        confirmLabel={t("mer.bi.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteBudget(orgId, deleting.id);
          if (selected?.id === deleting.id) {
            setSelected(null);
            setVariance(null);
          }
          notifySuccess(t("mer.bi.budgetDeleted"));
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
      setError(errText(e, t("mer.bi.couldNotLoadScenarios")));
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
    return b ? `${localizeSystemName(t, b)} (${b.period})` : t("mer.bi.baseBudget");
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
      label: t("mer.bi.baseBudget"),
      type: "select",
      required: true,
      col: 6,
      disabled: editing !== "new",
      options: budgets.map(b => ({
        value: b.id,
        label: `${localizeSystemName(t, b)} (${b.period})`,
      })),
    },
    { name: "name", label: t("mer.bi.scenarioName"), required: true, col: 6 },
    growthField("revenueGrowthPct", t("mer.bi.revenueGrowth")),
    growthField("costGrowthPct", t("mer.bi.costGrowth")),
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
      notifySuccess(t("mer.bi.scenarioCreated"));
    } else if (editing) {
      await updateScenario(orgId, editing.id, body);
      notifySuccess(t("mer.bi.scenarioUpdated"));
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
        title={t("mer.bi.whatIfScenarios")}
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
        searchPlaceholder={t("mer.bi.searchByScenarioName")}
        onAdd={() => setEditing("new")}
        addLabel={t("mer.bi.addScenario")}
        emptyTitle={t("mer.bi.noScenariosYet")}
        emptyHint={t("mer.bi.createAScenarioFromABaseBudgetTo")}
        columns={[
          {
            key: "name",
            header: t("mer.bi.scenario"),
            render: s => (
              <div>
                <div className="fw-medium">{localizeSystemName(t, s)}</div>
                <div className="text-muted fs-12">{budgetName(s.budgetId)}</div>
              </div>
            ),
          },
          {
            key: "revenue",
            header: t("mer.bi.revenue"),
            render: s => `${s.revenueGrowthPct >= 0 ? "+" : ""}${fmtNum(s.revenueGrowthPct)}%`,
          },
          {
            key: "cost",
            header: t("mer.bi.cost"),
            render: s => `${s.costGrowthPct >= 0 ? "+" : ""}${fmtNum(s.costGrowthPct)}%`,
          },
          {
            key: "adjustments",
            header: t("mer.bi.accountAdjustments"),
            render: s => fmtNum(s.accountAdjustments.length),
          },
          {
            key: "actions",
            header: "",
            render: s => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.bi.project"),
                    icon: "ri-line-chart-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          setProjection(await projectScenario(orgId, s.id));
                        } catch (e) {
                          notifyError(e, t("mer.bi.couldNotProjectTheScenario"));
                        }
                      })(),
                  },
                  { label: t("mer.bi.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(s) },
                  { label: t("mer.bi.delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(s) },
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
              {t("mer.bi.projection")} — {t("mer.bi.period2")}{" "}
              {projection.period}
            </h4>
            <Button size="sm" color="light" onClick={() => setProjection(null)}>
              {t("mer.bi.close")}
            </Button>
          </CardHeader>
          <CardBody>
            <div className="table-responsive">
              <Table hover className="align-middle mb-2">
                <thead className="table-light text-muted">
                  <tr>
                    <th>{t("mer.bi.account")}</th>
                    <th>{t("mer.bi.basis")}</th>
                    <th className="text-end">{t("mer.bi.base")}</th>
                    <th className="text-end">{t("mer.bi.projected")}</th>
                    <th className="text-end">{t("mer.bi.applied")}</th>
                  </tr>
                </thead>
                <tbody>
                  {projection.lines.map(l => (
                    <tr key={l.accountCode}>
                      <td className="fw-medium">
                        {l.category ? `${localizeSystemName(t, l)} (${l.accountCode})` : l.accountCode}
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
                        {t("mer.bi.theBaseBudgetHasNoLines")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
            <p className="fs-13 mb-0">
              {t("mer.bi.baseTotal")} {fmtVnd(projection.totalBase)} →{" "}
              {t("mer.bi.projected2")} {fmtVnd(projection.totalProjected)}.
            </p>
          </CardBody>
        </Card>
      )}
      <CrudFormModal
        isOpen={editing !== null}
        title={
          editing === "new"
            ? t("mer.bi.addScenario2")
            : t("mer.bi.editScenario")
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
        title={t("mer.bi.deleteScenario")}
        message={
          deleting
            ? t("mer.bi.willBeDeleted", { v0: deleting.name })
            : ""
        }
        confirmLabel={t("mer.bi.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteScenario(orgId, deleting.id);
          notifySuccess(t("mer.bi.scenarioDeleted"));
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
      setError(errText(e, t("mer.bi.couldNotLoadKPIs")));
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
      label: t("mer.bi.kpiCode"),
      required: true,
      col: 4,
      disabled: editing !== "new",
      pattern: /^[a-z0-9][a-z0-9-]*$/,
      patternMessage: t("mer.bi.kpiCodeIsALowercaseSlugLettersDigits"),
      placeholder: "doanh-thu-thang",
    },
    { name: "name", label: t("mer.bi.kpiName"), required: true, col: 8 },
    {
      name: "kind",
      label: t("mer.bi.sourceMetric"),
      type: "select",
      col: 5,
      options: KPI_KINDS.map(k => ({
        value: k,
        label: pairLabel(KPI_KIND_LABELS, k),
      })),
    },
    {
      name: "accountCode",
      label: t("mer.bi.ledgerAccountForLedgerBalance"),
      col: 4,
      validate: (value, values) =>
        values.kind === "ledger.balance" && !value
          ? t("mer.bi.ledgerBalanceKPIsRequireAnAccountCode")
          : null,
    },
    {
      name: "target",
      label: t("mer.bi.periodTarget"),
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
      notifySuccess(t("mer.bi.kpiDefinitionCreated"));
    } else if (editing) {
      await updateKpi(orgId, editing.key, body);
      notifySuccess(t("mer.bi.kpiDefinitionUpdated"));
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
      <Row className="g-3 mb-3">
        {rows.slice(0, 4).map(def => {
          const v = values[def.key];
          return (
            <Col key={def.id} xl={3} md={6} sm={6} className="d-flex">
              <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
                <CardBody>
                  <p
                    className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                    title={localizeSystemName(t, def)}
                  >
                    {localizeSystemName(t, def)}
                  </p>
                  <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                    {v ? fmtKpi(def, v.value) : "—"}
                  </h4>
                  <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                    {v
                      ? `${t("mer.bi.period")} ${v.period}${
                          v.deltaPct !== null
                            ? ` · ${v.deltaPct >= 0 ? "▲" : "▼"} ${Math.abs(v.deltaPct)}% ${t("mer.bi.vsPrevious")}`
                            : ""
                        }`
                      : t("mer.bi.valueNotComputedYet")}
                  </p>
                </CardBody>
              </Card>
            </Col>
          );
        })}
      </Row>
      <CrudDataTable
        title={t("mer.bi.kpiDictionary")}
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
        searchPlaceholder={t("mer.bi.searchByKPINameCode")}
        onAdd={() => setEditing("new")}
        addLabel={t("mer.bi.addKPI")}
        emptyTitle={t("mer.bi.noKPIsYet")}
        emptyHint={t("mer.bi.defineKPIsToTrackRevenueOrdersStockAnd")}
        columns={[
          {
            key: "name",
            header: "KPI",
            render: d => (
              <div>
                <div className="fw-medium">{localizeSystemName(t, d)}</div>
                <div className="text-muted fs-12">
                  {pairLabel(KPI_KIND_LABELS, d.kind)}
                  {d.accountCode ? ` · ${t("mer.bi.acct")} ${d.accountCode}` : ""}
                </div>
              </div>
            ),
          },
          {
            key: "value",
            header: t("mer.bi.currentValue"),
            headerClassName: "text-end",
            className: "text-end fw-medium",
            render: d => {
              const v = values[d.key];
              return v ? fmtKpi(d, v.value) : "—";
            },
          },
          {
            key: "delta",
            header: t("mer.bi.vsPrevious2"),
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
            header: t("mer.bi.target"),
            headerClassName: "text-end",
            className: "text-end",
            render: d => (d.target === undefined ? "—" : fmtKpi(d, d.target)),
          },
          {
            key: "quality",
            header: t("mer.bi.dataQuality"),
            render: d => {
              const v = values[d.key];
              if (!v) return "—";
              const ok = v.quality.sources.every(s => s.status === "ok");
              return (
                <span>
                  <StatusBadge color={ok ? "success" : "warning"}>
                    {t("mer.bi.coverage")} {fmtNum(v.quality.coveragePct)}%
                  </StatusBadge>
                  {v.quality.reconciliation && (
                    <span className="text-muted fs-12">
                      {" "}
                      ·{" "}
                      {v.quality.reconciliation.reconciled
                        ? t("mer.bi.reconciled")
                        : t("mer.bi.notReconciled")}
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
                  { label: t("mer.bi.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(d) },
                  { label: t("mer.bi.delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(d) },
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
            ? t("mer.bi.addKPIDefinition")
            : t("mer.bi.editKPIDefinition")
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
        title={t("mer.bi.deleteKPI")}
        message={
          deleting
            ? t("mer.bi.willBeRemovedFromTheDictionary", { v0: deleting.name })
            : ""
        }
        confirmLabel={t("mer.bi.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteKpi(orgId, deleting.key);
          notifySuccess(t("mer.bi.kpiDeleted"));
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
      const p = await listWidgets(orgId, { q: q.trim().replace(/\s+/g, " ") || undefined }, 1, 200);
      setRows(p.items);
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.bi.couldNotLoadWidgets")));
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
    { name: "title", label: t("mer.bi.widgetTitle"), required: true, col: 6 },
    {
      name: "role",
      label: t("mer.bi.visibleToRole"),
      type: "select",
      col: 3,
      disabled: editing !== "new",
      options: Object.entries(ROLE_LABELS).map(([value, pair]) => ({
        value,
        label: t(pair),
      })),
    },
    {
      name: "type",
      label: t("mer.bi.widgetType"),
      type: "select",
      col: 3,
      disabled: editing !== "new",
      options: Object.entries(WIDGET_TYPE_LABELS).map(([value, pair]) => ({
        value,
        label: t(pair),
      })),
    },
    {
      name: "kpiKey",
      label: t("mer.bi.linkedKPI"),
      type: "select",
      col: 6,
      options: [
        { value: "", label: t("mer.bi.none") },
        ...kpis.map(k => ({ value: k.key, label: k.name })),
      ],
    },
    {
      name: "position",
      label: t("mer.bi.displayPosition"),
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
      notifySuccess(t("mer.bi.widgetAdded"));
    } else if (editing) {
      await updateWidget(orgId, editing.id, {
        title: String(values.title),
        kpiKey: String(values.kpiKey || "") || undefined,
        position: Number(values.position),
      });
      notifySuccess(t("mer.bi.widgetUpdated"));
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
        title={t("mer.bi.dashboardWidgetsByRole")}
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
        searchPlaceholder={t("mer.bi.searchByTitleRole")}
        onAdd={() => setEditing("new")}
        addLabel={t("mer.bi.addWidget")}
        emptyTitle={t("mer.bi.noWidgetsYet")}
        columns={[
          {
            key: "position",
            header: t("mer.bi.position"),
            render: w => fmtNum(w.position),
          },
          { key: "title", header: t("mer.bi.title"), render: w => <span className="fw-medium">{localizeSystemName(t, w)}</span> },
          { key: "role", header: t("mer.bi.role"), render: w => pairLabel(ROLE_LABELS, w.role) },
          { key: "type", header: t("mer.bi.type"), render: w => pairLabel(WIDGET_TYPE_LABELS, w.type) },
          { key: "kpi", header: "KPI", render: w => kpiName(w.kpiKey) },
          {
            key: "actions",
            header: "",
            render: w => (
              <CrudRowActions
                actions={[
                  { label: t("mer.bi.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(w) },
                  {
                    label: t("mer.bi.moveUp"),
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
                          notifyError(e, t("mer.bi.couldNotUpdateTheWidget"));
                        }
                      })(),
                  },
                  {
                    label: t("mer.bi.moveDown"),
                    icon: "ri-arrow-down-line",
                    onClick: () =>
                      void (async () => {
                        try {
                          await updateWidget(orgId, w.id, {
                            position: w.position + 1,
                          });
                          await load();
                        } catch (e) {
                          notifyError(e, t("mer.bi.couldNotUpdateTheWidget"));
                        }
                      })(),
                  },
                  { label: t("mer.bi.delete"), icon: "ri-delete-bin-fill", color: "danger" as const, onClick: () => setDeleting(w) },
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
            ? t("mer.bi.addWidget")
            : t("mer.bi.editWidget")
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
        title={t("mer.bi.deleteWidget")}
        message={
          deleting
            ? t("mer.bi.willBeRemovedFromTheDashboard", { v0: deleting.title })
            : ""
        }
        confirmLabel={t("mer.bi.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteWidget(orgId, deleting.id);
          notifySuccess(t("mer.bi.widgetDeleted"));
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
        setError(errText(e, t("mer.bi.couldNotLoadBudgets")))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const scenarioLabels: Record<string, string> = {
    pessimistic: t("mer.bi.pessimistic"),
    base: t("mer.bi.base2"),
    optimistic: t("mer.bi.optimistic"),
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
      setError(errText(e, t("mer.bi.couldNotRunTheForecast")));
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
            {t("mer.bi.threeScenarioRevenueCashFlowForecast")}
          </h5>
          <Row>
            <Col md={5}>
              <FormGroup>
                <Label>{t("mer.bi.baseBudget")}</Label>
                <Input
                  type="select"
                  value={budgetId}
                  onChange={e => setBudgetId(e.target.value)}
                >
                  {budgets.length === 0 && (
                    <option value="">{t("mer.bi.noBudgets")}</option>
                  )}
                  {budgets.map(b => (
                    <option key={b.id} value={b.id}>
                      {localizeSystemName(t, b)} ({b.period})
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>{t("mer.bi.months")}</Label>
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
                        ? t("mer.bi.monthsMustBe124")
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
                <Label>{t("mer.bi.openingCashVND")}</Label>
                <Input
                  type="number"
                  value={openingCash}
                  invalid={!!cashError}
                  onChange={e => {
                    const v = e.target.value;
                    setOpeningCash(v);
                    setCashError(
                      v !== "" && Number.isNaN(Number(v))
                        ? t("mer.bi.openingCashMustBeANumber")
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
                {busy ? <Spinner size="sm" /> : t("mer.bi.runForecast")}
              </Button>
            </Col>
          </Row>
          <p className="text-muted fs-13 mb-0">
            {t("mer.bi.forecastFromTheBaseBudgetSRevenueAnd")}
          </p>
        </CardBody>
      </Card>
      {forecast && (
        <React.Fragment>
          <StatCards
            cards={[
              {
                label: t("mer.bi.baseRevenuePeriod"),
                value: fmtVnd(forecast.baseRevenue),
                sub: `${t("mer.bi.basePeriod")} ${forecast.basePeriod}`,
              },
              {
                label: t("mer.bi.baseCostPeriod"),
                value: fmtVnd(forecast.baseCost),
              },
              ...forecast.scenarios.slice(1, 2).map(s => ({
                label: t("mer.bi.endingCashBase"),
                value: fmtVnd(s.endingCash),
                sub: `${t("mer.bi.minimum")} ${fmtVnd(s.minimumCash)}`,
              })),
              ...forecast.scenarios.slice(2, 3).map(s => ({
                label: t("mer.bi.endingCashOptimistic"),
                value: fmtVnd(s.endingCash),
                sub: `${t("mer.bi.minimum")} ${fmtVnd(s.minimumCash)}`,
              })),
            ]}
          />
          <Card className="mb-3">
            <CardHeader className="align-items-center d-flex">
              <h4 className="card-title mb-0 flex-grow-1">
                {t("mer.bi.cumulativeCashByScenario")}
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
                      <th>{t("mer.bi.scenario")}</th>
                      <th>{t("mer.bi.assumptions")}</th>
                      <th className="text-end">{t("mer.bi.totalRevenue")}</th>
                      <th className="text-end">{t("mer.bi.totalCost")}</th>
                      <th className="text-end">{t("mer.bi.endingCash")}</th>
                      <th className="text-end">{t("mer.bi.minimumCash")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forecast.scenarios.map(s => (
                      <tr key={s.name}>
                        <td className="fw-medium">{scenarioLabels[s.name] ?? s.name}</td>
                        <td className="fs-13">
                          {t("mer.bi.revenue")}{" "}
                          {s.assumptions.revenueGrowthPct >= 0 ? "+" : ""}
                          {fmtNum(s.assumptions.revenueGrowthPct)}% ·{" "}
                          {t("mer.bi.cost2")}{" "}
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
    budgets: t("mer.bi.budgetsVariance"),
    scenarios: t("mer.bi.whatIfScenarios"),
    kpis: "KPI",
    widgets: t("mer.bi.dashboardWidgets"),
    forecasts: t("mer.bi.forecasts"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.bi.biBudgeting")}
          pageTitle={t("mer.bi.biBudgeting")}
        />
        <CrudToastContainer />
        {section === "budgets" && <BudgetsView />}
        {section === "scenarios" && <ScenariosView />}
        {section === "kpis" && <KpisView />}
        {section === "widgets" && <WidgetsView />}
        {section === "forecasts" && <ForecastsView />}
        {!titles[section] && (
          <Alert color="warning">
            {t("mer.bi.thisSectionHasNoScreenYet")}
          </Alert>
        )}
      </div>
    </div>
  );
};

export default BiSection;
