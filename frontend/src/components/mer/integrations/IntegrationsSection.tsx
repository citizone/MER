"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, CardBody, Input } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  cancelEInvoice, createBatch, createPayment, createProvider, createRegister,
  draftEInvoice, failPayment, getEInvoiceByNumber, integrationHealth,
  integrationsOrgId, issueEInvoice, listBatches, listEInvoices, listPayments,
  listProviders, listRegisters, reconcilePayments, refundPayment,
  replaceEInvoice, retryBatch, settlePayment, updateProvider, updateRegister,
  type CashRegister, type CashRegisterBatch, type EInvoice,
  type PaymentTransaction, type ProviderConfig, type ReconciliationReport,
} from "@/lib/mer/integrations";
import {
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, StatusPill, TAX_CODE_RE, ValidatedInput, countBy, newestFirst, sumBy, useLang, type ConfirmState, type Lang,
} from "../documents/bizKit";
import { useTranslation } from "react-i18next";
import i18n from "@/components/Common/data/i18n";
import { matchesSearch } from "@/lib/mer/text";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

// StatusPill (bizKit, outside this cluster) still takes {vi,en,color}
// maps; resolve our locale keys into that shape at render time.
const statusPillMap = (
  map: Record<string, { key: string; color: string }>
): Record<string, { vi: string; en: string; color: never }> =>
  Object.fromEntries(
    Object.entries(map).map(([status, entry]) => [
      status,
      { vi: t(entry.key), en: t(entry.key), color: entry.color as never },
    ])
  );

// Integrations & e-invoicing: payment lifecycle + statement reconciliation,
// e-invoice draft/issue/cancel/replace, tax cash registers with
// transmission batches, provider configuration and health summary.
// Invoice/payment/register numbers are business codes; internal ids and
// provider secrets are never shown.

const PAY_STATUS = {
  pending: { key: "mer.integrations.pending", color: "warning" as const },
  succeeded: { key: "mer.integrations.succeeded", color: "success" as const },
  failed: { key: "mer.integrations.failed", color: "danger" as const },
  refunded: { key: "mer.integrations.refunded", color: "info" as const },
};
const METHOD: Record<string, { key: string }> = {
  card: { key: "mer.integrations.card" }, qr: { key: "mer.integrations.qrCode" },
  wallet: { key: "mer.integrations.eWallet" },
  "bank-transfer": { key: "mer.integrations.bankTransfer" },
};
const EINVOICE_STATUS = {
  draft: { key: "mer.integrations.draft", color: "warning" as const },
  issued: { key: "mer.integrations.issued", color: "success" as const },
  cancelled: { key: "mer.integrations.cancelled", color: "danger" as const },
  replaced: { key: "mer.integrations.replaced", color: "info" as const },
};
const SOURCE_TYPE: Record<string, { key: string }> = {
  "b2b-invoice": { key: "mer.integrations.wholesaleInvoice" },
  "pos-order": { key: "mer.integrations.posOrder" },
  "finance-document": { key: "mer.integrations.financeDocument" },
};
const REGISTER_STATUS = {
  active: { key: "mer.integrations.active", color: "success" as const },
  inactive: { key: "mer.integrations.inactive", color: "secondary" as const },
  transmitted: { key: "mer.integrations.transmitted", color: "success" as const },
  failed: { key: "mer.integrations.transmissionFailed", color: "danger" as const },
};

function useIntegrations(lang: Lang) {
  const { t } = useTranslation();
  const orgId = integrationsOrgId();
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [einvoices, setEinvoices] = useState<EInvoice[]>([]);
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [pay, ein, reg, prov] = await Promise.all([
        listPayments(orgId, {}, 1, 100), listEInvoices(orgId, {}, 1, 100),
        listRegisters(orgId, 1, 100), listProviders(orgId, {}, 1, 100),
      ]);
      setPayments(newestFirst(pay.items));
      setEinvoices(newestFirst(ein.items));
      setRegisters(newestFirst(reg.items));
      setProviders(newestFirst(prov.items));
    } catch (e) {
      setError(errText(e, t("mer.integrations.couldNotLoadIntegrationData")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  return { orgId, payments, einvoices, registers, providers, loading, error, load };
}
type IntegrationsData = ReturnType<typeof useIntegrations>;

function Dashboard({ lang, data }: { lang: Lang; data: IntegrationsData }) {
  const { t } = useTranslation();
  const byStatus = countBy(data.einvoices, e => e.status);
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.integrations.paymentTransactions"), value: data.payments.length, icon: "ri-bank-card-line", color: "primary" },
        { label: t("mer.integrations.collected"),
          value: fmtVnd(sumBy(data.payments.filter(p => p.status === "succeeded"), p => p.amount)),
          icon: "ri-money-dollar-circle-line", color: "success" },
        { label: t("mer.integrations.eInvoicesIssued"),
          value: data.einvoices.filter(e => e.status === "issued").length, icon: "ri-bill-line", color: "info" },
        { label: t("mer.integrations.activeCashRegisters"),
          value: data.registers.filter(r => r.status === "active").length, icon: "ri-calculator-line", color: "warning" },
      ]}
      chartTitle={t("mer.integrations.eInvoicesByStatus")}
      chart={Object.entries(EINVOICE_STATUS).map(([k, v]) => ({
        label: t(v.key), value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Payments ────────────────────────────────────────────────────────────────
const PaymentsView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = useIntegrations(lang);
  const { orgId, payments, providers, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<PaymentTransaction | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [refundFor, setRefundFor] = useState<PaymentTransaction | null>(null);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [report, setReport] = useState<ReconciliationReport | null>(null);
  const filtered = payments.filter(p => (!status || p.status === status) &&
    matchesSearch(search, p.number, p.provider, p.providerReference));
  const providerOptions = providers.filter(p => p.kind === "payment")
    .map(p => ({ value: p.provider, label: p.displayName }));

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={t("mer.integrations.payments")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.integrations.searchTransactionOrProvider")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.integrations.recordPayment")}
        emptyTitle={t("mer.integrations.noPaymentTransactionsYet")}
        onRowClick={setSelected} rowKey={p => p.id}
        toolbar={
          <React.Fragment>
            <Input type="select" style={{ width: 180 }} value={status}
              onChange={e => setStatus(e.target.value)}
              aria-label={t("mer.integrations.filterByStatus")}>
              <option value="">{t("mer.integrations.allStatuses")}</option>
              {Object.entries(PAY_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{t(v.key)}</option>))}
            </Input>
            <Button color="light" onClick={() => setReconcileOpen(true)}>
              {t("mer.integrations.reconcileStatement")}
            </Button>
          </React.Fragment>
        }
        columns={[
          { key: "number", header: t("mer.integrations.transactionNo"), render: p => <span className="fw-medium">{p.number}</span> },
          { key: "provider", header: t("mer.integrations.provider"), render: p => p.provider },
          { key: "method", header: t("mer.integrations.method"), render: p => (METHOD[p.method] ? t(METHOD[p.method].key) : p.method) },
          { key: "amount", header: t("mer.integrations.amount"), render: p => fmtVnd(p.amount) },
          { key: "created", header: t("mer.integrations.created"), render: p => fmtTime(p.createdAt) },
          { key: "status", header: t("mer.integrations.status"), render: p => <StatusPill status={p.status} map={statusPillMap(PAY_STATUS)} lang={lang} /> },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: t("mer.integrations.markSucceeded"), icon: "ri-check-line",
                hidden: p.status !== "pending",
                onClick: () => setConfirm({
                  title: t("mer.integrations.confirmSuccessfulPayment"),
                  message: `${p.number} · ${fmtVnd(p.amount)}`,
                  confirmLabel: t("mer.integrations.succeeded"),
                  onConfirm: async () => {
                    await settlePayment(orgId, p.id);
                    notifySuccess(t("mer.integrations.paymentSucceeded"));
                    void load();
                  },
                }) },
              { label: t("mer.integrations.markFailed"), icon: "ri-close-line", color: "danger",
                hidden: p.status !== "pending",
                onClick: () => setConfirm({
                  title: t("mer.integrations.markTransactionFailed"),
                  message: p.number, confirmLabel: t("mer.integrations.failed"), color: "danger",
                  onConfirm: async () => {
                    await failPayment(orgId, p.id, t("mer.integrations.markedManuallyInAdmin"));
                    notifySuccess(t("mer.integrations.transactionMarkedFailed"));
                    void load();
                  },
                }) },
              { label: t("mer.integrations.refund"), icon: "ri-refund-line",
                hidden: p.status !== "succeeded" && p.status !== "refunded",
                onClick: () => setRefundFor(p) },
            ]} />
          ) },
        ]}
      />
      {report && (
        <Alert color="info">
          {t("mer.integrations.reconciliationValueValueMatchedValueMissingIn", { v0: report.provider, v1: report.matched, v2: report.missingInSystem.length, v3: report.missingAtProvider.length, v4: report.amountMismatches.length })}
        </Alert>
      )}
      <CrudFormModal isOpen={createOpen} title={t("mer.integrations.recordPayment691c")}
        submitLabel={t("mer.integrations.record")} onClose={() => setCreateOpen(false)}
        initialValues={{ provider: providerOptions[0]?.value ?? "", method: "qr",
          amount: "", providerReference: "" }}
        fields={[
          { name: "provider", label: t("mer.integrations.paymentProvider"),
            type: providerOptions.length ? "select" : "text", required: true, col: 6,
            options: providerOptions },
          { name: "method", label: t("mer.integrations.method"), type: "select", required: true, col: 6,
            options: Object.entries(METHOD).map(([k, v]) => ({ value: k, label: t(v.key) })) },
          { name: "amount", label: t("mer.integrations.amounta036"), type: "number", required: true, min: 1, col: 6 },
          { name: "providerReference", label: t("mer.integrations.providerReference"),
            required: true, col: 6 },
        ]}
        onSubmit={async v => {
          await createPayment(orgId, {
            provider: String(v.provider),
            method: String(v.method) as PaymentTransaction["method"],
            amount: Number(v.amount),
            providerReference: String(v.providerReference),
          });
          notifySuccess(t("mer.integrations.paymentRecorded"));
          void load();
        }} />
      <CrudFormModal isOpen={!!refundFor}
        title={t("mer.integrations.refundTransaction")}
        submitLabel={t("mer.integrations.refund")} onClose={() => setRefundFor(null)}
        initialValues={{ amount: "" }}
        fields={[
          { name: "amount", label: t("mer.integrations.refundAmount"),
            type: "number", required: true, min: 1,
            max: refundFor ? refundFor.amount - refundFor.refundedAmount : undefined,
            helpText: refundFor
              ? t("mer.integrations.valueStillRefundable", { v0: fmtVnd(refundFor.amount - refundFor.refundedAmount) })
              : undefined },
        ]}
        onSubmit={async v => {
          if (!refundFor) return;
          await refundPayment(orgId, refundFor.id, Number(v.amount));
          notifySuccess(t("mer.integrations.refundRecorded"));
          void load();
        }} />
      <CrudFormModal isOpen={reconcileOpen}
        title={t("mer.integrations.reconcileProviderStatement")}
        submitLabel={t("mer.integrations.reconcile")} onClose={() => setReconcileOpen(false)}
        initialValues={{ provider: providerOptions[0]?.value ?? "", providerReference: "", amount: "" }}
        fields={[
          { name: "provider", label: t("mer.integrations.provider"),
            type: providerOptions.length ? "select" : "text", required: true, col: 6,
            options: providerOptions },
          { name: "providerReference", label: t("mer.integrations.statementReference"),
            required: true, col: 6 },
          { name: "amount", label: t("mer.integrations.statementAmount"),
            type: "number", required: true, min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          setReport(await reconcilePayments(orgId, {
            provider: String(v.provider),
            lines: [{ providerReference: String(v.providerReference), amount: Number(v.amount) }],
          }));
          notifySuccess(t("mer.integrations.statementReconciled"));
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${t("mer.integrations.transaction")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [t("mer.integrations.provider"), selected.provider],
            [t("mer.integrations.method"), (METHOD[selected.method] ? t(METHOD[selected.method].key) : selected.method)],
            [t("mer.integrations.amount"), fmtVnd(selected.amount)],
            [t("mer.integrations.refunded3505"), fmtVnd(selected.refundedAmount)],
            [t("mer.integrations.reference"), selected.providerReference],
            [t("mer.integrations.status"), <StatusPill key="s" status={selected.status} map={statusPillMap(PAY_STATUS)} lang={lang} />],
            [t("mer.integrations.failureReason"), selected.failureReason ?? "—"],
            [t("mer.integrations.settled"), fmtTime(selected.settledAt)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── E-invoices ──────────────────────────────────────────────────────────────
const EInvoicesView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = useIntegrations(lang);
  const { orgId, einvoices, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<EInvoice | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [lookupNumber, setLookupNumber] = useState("");
  const filtered = einvoices.filter(e => (!status || e.status === status) &&
    matchesSearch(search, e.invoiceNumber, e.series, e.buyerName, e.buyerTaxCode));

  const act = (e: EInvoice, title: string, label: string, color: string,
    fn: () => Promise<unknown>, ok: string) =>
    setConfirm({
      title, message: e.invoiceNumber ?? `${e.series} · ${e.buyerName ?? ""}`,
      confirmLabel: label, color,
      onConfirm: async () => { await fn(); notifySuccess(ok); void load(); },
    });

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.integrations.lookUpEInvoiceByNumber")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: "min(260px, 100%)" }}>
            <ValidatedInput label={t("mer.integrations.invoiceNumber")}
              value={lookupNumber} onChange={setLookupNumber} />
          </div>
          <Button color="primary" className="mb-3" disabled={!lookupNumber.trim()}
            onClick={async () => {
              try { setSelected(await getEInvoiceByNumber(orgId, lookupNumber.trim())); }
              catch (e) { notifyError(e, t("mer.integrations.noEInvoiceWithThatNumber")); }
            }}>
            {t("mer.integrations.lookUp")}
          </Button>
        </div>
      </CardBody></Card>
      <CrudDataTable
        title={t("mer.integrations.eInvoices")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.integrations.searchInvoiceNumberBuyerTaxCode")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.integrations.draftEInvoice")}
        emptyTitle={t("mer.integrations.noEInvoicesYet")}
        onRowClick={setSelected} rowKey={e => e.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.integrations.filterByStatus")}>
            <option value="">{t("mer.integrations.allStatuses")}</option>
            {Object.entries(EINVOICE_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{t(v.key)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: t("mer.integrations.invoiceNo"),
            render: e => <span className="fw-medium">{e.invoiceNumber ?? t("mer.integrations.notNumbered")}</span> },
          { key: "series", header: t("mer.integrations.series"), render: e => e.series },
          { key: "buyer", header: t("mer.integrations.buyer"), render: e => e.buyerName ?? "—" },
          { key: "total", header: t("mer.integrations.total"), render: e => fmtVnd(e.total) },
          { key: "created", header: t("mer.integrations.created"), render: e => fmtTime(e.createdAt) },
          { key: "status", header: t("mer.integrations.status"), render: e => <StatusPill status={e.status} map={statusPillMap(EINVOICE_STATUS)} lang={lang} /> },
          { key: "actions", header: "", render: e => (
            <CrudRowActions actions={[
              { label: t("mer.integrations.issue"), icon: "ri-send-plane-line",
                hidden: e.status !== "draft",
                onClick: () => act(e, t("mer.integrations.issueEInvoice"),
                  t("mer.integrations.issue"), "primary",
                  () => issueEInvoice(orgId, e.id),
                  t("mer.integrations.eInvoiceIssued")) },
              { label: t("mer.integrations.replaceInvoice"), icon: "ri-refresh-line",
                hidden: e.status !== "issued",
                onClick: () => act(e, t("mer.integrations.replaceThisInvoice"),
                  t("mer.integrations.replace"), "warning",
                  () => replaceEInvoice(orgId, e.id),
                  t("mer.integrations.replacementInvoiceCreated")) },
              { label: t("mer.integrations.cancelInvoice"), icon: "ri-close-line", color: "danger",
                hidden: e.status === "cancelled" || e.status === "replaced",
                onClick: () => act(e, t("mer.integrations.cancelEInvoice"),
                  t("mer.integrations.cancelInvoice"), "danger",
                  () => cancelEInvoice(orgId, e.id),
                  t("mer.integrations.eInvoiceCancelled")) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.integrations.draftEInvoiceccf4")}
        submitLabel={t("mer.integrations.createDraft")} onClose={() => setCreateOpen(false)}
        initialValues={{ sourceType: "pos-order", sourceCode: "", buyerName: "",
          buyerTaxCode: "", subtotal: "", vatAmount: "", series: "" }}
        fields={[
          { name: "sourceType", label: t("mer.integrations.invoiceSource"), type: "select", required: true, col: 6,
            options: Object.entries(SOURCE_TYPE).map(([k, v]) => ({ value: k, label: t(v.key) })) },
          { name: "sourceCode", label: t("mer.integrations.sourceDocumentCode"), required: true, col: 6 },
          { name: "buyerName", label: t("mer.integrations.buyerName"), col: 6 },
          { name: "buyerTaxCode", label: t("mer.integrations.buyerTaxCode"), col: 6,
            pattern: TAX_CODE_RE,
            patternMessage: t("mer.integrations.taxCodeIs10DigitsOr10") },
          { name: "subtotal", label: t("mer.integrations.subtotal"), type: "number", min: 0, col: 4 },
          { name: "vatAmount", label: t("mer.integrations.vat"), type: "number", min: 0, col: 4 },
          { name: "series", label: t("mer.integrations.invoiceSeries"), col: 4 },
        ]}
        onSubmit={async v => {
          await draftEInvoice(orgId, {
            sourceType: String(v.sourceType) as EInvoice["sourceType"],
            sourceId: String(v.sourceCode),
            buyerName: String(v.buyerName) || undefined,
            buyerTaxCode: String(v.buyerTaxCode) || undefined,
            subtotal: v.subtotal ? Number(v.subtotal) : undefined,
            vatAmount: v.vatAmount ? Number(v.vatAmount) : undefined,
            series: String(v.series) || undefined,
          });
          notifySuccess(t("mer.integrations.eInvoiceDrafted"));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected?.invoiceNumber ?? t("mer.integrations.draftEInvoice2fd4")}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [t("mer.integrations.series"), selected.series],
            [t("mer.integrations.source"), (SOURCE_TYPE[selected.sourceType] ? t(SOURCE_TYPE[selected.sourceType].key) : selected.sourceType)],
            [t("mer.integrations.buyer"), selected.buyerName ?? "—"],
            [t("mer.integrations.buyerTaxCode"), selected.buyerTaxCode ?? "—"],
            [t("mer.integrations.subtotal6cdd"), fmtVnd(selected.subtotal)],
            [t("mer.integrations.vatc531"), fmtVnd(selected.vatAmount)],
            [t("mer.integrations.total"), fmtVnd(selected.total)],
            [t("mer.integrations.provider"), selected.provider],
            [t("mer.integrations.status"), <StatusPill key="s" status={selected.status} map={statusPillMap(EINVOICE_STATUS)} lang={lang} />],
            [t("mer.integrations.issued2eb0"), fmtTime(selected.issuedAt)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Cash registers ──────────────────────────────────────────────────────────
const CashRegistersView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = useIntegrations(lang);
  const { orgId, registers, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CashRegister | null>(null);
  const [selected, setSelected] = useState<CashRegister | null>(null);
  const [batches, setBatches] = useState<CashRegisterBatch[]>([]);
  const [batchOpen, setBatchOpen] = useState(false);
  const filtered = registers.filter(r => matchesSearch(search, r.code, r.name, r.series));

  const openDetail = async (r: CashRegister) => {
    setSelected(r);
    try {
      const page = await listBatches(orgId, r.id, 1, 50);
      setBatches(newestFirst(page.items));
    } catch { setBatches([]); }
  };
  const fields = (isEdit: boolean) => [
    { name: "code", label: t("mer.integrations.registerCode"), required: true, col: 4,
      disabled: isEdit, pattern: CODE_RE,
      patternMessage: t("mer.integrations.codeMayContainLettersDigitsDotsAnd") },
    { name: "name", label: t("mer.integrations.registerName"), required: true, col: 8 },
    ...(isEdit ? [] : [{ name: "warehouseCode", label: t("mer.integrations.warehouseStoreCode"),
      required: true, col: 6 }]),
    { name: "series", label: t("mer.integrations.invoiceSeries"), col: 6 },
    ...(isEdit ? [{ name: "status", label: t("mer.integrations.status"),
      type: "select" as const, col: 6,
      options: [
        { value: "active", label: t("mer.integrations.active") },
        { value: "inactive", label: t("mer.integrations.inactive") },
      ] }] : []),
  ];

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={t("mer.integrations.cashRegistersTaxConnected")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.integrations.searchRegisterCodeOrName")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.integrations.addRegister")}
        emptyTitle={t("mer.integrations.noCashRegistersYet")}
        onRowClick={r => void openDetail(r)} rowKey={r => r.id}
        columns={[
          { key: "code", header: t("mer.integrations.code"), render: r => <span className="fw-medium">{r.code}</span> },
          { key: "name", header: t("mer.integrations.name"), render: r => r.name },
          { key: "series", header: t("mer.integrations.series"), render: r => r.series },
          { key: "provider", header: t("mer.integrations.provider"), render: r => r.provider },
          { key: "status", header: t("mer.integrations.status"), render: r => <StatusPill status={r.status} map={statusPillMap(REGISTER_STATUS)} lang={lang} /> },
          { key: "actions", header: "", render: r => (
            <CrudRowActions actions={[
              { label: t("mer.integrations.viewTransmissionBatches"), icon: "ri-eye-fill",
                onClick: () => void openDetail(r) },
              { label: t("mer.integrations.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(r) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.integrations.addCashRegister")}
        submitLabel={t("mer.integrations.addRegister4a6c")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", warehouseCode: "", series: "" }}
        fields={fields(false)}
        onSubmit={async v => {
          await createRegister(orgId, {
            code: String(v.code), name: String(v.name),
            warehouseId: String(v.warehouseCode),
            series: String(v.series) || undefined,
          });
          notifySuccess(t("mer.integrations.cashRegisterAdded"));
          void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={t("mer.integrations.editCashRegister")}
        submitLabel={t("mer.integrations.saveChanges")} onClose={() => setEditing(null)}
        initialValues={{ code: editing?.code ?? "", name: editing?.name ?? "",
          series: editing?.series ?? "", status: editing?.status ?? "active" }}
        fields={fields(true)}
        onSubmit={async v => {
          if (!editing) return;
          await updateRegister(orgId, editing.id, {
            name: String(v.name), series: String(v.series) || undefined,
            status: String(v.status) as CashRegister["status"],
          });
          notifySuccess(t("mer.integrations.cashRegisterUpdated"));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)} size="lg"
        footer={
          <Button color="primary" onClick={() => setBatchOpen(true)}>
            {t("mer.integrations.newTransmissionBatch")}
          </Button>
        }>
        {selected && (
          <CrudDataTable
            title={t("mer.integrations.taxTransmissionBatches")}
            rows={batches} rowKey={b => b.id}
            emptyTitle={t("mer.integrations.noTransmissionBatchesYet")}
            columns={[
              { key: "number", header: t("mer.integrations.batchNo"), render: b => <span className="fw-medium">{b.number}</span> },
              { key: "period", header: t("mer.integrations.period"), render: b => `${b.periodStart} → ${b.periodEnd}` },
              { key: "orders", header: t("mer.integrations.orders"), render: b => b.orderCount },
              { key: "total", header: t("mer.integrations.total"), render: b => fmtVnd(b.total) },
              { key: "attempts", header: t("mer.integrations.attempts"), render: b => b.attempts },
              { key: "status", header: t("mer.integrations.status"), render: b => <StatusPill status={b.status} map={statusPillMap(REGISTER_STATUS)} lang={lang} /> },
              { key: "actions", header: "", render: b => (
                <CrudRowActions actions={[
                  { label: t("mer.integrations.retryTransmission"), icon: "ri-refresh-line",
                    hidden: b.status !== "failed",
                    onClick: async () => {
                      try {
                        await retryBatch(orgId, selected.id, b.id);
                        notifySuccess(t("mer.integrations.batchRetransmitted"));
                        void openDetail(selected);
                      } catch (e) { notifyError(e); }
                    } },
                ]} />
              ) },
            ]}
          />
        )}
      </DetailModal>
      <CrudFormModal isOpen={batchOpen}
        title={t("mer.integrations.newTransmissionBatch")}
        submitLabel={t("mer.integrations.createBatch")}
        onClose={() => setBatchOpen(false)}
        initialValues={{ periodStart: "", periodEnd: "" }}
        fields={[
          { name: "periodStart", label: t("mer.integrations.fromDate"), type: "date", required: true, col: 6 },
          { name: "periodEnd", label: t("mer.integrations.toDate"), type: "date", required: true, col: 6,
            validate: (v, values) => v && values.periodStart && v < String(values.periodStart)
              ? t("mer.integrations.endDateMustBeAfterStartDate") : null },
        ]}
        onSubmit={async v => {
          if (!selected) return;
          await createBatch(orgId, selected.id, {
            periodStart: String(v.periodStart), periodEnd: String(v.periodEnd),
          });
          notifySuccess(t("mer.integrations.transmissionBatchCreated"));
          void openDetail(selected);
        }} />
    </React.Fragment>
  );
};

// ── Providers + health ──────────────────────────────────────────────────────
const ProvidersView = () => {
  const { t } = useTranslation();
  const lang = useLang();
  const data = useIntegrations(lang);
  const { orgId, providers, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderConfig | null>(null);
  const [health, setHealth] = useState<string | null>(null);
  const filtered = providers.filter(p => (!kind || p.kind === kind) &&
    matchesSearch(search, p.displayName, p.provider));
  const kindLabel = (k: string) =>
    k === "payment" ? t("mer.integrations.payment") : t("mer.integrations.eInvoicing");

  useEffect(() => {
    integrationHealth(orgId)
      .then(h => {
        const rows = (h as { providers?: unknown[] }).providers;
        setHealth(Array.isArray(rows)
          ? t("mer.integrations.valueProvidersUnderConnectionHealthMonitoring", { v0: rows.length })
          : null);
      })
      .catch(() => setHealth(null));
  }, [orgId, lang]);

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      {health && <Alert color="info">{health}</Alert>}
      <CrudDataTable
        title={t("mer.integrations.integrationProviders")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.integrations.searchProviders")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.integrations.addProvider")}
        emptyTitle={t("mer.integrations.noProvidersConfiguredYet")}
        emptyHint={t("mer.integrations.providerSecretsLiveInThePlatformSecret")}
        rowKey={p => p.id}
        toolbar={
          <Input type="select" style={{ width: 200 }} value={kind}
            onChange={e => setKind(e.target.value)}
            aria-label={t("mer.integrations.filterByKind")}>
            <option value="">{t("mer.integrations.allKinds")}</option>
            <option value="payment">{t("mer.integrations.payment")}</option>
            <option value="einvoice">{t("mer.integrations.eInvoicing")}</option>
          </Input>
        }
        columns={[
          { key: "name", header: t("mer.integrations.displayName"), render: p => <span className="fw-medium">{p.displayName}</span> },
          { key: "provider", header: t("mer.integrations.provider"), render: p => p.provider },
          { key: "kind", header: t("mer.integrations.kind"), render: p => kindLabel(p.kind) },
          { key: "active", header: t("mer.integrations.status"),
            render: p => <StatusPill status={p.active ? "active" : "inactive"} map={statusPillMap(REGISTER_STATUS)} lang={lang} /> },
          { key: "updated", header: t("mer.integrations.updated"), render: p => fmtTime(p.updatedAt) },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: t("mer.integrations.editConfiguration"), icon: "ri-pencil-fill",
                onClick: () => setEditing(p) },
              { label: p.active ? t("mer.integrations.deactivate") : t("mer.integrations.activate"),
                icon: "ri-forbid-line", color: p.active ? "warning" : "success",
                onClick: async () => {
                  try {
                    await updateProvider(orgId, p.id, { active: !p.active });
                    notifySuccess(t("mer.integrations.providerStatusUpdated"));
                    void load();
                  } catch (e) { notifyError(e); }
                } },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.integrations.addIntegrationProvider")}
        submitLabel={t("mer.integrations.addProvider")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ kind: "payment", provider: "", displayName: "" }}
        fields={[
          { name: "kind", label: t("mer.integrations.integrationKind"), type: "select", required: true, col: 6,
            options: [
              { value: "payment", label: t("mer.integrations.payment") },
              { value: "einvoice", label: t("mer.integrations.eInvoicing") },
            ] },
          { name: "provider", label: t("mer.integrations.providerName"), required: true, col: 6 },
          { name: "displayName", label: t("mer.integrations.displayName"), required: true },
        ]}
        onSubmit={async v => {
          await createProvider(orgId, {
            kind: String(v.kind) as ProviderConfig["kind"],
            provider: String(v.provider), displayName: String(v.displayName),
          });
          notifySuccess(t("mer.integrations.providerAdded"));
          void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={t("mer.integrations.editProvider")}
        submitLabel={t("mer.integrations.saveChanges")} onClose={() => setEditing(null)}
        initialValues={{ displayName: editing?.displayName ?? "", active: editing?.active ?? true }}
        fields={[
          { name: "displayName", label: t("mer.integrations.displayName"), required: true },
          { name: "active", label: t("mer.integrations.active"), type: "checkbox" },
        ]}
        onSubmit={async v => {
          if (!editing) return;
          await updateProvider(orgId, editing.id, {
            displayName: String(v.displayName), active: v.active === true,
          });
          notifySuccess(t("mer.integrations.providerUpdated"));
          void load();
        }} />
    </React.Fragment>
  );
};

const IntegrationsSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={t("mer.integrations.integrationsEInvoicing")}
        pageTitle={t("mer.integrations.accountingFinance")} />
      {section === "payments" && <PaymentsView />}
      {section === "einvoices" && <EInvoicesView />}
      {section === "cash-registers" && <CashRegistersView />}
      {section === "providers" && <ProvidersView />}
    </div></div>
  );
};

export default IntegrationsSection;
