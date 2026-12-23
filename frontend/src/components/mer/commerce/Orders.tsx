"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Row,
  Table,
} from "reactstrap";
import { BulkActionPage } from "@/components/mer/shared/BulkActionPage";
import { ExportPage } from "@/components/mer/shared/ImportExportPage";
import { EntityHistory } from "@/components/mer/shared/EntityHistory";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { useTranslation } from "react-i18next";
import { normalizeLegacySystemText } from "@/lib/mer/systemLabels";
import { ErrorNotice, PanelErrorNotice, RelatedActions, SuccessNotice, errText } from "@/components/mer/shared";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";
import {
  CrudDataTable,
  CrudRowActions,
  type CrudColumn,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
  type CrudFormValues,
} from "@/components/mer/shared/CrudFormModal";
import {
  ORDER_TRANSITIONS,
  addOrderNote,
  cancelOrder,
  createReturnRequest,
  getOrder,
  listOrderTransactions,
  listOrders,
  ordersDashboard,
  recordCodCollection,
  refundOrder,
  updateOrderStatus,
  updateOrderTracking,
  updateReturnRequest,
  type CommerceOrder,
  type CommerceTransaction,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type ReturnRequest,
  type ReturnRequestStatus,
} from "@/lib/mer/commerce";
import {
  CommerceDashboard,
  CommercePage,
  CommerceStatusBadge,
  CommerceWriteButton,
  PaymentMethodLabel,
  ReloadButton,
  StatusFilter,
  fmtNum,
  fmtTime,
  fmtVnd,
  useCommerceOrgId,
  useDashboard,
} from "./shared";

const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
  "refunded",
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  "unpaid",
  "paid",
  "partially-paid",
  "refunded",
];

const PAYMENT_METHODS: PaymentMethod[] = [
  "cod",
  "bank-qr",
  "wallet",
  "gateway",
  "card",
  "bank-transfer",
  "cash",
];

const RETURN_STATUSES: ReturnRequestStatus[] = [
  "pending",
  "approved",
  "rejected",
  "received",
  "completed",
];

const MANAGE = "commerce-orders.manage";
const TXN_MANAGE = "commerce-transactions.manage";

export function OrdersDashboardScreen() {
  const { data, error, loading } = useDashboard(ordersDashboard);
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-orders"
      titleKey="mer.menu.section.commerce-orders.dashboard"
      error={error}
    >
      <CommerceDashboard
        loading={loading || !data}
        kpis={
          data
            ? [
                {
                  icon: "ri-shopping-bag-3-line",
                  color: "primary",
                  labelKey: "mer.commerce.orders.totalOrders",
                  value: fmtNum(data.totalOrders),
                  href: "/modules/commerce-orders/orders",
                },
                {
                  icon: "ri-calendar-check-line",
                  color: "info",
                  labelKey: "mer.commerce.orders.ordersToday",
                  value: fmtNum(data.ordersToday),
                },
                {
                  icon: "ri-money-dollar-circle-line",
                  color: "success",
                  labelKey: "mer.commerce.orders.revenueToday",
                  value: fmtVnd(data.revenueTodayVnd),
                },
                {
                  icon: "ri-wallet-3-line",
                  color: "success",
                  labelKey: "mer.commerce.orders.collected",
                  value: fmtVnd(data.collectedVnd),
                },
                {
                  icon: "ri-line-chart-line",
                  color: "primary",
                  labelKey: "mer.commerce.orders.revenue",
                  value: fmtVnd(data.revenueVnd),
                },
                {
                  icon: "ri-arrow-go-back-line",
                  color: "warning",
                  labelKey: "mer.commerce.orders.pendingReturns",
                  value: fmtNum(data.pendingReturnRequests),
                  href: "/modules/commerce-orders/orders",
                },
              ]
            : []
        }
        breakdownTitleKey="mer.commerce.byStatus"
        breakdownLabelKeyPrefix="mer.commerce.orderStatus"
        breakdown={data?.byStatus}
      />
    </CommercePage>
  );
}

type OrderAction =
  | "status"
  | "cancel"
  | "tracking"
  | "note"
  | "return"
  | "cod"
  | "refund"
  | null;

export function OrdersListScreen() {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [rows, setRows] = useState<CommerceOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [detail, setDetail] = useState<CommerceOrder | null>(null);
  const [transactions, setTransactions] = useState<CommerceTransaction[]>([]);
  const [panelErrors, setPanelErrors] = useState<Record<string, string>>({});
  const [action, setAction] = useState<OrderAction>(null);
  const [returnTarget, setReturnTarget] = useState<ReturnRequest | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>("confirmed");
  const [exportOpen, setExportOpen] = useState(false);
  const pageSize = 20;

  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await listOrders(orgId, {
        page,
        pageSize,
        search,
        status,
        paymentStatus,
      });
      setRows(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, page, search, status, paymentStatus, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const openDetail = useCallback(
    async (order: CommerceOrder) => {
      setError(null);
      setPanelErrors({});
      // The order is the primary record (its failure keeps the
      // page-wide error and the detail does not open); transactions
      // are a related panel, so their failure is shown inside the
      // transaction card instead of a fake empty list. Results are
      // captured locally first so a failed primary never leaves
      // another order's transactions under the open detail.
      let fresh: CommerceOrder | null = null;
      let txns: CommerceTransaction[] = [];
      const { errors } = await settlePanelLoads([
        {
          key: "order",
          load: () => getOrder(orgId, order.id),
          apply: (value: CommerceOrder) => {
            fresh = value;
          },
        },
        {
          key: "transactions",
          load: () => listOrderTransactions(orgId, order.id),
          apply: (value: CommerceTransaction[]) => {
            txns = value;
          },
        },
      ]);
      const texts = panelErrorTexts(errors, e =>
        errText(e, t("mer.commerce.loadFailed"))
      );
      if (texts.order || !fresh) {
        setError(texts.order ?? t("mer.commerce.loadFailed"));
        return;
      }
      setDetail(fresh);
      setTransactions(txns);
      const { order: _order, ...rest } = texts;
      setPanelErrors(rest);
    },
    [orgId, t]
  );

  const refreshDetail = async () => {
    if (detail) await openDetail(detail);
    await reload();
  };

  const columns: CrudColumn<CommerceOrder>[] = [
    {
      key: "code",
      header: t("mer.commerce.code"),
      render: row => <span className="fw-medium">{row.code}</span>,
    },
    {
      key: "customer",
      header: t("mer.commerce.customer"),
      render: row => (
        <div>
          <div className="fw-medium">{row.customer.name}</div>
          <div className="text-muted fs-13">{row.customer.phone}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: t("mer.commerce.status"),
      render: row => (
        <CommerceStatusBadge
          status={row.status}
          labelKeyPrefix="mer.commerce.orderStatus"
        />
      ),
    },
    {
      key: "paymentStatus",
      header: t("mer.commerce.paymentStatus"),
      render: row => (
        <CommerceStatusBadge
          status={row.paymentStatus}
          labelKeyPrefix="mer.commerce.paymentStatus"
        />
      ),
    },
    {
      key: "paymentMethod",
      header: t("mer.commerce.paymentMethod"),
      render: row => <PaymentMethodLabel method={row.paymentMethod} />,
    },
    {
      key: "total",
      header: t("mer.commerce.grandTotal"),
      render: row => (
        <span className="fw-medium">{fmtVnd(row.totals.grandTotalVnd)}</span>
      ),
    },
    {
      key: "createdAt",
      header: t("mer.commerce.createdAt"),
      render: row => fmtTime(row.createdAt),
    },
    {
      key: "__actions",
      header: "",
      render: row => (
        <CrudRowActions
          actions={[
            {
              label: t("mer.commerce.viewDetail"),
              icon: "ri-eye-fill",
              onClick: () => void openDetail(row),
            },
          ]}
        />
      ),
    },
  ];

  const remaining = detail
    ? detail.totals.grandTotalVnd - detail.paidAmountVnd + detail.refundedAmountVnd
    : 0;

  const actionFields = (): CrudField[] => {
    if (!detail) return [];
    switch (action) {
      case "status":
        return [
          {
            name: "status",
            label: t("mer.commerce.orders.newStatus"),
            type: "select",
            required: true,
            options: ORDER_TRANSITIONS[detail.status]
              .filter(next => next !== "cancelled")
              .map(next => ({
                value: next,
                label: t(`mer.commerce.orderStatus.${next}`),
              })),
          },
          { name: "note", label: t("mer.commerce.orders.statusNote"), type: "textarea" },
        ];
      case "cancel":
        return [
          {
            name: "reason",
            label: t("mer.commerce.orders.cancelReason"),
            type: "textarea",
            required: true,
          },
        ];
      case "tracking":
        return [
          {
            name: "trackingCode",
            label: t("mer.commerce.orders.trackingCode"),
            required: true,
          },
          { name: "carrier", label: t("mer.commerce.orders.carrier") },
        ];
      case "note":
        return [
          { name: "note", label: t("mer.commerce.note"), type: "textarea", required: true },
          {
            name: "visibility",
            label: t("mer.commerce.orders.noteVisibility"),
            type: "select",
            options: [
              { value: "admin", label: t("mer.commerce.orders.noteAdmin") },
              { value: "customer", label: t("mer.commerce.orders.noteCustomer") },
            ],
          },
        ];
      case "return":
        return [
          {
            name: "reason",
            label: t("mer.commerce.orders.returnReason"),
            type: "textarea",
            required: true,
          },
          ...detail.items.map(item => ({
            name: `qty_${item.id}`,
            label: `${item.name} — ${t("mer.commerce.orders.returnQuantity")}`,
            type: "number" as const,
            min: 0,
            max: item.quantity,
            col: 6,
          })),
        ];
      case "cod":
        return [
          {
            name: "amountVnd",
            label: t("mer.commerce.txn.amount"),
            type: "number",
            required: true,
            min: 1,
          },
          { name: "note", label: t("mer.commerce.note") },
        ];
      case "refund":
        return [
          {
            name: "amountVnd",
            label: t("mer.commerce.txn.amount"),
            type: "number",
            required: true,
            min: 1,
          },
          {
            name: "method",
            label: t("mer.commerce.paymentMethod"),
            type: "select",
            required: true,
            options: PAYMENT_METHODS.map(method => ({
              value: method,
              label: t(`mer.commerce.method.${method}`),
            })),
          },
          { name: "providerRef", label: t("mer.commerce.txn.providerRef") },
          { name: "note", label: t("mer.commerce.note") },
        ];
      default:
        return [];
    }
  };

  const actionTitle = (): string => {
    switch (action) {
      case "status":
        return t("mer.commerce.orders.changeStatus");
      case "cancel":
        return t("mer.commerce.orders.cancel");
      case "tracking":
        return t("mer.commerce.orders.updateTracking");
      case "note":
        return t("mer.commerce.orders.addNote");
      case "return":
        return t("mer.commerce.orders.createReturn");
      case "cod":
        return t("mer.commerce.txn.collectCod");
      case "refund":
        return t("mer.commerce.txn.refund");
      default:
        return "";
    }
  };

  const runAction = async (values: CrudFormValues) => {
    if (!detail || !action) return;
    const text = (key: string) =>
      typeof values[key] === "string" ? (values[key] as string) : "";
    switch (action) {
      case "status":
        await updateOrderStatus(
          orgId,
          detail.id,
          text("status") as OrderStatus,
          text("note")
        );
        setSuccess(t("mer.commerce.orders.statusUpdated"));
        break;
      case "cancel":
        await cancelOrder(orgId, detail.id, text("reason"));
        setSuccess(t("mer.commerce.orders.cancelled"));
        break;
      case "tracking":
        await updateOrderTracking(
          orgId,
          detail.id,
          text("trackingCode"),
          text("carrier")
        );
        setSuccess(t("mer.commerce.orders.trackingUpdated"));
        break;
      case "note":
        await addOrderNote(
          orgId,
          detail.id,
          text("note"),
          text("visibility") === "customer" ? "customer" : "admin"
        );
        setSuccess(t("mer.commerce.orders.noteAdded"));
        break;
      case "return": {
        const items = detail.items
          .map(item => ({
            orderItemId: item.id,
            quantity: Number(values[`qty_${item.id}`] ?? 0),
          }))
          .filter(item => item.quantity > 0);
        await createReturnRequest(orgId, detail.id, text("reason"), items);
        setSuccess(t("mer.commerce.orders.returnCreated"));
        break;
      }
      case "cod":
        await recordCodCollection(
          orgId,
          detail.id,
          Number(values.amountVnd),
          text("note")
        );
        setSuccess(t("mer.commerce.txn.codCollected"));
        break;
      case "refund":
        await refundOrder(orgId, detail.id, {
          amountVnd: Number(values.amountVnd),
          method: text("method") as PaymentMethod,
          providerRef: text("providerRef") || undefined,
          note: text("note") || undefined,
        });
        setSuccess(t("mer.commerce.txn.refundedDone"));
        break;
    }
    setAction(null);
    await refreshDetail();
  };

  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-orders"
      titleKey="mer.menu.section.commerce-orders.orders"
    >
      <RelatedActions
        actions={[
          { label: t("mer.shared.crmCustomers"), href: "/modules/customer-crm/customers", icon: "ri-user-line" },
          { label: t("mer.platform.openCatalog"), href: "/modules/catalog/products", icon: "ri-archive-line" },
          { label: t("mer.catalog.inventory"), href: "/modules/catalog-inventory/balances", icon: "ri-inbox-archive-line" },
          { label: t("mer.shared.inbox"), href: "/modules/mer-platform/inbox", icon: "ri-inbox-line" },
          { label: t("mer.shared.finance"), href: "/modules/finance-receivables/receivables", icon: "ri-money-dollar-circle-line" },
        ]}
      />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <CrudDataTable
        title={t("mer.commerce.orders.listTitle")}
        columns={columns}
        rows={rows}
        rowKey={row => row.id}
        loading={loading}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={next => {
          setPage(next);
          setSelectedKeys([]);
        }}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
          setSelectedKeys([]);
        }}
        searchPlaceholder={t("mer.commerce.searchPlaceholder")}
        selectable
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        bulkBar={
          <Button
            size="sm"
            color="soft-primary"
            onClick={() => setBulkOpen(true)}
          >
            <i className="ri-stack-line align-bottom me-1"></i>
            {t("mer.adminOps.bulkOpen")}
          </Button>
        }
        toolbar={
          <React.Fragment>
            <StatusFilter
              value={status}
              options={ORDER_STATUSES}
              labelKeyPrefix="mer.commerce.orderStatus"
              onChange={value => {
                setStatus(value);
                setPage(1);
              }}
            />
            <Input
              type="select"
              className="form-select"
              style={{ width: 190 }}
              aria-label={t("mer.commerce.paymentStatus")}
              value={paymentStatus}
              onChange={e => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t("mer.commerce.paymentStatus")}</option>
              {PAYMENT_STATUSES.map(option => (
                <option key={option} value={option}>
                  {t(`mer.commerce.paymentStatus.${option}`)}
                </option>
              ))}
            </Input>
            <Button color="light" onClick={() => setExportOpen(true)}>
              <i className="ri-download-2-line align-bottom me-1"></i>
              {t("mer.adminOps.exportOpen")}
            </Button>
            <ReloadButton onClick={() => void reload()} />
          </React.Fragment>
        }
        emptyTitle={t("mer.commerce.orders.empty")}
        onRowClick={row => void openDetail(row)}
      />

      <EntityPage isOpen={detail !== null} title={<>{t("mer.commerce.orders.detailTitle")}
          {detail ? ` — ${detail.code}` : ""}</>} mode="view" entityId={detail?.id} onClose={() => setDetail(null)}>
          {detail && (
            <React.Fragment>
              <RelatedActions
                actions={[
                  { label: t("mer.shared.crmCustomers"), href: "/modules/customer-crm/customers", icon: "ri-user-line" },
                  { label: t("mer.platform.openCatalog"), href: "/modules/catalog/products", icon: "ri-archive-line" },
                  { label: t("mer.shared.finance"), href: "/modules/finance-receivables/receivables", icon: "ri-money-dollar-circle-line" },
                ]}
              />
              <Row className="g-3 mb-3">
                <Col md={3}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.customer")}
                  </div>
                  <div className="fw-medium">{detail.customer.name}</div>
                  <div className="text-muted fs-13">
                    {detail.customer.phone}
                    {detail.customer.email ? ` · ${detail.customer.email}` : ""}
                  </div>
                </Col>
                <Col md={3}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.address")}
                  </div>
                  <div className="fw-medium">
                    {detail.address.detail}, {detail.address.ward},{" "}
                    {detail.address.district}, {detail.address.province}
                  </div>
                </Col>
                <Col md={3}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.status")} /{" "}
                    {t("mer.commerce.paymentStatus")}
                  </div>
                  <CommerceStatusBadge
                    status={detail.status}
                    labelKeyPrefix="mer.commerce.orderStatus"
                  />{" "}
                  <CommerceStatusBadge
                    status={detail.paymentStatus}
                    labelKeyPrefix="mer.commerce.paymentStatus"
                  />
                  <div className="text-muted fs-13 mt-1">
                    <PaymentMethodLabel method={detail.paymentMethod} />
                  </div>
                </Col>
                <Col md={3}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.orders.tracking")}
                  </div>
                  <div className="fw-medium">
                    {detail.trackingCode ?? "—"}
                    {detail.carrier ? ` · ${detail.carrier}` : ""}
                  </div>
                  {detail.shippingMethod && (
                    <div className="text-muted fs-13">
                      {detail.shippingMethod}
                    </div>
                  )}
                </Col>
              </Row>

              <div className="d-flex flex-wrap gap-2 mb-3">
                {ORDER_TRANSITIONS[detail.status].some(
                  next => next !== "cancelled"
                ) && (
                  <CommerceWriteButton
                    permission={MANAGE}
                    color="primary"
                    size="sm"
                    onClick={() => setAction("status")}
                  >
                    {t("mer.commerce.orders.changeStatus")}
                  </CommerceWriteButton>
                )}
                {ORDER_TRANSITIONS[detail.status].includes("cancelled") && (
                  <CommerceWriteButton
                    permission={MANAGE}
                    color="danger"
                    size="sm"
                    onClick={() => setAction("cancel")}
                  >
                    {t("mer.commerce.orders.cancel")}
                  </CommerceWriteButton>
                )}
                <CommerceWriteButton
                  permission={MANAGE}
                  color="light"
                  size="sm"
                  onClick={() => setAction("tracking")}
                >
                  {t("mer.commerce.orders.updateTracking")}
                </CommerceWriteButton>
                <CommerceWriteButton
                  permission={MANAGE}
                  color="light"
                  size="sm"
                  onClick={() => setAction("note")}
                >
                  {t("mer.commerce.orders.addNote")}
                </CommerceWriteButton>
                <CommerceWriteButton
                  permission={MANAGE}
                  color="light"
                  size="sm"
                  onClick={() => setAction("return")}
                >
                  {t("mer.commerce.orders.createReturn")}
                </CommerceWriteButton>
                {remaining > 0 && (
                  <CommerceWriteButton
                    permission={TXN_MANAGE}
                    color="success"
                    size="sm"
                    onClick={() => setAction("cod")}
                  >
                    {t("mer.commerce.txn.collectCod")}
                  </CommerceWriteButton>
                )}
                {detail.paidAmountVnd > detail.refundedAmountVnd && (
                  <CommerceWriteButton
                    permission={TXN_MANAGE}
                    color="warning"
                    size="sm"
                    onClick={() => setAction("refund")}
                  >
                    {t("mer.commerce.txn.refund")}
                  </CommerceWriteButton>
                )}
              </div>

              <Row className="g-3">
                <Col lg={7}>
                  <Card className="mb-3">
                    <CardBody>
                      <h6 className="mb-3">{t("mer.commerce.items")}</h6>
                      <Table className="align-middle mb-0" responsive>
                        <thead className="table-light text-muted">
                          <tr>
                            <th>{t("mer.commerce.items")}</th>
                            <th>SKU</th>
                            <th className="text-end">
                              {t("mer.commerce.unitPrice")}
                            </th>
                            <th className="text-end">
                              {t("mer.commerce.itemCount")}
                            </th>
                            <th className="text-end">
                              {t("mer.commerce.lineTotal")}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.items.map(item => (
                            <tr key={item.id}>
                              <td className="fw-medium">{item.name}</td>
                              <td>{item.sku}</td>
                              <td className="text-end">
                                {fmtVnd(item.unitPriceVnd)}
                              </td>
                              <td className="text-end">
                                {fmtNum(item.quantity)}
                              </td>
                              <td className="text-end">
                                {fmtVnd(item.lineTotalVnd)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                      <div className="text-end mt-3">
                        <div>
                          {t("mer.commerce.subtotal")}:{" "}
                          {fmtVnd(detail.totals.subtotalVnd)}
                        </div>
                        <div>
                          {t("mer.commerce.discount")}:{" "}
                          {fmtVnd(detail.totals.discountVnd)}
                          {detail.couponCode ? ` (${detail.couponCode})` : ""}
                        </div>
                        <div>
                          {t("mer.commerce.shippingFee")}:{" "}
                          {fmtVnd(detail.totals.shippingFeeVnd)}
                        </div>
                        <div>
                          {t("mer.commerce.tax")}: {fmtVnd(detail.totals.taxVnd)}
                        </div>
                        <div className="fw-semibold fs-15">
                          {t("mer.commerce.grandTotal")}:{" "}
                          {fmtVnd(detail.totals.grandTotalVnd)}
                        </div>
                        <div className="text-muted fs-13">
                          {t("mer.commerce.orders.paidAmount")}:{" "}
                          {fmtVnd(detail.paidAmountVnd)} ·{" "}
                          {t("mer.commerce.orders.refundedAmount")}:{" "}
                          {fmtVnd(detail.refundedAmountVnd)} ·{" "}
                          {t("mer.commerce.orders.remaining")}:{" "}
                          {fmtVnd(Math.max(0, remaining))}
                        </div>
                      </div>
                      {detail.customerNote && (
                        <div className="mt-2 fs-13">
                          <span className="text-muted">
                            {t("mer.commerce.orders.customerNote")}:{" "}
                          </span>
                          {detail.customerNote}
                        </div>
                      )}
                      {detail.cancelReason && (
                        <div className="mt-2 fs-13 text-danger">
                          {t("mer.commerce.orders.cancelReason")}:{" "}
                          {detail.cancelReason}
                        </div>
                      )}
                    </CardBody>
                  </Card>

                  <Card className="mb-3">
                      <CardBody>
                        <h6 className="mb-3">{t("mer.commerce.orders.returns")}</h6>
                        {detail.returnRequests.length === 0 && (
                          <p className="text-muted fs-13 mb-0">
                            {t("mer.adminOps.relatedEmpty")}
                          </p>
                        )}
                        {detail.returnRequests.map(request => (
                          <div
                            key={request.id}
                            className="d-flex align-items-start justify-content-between gap-2 border-bottom py-2"
                          >
                            <div>
                              <div className="fw-medium">{request.reason}</div>
                              <div className="text-muted fs-13">
                                {request.items
                                  .map(
                                    item => `${item.sku} × ${item.quantity}`
                                  )
                                  .join(", ")}{" "}
                                · {fmtTime(request.createdAt)}
                              </div>
                              {request.adminNote && (
                                <div className="fs-13">{request.adminNote}</div>
                              )}
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <CommerceStatusBadge
                                status={request.status}
                                labelKeyPrefix="mer.commerce.returnStatus"
                              />
                              <CommerceWriteButton
                                permission={MANAGE}
                                color="light"
                                size="sm"
                                onClick={() => setReturnTarget(request)}
                              >
                                {t("mer.commerce.edit")}
                              </CommerceWriteButton>
                            </div>
                          </div>
                        ))}
                      </CardBody>
                    </Card>

                  <Card className="mb-3">
                      <CardBody>
                        <h6 className="mb-3">
                          {t("mer.commerce.txn.listTitle")}
                        </h6>
                        <PanelErrorNotice
                          error={panelErrors.transactions ?? null}
                          onRetry={() => void openDetail(detail)}
                        />
                        {transactions.length === 0 && !panelErrors.transactions && (
                          <p className="text-muted fs-13 mb-0">
                            {t("mer.adminOps.relatedEmpty")}
                          </p>
                        )}
                        <Table className="align-middle mb-0" responsive>
                          <tbody>
                            {transactions.map(txn => (
                              <tr key={txn.id}>
                                <td>
                                  {t(`mer.commerce.txnType.${txn.type}`, {
                                    defaultValue: txn.type,
                                  })}
                                </td>
                                <td>
                                  <PaymentMethodLabel method={txn.method} />
                                </td>
                                <td className="text-end fw-medium">
                                  {fmtVnd(txn.amountVnd)}
                                </td>
                                <td>
                                  <CommerceStatusBadge
                                    status={txn.status}
                                    labelKeyPrefix="mer.commerce.txnStatus"
                                  />
                                </td>
                                <td className="text-muted fs-13">
                                  {fmtTime(txn.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </CardBody>
                    </Card>
                </Col>
                <Col lg={5}>
                  <Card>
                    <CardBody>
                      <h6 className="mb-3">
                        {t("mer.commerce.orders.timeline")}
                      </h6>
                      {[...detail.timeline].reverse().map(entry => (
                        <div key={entry.id} className="border-bottom py-2">
                          <div className="d-flex justify-content-between gap-2">
                            <span className="fw-medium fs-13">
                              {normalizeLegacySystemText(t, entry.message)}
                            </span>
                            <Badge color="light" className="text-muted">
                              {fmtTime(entry.createdAt)}
                            </Badge>
                          </div>
                          {entry.toStatus && (
                            <CommerceStatusBadge
                              status={entry.toStatus}
                              labelKeyPrefix="mer.commerce.orderStatus"
                            />
                          )}
                        </div>
                      ))}
                      {detail.timeline.length === 0 && (
                        <p className="text-muted fs-13 mb-0">
                          {t("mer.adminOps.relatedEmpty")}
                        </p>
                      )}
                    </CardBody>
                  </Card>
                  <div className="mt-3">
                    <EntityHistory orgId={orgId} objectId={detail.id} />
                  </div>
                </Col>
              </Row>
            </React.Fragment>
          )}

      </EntityPage>

      <BulkActionPage
        isOpen={bulkOpen}
        title={`${t("mer.adminOps.bulkTitle")} — ${t("mer.commerce.orders.listTitle")}`}
        permission={MANAGE}
        items={rows
          .filter(row => selectedKeys.includes(row.id))
          .map(row => ({
            id: row.id,
            label: `${row.code} · ${row.customer.name}`,
            hint: `${t(`mer.commerce.orderStatus.${row.status}`)} · ${fmtVnd(row.totals.grandTotalVnd)}`,
          }))}
        actions={[
          {
            key: "status",
            label: t("mer.commerce.orders.changeStatus"),
            icon: "ri-exchange-line",
            extra: (
              <Input
                type="select"
                value={bulkStatus}
                aria-label={t("mer.commerce.orders.newStatus")}
                onChange={event =>
                  setBulkStatus(event.target.value as OrderStatus)
                }
              >
                {ORDER_STATUSES.filter(
                  status => status !== "cancelled"
                ).map(status => (
                  <option key={status} value={status}>
                    {t(`mer.commerce.orderStatus.${status}`)}
                  </option>
                ))}
              </Input>
            ),
            run: async item => {
              const order = rows.find(row => row.id === item.id);
              if (
                !order ||
                !ORDER_TRANSITIONS[order.status].includes(bulkStatus)
              )
                throw new Error(t("mer.adminOps.bulkItemFailed"));
              await updateOrderStatus(orgId, item.id, bulkStatus, "");
            },
          },
        ]}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          setSelectedKeys([]);
          void reload();
        }}
      />

      <ExportPage
        isOpen={exportOpen}
        title={`${t("mer.adminOps.exportTitle")} — ${t("mer.commerce.orders.listTitle")}`}
        filename="mer-orders.csv"
        columns={[
          { key: "code", label: t("mer.commerce.code"), value: (o: CommerceOrder) => o.code },
          { key: "customer", label: t("mer.commerce.customer"), value: (o: CommerceOrder) => o.customer.name },
          { key: "phone", label: t("mer.commerce.customer"), value: (o: CommerceOrder) => o.customer.phone },
          { key: "status", label: t("mer.commerce.status"), value: (o: CommerceOrder) => t(`mer.commerce.orderStatus.${o.status}`) },
          { key: "paymentStatus", label: t("mer.commerce.paymentStatus"), value: (o: CommerceOrder) => t(`mer.commerce.paymentStatus.${o.paymentStatus}`) },
          { key: "paymentMethod", label: t("mer.commerce.paymentMethod"), value: (o: CommerceOrder) => o.paymentMethod },
          { key: "total", label: t("mer.commerce.grandTotal"), value: (o: CommerceOrder) => o.totals.grandTotalVnd },
          { key: "paid", label: t("mer.commerce.orders.paidAmount"), value: (o: CommerceOrder) => o.paidAmountVnd },
          { key: "createdAt", label: t("mer.commerce.createdAt"), value: (o: CommerceOrder) => fmtTime(o.createdAt) },
        ]}
        fetchRows={async () => {
          const all: CommerceOrder[] = [];
          for (let p = 1; p <= 50; p++) {
            const chunk = await listOrders(orgId, {
              page: p,
              pageSize: 100,
              search,
              status,
              paymentStatus,
            });
            all.push(...chunk.items);
            if (all.length >= chunk.total || chunk.items.length === 0)
              break;
          }
          return all;
        }}
        onClose={() => setExportOpen(false)}
      />

      <CrudFormModal
        isOpen={action !== null}
        title={actionTitle()}
        fields={actionFields()}
        initialValues={
          action === "cod"
            ? { amountVnd: String(Math.max(0, remaining)), note: "" }
            : action === "refund"
              ? {
                  amountVnd: String(
                    detail
                      ? detail.paidAmountVnd - detail.refundedAmountVnd
                      : 0
                  ),
                  method: detail?.paymentMethod ?? "cod",
                  providerRef: "",
                  note: "",
                }
              : action === "tracking"
                ? {
                    trackingCode: detail?.trackingCode ?? "",
                    carrier: detail?.carrier ?? "",
                  }
                : action === "note"
                  ? { note: "", visibility: "admin" }
                  : {}
        }
        onClose={() => setAction(null)}
        onSubmit={runAction}
      />

      <CrudFormModal
        isOpen={returnTarget !== null}
        title={t("mer.commerce.orders.returns")}
        fields={[
          {
            name: "status",
            label: t("mer.commerce.orders.returnStatus"),
            type: "select",
            required: true,
            options: RETURN_STATUSES.map(status => ({
              value: status,
              label: t(`mer.commerce.returnStatus.${status}`),
            })),
          },
          {
            name: "adminNote",
            label: t("mer.commerce.orders.adminNote"),
            type: "textarea",
          },
        ]}
        initialValues={{
          status: returnTarget?.status ?? "pending",
          adminNote: returnTarget?.adminNote ?? "",
        }}
        onClose={() => setReturnTarget(null)}
        onSubmit={async values => {
          if (!detail || !returnTarget) return;
          await updateReturnRequest(
            orgId,
            detail.id,
            returnTarget.id,
            values.status as ReturnRequestStatus,
            typeof values.adminNote === "string" ? values.adminNote : ""
          );
          setSuccess(t("mer.commerce.orders.returnUpdated"));
          setReturnTarget(null);
          await refreshDetail();
        }}
      />
    </CommercePage>
  );
}
