"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Card,
  CardBody,
  Col,
  Input,
  Row,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { useTranslation } from "react-i18next";
import { ErrorNotice, RelatedActions, SuccessNotice, errText } from "@/components/mer/shared";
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
  listOrders,
  listTransactions,
  reconcileTransaction,
  recordCodCollection,
  refundOrder,
  transactionsDashboard,
  updateTransactionStatus,
  type CommerceOrder,
  type CommerceTransaction,
  type PaymentMethod,
  type TransactionStatus,
  type TransactionType,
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

const TXN_TYPES: TransactionType[] = [
  "charge",
  "refund",
  "void",
  "cod-collection",
  "adjustment",
];

const TXN_STATUSES: TransactionStatus[] = ["pending", "succeeded", "failed"];

const PAYMENT_METHODS: PaymentMethod[] = [
  "cod",
  "bank-qr",
  "wallet",
  "gateway",
  "card",
  "bank-transfer",
  "cash",
];

const MANAGE = "commerce-transactions.manage";

export function TransactionsDashboardScreen() {
  const { t } = useTranslation();
  const { data, error, loading } = useDashboard(transactionsDashboard);
  const byMethod = data
    ? Object.fromEntries(
        Object.entries(data.byMethod)
          .filter(([, value]) => value.count > 0)
          .map(([method, value]) => [method, value.count])
      )
    : undefined;
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-transactions"
      titleKey="mer.menu.section.commerce-transactions.dashboard"
      error={error}
    >
      <CommerceDashboard
        loading={loading || !data}
        kpis={
          data
            ? [
                {
                  icon: "ri-exchange-dollar-line",
                  color: "primary",
                  labelKey: "mer.commerce.txn.total",
                  value: fmtNum(data.totalTransactions),
                  href: "/modules/commerce-transactions/transactions",
                },
                {
                  icon: "ri-money-dollar-circle-line",
                  color: "success",
                  labelKey: "mer.commerce.txn.collected",
                  value: fmtVnd(data.collectedVnd),
                },
                {
                  icon: "ri-arrow-go-back-line",
                  color: "warning",
                  labelKey: "mer.commerce.txn.refunded",
                  value: fmtVnd(data.refundedVnd),
                },
                {
                  icon: "ri-wallet-3-line",
                  color: "success",
                  labelKey: "mer.commerce.txn.net",
                  value: fmtVnd(data.netVnd),
                },
                {
                  icon: "ri-time-line",
                  color: "warning",
                  labelKey: "mer.commerce.txn.pending",
                  value: fmtNum(data.pendingCount),
                },
                {
                  icon: "ri-error-warning-line",
                  color: "danger",
                  labelKey: "mer.commerce.txn.failed",
                  value: fmtNum(data.failedCount),
                },
                {
                  icon: "ri-file-list-3-line",
                  color: "info",
                  labelKey: "mer.commerce.txn.unreconciled",
                  value: fmtNum(data.unreconciledCount),
                },
              ]
            : []
        }
        breakdownTitleKey="mer.commerce.byMethod"
        breakdownLabelKeyPrefix="mer.commerce.method"
        breakdown={byMethod}
      />
      {data && (
        <Row className="g-3 mt-1">
          <Col lg={6}>
            <Card className="h-100 mb-0">
              <CardBody>
                <h5 className="card-title mb-3">{t("mer.commerce.byType")}</h5>
                {TXN_TYPES.map(type => (
                  <div
                    key={type}
                    className="d-flex justify-content-between border-bottom py-2 fs-13"
                  >
                    <span>{t(`mer.commerce.txnType.${type}`)}</span>
                    <span className="fw-medium">
                      {fmtNum(data.byType[type] ?? 0)}
                    </span>
                  </div>
                ))}
              </CardBody>
            </Card>
          </Col>
          <Col lg={6}>
            <Card className="h-100 mb-0">
              <CardBody>
                <h5 className="card-title mb-3">
                  {t("mer.commerce.byStatus")}
                </h5>
                {TXN_STATUSES.map(status => (
                  <div
                    key={status}
                    className="d-flex justify-content-between border-bottom py-2 fs-13"
                  >
                    <CommerceStatusBadge
                      status={status}
                      labelKeyPrefix="mer.commerce.txnStatus"
                    />
                    <span className="fw-medium">
                      {fmtNum(data.byStatus[status] ?? 0)}
                    </span>
                  </div>
                ))}
              </CardBody>
            </Card>
          </Col>
        </Row>
      )}
    </CommercePage>
  );
}

type TxnAction = "cod" | "refund" | "status" | "reconcile" | null;

export function TransactionsListScreen() {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [rows, setRows] = useState<CommerceTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [reconciled, setReconciled] = useState("");
  const [detail, setDetail] = useState<CommerceTransaction | null>(null);
  const [action, setAction] = useState<TxnAction>(null);
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const pageSize = 20;

  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await listTransactions(orgId, {
        page,
        pageSize,
        search,
        type,
        status,
        reconciled,
      });
      setRows(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, page, search, type, status, reconciled, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const openOrderAction = async (next: "cod" | "refund") => {
    try {
      const result = await listOrders(orgId, { page: 1, pageSize: 100 });
      setOrders(result.items);
      setAction(next);
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    }
  };

  const columns: CrudColumn<CommerceTransaction>[] = [
    {
      key: "orderCode",
      header: t("mer.commerce.txn.orderCode"),
      render: row => <span className="fw-medium">{row.orderCode}</span>,
    },
    {
      key: "type",
      header: t("mer.commerce.txn.type"),
      render: row =>
        t(`mer.commerce.txnType.${row.type}`, { defaultValue: row.type }),
    },
    {
      key: "method",
      header: t("mer.commerce.paymentMethod"),
      render: row => <PaymentMethodLabel method={row.method} />,
    },
    {
      key: "amountVnd",
      header: t("mer.commerce.txn.amount"),
      render: row => (
        <span className="fw-medium">{fmtVnd(row.amountVnd)}</span>
      ),
    },
    {
      key: "status",
      header: t("mer.commerce.status"),
      render: row => (
        <CommerceStatusBadge
          status={row.status}
          labelKeyPrefix="mer.commerce.txnStatus"
        />
      ),
    },
    {
      key: "reconciled",
      header: t("mer.commerce.txn.reconciled"),
      render: row =>
        row.reconciled
          ? t("mer.commerce.txn.reconciledYes")
          : t("mer.commerce.txn.reconciledNo"),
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
              onClick: () => setDetail(row),
            },
            {
              label: t("mer.commerce.txn.updateStatus"),
              icon: "ri-refresh-line",
              onClick: () => {
                setDetail(row);
                setAction("status");
              },
            },
            {
              label: row.reconciled
                ? t("mer.commerce.txn.unreconcile")
                : t("mer.commerce.txn.reconcile"),
              icon: "ri-file-list-3-line",
              onClick: () => {
                setDetail(row);
                setAction("reconcile");
              },
            },
          ]}
        />
      ),
    },
  ];

  const orderOptions = orders.map(order => ({
    value: order.id,
    label: `${order.code} — ${order.customer.name} — ${fmtVnd(order.totals.grandTotalVnd)}`,
  }));

  const actionFields = (): CrudField[] => {
    switch (action) {
      case "cod":
        return [
          {
            name: "orderId",
            label: t("mer.commerce.txn.orderSelect"),
            type: "select",
            required: true,
            options: orderOptions,
          },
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
            name: "orderId",
            label: t("mer.commerce.txn.orderSelect"),
            type: "select",
            required: true,
            options: orderOptions,
          },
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
      case "status":
        return [
          {
            name: "status",
            label: t("mer.commerce.status"),
            type: "select",
            required: true,
            options: TXN_STATUSES.map(option => ({
              value: option,
              label: t(`mer.commerce.txnStatus.${option}`),
            })),
          },
          { name: "providerRef", label: t("mer.commerce.txn.providerRef") },
        ];
      case "reconcile":
        return [
          {
            name: "reconciled",
            label: t("mer.commerce.txn.reconciledYes"),
            type: "checkbox",
          },
          {
            name: "note",
            label: t("mer.commerce.txn.reconcileNote"),
            type: "textarea",
          },
        ];
      default:
        return [];
    }
  };

  const runAction = async (values: CrudFormValues) => {
    const text = (key: string) =>
      typeof values[key] === "string" ? (values[key] as string) : "";
    switch (action) {
      case "cod":
        await recordCodCollection(
          orgId,
          text("orderId"),
          Number(values.amountVnd),
          text("note")
        );
        setSuccess(t("mer.commerce.txn.codCollected"));
        break;
      case "refund":
        await refundOrder(orgId, text("orderId"), {
          amountVnd: Number(values.amountVnd),
          method: text("method") as PaymentMethod,
          providerRef: text("providerRef") || undefined,
          note: text("note") || undefined,
        });
        setSuccess(t("mer.commerce.txn.refundedDone"));
        break;
      case "status":
        if (!detail) return;
        await updateTransactionStatus(
          orgId,
          detail.id,
          text("status") as TransactionStatus,
          text("providerRef")
        );
        setSuccess(t("mer.commerce.txn.statusUpdated"));
        break;
      case "reconcile":
        if (!detail) return;
        await reconcileTransaction(
          orgId,
          detail.id,
          values.reconciled === true,
          text("note")
        );
        setSuccess(t("mer.commerce.txn.reconciledDone"));
        break;
      default:
        return;
    }
    setAction(null);
    setDetail(null);
    await reload();
  };

  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-transactions"
      titleKey="mer.menu.section.commerce-transactions.transactions"
    >
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <CrudDataTable
        title={t("mer.commerce.txn.listTitle")}
        columns={columns}
        rows={rows}
        rowKey={row => row.id}
        loading={loading}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={t("mer.commerce.searchPlaceholder")}
        toolbar={
          <React.Fragment>
            <StatusFilter
              value={type}
              options={TXN_TYPES}
              labelKeyPrefix="mer.commerce.txnType"
              onChange={value => {
                setType(value);
                setPage(1);
              }}
            />
            <StatusFilter
              value={status}
              options={TXN_STATUSES}
              labelKeyPrefix="mer.commerce.txnStatus"
              onChange={value => {
                setStatus(value);
                setPage(1);
              }}
            />
            <Input
              type="select"
              className="form-select"
              style={{ width: 190 }}
              aria-label={t("mer.commerce.txn.reconciled")}
              value={reconciled}
              onChange={e => {
                setReconciled(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t("mer.commerce.txn.reconciled")}</option>
              <option value="true">{t("mer.commerce.txn.reconciledYes")}</option>
              <option value="false">{t("mer.commerce.txn.reconciledNo")}</option>
            </Input>
            <CommerceWriteButton
              permission={MANAGE}
              color="success"
              onClick={() => void openOrderAction("cod")}
            >
              {t("mer.commerce.txn.collectCod")}
            </CommerceWriteButton>
            <CommerceWriteButton
              permission={MANAGE}
              color="warning"
              onClick={() => void openOrderAction("refund")}
            >
              {t("mer.commerce.txn.refund")}
            </CommerceWriteButton>
            <ReloadButton onClick={() => void reload()} />
          </React.Fragment>
        }
        emptyTitle={t("mer.commerce.txn.empty")}
        onRowClick={row => setDetail(row)}
      />

      <EntityPage isOpen={detail !== null && action === null} title={<>{t("mer.commerce.txn.detailTitle")}
          {detail ? ` — ${detail.orderCode}` : ""}</>} mode="view" entityId={detail?.id} onClose={() => setDetail(null)}>
          {detail && (
            <React.Fragment>
              <RelatedActions
                actions={[
                  {
                    label: t("mer.shared.orders"),
                    href: `/modules/commerce-orders/orders?q=${encodeURIComponent(detail.orderCode)}`,
                    icon: "ri-shopping-bag-line",
                  },
                  { label: t("mer.shared.finance"), href: "/modules/finance-receivables/receivables", icon: "ri-money-dollar-circle-line" },
                ]}
              />
            <Row className="g-3">
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.txn.type")}
                </div>
                <div className="fw-medium">
                  {t(`mer.commerce.txnType.${detail.type}`)}
                </div>
              </Col>
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.txn.amount")}
                </div>
                <div className="fw-medium">{fmtVnd(detail.amountVnd)}</div>
              </Col>
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.paymentMethod")}
                </div>
                <div className="fw-medium">
                  <PaymentMethodLabel method={detail.method} />
                </div>
              </Col>
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.status")}
                </div>
                <CommerceStatusBadge
                  status={detail.status}
                  labelKeyPrefix="mer.commerce.txnStatus"
                />
              </Col>
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.txn.provider")}
                </div>
                <div className="fw-medium">{detail.provider ?? "—"}</div>
              </Col>
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.txn.providerRef")}
                </div>
                <div className="fw-medium">{detail.providerRef ?? "—"}</div>
              </Col>
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.txn.reconciled")}
                </div>
                <div className="fw-medium">
                  {detail.reconciled
                    ? `${t("mer.commerce.txn.reconciledYes")} · ${fmtTime(detail.reconciledAt)}`
                    : t("mer.commerce.txn.reconciledNo")}
                </div>
              </Col>
              <Col md={6}>
                <div className="text-muted fs-13">
                  {t("mer.commerce.createdAt")}
                </div>
                <div className="fw-medium">{fmtTime(detail.createdAt)}</div>
              </Col>
              {detail.note && (
                <Col md={12}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.note")}
                  </div>
                  <div>{detail.note}</div>
                </Col>
              )}
              {detail.reconcileNote && (
                <Col md={12}>
                  <div className="text-muted fs-13">
                    {t("mer.commerce.txn.reconcileNote")}
                  </div>
                  <div>{detail.reconcileNote}</div>
                </Col>
              )}
            </Row>
            </React.Fragment>
          )}
      </EntityPage>

      <CrudFormModal
        isOpen={action !== null}
        title={
          action === "cod"
            ? t("mer.commerce.txn.collectCod")
            : action === "refund"
              ? t("mer.commerce.txn.refund")
              : action === "status"
                ? t("mer.commerce.txn.updateStatus")
                : t("mer.commerce.txn.reconcile")
        }
        fields={actionFields()}
        initialValues={
          action === "status"
            ? {
                status: detail?.status ?? "pending",
                providerRef: detail?.providerRef ?? "",
              }
            : action === "reconcile"
              ? {
                  reconciled: detail ? !detail.reconciled : true,
                  note: detail?.reconcileNote ?? "",
                }
              : action === "refund"
                ? { method: "cod" }
                : {}
        }
        onClose={() => setAction(null)}
        onSubmit={runAction}
      />
    </CommercePage>
  );
}
