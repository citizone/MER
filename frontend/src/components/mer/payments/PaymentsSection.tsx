"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  CrudDataTable,
  CrudRowActions,
} from "@/components/mer/shared/CrudDataTable";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, useOrgId } from "@/components/mer/shared";
import { matchesSearch } from "@/lib/mer/text";
import {
  completePaymentRefund,
  paymentBanks,
  paymentsConnections,
  paymentsDashboard,
  paymentsOrgId,
  paymentsProviders,
  paymentsReconciliation,
  paymentsRefunds,
  paymentsSettings,
  paymentsTransactions,
  paymentsWebhookEvents,
  resolvePaymentReconciliation,
  runPaymentSimulator,
  updatePaymentsSettings,
  type PaymentTransaction,
  type PaymentsModule,
} from "@/lib/mer/payments";
import ConnectionsView from "./ConnectionsView";
import TransactionsView, { SessionsView } from "./TransactionsView";
import {
  CapabilityBadge,
  ConfirmModal,
  DetailRow,
  FETCH_SIZE,
  Field,
  FilterSelect,
  KpiCard,
  MODULE_TITLE_KEYS,
  PAGE_SIZE,
  PaymentResultPanel,
  PaymentStatusBadge,
  amountError,
  digitsOnly,
  fmtDate,
  fmtDateTime,
  fmtMoney,
  normalizeStatus,
  referenceError,
  useLoad,
  useLocale,
} from "./paymentsShared";

// Dedicated Velzon screens for the three payments modules
// (payment-gateways / wallet-payments / bank-qr-payments): dashboard
// KPI + 14-day chart, providers, connections, sessions, transactions,
// refunds, webhook events, reconciliation, banks, settings and the
// sandbox simulator. Real API data only; provider documentation links
// and raw webhook payloads are never rendered.

const SECTION_TITLE_KEYS: Record<string, string> = {
  dashboard: "mer.payments.sectionDashboard",
  providers: "mer.payments.sectionProviders",
  connections: "mer.payments.sectionConnections",
  transactions: "mer.payments.sectionTransactions",
  refunds: "mer.payments.sectionRefunds",
  "webhook-events": "mer.payments.sectionWebhookEvents",
  reconciliation: "mer.payments.sectionReconciliation",
  settings: "mer.payments.sectionSettings",
  simulator: "mer.payments.sectionSimulator",
  sessions: "mer.payments.sectionSessions",
  banks: "mer.payments.sectionBanks",
};

function numberOf(...values: unknown[]): number {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return 0;
}

function DashboardView({
  orgId,
  module,
}: {
  orgId: string;
  module: PaymentsModule;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { data, loading, error } = useLoad(
    async () => {
      const [dashboard, connections] = await Promise.all([
        paymentsDashboard(orgId, module),
        paymentsConnections(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
      ]);
      return { dashboard, connectionRows: connections.items };
    },
    [orgId, module]
  );
  const totals = data?.dashboard.totals ?? {};
  const days = useMemo(() => (data?.dashboard.byDay ?? []).slice(-14), [data]);
  const recent = data?.dashboard.recentTransactions ?? [];
  const connections = data?.connectionRows ?? [];

  const chart = useMemo(
    () => ({
      options: {
        chart: { type: "bar" as const, toolbar: { show: false } },
        plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
        dataLabels: { enabled: false },
        colors: ["#405189"],
        xaxis: {
          categories: days.map(day =>
            fmtDate(day.date ?? day.day ?? null, locale)
          ),
        },
        yaxis: {
          labels: {
            formatter: (value: number) =>
              Math.abs(value) >= 1_000_000
                ? `${(value / 1_000_000).toLocaleString(locale)} ${t("mer.payments.millionSuffix")}`
                : value.toLocaleString(locale),
          },
        },
        grid: { strokeDashArray: 3 },
      },
      series: [
        {
          name: t("mer.payments.paidAmount"),
          data: days.map(day => numberOf(day.paidAmount, day.amount)),
        },
      ],
    }),
    [days, locale, t]
  );

  const byProviderRows = useMemo(() => {
    const raw = data?.dashboard.byProvider;
    if (Array.isArray(raw)) {
      return raw.map((row: Record<string, unknown>) => ({
        provider: String(row.provider ?? row.code ?? ""),
        count: numberOf(row.count, row.transactions),
        amount: numberOf(row.paidAmount, row.amount),
      }));
    }
    if (raw && typeof raw === "object") {
      return Object.entries(raw as Record<string, unknown>).map(
        ([provider, value]) => ({
          provider,
          count:
            typeof value === "number"
              ? value
              : numberOf(
                  (value as Record<string, unknown>)?.count,
                  (value as Record<string, unknown>)?.transactions
                ),
          amount:
            typeof value === "object" && value
              ? numberOf(
                  (value as Record<string, unknown>).paidAmount,
                  (value as Record<string, unknown>).amount
                )
              : 0,
        })
      );
    }
    return [];
  }, [data]);

  return (
    <div>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <KpiCard
          label={t("mer.payments.paidAmount")}
          value={fmtMoney(numberOf(totals.paidAmount, totals.totalAmount), "VND", locale)}
          icon="ri-money-dollar-circle-line"
          loading={loading}
        />
        <KpiCard
          label={t("mer.payments.totalTransactions")}
          value={numberOf(totals.transactions, totals.totalTransactions).toLocaleString(locale)}
          icon="ri-exchange-line"
          loading={loading}
        />
        <KpiCard
          label={t("mer.payments.pendingTransactions")}
          value={numberOf(totals.pending, totals.pendingCount).toLocaleString(locale)}
          icon="ri-time-line"
          loading={loading}
        />
        <KpiCard
          label={t("mer.payments.failedTransactions")}
          value={numberOf(totals.failed, totals.failedCount).toLocaleString(locale)}
          icon="ri-error-warning-line"
          loading={loading}
        />
        <KpiCard
          label={t("mer.payments.refundedAmount")}
          value={fmtMoney(numberOf(totals.refundedAmount, totals.refunded), "VND", locale)}
          icon="ri-refund-2-line"
          loading={loading}
        />
        <KpiCard
          label={t("mer.payments.openReconciliation")}
          value={numberOf(
            totals.openReconciliation,
            totals.openReconciliationCount
          ).toLocaleString(locale)}
          icon="ri-scales-3-line"
          loading={loading}
        />
      </Row>
      <Row className="g-3">
        <Col xl={8}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.payments.last14Days")}</h5>
              {loading ? (
                <div className="text-center py-5">
                  <Spinner size="sm" />
                </div>
              ) : days.length === 0 ? (
                <p className="text-muted mb-0">{t("mer.payments.noChartData")}</p>
              ) : (
                <ReactApexChart
                  options={chart.options}
                  series={chart.series}
                  type="bar"
                  height={320}
                />
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.payments.providerHealth")}</h5>
              {connections.length === 0 && !loading ? (
                <p className="text-muted mb-0">{t("mer.payments.noConnections")}</p>
              ) : (
                connections.map(connection => (
                  <div
                    key={connection.id}
                    className="d-flex align-items-center gap-2 py-2 border-bottom"
                  >
                    <div className="flex-grow-1 overflow-hidden">
                      <div className="fw-medium text-truncate">
                        {connection.displayName}
                      </div>
                      <div className="text-muted fs-12">
                        {enumLabel(t, connection.provider)} · {enumLabel(t, String(connection.environment))}
                      </div>
                    </div>
                    <PaymentStatusBadge
                      status={connection.enabled ? connection.status : "disabled"}
                    />
                  </div>
                ))
              )}
              {byProviderRows.length > 0 && (
                <>
                  <h6 className="mt-4 mb-2">{t("mer.payments.byProvider")}</h6>
                  {byProviderRows.map(row => (
                    <div
                      key={row.provider}
                      className="d-flex justify-content-between py-1"
                    >
                      <span>{enumLabel(t, row.provider)}</span>
                      <span className="text-muted">
                        {row.count.toLocaleString(locale)} ·{" "}
                        {fmtMoney(row.amount, "VND", locale)}
                      </span>
                    </div>
                  ))}
                </>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
      <Card className="mt-3 mb-0">
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.payments.recentTransactions")}</h5>
          <div className="table-responsive">
            <Table className="align-middle table-nowrap mb-0" hover>
              <thead className="table-light text-muted">
                <tr>
                  <th>{t("mer.payments.reference")}</th>
                  <th>{t("mer.payments.provider")}</th>
                  <th>{t("mer.payments.amount")}</th>
                  <th>{t("mer.payments.status")}</th>
                  <th>{t("mer.payments.createdAt")}</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">
                      {loading ? t("mer.common.loadingData") : t("mer.payments.noTransactions")}
                    </td>
                  </tr>
                )}
                {recent.map((transaction: PaymentTransaction) => (
                  <tr key={transaction.id}>
                    <td className="fw-medium">{transaction.reference}</td>
                    <td>{enumLabel(t, transaction.provider)}</td>
                    <td>{fmtMoney(transaction.amount, transaction.currency, locale)}</td>
                    <td>
                      <PaymentStatusBadge status={transaction.status} />
                    </td>
                    <td>{fmtDateTime(transaction.createdAt, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function ProvidersView({
  orgId,
  module,
}: {
  orgId: string;
  module: PaymentsModule;
}) {
  const { t } = useTranslation();
  const { data, loading, error } = useLoad(
    async () => {
      const [providers, connections] = await Promise.all([
        paymentsProviders(orgId, module),
        paymentsConnections(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
      ]);
      return { providers, connections: connections.items };
    },
    [orgId, module]
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const providers = (data?.providers ?? []).filter(provider => {
    if (statusFilter && normalizeStatus(provider.status) !== statusFilter) return false;
    return matchesSearch(search, provider.name, provider.code, provider.category);
  });

  return (
    <div>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h5 className="card-title mb-0 flex-grow-1">
              {t("mer.payments.providersTitle")}
            </h5>
            <div className="search-box" style={{ width: "min(260px, 100%)" }}>
              <Input
                type="text"
                className="form-control search"
                placeholder={t("mer.payments.searchProviders")}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <i className="ri-search-line search-icon"></i>
            </div>
            <FilterSelect
              ariaLabel={t("mer.payments.status")}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "", label: t("mer.payments.allStatuses") },
                { value: "ready", label: t("mer.payments.statusReady") },
                {
                  value: "partner_required",
                  label: t("mer.payments.statusPartnerRequired"),
                },
              ]}
            />
          </div>
        </CardBody>
      </Card>
      {loading ? (
        <div className="text-center py-5">
          <Spinner size="sm" />
        </div>
      ) : providers.length === 0 ? (
        <Card>
          <CardBody className="text-center py-5">
            <i className="ri-inbox-line display-6 text-muted d-block mb-2"></i>
            <div className="fw-medium">{t("mer.payments.noProviders")}</div>
          </CardBody>
        </Card>
      ) : (
        <Row className="g-3">
          {providers.map(provider => {
            const own = (data?.connections ?? []).filter(
              connection => connection.provider === provider.code
            );
            return (
              <Col xl={4} md={6} key={provider.code}>
                <Card className="h-100 mb-0">
                  <CardBody>
                    <div className="d-flex align-items-start gap-2 mb-2">
                      <span className="avatar-title bg-primary-subtle text-primary rounded fs-4">
                        <i className="ri-secure-payment-line"></i>
                      </span>
                      <div className="flex-grow-1 overflow-hidden">
                        <h5 className="mb-0 text-truncate">{provider.name}</h5>
                        <span className="text-muted fs-12">
                          {provider.code} · {provider.category}
                        </span>
                      </div>
                      <PaymentStatusBadge status={provider.status} />
                    </div>
                    <div className="mb-2">
                      {provider.sandboxAvailable && (
                        <span className="badge bg-info-subtle text-info text-uppercase fs-11 me-1 mb-1">
                          {t("mer.payments.sandboxAvailable")}
                        </span>
                      )}
                      {(Array.isArray(provider.capabilities)
                        ? provider.capabilities
                        : Object.entries(provider.capabilities)
                            .filter(([, enabled]) => enabled)
                            .map(([capability]) => capability)
                      ).map(capability => (
                        <CapabilityBadge key={capability} capability={capability} />
                      ))}
                    </div>
                    <DetailRow label={t("mer.payments.connectionsCount")}>
                      {t("mer.payments.connectionsEnabledOf", {
                        enabled: own.filter(c => c.enabled).length,
                        total: own.length,
                      })}
                    </DetailRow>
                    <DetailRow label={t("mer.payments.credentialFields")}>
                      {provider.credentialFields.length > 0
                        ? provider.credentialFields.map(field => field.label).join(", ")
                        : "—"}
                    </DetailRow>
                  </CardBody>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}
    </div>
  );
}

function RefundsView({
  orgId,
  module,
}: {
  orgId: string;
  module: PaymentsModule;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const isCore = module === "payment-gateways";
  const { data, loading, error, reload } = useLoad(
    async () => {
      const [refunds, transactions] = await Promise.all([
        paymentsRefunds(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
        paymentsTransactions(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
      ]);
      return { refunds: refunds.items, transactions: transactions.items };
    },
    [orgId, module]
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const referenceOf = (transactionId: string) =>
    data?.transactions.find(tx => tx.id === transactionId)?.reference ?? "—";
  const filtered = (data?.refunds ?? []).filter(refund => {
    if (statusFilter && normalizeStatus(refund.status) !== statusFilter) return false;
    return matchesSearch(
      search,
      referenceOf(refund.transactionId),
      refund.reason,
      refund.status,
      refund.providerRefundId
    );
  });
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const completable = (status: string) =>
    normalizeStatus(status) === "pending";

  return (
    <div>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.payments.refundsTitle")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        rowKey={row => row.id}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={t("mer.payments.searchRefunds")}
        emptyTitle={t("mer.payments.noRefunds")}
        toolbar={
          <FilterSelect
            ariaLabel={t("mer.payments.status")}
            value={statusFilter}
            onChange={value => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[
              { value: "", label: t("mer.payments.allStatuses") },
              { value: "pending", label: t("mer.payments.statusPending") },
              { value: "succeeded", label: t("mer.payments.statusSucceeded") },
              { value: "failed", label: t("mer.payments.statusFailed") },
            ]}
          />
        }
        columns={[
          {
            key: "reference",
            header: t("mer.payments.reference"),
            render: row => (
              <div>
                <div className="fw-medium">{referenceOf(row.transactionId)}</div>
                {row.reason && <div className="text-muted fs-12">{row.reason}</div>}
              </div>
            ),
          },
          {
            key: "amount",
            header: t("mer.payments.amount"),
            render: row => fmtMoney(row.amount, "VND", locale),
          },
          {
            key: "status",
            header: t("mer.payments.status"),
            render: row => <PaymentStatusBadge status={row.status} />,
          },
          {
            key: "created",
            header: t("mer.payments.createdAt"),
            render: row => fmtDateTime(row.createdAt, locale),
          },
          {
            key: "updated",
            header: t("mer.payments.updatedAt"),
            render: row => fmtDateTime(row.updatedAt, locale),
          },
          {
            key: "actions",
            header: "",
            render: row =>
              isCore && completable(row.status) ? (
                <CrudRowActions
                  actions={[
                    {
                      label: t("mer.payments.completeRefund"),
                      icon: "ri-checkbox-circle-line",
                      color: "success" as const,
                      onClick: () => setConfirmId(row.id),
                    },
                  ]}
                />
              ) : null,
          },
        ]}
      />
      <ConfirmModal
        open={Boolean(confirmId)}
        title={t("mer.payments.completeRefundTitle")}
        message={t("mer.payments.completeRefundMessage")}
        confirmLabel={t("mer.payments.completeRefund")}
        color="success"
        busy={busy}
        onClose={() => setConfirmId(null)}
        onConfirm={() => {
          if (!confirmId) return;
          setBusy(true);
          completePaymentRefund(orgId, confirmId)
            .then(() => {
              notifySuccess(t("mer.payments.refundCompleted"));
              reload();
            })
            .catch((e: unknown) => notifyError(e, t("mer.payments.actionFailed")))
            .finally(() => {
              setBusy(false);
              setConfirmId(null);
            });
        }}
      />
    </div>
  );
}

function WebhookEventsView({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { data, loading, error } = useLoad(
    () => paymentsWebhookEvents(orgId, { page: 1, pageSize: FETCH_SIZE }),
    [orgId]
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [page, setPage] = useState(1);
  const events = data?.items ?? [];
  const providers = [...new Set(events.map(event => event.provider))];
  const filtered = events.filter(event => {
    if (statusFilter && normalizeStatus(event.status) !== statusFilter) return false;
    if (providerFilter && event.provider !== providerFilter) return false;
    return matchesSearch(
      search,
      event.provider,
      event.eventType,
      event.reference,
      event.detail,
      event.status
    );
  });
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return (
    <div>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.payments.webhookEventsTitle")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        rowKey={row => row.id}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={t("mer.payments.searchWebhookEvents")}
        emptyTitle={t("mer.payments.noWebhookEvents")}
        toolbar={
          <>
            <FilterSelect
              ariaLabel={t("mer.payments.provider")}
              value={providerFilter}
              onChange={value => {
                setProviderFilter(value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("mer.payments.allProviders") },
                ...providers.map(provider => ({ value: provider, label: provider })),
              ]}
            />
            <FilterSelect
              ariaLabel={t("mer.payments.status")}
              value={statusFilter}
              onChange={value => {
                setStatusFilter(value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("mer.payments.allStatuses") },
                { value: "processed", label: t("mer.payments.statusProcessed") },
                { value: "received", label: t("mer.payments.statusReceived") },
                { value: "duplicate", label: t("mer.payments.statusDuplicate") },
                { value: "rejected", label: t("mer.payments.statusRejected") },
                { value: "unmatched", label: t("mer.payments.statusUnmatched") },
                {
                  value: "amount_mismatch",
                  label: t("mer.payments.statusAmountMismatch"),
                },
              ]}
            />
          </>
        }
        columns={[
          {
            key: "event",
            header: t("mer.payments.eventType"),
            render: row => (
              <div>
                <div className="fw-medium">{row.eventType}</div>
                <div className="text-muted fs-12">{row.provider}</div>
              </div>
            ),
          },
          {
            key: "status",
            header: t("mer.payments.status"),
            render: row => <PaymentStatusBadge status={row.status} />,
          },
          {
            key: "reference",
            header: t("mer.payments.reference"),
            render: row => row.reference ?? "—",
          },
          {
            key: "amount",
            header: t("mer.payments.amount"),
            render: row =>
              row.amount === null || row.amount === undefined
                ? "—"
                : fmtMoney(row.amount, "VND", locale),
          },
          {
            key: "detail",
            header: t("mer.payments.detail"),
            render: row => row.detail ?? "—",
          },
          {
            key: "created",
            header: t("mer.payments.createdAt"),
            render: row => fmtDateTime(row.createdAt, locale),
          },
        ]}
      />
    </div>
  );
}

function ReconciliationView({
  orgId,
  module,
}: {
  orgId: string;
  module: "payment-gateways" | "bank-qr-payments";
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const isCore = module === "payment-gateways";
  const { data, loading, error, reload } = useLoad(
    async () => {
      const [reconciliation, transactions] = await Promise.all([
        paymentsReconciliation(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
        paymentsTransactions(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
      ]);
      return { items: reconciliation.items, transactions: transactions.items };
    },
    [orgId, module]
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [action, setAction] = useState<"resolved" | "ignored" | "match">("resolved");
  const [matchTransactionId, setMatchTransactionId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const items = data?.items ?? [];
  const filtered = items.filter(item => {
    if (statusFilter === "open" && normalizeStatus(item.status) !== "open") return false;
    if (
      statusFilter === "resolved" &&
      !["resolved", "ignored", "matched"].includes(normalizeStatus(item.status))
    )
      return false;
    return matchesSearch(
      search,
      item.provider,
      item.type,
      item.reference,
      item.detail,
      item.status
    );
  });
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      <ErrorNotice error={error} />
      {!isCore && (
        <Alert color="info" className="d-flex align-items-center gap-2">
          <i className="ri-information-line fs-18"></i>
          <span className="flex-grow-1">
            {t("mer.payments.reconciliationManagedInCore")}
          </span>
          <Link
            href="/modules/payment-gateways/reconciliation"
            className="btn btn-sm btn-primary"
          >
            {t("mer.payments.openCoreReconciliation")}
          </Link>
        </Alert>
      )}
      <CrudDataTable
        title={t("mer.payments.reconciliationTitle")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        rowKey={row => row.id}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={t("mer.payments.searchReconciliation")}
        emptyTitle={t("mer.payments.noReconciliation")}
        toolbar={
          <FilterSelect
            ariaLabel={t("mer.payments.status")}
            value={statusFilter}
            onChange={value => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[
              { value: "", label: t("mer.payments.allStatuses") },
              { value: "open", label: t("mer.payments.statusOpen") },
              { value: "resolved", label: t("mer.payments.statusResolved") },
            ]}
          />
        }
        columns={[
          {
            key: "item",
            header: t("mer.payments.reconciliationType"),
            render: row => (
              <div>
                <div className="fw-medium">
                  {t(
                    RECONCILIATION_TYPE_KEYS[normalizeStatus(row.type)] ??
                      "mer.payments.reconciliationType"
                  )}
                </div>
                <div className="text-muted fs-12">
                  {row.provider}
                  {row.reference ? ` · ${row.reference}` : ""}
                </div>
              </div>
            ),
          },
          {
            key: "amount",
            header: t("mer.payments.amount"),
            render: row => fmtMoney(row.amount, "VND", locale),
          },
          {
            key: "expected",
            header: t("mer.payments.expectedAmount"),
            render: row =>
              row.expectedAmount === null || row.expectedAmount === undefined
                ? "—"
                : fmtMoney(row.expectedAmount, "VND", locale),
          },
          {
            key: "difference",
            header: t("mer.payments.difference"),
            render: row =>
              row.expectedAmount === null || row.expectedAmount === undefined
                ? "—"
                : fmtMoney(row.amount - row.expectedAmount, "VND", locale),
          },
          {
            key: "status",
            header: t("mer.payments.status"),
            render: row => <PaymentStatusBadge status={row.status} />,
          },
          {
            key: "detail",
            header: t("mer.payments.detail"),
            render: row => row.detail ?? "—",
          },
          {
            key: "created",
            header: t("mer.payments.createdAt"),
            render: row => fmtDateTime(row.createdAt, locale),
          },
          {
            key: "actions",
            header: "",
            render: row =>
              isCore && normalizeStatus(row.status) === "open" ? (
                <CrudRowActions
                  actions={[
                    {
                      label: t("mer.payments.resolveReconciliation"),
                      icon: "ri-scales-3-line",
                      onClick: () => {
                        setTargetId(row.id);
                        setAction("resolved");
                        setMatchTransactionId("");
                        setNote("");
                      },
                    },
                  ]}
                />
              ) : null,
          },
        ]}
      />
      <Modal isOpen={Boolean(targetId)} toggle={() => setTargetId(null)} centered>
        <ModalHeader toggle={() => setTargetId(null)}>
          {t("mer.payments.resolveReconciliation")}
        </ModalHeader>
        <ModalBody>
          <Field label={t("mer.payments.resolutionAction")}>
            <Input
              type="select"
              className="form-select"
              value={action}
              onChange={e => setAction(e.target.value as typeof action)}
            >
              <option value="resolved">{t("mer.payments.actionResolve")}</option>
              <option value="match">{t("mer.payments.actionMatch")}</option>
              <option value="ignored">{t("mer.payments.actionIgnore")}</option>
            </Input>
          </Field>
          {action === "match" && (
            <Field
              label={t("mer.payments.matchTransaction")}
              error={
                matchTransactionId
                  ? null
                  : t("mer.payments.errorMatchTransactionRequired")
              }
            >
              <Input
                type="select"
                className="form-select"
                value={matchTransactionId}
                invalid={!matchTransactionId}
                onChange={e => setMatchTransactionId(e.target.value)}
              >
                <option value="">{t("mer.payments.selectTransaction")}</option>
                {(data?.transactions ?? [])
                  .filter(
                    tx =>
                      !["paid", "refunded", "partially_refunded"].includes(
                        normalizeStatus(tx.status)
                      )
                  )
                  .map(tx => (
                    <option key={tx.id} value={tx.id}>
                      {tx.reference} · {fmtMoney(tx.amount, tx.currency, locale)}
                    </option>
                  ))}
              </Input>
            </Field>
          )}
          <Field label={t("mer.payments.resolutionNote")}>
            <Input
              type="textarea"
              rows={3}
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </Field>
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={() => setTargetId(null)} disabled={busy}>
            {t("mer.common.cancel")}
          </Button>
          <Button
            color="primary"
            disabled={busy || !targetId || (action === "match" && !matchTransactionId)}
            onClick={() => {
              if (!targetId) return;
              setBusy(true);
              resolvePaymentReconciliation(orgId, targetId, {
                action,
                note: note.trim() || undefined,
                transactionId:
                  action === "match" ? matchTransactionId : undefined,
              })
                .then(() => {
                  notifySuccess(t("mer.payments.reconciliationResolved"));
                  reload();
                })
                .catch((e: unknown) =>
                  notifyError(e, t("mer.payments.actionFailed"))
                )
                .finally(() => {
                  setBusy(false);
                  setTargetId(null);
                });
            }}
          >
            {busy && <Spinner size="sm" className="me-2" />}
            {t("mer.payments.resolveReconciliation")}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

const RECONCILIATION_TYPE_KEYS: Record<string, string> = {
  unmatched: "mer.payments.reconciliationTypeUnmatched",
  amount_mismatch: "mer.payments.reconciliationTypeAmountMismatch",
  late_payment: "mer.payments.reconciliationTypeLatePayment",
  manual_review: "mer.payments.reconciliationTypeManualReview",
};

function BanksView({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const { data, loading, error } = useLoad(() => paymentBanks(orgId), [orgId]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const filtered = (data ?? []).filter(bank =>
    matchesSearch(search, bank.name, bank.shortName, bank.code, bank.bin)
  );
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return (
    <div>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.payments.banksTitle")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        rowKey={row => row.bin}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={t("mer.payments.searchBanks")}
        emptyTitle={t("mer.payments.noBanks")}
        columns={[
          {
            key: "name",
            header: t("mer.payments.bankName"),
            render: row => (
              <div>
                <div className="fw-medium">{row.name}</div>
                <div className="text-muted fs-12">{row.shortName}</div>
              </div>
            ),
          },
          { key: "code", header: t("mer.payments.bankCode"), render: row => row.code },
          { key: "bin", header: t("mer.payments.bankBin"), render: row => row.bin },
        ]}
      />
    </div>
  );
}

function SettingsView({
  orgId,
  module,
}: {
  orgId: string;
  module: PaymentsModule;
}) {
  const { t } = useTranslation();
  const isCore = module === "payment-gateways";
  const { data, loading, error, reload } = useLoad(
    () => paymentsSettings(orgId, module),
    [orgId, module]
  );
  const [simulatorEnabled, setSimulatorEnabled] = useState<boolean | null>(null);
  const [autoExpire, setAutoExpire] = useState<string | null>(null);
  const [manualReview, setManualReview] = useState<boolean | null>(null);
  const [defaultEnvironment, setDefaultEnvironment] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const simulator = simulatorEnabled ?? data?.simulatorEnabled ?? false;
  const expire = autoExpire ?? String(data?.autoExpireMinutes ?? "");
  const review = manualReview ?? data?.requireManualReviewOnMismatch ?? false;
  const environment = defaultEnvironment ?? String(data?.defaultEnvironment ?? "sandbox");
  const expireError =
    expire === ""
      ? t("mer.payments.errorAutoExpireRequired")
      : Number(expire) < 1 || Number(expire) > 1440
        ? t("mer.payments.errorAutoExpireRange")
        : null;

  const save = async () => {
    if (expireError) return;
    setBusy(true);
    try {
      await updatePaymentsSettings(orgId, {
        simulatorEnabled: simulator,
        autoExpireMinutes: Number(expire),
        requireManualReviewOnMismatch: review,
        defaultEnvironment: environment as "sandbox" | "production",
      });
      notifySuccess(t("mer.payments.settingsSaved"));
      reload();
    } catch (e) {
      notifyError(e, t("mer.payments.settingsSaveFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={7}>
          <Card className="mb-0">
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.payments.settingsTitle")}</h5>
              {loading ? (
                <Spinner size="sm" />
              ) : !isCore ? (
                <div>
                  <Alert color="info" className="d-flex align-items-center gap-2">
                    <i className="ri-information-line fs-18"></i>
                    <span className="flex-grow-1">
                      {t("mer.payments.settingsManagedInCore")}
                    </span>
                    <Link
                      href="/modules/payment-gateways/settings"
                      className="btn btn-sm btn-primary"
                    >
                      {t("mer.payments.openCoreSettings")}
                    </Link>
                  </Alert>
                  <DetailRow label={t("mer.payments.simulatorEnabled")}>
                    {simulator ? t("mer.common.yes") : t("mer.common.no")}
                  </DetailRow>
                  <DetailRow label={t("mer.payments.autoExpireMinutes")}>
                    {expire}
                  </DetailRow>
                  <DetailRow label={t("mer.payments.requireManualReview")}>
                    {review ? t("mer.common.yes") : t("mer.common.no")}
                  </DetailRow>
                  <DetailRow label={t("mer.payments.defaultEnvironment")}>
                    <PaymentStatusBadge status={environment} />
                  </DetailRow>
                </div>
              ) : (
                <div>
                  <div className="form-check form-switch form-switch-lg mb-3">
                    <Input
                      type="checkbox"
                      className="form-check-input"
                      id="payments-simulator-enabled"
                      checked={simulator}
                      onChange={e => setSimulatorEnabled(e.target.checked)}
                    />
                    <label
                      className="form-check-label"
                      htmlFor="payments-simulator-enabled"
                    >
                      {t("mer.payments.simulatorEnabled")}
                    </label>
                    <div className="form-text">{t("mer.payments.simulatorEnabledHint")}</div>
                  </div>
                  <div className="form-check form-switch form-switch-lg mb-3">
                    <Input
                      type="checkbox"
                      className="form-check-input"
                      id="payments-manual-review"
                      checked={review}
                      onChange={e => setManualReview(e.target.checked)}
                    />
                    <label
                      className="form-check-label"
                      htmlFor="payments-manual-review"
                    >
                      {t("mer.payments.requireManualReview")}
                    </label>
                    <div className="form-text">{t("mer.payments.requireManualReviewHint")}</div>
                  </div>
                  <Row>
                    <Col md={6}>
                      <Field
                        label={t("mer.payments.autoExpireMinutes")}
                        error={expire ? expireError : null}
                        hint={t("mer.payments.autoExpireHint")}
                      >
                        <Input
                          type="text"
                          inputMode="numeric"
                          value={expire}
                          invalid={Boolean(expire && expireError)}
                          onChange={e => setAutoExpire(digitsOnly(e.target.value))}
                        />
                      </Field>
                    </Col>
                    <Col md={6}>
                      <Field label={t("mer.payments.defaultEnvironment")}>
                        <Input
                          type="select"
                          className="form-select"
                          value={environment}
                          onChange={e => setDefaultEnvironment(e.target.value)}
                        >
                          <option value="sandbox">
                            {t("mer.payments.environmentSandbox")}
                          </option>
                          <option value="production">
                            {t("mer.payments.environmentProduction")}
                          </option>
                        </Input>
                      </Field>
                    </Col>
                  </Row>
                  <Button
                    color="primary"
                    onClick={() => void save()}
                    disabled={busy || Boolean(expireError)}
                  >
                    {busy && <Spinner size="sm" className="me-2" />}
                    {t("mer.common.save")}
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

const SIMULATOR_SCENARIOS = [
  { value: "paid", key: "mer.payments.scenarioPaid" },
  { value: "failed", key: "mer.payments.scenarioFailed" },
  { value: "pending", key: "mer.payments.scenarioPending" },
  { value: "expired", key: "mer.payments.scenarioExpired" },
  { value: "cancelled", key: "mer.payments.scenarioCancelled" },
  { value: "refund-pending", key: "mer.payments.scenarioRefundPending" },
  { value: "refund-partial", key: "mer.payments.scenarioRefundPartial" },
  { value: "refund-full", key: "mer.payments.scenarioRefundFull" },
  { value: "duplicate-webhook", key: "mer.payments.scenarioDuplicateWebhook" },
  { value: "forged-webhook", key: "mer.payments.scenarioForgedWebhook" },
  { value: "unmatched", key: "mer.payments.scenarioUnmatched" },
  { value: "amount-mismatch", key: "mer.payments.scenarioAmountMismatch" },
] as const;

function SimulatorView({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const { data, loading, error } = useLoad(
    async () => {
      const [settings, connections] = await Promise.all([
        paymentsSettings(orgId, "payment-gateways"),
        paymentsConnections(orgId, "payment-gateways", {
          page: 1,
          pageSize: FETCH_SIZE,
        }),
      ]);
      return { settings, connections: connections.items };
    },
    [orgId]
  );
  const sandboxConnections = (data?.connections ?? []).filter(
    connection =>
      String(connection.environment) === "sandbox" && connection.enabled
  );
  const [connectionId, setConnectionId] = useState("");
  const [scenario, setScenario] = useState<string>("paid");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaymentTransaction | null>(null);
  const effectiveConnectionId = connectionId || sandboxConnections[0]?.id || "";
  const errors = {
    amount: amountError(amount, 1000, {
      required: t("mer.payments.errorAmountRequired"),
      tooSmall: t("mer.payments.errorAmountMin"),
    }),
    reference: referenceError(reference, t("mer.payments.errorReference")),
  };
  const valid =
    Boolean(effectiveConnectionId) &&
    Object.values(errors).every(value => !value);

  return (
    <div>
      <ErrorNotice error={error} />
      <Alert color="warning" className="d-flex align-items-center gap-2">
        <i className="ri-flask-line fs-18"></i>
        <span>{t("mer.payments.simulatorWarning")}</span>
      </Alert>
      <Card className="mb-0">
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.payments.simulatorTitle")}</h5>
          {loading ? (
            <Spinner size="sm" />
          ) : !data?.settings.simulatorEnabled ? (
            <div className="text-center py-4">
              <i className="ri-flask-line display-6 text-muted d-block mb-2"></i>
              <div className="fw-medium">{t("mer.payments.simulatorDisabled")}</div>
              <p className="text-muted">{t("mer.payments.simulatorDisabledHint")}</p>
              <Link href="/modules/payment-gateways/settings" className="btn btn-primary btn-sm">
                {t("mer.payments.openCoreSettings")}
              </Link>
            </div>
          ) : sandboxConnections.length === 0 ? (
            <div className="text-center py-4">
              <i className="ri-plug-line display-6 text-muted d-block mb-2"></i>
              <div className="fw-medium">{t("mer.payments.noSandboxConnection")}</div>
              <p className="text-muted">{t("mer.payments.noSandboxConnectionHint")}</p>
              <Link href="/modules/payment-gateways/connections" className="btn btn-primary btn-sm">
                {t("mer.payments.openCoreConnections")}
              </Link>
            </div>
          ) : (
            <div>
              <Row>
                <Col md={6}>
                  <Field label={t("mer.payments.connection")}>
                    <Input
                      type="select"
                      className="form-select"
                      value={effectiveConnectionId}
                      onChange={e => setConnectionId(e.target.value)}
                    >
                      {sandboxConnections.map(connection => (
                        <option key={connection.id} value={connection.id}>
                          {connection.displayName} ({connection.provider})
                        </option>
                      ))}
                    </Input>
                  </Field>
                </Col>
                <Col md={6}>
                  <Field label={t("mer.payments.scenario")}>
                    <Input
                      type="select"
                      className="form-select"
                      value={scenario}
                      onChange={e => setScenario(e.target.value)}
                    >
                      {SIMULATOR_SCENARIOS.map(option => (
                        <option key={option.value} value={option.value}>
                          {t(option.key)}
                        </option>
                      ))}
                    </Input>
                  </Field>
                </Col>
                <Col md={6}>
                  <Field
                    label={t("mer.payments.amount")}
                    error={amount ? errors.amount : null}
                    hint={t("mer.payments.amountHint")}
                  >
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={amount}
                      placeholder="100000"
                      invalid={Boolean(amount && errors.amount)}
                      onChange={e => setAmount(digitsOnly(e.target.value))}
                    />
                  </Field>
                </Col>
                <Col md={6}>
                  <Field label={t("mer.payments.reference")} error={errors.reference}>
                    <Input
                      type="text"
                      value={reference}
                      placeholder={t("mer.payments.referencePlaceholder")}
                      invalid={Boolean(errors.reference)}
                      onChange={e => setReference(e.target.value)}
                    />
                  </Field>
                </Col>
              </Row>
              <Button
                color="primary"
                disabled={!valid || busy}
                onClick={() => {
                  setBusy(true);
                  runPaymentSimulator(orgId, {
                    connectionId: effectiveConnectionId,
                    scenario,
                    amount: Number(amount),
                    reference: reference.trim() || undefined,
                  })
                    .then(transaction => {
                      setResult(transaction);
                      notifySuccess(t("mer.payments.simulatorDone"));
                    })
                    .catch((e: unknown) =>
                      notifyError(e, t("mer.payments.simulatorFailed"))
                    )
                    .finally(() => setBusy(false));
                }}
              >
                {busy && <Spinner size="sm" className="me-2" />}
                <i className="ri-play-line align-bottom me-1"></i>
                {t("mer.payments.runSimulator")}
              </Button>
              {result && (
                <div className="mt-4">
                  <h6 className="mb-3">{t("mer.payments.paymentResult")}</h6>
                  <PaymentResultPanel transaction={result} />
                </div>
              )}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

export default function PaymentsSection({
  module,
  section,
}: {
  module: PaymentsModule;
  section: string;
}) {
  const { t } = useTranslation();
  const orgId = useOrgId(paymentsOrgId);

  let body: React.ReactNode = null;
  if (section === "dashboard") {
    body = <DashboardView orgId={orgId} module={module} />;
  } else if (section === "providers") {
    body = <ProvidersView orgId={orgId} module={module} />;
  } else if (section === "connections") {
    body = <ConnectionsView orgId={orgId} module={module} />;
  } else if (section === "sessions") {
    body = <SessionsView orgId={orgId} module={module} />;
  } else if (section === "transactions") {
    body = <TransactionsView orgId={orgId} module={module} />;
  } else if (section === "refunds") {
    body = <RefundsView orgId={orgId} module={module} />;
  } else if (section === "webhook-events") {
    body = <WebhookEventsView orgId={orgId} />;
  } else if (section === "reconciliation") {
    body = (
      <ReconciliationView
        orgId={orgId}
        module={module === "bank-qr-payments" ? "bank-qr-payments" : "payment-gateways"}
      />
    );
  } else if (section === "banks") {
    body = <BanksView orgId={orgId} />;
  } else if (section === "settings") {
    body = <SettingsView orgId={orgId} module={module} />;
  } else if (section === "simulator") {
    body = <SimulatorView orgId={orgId} />;
  }

  return (
    <React.Fragment>
      <BreadCrumb
        title={t(SECTION_TITLE_KEYS[section] ?? "mer.payments.sectionDashboard")}
        pageTitle={t(MODULE_TITLE_KEYS[module])}
      />
      <CrudToastContainer />
      {body}
    </React.Fragment>
  );
}
