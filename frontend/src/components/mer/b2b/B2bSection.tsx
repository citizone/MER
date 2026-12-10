"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button, Card, CardBody, Input, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  acceptQuotation, b2bOrgId, createDealerOrder, createOrderFromQuotation,
  createQuotation, deliverOrder, getCreditSummary, getDealerCatalog,
  issueInvoice, listDealerOrders, listInvoices, listOrders, listPriceList,
  listQuotations, recordCustomerDecision, requestQuotationSignature,
  sendQuotation, setCreditTerms, setPriceListEntry,
  type B2bInvoice, type B2bLine, type B2bOrder, type B2bPriceListEntry,
  type CustomerCreditSummary, type DealerCatalogEntry, type Quotation,
} from "@/lib/mer/b2b";
import {
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, StatusPill,
  ValidatedInput, countBy, matchQuery, newestFirst, sanitizeDigits, sumBy,
  useLang, type ConfirmState, type Lang,
} from "../documents/bizKit";

// B2B wholesale: quotation → order → delivery → invoice workflow, segment
// price list, dealer self-ordering (prices resolved from the price list)
// and customer credit terms. Business codes (quotation/order/invoice
// numbers, SKU) are shown; internal ids never are.

const QUOTE_STATUS = {
  draft: { vi: "Nháp", en: "Draft", color: "warning" as const },
  sent: { vi: "Đã gửi", en: "Sent", color: "info" as const },
  accepted: { vi: "Đã chấp nhận", en: "Accepted", color: "success" as const },
  expired: { vi: "Hết hạn", en: "Expired", color: "danger" as const },
};
const ORDER_STATUS = {
  confirmed: { vi: "Đã xác nhận", en: "Confirmed", color: "info" as const },
  delivered: { vi: "Đã giao", en: "Delivered", color: "primary" as const },
  invoiced: { vi: "Đã xuất hoá đơn", en: "Invoiced", color: "warning" as const },
  "partially-paid": { vi: "Thanh toán một phần", en: "Partially paid", color: "warning" as const },
  paid: { vi: "Đã thanh toán", en: "Paid", color: "success" as const },
  cancelled: { vi: "Đã huỷ", en: "Cancelled", color: "danger" as const },
};
const INVOICE_STATUS = {
  issued: { vi: "Đã phát hành", en: "Issued", color: "warning" as const },
  "partially-paid": { vi: "Thanh toán một phần", en: "Partially paid", color: "info" as const },
  paid: { vi: "Đã thanh toán", en: "Paid", color: "success" as const },
};

function useB2b(lang: Lang) {
  const orgId = b2bOrgId();
  const [quotes, setQuotes] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<B2bOrder[]>([]);
  const [invoices, setInvoices] = useState<B2bInvoice[]>([]);
  const [prices, setPrices] = useState<B2bPriceListEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [q, o, i, p] = await Promise.all([
        listQuotations(orgId, {}, 1, 100), listOrders(orgId, {}, 1, 100),
        listInvoices(orgId, {}, 1, 100), listPriceList(orgId, {}, 1, 100),
      ]);
      setQuotes(newestFirst(q.items));
      setOrders(newestFirst(o.items.map(x => ({ ...x, createdAt: x.createdAt }))));
      setInvoices(newestFirst(i.items.map(x => ({ ...x, createdAt: x.issuedAt }))));
      setPrices(newestFirst(p.items));
    } catch (e) {
      setError(errText(e, L(lang, "Không tải được dữ liệu bán sỉ.", "Could not load wholesale data.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  return { orgId, quotes, orders, invoices, prices, loading, error, load };
}
type B2bData = ReturnType<typeof useB2b>;

function Dashboard({ lang, data }: { lang: Lang; data: B2bData }) {
  const byStatus = countBy(data.orders, o => o.status);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Báo giá", "Quotations"), value: data.quotes.length, icon: "ri-file-list-line", color: "primary" },
        { label: L(lang, "Đơn hàng", "Orders"), value: data.orders.length, icon: "ri-shopping-cart-line", color: "info" },
        { label: L(lang, "Doanh thu đơn hàng", "Order revenue"), value: fmtVnd(sumBy(data.orders, o => o.total)), icon: "ri-money-dollar-circle-line", color: "success" },
        { label: L(lang, "Hoá đơn chưa thanh toán đủ", "Invoices not fully paid"),
          value: data.invoices.filter(i => i.status !== "paid").length, icon: "ri-bill-line", color: "warning" },
      ]}
      chartTitle={L(lang, "Đơn hàng theo trạng thái", "Orders by status")}
      chart={Object.entries(ORDER_STATUS).map(([k, v]) => ({
        label: L(lang, v.vi, v.en), value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

function LinesTable({ lang, lines }: { lang: Lang; lines: B2bLine[] }) {
  return (
    <Table responsive className="align-middle mb-0">
      <thead><tr>
        <th>SKU</th><th>{L(lang, "Số lượng", "Qty")}</th>
        <th className="text-end">{L(lang, "Đơn giá", "Unit price")}</th>
        <th className="text-end">{L(lang, "Thành tiền", "Total")}</th>
      </tr></thead>
      <tbody>
        {lines.map((l, i) => (
          <tr key={i}><td>{l.sku}</td><td>{l.quantity}</td>
            <td className="text-end">{fmtVnd(l.unitPrice)}</td>
            <td className="text-end">{fmtVnd(l.total)}</td></tr>
        ))}
        {lines.length === 0 && (
          <tr><td colSpan={4} className="text-muted">{L(lang, "Chưa có dòng hàng.", "No lines.")}</td></tr>)}
      </tbody>
    </Table>
  );
}

// ── Quotations ──────────────────────────────────────────────────────────────
const QuotationsView = () => {
  const lang = useLang();
  const data = useB2b(lang);
  const { orgId, quotes, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Quotation | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = quotes.filter(q => (!status || q.status === status) &&
    matchQuery(search, q.number, ...q.lines.map(l => l.sku)));

  const act = (title: string, message: string, label: string, fn: () => Promise<unknown>, ok: string) =>
    setConfirm({
      title, message, confirmLabel: label,
      onConfirm: async () => { await fn(); notifySuccess(ok); void load(); },
    });

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Báo giá bán sỉ", "Wholesale quotations")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số báo giá, SKU…", "Search quotation number, SKU…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Tạo báo giá", "New quotation")}
        emptyTitle={L(lang, "Chưa có báo giá nào", "No quotations yet")}
        onRowClick={setSelected} rowKey={q => q.id}
        toolbar={
          <Input type="select" style={{ width: 180 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(QUOTE_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: L(lang, "Số báo giá", "Number"), render: q => <span className="fw-medium">{q.number}</span> },
          { key: "lines", header: L(lang, "Dòng hàng", "Lines"), render: q => q.lines.length },
          { key: "total", header: L(lang, "Tổng tiền", "Total"), render: q => fmtVnd(q.total) },
          { key: "valid", header: L(lang, "Hiệu lực đến", "Valid until"), render: q => fmtTime(q.validUntil) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: q => fmtTime(q.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: q => <StatusPill status={q.status} map={QUOTE_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: q => (
            <CrudRowActions actions={[
              { label: L(lang, "Gửi báo giá", "Send quotation"), icon: "ri-send-plane-line",
                hidden: q.status !== "draft",
                onClick: () => act(L(lang, "Gửi báo giá?", "Send quotation?"), q.number,
                  L(lang, "Gửi", "Send"), () => sendQuotation(orgId, q.id),
                  L(lang, "Đã gửi báo giá.", "Quotation sent.")) },
              { label: L(lang, "Khách chấp nhận", "Customer accepts"), icon: "ri-check-line",
                hidden: q.status !== "sent",
                onClick: () => act(L(lang, "Ghi nhận khách chấp nhận?", "Record acceptance?"), q.number,
                  L(lang, "Chấp nhận", "Accept"), () => acceptQuotation(orgId, q.id),
                  L(lang, "Đã ghi nhận chấp nhận.", "Acceptance recorded.")) },
              { label: L(lang, "Tạo đơn hàng", "Create order"), icon: "ri-shopping-cart-line",
                hidden: q.status !== "accepted",
                onClick: () => act(L(lang, "Tạo đơn hàng từ báo giá?", "Create order from quotation?"), q.number,
                  L(lang, "Tạo đơn", "Create order"), () => createOrderFromQuotation(orgId, q.id),
                  L(lang, "Đã tạo đơn hàng.", "Order created.")) },
              { label: L(lang, "Yêu cầu khách ký", "Request customer signature"), icon: "ri-pen-nib-line",
                hidden: q.status === "expired",
                onClick: () => act(L(lang, "Yêu cầu khách ký báo giá?", "Request signature?"), q.number,
                  L(lang, "Gửi yêu cầu ký", "Request signature"),
                  () => requestQuotationSignature(orgId, q.id),
                  L(lang, "Đã gửi yêu cầu ký, đang chờ nhà cung cấp.", "Signature requested, awaiting provider.")) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Tạo báo giá", "New quotation")}
        submitLabel={L(lang, "Tạo báo giá", "Create")} onClose={() => setCreateOpen(false)}
        initialValues={{ customerId: "", warehouseId: "", sku: "", quantity: "1",
          unitPrice: "", validityDays: "15" }}
        fields={[
          { name: "customerId", label: L(lang, "Mã khách hàng", "Customer code"), required: true, col: 6 },
          { name: "warehouseId", label: L(lang, "Mã kho xuất", "Warehouse code"), required: true, col: 6 },
          { name: "sku", label: "SKU", required: true, col: 6, pattern: CODE_RE,
            patternMessage: L(lang, "SKU chỉ gồm chữ, số, dấu chấm/gạch.", "SKU may contain letters, digits, dots and dashes.") },
          { name: "quantity", label: L(lang, "Số lượng", "Quantity"), type: "number", required: true, min: 1, col: 6 },
          { name: "unitPrice", label: L(lang, "Đơn giá (₫, để trống lấy bảng giá)", "Unit price (₫, blank = price list)"),
            type: "number", min: 0, col: 6 },
          { name: "validityDays", label: L(lang, "Hiệu lực (ngày)", "Validity (days)"), type: "number", min: 1, max: 365, col: 6 },
        ]}
        onSubmit={async v => {
          await createQuotation(orgId, {
            customerId: String(v.customerId), warehouseId: String(v.warehouseId),
            lines: [{ sku: String(v.sku), quantity: Number(v.quantity),
              unitPrice: v.unitPrice ? Number(v.unitPrice) : undefined }],
            validityDays: Number(v.validityDays) || undefined,
          });
          notifySuccess(L(lang, "Đã tạo báo giá.", "Quotation created.")); void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${L(lang, "Báo giá", "Quotation")} ${selected.number}` : ""}
        onClose={() => setSelected(null)} size="lg">
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={QUOTE_STATUS} lang={lang} />],
              [L(lang, "Tạm tính", "Subtotal"), fmtVnd(selected.subtotal)],
              [L(lang, "Thuế GTGT", "VAT"), fmtVnd(selected.vatAmount)],
              [L(lang, "Tổng tiền", "Total"), fmtVnd(selected.total)],
              [L(lang, "Hiệu lực đến", "Valid until"), fmtTime(selected.validUntil)],
            ]} />
            <h6 className="mt-3">{L(lang, "Dòng hàng", "Lines")}</h6>
            <LinesTable lang={lang} lines={selected.lines} />
            {selected.status === "sent" && (
              <div className="d-flex gap-2 mt-3">
                <Button size="sm" color="success" onClick={async () => {
                  try {
                    await recordCustomerDecision(orgId, selected.id,
                      { decision: "approved", decidedBy: "customer" });
                    notifySuccess(L(lang, "Đã ghi nhận quyết định của khách.", "Customer decision recorded."));
                    setSelected(null); void load();
                  } catch (e) { notifyError(e); }
                }}>{L(lang, "Khách đồng ý", "Customer approved")}</Button>
                <Button size="sm" color="danger" outline onClick={async () => {
                  try {
                    await recordCustomerDecision(orgId, selected.id,
                      { decision: "rejected", decidedBy: "customer" });
                    notifySuccess(L(lang, "Đã ghi nhận quyết định của khách.", "Customer decision recorded."));
                    setSelected(null); void load();
                  } catch (e) { notifyError(e); }
                }}>{L(lang, "Khách từ chối", "Customer rejected")}</Button>
              </div>
            )}
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Orders ──────────────────────────────────────────────────────────────────
const OrdersView = () => {
  const lang = useLang();
  const data = useB2b(lang);
  const { orgId, orders, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<B2bOrder | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = orders.filter(o => (!status || o.status === status) &&
    matchQuery(search, o.number, ...o.lines.map(l => l.sku)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Đơn hàng bán sỉ", "Wholesale orders")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số đơn, SKU…", "Search order number, SKU…")}
        emptyTitle={L(lang, "Chưa có đơn hàng nào", "No orders yet")}
        emptyHint={L(lang, "Đơn hàng được tạo từ báo giá đã chấp nhận hoặc cổng đại lý.",
          "Orders come from accepted quotations or the dealer portal.")}
        onRowClick={setSelected} rowKey={o => o.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(ORDER_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: L(lang, "Số đơn", "Order no."), render: o => <span className="fw-medium">{o.number}</span> },
          { key: "lines", header: L(lang, "Dòng hàng", "Lines"), render: o => o.lines.length },
          { key: "total", header: L(lang, "Tổng tiền", "Total"), render: o => fmtVnd(o.total) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: o => fmtTime(o.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: o => <StatusPill status={o.status} map={ORDER_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: o => (
            <CrudRowActions actions={[
              { label: L(lang, "Giao hàng", "Deliver"), icon: "ri-truck-line",
                hidden: o.status !== "confirmed",
                onClick: () => setConfirm({
                  title: L(lang, "Xác nhận giao hàng?", "Confirm delivery?"), message: o.number,
                  confirmLabel: L(lang, "Đã giao", "Delivered"),
                  onConfirm: async () => {
                    await deliverOrder(orgId, o.id);
                    notifySuccess(L(lang, "Đã giao hàng, tồn kho đã trừ.", "Delivered; stock deducted."));
                    void load();
                  },
                }) },
              { label: L(lang, "Xuất hoá đơn", "Issue invoice"), icon: "ri-bill-line",
                hidden: o.status !== "delivered",
                onClick: () => setConfirm({
                  title: L(lang, "Xuất hoá đơn cho đơn này?", "Issue invoice for this order?"),
                  message: o.number, confirmLabel: L(lang, "Xuất hoá đơn", "Issue invoice"),
                  onConfirm: async () => {
                    await issueInvoice(orgId, o.id);
                    notifySuccess(L(lang, "Đã xuất hoá đơn.", "Invoice issued."));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <DetailModal isOpen={!!selected}
        title={selected ? `${L(lang, "Đơn hàng", "Order")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={ORDER_STATUS} lang={lang} />],
              [L(lang, "Tạm tính", "Subtotal"), fmtVnd(selected.subtotal)],
              [L(lang, "Thuế GTGT", "VAT"), fmtVnd(selected.vatAmount)],
              [L(lang, "Tổng tiền", "Total"), fmtVnd(selected.total)],
              [L(lang, "Giao lúc", "Delivered"), fmtTime(selected.deliveredAt)],
            ]} />
            <h6 className="mt-3">{L(lang, "Dòng hàng", "Lines")}</h6>
            <LinesTable lang={lang} lines={selected.lines} />
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Invoices ────────────────────────────────────────────────────────────────
const InvoicesView = () => {
  const lang = useLang();
  const data = useB2b(lang);
  const { invoices, orders, loading, error } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<B2bInvoice | null>(null);
  const orderNumber = (id: string) => orders.find(o => o.id === id)?.number ?? "—";
  const filtered = invoices.filter(i => (!status || i.status === status) &&
    matchQuery(search, i.number, orderNumber(i.orderId)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Hoá đơn bán sỉ", "Wholesale invoices")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số hoá đơn, số đơn…", "Search invoice or order number…")}
        emptyTitle={L(lang, "Chưa có hoá đơn nào", "No invoices yet")}
        onRowClick={setSelected} rowKey={i => i.id}
        toolbar={
          <Input type="select" style={{ width: 200 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(INVOICE_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: L(lang, "Số hoá đơn", "Invoice no."), render: i => <span className="fw-medium">{i.number}</span> },
          { key: "order", header: L(lang, "Đơn hàng", "Order"), render: i => orderNumber(i.orderId) },
          { key: "total", header: L(lang, "Tổng tiền", "Total"), render: i => fmtVnd(i.total) },
          { key: "due", header: L(lang, "Hạn thanh toán", "Due date"), render: i => fmtTime(i.dueDate) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: i => <StatusPill status={i.status} map={INVOICE_STATUS} lang={lang} /> },
        ]}
      />
      <DetailModal isOpen={!!selected}
        title={selected ? `${L(lang, "Hoá đơn", "Invoice")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Đơn hàng", "Order"), orderNumber(selected.orderId)],
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={INVOICE_STATUS} lang={lang} />],
            [L(lang, "Tạm tính", "Subtotal"), fmtVnd(selected.subtotal)],
            [L(lang, "Thuế GTGT", "VAT"), fmtVnd(selected.vatAmount)],
            [L(lang, "Tổng tiền", "Total"), fmtVnd(selected.total)],
            [L(lang, "Phát hành lúc", "Issued"), fmtTime(selected.issuedAt)],
            [L(lang, "Hạn thanh toán", "Due date"), fmtTime(selected.dueDate)],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Price list ──────────────────────────────────────────────────────────────
const PriceListView = () => {
  const lang = useLang();
  const data = useB2b(lang);
  const { orgId, prices, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<B2bPriceListEntry | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = prices.filter(p => matchQuery(search, p.sku));
  const fields = [
    { name: "sku", label: "SKU", required: true, col: 6, pattern: CODE_RE,
      patternMessage: L(lang, "SKU chỉ gồm chữ, số, dấu chấm/gạch.", "SKU may contain letters, digits, dots and dashes.") },
    { name: "unitPrice", label: L(lang, "Đơn giá sỉ (₫)", "Wholesale price (₫)"),
      type: "number" as const, required: true, min: 0, col: 6 },
    { name: "segmentId", label: L(lang, "Mã phân khúc khách (để trống = giá mặc định)",
      "Customer segment code (blank = default price)"), col: 12 },
  ];
  const submit = async (v: Record<string, string | boolean>) => {
    await setPriceListEntry(orgId, {
      sku: String(v.sku), unitPrice: Number(v.unitPrice),
      segmentId: String(v.segmentId) || null,
    });
    notifySuccess(L(lang, "Đã cập nhật bảng giá sỉ.", "Price list updated."));
    void load();
  };
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Bảng giá sỉ", "Wholesale price list")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm SKU…", "Search SKU…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm giá", "Add price")}
        emptyTitle={L(lang, "Chưa có giá sỉ nào", "No wholesale prices yet")}
        onRowClick={setEditing} rowKey={p => p.id}
        columns={[
          { key: "sku", header: "SKU", render: p => <span className="fw-medium">{p.sku}</span> },
          { key: "price", header: L(lang, "Đơn giá sỉ", "Wholesale price"), render: p => fmtVnd(p.unitPrice) },
          { key: "segment", header: L(lang, "Áp dụng cho", "Applies to"),
            render: p => (p.segmentId ? L(lang, "Phân khúc riêng", "Specific segment") : L(lang, "Mặc định", "Default")) },
          { key: "updated", header: L(lang, "Cập nhật", "Updated"), render: p => fmtTime(p.updatedAt) },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: L(lang, "Sửa giá", "Edit price"), icon: "ri-pencil-fill", onClick: () => setEditing(p) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm giá sỉ", "Add wholesale price")}
        submitLabel={L(lang, "Lưu giá", "Save price")} onClose={() => setCreateOpen(false)}
        initialValues={{ sku: "", unitPrice: "", segmentId: "" }} fields={fields}
        onSubmit={submit} />
      <CrudFormModal isOpen={!!editing} title={L(lang, "Sửa giá sỉ", "Edit wholesale price")}
        submitLabel={L(lang, "Lưu giá", "Save price")} onClose={() => setEditing(null)}
        initialValues={{ sku: editing?.sku ?? "", unitPrice: String(editing?.unitPrice ?? ""),
          segmentId: editing?.segmentId ?? "" }} fields={fields}
        onSubmit={submit} />
    </React.Fragment>
  );
};

// ── Dealer portal + credit ──────────────────────────────────────────────────
const DealerView = () => {
  const lang = useLang();
  const data = useB2b(lang);
  const { orgId, error, load } = data;
  const [customerCode, setCustomerCode] = useState("");
  const [warehouseCode, setWarehouseCode] = useState("");
  const [catalog, setCatalog] = useState<DealerCatalogEntry[]>([]);
  const [dealerOrders, setDealerOrders] = useState<B2bOrder[]>([]);
  const [credit, setCredit] = useState<CustomerCreditSummary | null>(null);
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState<Record<string, string>>({});
  const [termsOpen, setTermsOpen] = useState(false);

  const lookup = async () => {
    const code = customerCode.trim();
    if (!code) return;
    try {
      const [cat, ord, cr] = await Promise.all([
        getDealerCatalog(orgId, code),
        listDealerOrders(orgId, code, 1, 50),
        getCreditSummary(orgId, code),
      ]);
      setCatalog(cat);
      setDealerOrders(newestFirst(ord.items));
      setCredit(cr);
    } catch (e) {
      notifyError(e, L(lang, "Không tra cứu được đại lý.", "Could not look up the dealer."));
    }
  };
  const filteredCatalog = catalog.filter(c => matchQuery(search, c.sku));
  const sourceLabel = (s: string) =>
    s === "customer" ? L(lang, "Giá riêng đại lý", "Dealer price")
    : s === "segment" ? L(lang, "Giá phân khúc", "Segment price")
    : L(lang, "Giá mặc định", "Default price");

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{L(lang, "Cổng đại lý", "Dealer portal")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: 260 }}>
            <ValidatedInput label={L(lang, "Mã khách hàng đại lý", "Dealer customer code")}
              value={customerCode} onChange={setCustomerCode} required
              validate={v => (v.trim() ? null : L(lang, "Vui lòng nhập mã khách hàng.", "Please enter the customer code."))} />
          </div>
          <div style={{ minWidth: 220 }}>
            <ValidatedInput label={L(lang, "Mã kho xuất", "Warehouse code")}
              value={warehouseCode} onChange={setWarehouseCode} />
          </div>
          <Button color="primary" className="mb-3" disabled={!customerCode.trim()}
            onClick={() => void lookup()}>
            {L(lang, "Tra cứu đại lý", "Look up dealer")}
          </Button>
          <Button color="light" className="mb-3" disabled={!customerCode.trim()}
            onClick={() => setTermsOpen(true)}>
            {L(lang, "Điều khoản tín dụng", "Credit terms")}
          </Button>
        </div>
        {credit && (
          <DetailRows rows={[
            [L(lang, "Hạn mức tín dụng", "Credit limit"),
              credit.creditLimit === null ? L(lang, "Chưa đặt hạn mức", "No limit set") : fmtVnd(credit.creditLimit)],
            [L(lang, "Dư nợ hoá đơn", "Invoice outstanding"), fmtVnd(credit.invoiceOutstanding)],
            [L(lang, "Đơn chưa xuất hoá đơn", "Uninvoiced orders"), fmtVnd(credit.openOrderTotal)],
            [L(lang, "Tín dụng còn lại", "Available credit"),
              credit.availableCredit === null ? "—" : fmtVnd(credit.availableCredit)],
            [L(lang, "Vượt hạn mức", "Over limit"),
              credit.overLimit ? L(lang, "Có — cần xử lý", "Yes — action needed") : L(lang, "Không", "No")],
          ]} />
        )}
      </CardBody></Card>
      <CrudDataTable
        title={L(lang, "Danh mục giá đại lý", "Dealer catalog")}
        rows={filteredCatalog} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm SKU…", "Search SKU…")}
        emptyTitle={L(lang, "Chưa có danh mục giá cho đại lý này", "No dealer catalog yet")}
        emptyHint={L(lang, "Nhập mã khách hàng đại lý rồi tra cứu; giá lấy từ bảng giá sỉ.",
          "Enter a dealer customer code and look up; prices come from the wholesale price list.")}
        rowKey={c => c.sku}
        columns={[
          { key: "sku", header: "SKU", render: c => <span className="fw-medium">{c.sku}</span> },
          { key: "price", header: L(lang, "Đơn giá", "Unit price"), render: c => fmtVnd(c.unitPrice) },
          { key: "source", header: L(lang, "Nguồn giá", "Price source"), render: c => sourceLabel(c.priceSource) },
          { key: "qty", header: L(lang, "Số lượng đặt", "Order qty"), render: c => (
            <Input bsSize="sm" style={{ width: 90 }} inputMode="numeric"
              value={qty[c.sku] ?? ""}
              onChange={e => setQty({ ...qty, [c.sku]: sanitizeDigits(e.target.value) })} />
          ) },
          { key: "order", header: "", render: c => (
            <Button size="sm" color="primary"
              disabled={!warehouseCode.trim() || !(Number(qty[c.sku]) > 0)}
              onClick={async () => {
                try {
                  await createDealerOrder(orgId, {
                    customerId: customerCode.trim(), warehouseId: warehouseCode.trim(),
                    lines: [{ sku: c.sku, quantity: Number(qty[c.sku]) }],
                  });
                  notifySuccess(L(lang, "Đã đặt hàng đại lý.", "Dealer order placed."));
                  void lookup(); void load();
                } catch (e) { notifyError(e); }
              }}>
              {L(lang, "Đặt hàng", "Order")}
            </Button>
          ) },
        ]}
      />
      <CrudDataTable
        title={L(lang, "Đơn hàng đại lý", "Dealer orders")}
        rows={dealerOrders} rowKey={o => o.id}
        emptyTitle={L(lang, "Đại lý chưa có đơn hàng", "No dealer orders yet")}
        columns={[
          { key: "number", header: L(lang, "Số đơn", "Order no."), render: o => <span className="fw-medium">{o.number}</span> },
          { key: "total", header: L(lang, "Tổng tiền", "Total"), render: o => fmtVnd(o.total) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: o => fmtTime(o.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: o => <StatusPill status={o.status} map={ORDER_STATUS} lang={lang} /> },
        ]}
      />
      <CrudFormModal isOpen={termsOpen}
        title={L(lang, "Điều khoản tín dụng", "Credit terms")}
        submitLabel={L(lang, "Lưu điều khoản", "Save terms")}
        onClose={() => setTermsOpen(false)}
        initialValues={{
          creditLimit: String(credit?.terms?.creditLimit ?? ""),
          paymentTermDays: String(credit?.terms?.paymentTermDays ?? 30),
          status: credit?.terms?.status ?? "active", note: credit?.terms?.note ?? "",
        }}
        fields={[
          { name: "creditLimit", label: L(lang, "Hạn mức tín dụng (₫)", "Credit limit (₫)"),
            type: "number", required: true, min: 0, col: 6 },
          { name: "paymentTermDays", label: L(lang, "Kỳ hạn thanh toán (ngày)", "Payment term (days)"),
            type: "number", min: 0, max: 365, col: 6 },
          { name: "status", label: L(lang, "Trạng thái tín dụng", "Credit status"), type: "select", col: 6,
            options: [
              { value: "active", label: L(lang, "Đang áp dụng", "Active") },
              { value: "suspended", label: L(lang, "Tạm ngưng", "Suspended") },
            ] },
          { name: "note", label: L(lang, "Ghi chú", "Note"), col: 6 },
        ]}
        onSubmit={async v => {
          await setCreditTerms(orgId, customerCode.trim(), {
            creditLimit: Number(v.creditLimit),
            paymentTermDays: Number(v.paymentTermDays),
            status: String(v.status) as "active" | "suspended",
            note: String(v.note) || undefined,
          });
          notifySuccess(L(lang, "Đã lưu điều khoản tín dụng.", "Credit terms saved."));
          void lookup();
        }} />
    </React.Fragment>
  );
};

const B2bSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Bán sỉ B2B", "B2B wholesale")}
        pageTitle={L(lang, "Bán hàng", "Sales")} />
      {section === "quotations" && <QuotationsView />}
      {section === "orders" && <OrdersView />}
      {section === "invoices" && <InvoicesView />}
      {section === "price-list" && <PriceListView />}
      {(section === "dealer" || section === "customers") && <DealerView />}
    </div></div>
  );
};

export default B2bSection;
