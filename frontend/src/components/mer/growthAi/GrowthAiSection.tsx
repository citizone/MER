"use client";

// growth-ai admin (Velzon views): owner growth dashboard, demand
// forecasts, smart pricing and the human-in-the-loop action queue
// (approve/reject), plus model/prompt registry, usage, safety policy,
// incidents, natural-language commands, seasonal events and the AI
// inbox. Real AI providers are a seam: models backed by the built-in
// deterministic engine are labelled as not connected to a provider.

import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, CardBody, Col, FormGroup, Input, Label, Row, Spinner } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, fmtNum, fmtTime, fmtVnd, useOrgId } from "@/components/mer/shared";
import {
  CrudDataTable, CrudRowActions, StatusBadge, type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import {
  BarChartCard, DetailPage, FieldList, KpiRow, lastDaysSeries, newestFirst, pageSlice,
} from "@/components/mer/marketing/ModuleKit";
import {
  approveGrowthAction, createReorderProposals, createSeasonalEvent,
  deleteSeasonalEvent, getAiPolicy, getOwnerOverview, getUsageSummary,
  growthAiOrgId, listAiIncidents, listAiModels, listGrowthActions,
  listInboxMessages, listPrompts, listSeasonalEvents, registerAiModel,
  registerPrompt, rejectGrowthAction, reportAiIncident, runGrowthForecast,
  simulatePricing, submitGrowthCommand, updateAiPolicy,
  type AiIncident, type DemandForecastRun, type GrowthAction,
  type PricingSimulation, type SeasonalEvent, type TenantAiPolicy,
} from "@/lib/mer/growthAi";
import { useTranslation } from "react-i18next";
import { enumLabel, localizeRecordText } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
import { matchesSearch } from "@/lib/mer/text";
import { roundTo } from "@/lib/mer/core";
import { formatDecimalPlain } from "@/lib/mer/money";
import { MoneyInput } from "@/components/mer/shared/Money";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

const num = (v: string | boolean | undefined) => Number(v ?? 0) || 0;
const pct = (v: number) => `${roundTo(v * 100)}%`;

function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const { t } = useTranslation();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await loader()); setError(null); }
    catch (e) { setError(errText(e, t("mer.growthAi.couldNotLoadData"))); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload };
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={title} pageTitle={t("mer.growthAi.growthAi")} />
      <CrudToastContainer />
      {children}
    </div></div>
  );
}

const ACTION_STATUS: Record<GrowthAction["status"], [string, CrudBadgeColor]> = {
  pending: ["mer.growthAi.pendingApproval", "warning"],
  suggested: ["mer.growthAi.suggestionOnly", "info"],
  approved: ["mer.growthAi.approved", "primary"],
  rejected: ["mer.growthAi.rejected", "secondary"],
  executed: ["mer.growthAi.executed", "success"],
  failed: ["mer.growthAi.executionFailed", "danger"],
};
const KIND_LABEL_KEYS: Record<string, string> = {
  "purchase-order.create": "mer.growthAi.createPurchaseOrder",
  "journal.post": "mer.growthAi.postJournal",
  "document.book": "mer.growthAi.bookDocument",
  "inbox.reply": "mer.growthAi.replyToCustomer",
  "price.change": "mer.growthAi.priceChange",
  "stock.transfer": "mer.growthAi.stockTransfer",
  "social.publish": "mer.growthAi.publishSocialPost",
  "customer.winback-offer": "mer.growthAi.winbackOffer",
};
const SOURCE_LABEL_KEYS: Record<string, string> = {
  forecast: "mer.growthAi.forecast", command: "mer.growthAi.command",
  inbox: "mer.growthAi.aiInbox", document: "mer.growthAi.document",
  pricing: "mer.growthAi.pricing", transfer: "mer.growthAi.transfer",
  reconciliation: "mer.growthAi.reconciliation", social: "mer.growthAi.social",
  cdp: "mer.growthAi.customerSegments",
};

function ActionQueue({ orgId, actions, loading, reload }: {
  orgId: string; actions: GrowthAction[]; loading: boolean; reload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [detail, setDetail] = useState<GrowthAction | null>(null);
  const [rejecting, setRejecting] = useState<GrowthAction | null>(null);
  const rows = actions.filter(a =>
    (!statusFilter || a.status === statusFilter) &&
    matchesSearch(search, localizeRecordText(t, a, "title"), a.explanation, KIND_LABEL_KEYS[a.kind] ? t(KIND_LABEL_KEYS[a.kind]) : enumLabel(t, a.kind)));
  const decide = async (a: GrowthAction, kind: "approve" | "reject", note?: string) => {
    if (kind === "approve") await approveGrowthAction(orgId, a.id);
    else await rejectGrowthAction(orgId, a.id, note);
    notifySuccess(kind === "approve"
      ? t("mer.growthAi.actionApprovedAndExecuted")
      : t("mer.growthAi.actionRejected"));
    setDetail(null); await reload();
  };
  return <React.Fragment>
    <CrudDataTable title={t("mer.growthAi.aiActionQueue")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("mer.growthAi.searchTitleExplanation")}
      toolbar={<Input type="select" style={{ width: 200 }} value={statusFilter}
        onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
        <option value="">{t("mer.growthAi.allStatuses")}</option>
        {Object.entries(ACTION_STATUS).map(([k, [labelKey]]) =>
          <option key={k} value={k}>{t(labelKey)}</option>)}
      </Input>}
      rowKey={a => a.id} onRowClick={setDetail}
      emptyTitle={t("mer.growthAi.noAiActionsYet")}
      emptyHint={t("mer.growthAi.aiDraftedActionsWaitHereForYour")}
      columns={[
        { key: "title", header: t("mer.growthAi.action"), render: a => (
          <div><div className="fw-medium">{localizeRecordText(t, a, "title")}</div>
          <div className="text-muted fs-12">{KIND_LABEL_KEYS[a.kind] ? t(KIND_LABEL_KEYS[a.kind]) : enumLabel(t, a.kind)} · {SOURCE_LABEL_KEYS[a.source] ? t(SOURCE_LABEL_KEYS[a.source]) : enumLabel(t, a.source)}</div></div>) },
        { key: "confidence", header: t("mer.growthAi.confidence"), render: a => pct(a.confidence) },
        { key: "status", header: t("mer.growthAi.status"), render: a =>
          <StatusBadge color={ACTION_STATUS[a.status][1]}>{t(ACTION_STATUS[a.status][0])}</StatusBadge> },
        { key: "created", header: t("mer.growthAi.drafted"), render: a => fmtTime(a.createdAt) },
        { key: "actions", header: "", render: a => <CrudRowActions actions={[
          { label: t("mer.growthAi.viewDetails"), icon: "ri-eye-line", onClick: () => setDetail(a) },
          { label: t("mer.growthAi.approveExecute"), icon: "ri-check-line",
            hidden: a.status !== "pending",
            onClick: () => void decide(a, "approve").catch(e => notifyError(e)) },
          { label: t("mer.growthAi.reject"), icon: "ri-close-line", color: "danger",
            hidden: a.status !== "pending" && a.status !== "suggested",
            onClick: () => setRejecting(a) },
        ]} /> },
      ]} />
    <DetailPage isOpen={!!detail} title={detail ? localizeRecordText(t, detail, "title") : ""} onClose={() => setDetail(null)}
      footer={detail && detail.status === "pending" && <React.Fragment>
        <Button color="danger" onClick={() => setRejecting(detail)}>{t("mer.growthAi.reject")}</Button>
        <Button color="success" onClick={() => void decide(detail, "approve").catch(e => notifyError(e))}>
          {t("mer.growthAi.approveExecute")}</Button>
      </React.Fragment>}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("mer.growthAi.kind"), value: KIND_LABEL_KEYS[detail.kind] ? t(KIND_LABEL_KEYS[detail.kind]) : enumLabel(t, detail.kind) },
          { label: t("mer.growthAi.source"), value: SOURCE_LABEL_KEYS[detail.source] ? t(SOURCE_LABEL_KEYS[detail.source]) : enumLabel(t, detail.source) },
          { label: t("mer.growthAi.confidence"), value: pct(detail.confidence) },
          { label: t("mer.growthAi.status"), value:
            <StatusBadge color={ACTION_STATUS[detail.status][1]}>{t(ACTION_STATUS[detail.status][0])}</StatusBadge> },
          { label: t("mer.growthAi.drafted"), value: fmtTime(detail.createdAt) },
        ]} />
        <h6>{t("mer.growthAi.whyTheAiProposesThis")}</h6>
        <p>{detail.explanation}</p>
        {!detail.executable && detail.status === "suggested" && (
          <Alert color="info" className="mb-0">{t("mer.growthAi.confidenceIsBelowThePolicyThresholdSo")}</Alert>)}
        {detail.executionError && <Alert color="danger" className="mb-0">{detail.executionError}</Alert>}
        {detail.decisionNote && <p className="text-muted mb-0">
          {t("mer.growthAi.decisionNote")}: {detail.decisionNote}</p>}
      </React.Fragment>}
    </DetailPage>
    <CrudFormModal isOpen={!!rejecting} title={t("mer.growthAi.rejectAiAction")}
      fields={[{ name: "note", label: t("mer.growthAi.reason"), type: "textarea" }]}
      initialValues={{}} onClose={() => setRejecting(null)}
      onSubmit={async v => { if (rejecting) await decide(rejecting, "reject", String(v.note ?? "") || undefined); }} />
  </React.Fragment>;
}

function useActions(orgId: string) {
  const state = useLoad(async () => (await listGrowthActions(orgId)).items, [orgId]);
  return { ...state, actions: newestFirst(state.data ?? [], a => a.createdAt) };
}

function OwnerView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const { data: overview, error } = useLoad(() => getOwnerOverview(orgId), [orgId]);
  const { actions, loading, reload } = useActions(orgId);
  const byStatus = Object.keys(ACTION_STATUS).map(k => ({
    label: t(ACTION_STATUS[k as GrowthAction["status"]][0]),
    value: actions.filter(a => a.status === k).length,
  }));
  return <Shell title={t("mer.growthAi.growthOverview")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.revenueToday"), value: fmtVnd(overview?.revenueToday ?? 0), icon: "ri-money-dollar-circle-line", color: "success", hint: `${fmtNum(overview?.ordersToday ?? 0)} ${t("mer.growthAi.ordersToday")}` },
      { label: t("mer.growthAi.pendingApprovals"), value: fmtNum(overview?.pendingActions ?? 0), icon: "ri-time-line", color: "warning" },
      { label: t("mer.growthAi.lowStockItems"), value: fmtNum(overview?.lowStockSkus ?? 0), icon: "ri-archive-line", color: "danger" },
      { label: t("mer.growthAi.highChurnRiskCustomers"), value: fmtNum(overview?.churnHighRisk ?? 0), icon: "ri-user-unfollow-line", color: "info" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.aiActionsByStatus")}
      labels={byStatus.map(s => s.label)} values={byStatus.map(s => s.value)}
      seriesName={t("mer.growthAi.actions")} />
    <ActionQueue orgId={orgId} actions={actions} loading={loading} reload={reload} />
  </Shell>;
}

function ActionsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const { actions, loading, error, reload } = useActions(orgId);
  const series = lastDaysSeries(actions, a => a.createdAt);
  return <Shell title={t("mer.growthAi.aiActionQueue")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.pendingApproval"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "warning" },
      { label: t("mer.growthAi.suggestionsOnly"), value: fmtNum(actions.filter(a => a.status === "suggested").length), icon: "ri-lightbulb-line", color: "info" },
      { label: t("mer.growthAi.executed"), value: fmtNum(actions.filter(a => a.status === "executed").length), icon: "ri-check-double-line", color: "success" },
      { label: t("mer.growthAi.failed"), value: fmtNum(actions.filter(a => a.status === "failed").length), icon: "ri-error-warning-line", color: "danger" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.aiActionsDraftedLast14Days")}
      labels={series.labels} values={series.values} seriesName={t("mer.growthAi.actions")} />
    <ActionQueue orgId={orgId} actions={actions} loading={loading} reload={reload} />
  </Shell>;
}

function ForecastsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [windowDays, setWindowDays] = useState("28");
  const [horizonDays, setHorizonDays] = useState("14");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [run, setRun] = useState<DemandForecastRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { actions } = useActions(orgId);
  const numeric = (setter: (v: string) => void, field: string) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      if (v !== "" && !/^\d+$/.test(v)) {
        setErrors(prev => ({ ...prev, [field]: t("mer.growthAi.wholeNumbersOnly") }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" })); setter(v);
    };
  const doRun = async () => {
    const next: Record<string, string> = {};
    if (!windowDays || Number(windowDays) < 7) next.windowDays = t("mer.growthAi.analysisWindowAtLeast7Days");
    if (!horizonDays || Number(horizonDays) < 1) next.horizonDays = t("mer.growthAi.horizonAtLeast1Day");
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      setRun(await runGrowthForecast(orgId,
        { windowDays: Number(windowDays), horizonDays: Number(horizonDays) }));
      setPage(1);
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  const skus = run?.skus ?? [];
  const rows = skus.filter(s => matchesSearch(search, s.sku));
  const top = [...skus].sort((a, b) => b.totalForecast - a.totalForecast).slice(0, 8);
  return <Shell title={t("mer.growthAi.demandForecast")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.itemsForecast"), value: fmtNum(skus.length), icon: "ri-line-chart-line", color: "primary" },
      { label: t("mer.growthAi.stockOutRisks"), value: fmtNum(run?.stockRisks.length ?? 0), icon: "ri-archive-line", color: "danger" },
      { label: t("mer.growthAi.reorderSuggestions"), value: fmtNum(skus.filter(s => s.suggestedOrderQuantity > 0).length), icon: "ri-shopping-cart-line", color: "warning" },
      { label: t("mer.growthAi.pendingApprovals"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "info" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("mer.growthAi.runForecastOnRealSalesData")}</h5>
      <Row>
        <Col md={4}><FormGroup className="mb-3"><Label>{t("mer.growthAi.analysisWindowDays")}</Label>
          <Input value={windowDays} invalid={!!errors.windowDays} onChange={numeric(setWindowDays, "windowDays")} />
          {errors.windowDays && <div className="invalid-feedback d-block">{errors.windowDays}</div>}</FormGroup></Col>
        <Col md={4}><FormGroup className="mb-3"><Label>{t("mer.growthAi.forecastHorizonDays")}</Label>
          <Input value={horizonDays} invalid={!!errors.horizonDays} onChange={numeric(setHorizonDays, "horizonDays")} />
          {errors.horizonDays && <div className="invalid-feedback d-block">{errors.horizonDays}</div>}</FormGroup></Col>
        <Col md={4} className="d-flex align-items-end mb-3">
          <Button color="primary" disabled={busy} onClick={() => void doRun()}>
            {busy ? <Spinner size="sm" /> : t("mer.growthAi.runForecast")}</Button>
          {run && <Button color="light" className="ms-2" onClick={async () => {
            try { await createReorderProposals(orgId, run.id);
              notifySuccess(t("mer.growthAi.reorderProposalsDraftedIntoTheApprovalQueue"));
            } catch (e) { notifyError(e); }
          }}>{t("mer.growthAi.draftReorderProposals")}</Button>}
        </Col>
      </Row>
      {run?.backtest && <Alert color={run.backtest.passed ? "success" : "warning"} className="mb-0">
        {t("mer.growthAi.backtestOverValueDaysMeanErrorValue", { v0: run.backtest.holdoutDays, v1: pct(run.backtest.mape), v2: pct(run.backtest.threshold), v3: run.backtest.passed ? t("mer.growthAi.passed") : t("mer.growthAi.notPassed") })}
      </Alert>}
    </CardBody></Card>
    {run && <React.Fragment>
      <BarChartCard title={t("mer.growthAi.forecastDemandByItem")}
        labels={top.map(s => s.sku)} values={top.map(s => Math.round(s.totalForecast))}
        seriesName={t("mer.growthAi.forecastQuantity")} />
      <CrudDataTable title={t("mer.growthAi.forecastResults")}
        rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
        onPageChange={setPage} searchValue={search}
        onSearchChange={v => { setSearch(v); setPage(1); }}
        searchPlaceholder={t("mer.growthAi.searchSku")}
        rowKey={s => s.sku} emptyTitle={t("mer.growthAi.noSalesDataToForecastYet")}
        columns={[
          { key: "sku", header: t("mer.growthAi.sku"), render: s => <span className="fw-medium">{s.sku}</span> },
          { key: "baseline", header: t("mer.growthAi.avgSalesDay"), render: s => fmtNum(Math.round(s.baselineDailySales * 10) / 10) },
          { key: "forecast", header: t("mer.growthAi.forecastDemand"), render: s => fmtNum(Math.round(s.totalForecast)) },
          { key: "available", header: t("mer.growthAi.available"), render: s => fmtNum(s.available) },
          { key: "cover", header: t("mer.growthAi.daysOfCover"), render: s =>
            s.daysOfCover === null ? "—" : fmtNum(Math.round(s.daysOfCover)) },
          { key: "suggested", header: t("mer.growthAi.suggestedOrder"), render: s => fmtNum(s.suggestedOrderQuantity) },
          { key: "confidence", header: t("mer.growthAi.confidence"), render: s => pct(s.confidence) },
        ]} />
    </React.Fragment>}
  </Shell>;
}

function PricingView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [form, setForm] = useState({ sku: "", currentPrice: "", costPrice: "", candidatePrice: "", monthlyVolume: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PricingSimulation | null>(null);
  const [busy, setBusy] = useState(false);
  const { actions } = useActions(orgId);
  const setNumeric = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      if (v !== "" && !/^\d+$/.test(v)) {
        setErrors(prev => ({ ...prev, [field]: t("mer.growthAi.wholeNumbersOnly") }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" }));
      setForm(prev => ({ ...prev, [field]: v }));
    };
  const run = async () => {
    const next: Record<string, string> = {};
    if (!form.sku.trim()) next.sku = t("mer.growthAi.enterASku");
    (["currentPrice", "costPrice", "candidatePrice"] as const).forEach(f => {
      if (!form[f] || Number(form[f]) < 1) next[f] = t("mer.growthAi.priceAtLeast1Vnd");
    });
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      setResult(await simulatePricing(orgId, { sku: form.sku.trim(),
        currentPrice: Number(form.currentPrice), costPrice: Number(form.costPrice),
        candidatePrice: Number(form.candidatePrice),
        monthlyVolume: form.monthlyVolume ? Number(form.monthlyVolume) : undefined }));
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  const field = (name: keyof typeof form, label: string, numericField = true) => (
    <FormGroup className="mb-3"><Label>{label} *</Label>
      <Input value={form[name]} invalid={!!errors[name]}
        onChange={numericField ? setNumeric(name)
          : e => setForm(prev => ({ ...prev, [name]: e.target.value }))} />
      {errors[name] && <div className="invalid-feedback d-block">{errors[name]}</div>}
    </FormGroup>
  );
  const moneyField = (
    name: "currentPrice" | "costPrice" | "candidatePrice",
    label: string,
  ) => (
    <FormGroup className="mb-3">
      <MoneyInput
        label={label}
        required
        value={form[name]}
        invalid={!!errors[name]}
        error={errors[name]}
        invalidMessage={t("mer.growthAi.wholeNumbersOnly")}
        onChange={raw => {
          setErrors(prev => ({ ...prev, [name]: "" }));
          setForm(prev => ({ ...prev, [name]: raw }));
        }}
      />
    </FormGroup>
  );
  return <Shell title={t("mer.growthAi.smartPricing")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.currentMargin"), value: result ? `${roundTo(result.marginNowPct)}%` : "—", icon: "ri-percent-line", color: "primary" },
      { label: t("mer.growthAi.candidateMargin"), value: result ? `${roundTo(result.marginCandidatePct)}%` : "—", icon: "ri-price-tag-3-line", color: "success" },
      { label: t("mer.growthAi.projectedMonthlyProfit"), value: result ? fmtVnd(result.projectedProfitCandidate) : "—", icon: "ri-money-dollar-circle-line", color: "info" },
      { label: t("mer.growthAi.pendingApprovals"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "warning" },
    ]} />
    <Row>
      <Col xl={5}><Card><CardBody>
        <h5 className="card-title">{t("mer.growthAi.simulateAPrice")}</h5>
        {field("sku", t("mer.growthAi.sku"), false)}
        {moneyField("currentPrice", t("mer.growthAi.currentPriceVnd"))}
        {moneyField("costPrice", t("mer.growthAi.costPriceVnd"))}
        {moneyField("candidatePrice", t("mer.growthAi.candidatePriceVnd"))}
        <FormGroup className="mb-3"><Label>{t("mer.growthAi.monthlyVolumeOptional")}</Label>
          <Input value={form.monthlyVolume} invalid={!!errors.monthlyVolume}
            onChange={setNumeric("monthlyVolume")} />
          {errors.monthlyVolume && <div className="invalid-feedback d-block">{errors.monthlyVolume}</div>}</FormGroup>
        <Button color="primary" disabled={busy} onClick={() => void run()}>
          {busy ? <Spinner size="sm" /> : t("mer.growthAi.simulate")}</Button>
      </CardBody></Card></Col>
      <Col xl={7}>
        {result
          ? <React.Fragment>
              <BarChartCard title={t("mer.growthAi.monthlyProfitCurrentVsCandidate")}
                labels={[t("mer.growthAi.current"), t("mer.growthAi.candidate")]}
                values={[result.projectedProfitNow, result.projectedProfitCandidate]}
                seriesName={t("mer.growthAi.profit")} format={v => fmtVnd(roundTo(v))} />
              <Card><CardBody>
                {result.lossBlocked
                  ? <Alert color="danger">{t("mer.growthAi.candidatePriceIsBelowCostThisLoss")}</Alert>
                  : <Alert color="success">{t("mer.growthAi.candidatePriceIsNotLossMakingIn")}</Alert>}
                <FieldList fields={[
                  { label: t("mer.growthAi.priceChange"), value: `${roundTo(result.priceChangePct)}%` },
                  { label: t("mer.growthAi.expectedDemandChange"), value: `${roundTo(result.demandChangePct)}%` },
                  { label: t("mer.growthAi.projectedMonthlyVolume"), value: fmtNum(Math.round(result.projectedMonthlyVolume)) },
                  { label: t("mer.growthAi.currentMonthlyProfit"), value: fmtVnd(result.projectedProfitNow) },
                ]} />
                {result.explanation.map((line, i) => <p key={i} className="text-muted mb-1">{line}</p>)}
              </CardBody></Card>
            </React.Fragment>
          : <Card><CardBody><p className="text-muted mb-0">{t("mer.growthAi.enterCurrentCostAndCandidatePricesTo")}</p>
            </CardBody></Card>}
      </Col>
    </Row>
  </Shell>;
}

function ModelsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(() => listAiModels(orgId), [orgId]);
  const models = newestFirst(data ?? [], m => m.createdAt);
  const rows = models.filter(m => matchesSearch(search, m.displayName, m.key, m.capability));
  const providerLabel = (provider: string) =>
    provider.toLowerCase().includes("mock")
      ? <StatusBadge color="warning">{t("mer.growthAi.noAiProviderConnected")}</StatusBadge>
      : provider;
  return <Shell title={t("mer.growthAi.aiModels")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.registeredModels"), value: fmtNum(models.length), icon: "ri-cpu-line", color: "primary" },
      { label: t("mer.growthAi.active"), value: fmtNum(models.filter(m => m.active).length), icon: "ri-play-line", color: "success" },
      { label: t("mer.growthAi.providerNotConnected"), value: fmtNum(models.filter(m => m.provider.toLowerCase().includes("mock")).length), icon: "ri-link-unlink", color: "warning" },
      { label: t("mer.growthAi.capabilities"), value: fmtNum(new Set(models.map(m => m.capability)).size), icon: "ri-apps-line", color: "info" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.inputCostByModel")}
      labels={models.slice(0, 8).map(m => m.displayName)}
      values={models.slice(0, 8).map(m => m.costPer1kInputTokens)}
      seriesName={t("₫ / 1.000 token", "VND / 1k tokens")} format={v => fmtVnd(roundTo(v))} />
    <CrudDataTable title={t("mer.growthAi.models")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("mer.growthAi.registerModel")}
      rowKey={m => m.id} emptyTitle={t("mer.growthAi.noModelsRegisteredYet")}
      columns={[
        { key: "name", header: t("mer.growthAi.model"), render: m => (
          <div><div className="fw-medium">{m.displayName}</div>
          <div className="text-muted fs-12">{m.key}</div></div>) },
        { key: "capability", header: t("mer.growthAi.capability"), render: m => m.capability },
        { key: "provider", header: t("mer.growthAi.provider"), render: m => providerLabel(m.provider) },
        { key: "cost", header: t("mer.growthAi.inputOutputCost"),
          render: m => `${fmtVnd(m.costPer1kInputTokens)} / ${fmtVnd(m.costPer1kOutputTokens)}` },
        { key: "status", header: t("mer.growthAi.status"), render: m =>
          <StatusBadge color={m.active ? "success" : "secondary"}>
            {m.active ? t("mer.growthAi.active") : t("mer.growthAi.paused")}</StatusBadge> },
      ]} />
    <CrudFormModal isOpen={open} title={t("mer.growthAi.registerAiModel")}
      fields={[
        { name: "displayName", label: t("mer.growthAi.displayName"), required: true },
        { name: "key", label: t("mer.growthAi.modelKey"), required: true,
          pattern: /^[a-z0-9][a-z0-9_-]*$/,
          patternMessage: t("mer.growthAi.modelKeyLowercaseDigitsDashes") },
        { name: "capability", label: t("mer.growthAi.capability"), type: "select", options: [
          { value: "command-parsing", label: t("mer.growthAi.commandParsing") },
          { value: "classification", label: t("mer.growthAi.classification") },
          { value: "content-generation", label: t("mer.growthAi.contentGeneration") },
          { value: "forecasting", label: t("mer.growthAi.forecasting") },
          { value: "payments", label: t("mer.growthAi.payments") }] },
        { name: "costIn", label: t("mer.growthAi.inputCostVnd1kTokens"), type: "number", required: true, min: 0, col: 6 },
        { name: "costOut", label: t("mer.growthAi.outputCostVnd1kTokens"), type: "number", required: true, min: 0, col: 6 },
      ]}
      initialValues={{ capability: "classification", costIn: "0", costOut: "0" }}
      onClose={() => setOpen(false)}
      onSubmit={async v => {
        await registerAiModel(orgId, { key: String(v.key), displayName: String(v.displayName),
          capability: String(v.capability), costPer1kInputTokens: num(v.costIn),
          costPer1kOutputTokens: num(v.costOut) });
        notifySuccess(t("mer.growthAi.modelRegistered")); await reload();
      }} />
  </Shell>;
}

function PromptsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(() => listPrompts(orgId), [orgId]);
  const prompts = newestFirst(data ?? [], p => p.createdAt);
  const rows = prompts.filter(p => matchesSearch(search, p.key, p.template));
  const series = lastDaysSeries(prompts, p => p.createdAt);
  return <Shell title={t("mer.growthAi.aiPromptTemplates")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.promptTemplates"), value: fmtNum(prompts.length), icon: "ri-file-text-line", color: "primary" },
      { label: t("mer.growthAi.active"), value: fmtNum(prompts.filter(p => p.active).length), icon: "ri-play-line", color: "success" },
      { label: t("mer.growthAi.latestVersion"), value: fmtNum(Math.max(0, ...prompts.map(p => p.version))), icon: "ri-git-branch-line", color: "info" },
      { label: t("mer.growthAi.templateKeys"), value: fmtNum(new Set(prompts.map(p => p.key)).size), icon: "ri-key-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.promptsCreatedLast14Days")}
      labels={series.labels} values={series.values} seriesName={t("mer.growthAi.prompts")} />
    <CrudDataTable title={t("mer.growthAi.promptTemplates3ad4")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("mer.growthAi.addPrompt")}
      rowKey={p => p.id} emptyTitle={t("mer.growthAi.noPromptTemplatesYet")}
      columns={[
        { key: "key", header: t("mer.growthAi.key"), render: p => <span className="fw-medium">{p.key}</span> },
        { key: "version", header: t("mer.growthAi.version"), render: p => `v${p.version}` },
        { key: "template", header: t("mer.growthAi.template"), render: p =>
          p.template.length > 90 ? `${p.template.slice(0, 90)}…` : p.template },
        { key: "status", header: t("mer.growthAi.status"), render: p =>
          <StatusBadge color={p.active ? "success" : "secondary"}>
            {p.active ? t("mer.growthAi.active") : t("mer.growthAi.superseded")}</StatusBadge> },
        { key: "created", header: t("mer.growthAi.created"), render: p => fmtTime(p.createdAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("mer.growthAi.addPromptTemplate")}
      fields={[
        { name: "key", label: t("mer.growthAi.templateKey"), required: true,
          pattern: /^[a-z0-9][a-z0-9_-]*$/,
          patternMessage: t("mer.growthAi.keyLowercaseDigitsDashes") },
        { name: "template", label: t("mer.growthAi.template895f"), type: "textarea", required: true,
          helpText: t("mer.growthAi.reRegisteringTheSameKeyCreatesA") },
      ]}
      initialValues={{}} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await registerPrompt(orgId, { key: String(v.key), template: String(v.template) });
        notifySuccess(t("mer.growthAi.promptSaved")); await reload();
      }} />
  </Shell>;
}

function UsageView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => getUsageSummary(orgId), [orgId]);
  const byOperation = [...(data?.byOperation ?? [])].sort((a, b) => b.cost - a.cost);
  const rows = byOperation.filter(o => matchesSearch(search, o.operation));
  return <Shell title={t("mer.growthAi.aiUsage")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.totalAiCost"), value: fmtVnd(data?.totalCost ?? 0), icon: "ri-money-dollar-circle-line", color: "primary" },
      { label: t("mer.growthAi.aiCalls"), value: fmtNum(data?.totalCalls ?? 0), icon: "ri-phone-line", color: "info" },
      { label: t("mer.growthAi.inputTokens"), value: fmtNum(data?.totalInputTokens ?? 0), icon: "ri-arrow-right-line", color: "warning" },
      { label: t("mer.growthAi.outputTokens"), value: fmtNum(data?.totalOutputTokens ?? 0), icon: "ri-arrow-left-line", color: "success" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.costByModel")}
      labels={(data?.byModel ?? []).slice(0, 8).map(m => m.modelKey)}
      values={(data?.byModel ?? []).slice(0, 8).map(m => m.cost)}
      seriesName={t("mer.growthAi.cost")} format={v => fmtVnd(roundTo(v))} />
    <CrudDataTable title={t("mer.growthAi.usageByOperation")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      rowKey={o => o.operation} emptyTitle={t("mer.growthAi.noAiUsageYet")}
      columns={[
        { key: "operation", header: t("mer.growthAi.operation"), render: o => <span className="fw-medium">{o.operation}</span> },
        { key: "calls", header: t("mer.growthAi.calls"), render: o => fmtNum(o.calls) },
        { key: "cost", header: t("mer.growthAi.cost"), render: o => fmtVnd(o.cost) },
      ]} />
  </Shell>;
}

function PolicyView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const { data, error, loading, reload } = useLoad(() => getAiPolicy(orgId), [orgId]);
  const [form, setForm] = useState<TenantAiPolicy | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(data); }, [data]);
  const save = async () => {
    if (!form) return;
    setBusy(true);
    try {
      await updateAiPolicy(orgId, { killSwitch: form.killSwitch,
        minConfidenceToExecute: form.minConfidenceToExecute,
        inboxAutomationLevel: form.inboxAutomationLevel,
        inboxAutoSendMinConfidence: form.inboxAutoSendMinConfidence });
      notifySuccess(t("mer.growthAi.aiPolicySaved")); await reload();
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  return <Shell title={t("mer.growthAi.aiSafetyPolicy")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.emergencyStop"), value: form?.killSwitch ? t("mer.growthAi.on") : t("mer.growthAi.off"), icon: "ri-stop-circle-line", color: form?.killSwitch ? "danger" : "success" },
      { label: t("mer.growthAi.executionConfidenceThreshold"), value: form ? pct(form.minConfidenceToExecute) : "—", icon: "ri-shield-check-line", color: "primary" },
      { label: t("mer.growthAi.inboxAutomation"), value: form?.inboxAutomationLevel === "auto" ? t("mer.growthAi.autoSend") : form?.inboxAutomationLevel === "draft" ? t("mer.growthAi.draftForApproval") : t("mer.growthAi.suggestOnly"), icon: "ri-mail-line", color: "info" },
      { label: t("mer.growthAi.autoSendThreshold"), value: form ? pct(form.inboxAutoSendMinConfidence) : "—", icon: "ri-send-plane-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    {form?.killSwitch && <Alert color="danger">{t("mer.growthAi.emergencyStopIsOnAllAiAction")}</Alert>}
    <Card><CardBody>
      <h5 className="card-title">{t("mer.growthAi.policySettings")}</h5>
      {loading || !form ? <Spinner size="sm" /> : <React.Fragment>
        <FormGroup className="mb-3">
          <div className="form-check form-switch form-switch-md">
            <Input type="checkbox" className="form-check-input" id="kill-switch"
              checked={form.killSwitch}
              onChange={e => setForm({ ...form, killSwitch: e.target.checked })} />
            <Label className="form-check-label" for="kill-switch">
              {t("mer.growthAi.emergencyStopAllAiActions")}</Label>
          </div>
        </FormGroup>
        <Row>
          <Col md={4}><FormGroup className="mb-3">
            <Label>{t("mer.growthAi.executionConfidenceThreshold6058")}</Label>
            <Input type="number" min={0} max={100} value={roundTo(form.minConfidenceToExecute * 100)}
              onChange={e => setForm({ ...form,
                minConfidenceToExecute: Math.min(100, Math.max(0, Number(e.target.value) || 0)) / 100 })} />
          </FormGroup></Col>
          <Col md={4}><FormGroup className="mb-3">
            <Label>{t("mer.growthAi.aiInboxAutomation")}</Label>
            <Input type="select" value={form.inboxAutomationLevel}
              onChange={e => setForm({ ...form,
                inboxAutomationLevel: e.target.value as TenantAiPolicy["inboxAutomationLevel"] })}>
              <option value="suggest">{t("mer.growthAi.suggestRepliesOnly")}</option>
              <option value="draft">{t("mer.growthAi.draftForApproval336c")}</option>
              <option value="auto">{t("mer.growthAi.autoSendWhenConfident")}</option>
            </Input>
          </FormGroup></Col>
          <Col md={4}><FormGroup className="mb-3">
            <Label>{t("mer.growthAi.autoSendConfidenceThreshold")}</Label>
            <Input type="number" min={0} max={100} value={roundTo(form.inboxAutoSendMinConfidence * 100)}
              onChange={e => setForm({ ...form,
                inboxAutoSendMinConfidence: Math.min(100, Math.max(0, Number(e.target.value) || 0)) / 100 })} />
          </FormGroup></Col>
        </Row>
        <Button color="primary" disabled={busy} onClick={() => void save()}>
          {busy ? <Spinner size="sm" /> : t("mer.growthAi.savePolicy")}</Button>
      </React.Fragment>}
    </CardBody></Card>
  </Shell>;
}

function IncidentsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(
    async () => (await listAiIncidents(orgId)).items, [orgId]);
  const incidents = newestFirst(data ?? [], i => i.createdAt);
  const kindLabel = (i: AiIncident) => ({
    "execution-failed": t("mer.growthAi.executionFailed"),
    "low-confidence-blocked": t("mer.growthAi.blockedLowConfidence"),
    "kill-switch-blocked": t("mer.growthAi.blockedEmergencyStop"),
    "operator-report": t("mer.growthAi.operatorReport"),
  }[i.kind] ?? enumLabel(t, i.kind));
  const rows = incidents.filter(i => matchesSearch(search, localizeRecordText(t, i, "detail"), kindLabel(i)));
  const series = lastDaysSeries(incidents, i => i.createdAt);
  return <Shell title={t("mer.growthAi.aiIncidents")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.totalIncidents"), value: fmtNum(incidents.length), icon: "ri-error-warning-line", color: "danger" },
      { label: t("mer.growthAi.executionFailures"), value: fmtNum(incidents.filter(i => i.kind === "execution-failed").length), icon: "ri-close-circle-line", color: "warning" },
      { label: t("mer.growthAi.safetyBlocks"), value: fmtNum(incidents.filter(i => i.kind.includes("blocked")).length), icon: "ri-shield-line", color: "info" },
      { label: t("mer.growthAi.operatorReports"), value: fmtNum(incidents.filter(i => i.kind === "operator-report").length), icon: "ri-user-voice-line", color: "primary" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.aiIncidentsLast14Days")}
      labels={series.labels} values={series.values} seriesName={t("mer.growthAi.incidents")} />
    <CrudDataTable title={t("mer.growthAi.incidentLog")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("mer.growthAi.reportIncident")}
      rowKey={i => i.id} emptyTitle={t("mer.growthAi.noAiIncidentsYet")}
      columns={[
        { key: "kind", header: t("mer.growthAi.kind95ac"), render: i =>
          <StatusBadge color="danger">{kindLabel(i)}</StatusBadge> },
        { key: "detail", header: t("mer.growthAi.detail"), render: i => localizeRecordText(t, i, "detail") },
        { key: "created", header: t("mer.growthAi.time"), render: i => fmtTime(i.createdAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("mer.growthAi.reportAiIncident")}
      fields={[{ name: "detail", label: t("mer.growthAi.incidentDetail"), type: "textarea", required: true }]}
      initialValues={{}} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await reportAiIncident(orgId, String(v.detail));
        notifySuccess(t("mer.growthAi.incidentRecorded")); await reload();
      }} />
  </Shell>;
}

function CommandsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [text, setText] = useState(""); const [error, setError] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { actions, loading, reload } = useActions(orgId);
  const submit = async () => {
    if (!text.trim()) { setError(t("mer.growthAi.enterACommand")); return; }
    setBusy(true);
    try {
      const r = await submitGrowthCommand(orgId, text.trim());
      setResult(r.status === "drafted"
        ? t("mer.growthAi.draftedActionValueIntoTheApprovalQueue", { v0: r.action ? localizeRecordText(t, r.action, "title") : "" })
        : (r.question ?? t("mer.growthAi.moreInformationIsNeeded")));
      await reload();
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  return <Shell title={t("mer.growthAi.naturalLanguageCommands")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.pendingApprovals"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "warning" },
      { label: t("mer.growthAi.executed"), value: fmtNum(actions.filter(a => a.status === "executed").length), icon: "ri-check-double-line", color: "success" },
      { label: t("mer.growthAi.suggestionsOnly"), value: fmtNum(actions.filter(a => a.status === "suggested").length), icon: "ri-lightbulb-line", color: "info" },
      { label: t("mer.growthAi.totalAiActions"), value: fmtNum(actions.length), icon: "ri-robot-line", color: "primary" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("mer.growthAi.commandTheGrowthAssistant")}</h5>
      <p className="text-muted">{t("mer.growthAi.exampleOrder50Sku001FromSupplier")}</p>
      <div className="d-flex gap-2">
        <Input value={text} invalid={!!error}
          placeholder={t("mer.growthAi.typeYourCommand")}
          onChange={e => { setText(e.target.value); setError(""); }} />
        <Button color="primary" disabled={busy} onClick={() => void submit()}>
          {busy ? <Spinner size="sm" /> : t("mer.growthAi.send")}</Button>
      </div>
      {error && <div className="invalid-feedback d-block">{error}</div>}
      {result && <Alert color="info" className="mt-3 mb-0">{result}</Alert>}
    </CardBody></Card>
    <ActionQueue orgId={orgId} actions={actions} loading={loading} reload={reload} />
  </Shell>;
}

function SeasonalEventsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<SeasonalEvent | null>(null);
  const { data, error, loading, reload } = useLoad(() => listSeasonalEvents(orgId), [orgId]);
  const events = [...(data ?? [])].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const rows = events.filter(e => matchesSearch(search, e.name));
  return <Shell title={t("mer.growthAi.seasonalEvents")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.seasonalEvents"), value: fmtNum(events.length), icon: "ri-calendar-event-line", color: "primary" },
      { label: t("mer.growthAi.highestDemandFactor"), value: events.length ? `×${Math.max(...events.map(e => e.upliftFactor))}` : "—", icon: "ri-line-chart-line", color: "success" },
      { label: t("mer.growthAi.upcomingEvents"), value: fmtNum(events.filter(e => e.endDate >= new Date().toISOString().slice(0, 10)).length), icon: "ri-time-line", color: "info" },
      { label: t("mer.growthAi.averageFactor"), value: events.length ? `×${formatDecimalPlain(events.reduce((s, e) => s + e.upliftFactor, 0) / events.length, i18n.language, 2)}` : "—", icon: "ri-percent-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.demandFactorByEvent")}
      labels={events.slice(0, 8).map(e => e.name)}
      values={events.slice(0, 8).map(e => e.upliftFactor)}
      seriesName={t("mer.growthAi.demandFactor")} />
    <CrudDataTable title={t("mer.growthAi.seasonalCalendar")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("mer.growthAi.addEvent")}
      rowKey={e => e.id} emptyTitle={t("mer.growthAi.noSeasonalEventsYet")}
      columns={[
        { key: "name", header: t("mer.growthAi.event"), render: e => <span className="fw-medium">{e.name}</span> },
        { key: "period", header: t("mer.growthAi.period"), render: e => `${e.startDate} – ${e.endDate}` },
        { key: "uplift", header: t("mer.growthAi.demandFactor"), render: e => `×${e.upliftFactor}` },
        { key: "actions", header: "", render: e => <CrudRowActions actions={[
          { label: t("mer.growthAi.deleteEvent"), icon: "ri-delete-bin-line", color: "danger",
            onClick: () => setDeleting(e) },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open} title={t("mer.growthAi.addSeasonalEvent")}
      fields={[
        { name: "name", label: t("mer.growthAi.eventName"), required: true },
        { name: "startDate", label: t("mer.growthAi.startDate"), type: "date", required: true, col: 6 },
        { name: "endDate", label: t("mer.growthAi.endDate"), type: "date", required: true, col: 6,
          validate: (v, values) => v && String(values.startDate) && v < String(values.startDate)
            ? t("mer.growthAi.endDateMustBeAfterStartDate") : null },
        { name: "upliftFactor", label: t("mer.growthAi.demandFactor1Normal"),
          type: "number", required: true, min: 0, step: "0.1" },
      ]}
      initialValues={{ upliftFactor: "1.5" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createSeasonalEvent(orgId, { name: String(v.name),
          startDate: String(v.startDate), endDate: String(v.endDate),
          upliftFactor: Number(v.upliftFactor) });
        notifySuccess(t("mer.growthAi.seasonalEventAdded")); await reload();
      }} />
    <DeleteConfirmModal isOpen={!!deleting} title={t("mer.growthAi.deleteSeasonalEvent")}
      message={deleting ? t("mer.growthAi.eventValueWillBeRemovedFromThe", { v0: deleting.name }) : ""}
      onClose={() => setDeleting(null)}
      onConfirm={async () => { if (deleting) { await deleteSeasonalEvent(orgId, deleting.id);
        notifySuccess(t("mer.growthAi.eventDeleted")); await reload(); } }} />
  </Shell>;
}

function InboxView() {
  const { t } = useTranslation();
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(
    async () => (await listInboxMessages(orgId)).items, [orgId]);
  const messages = newestFirst(data ?? [], (m: any) => m.createdAt ?? 0);
  const intentLabel = (intent: string) => ({
    "price-ask": t("mer.growthAi.priceQuestion"), "order-intent": t("mer.growthAi.orderIntent"),
    complaint: t("mer.growthAi.complaint"), "shipping-ask": t("mer.growthAi.shippingQuestion"),
    greeting: t("mer.growthAi.greeting"), other: t("mer.growthAi.other"),
  }[intent] ?? enumLabel(t, intent));
  const statusLabel = (status: string): [string, CrudBadgeColor] => ({
    drafted: [t("mer.growthAi.replyDrafted"), "info"],
    queued: [t("mer.growthAi.queuedForApproval"), "warning"],
    "auto-sent": [t("mer.growthAi.autoSent"), "success"],
    replied: [t("mer.growthAi.replied"), "success"],
    ignored: [t("mer.growthAi.ignored"), "secondary"],
  }[status] as [string, CrudBadgeColor] ?? [enumLabel(t, status), "secondary"]);
  const rows = messages.filter((m: any) => matchesSearch(search, m.text, intentLabel(m.intent)));
  const series = lastDaysSeries(messages, (m: any) => m.createdAt ?? 0);
  return <Shell title={t("mer.growthAi.aiInbox6a85")}>
    <KpiRow kpis={[
      { label: t("mer.growthAi.classifiedMessages"), value: fmtNum(messages.length), icon: "ri-mail-line", color: "primary" },
      { label: t("mer.growthAi.awaitingReplyApproval"), value: fmtNum(messages.filter((m: any) => m.status === "queued").length), icon: "ri-time-line", color: "warning" },
      { label: t("mer.growthAi.complaintsNeedingAHuman"), value: fmtNum(messages.filter((m: any) => m.sensitive).length), icon: "ri-alarm-warning-line", color: "danger" },
      { label: t("mer.growthAi.replied"), value: fmtNum(messages.filter((m: any) => m.status === "replied" || m.status === "auto-sent").length), icon: "ri-check-double-line", color: "success" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.growthAi.classifiedMessagesLast14Days")}
      labels={series.labels} values={series.values} seriesName={t("mer.growthAi.messages")} />
    <CrudDataTable title={t("mer.growthAi.aiInbox")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("mer.growthAi.searchContentIntent")}
      rowKey={(m: any) => m.id} emptyTitle={t("mer.growthAi.noAiInboxMessagesYet")}
      columns={[
        { key: "channel", header: t("mer.growthAi.channel"), render: (m: any) => m.channel },
        { key: "text", header: t("mer.growthAi.customerMessage"), render: (m: any) => m.text },
        { key: "intent", header: t("mer.growthAi.intent"), render: (m: any) => intentLabel(m.intent) },
        { key: "confidence", header: t("mer.growthAi.confidence"), render: (m: any) => pct(m.confidence ?? 0) },
        { key: "status", header: t("mer.growthAi.status"), render: (m: any) => {
          const [label, color] = statusLabel(m.status);
          return <StatusBadge color={color}>{label}</StatusBadge>; } },
        { key: "created", header: t("mer.growthAi.time"), render: (m: any) => fmtTime(m.createdAt) },
      ]} />
  </Shell>;
}

const VIEWS: Record<string, () => React.ReactElement> = {
  owner: OwnerView,
  forecasts: ForecastsView,
  pricing: PricingView,
  models: ModelsView,
  prompts: PromptsView,
  usage: UsageView,
  policy: PolicyView,
  incidents: IncidentsView,
  commands: CommandsView,
  "seasonal-events": SeasonalEventsView,
  inbox: InboxView,
};

export default function GrowthAiSection({ section }: { section: string }) {
  if (section === "actions") return <ActionsView />;
  const View = VIEWS[section] ?? OwnerView;
  return <View />;
}
