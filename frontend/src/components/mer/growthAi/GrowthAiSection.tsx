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
  BarChartCard, DetailModal, FieldList, KpiRow, lastDaysSeries,
  matches, newestFirst, pageSlice, t,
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

const num = (v: string | boolean | undefined) => Number(v ?? 0) || 0;
const pct = (v: number) => `${Math.round(v * 100)}%`;

function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await loader()); setError(null); }
    catch (e) { setError(errText(e, t("Không tải được dữ liệu.", "Could not load data."))); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload };
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={title} pageTitle={t("Tăng trưởng · AI", "Growth · AI")} />
      <CrudToastContainer />
      {children}
    </div></div>
  );
}

const ACTION_STATUS: Record<GrowthAction["status"], [string, CrudBadgeColor]> = {
  pending: [t("Chờ phê duyệt", "Pending approval"), "warning"],
  suggested: [t("Chỉ gợi ý", "Suggestion only"), "info"],
  approved: [t("Đã phê duyệt", "Approved"), "primary"],
  rejected: [t("Đã từ chối", "Rejected"), "secondary"],
  executed: [t("Đã thực thi", "Executed"), "success"],
  failed: [t("Thực thi thất bại", "Execution failed"), "danger"],
};
const KIND_LABEL: Record<string, string> = {
  "purchase-order.create": t("Tạo đơn nhập hàng", "Create purchase order"),
  "journal.post": t("Ghi sổ kế toán", "Post journal"),
  "document.book": t("Ghi nhận chứng từ", "Book document"),
  "inbox.reply": t("Trả lời khách hàng", "Reply to customer"),
  "price.change": t("Thay đổi giá", "Price change"),
  "stock.transfer": t("Điều chuyển hàng", "Stock transfer"),
  "social.publish": t("Đăng bài mạng xã hội", "Publish social post"),
  "customer.winback-offer": t("Ưu đãi kéo khách quay lại", "Winback offer"),
};
const SOURCE_LABEL: Record<string, string> = {
  forecast: t("Dự báo nhu cầu", "Forecast"), command: t("Lệnh ngôn ngữ tự nhiên", "Command"),
  inbox: t("Hộp thư AI", "AI inbox"), document: t("Chứng từ", "Document"),
  pricing: t("Định giá", "Pricing"), transfer: t("Điều chuyển", "Transfer"),
  reconciliation: t("Đối soát", "Reconciliation"), social: t("Mạng xã hội", "Social"),
  cdp: t("Phân khúc khách hàng", "Customer segments"),
};

function ActionQueue({ orgId, actions, loading, reload }: {
  orgId: string; actions: GrowthAction[]; loading: boolean; reload: () => Promise<void>;
}) {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [detail, setDetail] = useState<GrowthAction | null>(null);
  const [rejecting, setRejecting] = useState<GrowthAction | null>(null);
  const rows = actions.filter(a =>
    (!statusFilter || a.status === statusFilter) &&
    matches(search, a.title, a.explanation, KIND_LABEL[a.kind]));
  const decide = async (a: GrowthAction, kind: "approve" | "reject", note?: string) => {
    if (kind === "approve") await approveGrowthAction(orgId, a.id);
    else await rejectGrowthAction(orgId, a.id, note);
    notifySuccess(kind === "approve"
      ? t("Đã phê duyệt và thực thi hành động.", "Action approved and executed.")
      : t("Đã từ chối hành động.", "Action rejected."));
    setDetail(null); await reload();
  };
  return <React.Fragment>
    <CrudDataTable title={t("Hàng đợi hành động AI", "AI action queue")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo tiêu đề, lý do…", "Search title, explanation…")}
      toolbar={<Input type="select" style={{ width: 200 }} value={statusFilter}
        onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
        <option value="">{t("Mọi trạng thái", "All statuses")}</option>
        {Object.entries(ACTION_STATUS).map(([k, [label]]) =>
          <option key={k} value={k}>{label}</option>)}
      </Input>}
      rowKey={a => a.id} onRowClick={setDetail}
      emptyTitle={t("Chưa có hành động AI nào", "No AI actions yet")}
      emptyHint={t("Hành động do AI soạn sẽ chờ bạn phê duyệt tại đây trước khi thực thi.",
        "AI-drafted actions wait here for your approval before executing.")}
      columns={[
        { key: "title", header: t("Hành động", "Action"), render: a => (
          <div><div className="fw-medium">{a.title}</div>
          <div className="text-muted fs-12">{KIND_LABEL[a.kind] ?? a.kind} · {SOURCE_LABEL[a.source] ?? a.source}</div></div>) },
        { key: "confidence", header: t("Độ tin cậy", "Confidence"), render: a => pct(a.confidence) },
        { key: "status", header: t("Trạng thái", "Status"), render: a =>
          <StatusBadge color={ACTION_STATUS[a.status][1]}>{ACTION_STATUS[a.status][0]}</StatusBadge> },
        { key: "created", header: t("Ngày soạn", "Drafted"), render: a => fmtTime(a.createdAt) },
        { key: "actions", header: "", render: a => <CrudRowActions actions={[
          { label: t("Xem chi tiết", "View details"), icon: "ri-eye-line", onClick: () => setDetail(a) },
          { label: t("Phê duyệt & thực thi", "Approve & execute"), icon: "ri-check-line",
            hidden: a.status !== "pending",
            onClick: () => void decide(a, "approve").catch(e => notifyError(e)) },
          { label: t("Từ chối", "Reject"), icon: "ri-close-line", color: "danger",
            hidden: a.status !== "pending" && a.status !== "suggested",
            onClick: () => setRejecting(a) },
        ]} /> },
      ]} />
    <DetailModal isOpen={!!detail} title={detail?.title ?? ""} onClose={() => setDetail(null)}
      footer={detail && detail.status === "pending" && <React.Fragment>
        <Button color="danger" onClick={() => setRejecting(detail)}>{t("Từ chối", "Reject")}</Button>
        <Button color="success" onClick={() => void decide(detail, "approve").catch(e => notifyError(e))}>
          {t("Phê duyệt & thực thi", "Approve & execute")}</Button>
      </React.Fragment>}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("Loại hành động", "Kind"), value: KIND_LABEL[detail.kind] ?? detail.kind },
          { label: t("Nguồn", "Source"), value: SOURCE_LABEL[detail.source] ?? detail.source },
          { label: t("Độ tin cậy", "Confidence"), value: pct(detail.confidence) },
          { label: t("Trạng thái", "Status"), value:
            <StatusBadge color={ACTION_STATUS[detail.status][1]}>{ACTION_STATUS[detail.status][0]}</StatusBadge> },
          { label: t("Ngày soạn", "Drafted"), value: fmtTime(detail.createdAt) },
        ]} />
        <h6>{t("Lý do AI đề xuất", "Why the AI proposes this")}</h6>
        <p>{detail.explanation}</p>
        {!detail.executable && detail.status === "suggested" && (
          <Alert color="info" className="mb-0">{t(
            "Độ tin cậy dưới ngưỡng chính sách nên đây chỉ là gợi ý, chưa thể phê duyệt thực thi.",
            "Confidence is below the policy threshold, so this is a suggestion only and cannot be approved for execution.")}</Alert>)}
        {detail.executionError && <Alert color="danger" className="mb-0">{detail.executionError}</Alert>}
        {detail.decisionNote && <p className="text-muted mb-0">
          {t("Ghi chú quyết định", "Decision note")}: {detail.decisionNote}</p>}
      </React.Fragment>}
    </DetailModal>
    <CrudFormModal isOpen={!!rejecting} title={t("Từ chối hành động AI", "Reject AI action")}
      fields={[{ name: "note", label: t("Lý do từ chối", "Reason"), type: "textarea" }]}
      initialValues={{}} onClose={() => setRejecting(null)}
      onSubmit={async v => { if (rejecting) await decide(rejecting, "reject", String(v.note ?? "") || undefined); }} />
  </React.Fragment>;
}

function useActions(orgId: string) {
  const state = useLoad(async () => (await listGrowthActions(orgId)).items, [orgId]);
  return { ...state, actions: newestFirst(state.data ?? [], a => a.createdAt) };
}

function OwnerView() {
  const orgId = useOrgId(growthAiOrgId);
  const { data: overview, error } = useLoad(() => getOwnerOverview(orgId), [orgId]);
  const { actions, loading, reload } = useActions(orgId);
  const byStatus = Object.keys(ACTION_STATUS).map(k => ({
    label: ACTION_STATUS[k as GrowthAction["status"]][0],
    value: actions.filter(a => a.status === k).length,
  }));
  return <Shell title={t("Tổng quan tăng trưởng", "Growth overview")}>
    <KpiRow kpis={[
      { label: t("Doanh thu hôm nay", "Revenue today"), value: fmtVnd(overview?.revenueToday ?? 0), icon: "ri-money-dollar-circle-line", color: "success", hint: `${fmtNum(overview?.ordersToday ?? 0)} ${t("đơn hôm nay", "orders today")}` },
      { label: t("Hành động chờ phê duyệt", "Pending approvals"), value: fmtNum(overview?.pendingActions ?? 0), icon: "ri-time-line", color: "warning" },
      { label: t("Mặt hàng sắp hết hàng", "Low-stock items"), value: fmtNum(overview?.lowStockSkus ?? 0), icon: "ri-archive-line", color: "danger" },
      { label: t("Khách nguy cơ rời bỏ cao", "High churn-risk customers"), value: fmtNum(overview?.churnHighRisk ?? 0), icon: "ri-user-unfollow-line", color: "info" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Hành động AI theo trạng thái", "AI actions by status")}
      labels={byStatus.map(s => s.label)} values={byStatus.map(s => s.value)}
      seriesName={t("Hành động", "Actions")} />
    <ActionQueue orgId={orgId} actions={actions} loading={loading} reload={reload} />
  </Shell>;
}

function ActionsView() {
  const orgId = useOrgId(growthAiOrgId);
  const { actions, loading, error, reload } = useActions(orgId);
  const series = lastDaysSeries(actions, a => a.createdAt);
  return <Shell title={t("Hàng đợi hành động AI", "AI action queue")}>
    <KpiRow kpis={[
      { label: t("Chờ phê duyệt", "Pending approval"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "warning" },
      { label: t("Chỉ gợi ý", "Suggestions only"), value: fmtNum(actions.filter(a => a.status === "suggested").length), icon: "ri-lightbulb-line", color: "info" },
      { label: t("Đã thực thi", "Executed"), value: fmtNum(actions.filter(a => a.status === "executed").length), icon: "ri-check-double-line", color: "success" },
      { label: t("Thực thi thất bại", "Failed"), value: fmtNum(actions.filter(a => a.status === "failed").length), icon: "ri-error-warning-line", color: "danger" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Hành động AI soạn mới 14 ngày", "AI actions drafted, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Hành động", "Actions")} />
    <ActionQueue orgId={orgId} actions={actions} loading={loading} reload={reload} />
  </Shell>;
}

function ForecastsView() {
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
        setErrors(prev => ({ ...prev, [field]: t("Chỉ nhập số nguyên.", "Whole numbers only.") }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" })); setter(v);
    };
  const doRun = async () => {
    const next: Record<string, string> = {};
    if (!windowDays || Number(windowDays) < 7) next.windowDays = t("Cửa sổ phân tích từ 7 ngày.", "Analysis window at least 7 days.");
    if (!horizonDays || Number(horizonDays) < 1) next.horizonDays = t("Thời gian dự báo từ 1 ngày.", "Horizon at least 1 day.");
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
  const rows = skus.filter(s => matches(search, s.sku));
  const top = [...skus].sort((a, b) => b.totalForecast - a.totalForecast).slice(0, 8);
  return <Shell title={t("Dự báo nhu cầu", "Demand forecast")}>
    <KpiRow kpis={[
      { label: t("Mặt hàng được dự báo", "Items forecast"), value: fmtNum(skus.length), icon: "ri-line-chart-line", color: "primary" },
      { label: t("Nguy cơ hết hàng", "Stock-out risks"), value: fmtNum(run?.stockRisks.length ?? 0), icon: "ri-archive-line", color: "danger" },
      { label: t("Đề xuất nhập hàng", "Reorder suggestions"), value: fmtNum(skus.filter(s => s.suggestedOrderQuantity > 0).length), icon: "ri-shopping-cart-line", color: "warning" },
      { label: t("Hành động chờ phê duyệt", "Pending approvals"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "info" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("Chạy dự báo từ dữ liệu bán hàng thật", "Run forecast on real sales data")}</h5>
      <Row>
        <Col md={4}><FormGroup className="mb-3"><Label>{t("Cửa sổ phân tích (ngày)", "Analysis window (days)")}</Label>
          <Input value={windowDays} invalid={!!errors.windowDays} onChange={numeric(setWindowDays, "windowDays")} />
          {errors.windowDays && <div className="invalid-feedback d-block">{errors.windowDays}</div>}</FormGroup></Col>
        <Col md={4}><FormGroup className="mb-3"><Label>{t("Dự báo tới (ngày)", "Forecast horizon (days)")}</Label>
          <Input value={horizonDays} invalid={!!errors.horizonDays} onChange={numeric(setHorizonDays, "horizonDays")} />
          {errors.horizonDays && <div className="invalid-feedback d-block">{errors.horizonDays}</div>}</FormGroup></Col>
        <Col md={4} className="d-flex align-items-end mb-3">
          <Button color="primary" disabled={busy} onClick={() => void doRun()}>
            {busy ? <Spinner size="sm" /> : t("Chạy dự báo", "Run forecast")}</Button>
          {run && <Button color="light" className="ms-2" onClick={async () => {
            try { await createReorderProposals(orgId, run.id);
              notifySuccess(t("Đã soạn đề xuất nhập hàng vào hàng đợi phê duyệt.",
                "Reorder proposals drafted into the approval queue."));
            } catch (e) { notifyError(e); }
          }}>{t("Soạn đề xuất nhập hàng", "Draft reorder proposals")}</Button>}
        </Col>
      </Row>
      {run?.backtest && <Alert color={run.backtest.passed ? "success" : "warning"} className="mb-0">
        {t(`Kiểm chứng ngược ${run.backtest.holdoutDays} ngày: sai số trung bình ${pct(run.backtest.mape)} (ngưỡng ${pct(run.backtest.threshold)}) — ${run.backtest.passed ? "đạt" : "chưa đạt"}.`,
           `Backtest over ${run.backtest.holdoutDays} days: mean error ${pct(run.backtest.mape)} (threshold ${pct(run.backtest.threshold)}) — ${run.backtest.passed ? "passed" : "not passed"}.`)}
      </Alert>}
    </CardBody></Card>
    {run && <React.Fragment>
      <BarChartCard title={t("Nhu cầu dự báo theo mặt hàng", "Forecast demand by item")}
        labels={top.map(s => s.sku)} values={top.map(s => Math.round(s.totalForecast))}
        seriesName={t("Số lượng dự báo", "Forecast quantity")} />
      <CrudDataTable title={t("Kết quả dự báo", "Forecast results")}
        rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
        onPageChange={setPage} searchValue={search}
        onSearchChange={v => { setSearch(v); setPage(1); }}
        searchPlaceholder={t("Tìm theo mã sản phẩm…", "Search SKU…")}
        rowKey={s => s.sku} emptyTitle={t("Chưa có dữ liệu bán hàng để dự báo", "No sales data to forecast yet")}
        columns={[
          { key: "sku", header: t("Mã sản phẩm", "SKU"), render: s => <span className="fw-medium">{s.sku}</span> },
          { key: "baseline", header: t("Bán trung bình/ngày", "Avg sales/day"), render: s => fmtNum(Math.round(s.baselineDailySales * 10) / 10) },
          { key: "forecast", header: t("Nhu cầu dự báo", "Forecast demand"), render: s => fmtNum(Math.round(s.totalForecast)) },
          { key: "available", header: t("Tồn khả dụng", "Available"), render: s => fmtNum(s.available) },
          { key: "cover", header: t("Số ngày đủ hàng", "Days of cover"), render: s =>
            s.daysOfCover === null ? "—" : fmtNum(Math.round(s.daysOfCover)) },
          { key: "suggested", header: t("Đề xuất nhập", "Suggested order"), render: s => fmtNum(s.suggestedOrderQuantity) },
          { key: "confidence", header: t("Độ tin cậy", "Confidence"), render: s => pct(s.confidence) },
        ]} />
    </React.Fragment>}
  </Shell>;
}

function PricingView() {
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
        setErrors(prev => ({ ...prev, [field]: t("Chỉ nhập số nguyên.", "Whole numbers only.") }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" }));
      setForm(prev => ({ ...prev, [field]: v }));
    };
  const run = async () => {
    const next: Record<string, string> = {};
    if (!form.sku.trim()) next.sku = t("Vui lòng nhập mã sản phẩm.", "Enter a SKU.");
    (["currentPrice", "costPrice", "candidatePrice"] as const).forEach(f => {
      if (!form[f] || Number(form[f]) < 1) next[f] = t("Giá từ 1 ₫ trở lên.", "Price at least 1 VND.");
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
  return <Shell title={t("Định giá thông minh", "Smart pricing")}>
    <KpiRow kpis={[
      { label: t("Biên lợi nhuận hiện tại", "Current margin"), value: result ? `${Math.round(result.marginNowPct)}%` : "—", icon: "ri-percent-line", color: "primary" },
      { label: t("Biên lợi nhuận đề xuất", "Candidate margin"), value: result ? `${Math.round(result.marginCandidatePct)}%` : "—", icon: "ri-price-tag-3-line", color: "success" },
      { label: t("Lợi nhuận tháng dự kiến", "Projected monthly profit"), value: result ? fmtVnd(result.projectedProfitCandidate) : "—", icon: "ri-money-dollar-circle-line", color: "info" },
      { label: t("Hành động chờ phê duyệt", "Pending approvals"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "warning" },
    ]} />
    <Row>
      <Col xl={5}><Card><CardBody>
        <h5 className="card-title">{t("Mô phỏng giá bán", "Simulate a price")}</h5>
        {field("sku", t("Mã sản phẩm", "SKU"), false)}
        {field("currentPrice", t("Giá hiện tại (₫)", "Current price (VND)"))}
        {field("costPrice", t("Giá vốn (₫)", "Cost price (VND)"))}
        {field("candidatePrice", t("Giá đề xuất (₫)", "Candidate price (VND)"))}
        <FormGroup className="mb-3"><Label>{t("Sản lượng tháng (nếu biết)", "Monthly volume (optional)")}</Label>
          <Input value={form.monthlyVolume} invalid={!!errors.monthlyVolume}
            onChange={setNumeric("monthlyVolume")} />
          {errors.monthlyVolume && <div className="invalid-feedback d-block">{errors.monthlyVolume}</div>}</FormGroup>
        <Button color="primary" disabled={busy} onClick={() => void run()}>
          {busy ? <Spinner size="sm" /> : t("Mô phỏng", "Simulate")}</Button>
      </CardBody></Card></Col>
      <Col xl={7}>
        {result
          ? <React.Fragment>
              <BarChartCard title={t("Lợi nhuận tháng: hiện tại và đề xuất", "Monthly profit: current vs candidate")}
                labels={[t("Hiện tại", "Current"), t("Đề xuất", "Candidate")]}
                values={[result.projectedProfitNow, result.projectedProfitCandidate]}
                seriesName={t("Lợi nhuận", "Profit")} format={v => fmtVnd(Math.round(v))} />
              <Card><CardBody>
                {result.lossBlocked
                  ? <Alert color="danger">{t("Giá đề xuất thấp hơn giá vốn: hệ thống chặn không cho áp dụng mức giá gây lỗ này.",
                      "Candidate price is below cost: this loss-making price is blocked.")}</Alert>
                  : <Alert color="success">{t("Giá đề xuất không gây lỗ theo mô phỏng.",
                      "Candidate price is not loss-making in this simulation.")}</Alert>}
                <FieldList fields={[
                  { label: t("Thay đổi giá", "Price change"), value: `${Math.round(result.priceChangePct)}%` },
                  { label: t("Thay đổi nhu cầu dự kiến", "Expected demand change"), value: `${Math.round(result.demandChangePct)}%` },
                  { label: t("Sản lượng tháng dự kiến", "Projected monthly volume"), value: fmtNum(Math.round(result.projectedMonthlyVolume)) },
                  { label: t("Lợi nhuận tháng hiện tại", "Current monthly profit"), value: fmtVnd(result.projectedProfitNow) },
                ]} />
                {result.explanation.map((line, i) => <p key={i} className="text-muted mb-1">{line}</p>)}
              </CardBody></Card>
            </React.Fragment>
          : <Card><CardBody><p className="text-muted mb-0">{t(
              "Nhập giá hiện tại, giá vốn và giá đề xuất để xem mô phỏng biên lợi nhuận và nhu cầu.",
              "Enter current, cost and candidate prices to simulate margin and demand.")}</p>
            </CardBody></Card>}
      </Col>
    </Row>
  </Shell>;
}

function ModelsView() {
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(() => listAiModels(orgId), [orgId]);
  const models = newestFirst(data ?? [], m => m.createdAt);
  const rows = models.filter(m => matches(search, m.displayName, m.key, m.capability));
  const providerLabel = (provider: string) =>
    provider.toLowerCase().includes("mock")
      ? <StatusBadge color="warning">{t("Chưa kết nối nhà cung cấp AI thật", "No AI provider connected")}</StatusBadge>
      : provider;
  return <Shell title={t("Mô hình AI", "AI models")}>
    <KpiRow kpis={[
      { label: t("Mô hình đã đăng ký", "Registered models"), value: fmtNum(models.length), icon: "ri-cpu-line", color: "primary" },
      { label: t("Đang hoạt động", "Active"), value: fmtNum(models.filter(m => m.active).length), icon: "ri-play-line", color: "success" },
      { label: t("Chưa kết nối nhà cung cấp", "Provider not connected"), value: fmtNum(models.filter(m => m.provider.toLowerCase().includes("mock")).length), icon: "ri-link-unlink", color: "warning" },
      { label: t("Năng lực phục vụ", "Capabilities"), value: fmtNum(new Set(models.map(m => m.capability)).size), icon: "ri-apps-line", color: "info" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Chi phí đầu vào theo mô hình", "Input cost by model")}
      labels={models.slice(0, 8).map(m => m.displayName)}
      values={models.slice(0, 8).map(m => m.costPer1kInputTokens)}
      seriesName={t("₫ / 1.000 token", "VND / 1k tokens")} format={v => fmtVnd(Math.round(v))} />
    <CrudDataTable title={t("Danh sách mô hình", "Models")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Đăng ký mô hình", "Register model")}
      rowKey={m => m.id} emptyTitle={t("Chưa đăng ký mô hình nào", "No models registered yet")}
      columns={[
        { key: "name", header: t("Mô hình", "Model"), render: m => (
          <div><div className="fw-medium">{m.displayName}</div>
          <div className="text-muted fs-12">{m.key}</div></div>) },
        { key: "capability", header: t("Năng lực", "Capability"), render: m => m.capability },
        { key: "provider", header: t("Nhà cung cấp", "Provider"), render: m => providerLabel(m.provider) },
        { key: "cost", header: t("Chi phí vào / ra", "Input / output cost"),
          render: m => `${fmtVnd(m.costPer1kInputTokens)} / ${fmtVnd(m.costPer1kOutputTokens)}` },
        { key: "status", header: t("Trạng thái", "Status"), render: m =>
          <StatusBadge color={m.active ? "success" : "secondary"}>
            {m.active ? t("Đang hoạt động", "Active") : t("Tạm dừng", "Paused")}</StatusBadge> },
      ]} />
    <CrudFormModal isOpen={open} title={t("Đăng ký mô hình AI", "Register AI model")}
      fields={[
        { name: "displayName", label: t("Tên hiển thị", "Display name"), required: true },
        { name: "key", label: t("Mã mô hình", "Model key"), required: true,
          pattern: /^[a-z0-9][a-z0-9_-]*$/,
          patternMessage: t("Mã mô hình: chữ thường, số, gạch ngang.", "Model key: lowercase, digits, dashes.") },
        { name: "capability", label: t("Năng lực", "Capability"), type: "select", options: [
          { value: "command-parsing", label: t("Hiểu lệnh", "Command parsing") },
          { value: "classification", label: t("Phân loại", "Classification") },
          { value: "content-generation", label: t("Soạn nội dung", "Content generation") },
          { value: "forecasting", label: t("Dự báo", "Forecasting") },
          { value: "payments", label: t("Thanh toán", "Payments") }] },
        { name: "costIn", label: t("Chi phí đầu vào (₫/1.000 token)", "Input cost (VND/1k tokens)"), type: "number", required: true, min: 0, col: 6 },
        { name: "costOut", label: t("Chi phí đầu ra (₫/1.000 token)", "Output cost (VND/1k tokens)"), type: "number", required: true, min: 0, col: 6 },
      ]}
      initialValues={{ capability: "classification", costIn: "0", costOut: "0" }}
      onClose={() => setOpen(false)}
      onSubmit={async v => {
        await registerAiModel(orgId, { key: String(v.key), displayName: String(v.displayName),
          capability: String(v.capability), costPer1kInputTokens: num(v.costIn),
          costPer1kOutputTokens: num(v.costOut) });
        notifySuccess(t("Đã đăng ký mô hình.", "Model registered.")); await reload();
      }} />
  </Shell>;
}

function PromptsView() {
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(() => listPrompts(orgId), [orgId]);
  const prompts = newestFirst(data ?? [], p => p.createdAt);
  const rows = prompts.filter(p => matches(search, p.key, p.template));
  const series = lastDaysSeries(prompts, p => p.createdAt);
  return <Shell title={t("Mẫu lệnh AI", "AI prompt templates")}>
    <KpiRow kpis={[
      { label: t("Mẫu lệnh", "Prompt templates"), value: fmtNum(prompts.length), icon: "ri-file-text-line", color: "primary" },
      { label: t("Đang hoạt động", "Active"), value: fmtNum(prompts.filter(p => p.active).length), icon: "ri-play-line", color: "success" },
      { label: t("Phiên bản mới nhất", "Latest version"), value: fmtNum(Math.max(0, ...prompts.map(p => p.version))), icon: "ri-git-branch-line", color: "info" },
      { label: t("Mã mẫu lệnh", "Template keys"), value: fmtNum(new Set(prompts.map(p => p.key)).size), icon: "ri-key-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Mẫu lệnh tạo mới 14 ngày", "Prompts created, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Mẫu lệnh", "Prompts")} />
    <CrudDataTable title={t("Danh sách mẫu lệnh", "Prompt templates")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Thêm mẫu lệnh", "Add prompt")}
      rowKey={p => p.id} emptyTitle={t("Chưa có mẫu lệnh nào", "No prompt templates yet")}
      columns={[
        { key: "key", header: t("Mã mẫu lệnh", "Key"), render: p => <span className="fw-medium">{p.key}</span> },
        { key: "version", header: t("Phiên bản", "Version"), render: p => `v${p.version}` },
        { key: "template", header: t("Nội dung", "Template"), render: p =>
          p.template.length > 90 ? `${p.template.slice(0, 90)}…` : p.template },
        { key: "status", header: t("Trạng thái", "Status"), render: p =>
          <StatusBadge color={p.active ? "success" : "secondary"}>
            {p.active ? t("Đang hoạt động", "Active") : t("Bản cũ", "Superseded")}</StatusBadge> },
        { key: "created", header: t("Ngày tạo", "Created"), render: p => fmtTime(p.createdAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("Thêm mẫu lệnh AI", "Add prompt template")}
      fields={[
        { name: "key", label: t("Mã mẫu lệnh", "Template key"), required: true,
          pattern: /^[a-z0-9][a-z0-9_-]*$/,
          patternMessage: t("Mã mẫu lệnh: chữ thường, số, gạch ngang.", "Key: lowercase, digits, dashes.") },
        { name: "template", label: t("Nội dung mẫu lệnh", "Template"), type: "textarea", required: true,
          helpText: t("Đăng ký lại cùng mã sẽ tạo phiên bản mới, bản cũ vẫn xem được.",
            "Re-registering the same key creates a new version; old ones stay readable.") },
      ]}
      initialValues={{}} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await registerPrompt(orgId, { key: String(v.key), template: String(v.template) });
        notifySuccess(t("Đã lưu mẫu lệnh.", "Prompt saved.")); await reload();
      }} />
  </Shell>;
}

function UsageView() {
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => getUsageSummary(orgId), [orgId]);
  const byOperation = [...(data?.byOperation ?? [])].sort((a, b) => b.cost - a.cost);
  const rows = byOperation.filter(o => matches(search, o.operation));
  return <Shell title={t("Mức dùng AI", "AI usage")}>
    <KpiRow kpis={[
      { label: t("Tổng chi phí AI", "Total AI cost"), value: fmtVnd(data?.totalCost ?? 0), icon: "ri-money-dollar-circle-line", color: "primary" },
      { label: t("Lượt gọi AI", "AI calls"), value: fmtNum(data?.totalCalls ?? 0), icon: "ri-phone-line", color: "info" },
      { label: t("Token đầu vào", "Input tokens"), value: fmtNum(data?.totalInputTokens ?? 0), icon: "ri-arrow-right-line", color: "warning" },
      { label: t("Token đầu ra", "Output tokens"), value: fmtNum(data?.totalOutputTokens ?? 0), icon: "ri-arrow-left-line", color: "success" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Chi phí theo mô hình", "Cost by model")}
      labels={(data?.byModel ?? []).slice(0, 8).map(m => m.modelKey)}
      values={(data?.byModel ?? []).slice(0, 8).map(m => m.cost)}
      seriesName={t("Chi phí", "Cost")} format={v => fmtVnd(Math.round(v))} />
    <CrudDataTable title={t("Mức dùng theo nghiệp vụ", "Usage by operation")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      rowKey={o => o.operation} emptyTitle={t("Chưa có lượt dùng AI nào", "No AI usage yet")}
      columns={[
        { key: "operation", header: t("Nghiệp vụ", "Operation"), render: o => <span className="fw-medium">{o.operation}</span> },
        { key: "calls", header: t("Lượt gọi", "Calls"), render: o => fmtNum(o.calls) },
        { key: "cost", header: t("Chi phí", "Cost"), render: o => fmtVnd(o.cost) },
      ]} />
  </Shell>;
}

function PolicyView() {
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
      notifySuccess(t("Đã lưu chính sách AI.", "AI policy saved.")); await reload();
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  return <Shell title={t("Chính sách an toàn AI", "AI safety policy")}>
    <KpiRow kpis={[
      { label: t("Công tắc dừng khẩn cấp", "Emergency stop"), value: form?.killSwitch ? t("Đang bật", "On") : t("Đang tắt", "Off"), icon: "ri-stop-circle-line", color: form?.killSwitch ? "danger" : "success" },
      { label: t("Ngưỡng tin cậy thực thi", "Execution confidence threshold"), value: form ? pct(form.minConfidenceToExecute) : "—", icon: "ri-shield-check-line", color: "primary" },
      { label: t("Tự động hoá hộp thư", "Inbox automation"), value: form?.inboxAutomationLevel === "auto" ? t("Tự gửi", "Auto-send") : form?.inboxAutomationLevel === "draft" ? t("Soạn chờ duyệt", "Draft for approval") : t("Chỉ gợi ý", "Suggest only"), icon: "ri-mail-line", color: "info" },
      { label: t("Ngưỡng tự gửi thư", "Auto-send threshold"), value: form ? pct(form.inboxAutoSendMinConfidence) : "—", icon: "ri-send-plane-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    {form?.killSwitch && <Alert color="danger">{t(
      "Công tắc dừng khẩn cấp đang bật: mọi phê duyệt/thực thi hành động AI đều bị chặn.",
      "Emergency stop is on: all AI action approvals/executions are blocked.")}</Alert>}
    <Card><CardBody>
      <h5 className="card-title">{t("Thiết lập chính sách", "Policy settings")}</h5>
      {loading || !form ? <Spinner size="sm" /> : <React.Fragment>
        <FormGroup className="mb-3">
          <div className="form-check form-switch form-switch-md">
            <Input type="checkbox" className="form-check-input" id="kill-switch"
              checked={form.killSwitch}
              onChange={e => setForm({ ...form, killSwitch: e.target.checked })} />
            <Label className="form-check-label" for="kill-switch">
              {t("Dừng khẩn cấp mọi hành động AI", "Emergency stop all AI actions")}</Label>
          </div>
        </FormGroup>
        <Row>
          <Col md={4}><FormGroup className="mb-3">
            <Label>{t("Ngưỡng tin cậy để thực thi (%)", "Execution confidence threshold (%)")}</Label>
            <Input type="number" min={0} max={100} value={Math.round(form.minConfidenceToExecute * 100)}
              onChange={e => setForm({ ...form,
                minConfidenceToExecute: Math.min(100, Math.max(0, Number(e.target.value) || 0)) / 100 })} />
          </FormGroup></Col>
          <Col md={4}><FormGroup className="mb-3">
            <Label>{t("Tự động hoá hộp thư AI", "AI inbox automation")}</Label>
            <Input type="select" value={form.inboxAutomationLevel}
              onChange={e => setForm({ ...form,
                inboxAutomationLevel: e.target.value as TenantAiPolicy["inboxAutomationLevel"] })}>
              <option value="suggest">{t("Chỉ gợi ý trả lời", "Suggest replies only")}</option>
              <option value="draft">{t("Soạn và chờ phê duyệt", "Draft for approval")}</option>
              <option value="auto">{t("Tự gửi khi đủ tin cậy", "Auto-send when confident")}</option>
            </Input>
          </FormGroup></Col>
          <Col md={4}><FormGroup className="mb-3">
            <Label>{t("Ngưỡng tin cậy tự gửi thư (%)", "Auto-send confidence threshold (%)")}</Label>
            <Input type="number" min={0} max={100} value={Math.round(form.inboxAutoSendMinConfidence * 100)}
              onChange={e => setForm({ ...form,
                inboxAutoSendMinConfidence: Math.min(100, Math.max(0, Number(e.target.value) || 0)) / 100 })} />
          </FormGroup></Col>
        </Row>
        <Button color="primary" disabled={busy} onClick={() => void save()}>
          {busy ? <Spinner size="sm" /> : t("Lưu chính sách", "Save policy")}</Button>
      </React.Fragment>}
    </CardBody></Card>
  </Shell>;
}

function IncidentsView() {
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(
    async () => (await listAiIncidents(orgId)).items, [orgId]);
  const incidents = newestFirst(data ?? [], i => i.createdAt);
  const kindLabel = (i: AiIncident) => ({
    "execution-failed": t("Thực thi thất bại", "Execution failed"),
    "low-confidence-blocked": t("Chặn do độ tin cậy thấp", "Blocked: low confidence"),
    "kill-switch-blocked": t("Chặn do dừng khẩn cấp", "Blocked: emergency stop"),
    "operator-report": t("Nhân viên báo cáo", "Operator report"),
  }[i.kind] ?? i.kind);
  const rows = incidents.filter(i => matches(search, i.detail, kindLabel(i)));
  const series = lastDaysSeries(incidents, i => i.createdAt);
  return <Shell title={t("Sự cố AI", "AI incidents")}>
    <KpiRow kpis={[
      { label: t("Tổng sự cố", "Total incidents"), value: fmtNum(incidents.length), icon: "ri-error-warning-line", color: "danger" },
      { label: t("Thực thi thất bại", "Execution failures"), value: fmtNum(incidents.filter(i => i.kind === "execution-failed").length), icon: "ri-close-circle-line", color: "warning" },
      { label: t("Bị chặn an toàn", "Safety blocks"), value: fmtNum(incidents.filter(i => i.kind.includes("blocked")).length), icon: "ri-shield-line", color: "info" },
      { label: t("Nhân viên báo cáo", "Operator reports"), value: fmtNum(incidents.filter(i => i.kind === "operator-report").length), icon: "ri-user-voice-line", color: "primary" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Sự cố AI 14 ngày", "AI incidents, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Sự cố", "Incidents")} />
    <CrudDataTable title={t("Nhật ký sự cố", "Incident log")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Báo cáo sự cố", "Report incident")}
      rowKey={i => i.id} emptyTitle={t("Chưa có sự cố AI nào", "No AI incidents yet")}
      columns={[
        { key: "kind", header: t("Loại sự cố", "Kind"), render: i =>
          <StatusBadge color="danger">{kindLabel(i)}</StatusBadge> },
        { key: "detail", header: t("Chi tiết", "Detail"), render: i => i.detail },
        { key: "created", header: t("Thời gian", "Time"), render: i => fmtTime(i.createdAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("Báo cáo sự cố AI", "Report AI incident")}
      fields={[{ name: "detail", label: t("Mô tả sự cố", "Incident detail"), type: "textarea", required: true }]}
      initialValues={{}} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await reportAiIncident(orgId, String(v.detail));
        notifySuccess(t("Đã ghi nhận sự cố.", "Incident recorded.")); await reload();
      }} />
  </Shell>;
}

function CommandsView() {
  const orgId = useOrgId(growthAiOrgId);
  const [text, setText] = useState(""); const [error, setError] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { actions, loading, reload } = useActions(orgId);
  const submit = async () => {
    if (!text.trim()) { setError(t("Vui lòng nhập lệnh.", "Enter a command.")); return; }
    setBusy(true);
    try {
      const r = await submitGrowthCommand(orgId, text.trim());
      setResult(r.status === "drafted"
        ? t(`Đã soạn hành động “${r.action?.title ?? ""}” vào hàng đợi phê duyệt.`,
            `Drafted action “${r.action?.title ?? ""}” into the approval queue.`)
        : (r.question ?? t("Cần bổ sung thông tin cho lệnh này.", "More information is needed.")));
      await reload();
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  return <Shell title={t("Lệnh ngôn ngữ tự nhiên", "Natural-language commands")}>
    <KpiRow kpis={[
      { label: t("Hành động chờ phê duyệt", "Pending approvals"), value: fmtNum(actions.filter(a => a.status === "pending").length), icon: "ri-time-line", color: "warning" },
      { label: t("Đã thực thi", "Executed"), value: fmtNum(actions.filter(a => a.status === "executed").length), icon: "ri-check-double-line", color: "success" },
      { label: t("Chỉ gợi ý", "Suggestions only"), value: fmtNum(actions.filter(a => a.status === "suggested").length), icon: "ri-lightbulb-line", color: "info" },
      { label: t("Tổng hành động AI", "Total AI actions"), value: fmtNum(actions.length), icon: "ri-robot-line", color: "primary" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("Ra lệnh cho trợ lý tăng trưởng", "Command the growth assistant")}</h5>
      <p className="text-muted">{t(
        "Ví dụ: “nhập 50 SKU-001 từ nhà cung cấp ABC”. Lệnh được soạn thành hành động và chỉ thực thi sau khi bạn phê duyệt.",
        "Example: “order 50 SKU-001 from supplier ABC”. Commands are drafted as actions and only execute after your approval.")}</p>
      <div className="d-flex gap-2">
        <Input value={text} invalid={!!error}
          placeholder={t("Nhập lệnh của bạn…", "Type your command…")}
          onChange={e => { setText(e.target.value); setError(""); }} />
        <Button color="primary" disabled={busy} onClick={() => void submit()}>
          {busy ? <Spinner size="sm" /> : t("Gửi lệnh", "Send")}</Button>
      </div>
      {error && <div className="invalid-feedback d-block">{error}</div>}
      {result && <Alert color="info" className="mt-3 mb-0">{result}</Alert>}
    </CardBody></Card>
    <ActionQueue orgId={orgId} actions={actions} loading={loading} reload={reload} />
  </Shell>;
}

function SeasonalEventsView() {
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<SeasonalEvent | null>(null);
  const { data, error, loading, reload } = useLoad(() => listSeasonalEvents(orgId), [orgId]);
  const events = [...(data ?? [])].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const rows = events.filter(e => matches(search, e.name));
  return <Shell title={t("Sự kiện mùa vụ", "Seasonal events")}>
    <KpiRow kpis={[
      { label: t("Sự kiện mùa vụ", "Seasonal events"), value: fmtNum(events.length), icon: "ri-calendar-event-line", color: "primary" },
      { label: t("Hệ số nhu cầu cao nhất", "Highest demand factor"), value: events.length ? `×${Math.max(...events.map(e => e.upliftFactor))}` : "—", icon: "ri-line-chart-line", color: "success" },
      { label: t("Sự kiện sắp tới", "Upcoming events"), value: fmtNum(events.filter(e => e.endDate >= new Date().toISOString().slice(0, 10)).length), icon: "ri-time-line", color: "info" },
      { label: t("Hệ số trung bình", "Average factor"), value: events.length ? `×${(events.reduce((s, e) => s + e.upliftFactor, 0) / events.length).toFixed(2)}` : "—", icon: "ri-percent-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Hệ số nhu cầu theo sự kiện", "Demand factor by event")}
      labels={events.slice(0, 8).map(e => e.name)}
      values={events.slice(0, 8).map(e => e.upliftFactor)}
      seriesName={t("Hệ số nhu cầu", "Demand factor")} />
    <CrudDataTable title={t("Lịch sự kiện mùa vụ", "Seasonal calendar")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Thêm sự kiện", "Add event")}
      rowKey={e => e.id} emptyTitle={t("Chưa có sự kiện mùa vụ nào", "No seasonal events yet")}
      columns={[
        { key: "name", header: t("Sự kiện", "Event"), render: e => <span className="fw-medium">{e.name}</span> },
        { key: "period", header: t("Thời gian", "Period"), render: e => `${e.startDate} – ${e.endDate}` },
        { key: "uplift", header: t("Hệ số nhu cầu", "Demand factor"), render: e => `×${e.upliftFactor}` },
        { key: "actions", header: "", render: e => <CrudRowActions actions={[
          { label: t("Xoá sự kiện", "Delete event"), icon: "ri-delete-bin-line", color: "danger",
            onClick: () => setDeleting(e) },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open} title={t("Thêm sự kiện mùa vụ", "Add seasonal event")}
      fields={[
        { name: "name", label: t("Tên sự kiện", "Event name"), required: true },
        { name: "startDate", label: t("Ngày bắt đầu", "Start date"), type: "date", required: true, col: 6 },
        { name: "endDate", label: t("Ngày kết thúc", "End date"), type: "date", required: true, col: 6,
          validate: (v, values) => v && String(values.startDate) && v < String(values.startDate)
            ? t("Ngày kết thúc phải sau ngày bắt đầu.", "End date must be after start date.") : null },
        { name: "upliftFactor", label: t("Hệ số nhu cầu (1 = bình thường)", "Demand factor (1 = normal)"),
          type: "number", required: true, min: 0, step: "0.1" },
      ]}
      initialValues={{ upliftFactor: "1.5" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createSeasonalEvent(orgId, { name: String(v.name),
          startDate: String(v.startDate), endDate: String(v.endDate),
          upliftFactor: Number(v.upliftFactor) });
        notifySuccess(t("Đã thêm sự kiện mùa vụ.", "Seasonal event added.")); await reload();
      }} />
    <DeleteConfirmModal isOpen={!!deleting} title={t("Xoá sự kiện mùa vụ?", "Delete seasonal event?")}
      message={deleting ? t(`Sự kiện “${deleting.name}” sẽ bị xoá khỏi lịch dự báo.`,
        `Event “${deleting.name}” will be removed from the forecast calendar.`) : ""}
      onClose={() => setDeleting(null)}
      onConfirm={async () => { if (deleting) { await deleteSeasonalEvent(orgId, deleting.id);
        notifySuccess(t("Đã xoá sự kiện.", "Event deleted.")); await reload(); } }} />
  </Shell>;
}

function InboxView() {
  const orgId = useOrgId(growthAiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(
    async () => (await listInboxMessages(orgId)).items, [orgId]);
  const messages = newestFirst(data ?? [], (m: any) => m.createdAt ?? 0);
  const intentLabel = (intent: string) => ({
    "price-ask": t("Hỏi giá", "Price question"), "order-intent": t("Muốn đặt hàng", "Order intent"),
    complaint: t("Khiếu nại", "Complaint"), "shipping-ask": t("Hỏi giao hàng", "Shipping question"),
    greeting: t("Chào hỏi", "Greeting"), other: t("Khác", "Other"),
  }[intent] ?? intent);
  const statusLabel = (status: string): [string, CrudBadgeColor] => ({
    drafted: [t("Đã soạn trả lời", "Reply drafted"), "info"],
    queued: [t("Chờ phê duyệt", "Queued for approval"), "warning"],
    "auto-sent": [t("Đã tự gửi", "Auto-sent"), "success"],
    replied: [t("Đã trả lời", "Replied"), "success"],
    ignored: [t("Đã bỏ qua", "Ignored"), "secondary"],
  }[status] as [string, CrudBadgeColor] ?? [status, "secondary"]);
  const rows = messages.filter((m: any) => matches(search, m.text, intentLabel(m.intent)));
  const series = lastDaysSeries(messages, (m: any) => m.createdAt ?? 0);
  return <Shell title={t("Hộp thư AI đa kênh", "AI inbox")}>
    <KpiRow kpis={[
      { label: t("Tin nhắn đã phân loại", "Classified messages"), value: fmtNum(messages.length), icon: "ri-mail-line", color: "primary" },
      { label: t("Chờ phê duyệt trả lời", "Awaiting reply approval"), value: fmtNum(messages.filter((m: any) => m.status === "queued").length), icon: "ri-time-line", color: "warning" },
      { label: t("Khiếu nại cần người xử lý", "Complaints needing a human"), value: fmtNum(messages.filter((m: any) => m.sensitive).length), icon: "ri-alarm-warning-line", color: "danger" },
      { label: t("Đã trả lời", "Replied"), value: fmtNum(messages.filter((m: any) => m.status === "replied" || m.status === "auto-sent").length), icon: "ri-check-double-line", color: "success" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Tin nhắn AI phân loại 14 ngày", "Classified messages, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Tin nhắn", "Messages")} />
    <CrudDataTable title={t("Hộp thư AI", "AI inbox")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo nội dung, ý định…", "Search content, intent…")}
      rowKey={(m: any) => m.id} emptyTitle={t("Chưa có tin nhắn nào trong hộp thư AI", "No AI inbox messages yet")}
      columns={[
        { key: "channel", header: t("Kênh", "Channel"), render: (m: any) => m.channel },
        { key: "text", header: t("Nội dung khách gửi", "Customer message"), render: (m: any) => m.text },
        { key: "intent", header: t("Ý định", "Intent"), render: (m: any) => intentLabel(m.intent) },
        { key: "confidence", header: t("Độ tin cậy", "Confidence"), render: (m: any) => pct(m.confidence ?? 0) },
        { key: "status", header: t("Trạng thái", "Status"), render: (m: any) => {
          const [label, color] = statusLabel(m.status);
          return <StatusBadge color={color}>{label}</StatusBadge>; } },
        { key: "created", header: t("Thời gian", "Time"), render: (m: any) => fmtTime(m.createdAt) },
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
