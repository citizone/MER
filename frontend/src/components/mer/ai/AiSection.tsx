"use client";

// ai-copilot admin (Velzon views): document extraction with an honest
// OCR-provider seam notice, accounting proposals a human approves or
// rejects, controlled data questions, purchase/transfer suggestions,
// revenue forecasts, draft content, anomaly alerts and the AI audit
// log. Nothing reaches the ledger without human approval.

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Button, Card, CardBody, Col, FormGroup, Input, Label, Row, Spinner, Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, fmtNum, fmtTime, fmtVnd, useOrgId } from "@/components/mer/shared";
import {
  CrudDataTable, CrudRowActions, StatusBadge, type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import {
  BarChartCard, DetailModal, FieldList, KpiRow, lastDaysSeries,
  matches, newestFirst, pageSlice, t,
} from "@/components/mer/marketing/ModuleKit";
import {
  aiOrgId, approveDraft, askAi, createDraft, createProposal,
  decideProposal, extractDocument, listAiAuditLog, listAnomalies,
  listDrafts, listSuggestions, runForecast,
  type AccountingProposal, type AiDocumentExtraction, type AiQueryLog,
  type AnomalyAlert, type DraftContent, type ForecastRun,
} from "@/lib/mer/ai";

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

function useAuditKpis(orgId: string) {
  const { data } = useLoad(async () => (await listAiAuditLog(orgId, {}, 1, 100)).items, [orgId]);
  const logs = data ?? [];
  return {
    total: logs.length,
    blocked: logs.filter(l => l.blocked).length,
    asks: logs.filter(l => l.kind === "ask").length,
    proposals: logs.filter(l => l.kind === "proposal" || l.kind === "proposal-decision").length,
  };
}

const DOC_TYPE_LABEL: Record<string, string> = {
  "purchase-invoice": t("Hoá đơn mua hàng", "Purchase invoice"),
  "sales-invoice": t("Hoá đơn bán hàng", "Sales invoice"),
  receipt: t("Phiếu thu/chi", "Receipt"),
  other: t("Chứng từ khác", "Other document"),
};
const ISSUE_LABEL: Record<string, string> = {
  "total-mismatch": t("Tổng tiền không khớp", "Total mismatch"),
  "duplicate-invoice": t("Hoá đơn trùng", "Duplicate invoice"),
  "missing-tax-code": t("Thiếu mã số thuế", "Missing tax code"),
  "unmatched-line": t("Dòng chưa khớp dữ liệu", "Unmatched line"),
  "low-confidence": t("Độ tin cậy thấp", "Low confidence"),
};

function DocumentsView({ onPropose }: { onPropose: (e: AiDocumentExtraction) => void }) {
  const orgId = useOrgId(aiOrgId);
  const kpis = useAuditKpis(orgId);
  const [extractions, setExtractions] = useState<AiDocumentExtraction[]>([]);
  const [form, setForm] = useState({
    documentType: "purchase-invoice", invoiceNumber: "", supplierName: "",
    supplierTaxCode: "", description: "", sku: "", quantity: "1",
    unitPrice: "", vatRate: "10", totalAmount: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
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
  const extract = async () => {
    const next: Record<string, string> = {};
    if (!form.description.trim()) next.description = t("Vui lòng nhập diễn giải dòng chứng từ.", "Enter the line description.");
    if (!form.quantity || Number(form.quantity) < 1) next.quantity = t("Số lượng từ 1 trở lên.", "Quantity at least 1.");
    if (!form.unitPrice) next.unitPrice = t("Vui lòng nhập đơn giá.", "Enter the unit price.");
    if (form.supplierTaxCode && !/^\d{10}(\d{3})?$/.test(form.supplierTaxCode))
      next.supplierTaxCode = t("Mã số thuế gồm 10 hoặc 13 chữ số.", "Tax code: 10 or 13 digits.");
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const doc = await extractDocument(orgId, {
        documentType: form.documentType,
        invoiceNumber: form.invoiceNumber || undefined,
        supplierName: form.supplierName || undefined,
        supplierTaxCode: form.supplierTaxCode || undefined,
        lines: [{ description: form.description.trim(), sku: form.sku || undefined,
          quantity: Number(form.quantity), unitPrice: Number(form.unitPrice) }],
        vatRate: form.vatRate ? Number(form.vatRate) / 100 : undefined,
        totalAmount: form.totalAmount ? Number(form.totalAmount) : undefined,
      });
      setExtractions(prev => [doc, ...prev]);
      notifySuccess(t("Đã trích xuất chứng từ, chờ kiểm tra.", "Document extracted for review."));
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  const textField = (name: keyof typeof form, label: string, col = 3) => (
    <Col md={col}><FormGroup className="mb-3"><Label>{label}</Label>
      <Input value={form[name]} invalid={!!errors[name]}
        onChange={e => setForm({ ...form, [name]: e.target.value })} />
      {errors[name] && <div className="invalid-feedback d-block">{errors[name]}</div>}
    </FormGroup></Col>
  );
  const numericField = (name: keyof typeof form, label: string, col = 3) => (
    <Col md={col}><FormGroup className="mb-3"><Label>{label}</Label>
      <Input value={form[name]} invalid={!!errors[name]} onChange={setNumeric(name)} />
      {errors[name] && <div className="invalid-feedback d-block">{errors[name]}</div>}
    </FormGroup></Col>
  );
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Chứng từ đã trích xuất trong phiên", "Extracted this session"), value: fmtNum(extractions.length), icon: "ri-file-search-line", color: "primary" },
      { label: t("Cần xác nhận thủ công", "Needs manual confirmation"), value: fmtNum(extractions.filter(d => d.requiresManualConfirmation).length), icon: "ri-user-check-line", color: "warning" },
      { label: t("Lượt dùng AI đã ghi nhật ký", "Logged AI uses"), value: fmtNum(kpis.total), icon: "ri-history-line", color: "info" },
      { label: t("Lượt bị chặn an toàn", "Safety blocks"), value: fmtNum(kpis.blocked), icon: "ri-shield-line", color: "danger" },
    ]} />
    <Alert color="warning">{t(
      "Nhà cung cấp OCR chưa được kết nối: bạn nhập dữ liệu chứng từ để hệ thống kiểm tra, đối chiếu và lập đề xuất; kết quả luôn cần người kiểm tra trước khi hạch toán.",
      "OCR provider not connected: enter the document data for the system to check and draft proposals; results always need human review before booking.")}</Alert>
    <Card><CardBody>
      <h5 className="card-title">{t("Nhập chứng từ để trích xuất & kiểm tra", "Enter a document to extract & check")}</h5>
      <Row>
        <Col md={3}><FormGroup className="mb-3"><Label>{t("Loại chứng từ", "Document type")}</Label>
          <Input type="select" value={form.documentType}
            onChange={e => setForm({ ...form, documentType: e.target.value })}>
            {Object.entries(DOC_TYPE_LABEL).map(([value, label]) =>
              <option key={value} value={value}>{label}</option>)}
          </Input></FormGroup></Col>
        {textField("invoiceNumber", t("Số hoá đơn", "Invoice number"))}
        {textField("supplierName", t("Nhà cung cấp", "Supplier"))}
        {numericField("supplierTaxCode", t("Mã số thuế nhà cung cấp", "Supplier tax code"))}
        {textField("description", t("Diễn giải dòng chứng từ", "Line description"), 6)}
        {textField("sku", t("Mã sản phẩm (nếu có)", "SKU (optional)"))}
        {numericField("quantity", t("Số lượng", "Quantity"))}
        {numericField("unitPrice", t("Đơn giá (₫)", "Unit price (VND)"))}
        {numericField("vatRate", t("Thuế suất VAT (%)", "VAT rate (%)"))}
        {numericField("totalAmount", t("Tổng tiền trên chứng từ (₫)", "Printed total (VND)"), 6)}
      </Row>
      <Button color="primary" disabled={busy} onClick={() => void extract()}>
        {busy ? <Spinner size="sm" /> : t("Trích xuất & kiểm tra", "Extract & check")}</Button>
    </CardBody></Card>
    {extractions.map(doc => (
      <Card key={doc.id}><CardBody>
        <div className="d-flex justify-content-between align-items-start mb-2">
          <h5 className="card-title mb-0">
            {DOC_TYPE_LABEL[doc.documentType] ?? doc.documentType}
            {doc.invoiceNumber ? ` · ${doc.invoiceNumber}` : ""}{" "}
            <StatusBadge color={doc.confidence >= 0.8 ? "success" : doc.confidence >= 0.5 ? "warning" : "danger"}>
              {t("Độ tin cậy", "Confidence")} {pct(doc.confidence)}</StatusBadge>{" "}
            <StatusBadge color={doc.status === "extracted" ? "success" : "warning"}>
              {doc.status === "extracted" ? t("Đã trích xuất", "Extracted") : t("Cần xác nhận", "Needs confirmation")}</StatusBadge>
          </h5>
          <Button size="sm" color="primary" outline onClick={() => onPropose(doc)}>
            {t("Lập đề xuất hạch toán", "Draft accounting proposal")}</Button>
        </div>
        <p className="text-muted fs-13">
          {doc.supplierName || "—"}
          {doc.supplierTaxCode ? ` · ${t("Mã số thuế", "Tax code")} ${doc.supplierTaxCode}` : ""}
          {" · "}{fmtTime(doc.createdAt)}
        </p>
        <Table size="sm"><thead><tr>
          <th>{t("Diễn giải", "Description")}</th><th>{t("Mã sản phẩm", "SKU")}</th>
          <th>{t("Số lượng", "Quantity")}</th><th>{t("Đơn giá", "Unit price")}</th>
          <th>{t("Thành tiền", "Amount")}</th><th>{t("Độ tin cậy", "Confidence")}</th></tr></thead>
          <tbody>{doc.lines.map((l, i) => (
            <tr key={i}><td>{l.description}</td><td>{l.sku || "—"}</td>
              <td>{fmtNum(l.quantity)}</td><td>{fmtVnd(l.unitPrice)}</td>
              <td>{fmtVnd(l.amount)}</td><td>{pct(l.confidence)}</td></tr>))}
          </tbody></Table>
        <p className="fs-13 mb-1">
          {t("Tạm tính", "Subtotal")} {fmtVnd(doc.subtotal)} · VAT {fmtVnd(doc.vatAmount)} · {t("Tổng", "Total")} {fmtVnd(doc.totalAmount)}
          {doc.declaredTotalAmount !== undefined &&
            ` · ${t("Trên chứng từ", "Printed")} ${fmtVnd(doc.declaredTotalAmount)}`}
        </p>
        {doc.issues.length > 0 && (
          <ul className="fs-13 text-danger mb-0">
            {doc.issues.map((issue, i) => (
              <li key={i}><span className="fw-medium">{ISSUE_LABEL[issue.code] ?? issue.code}</span>: {issue.message}</li>))}
          </ul>)}
      </CardBody></Card>
    ))}
  </React.Fragment>;
}

function ProposalsView({ extraction }: { extraction: AiDocumentExtraction | null }) {
  const orgId = useOrgId(aiOrgId);
  const kpis = useAuditKpis(orgId);
  const [proposals, setProposals] = useState<AccountingProposal[]>([]);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState<AccountingProposal | null>(null);
  const create = async () => {
    if (!extraction) return;
    setBusy(true);
    try {
      const p = await createProposal(orgId, extraction.id);
      setProposals(prev => [p, ...prev]);
      notifySuccess(t("Đã lập đề xuất hạch toán, chờ phê duyệt.", "Accounting proposal drafted for approval."));
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  const decide = async (p: AccountingProposal, decision: "approve" | "reject", note?: string) => {
    const updated = await decideProposal(orgId, p.id, decision,
      { manualConfirmed: true, note });
    setProposals(prev => prev.map(x => x.id === p.id ? updated : x));
    notifySuccess(decision === "approve"
      ? t("Đã phê duyệt và ghi sổ.", "Approved and booked.")
      : t("Đã từ chối đề xuất.", "Proposal rejected."));
  };
  const statusBadge = (p: AccountingProposal) =>
    p.status === "pending" ? <StatusBadge color="warning">{t("Chờ phê duyệt", "Pending approval")}</StatusBadge>
    : p.status === "approved" ? <StatusBadge color="success">{t("Đã phê duyệt", "Approved")}</StatusBadge>
    : <StatusBadge color="secondary">{t("Đã từ chối", "Rejected")}</StatusBadge>;
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Đề xuất trong phiên", "Proposals this session"), value: fmtNum(proposals.length), icon: "ri-file-list-line", color: "primary" },
      { label: t("Chờ phê duyệt", "Pending approval"), value: fmtNum(proposals.filter(p => p.status === "pending").length), icon: "ri-time-line", color: "warning" },
      { label: t("Đã phê duyệt", "Approved"), value: fmtNum(proposals.filter(p => p.status === "approved").length), icon: "ri-check-double-line", color: "success" },
      { label: t("Lượt đề xuất đã ghi nhật ký", "Logged proposal activity"), value: fmtNum(kpis.proposals), icon: "ri-history-line", color: "info" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("Đề xuất hạch toán từ chứng từ đã trích xuất", "Accounting proposal from extracted document")}</h5>
      {extraction
        ? <React.Fragment>
            <p className="text-muted">
              {DOC_TYPE_LABEL[extraction.documentType] ?? extraction.documentType}
              {extraction.invoiceNumber ? ` · ${extraction.invoiceNumber}` : ""}
              {" · "}{fmtVnd(extraction.totalAmount)}
              {extraction.requiresManualConfirmation &&
                ` · ${t("cần xác nhận thủ công khi phê duyệt", "manual confirmation required on approval")}`}
            </p>
            <Button color="primary" disabled={busy} onClick={() => void create()}>
              {busy ? <Spinner size="sm" /> : t("Lập đề xuất hạch toán", "Draft accounting proposal")}</Button>
          </React.Fragment>
        : <Alert color="info" className="mb-0">{t(
            "Hãy trích xuất một chứng từ ở mục Chứng từ trước, rồi lập đề xuất hạch toán từ kết quả đó. Đề xuất chỉ ghi sổ sau khi người có thẩm quyền phê duyệt.",
            "Extract a document first, then draft an accounting proposal from it. Proposals book only after human approval.")}</Alert>}
    </CardBody></Card>
    {proposals.map(p => (
      <Card key={p.id}><CardBody>
        <div className="d-flex justify-content-between align-items-start mb-2">
          <h5 className="card-title mb-0">{p.memo} {statusBadge(p)}</h5>
          {p.status === "pending" && <div className="d-flex gap-2">
            <Button size="sm" color="danger" outline onClick={() => setRejecting(p)}>
              {t("Từ chối", "Reject")}</Button>
            <Button size="sm" color="success"
              onClick={() => void decide(p, "approve").catch(e => notifyError(e))}>
              {t("Phê duyệt & ghi sổ", "Approve & book")}</Button>
          </div>}
        </div>
        <Table size="sm"><thead><tr>
          <th>{t("Tài khoản", "Account")}</th><th>{t("Nợ", "Debit")}</th><th>{t("Có", "Credit")}</th></tr></thead>
          <tbody>{p.lines.map((l, i) => (
            <tr key={i}><td>{l.accountCode}</td><td>{fmtVnd(l.debit)}</td><td>{fmtVnd(l.credit)}</td></tr>))}
          </tbody></Table>
        <p className="text-muted fs-13 mb-0">
          {t("Tổng nợ", "Total debit")} {fmtVnd(p.totalDebit)} · {t("Tổng có", "Total credit")} {fmtVnd(p.totalCredit)}
          {" · "}{fmtTime(p.createdAt)}
          {p.decisionNote ? ` · ${p.decisionNote}` : ""}
        </p>
      </CardBody></Card>
    ))}
    <CrudFormModal isOpen={!!rejecting} title={t("Từ chối đề xuất hạch toán", "Reject accounting proposal")}
      fields={[{ name: "note", label: t("Lý do từ chối", "Reason"), type: "textarea" }]}
      initialValues={{}} onClose={() => setRejecting(null)}
      onSubmit={async v => { if (rejecting) await decide(rejecting, "reject", String(v.note ?? "") || undefined); }} />
  </React.Fragment>;
}

function AskView() {
  const orgId = useOrgId(aiOrgId);
  const kpis = useAuditKpis(orgId);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [figures, setFigures] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    if (!question.trim()) { setError(t("Vui lòng nhập câu hỏi.", "Enter a question.")); return; }
    setBusy(true);
    try {
      const r = await askAi(orgId, question.trim());
      setAnswer(r.answer ?? t("Chưa có câu trả lời cho câu hỏi này.", "No answer for this question yet."));
      setFigures(r.figures ?? {});
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  const figureRows = Object.entries(figures);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Câu hỏi đã ghi nhật ký", "Logged questions"), value: fmtNum(kpis.asks), icon: "ri-question-line", color: "primary" },
      { label: t("Lượt dùng AI", "AI uses"), value: fmtNum(kpis.total), icon: "ri-robot-line", color: "info" },
      { label: t("Lượt bị chặn an toàn", "Safety blocks"), value: fmtNum(kpis.blocked), icon: "ri-shield-line", color: "danger" },
      { label: t("Số liệu trong câu trả lời", "Figures in answer"), value: fmtNum(figureRows.length), icon: "ri-bar-chart-line", color: "success" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("Hỏi đáp số liệu doanh nghiệp", "Ask about your business data")}</h5>
      <p className="text-muted">{t(
        "Ví dụ: “Doanh thu 7 ngày qua?”, “Tồn kho hiện tại?”, “Công nợ phải thu?”. Câu trả lời lấy từ dữ liệu thật của doanh nghiệp.",
        "Examples: “Revenue last 7 days?”, “Current stock?”, “Receivables?”. Answers come from your real business data.")}</p>
      <div className="d-flex gap-2">
        <Input value={question} invalid={!!error}
          placeholder={t("Nhập câu hỏi của bạn…", "Type your question…")}
          onChange={e => { setQuestion(e.target.value); setError(""); }} />
        <Button color="primary" disabled={busy} onClick={() => void ask()}>
          {busy ? <Spinner size="sm" /> : t("Hỏi", "Ask")}</Button>
      </div>
      {error && <div className="invalid-feedback d-block">{error}</div>}
      {answer && <Alert color="info" className="mt-3 mb-0">{answer}</Alert>}
    </CardBody></Card>
    {figureRows.length > 0 && (
      <BarChartCard title={t("Số liệu liên quan", "Related figures")}
        labels={figureRows.map(([k]) => k)} values={figureRows.map(([, v]) => v)}
        seriesName={t("Giá trị", "Value")} format={v => fmtVnd(Math.round(v))} />
    )}
  </React.Fragment>;
}

function SuggestionsView() {
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => listSuggestions(orgId), [orgId]);
  const suggestions = newestFirst(data ?? [], s => s.createdAt);
  const rows = suggestions.filter(s => matches(search, s.sku, s.reason));
  const top = [...suggestions].sort((a, b) => b.suggestedQuantity - a.suggestedQuantity).slice(0, 8);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Gợi ý nhập/điều chuyển", "Purchase/transfer suggestions"), value: fmtNum(suggestions.length), icon: "ri-lightbulb-line", color: "primary" },
      { label: t("Gợi ý nhập hàng", "Purchase suggestions"), value: fmtNum(suggestions.filter(s => s.kind === "purchase").length), icon: "ri-shopping-cart-line", color: "success" },
      { label: t("Gợi ý điều chuyển", "Transfer suggestions"), value: fmtNum(suggestions.filter(s => s.kind === "transfer").length), icon: "ri-exchange-line", color: "info" },
      { label: t("Tổng số lượng đề xuất", "Total suggested quantity"), value: fmtNum(suggestions.reduce((s, x) => s + x.suggestedQuantity, 0)), icon: "ri-stack-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Số lượng đề xuất theo mặt hàng", "Suggested quantity by item")}
      labels={top.map(s => s.sku)} values={top.map(s => s.suggestedQuantity)}
      seriesName={t("Số lượng đề xuất", "Suggested quantity")} />
    <CrudDataTable title={t("Gợi ý từ AI", "AI suggestions")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo mã sản phẩm, lý do…", "Search SKU, reason…")}
      rowKey={s => s.id} emptyTitle={t("Chưa có gợi ý nào", "No suggestions yet")}
      columns={[
        { key: "sku", header: t("Mã sản phẩm", "SKU"), render: s => <span className="fw-medium">{s.sku}</span> },
        { key: "kind", header: t("Loại gợi ý", "Kind"), render: s =>
          <StatusBadge color={s.kind === "purchase" ? "success" : "info"}>
            {s.kind === "purchase" ? t("Nhập hàng", "Purchase") : t("Điều chuyển", "Transfer")}</StatusBadge> },
        { key: "available", header: t("Tồn khả dụng", "Available"), render: s => fmtNum(s.available) },
        { key: "cover", header: t("Số ngày đủ hàng", "Days of cover"), render: s =>
          s.daysOfCover === null ? "—" : fmtNum(Math.round(s.daysOfCover)) },
        { key: "suggested", header: t("Số lượng đề xuất", "Suggested quantity"), render: s => fmtNum(s.suggestedQuantity) },
        { key: "reason", header: t("Lý do", "Reason"), render: s => s.reason },
      ]} />
  </React.Fragment>;
}

function ForecastsView() {
  const orgId = useOrgId(aiOrgId);
  const [horizonDays, setHorizonDays] = useState("14");
  const [windowDays, setWindowDays] = useState("28");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [run, setRun] = useState<ForecastRun | null>(null);
  const [busy, setBusy] = useState(false);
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
    if (!horizonDays || Number(horizonDays) < 1) next.horizonDays = t("Thời gian dự báo từ 1 ngày.", "Horizon at least 1 day.");
    if (!windowDays || Number(windowDays) < 7) next.windowDays = t("Cửa sổ phân tích từ 7 ngày.", "Analysis window at least 7 days.");
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      setRun(await runForecast(orgId,
        { horizonDays: Number(horizonDays), windowDays: Number(windowDays) }));
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Doanh thu dự báo", "Forecast revenue"), value: run ? fmtVnd(run.totalForecast) : "—", icon: "ri-line-chart-line", color: "primary" },
      { label: t("Doanh thu trung bình/ngày", "Baseline daily revenue"), value: run ? fmtVnd(Math.round(run.baselineDailyAverage)) : "—", icon: "ri-money-dollar-circle-line", color: "success" },
      { label: t("Mặt hàng nguy cơ hết hàng", "Stock-out risks"), value: fmtNum(run?.stockRisks.length ?? 0), icon: "ri-archive-line", color: "danger" },
      { label: t("Ngày dự báo", "Forecast days"), value: fmtNum(run?.forecast.length ?? 0), icon: "ri-calendar-line", color: "info" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("Dự báo doanh thu từ dữ liệu bán hàng thật", "Revenue forecast from real sales data")}</h5>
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
        </Col>
      </Row>
    </CardBody></Card>
    {run && <React.Fragment>
      <BarChartCard title={t("Doanh thu dự báo theo ngày", "Forecast revenue by day")}
        labels={run.forecast.map(d => d.date.slice(5))} values={run.forecast.map(d => d.amount)}
        seriesName={t("Doanh thu dự báo", "Forecast revenue")} format={v => fmtVnd(Math.round(v))} />
      {run.stockRisks.length > 0 && (
        <Card><CardBody>
          <h5 className="card-title">{t("Mặt hàng nguy cơ hết hàng", "Stock-out risks")}</h5>
          <Table size="sm"><thead><tr>
            <th>{t("Mã sản phẩm", "SKU")}</th><th>{t("Số ngày đủ hàng", "Days of cover")}</th></tr></thead>
            <tbody>{run.stockRisks.map((r, i) => (
              <tr key={i}><td>{r.sku}</td><td>{fmtNum(Math.round(r.daysOfCover))}</td></tr>))}
            </tbody></Table>
        </CardBody></Card>)}
    </React.Fragment>}
  </React.Fragment>;
}

function DraftsView() {
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<DraftContent | null>(null);
  const { data, error, loading, reload } = useLoad(() => listDrafts(orgId), [orgId]);
  const drafts = newestFirst(data ?? [], d => d.createdAt);
  const kindLabel = (d: DraftContent) => ({
    "product-description": t("Mô tả sản phẩm", "Product description"),
    "debt-reminder": t("Nhắc công nợ", "Debt reminder"),
    "customer-reply": t("Trả lời khách hàng", "Customer reply"),
    "sales-order": t("Nháp đơn bán", "Sales order draft"),
  }[d.kind]);
  const rows = drafts.filter(d => matches(search, d.title, d.body, kindLabel(d)));
  const series = lastDaysSeries(drafts, d => d.createdAt);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Bản nháp AI", "AI drafts"), value: fmtNum(drafts.length), icon: "ri-draft-line", color: "primary" },
      { label: t("Chờ phê duyệt", "Awaiting approval"), value: fmtNum(drafts.filter(d => d.status === "draft").length), icon: "ri-time-line", color: "warning" },
      { label: t("Đã phê duyệt", "Approved"), value: fmtNum(drafts.filter(d => d.status === "approved").length), icon: "ri-check-double-line", color: "success" },
      { label: t("Nháp đơn bán", "Sales order drafts"), value: fmtNum(drafts.filter(d => d.kind === "sales-order").length), icon: "ri-shopping-cart-line", color: "info" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Bản nháp tạo mới 14 ngày", "Drafts created, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Bản nháp", "Drafts")} />
    <CrudDataTable title={t("Bản nháp nội dung AI", "AI draft content")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo tiêu đề, nội dung…", "Search title, content…")}
      onAdd={() => setOpen(true)} addLabel={t("Soạn bản nháp", "Create draft")}
      rowKey={d => d.id} onRowClick={setDetail}
      emptyTitle={t("Chưa có bản nháp AI nào", "No AI drafts yet")}
      columns={[
        { key: "title", header: t("Tiêu đề", "Title"), render: d => <span className="fw-medium">{d.title}</span> },
        { key: "kind", header: t("Loại nháp", "Kind"), render: kindLabel },
        { key: "status", header: t("Trạng thái", "Status"), render: d =>
          <StatusBadge color={d.status === "approved" ? "success" : "warning"}>
            {d.status === "approved" ? t("Đã phê duyệt", "Approved") : t("Bản nháp", "Draft")}</StatusBadge> },
        { key: "created", header: t("Ngày soạn", "Drafted"), render: d => fmtTime(d.createdAt) },
        { key: "actions", header: "", render: d => <CrudRowActions actions={[
          { label: t("Xem nội dung", "View content"), icon: "ri-eye-line", onClick: () => setDetail(d) },
          { label: t("Phê duyệt tạo đơn", "Approve & create order"), icon: "ri-check-line",
            hidden: d.kind !== "sales-order" || d.status === "approved",
            onClick: async () => { try { await approveDraft(orgId, d.id);
              notifySuccess(t("Đã phê duyệt và tạo đơn bán.", "Approved and sales order created."));
              await reload();
            } catch (e) { notifyError(e); } } },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open} title={t("Soạn bản nháp AI", "Create AI draft")}
      fields={[
        { name: "kind", label: t("Loại bản nháp", "Draft kind"), type: "select", options: [
          { value: "product-description", label: t("Mô tả sản phẩm", "Product description") },
          { value: "debt-reminder", label: t("Nhắc công nợ", "Debt reminder") },
          { value: "customer-reply", label: t("Trả lời khách hàng", "Customer reply") }] },
        { name: "subject", label: t("Chủ đề / tên sản phẩm / tên khách", "Subject / product / customer"), required: true },
        { name: "note", label: t("Ghi chú thêm", "Extra note"), type: "textarea" },
      ]}
      initialValues={{ kind: "product-description" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createDraft(orgId, { kind: v.kind as DraftContent["kind"],
          context: { productName: String(v.subject), name: String(v.subject),
            customerName: String(v.subject), note: String(v.note ?? "") } });
        notifySuccess(t("Đã soạn bản nháp.", "Draft created.")); await reload();
      }} />
    <DetailModal isOpen={!!detail} title={detail?.title ?? ""} onClose={() => setDetail(null)}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("Loại nháp", "Kind"), value: kindLabel(detail) },
          { label: t("Ngày soạn", "Drafted"), value: fmtTime(detail.createdAt) },
        ]} />
        <p className="mb-0" style={{ whiteSpace: "pre-wrap" }}>{detail.body}</p>
      </React.Fragment>}
    </DetailModal>
  </React.Fragment>;
}

function AnomaliesView() {
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => listAnomalies(orgId), [orgId]);
  const anomalies = newestFirst(data ?? [], a => a.createdAt);
  const kindLabel = (a: AnomalyAlert) => ({
    "revenue-drop": t("Doanh thu giảm bất thường", "Revenue drop"),
    "revenue-spike": t("Doanh thu tăng đột biến", "Revenue spike"),
    "stock-out-risk": t("Nguy cơ hết hàng", "Stock-out risk"),
    "stock-overstock": t("Tồn kho quá mức", "Overstock"),
  }[a.kind]);
  const rows = anomalies.filter(a => matches(search, a.metric, a.detail, kindLabel(a)));
  const series = lastDaysSeries(anomalies, a => a.createdAt);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Cảnh báo bất thường", "Anomaly alerts"), value: fmtNum(anomalies.length), icon: "ri-alarm-warning-line", color: "danger" },
      { label: t("Bất thường doanh thu", "Revenue anomalies"), value: fmtNum(anomalies.filter(a => a.kind.startsWith("revenue")).length), icon: "ri-line-chart-line", color: "warning" },
      { label: t("Nguy cơ hết hàng", "Stock-out risks"), value: fmtNum(anomalies.filter(a => a.kind === "stock-out-risk").length), icon: "ri-archive-line", color: "info" },
      { label: t("Tồn kho quá mức", "Overstock"), value: fmtNum(anomalies.filter(a => a.kind === "stock-overstock").length), icon: "ri-stack-line", color: "primary" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Cảnh báo bất thường 14 ngày", "Anomaly alerts, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Cảnh báo", "Alerts")} />
    <CrudDataTable title={t("Cảnh báo bất thường", "Anomaly alerts")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo chỉ số, chi tiết…", "Search metric, detail…")}
      rowKey={a => a.id} emptyTitle={t("Không có cảnh báo bất thường nào", "No anomaly alerts")}
      columns={[
        { key: "kind", header: t("Loại bất thường", "Kind"), render: a =>
          <StatusBadge color="danger">{kindLabel(a)}</StatusBadge> },
        { key: "metric", header: t("Chỉ số", "Metric"), render: a => a.metric },
        { key: "observed", header: t("Giá trị quan sát", "Observed"), render: a => fmtNum(Math.round(a.observedValue)) },
        { key: "baseline", header: t("Mức nền", "Baseline"), render: a => fmtNum(Math.round(a.baselineValue)) },
        { key: "detail", header: t("Chi tiết", "Detail"), render: a => a.detail },
        { key: "created", header: t("Thời gian", "Time"), render: a => fmtTime(a.createdAt) },
      ]} />
  </React.Fragment>;
}

function AuditLogView() {
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(
    async () => (await listAiAuditLog(orgId, {}, 1, 100)).items, [orgId]);
  const logs = newestFirst(data ?? [], l => l.createdAt);
  const kindLabel = (l: AiQueryLog) => ({
    extract: t("Trích xuất chứng từ", "Document extraction"),
    proposal: t("Lập đề xuất hạch toán", "Accounting proposal"),
    "proposal-decision": t("Quyết định đề xuất", "Proposal decision"),
    ask: t("Hỏi đáp số liệu", "Data question"),
    suggestion: t("Gợi ý nhập/điều chuyển", "Suggestions"),
    forecast: t("Dự báo", "Forecast"),
    "anomaly-scan": t("Quét bất thường", "Anomaly scan"),
    draft: t("Soạn bản nháp", "Draft content"),
  }[l.kind]);
  const scopeLabel = (l: AiQueryLog) => ({
    sales: t("Bán hàng", "Sales"), inventory: t("Tồn kho", "Inventory"),
    purchasing: t("Mua hàng", "Purchasing"), accounting: t("Kế toán", "Accounting"),
    payroll: t("Lương", "Payroll"), cost: t("Giá vốn", "Cost"),
  }[l.scope]);
  const rows = logs.filter(l => matches(search, l.question, l.detail, kindLabel(l)));
  const series = lastDaysSeries(logs, l => l.createdAt);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Lượt dùng AI", "AI uses"), value: fmtNum(logs.length), icon: "ri-robot-line", color: "primary" },
      { label: t("Câu hỏi số liệu", "Data questions"), value: fmtNum(logs.filter(l => l.kind === "ask").length), icon: "ri-question-line", color: "info" },
      { label: t("Đề xuất hạch toán", "Accounting proposals"), value: fmtNum(logs.filter(l => l.kind === "proposal").length), icon: "ri-file-list-line", color: "success" },
      { label: t("Lượt bị chặn an toàn", "Safety blocks"), value: fmtNum(logs.filter(l => l.blocked).length), icon: "ri-shield-line", color: "danger" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Lượt dùng AI 14 ngày", "AI uses, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Lượt dùng", "Uses")} />
    <CrudDataTable title={t("Nhật ký AI", "AI audit log")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo câu hỏi, chi tiết…", "Search question, detail…")}
      rowKey={l => l.id} emptyTitle={t("Chưa có nhật ký AI nào", "No AI audit entries yet")}
      columns={[
        { key: "kind", header: t("Hoạt động", "Activity"), render: l =>
          <span className="fw-medium">{kindLabel(l)}</span> },
        { key: "scope", header: t("Phạm vi dữ liệu", "Data scope"), render: scopeLabel },
        { key: "question", header: t("Câu hỏi / chi tiết", "Question / detail"), render: l =>
          l.question || l.detail || "—" },
        { key: "blocked", header: t("An toàn", "Safety"), render: l =>
          l.blocked
            ? <StatusBadge color="danger">{t("Đã chặn", "Blocked")}</StatusBadge>
            : <StatusBadge color="success">{t("Hợp lệ", "Allowed")}</StatusBadge> },
        { key: "created", header: t("Thời gian", "Time"), render: l => fmtTime(l.createdAt) },
      ]} />
  </React.Fragment>;
}

const AiSection = ({ section }: { section: string }) => {
  const [extraction, setExtraction] = useState<AiDocumentExtraction | null>(null);
  const [active, setActive] = useState(section);
  useEffect(() => { setActive(section); }, [section]);
  const titles: Record<string, string> = {
    documents: t("Trích xuất chứng từ", "Document extraction"),
    "accounting-proposals": t("Đề xuất hạch toán", "Accounting proposals"),
    ask: t("Hỏi đáp số liệu", "Ask your data"),
    suggestions: t("Gợi ý AI", "AI suggestions"),
    forecasts: t("Dự báo doanh thu", "Revenue forecast"),
    drafts: t("Bản nháp AI", "AI drafts"),
    anomalies: t("Cảnh báo bất thường", "Anomaly alerts"),
    "audit-log": t("Nhật ký AI", "AI audit log"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[active] ?? "AI Copilot"}
          pageTitle={t("Vận hành · AI", "Operations · AI")} />
        <CrudToastContainer />
        {active === "documents" && (
          <DocumentsView onPropose={doc => {
            setExtraction(doc);
            setActive("accounting-proposals");
          }} />
        )}
        {active === "accounting-proposals" && <ProposalsView extraction={extraction} />}
        {active === "ask" && <AskView />}
        {active === "suggestions" && <SuggestionsView />}
        {active === "forecasts" && <ForecastsView />}
        {active === "drafts" && <DraftsView />}
        {active === "anomalies" && <AnomaliesView />}
        {active === "audit-log" && <AuditLogView />}
      </div>
    </div>
  );
};

export default AiSection;
