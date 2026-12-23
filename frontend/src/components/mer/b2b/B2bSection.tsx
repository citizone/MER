"use client";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";

import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import type { TFunction } from "i18next";
import { matchesSearch } from "@/lib/mer/text";
import { Button, Card, CardBody, Input, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { ErrorNotice, PanelErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  acceptQuotation,
  b2bOrgId,
  createDealerOrder,
  createOrderFromQuotation,
  createQuotation,
  deliverOrder,
  getCreditSummary,
  getDealerCatalog,
  issueInvoice,
  listDealerOrders,
  listInvoices,
  listOrders,
  listPriceList,
  listQuotations,
  recordCustomerDecision,
  requestQuotationSignature,
  sendQuotation,
  setCreditTerms,
  setPriceListEntry,
  type B2bInvoice,
  type B2bLine,
  type B2bOrder,
  type B2bPriceListEntry,
  type CustomerCreditSummary,
  type DealerCatalogEntry,
  type Quotation,
} from "@/lib/mer/b2b";
import {
  CODE_RE,
  ConfirmModal,
  DetailModal,
  DetailRows,
  KpiDashboard,
  ValidatedInput,
  countBy,
  newestFirst,
  sanitizeDigits,
  sumBy,
  useLang,
  type ConfirmState,
  type Lang,
} from "../documents/bizKit";

// B2B wholesale: quotation → order → delivery → invoice workflow, segment
// price list, dealer self-ordering (prices resolved from the price list)
// and customer credit terms. Business codes (quotation/order/invoice
// numbers, SKU) are shown; internal ids never are.

type StatusMap = Record<string, { label: string; color: CrudBadgeColor }>;
const quoteStatus = (t: TFunction): StatusMap => ({
  draft: { label: t("mer.b2b.draft"), color: "warning" },
  sent: { label: t("mer.b2b.sent"), color: "info" },
  accepted: { label: t("mer.b2b.accepted"), color: "success" },
  expired: { label: t("mer.b2b.expired"), color: "danger" },
});
const orderStatus = (t: TFunction): StatusMap => ({
  confirmed: { label: t("mer.b2b.confirmed"), color: "info" },
  delivered: { label: t("mer.b2b.delivered"), color: "primary" },
  invoiced: { label: t("mer.b2b.invoiced"), color: "warning" },
  "partially-paid": { label: t("mer.b2b.partiallyPaid"), color: "warning" },
  paid: { label: t("mer.b2b.paid"), color: "success" },
  cancelled: { label: t("mer.b2b.cancelled"), color: "danger" },
});
const invoiceStatus = (t: TFunction): StatusMap => ({
  issued: { label: t("mer.b2b.issuedStatus"), color: "warning" },
  "partially-paid": { label: t("mer.b2b.partiallyPaid"), color: "info" },
  paid: { label: t("mer.b2b.paid"), color: "success" },
});

function StatusPill({ status, map }: { status: string; map: StatusMap }) {
  const { t } = useTranslation();
  const entry = map[status];
  return (
    <StatusBadge color={entry?.color ?? "secondary"}>
      {entry ? entry.label : enumLabel(t, status)}
    </StatusBadge>
  );
}

function useB2b() {
  const { t } = useTranslation();
  const orgId = b2bOrgId();
  const [quotes, setQuotes] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<B2bOrder[]>([]);
  const [invoices, setInvoices] = useState<B2bInvoice[]>([]);
  const [prices, setPrices] = useState<B2bPriceListEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [q, o, i, p] = await Promise.all([
        listQuotations(orgId, {}, 1, 100),
        listOrders(orgId, {}, 1, 100),
        listInvoices(orgId, {}, 1, 100),
        listPriceList(orgId, {}, 1, 100),
      ]);
      setQuotes(newestFirst(q.items));
      setOrders(
        newestFirst(o.items.map(x => ({ ...x, createdAt: x.createdAt })))
      );
      setInvoices(
        newestFirst(i.items.map(x => ({ ...x, createdAt: x.issuedAt })))
      );
      setPrices(newestFirst(p.items));
    } catch (e) {
      setError(errText(e, t("mer.b2b.couldNotLoadWholesaleData")));
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);
  useEffect(() => {
    void load();
  }, [load]);
  return { orgId, quotes, orders, invoices, prices, loading, error, load };
}
type B2bData = ReturnType<typeof useB2b>;

function Dashboard({ data }: { data: B2bData }) {
  const { t } = useTranslation();
  const byStatus = countBy(data.orders, o => o.status);
  return (
    <KpiDashboard
      kpis={[
        {
          label: t("mer.b2b.quotations"),
          value: data.quotes.length,
          icon: "ri-file-list-line",
          color: "primary",
        },
        {
          label: t("mer.b2b.orders"),
          value: data.orders.length,
          icon: "ri-shopping-cart-line",
          color: "info",
        },
        {
          label: t("mer.b2b.orderRevenue"),
          value: fmtVnd(sumBy(data.orders, o => o.total)),
          icon: "ri-money-dollar-circle-line",
          color: "success",
        },
        {
          label: t("mer.b2b.invoicesNotFullyPaid"),
          value: data.invoices.filter(i => i.status !== "paid").length,
          icon: "ri-bill-line",
          color: "warning",
        },
      ]}
      chartTitle={t("mer.b2b.ordersByStatus")}
      chart={Object.entries(orderStatus(t)).map(([k, v]) => ({
        label: v.label,
        value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

function LinesTable({ lines }: { lines: B2bLine[] }) {
  const { t } = useTranslation();
  return (
    <Table responsive className="align-middle mb-0">
      <thead>
        <tr>
          <th>SKU</th>
          <th>{t("mer.b2b.qty")}</th>
          <th className="text-end">{t("mer.b2b.unitPrice")}</th>
          <th className="text-end">{t("mer.b2b.total")}</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l, i) => (
          <tr key={i}>
            <td>{l.sku}</td>
            <td>{l.quantity}</td>
            <td className="text-end">{fmtVnd(l.unitPrice)}</td>
            <td className="text-end">{fmtVnd(l.total)}</td>
          </tr>
        ))}
        {lines.length === 0 && (
          <tr>
            <td colSpan={4} className="text-muted">
              {t("mer.b2b.noLines")}
            </td>
          </tr>
        )}
      </tbody>
    </Table>
  );
}

// ── Quotations ──────────────────────────────────────────────────────────────
const QuotationsView = () => {
  const lang = useLang();
  const { t } = useTranslation();
  const data = useB2b();
  const { orgId, quotes, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Quotation | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = quotes.filter(
    q =>
      (!status || q.status === status) &&
      matchesSearch(search, q.number, ...q.lines.map(l => l.sku))
  );

  const act = (
    title: string,
    message: string,
    label: string,
    fn: () => Promise<unknown>,
    ok: string
  ) =>
    setConfirm({
      title,
      message,
      confirmLabel: label,
      onConfirm: async () => {
        await fn();
        notifySuccess(ok);
        void load();
      },
    });

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.b2b.wholesaleQuotations")}
        loading={loading}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.b2b.searchQuotationNumberSku")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.b2b.newQuotation")}
        emptyTitle={t("mer.b2b.noQuotationsYet")}
        onRowClick={setSelected}
        rowKey={q => q.id}
        toolbar={
          <Input
            type="select"
            style={{ width: 180 }}
            value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.b2b.filterByStatus")}
          >
            <option value="">{t("mer.b2b.allStatuses")}</option>
            {Object.entries(quoteStatus(t)).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "number",
            header: t("mer.b2b.number"),
            render: q => <span className="fw-medium">{q.number}</span>,
          },
          {
            key: "lines",
            header: t("mer.b2b.lines"),
            render: q => q.lines.length,
          },
          {
            key: "total",
            header: t("mer.b2b.total2"),
            render: q => fmtVnd(q.total),
          },
          {
            key: "valid",
            header: t("mer.b2b.validUntil"),
            render: q => fmtTime(q.validUntil),
          },
          {
            key: "created",
            header: t("mer.b2b.created"),
            render: q => fmtTime(q.createdAt),
          },
          {
            key: "status",
            header: t("mer.b2b.status"),
            render: q => <StatusPill status={q.status} map={quoteStatus(t)} />,
          },
          {
            key: "actions",
            header: "",
            render: q => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.b2b.sendQuotation"),
                    icon: "ri-send-plane-line",
                    hidden: q.status !== "draft",
                    onClick: () =>
                      act(
                        t("mer.b2b.sendQuotation2"),
                        q.number,
                        t("mer.b2b.send"),
                        () => sendQuotation(orgId, q.id),
                        t("mer.b2b.quotationSent")
                      ),
                  },
                  {
                    label: t("mer.b2b.customerAccepts"),
                    icon: "ri-check-line",
                    hidden: q.status !== "sent",
                    onClick: () =>
                      act(
                        t("mer.b2b.recordAcceptance"),
                        q.number,
                        t("mer.b2b.accept"),
                        () => acceptQuotation(orgId, q.id),
                        t("mer.b2b.acceptanceRecorded")
                      ),
                  },
                  {
                    label: t("mer.b2b.createOrder"),
                    icon: "ri-shopping-cart-line",
                    hidden: q.status !== "accepted",
                    onClick: () =>
                      act(
                        t("mer.b2b.createOrderFromQuotation"),
                        q.number,
                        t("mer.b2b.createOrder2"),
                        () => createOrderFromQuotation(orgId, q.id),
                        t("mer.b2b.orderCreated")
                      ),
                  },
                  {
                    label: t("mer.b2b.requestCustomerSignature"),
                    icon: "ri-pen-nib-line",
                    hidden: q.status === "expired",
                    onClick: () =>
                      act(
                        t("mer.b2b.requestSignature"),
                        q.number,
                        t("mer.b2b.requestSignature2"),
                        () => requestQuotationSignature(orgId, q.id),
                        t("mer.b2b.signatureRequestedAwaitingProvider")
                      ),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={createOpen}
        title={t("mer.b2b.newQuotation")}
        submitLabel={t("mer.b2b.create")}
        onClose={() => setCreateOpen(false)}
        initialValues={{
          customerId: "",
          warehouseId: "",
          sku: "",
          quantity: "1",
          unitPrice: "",
          validityDays: "15",
        }}
        fields={[
          {
            name: "customerId",
            label: t("mer.b2b.customerCode"),
            required: true,
            col: 6,
          },
          {
            name: "warehouseId",
            label: t("mer.b2b.warehouseCode"),
            required: true,
            col: 6,
          },
          {
            name: "sku",
            label: "SKU",
            required: true,
            col: 6,
            pattern: CODE_RE,
            patternMessage: t("mer.b2b.skuMayContainLettersDigitsDotsAnd"),
          },
          {
            name: "quantity",
            label: t("mer.b2b.quantity"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
          },
          {
            name: "unitPrice",
            label: t("mer.b2b.unitPriceBlankPriceList"),
            type: "number",
            min: 0,
            col: 6,
          },
          {
            name: "validityDays",
            label: t("mer.b2b.validityDays"),
            type: "number",
            min: 1,
            max: 365,
            col: 6,
          },
        ]}
        onSubmit={async v => {
          await createQuotation(orgId, {
            customerId: String(v.customerId),
            warehouseId: String(v.warehouseId),
            lines: [
              {
                sku: String(v.sku),
                quantity: Number(v.quantity),
                unitPrice: v.unitPrice ? Number(v.unitPrice) : undefined,
              },
            ],
            validityDays: Number(v.validityDays) || undefined,
          });
          notifySuccess(t("mer.b2b.quotationCreated"));
          void load();
        }}
      />
      <DetailModal
        isOpen={!!selected}
        title={selected ? `${t("mer.b2b.quotation")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}
        size="lg"
      >
        {selected && (
          <React.Fragment>
            <DetailRows
              rows={[
                [
                  t("mer.b2b.status"),
                  <StatusPill
                    key="s"
                    status={selected.status}
                    map={quoteStatus(t)}
                  />,
                ],
                [t("mer.b2b.subtotal"), fmtVnd(selected.subtotal)],
                [t("mer.b2b.vat"), fmtVnd(selected.vatAmount)],
                [t("mer.b2b.total2"), fmtVnd(selected.total)],
                [t("mer.b2b.validUntil"), fmtTime(selected.validUntil)],
              ]}
            />
            <h6 className="mt-3">{t("mer.b2b.lines")}</h6>
            <LinesTable lines={selected.lines} />
            {selected.status === "sent" && (
              <div className="d-flex gap-2 mt-3">
                <Button
                  size="sm"
                  color="success"
                  onClick={async () => {
                    try {
                      await recordCustomerDecision(orgId, selected.id, {
                        decision: "approved",
                        decidedBy: "customer",
                      });
                      notifySuccess(t("mer.b2b.customerDecisionRecorded"));
                      setSelected(null);
                      void load();
                    } catch (e) {
                      notifyError(e);
                    }
                  }}
                >
                  {t("mer.b2b.customerApproved")}
                </Button>
                <Button
                  size="sm"
                  color="danger"
                  outline
                  onClick={async () => {
                    try {
                      await recordCustomerDecision(orgId, selected.id, {
                        decision: "rejected",
                        decidedBy: "customer",
                      });
                      notifySuccess(t("mer.b2b.customerDecisionRecorded"));
                      setSelected(null);
                      void load();
                    } catch (e) {
                      notifyError(e);
                    }
                  }}
                >
                  {t("mer.b2b.customerRejected")}
                </Button>
              </div>
            )}
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal
        state={confirm}
        lang={lang}
        onClose={() => setConfirm(null)}
      />
    </React.Fragment>
  );
};

// ── Orders ──────────────────────────────────────────────────────────────────
const OrdersView = () => {
  const lang = useLang();
  const { t } = useTranslation();
  const data = useB2b();
  const { orgId, orders, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<B2bOrder | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const filtered = orders.filter(
    o =>
      (!status || o.status === status) &&
      matchesSearch(search, o.number, ...o.lines.map(l => l.sku))
  );
  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.b2b.wholesaleOrders")}
        loading={loading}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.b2b.searchOrderNumberSku")}
        emptyTitle={t("mer.b2b.noOrdersYet")}
        emptyHint={t("mer.b2b.ordersComeFromAcceptedQuotationsOrThe")}
        onRowClick={setSelected}
        rowKey={o => o.id}
        toolbar={
          <Input
            type="select"
            style={{ width: 190 }}
            value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.b2b.filterByStatus")}
          >
            <option value="">{t("mer.b2b.allStatuses")}</option>
            {Object.entries(orderStatus(t)).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "number",
            header: t("mer.b2b.orderNo"),
            render: o => <span className="fw-medium">{o.number}</span>,
          },
          {
            key: "lines",
            header: t("mer.b2b.lines"),
            render: o => o.lines.length,
          },
          {
            key: "total",
            header: t("mer.b2b.total2"),
            render: o => fmtVnd(o.total),
          },
          {
            key: "created",
            header: t("mer.b2b.created"),
            render: o => fmtTime(o.createdAt),
          },
          {
            key: "status",
            header: t("mer.b2b.status"),
            render: o => <StatusPill status={o.status} map={orderStatus(t)} />,
          },
          {
            key: "actions",
            header: "",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.b2b.deliver"),
                    icon: "ri-truck-line",
                    hidden: o.status !== "confirmed",
                    onClick: () =>
                      setConfirm({
                        title: t("mer.b2b.confirmDelivery"),
                        message: o.number,
                        confirmLabel: t("mer.b2b.delivered"),
                        onConfirm: async () => {
                          await deliverOrder(orgId, o.id);
                          notifySuccess(t("mer.b2b.deliveredStockDeducted"));
                          void load();
                        },
                      }),
                  },
                  {
                    label: t("mer.b2b.issueInvoice"),
                    icon: "ri-bill-line",
                    hidden: o.status !== "delivered",
                    onClick: () =>
                      setConfirm({
                        title: t("mer.b2b.issueInvoiceForThisOrder"),
                        message: o.number,
                        confirmLabel: t("mer.b2b.issueInvoice"),
                        onConfirm: async () => {
                          await issueInvoice(orgId, o.id);
                          notifySuccess(t("mer.b2b.invoiceIssued"));
                          void load();
                        },
                      }),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <DetailModal
        isOpen={!!selected}
        title={selected ? `${t("mer.b2b.order")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <React.Fragment>
            <DetailRows
              rows={[
                [
                  t("mer.b2b.status"),
                  <StatusPill
                    key="s"
                    status={selected.status}
                    map={orderStatus(t)}
                  />,
                ],
                [t("mer.b2b.subtotal"), fmtVnd(selected.subtotal)],
                [t("mer.b2b.vat"), fmtVnd(selected.vatAmount)],
                [t("mer.b2b.total2"), fmtVnd(selected.total)],
                [t("mer.b2b.delivered2"), fmtTime(selected.deliveredAt)],
              ]}
            />
            <h6 className="mt-3">{t("mer.b2b.lines")}</h6>
            <LinesTable lines={selected.lines} />
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal
        state={confirm}
        lang={lang}
        onClose={() => setConfirm(null)}
      />
    </React.Fragment>
  );
};

// ── Invoices ────────────────────────────────────────────────────────────────
const InvoicesView = () => {
  const { t } = useTranslation();
  const data = useB2b();
  const { invoices, orders, loading, error } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<B2bInvoice | null>(null);
  const orderNumber = (id: string) =>
    orders.find(o => o.id === id)?.number ?? "—";
  const filtered = invoices.filter(
    i =>
      (!status || i.status === status) &&
      matchesSearch(search, i.number, orderNumber(i.orderId))
  );
  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.b2b.wholesaleInvoices")}
        loading={loading}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.b2b.searchInvoiceOrOrderNumber")}
        emptyTitle={t("mer.b2b.noInvoicesYet")}
        onRowClick={setSelected}
        rowKey={i => i.id}
        toolbar={
          <Input
            type="select"
            style={{ width: 200 }}
            value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.b2b.filterByStatus")}
          >
            <option value="">{t("mer.b2b.allStatuses")}</option>
            {Object.entries(invoiceStatus(t)).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "number",
            header: t("mer.b2b.invoiceNo"),
            render: i => <span className="fw-medium">{i.number}</span>,
          },
          {
            key: "order",
            header: t("mer.b2b.order"),
            render: i => orderNumber(i.orderId),
          },
          {
            key: "total",
            header: t("mer.b2b.total2"),
            render: i => fmtVnd(i.total),
          },
          {
            key: "due",
            header: t("mer.b2b.dueDate"),
            render: i => fmtTime(i.dueDate),
          },
          {
            key: "status",
            header: t("mer.b2b.status"),
            render: i => (
              <StatusPill status={i.status} map={invoiceStatus(t)} />
            ),
          },
        ]}
      />
      <DetailModal
        isOpen={!!selected}
        title={selected ? `${t("mer.b2b.invoice")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <DetailRows
            rows={[
              [t("mer.b2b.order"), orderNumber(selected.orderId)],
              [
                t("mer.b2b.status"),
                <StatusPill
                  key="s"
                  status={selected.status}
                  map={invoiceStatus(t)}
                />,
              ],
              [t("mer.b2b.subtotal"), fmtVnd(selected.subtotal)],
              [t("mer.b2b.vat"), fmtVnd(selected.vatAmount)],
              [t("mer.b2b.total2"), fmtVnd(selected.total)],
              [t("mer.b2b.issued"), fmtTime(selected.issuedAt)],
              [t("mer.b2b.dueDate"), fmtTime(selected.dueDate)],
            ]}
          />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Price list ──────────────────────────────────────────────────────────────
const PriceListView = () => {
  const { t } = useTranslation();
  const data = useB2b();
  const { orgId, prices, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<B2bPriceListEntry | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = prices.filter(p => matchesSearch(search, p.sku));
  const fields = [
    {
      name: "sku",
      label: "SKU",
      required: true,
      col: 6,
      pattern: CODE_RE,
      patternMessage: t("mer.b2b.skuMayContainLettersDigitsDotsAnd"),
    },
    {
      name: "unitPrice",
      label: t("mer.b2b.wholesalePrice"),
      type: "number" as const,
      required: true,
      min: 0,
      col: 6,
    },
    {
      name: "segmentId",
      label: t("mer.b2b.customerSegmentCodeBlankDefaultPrice"),
      col: 12,
    },
  ];
  const submit = async (v: Record<string, string | boolean>) => {
    await setPriceListEntry(orgId, {
      sku: String(v.sku),
      unitPrice: Number(v.unitPrice),
      segmentId: String(v.segmentId) || null,
    });
    notifySuccess(t("mer.b2b.priceListUpdated"));
    void load();
  };
  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.b2b.wholesalePriceList")}
        loading={loading}
        rows={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.b2b.searchSku")}
        onAdd={() => setCreateOpen(true)}
        addLabel={t("mer.b2b.addPrice")}
        emptyTitle={t("mer.b2b.noWholesalePricesYet")}
        onRowClick={setEditing}
        rowKey={p => p.id}
        columns={[
          {
            key: "sku",
            header: "SKU",
            render: p => <span className="fw-medium">{p.sku}</span>,
          },
          {
            key: "price",
            header: t("mer.b2b.wholesalePrice2"),
            render: p => fmtVnd(p.unitPrice),
          },
          {
            key: "segment",
            header: t("mer.b2b.appliesTo"),
            render: p =>
              p.segmentId ? t("mer.b2b.specificSegment") : t("mer.b2b.default"),
          },
          {
            key: "updated",
            header: t("mer.b2b.updated"),
            render: p => fmtTime(p.updatedAt),
          },
          {
            key: "actions",
            header: "",
            render: p => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.b2b.editPrice"),
                    icon: "ri-pencil-fill",
                    onClick: () => setEditing(p),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={createOpen}
        title={t("mer.b2b.addWholesalePrice")}
        submitLabel={t("mer.b2b.savePrice")}
        onClose={() => setCreateOpen(false)}
        initialValues={{ sku: "", unitPrice: "", segmentId: "" }}
        fields={fields}
        onSubmit={submit}
      />
      <CrudFormModal
        isOpen={!!editing}
        title={t("mer.b2b.editWholesalePrice")}
        submitLabel={t("mer.b2b.savePrice")}
        onClose={() => setEditing(null)}
        initialValues={{
          sku: editing?.sku ?? "",
          unitPrice: String(editing?.unitPrice ?? ""),
          segmentId: editing?.segmentId ?? "",
        }}
        fields={fields}
        onSubmit={submit}
      />
    </React.Fragment>
  );
};

// ── Dealer portal + credit ──────────────────────────────────────────────────
const DealerView = () => {
  const { t } = useTranslation();
  const data = useB2b();
  const { orgId, error, load } = data;
  const [customerCode, setCustomerCode] = useState("");
  const [warehouseCode, setWarehouseCode] = useState("");
  const [catalog, setCatalog] = useState<DealerCatalogEntry[]>([]);
  const [dealerOrders, setDealerOrders] = useState<B2bOrder[]>([]);
  const [credit, setCredit] = useState<CustomerCreditSummary | null>(null);
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState<Record<string, string>>({});
  const [termsOpen, setTermsOpen] = useState(false);
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});

  const lookup = async () => {
    const code = customerCode.trim();
    if (!code) return;
    const {errors} = await settlePanelLoads([
      { key: "catalog", load: () => getDealerCatalog(orgId, code), apply: setCatalog },
      { key: "orders", load: () => listDealerOrders(orgId, code, 1, 50), apply: ord => setDealerOrders(newestFirst(ord.items)) },
      { key: "credit", load: () => getCreditSummary(orgId, code), apply: setCredit },
    ]);
    setPanelErrors(panelErrorTexts(errors, e => errText(e, t("mer.b2b.couldNotLookUpTheDealer"))));
  };
  const filteredCatalog = catalog.filter(c => matchesSearch(search, c.sku));
  const sourceLabel = (s: string) =>
    s === "customer"
      ? t("mer.b2b.dealerPrice")
      : s === "segment"
        ? t("mer.b2b.segmentPrice")
        : t("mer.b2b.defaultPrice");

  return (
    <React.Fragment>
      <CrudToastContainer />
      <ErrorNotice error={error} />
      <Dashboard data={data} />
      <Card>
        <CardBody>
          {Object.entries(panelErrors).map(([key,message]) => <PanelErrorNotice key={key} error={message} />)}<h5 className="card-title mb-3">{t("mer.b2b.dealerPortal")}</h5>
          <div className="d-flex gap-2 flex-wrap align-items-end">
            <div style={{ minWidth: "min(260px, 100%)" }}>
              <ValidatedInput
                label={t("mer.b2b.dealerCustomerCode")}
                value={customerCode}
                onChange={setCustomerCode}
                required
                validate={v =>
                  v.trim() ? null : t("mer.b2b.pleaseEnterTheCustomerCode")
                }
              />
            </div>
            <div style={{ minWidth: 220 }}>
              <ValidatedInput
                label={t("mer.b2b.warehouseCode")}
                value={warehouseCode}
                onChange={setWarehouseCode}
              />
            </div>
            <Button
              color="primary"
              className="mb-3"
              disabled={!customerCode.trim()}
              onClick={() => void lookup()}
            >
              {t("mer.b2b.lookUpDealer")}
            </Button>
            <Button
              color="light"
              className="mb-3"
              disabled={!customerCode.trim()}
              onClick={() => setTermsOpen(true)}
            >
              {t("mer.b2b.creditTerms")}
            </Button>
          </div>
          {credit && (
            <DetailRows
              rows={[
                [
                  t("mer.b2b.creditLimit"),
                  credit.creditLimit === null
                    ? t("mer.b2b.noLimitSet")
                    : fmtVnd(credit.creditLimit),
                ],
                [
                  t("mer.b2b.invoiceOutstanding"),
                  fmtVnd(credit.invoiceOutstanding),
                ],
                [t("mer.b2b.uninvoicedOrders"), fmtVnd(credit.openOrderTotal)],
                [
                  t("mer.b2b.availableCredit"),
                  credit.availableCredit === null
                    ? "—"
                    : fmtVnd(credit.availableCredit),
                ],
                [
                  t("mer.b2b.overLimit"),
                  credit.overLimit
                    ? t("mer.b2b.yesActionNeeded")
                    : t("mer.b2b.no"),
                ],
              ]}
            />
          )}
        </CardBody>
      </Card>
      <CrudDataTable
        title={t("mer.b2b.dealerCatalog")}
        rows={filteredCatalog}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.b2b.searchSku")}
        emptyTitle={t("mer.b2b.noDealerCatalogYet")}
        emptyHint={t("mer.b2b.enterADealerCustomerCodeAndLook")}
        rowKey={c => c.sku}
        columns={[
          {
            key: "sku",
            header: "SKU",
            render: c => <span className="fw-medium">{c.sku}</span>,
          },
          {
            key: "price",
            header: t("mer.b2b.unitPrice"),
            render: c => fmtVnd(c.unitPrice),
          },
          {
            key: "source",
            header: t("mer.b2b.priceSource"),
            render: c => sourceLabel(c.priceSource),
          },
          {
            key: "qty",
            header: t("mer.b2b.orderQty"),
            render: c => (
              <Input
                bsSize="sm"
                style={{ width: 90 }}
                inputMode="numeric"
                value={qty[c.sku] ?? ""}
                onChange={e =>
                  setQty({ ...qty, [c.sku]: sanitizeDigits(e.target.value) })
                }
              />
            ),
          },
          {
            key: "order",
            header: "",
            render: c => (
              <Button
                size="sm"
                color="primary"
                disabled={!warehouseCode.trim() || !(Number(qty[c.sku]) > 0)}
                onClick={async () => {
                  try {
                    await createDealerOrder(orgId, {
                      customerId: customerCode.trim(),
                      warehouseId: warehouseCode.trim(),
                      lines: [{ sku: c.sku, quantity: Number(qty[c.sku]) }],
                    });
                    notifySuccess(t("mer.b2b.dealerOrderPlaced"));
                    void lookup();
                    void load();
                  } catch (e) {
                    notifyError(e);
                  }
                }}
              >
                {t("mer.b2b.order2")}
              </Button>
            ),
          },
        ]}
      />
      <CrudDataTable
        title={t("mer.b2b.dealerOrders")}
        rows={dealerOrders}
        rowKey={o => o.id}
        emptyTitle={t("mer.b2b.noDealerOrdersYet")}
        columns={[
          {
            key: "number",
            header: t("mer.b2b.orderNo"),
            render: o => <span className="fw-medium">{o.number}</span>,
          },
          {
            key: "total",
            header: t("mer.b2b.total2"),
            render: o => fmtVnd(o.total),
          },
          {
            key: "created",
            header: t("mer.b2b.created"),
            render: o => fmtTime(o.createdAt),
          },
          {
            key: "status",
            header: t("mer.b2b.status"),
            render: o => <StatusPill status={o.status} map={orderStatus(t)} />,
          },
        ]}
      />
      <CrudFormModal
        isOpen={termsOpen}
        title={t("mer.b2b.creditTerms")}
        submitLabel={t("mer.b2b.saveTerms")}
        onClose={() => setTermsOpen(false)}
        initialValues={{
          creditLimit: String(credit?.terms?.creditLimit ?? ""),
          paymentTermDays: String(credit?.terms?.paymentTermDays ?? 30),
          status: credit?.terms?.status ?? "active",
          note: credit?.terms?.note ?? "",
        }}
        fields={[
          {
            name: "creditLimit",
            label: t("mer.b2b.creditLimit2"),
            type: "number",
            required: true,
            min: 0,
            col: 6,
          },
          {
            name: "paymentTermDays",
            label: t("mer.b2b.paymentTermDays"),
            type: "number",
            min: 0,
            max: 365,
            col: 6,
          },
          {
            name: "status",
            label: t("mer.b2b.creditStatus"),
            type: "select",
            col: 6,
            options: [
              { value: "active", label: t("mer.b2b.active") },
              { value: "suspended", label: t("mer.b2b.suspended") },
            ],
          },
          { name: "note", label: t("mer.b2b.note"), col: 6 },
        ]}
        onSubmit={async v => {
          await setCreditTerms(orgId, customerCode.trim(), {
            creditLimit: Number(v.creditLimit),
            paymentTermDays: Number(v.paymentTermDays),
            status: String(v.status) as "active" | "suspended",
            note: String(v.note) || undefined,
          });
          notifySuccess(t("mer.b2b.creditTermsSaved"));
          void lookup();
        }}
      />
    </React.Fragment>
  );
};

const B2bSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={t("mer.b2b.b2bWholesale")}
          pageTitle={t("mer.b2b.sales")}
        />
        {section === "quotations" && <QuotationsView />}
        {section === "orders" && <OrdersView />}
        {section === "invoices" && <InvoicesView />}
        {section === "price-list" && <PriceListView />}
        {(section === "dealer" || section === "customers") && <DealerView />}
      </div>
    </div>
  );
};

export default B2bSection;
