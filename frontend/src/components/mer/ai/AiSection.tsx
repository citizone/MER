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
  BarChartCard, DetailPage, FieldList, KpiRow, lastDaysSeries, newestFirst, pageSlice,
} from "@/components/mer/marketing/ModuleKit";
import {
  aiOrgId, approveDraft, askAi, createDraft, createProposal,
  decideProposal, extractDocument, listAiAuditLog, listAnomalies,
  listDrafts, listSuggestions, runForecast,
  type AccountingProposal, type AiDocumentExtraction, type AiQueryLog,
  type AnomalyAlert, type DraftContent, type ForecastRun,
} from "@/lib/mer/ai";
import { useTranslation } from "react-i18next";
import { enumLabel, localizeRecordText, metricLabelText } from "@/lib/mer/systemLabels";
import i18n from "@/components/Common/data/i18n";
import { matchesSearch } from "@/lib/mer/text";
import { roundTo } from "@/lib/mer/core";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

const pct = (v: number) => `${roundTo(v * 100)}%`;

function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const { t } = useTranslation();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await loader()); setError(null); }
    catch (e) { setError(errText(e, t("mer.ai.couldNotLoadData"))); }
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

const DOC_TYPE_LABEL_KEYS: Record<string, string> = {
  "purchase-invoice": "mer.ai.purchaseInvoice",
  "sales-invoice": "mer.ai.salesInvoice",
  receipt: "mer.ai.receipt",
  other: "mer.ai.otherDocument",
};
const ISSUE_LABEL_KEYS: Record<string, string> = {
  "total-mismatch": "mer.ai.totalMismatch",
  "duplicate-invoice": "mer.ai.duplicateInvoice",
  "missing-tax-code": "mer.ai.missingTaxCode",
  "unmatched-line": "mer.ai.unmatchedLine",
  "low-confidence": "mer.ai.lowConfidence",
};

function DocumentsView({ onPropose }: { onPropose: (e: AiDocumentExtraction) => void }) {
  const { t } = useTranslation();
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
        setErrors(prev => ({ ...prev, [field]: t("mer.ai.wholeNumbersOnly") }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" }));
      setForm(prev => ({ ...prev, [field]: v }));
    };
  const extract = async () => {
    const next: Record<string, string> = {};
    if (!form.description.trim()) next.description = t("mer.ai.enterTheLineDescription");
    if (!form.quantity || Number(form.quantity) < 1) next.quantity = t("mer.ai.quantityAtLeast1");
    if (!form.unitPrice) next.unitPrice = t("mer.ai.enterTheUnitPrice");
    if (form.supplierTaxCode && !/^\d{10}(\d{3})?$/.test(form.supplierTaxCode))
      next.supplierTaxCode = t("mer.ai.taxCode10Or13Digits");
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
      notifySuccess(t("mer.ai.documentExtractedForReview"));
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
      { label: t("mer.ai.extractedThisSession"), value: fmtNum(extractions.length), icon: "ri-file-search-line", color: "primary" },
      { label: t("mer.ai.needsManualConfirmation"), value: fmtNum(extractions.filter(d => d.requiresManualConfirmation).length), icon: "ri-user-check-line", color: "warning" },
      { label: t("mer.ai.loggedAiUses"), value: fmtNum(kpis.total), icon: "ri-history-line", color: "info" },
      { label: t("mer.ai.safetyBlocks"), value: fmtNum(kpis.blocked), icon: "ri-shield-line", color: "danger" },
    ]} />
    <Alert color="warning">{t("mer.ai.ocrProviderNotConnectedEnterTheDocument")}</Alert>
    <Card><CardBody>
      <h5 className="card-title">{t("mer.ai.enterADocumentToExtractCheck")}</h5>
      <Row>
        <Col md={3}><FormGroup className="mb-3"><Label>{t("mer.ai.documentType")}</Label>
          <Input type="select" value={form.documentType}
            onChange={e => setForm({ ...form, documentType: e.target.value })}>
            {Object.entries(DOC_TYPE_LABEL_KEYS).map(([value, labelKey]) =>
              <option key={value} value={value}>{t(labelKey)}</option>)}
          </Input></FormGroup></Col>
        {textField("invoiceNumber", t("mer.ai.invoiceNumber"))}
        {textField("supplierName", t("mer.ai.supplier"))}
        {numericField("supplierTaxCode", t("mer.ai.supplierTaxCode"))}
        {textField("description", t("mer.ai.lineDescription"), 6)}
        {textField("sku", t("mer.ai.skuOptional"))}
        {numericField("quantity", t("mer.ai.quantity"))}
        {numericField("unitPrice", t("mer.ai.unitPriceVnd"))}
        {numericField("vatRate", t("mer.ai.vatRate"))}
        {numericField("totalAmount", t("mer.ai.printedTotalVnd"), 6)}
      </Row>
      <Button color="primary" disabled={busy} onClick={() => void extract()}>
        {busy ? <Spinner size="sm" /> : t("mer.ai.extractCheck")}</Button>
    </CardBody></Card>
    {extractions.map(doc => (
      <Card key={doc.id}><CardBody>
        <div className="d-flex justify-content-between align-items-start mb-2">
          <h5 className="card-title mb-0">
            {DOC_TYPE_LABEL_KEYS[doc.documentType] ? t(DOC_TYPE_LABEL_KEYS[doc.documentType]) : enumLabel(t, doc.documentType)}
            {doc.invoiceNumber ? ` · ${doc.invoiceNumber}` : ""}{" "}
            <StatusBadge color={doc.confidence >= 0.8 ? "success" : doc.confidence >= 0.5 ? "warning" : "danger"}>
              {t("mer.ai.confidence")} {pct(doc.confidence)}</StatusBadge>{" "}
            <StatusBadge color={doc.status === "extracted" ? "success" : "warning"}>
              {doc.status === "extracted" ? t("mer.ai.extracted") : t("mer.ai.needsConfirmation")}</StatusBadge>
          </h5>
          <Button size="sm" color="primary" outline onClick={() => onPropose(doc)}>
            {t("mer.ai.draftAccountingProposal")}</Button>
        </div>
        <p className="text-muted fs-13">
          {doc.supplierName || "—"}
          {doc.supplierTaxCode ? ` · ${t("mer.ai.taxCode")} ${doc.supplierTaxCode}` : ""}
          {" · "}{fmtTime(doc.createdAt)}
        </p>
        <Table responsive size="sm"><thead><tr>
          <th>{t("mer.ai.description")}</th><th>{t("mer.ai.sku")}</th>
          <th>{t("mer.ai.quantity")}</th><th>{t("mer.ai.unitPrice")}</th>
          <th>{t("mer.ai.amount")}</th><th>{t("mer.ai.confidence")}</th></tr></thead>
          <tbody>{doc.lines.map((l, i) => (
            <tr key={i}><td>{l.description}</td><td>{l.sku || "—"}</td>
              <td>{fmtNum(l.quantity)}</td><td>{fmtVnd(l.unitPrice)}</td>
              <td>{fmtVnd(l.amount)}</td><td>{pct(l.confidence)}</td></tr>))}
          </tbody></Table>
        <p className="fs-13 mb-1">
          {t("mer.ai.subtotal")} {fmtVnd(doc.subtotal)} · VAT {fmtVnd(doc.vatAmount)} · {t("mer.ai.total")} {fmtVnd(doc.totalAmount)}
          {doc.declaredTotalAmount !== undefined &&
            ` · ${t("mer.ai.printed")} ${fmtVnd(doc.declaredTotalAmount)}`}
        </p>
        {doc.issues.length > 0 && (
          <ul className="fs-13 text-danger mb-0">
            {doc.issues.map((issue, i) => (
              <li key={i}><span className="fw-medium">{ISSUE_LABEL_KEYS[issue.code] ? t(ISSUE_LABEL_KEYS[issue.code]) : enumLabel(t, issue.code)}</span>: {localizeRecordText(t, issue, "message")}</li>))}
          </ul>)}
      </CardBody></Card>
    ))}
  </React.Fragment>;
}

function ProposalsView({ extraction }: { extraction: AiDocumentExtraction | null }) {
  const { t } = useTranslation();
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
      notifySuccess(t("mer.ai.accountingProposalDraftedForApproval"));
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  const decide = async (p: AccountingProposal, decision: "approve" | "reject", note?: string) => {
    const updated = await decideProposal(orgId, p.id, decision,
      { manualConfirmed: true, note });
    setProposals(prev => prev.map(x => x.id === p.id ? updated : x));
    notifySuccess(decision === "approve"
      ? t("mer.ai.approvedAndBooked")
      : t("mer.ai.proposalRejected"));
  };
  const statusBadge = (p: AccountingProposal) =>
    p.status === "pending" ? <StatusBadge color="warning">{t("mer.ai.pendingApproval")}</StatusBadge>
    : p.status === "approved" ? <StatusBadge color="success">{t("mer.ai.approved")}</StatusBadge>
    : <StatusBadge color="secondary">{t("mer.ai.rejected")}</StatusBadge>;
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("mer.ai.proposalsThisSession"), value: fmtNum(proposals.length), icon: "ri-file-list-line", color: "primary" },
      { label: t("mer.ai.pendingApproval"), value: fmtNum(proposals.filter(p => p.status === "pending").length), icon: "ri-time-line", color: "warning" },
      { label: t("mer.ai.approved"), value: fmtNum(proposals.filter(p => p.status === "approved").length), icon: "ri-check-double-line", color: "success" },
      { label: t("mer.ai.loggedProposalActivity"), value: fmtNum(kpis.proposals), icon: "ri-history-line", color: "info" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("mer.ai.accountingProposalFromExtractedDocument")}</h5>
      {extraction
        ? <React.Fragment>
            <p className="text-muted">
              {DOC_TYPE_LABEL_KEYS[extraction.documentType] ? t(DOC_TYPE_LABEL_KEYS[extraction.documentType]) : enumLabel(t, extraction.documentType)}
              {extraction.invoiceNumber ? ` · ${extraction.invoiceNumber}` : ""}
              {" · "}{fmtVnd(extraction.totalAmount)}
              {extraction.requiresManualConfirmation &&
                ` · ${t("mer.ai.manualConfirmationRequiredOnApproval")}`}
            </p>
            <Button color="primary" disabled={busy} onClick={() => void create()}>
              {busy ? <Spinner size="sm" /> : t("mer.ai.draftAccountingProposal")}</Button>
          </React.Fragment>
        : <Alert color="info" className="mb-0">{t("mer.ai.extractADocumentFirstThenDraftAn")}</Alert>}
    </CardBody></Card>
    {proposals.map(p => (
      <Card key={p.id}><CardBody>
        <div className="d-flex justify-content-between align-items-start mb-2">
          <h5 className="card-title mb-0">{p.memo} {statusBadge(p)}</h5>
          {p.status === "pending" && <div className="d-flex gap-2">
            <Button size="sm" color="danger" outline onClick={() => setRejecting(p)}>
              {t("mer.ai.reject")}</Button>
            <Button size="sm" color="success"
              onClick={() => void decide(p, "approve").catch(e => notifyError(e))}>
              {t("mer.ai.approveBook")}</Button>
          </div>}
        </div>
        <Table responsive size="sm"><thead><tr>
          <th>{t("mer.ai.account")}</th><th>{t("mer.ai.debit")}</th><th>{t("mer.ai.credit")}</th></tr></thead>
          <tbody>{p.lines.map((l, i) => (
            <tr key={i}><td>{l.accountCode}</td><td>{fmtVnd(l.debit)}</td><td>{fmtVnd(l.credit)}</td></tr>))}
          </tbody></Table>
        <p className="text-muted fs-13 mb-0">
          {t("mer.ai.totalDebit")} {fmtVnd(p.totalDebit)} · {t("mer.ai.totalCredit")} {fmtVnd(p.totalCredit)}
          {" · "}{fmtTime(p.createdAt)}
          {p.decisionNote ? ` · ${p.decisionNote}` : ""}
        </p>
      </CardBody></Card>
    ))}
    <CrudFormModal isOpen={!!rejecting} title={t("mer.ai.rejectAccountingProposal")}
      fields={[{ name: "note", label: t("mer.ai.reason"), type: "textarea" }]}
      initialValues={{}} onClose={() => setRejecting(null)}
      onSubmit={async v => { if (rejecting) await decide(rejecting, "reject", String(v.note ?? "") || undefined); }} />
  </React.Fragment>;
}

function AskView() {
  const { t } = useTranslation();
  const orgId = useOrgId(aiOrgId);
  const kpis = useAuditKpis(orgId);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<{ answer?: string; answerKey?: string; answerParams?: Record<string, string | number> } | null>(null);
  const [figures, setFigures] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    if (!question.trim()) { setError(t("mer.ai.enterAQuestion")); return; }
    setBusy(true);
    try {
      const r = await askAi(orgId, question.trim());
      setAnswer(r);
      setFigures(r.figures ?? {});
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  const figureRows = Object.entries(figures);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("mer.ai.loggedQuestions"), value: fmtNum(kpis.asks), icon: "ri-question-line", color: "primary" },
      { label: t("mer.ai.aiUses"), value: fmtNum(kpis.total), icon: "ri-robot-line", color: "info" },
      { label: t("mer.ai.safetyBlocks"), value: fmtNum(kpis.blocked), icon: "ri-shield-line", color: "danger" },
      { label: t("mer.ai.figuresInAnswer"), value: fmtNum(figureRows.length), icon: "ri-bar-chart-line", color: "success" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("mer.ai.askAboutYourBusinessData")}</h5>
      <p className="text-muted">{t("mer.ai.examplesRevenueLast7DaysCurrentStock")}</p>
      <div className="d-flex gap-2">
        <Input value={question} invalid={!!error}
          placeholder={t("mer.ai.typeYourQuestion")}
          onChange={e => { setQuestion(e.target.value); setError(""); }} />
        <Button color="primary" disabled={busy} onClick={() => void ask()}>
          {busy ? <Spinner size="sm" /> : t("mer.ai.ask")}</Button>
      </div>
      {error && <div className="invalid-feedback d-block">{error}</div>}
      {answer && <Alert color="info" className="mt-3 mb-0">{localizeRecordText(t, answer, "answer") || t("mer.ai.noAnswerForThisQuestionYet")}</Alert>}
    </CardBody></Card>
    {figureRows.length > 0 && (
      <BarChartCard title={t("mer.ai.relatedFigures")}
        labels={figureRows.map(([k]) => k)} values={figureRows.map(([, v]) => v)}
        seriesName={t("mer.ai.value")} format={v => fmtVnd(roundTo(v))} />
    )}
  </React.Fragment>;
}

function SuggestionsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => listSuggestions(orgId), [orgId]);
  const suggestions = newestFirst(data ?? [], s => s.createdAt);
  const rows = suggestions.filter(s => matchesSearch(search, s.sku, localizeRecordText(t, s, "reason")));
  const top = [...suggestions].sort((a, b) => b.suggestedQuantity - a.suggestedQuantity).slice(0, 8);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("mer.ai.purchaseTransferSuggestions"), value: fmtNum(suggestions.length), icon: "ri-lightbulb-line", color: "primary" },
      { label: t("mer.ai.purchaseSuggestions"), value: fmtNum(suggestions.filter(s => s.kind === "purchase").length), icon: "ri-shopping-cart-line", color: "success" },
      { label: t("mer.ai.transferSuggestions"), value: fmtNum(suggestions.filter(s => s.kind === "transfer").length), icon: "ri-exchange-line", color: "info" },
      { label: t("mer.ai.totalSuggestedQuantity"), value: fmtNum(suggestions.reduce((s, x) => s + x.suggestedQuantity, 0)), icon: "ri-stack-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.ai.suggestedQuantityByItem")}
      labels={top.map(s => s.sku)} values={top.map(s => s.suggestedQuantity)}
      seriesName={t("mer.ai.suggestedQuantity")} />
    <CrudDataTable title={t("mer.ai.aiSuggestions")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("mer.ai.searchSkuReason")}
      rowKey={s => s.id} emptyTitle={t("mer.ai.noSuggestionsYet")}
      columns={[
        { key: "sku", header: t("mer.ai.sku"), render: s => <span className="fw-medium">{s.sku}</span> },
        { key: "kind", header: t("mer.ai.kind"), render: s =>
          <StatusBadge color={s.kind === "purchase" ? "success" : "info"}>
            {s.kind === "purchase" ? t("mer.ai.purchase") : t("mer.ai.transfer")}</StatusBadge> },
        { key: "available", header: t("mer.ai.available"), render: s => fmtNum(s.available) },
        { key: "cover", header: t("mer.ai.daysOfCover"), render: s =>
          s.daysOfCover === null ? "—" : fmtNum(Math.round(s.daysOfCover)) },
        { key: "suggested", header: t("mer.ai.suggestedQuantity"), render: s => fmtNum(s.suggestedQuantity) },
        { key: "reason", header: t("mer.ai.reasona771"), render: s => localizeRecordText(t, s, "reason") },
      ]} />
  </React.Fragment>;
}

function ForecastsView() {
  const { t } = useTranslation();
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
        setErrors(prev => ({ ...prev, [field]: t("mer.ai.wholeNumbersOnly") }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" })); setter(v);
    };
  const doRun = async () => {
    const next: Record<string, string> = {};
    if (!horizonDays || Number(horizonDays) < 1) next.horizonDays = t("mer.ai.horizonAtLeast1Day");
    if (!windowDays || Number(windowDays) < 7) next.windowDays = t("mer.ai.analysisWindowAtLeast7Days");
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
      { label: t("mer.ai.forecastRevenue"), value: run ? fmtVnd(run.totalForecast) : "—", icon: "ri-line-chart-line", color: "primary" },
      { label: t("mer.ai.baselineDailyRevenue"), value: run ? fmtVnd(roundTo(run.baselineDailyAverage)) : "—", icon: "ri-money-dollar-circle-line", color: "success" },
      { label: t("mer.ai.stockOutRisks"), value: fmtNum(run?.stockRisks.length ?? 0), icon: "ri-archive-line", color: "danger" },
      { label: t("mer.ai.forecastDays"), value: fmtNum(run?.forecast.length ?? 0), icon: "ri-calendar-line", color: "info" },
    ]} />
    <Card><CardBody>
      <h5 className="card-title">{t("mer.ai.revenueForecastFromRealSalesData")}</h5>
      <Row>
        <Col md={4}><FormGroup className="mb-3"><Label>{t("mer.ai.analysisWindowDays")}</Label>
          <Input value={windowDays} invalid={!!errors.windowDays} onChange={numeric(setWindowDays, "windowDays")} />
          {errors.windowDays && <div className="invalid-feedback d-block">{errors.windowDays}</div>}</FormGroup></Col>
        <Col md={4}><FormGroup className="mb-3"><Label>{t("mer.ai.forecastHorizonDays")}</Label>
          <Input value={horizonDays} invalid={!!errors.horizonDays} onChange={numeric(setHorizonDays, "horizonDays")} />
          {errors.horizonDays && <div className="invalid-feedback d-block">{errors.horizonDays}</div>}</FormGroup></Col>
        <Col md={4} className="d-flex align-items-end mb-3">
          <Button color="primary" disabled={busy} onClick={() => void doRun()}>
            {busy ? <Spinner size="sm" /> : t("mer.ai.runForecast")}</Button>
        </Col>
      </Row>
    </CardBody></Card>
    {run && <React.Fragment>
      <BarChartCard title={t("mer.ai.forecastRevenueByDay")}
        labels={run.forecast.map(d => d.date.slice(5))} values={run.forecast.map(d => d.amount)}
        seriesName={t("mer.ai.forecastRevenue")} format={v => fmtVnd(roundTo(v))} />
      {run.stockRisks.length > 0 && (
        <Card><CardBody>
          <h5 className="card-title">{t("mer.ai.stockOutRisks")}</h5>
          <Table responsive size="sm"><thead><tr>
            <th>{t("mer.ai.sku")}</th><th>{t("mer.ai.daysOfCover")}</th></tr></thead>
            <tbody>{run.stockRisks.map((r, i) => (
              <tr key={i}><td>{r.sku}</td><td>{fmtNum(Math.round(r.daysOfCover))}</td></tr>))}
            </tbody></Table>
        </CardBody></Card>)}
    </React.Fragment>}
  </React.Fragment>;
}

function DraftsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<DraftContent | null>(null);
  const { data, error, loading, reload } = useLoad(() => listDrafts(orgId), [orgId]);
  const drafts = newestFirst(data ?? [], d => d.createdAt);
  const kindLabel = (d: DraftContent) => ({
    "product-description": t("mer.ai.productDescription"),
    "debt-reminder": t("mer.ai.debtReminder"),
    "customer-reply": t("mer.ai.customerReply"),
    "sales-order": t("mer.ai.salesOrderDraft"),
  }[d.kind]);
  const rows = drafts.filter(d => matchesSearch(search, d.title, d.body, kindLabel(d)));
  const series = lastDaysSeries(drafts, d => d.createdAt);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("mer.ai.aiDrafts"), value: fmtNum(drafts.length), icon: "ri-draft-line", color: "primary" },
      { label: t("mer.ai.awaitingApproval"), value: fmtNum(drafts.filter(d => d.status === "draft").length), icon: "ri-time-line", color: "warning" },
      { label: t("mer.ai.approved"), value: fmtNum(drafts.filter(d => d.status === "approved").length), icon: "ri-check-double-line", color: "success" },
      { label: t("mer.ai.salesOrderDrafts"), value: fmtNum(drafts.filter(d => d.kind === "sales-order").length), icon: "ri-shopping-cart-line", color: "info" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.ai.draftsCreatedLast14Days")}
      labels={series.labels} values={series.values} seriesName={t("mer.ai.drafts")} />
    <CrudDataTable title={t("mer.ai.aiDraftContent")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("mer.ai.searchTitleContent")}
      onAdd={() => setOpen(true)} addLabel={t("mer.ai.createDraft")}
      rowKey={d => d.id} onRowClick={setDetail}
      emptyTitle={t("mer.ai.noAiDraftsYet")}
      columns={[
        { key: "title", header: t("mer.ai.title"), render: d => <span className="fw-medium">{d.title}</span> },
        { key: "kind", header: t("mer.ai.kind5f93"), render: kindLabel },
        { key: "status", header: t("mer.ai.status"), render: d =>
          <StatusBadge color={d.status === "approved" ? "success" : "warning"}>
            {d.status === "approved" ? t("mer.ai.approved") : t("mer.ai.draft")}</StatusBadge> },
        { key: "created", header: t("mer.ai.drafted"), render: d => fmtTime(d.createdAt) },
        { key: "actions", header: "", render: d => <CrudRowActions actions={[
          { label: t("mer.ai.viewContent"), icon: "ri-eye-line", onClick: () => setDetail(d) },
          { label: t("mer.ai.approveCreateOrder"), icon: "ri-check-line",
            hidden: d.kind !== "sales-order" || d.status === "approved",
            onClick: async () => { try { await approveDraft(orgId, d.id);
              notifySuccess(t("mer.ai.approvedAndSalesOrderCreated"));
              await reload();
            } catch (e) { notifyError(e); } } },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open} title={t("mer.ai.createAiDraft")}
      fields={[
        { name: "kind", label: t("mer.ai.draftKind"), type: "select", options: [
          { value: "product-description", label: t("mer.ai.productDescription") },
          { value: "debt-reminder", label: t("mer.ai.debtReminder") },
          { value: "customer-reply", label: t("mer.ai.customerReply") }] },
        { name: "subject", label: t("mer.ai.subjectProductCustomer"), required: true },
        { name: "note", label: t("mer.ai.extraNote"), type: "textarea" },
      ]}
      initialValues={{ kind: "product-description" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createDraft(orgId, { kind: v.kind as DraftContent["kind"],
          context: { productName: String(v.subject), name: String(v.subject),
            customerName: String(v.subject), note: String(v.note ?? "") } });
        notifySuccess(t("mer.ai.draftCreated")); await reload();
      }} />
    <DetailPage isOpen={!!detail} title={detail?.title ?? ""} onClose={() => setDetail(null)}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("mer.ai.kind5f93"), value: kindLabel(detail) },
          { label: t("mer.ai.drafted"), value: fmtTime(detail.createdAt) },
        ]} />
        <p className="mb-0" style={{ whiteSpace: "pre-wrap" }}>{detail.body}</p>
      </React.Fragment>}
    </DetailPage>
  </React.Fragment>;
}

function AnomaliesView() {
  const { t } = useTranslation();
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => listAnomalies(orgId), [orgId]);
  const anomalies = newestFirst(data ?? [], a => a.createdAt);
  const kindLabel = (a: AnomalyAlert) => ({
    "revenue-drop": t("mer.ai.revenueDrop"),
    "revenue-spike": t("mer.ai.revenueSpike"),
    "stock-out-risk": t("mer.ai.stockOutRisk"),
    "stock-overstock": t("mer.ai.overstock"),
  }[a.kind]);
  const rows = anomalies.filter(a => matchesSearch(search, a.metric, localizeRecordText(t, a, "detail"), kindLabel(a)));
  const series = lastDaysSeries(anomalies, a => a.createdAt);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("mer.ai.anomalyAlerts"), value: fmtNum(anomalies.length), icon: "ri-alarm-warning-line", color: "danger" },
      { label: t("mer.ai.revenueAnomalies"), value: fmtNum(anomalies.filter(a => a.kind.startsWith("revenue")).length), icon: "ri-line-chart-line", color: "warning" },
      { label: t("mer.ai.stockOutRisks2d68"), value: fmtNum(anomalies.filter(a => a.kind === "stock-out-risk").length), icon: "ri-archive-line", color: "info" },
      { label: t("mer.ai.overstock"), value: fmtNum(anomalies.filter(a => a.kind === "stock-overstock").length), icon: "ri-stack-line", color: "primary" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.ai.anomalyAlertsLast14Days")}
      labels={series.labels} values={series.values} seriesName={t("mer.ai.alerts")} />
    <CrudDataTable title={t("mer.ai.anomalyAlerts")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("mer.ai.searchMetricDetail")}
      rowKey={a => a.id} emptyTitle={t("mer.ai.noAnomalyAlerts")}
      columns={[
        { key: "kind", header: t("mer.ai.kind929c"), render: a =>
          <StatusBadge color="danger">{kindLabel(a)}</StatusBadge> },
        { key: "metric", header: t("mer.ai.metric"), render: a => metricLabelText(t, a.metric) },
        { key: "observed", header: t("mer.ai.observed"), render: a => fmtNum(Math.round(a.observedValue)) },
        { key: "baseline", header: t("mer.ai.baseline"), render: a => fmtNum(Math.round(a.baselineValue)) },
        { key: "detail", header: t("mer.ai.detail"), render: a => localizeRecordText(t, a, "detail") },
        { key: "created", header: t("mer.ai.time"), render: a => fmtTime(a.createdAt) },
      ]} />
  </React.Fragment>;
}

function AuditLogView() {
  const { t } = useTranslation();
  const orgId = useOrgId(aiOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(
    async () => (await listAiAuditLog(orgId, {}, 1, 100)).items, [orgId]);
  const logs = newestFirst(data ?? [], l => l.createdAt);
  const kindLabel = (l: AiQueryLog) => ({
    extract: t("mer.ai.documentExtraction"),
    proposal: t("mer.ai.accountingProposal"),
    "proposal-decision": t("mer.ai.proposalDecision"),
    ask: t("mer.ai.dataQuestion"),
    suggestion: t("mer.ai.suggestions"),
    forecast: t("mer.ai.forecast"),
    "anomaly-scan": t("mer.ai.anomalyScan"),
    draft: t("mer.ai.draftContent"),
  }[l.kind]);
  const scopeLabel = (l: AiQueryLog) => ({
    sales: t("mer.ai.sales"), inventory: t("mer.ai.inventory"),
    purchasing: t("mer.ai.purchasing"), accounting: t("mer.ai.accounting"),
    payroll: t("mer.ai.payroll"), cost: t("mer.ai.cost"),
  }[l.scope]);
  const rows = logs.filter(l => matchesSearch(search, l.question, l.detail, kindLabel(l)));
  const series = lastDaysSeries(logs, l => l.createdAt);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("mer.ai.aiUses"), value: fmtNum(logs.length), icon: "ri-robot-line", color: "primary" },
      { label: t("mer.ai.dataQuestions"), value: fmtNum(logs.filter(l => l.kind === "ask").length), icon: "ri-question-line", color: "info" },
      { label: t("mer.ai.accountingProposals"), value: fmtNum(logs.filter(l => l.kind === "proposal").length), icon: "ri-file-list-line", color: "success" },
      { label: t("mer.ai.safetyBlocks"), value: fmtNum(logs.filter(l => l.blocked).length), icon: "ri-shield-line", color: "danger" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("mer.ai.aiUsesLast14Days")}
      labels={series.labels} values={series.values} seriesName={t("mer.ai.uses")} />
    <CrudDataTable title={t("mer.ai.aiAuditLog")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("mer.ai.searchQuestionDetail")}
      rowKey={l => l.id} emptyTitle={t("mer.ai.noAiAuditEntriesYet")}
      columns={[
        { key: "kind", header: t("mer.ai.activity"), render: l =>
          <span className="fw-medium">{kindLabel(l)}</span> },
        { key: "scope", header: t("mer.ai.dataScope"), render: scopeLabel },
        { key: "question", header: t("mer.ai.questionDetail"), render: l =>
          l.question || l.detail || "—" },
        { key: "blocked", header: t("mer.ai.safety"), render: l =>
          l.blocked
            ? <StatusBadge color="danger">{t("mer.ai.blocked")}</StatusBadge>
            : <StatusBadge color="success">{t("mer.ai.allowed")}</StatusBadge> },
        { key: "created", header: t("mer.ai.time"), render: l => fmtTime(l.createdAt) },
      ]} />
  </React.Fragment>;
}

const AiSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const [extraction, setExtraction] = useState<AiDocumentExtraction | null>(null);
  const [active, setActive] = useState(section);
  useEffect(() => { setActive(section); }, [section]);
  const titles: Record<string, string> = {
    documents: t("mer.ai.documentExtraction"),
    "accounting-proposals": t("mer.ai.accountingProposals"),
    ask: t("mer.ai.askYourData"),
    suggestions: t("mer.ai.aiSuggestions39b7"),
    forecasts: t("mer.ai.revenueForecast"),
    drafts: t("mer.ai.aiDrafts"),
    anomalies: t("mer.ai.anomalyAlerts"),
    "audit-log": t("mer.ai.aiAuditLog"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[active] ?? "AI Copilot"}
          pageTitle={t("mer.ai.operationsAi")} />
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
