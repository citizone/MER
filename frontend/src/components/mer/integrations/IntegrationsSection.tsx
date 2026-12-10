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
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, StatusPill,
  TAX_CODE_RE, ValidatedInput, countBy, matchQuery, newestFirst, sumBy, useLang,
  type ConfirmState, type Lang,
} from "../documents/bizKit";

// Integrations & e-invoicing: payment lifecycle + statement reconciliation,
// e-invoice draft/issue/cancel/replace, tax cash registers with
// transmission batches, provider configuration and health summary.
// Invoice/payment/register numbers are business codes; internal ids and
// provider secrets are never shown.

const PAY_STATUS = {
  pending: { vi: "Chờ xử lý", en: "Pending", color: "warning" as const },
  succeeded: { vi: "Thành công", en: "Succeeded", color: "success" as const },
  failed: { vi: "Thất bại", en: "Failed", color: "danger" as const },
  refunded: { vi: "Đã hoàn tiền", en: "Refunded", color: "info" as const },
};
const METHOD: Record<string, { vi: string; en: string }> = {
  card: { vi: "Thẻ", en: "Card" }, qr: { vi: "Mã QR", en: "QR code" },
  wallet: { vi: "Ví điện tử", en: "E-wallet" },
  "bank-transfer": { vi: "Chuyển khoản", en: "Bank transfer" },
};
const EINVOICE_STATUS = {
  draft: { vi: "Nháp", en: "Draft", color: "warning" as const },
  issued: { vi: "Đã phát hành", en: "Issued", color: "success" as const },
  cancelled: { vi: "Đã huỷ", en: "Cancelled", color: "danger" as const },
  replaced: { vi: "Đã thay thế", en: "Replaced", color: "info" as const },
};
const SOURCE_TYPE: Record<string, { vi: string; en: string }> = {
  "b2b-invoice": { vi: "Hoá đơn bán sỉ", en: "Wholesale invoice" },
  "pos-order": { vi: "Đơn bán tại quầy", en: "POS order" },
  "finance-document": { vi: "Chứng từ tài chính", en: "Finance document" },
};
const REGISTER_STATUS = {
  active: { vi: "Đang hoạt động", en: "Active", color: "success" as const },
  inactive: { vi: "Ngừng hoạt động", en: "Inactive", color: "secondary" as const },
  transmitted: { vi: "Đã truyền thuế", en: "Transmitted", color: "success" as const },
  failed: { vi: "Truyền thất bại", en: "Transmission failed", color: "danger" as const },
};

function useIntegrations(lang: Lang) {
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
      setError(errText(e, L(lang, "Không tải được dữ liệu tích hợp.", "Could not load integration data.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  return { orgId, payments, einvoices, registers, providers, loading, error, load };
}
type IntegrationsData = ReturnType<typeof useIntegrations>;

function Dashboard({ lang, data }: { lang: Lang; data: IntegrationsData }) {
  const byStatus = countBy(data.einvoices, e => e.status);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Giao dịch thanh toán", "Payment transactions"), value: data.payments.length, icon: "ri-bank-card-line", color: "primary" },
        { label: L(lang, "Đã thu thành công", "Collected"),
          value: fmtVnd(sumBy(data.payments.filter(p => p.status === "succeeded"), p => p.amount)),
          icon: "ri-money-dollar-circle-line", color: "success" },
        { label: L(lang, "Hoá đơn điện tử đã phát hành", "E-invoices issued"),
          value: data.einvoices.filter(e => e.status === "issued").length, icon: "ri-bill-line", color: "info" },
        { label: L(lang, "Máy tính tiền đang hoạt động", "Active cash registers"),
          value: data.registers.filter(r => r.status === "active").length, icon: "ri-calculator-line", color: "warning" },
      ]}
      chartTitle={L(lang, "Hoá đơn điện tử theo trạng thái", "E-invoices by status")}
      chart={Object.entries(EINVOICE_STATUS).map(([k, v]) => ({
        label: L(lang, v.vi, v.en), value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Payments ────────────────────────────────────────────────────────────────
const PaymentsView = () => {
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
    matchQuery(search, p.number, p.provider, p.providerReference));
  const providerOptions = providers.filter(p => p.kind === "payment")
    .map(p => ({ value: p.provider, label: p.displayName }));

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Thanh toán", "Payments")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số giao dịch, nhà cung cấp…", "Search transaction or provider…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Ghi giao dịch", "Record payment")}
        emptyTitle={L(lang, "Chưa có giao dịch thanh toán nào", "No payment transactions yet")}
        onRowClick={setSelected} rowKey={p => p.id}
        toolbar={
          <React.Fragment>
            <Input type="select" style={{ width: 180 }} value={status}
              onChange={e => setStatus(e.target.value)}
              aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
              <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
              {Object.entries(PAY_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
            </Input>
            <Button color="light" onClick={() => setReconcileOpen(true)}>
              {L(lang, "Đối soát sao kê", "Reconcile statement")}
            </Button>
          </React.Fragment>
        }
        columns={[
          { key: "number", header: L(lang, "Số giao dịch", "Transaction no."), render: p => <span className="fw-medium">{p.number}</span> },
          { key: "provider", header: L(lang, "Nhà cung cấp", "Provider"), render: p => p.provider },
          { key: "method", header: L(lang, "Phương thức", "Method"), render: p => L(lang, METHOD[p.method]?.vi ?? p.method, METHOD[p.method]?.en ?? p.method) },
          { key: "amount", header: L(lang, "Số tiền", "Amount"), render: p => fmtVnd(p.amount) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: p => fmtTime(p.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: p => <StatusPill status={p.status} map={PAY_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: L(lang, "Xác nhận thành công", "Mark succeeded"), icon: "ri-check-line",
                hidden: p.status !== "pending",
                onClick: () => setConfirm({
                  title: L(lang, "Xác nhận thanh toán thành công?", "Confirm successful payment?"),
                  message: `${p.number} · ${fmtVnd(p.amount)}`,
                  confirmLabel: L(lang, "Thành công", "Succeeded"),
                  onConfirm: async () => {
                    await settlePayment(orgId, p.id);
                    notifySuccess(L(lang, "Đã ghi nhận thanh toán thành công.", "Payment succeeded."));
                    void load();
                  },
                }) },
              { label: L(lang, "Đánh dấu thất bại", "Mark failed"), icon: "ri-close-line", color: "danger",
                hidden: p.status !== "pending",
                onClick: () => setConfirm({
                  title: L(lang, "Đánh dấu giao dịch thất bại?", "Mark transaction failed?"),
                  message: p.number, confirmLabel: L(lang, "Thất bại", "Failed"), color: "danger",
                  onConfirm: async () => {
                    await failPayment(orgId, p.id, L(lang, "Đánh dấu thủ công từ admin", "Marked manually in admin"));
                    notifySuccess(L(lang, "Đã đánh dấu giao dịch thất bại.", "Transaction marked failed."));
                    void load();
                  },
                }) },
              { label: L(lang, "Hoàn tiền", "Refund"), icon: "ri-refund-line",
                hidden: p.status !== "succeeded" && p.status !== "refunded",
                onClick: () => setRefundFor(p) },
            ]} />
          ) },
        ]}
      />
      {report && (
        <Alert color="info">
          {L(lang,
            `Đối soát ${report.provider}: khớp ${report.matched} dòng, thiếu trong hệ thống ${report.missingInSystem.length}, thiếu phía nhà cung cấp ${report.missingAtProvider.length}, lệch số tiền ${report.amountMismatches.length}.`,
            `Reconciliation ${report.provider}: ${report.matched} matched, ${report.missingInSystem.length} missing in system, ${report.missingAtProvider.length} missing at provider, ${report.amountMismatches.length} amount mismatches.`)}
        </Alert>
      )}
      <CrudFormModal isOpen={createOpen} title={L(lang, "Ghi giao dịch thanh toán", "Record payment")}
        submitLabel={L(lang, "Ghi giao dịch", "Record")} onClose={() => setCreateOpen(false)}
        initialValues={{ provider: providerOptions[0]?.value ?? "", method: "qr",
          amount: "", providerReference: "" }}
        fields={[
          { name: "provider", label: L(lang, "Nhà cung cấp thanh toán", "Payment provider"),
            type: providerOptions.length ? "select" : "text", required: true, col: 6,
            options: providerOptions },
          { name: "method", label: L(lang, "Phương thức", "Method"), type: "select", required: true, col: 6,
            options: Object.entries(METHOD).map(([k, v]) => ({ value: k, label: L(lang, v.vi, v.en) })) },
          { name: "amount", label: L(lang, "Số tiền (₫)", "Amount (₫)"), type: "number", required: true, min: 1, col: 6 },
          { name: "providerReference", label: L(lang, "Mã tham chiếu nhà cung cấp", "Provider reference"),
            required: true, col: 6 },
        ]}
        onSubmit={async v => {
          await createPayment(orgId, {
            provider: String(v.provider),
            method: String(v.method) as PaymentTransaction["method"],
            amount: Number(v.amount),
            providerReference: String(v.providerReference),
          });
          notifySuccess(L(lang, "Đã ghi giao dịch thanh toán.", "Payment recorded."));
          void load();
        }} />
      <CrudFormModal isOpen={!!refundFor}
        title={L(lang, "Hoàn tiền giao dịch", "Refund transaction")}
        submitLabel={L(lang, "Hoàn tiền", "Refund")} onClose={() => setRefundFor(null)}
        initialValues={{ amount: "" }}
        fields={[
          { name: "amount", label: L(lang, "Số tiền hoàn (₫)", "Refund amount (₫)"),
            type: "number", required: true, min: 1,
            max: refundFor ? refundFor.amount - refundFor.refundedAmount : undefined,
            helpText: refundFor
              ? L(lang, `Còn có thể hoàn ${fmtVnd(refundFor.amount - refundFor.refundedAmount)}.`,
                  `${fmtVnd(refundFor.amount - refundFor.refundedAmount)} still refundable.`)
              : undefined },
        ]}
        onSubmit={async v => {
          if (!refundFor) return;
          await refundPayment(orgId, refundFor.id, Number(v.amount));
          notifySuccess(L(lang, "Đã hoàn tiền.", "Refund recorded."));
          void load();
        }} />
      <CrudFormModal isOpen={reconcileOpen}
        title={L(lang, "Đối soát sao kê nhà cung cấp", "Reconcile provider statement")}
        submitLabel={L(lang, "Đối soát", "Reconcile")} onClose={() => setReconcileOpen(false)}
        initialValues={{ provider: providerOptions[0]?.value ?? "", providerReference: "", amount: "" }}
        fields={[
          { name: "provider", label: L(lang, "Nhà cung cấp", "Provider"),
            type: providerOptions.length ? "select" : "text", required: true, col: 6,
            options: providerOptions },
          { name: "providerReference", label: L(lang, "Mã tham chiếu trên sao kê", "Statement reference"),
            required: true, col: 6 },
          { name: "amount", label: L(lang, "Số tiền trên sao kê (₫)", "Statement amount (₫)"),
            type: "number", required: true, min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          setReport(await reconcilePayments(orgId, {
            provider: String(v.provider),
            lines: [{ providerReference: String(v.providerReference), amount: Number(v.amount) }],
          }));
          notifySuccess(L(lang, "Đã đối soát sao kê.", "Statement reconciled."));
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${L(lang, "Giao dịch", "Transaction")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Nhà cung cấp", "Provider"), selected.provider],
            [L(lang, "Phương thức", "Method"), L(lang, METHOD[selected.method]?.vi ?? selected.method, METHOD[selected.method]?.en ?? selected.method)],
            [L(lang, "Số tiền", "Amount"), fmtVnd(selected.amount)],
            [L(lang, "Đã hoàn", "Refunded"), fmtVnd(selected.refundedAmount)],
            [L(lang, "Mã tham chiếu", "Reference"), selected.providerReference],
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={PAY_STATUS} lang={lang} />],
            [L(lang, "Lý do thất bại", "Failure reason"), selected.failureReason ?? "—"],
            [L(lang, "Quyết toán lúc", "Settled"), fmtTime(selected.settledAt)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── E-invoices ──────────────────────────────────────────────────────────────
const EInvoicesView = () => {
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
    matchQuery(search, e.invoiceNumber, e.series, e.buyerName, e.buyerTaxCode));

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
        <h5 className="card-title mb-3">{L(lang, "Tra cứu hoá đơn theo số", "Look up e-invoice by number")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: 260 }}>
            <ValidatedInput label={L(lang, "Số hoá đơn", "Invoice number")}
              value={lookupNumber} onChange={setLookupNumber} />
          </div>
          <Button color="primary" className="mb-3" disabled={!lookupNumber.trim()}
            onClick={async () => {
              try { setSelected(await getEInvoiceByNumber(orgId, lookupNumber.trim())); }
              catch (e) { notifyError(e, L(lang, "Không tìm thấy hoá đơn với số này.", "No e-invoice with that number.")); }
            }}>
            {L(lang, "Tra cứu", "Look up")}
          </Button>
        </div>
      </CardBody></Card>
      <CrudDataTable
        title={L(lang, "Hoá đơn điện tử", "E-invoices")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số hoá đơn, người mua, mã số thuế…", "Search invoice number, buyer, tax code…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Tạo hoá đơn nháp", "Draft e-invoice")}
        emptyTitle={L(lang, "Chưa có hoá đơn điện tử nào", "No e-invoices yet")}
        onRowClick={setSelected} rowKey={e => e.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(EINVOICE_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: L(lang, "Số hoá đơn", "Invoice no."),
            render: e => <span className="fw-medium">{e.invoiceNumber ?? L(lang, "Chưa cấp số", "Not numbered")}</span> },
          { key: "series", header: L(lang, "Ký hiệu", "Series"), render: e => e.series },
          { key: "buyer", header: L(lang, "Người mua", "Buyer"), render: e => e.buyerName ?? "—" },
          { key: "total", header: L(lang, "Tổng tiền", "Total"), render: e => fmtVnd(e.total) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: e => fmtTime(e.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: e => <StatusPill status={e.status} map={EINVOICE_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: e => (
            <CrudRowActions actions={[
              { label: L(lang, "Phát hành", "Issue"), icon: "ri-send-plane-line",
                hidden: e.status !== "draft",
                onClick: () => act(e, L(lang, "Phát hành hoá đơn điện tử?", "Issue e-invoice?"),
                  L(lang, "Phát hành", "Issue"), "primary",
                  () => issueEInvoice(orgId, e.id),
                  L(lang, "Đã phát hành hoá đơn điện tử.", "E-invoice issued.")) },
              { label: L(lang, "Thay thế hoá đơn", "Replace invoice"), icon: "ri-refresh-line",
                hidden: e.status !== "issued",
                onClick: () => act(e, L(lang, "Thay thế hoá đơn này?", "Replace this invoice?"),
                  L(lang, "Thay thế", "Replace"), "warning",
                  () => replaceEInvoice(orgId, e.id),
                  L(lang, "Đã tạo hoá đơn thay thế.", "Replacement invoice created.")) },
              { label: L(lang, "Huỷ hoá đơn", "Cancel invoice"), icon: "ri-close-line", color: "danger",
                hidden: e.status === "cancelled" || e.status === "replaced",
                onClick: () => act(e, L(lang, "Huỷ hoá đơn điện tử?", "Cancel e-invoice?"),
                  L(lang, "Huỷ hoá đơn", "Cancel invoice"), "danger",
                  () => cancelEInvoice(orgId, e.id),
                  L(lang, "Đã huỷ hoá đơn điện tử.", "E-invoice cancelled.")) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Tạo hoá đơn điện tử nháp", "Draft e-invoice")}
        submitLabel={L(lang, "Tạo nháp", "Create draft")} onClose={() => setCreateOpen(false)}
        initialValues={{ sourceType: "pos-order", sourceCode: "", buyerName: "",
          buyerTaxCode: "", subtotal: "", vatAmount: "", series: "" }}
        fields={[
          { name: "sourceType", label: L(lang, "Nguồn hoá đơn", "Invoice source"), type: "select", required: true, col: 6,
            options: Object.entries(SOURCE_TYPE).map(([k, v]) => ({ value: k, label: L(lang, v.vi, v.en) })) },
          { name: "sourceCode", label: L(lang, "Mã chứng từ nguồn", "Source document code"), required: true, col: 6 },
          { name: "buyerName", label: L(lang, "Tên người mua", "Buyer name"), col: 6 },
          { name: "buyerTaxCode", label: L(lang, "Mã số thuế người mua", "Buyer tax code"), col: 6,
            pattern: TAX_CODE_RE,
            patternMessage: L(lang, "Mã số thuế gồm 10 số (hoặc 10 số-3 số).", "Tax code is 10 digits (or 10-3 digits).") },
          { name: "subtotal", label: L(lang, "Tiền chưa thuế (₫)", "Subtotal (₫)"), type: "number", min: 0, col: 4 },
          { name: "vatAmount", label: L(lang, "Thuế GTGT (₫)", "VAT (₫)"), type: "number", min: 0, col: 4 },
          { name: "series", label: L(lang, "Ký hiệu hoá đơn", "Invoice series"), col: 4 },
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
          notifySuccess(L(lang, "Đã tạo hoá đơn nháp.", "E-invoice drafted."));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected?.invoiceNumber ?? L(lang, "Hoá đơn điện tử nháp", "Draft e-invoice")}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Ký hiệu", "Series"), selected.series],
            [L(lang, "Nguồn", "Source"), L(lang, SOURCE_TYPE[selected.sourceType]?.vi ?? selected.sourceType, SOURCE_TYPE[selected.sourceType]?.en ?? selected.sourceType)],
            [L(lang, "Người mua", "Buyer"), selected.buyerName ?? "—"],
            [L(lang, "Mã số thuế người mua", "Buyer tax code"), selected.buyerTaxCode ?? "—"],
            [L(lang, "Tiền chưa thuế", "Subtotal"), fmtVnd(selected.subtotal)],
            [L(lang, "Thuế GTGT", "VAT"), fmtVnd(selected.vatAmount)],
            [L(lang, "Tổng tiền", "Total"), fmtVnd(selected.total)],
            [L(lang, "Nhà cung cấp", "Provider"), selected.provider],
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={EINVOICE_STATUS} lang={lang} />],
            [L(lang, "Phát hành lúc", "Issued"), fmtTime(selected.issuedAt)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Cash registers ──────────────────────────────────────────────────────────
const CashRegistersView = () => {
  const lang = useLang();
  const data = useIntegrations(lang);
  const { orgId, registers, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CashRegister | null>(null);
  const [selected, setSelected] = useState<CashRegister | null>(null);
  const [batches, setBatches] = useState<CashRegisterBatch[]>([]);
  const [batchOpen, setBatchOpen] = useState(false);
  const filtered = registers.filter(r => matchQuery(search, r.code, r.name, r.series));

  const openDetail = async (r: CashRegister) => {
    setSelected(r);
    try {
      const page = await listBatches(orgId, r.id, 1, 50);
      setBatches(newestFirst(page.items));
    } catch { setBatches([]); }
  };
  const fields = (isEdit: boolean) => [
    { name: "code", label: L(lang, "Mã máy tính tiền", "Register code"), required: true, col: 4,
      disabled: isEdit, pattern: CODE_RE,
      patternMessage: L(lang, "Mã chỉ gồm chữ, số, dấu chấm/gạch.", "Code may contain letters, digits, dots and dashes.") },
    { name: "name", label: L(lang, "Tên máy", "Register name"), required: true, col: 8 },
    ...(isEdit ? [] : [{ name: "warehouseCode", label: L(lang, "Mã kho / cửa hàng", "Warehouse / store code"),
      required: true, col: 6 }]),
    { name: "series", label: L(lang, "Ký hiệu hoá đơn", "Invoice series"), col: 6 },
    ...(isEdit ? [{ name: "status", label: L(lang, "Trạng thái", "Status"),
      type: "select" as const, col: 6,
      options: [
        { value: "active", label: L(lang, "Đang hoạt động", "Active") },
        { value: "inactive", label: L(lang, "Ngừng hoạt động", "Inactive") },
      ] }] : []),
  ];

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Máy tính tiền (kết nối thuế)", "Cash registers (tax-connected)")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm mã, tên máy…", "Search register code or name…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm máy tính tiền", "Add register")}
        emptyTitle={L(lang, "Chưa có máy tính tiền nào", "No cash registers yet")}
        onRowClick={r => void openDetail(r)} rowKey={r => r.id}
        columns={[
          { key: "code", header: L(lang, "Mã máy", "Code"), render: r => <span className="fw-medium">{r.code}</span> },
          { key: "name", header: L(lang, "Tên máy", "Name"), render: r => r.name },
          { key: "series", header: L(lang, "Ký hiệu", "Series"), render: r => r.series },
          { key: "provider", header: L(lang, "Nhà cung cấp", "Provider"), render: r => r.provider },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: r => <StatusPill status={r.status} map={REGISTER_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: r => (
            <CrudRowActions actions={[
              { label: L(lang, "Xem đợt truyền thuế", "View transmission batches"), icon: "ri-eye-fill",
                onClick: () => void openDetail(r) },
              { label: L(lang, "Sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(r) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm máy tính tiền", "Add cash register")}
        submitLabel={L(lang, "Thêm máy", "Add register")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", warehouseCode: "", series: "" }}
        fields={fields(false)}
        onSubmit={async v => {
          await createRegister(orgId, {
            code: String(v.code), name: String(v.name),
            warehouseId: String(v.warehouseCode),
            series: String(v.series) || undefined,
          });
          notifySuccess(L(lang, "Đã thêm máy tính tiền.", "Cash register added."));
          void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={L(lang, "Sửa máy tính tiền", "Edit cash register")}
        submitLabel={L(lang, "Lưu thay đổi", "Save changes")} onClose={() => setEditing(null)}
        initialValues={{ code: editing?.code ?? "", name: editing?.name ?? "",
          series: editing?.series ?? "", status: editing?.status ?? "active" }}
        fields={fields(true)}
        onSubmit={async v => {
          if (!editing) return;
          await updateRegister(orgId, editing.id, {
            name: String(v.name), series: String(v.series) || undefined,
            status: String(v.status) as CashRegister["status"],
          });
          notifySuccess(L(lang, "Đã cập nhật máy tính tiền.", "Cash register updated."));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)} size="lg"
        footer={
          <Button color="primary" onClick={() => setBatchOpen(true)}>
            {L(lang, "Tạo đợt truyền thuế", "New transmission batch")}
          </Button>
        }>
        {selected && (
          <CrudDataTable
            title={L(lang, "Đợt truyền dữ liệu thuế", "Tax transmission batches")}
            rows={batches} rowKey={b => b.id}
            emptyTitle={L(lang, "Chưa có đợt truyền nào", "No transmission batches yet")}
            columns={[
              { key: "number", header: L(lang, "Số đợt", "Batch no."), render: b => <span className="fw-medium">{b.number}</span> },
              { key: "period", header: L(lang, "Kỳ dữ liệu", "Period"), render: b => `${b.periodStart} → ${b.periodEnd}` },
              { key: "orders", header: L(lang, "Số đơn", "Orders"), render: b => b.orderCount },
              { key: "total", header: L(lang, "Tổng tiền", "Total"), render: b => fmtVnd(b.total) },
              { key: "attempts", header: L(lang, "Số lần truyền", "Attempts"), render: b => b.attempts },
              { key: "status", header: L(lang, "Trạng thái", "Status"), render: b => <StatusPill status={b.status} map={REGISTER_STATUS} lang={lang} /> },
              { key: "actions", header: "", render: b => (
                <CrudRowActions actions={[
                  { label: L(lang, "Truyền lại", "Retry transmission"), icon: "ri-refresh-line",
                    hidden: b.status !== "failed",
                    onClick: async () => {
                      try {
                        await retryBatch(orgId, selected.id, b.id);
                        notifySuccess(L(lang, "Đã truyền lại đợt dữ liệu thuế.", "Batch retransmitted."));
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
        title={L(lang, "Tạo đợt truyền thuế", "New transmission batch")}
        submitLabel={L(lang, "Tạo đợt truyền", "Create batch")}
        onClose={() => setBatchOpen(false)}
        initialValues={{ periodStart: "", periodEnd: "" }}
        fields={[
          { name: "periodStart", label: L(lang, "Từ ngày", "From date"), type: "date", required: true, col: 6 },
          { name: "periodEnd", label: L(lang, "Đến ngày", "To date"), type: "date", required: true, col: 6,
            validate: (v, values) => v && values.periodStart && v < String(values.periodStart)
              ? L(lang, "Ngày kết thúc phải sau ngày bắt đầu.", "End date must be after start date.") : null },
        ]}
        onSubmit={async v => {
          if (!selected) return;
          await createBatch(orgId, selected.id, {
            periodStart: String(v.periodStart), periodEnd: String(v.periodEnd),
          });
          notifySuccess(L(lang, "Đã tạo đợt truyền thuế.", "Transmission batch created."));
          void openDetail(selected);
        }} />
    </React.Fragment>
  );
};

// ── Providers + health ──────────────────────────────────────────────────────
const ProvidersView = () => {
  const lang = useLang();
  const data = useIntegrations(lang);
  const { orgId, providers, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderConfig | null>(null);
  const [health, setHealth] = useState<string | null>(null);
  const filtered = providers.filter(p => (!kind || p.kind === kind) &&
    matchQuery(search, p.displayName, p.provider));
  const kindLabel = (k: string) =>
    k === "payment" ? L(lang, "Thanh toán", "Payment") : L(lang, "Hoá đơn điện tử", "E-invoicing");

  useEffect(() => {
    integrationHealth(orgId)
      .then(h => {
        const rows = (h as { providers?: unknown[] }).providers;
        setHealth(Array.isArray(rows)
          ? L(lang, `${rows.length} nhà cung cấp được theo dõi sức khỏe kết nối.`,
              `${rows.length} providers under connection-health monitoring.`)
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
        title={L(lang, "Nhà cung cấp tích hợp", "Integration providers")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm nhà cung cấp…", "Search providers…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm nhà cung cấp", "Add provider")}
        emptyTitle={L(lang, "Chưa cấu hình nhà cung cấp nào", "No providers configured yet")}
        emptyHint={L(lang, "Khóa bí mật của nhà cung cấp được lưu ở kho bí mật của nền tảng, không nhập tại đây.",
          "Provider secrets live in the platform secret store, never entered here.")}
        rowKey={p => p.id}
        toolbar={
          <Input type="select" style={{ width: 200 }} value={kind}
            onChange={e => setKind(e.target.value)}
            aria-label={L(lang, "Lọc loại nhà cung cấp", "Filter by kind")}>
            <option value="">{L(lang, "Mọi loại", "All kinds")}</option>
            <option value="payment">{L(lang, "Thanh toán", "Payment")}</option>
            <option value="einvoice">{L(lang, "Hoá đơn điện tử", "E-invoicing")}</option>
          </Input>
        }
        columns={[
          { key: "name", header: L(lang, "Tên hiển thị", "Display name"), render: p => <span className="fw-medium">{p.displayName}</span> },
          { key: "provider", header: L(lang, "Nhà cung cấp", "Provider"), render: p => p.provider },
          { key: "kind", header: L(lang, "Loại", "Kind"), render: p => kindLabel(p.kind) },
          { key: "active", header: L(lang, "Trạng thái", "Status"),
            render: p => <StatusPill status={p.active ? "active" : "inactive"} map={REGISTER_STATUS} lang={lang} /> },
          { key: "updated", header: L(lang, "Cập nhật", "Updated"), render: p => fmtTime(p.updatedAt) },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: L(lang, "Sửa cấu hình", "Edit configuration"), icon: "ri-pencil-fill",
                onClick: () => setEditing(p) },
              { label: p.active ? L(lang, "Tạm ngưng", "Deactivate") : L(lang, "Kích hoạt", "Activate"),
                icon: "ri-forbid-line", color: p.active ? "warning" : "success",
                onClick: async () => {
                  try {
                    await updateProvider(orgId, p.id, { active: !p.active });
                    notifySuccess(L(lang, "Đã cập nhật trạng thái nhà cung cấp.", "Provider status updated."));
                    void load();
                  } catch (e) { notifyError(e); }
                } },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm nhà cung cấp tích hợp", "Add integration provider")}
        submitLabel={L(lang, "Thêm nhà cung cấp", "Add provider")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ kind: "payment", provider: "", displayName: "" }}
        fields={[
          { name: "kind", label: L(lang, "Loại tích hợp", "Integration kind"), type: "select", required: true, col: 6,
            options: [
              { value: "payment", label: L(lang, "Thanh toán", "Payment") },
              { value: "einvoice", label: L(lang, "Hoá đơn điện tử", "E-invoicing") },
            ] },
          { name: "provider", label: L(lang, "Tên nhà cung cấp", "Provider name"), required: true, col: 6 },
          { name: "displayName", label: L(lang, "Tên hiển thị", "Display name"), required: true },
        ]}
        onSubmit={async v => {
          await createProvider(orgId, {
            kind: String(v.kind) as ProviderConfig["kind"],
            provider: String(v.provider), displayName: String(v.displayName),
          });
          notifySuccess(L(lang, "Đã thêm nhà cung cấp.", "Provider added."));
          void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={L(lang, "Sửa nhà cung cấp", "Edit provider")}
        submitLabel={L(lang, "Lưu thay đổi", "Save changes")} onClose={() => setEditing(null)}
        initialValues={{ displayName: editing?.displayName ?? "", active: editing?.active ?? true }}
        fields={[
          { name: "displayName", label: L(lang, "Tên hiển thị", "Display name"), required: true },
          { name: "active", label: L(lang, "Đang hoạt động", "Active"), type: "checkbox" },
        ]}
        onSubmit={async v => {
          if (!editing) return;
          await updateProvider(orgId, editing.id, {
            displayName: String(v.displayName), active: v.active === true,
          });
          notifySuccess(L(lang, "Đã cập nhật nhà cung cấp.", "Provider updated."));
          void load();
        }} />
    </React.Fragment>
  );
};

const IntegrationsSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Tích hợp & hoá đơn điện tử", "Integrations & e-invoicing")}
        pageTitle={L(lang, "Kế toán & tài chính", "Accounting & finance")} />
      {section === "payments" && <PaymentsView />}
      {section === "einvoices" && <EInvoicesView />}
      {section === "cash-registers" && <CashRegistersView />}
      {section === "providers" && <ProvidersView />}
    </div></div>
  );
};

export default IntegrationsSection;
