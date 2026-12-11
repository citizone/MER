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
} from "reactstrap";
import { useTranslation } from "react-i18next";
import {
  CrudDataTable,
  CrudRowActions,
} from "@/components/mer/shared/CrudDataTable";
import {
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { ErrorNotice } from "@/components/mer/shared";
import { matchesSearch } from "@/lib/mer/text";
import {
  cancelPaymentTransaction,
  createPaymentSession,
  paymentTransaction,
  paymentsConnections,
  paymentsProviders,
  paymentsTransactions,
  queryPaymentTransaction,
  refundPaymentTransaction,
  type PaymentConnection,
  type PaymentTransaction,
  type PaymentsModule,
} from "@/lib/mer/payments";
import {
  ConfirmModal,
  DetailRow,
  FETCH_SIZE,
  Field,
  FilterSelect,
  PAGE_SIZE,
  PaymentResultPanel,
  PaymentStatusBadge,
  amountError,
  digitsOnly,
  fmtDateTime,
  fmtMoney,
  normalizeStatus,
  referenceError,
  useLoad,
  useLocale,
} from "./paymentsShared";

// Payment creation (core transactions / wallet-bank sessions), the
// transaction list with detail panel, and query/cancel/refund actions.
// A created payment is only ever shown with its checkout/QR/deeplink
// payload — the admin never marks it paid.

const CHANNELS = ["checkout", "pos", "order", "invoice", "manual"] as const;
const CHANNEL_KEYS: Record<string, string> = {
  checkout: "mer.payments.channelCheckout",
  pos: "mer.payments.channelPos",
  order: "mer.payments.channelOrder",
  invoice: "mer.payments.channelInvoice",
  manual: "mer.payments.channelManual",
};

function methodOptions(module: PaymentsModule): { value: string; key: string }[] {
  if (module === "wallet-payments") {
    return [
      { value: "wallet", key: "mer.payments.methodWallet" },
      { value: "qr", key: "mer.payments.methodQr" },
      { value: "deeplink", key: "mer.payments.methodDeeplink" },
    ];
  }
  if (module === "bank-qr-payments") {
    return [
      { value: "vietqr", key: "mer.payments.methodVietQr" },
      { value: "bank-transfer", key: "mer.payments.methodBankTransfer" },
    ];
  }
  return [
    { value: "card", key: "mer.payments.methodCard" },
    { value: "qr", key: "mer.payments.methodQr" },
    { value: "wallet", key: "mer.payments.methodWallet" },
    { value: "bank-transfer", key: "mer.payments.methodBankTransfer" },
  ];
}

export function CreatePaymentForm({
  orgId,
  module,
  connections,
  onCreated,
}: {
  orgId: string;
  module: PaymentsModule;
  connections: PaymentConnection[];
  onCreated?: (transaction: PaymentTransaction) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const enabled = connections.filter(
    connection => connection.enabled && connection.status === "ready"
  );
  const methods = methodOptions(module);
  const [connectionId, setConnectionId] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [orderId, setOrderId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [channel, setChannel] = useState<string>("checkout");
  const [method, setMethod] = useState(methods[0]?.value ?? "");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaymentTransaction | null>(null);

  const effectiveConnectionId = connectionId || enabled[0]?.id || "";
  const errors = {
    connection: effectiveConnectionId
      ? null
      : t("mer.payments.errorConnectionRequired"),
    amount: amountError(amount, 1000, {
      required: t("mer.payments.errorAmountRequired"),
      tooSmall: t("mer.payments.errorAmountMin"),
    }),
    reference: referenceError(reference, t("mer.payments.errorReference")),
  };
  const valid = Object.values(errors).every(value => !value);

  if (enabled.length === 0) {
    return (
      <Alert color="warning" className="d-flex align-items-center gap-2 mb-0">
        <i className="ri-alert-line fs-18"></i>
        <span className="flex-grow-1">{t("mer.payments.noEnabledConnection")}</span>
        <Link href="/modules/payment-gateways/connections" className="btn btn-sm btn-primary">
          {t("mer.payments.openCoreConnections")}
        </Link>
      </Alert>
    );
  }

  const submit = async () => {
    if (!valid) return;
    setBusy(true);
    try {
      const transaction = await createPaymentSession(orgId, module, {
        connectionId: effectiveConnectionId,
        amount: Number(amount),
        reference: reference.trim() || undefined,
        description: description.trim() || undefined,
        orderId: orderId.trim() || undefined,
        invoiceId: invoiceId.trim() || undefined,
        customerId: customerId.trim() || undefined,
        channel,
        method: method || undefined,
        currency: "VND",
      });
      setResult(transaction);
      notifySuccess(t("mer.payments.paymentCreated"));
      onCreated?.(transaction);
    } catch (e) {
      notifyError(e, t("mer.payments.paymentCreateFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Row>
        <Col md={6}>
          <Field label={t("mer.payments.connection")} error={errors.connection}>
            <Input
              type="select"
              className="form-select"
              value={effectiveConnectionId}
              onChange={e => setConnectionId(e.target.value)}
            >
              {enabled.map(connection => (
                <option key={connection.id} value={connection.id}>
                  {connection.displayName} ({connection.provider} ·{" "}
                  {String(connection.environment)})
                </option>
              ))}
            </Input>
          </Field>
        </Col>
        <Col md={6}>
          <Field
            label={t("mer.payments.amount")}
            error={amount ? errors.amount : null}
            hint={
              amount
                ? fmtMoney(Number(amount), "VND", locale)
                : t("mer.payments.amountHint")
            }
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
        <Col md={6}>
          <Field label={t("mer.payments.description")}>
            <Input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </Field>
        </Col>
        <Col md={4}>
          <Field label={t("mer.payments.channel")}>
            <Input
              type="select"
              className="form-select"
              value={channel}
              onChange={e => setChannel(e.target.value)}
            >
              {CHANNELS.map(value => (
                <option key={value} value={value}>
                  {t(CHANNEL_KEYS[value] ?? value)}
                </option>
              ))}
            </Input>
          </Field>
        </Col>
        <Col md={4}>
          <Field label={t("mer.payments.method")}>
            <Input
              type="select"
              className="form-select"
              value={method}
              onChange={e => setMethod(e.target.value)}
            >
              {methods.map(option => (
                <option key={option.value} value={option.value}>
                  {t(option.key)}
                </option>
              ))}
            </Input>
          </Field>
        </Col>
        <Col md={4}>
          <Field label={t("mer.payments.orderReference")}>
            <Input
              type="text"
              value={orderId}
              onChange={e => setOrderId(e.target.value)}
            />
          </Field>
        </Col>
        <Col md={6}>
          <Field label={t("mer.payments.invoiceReference")}>
            <Input
              type="text"
              value={invoiceId}
              onChange={e => setInvoiceId(e.target.value)}
            />
          </Field>
        </Col>
        <Col md={6}>
          <Field label={t("mer.payments.customerReference")}>
            <Input
              type="text"
              value={customerId}
              onChange={e => setCustomerId(e.target.value)}
            />
          </Field>
        </Col>
      </Row>
      <Button color="primary" onClick={() => void submit()} disabled={!valid || busy}>
        {busy && <Spinner size="sm" className="me-2" />}
        <i className="ri-secure-payment-line align-bottom me-1"></i>
        {t("mer.payments.createPayment")}
      </Button>
      {result && (
        <div className="mt-4">
          <h6 className="mb-3">{t("mer.payments.paymentResult")}</h6>
          <PaymentResultPanel transaction={result} />
        </div>
      )}
    </div>
  );
}

export function SessionsView({
  orgId,
  module,
}: {
  orgId: string;
  module: PaymentsModule;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { data, loading, error, reload } = useLoad(
    async () => {
      const [connections, transactions] = await Promise.all([
        paymentsConnections(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
        paymentsTransactions(orgId, module, { page: 1, pageSize: PAGE_SIZE }),
      ]);
      return { connections: connections.items, recent: transactions.items };
    },
    [orgId, module]
  );
  return (
    <div>
      <ErrorNotice error={error} />
      <Row className="g-3">
        <Col xl={7}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.payments.createSession")}</h5>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <CreatePaymentForm
                  orgId={orgId}
                  module={module}
                  connections={data?.connections ?? []}
                  onCreated={() => reload()}
                />
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card className="h-100 mb-0">
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.payments.recentSessions")}</h5>
              {(data?.recent ?? []).length === 0 && !loading ? (
                <p className="text-muted mb-0">{t("mer.payments.noTransactions")}</p>
              ) : (
                (data?.recent ?? []).map(transaction => (
                  <div
                    key={transaction.id}
                    className="d-flex align-items-center gap-2 py-2 border-bottom"
                  >
                    <div className="flex-grow-1 overflow-hidden">
                      <div className="fw-medium text-truncate">
                        {transaction.reference}
                      </div>
                      <div className="text-muted fs-12">
                        {transaction.provider} ·{" "}
                        {fmtDateTime(transaction.createdAt, locale)}
                      </div>
                    </div>
                    <span className="fw-medium">
                      {fmtMoney(transaction.amount, transaction.currency, locale)}
                    </span>
                    <PaymentStatusBadge status={transaction.status} />
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

const TRANSACTION_STATUSES = [
  "pending",
  "paid",
  "failed",
  "cancelled",
  "expired",
  "refunded",
  "partially_refunded",
] as const;
const STATUS_FILTER_KEYS: Record<string, string> = {
  pending: "mer.payments.statusPending",
  paid: "mer.payments.statusPaid",
  failed: "mer.payments.statusFailed",
  cancelled: "mer.payments.statusCancelled",
  expired: "mer.payments.statusExpired",
  refunded: "mer.payments.statusRefunded",
  partially_refunded: "mer.payments.statusPartiallyRefunded",
};

export default function TransactionsView({
  orgId,
  module,
}: {
  orgId: string;
  module: PaymentsModule;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { data, loading, error, reload } = useLoad(
    async () => {
      const [providers, connections, transactions] = await Promise.all([
        paymentsProviders(orgId, module),
        paymentsConnections(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
        paymentsTransactions(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
      ]);
      return {
        providers,
        connections: connections.items,
        transactions: transactions.items,
      };
    },
    [orgId, module]
  );
  const providers = useMemo(() => data?.providers ?? [], [data]);
  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const providerName = (code: string) =>
    providers.find(provider => provider.code === code)?.name ?? code;

  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [amountMin, setAmountMin] = useState("");
  const [amountMax, setAmountMax] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<PaymentTransaction | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<PaymentTransaction | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    run: () => Promise<void>;
  } | null>(null);

  const filtered = useMemo(
    () =>
      transactions.filter(transaction => {
        if (providerFilter && transaction.provider !== providerFilter) return false;
        if (
          statusFilter &&
          normalizeStatus(transaction.status) !== statusFilter
        )
          return false;
        const created = new Date(transaction.createdAt).getTime();
        if (dateFrom && created < new Date(`${dateFrom}T00:00:00`).getTime())
          return false;
        if (dateTo && created > new Date(`${dateTo}T23:59:59`).getTime())
          return false;
        if (amountMin && transaction.amount < Number(amountMin)) return false;
        if (amountMax && transaction.amount > Number(amountMax)) return false;
        return matchesSearch(
          search,
          transaction.reference,
          transaction.provider,
          providerName(transaction.provider),
          transaction.description,
          transaction.orderId,
          transaction.invoiceId,
          transaction.status
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions, search, providerFilter, statusFilter, dateFrom, dateTo, amountMin, amountMax, providers]
  );
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isPending = (transaction: PaymentTransaction) =>
    ["pending", "processing"].includes(normalizeStatus(transaction.status));
  const selectedRows = transactions.filter(row => selected.has(row.id));

  const toggleSelected = (id: string) =>
    setSelected(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const openDetail = async (transaction: PaymentTransaction) => {
    setDetail(transaction);
    try {
      setDetail(await paymentTransaction(orgId, module, transaction.id));
    } catch {
      // Keep the list row; it already carries the full shape.
    }
  };

  const runOne = async (
    action: () => Promise<unknown>,
    success: string
  ): Promise<boolean> => {
    setBusy(true);
    try {
      await action();
      notifySuccess(success);
      reload();
      return true;
    } catch (e) {
      notifyError(e, t("mer.payments.actionFailed"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const bulk = async (kind: "query" | "cancel") => {
    const targets =
      kind === "cancel" ? selectedRows.filter(isPending) : selectedRows;
    if (targets.length === 0) return;
    setBusy(true);
    let succeeded = 0;
    for (const target of targets) {
      try {
        if (kind === "query") {
          await queryPaymentTransaction(orgId, module, target.id);
        } else {
          await cancelPaymentTransaction(orgId, module, target.id);
        }
        succeeded += 1;
      } catch {
        // Counted below; one failure must not stop the batch.
      }
    }
    setBusy(false);
    setSelected(new Set());
    notifySuccess(
      t("mer.payments.bulkDone", { succeeded, total: targets.length })
    );
    reload();
  };

  const refundError = refundTarget
    ? amountError(refundAmount, 1, {
        required: t("mer.payments.errorAmountRequired"),
        tooSmall: t("mer.payments.errorRefundAmount"),
      }) ??
      (Number(refundAmount) > refundTarget.refundableAmount
        ? t("mer.payments.errorRefundExceeds", {
            amount: fmtMoney(
              refundTarget.refundableAmount,
              refundTarget.currency,
              locale
            ),
          })
        : null)
    : null;

  const resetPage = () => setPage(1);

  return (
    <div>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.payments.transactionsTitle")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        rowKey={row => row.id}
        onRowClick={row => void openDetail(row)}
        selectedKey={detail?.id ?? null}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          resetPage();
        }}
        searchPlaceholder={t("mer.payments.searchTransactions")}
        onAdd={module === "payment-gateways" ? () => setCreateOpen(true) : undefined}
        addLabel={t("mer.payments.createPayment")}
        emptyTitle={t("mer.payments.noTransactions")}
        emptyHint={t("mer.payments.noTransactionsHint")}
        toolbar={
          <>
            <FilterSelect
              ariaLabel={t("mer.payments.provider")}
              value={providerFilter}
              onChange={value => {
                setProviderFilter(value);
                resetPage();
              }}
              options={[
                { value: "", label: t("mer.payments.allProviders") },
                ...providers.map(provider => ({
                  value: provider.code,
                  label: provider.name,
                })),
              ]}
            />
            <FilterSelect
              ariaLabel={t("mer.payments.status")}
              value={statusFilter}
              onChange={value => {
                setStatusFilter(value);
                resetPage();
              }}
              options={[
                { value: "", label: t("mer.payments.allStatuses") },
                ...TRANSACTION_STATUSES.map(status => ({
                  value: status,
                  label: t(STATUS_FILTER_KEYS[status] ?? status),
                })),
              ]}
            />
            <Input
              type="date"
              style={{ width: 160 }}
              value={dateFrom}
              aria-label={t("mer.payments.dateFrom")}
              onChange={e => {
                setDateFrom(e.target.value);
                resetPage();
              }}
            />
            <Input
              type="date"
              style={{ width: 160 }}
              value={dateTo}
              aria-label={t("mer.payments.dateTo")}
              onChange={e => {
                setDateTo(e.target.value);
                resetPage();
              }}
            />
            <Input
              type="text"
              inputMode="numeric"
              style={{ width: 130 }}
              value={amountMin}
              placeholder={t("mer.payments.amountFrom")}
              aria-label={t("mer.payments.amountFrom")}
              onChange={e => {
                setAmountMin(digitsOnly(e.target.value));
                resetPage();
              }}
            />
            <Input
              type="text"
              inputMode="numeric"
              style={{ width: 130 }}
              value={amountMax}
              placeholder={t("mer.payments.amountTo")}
              aria-label={t("mer.payments.amountTo")}
              onChange={e => {
                setAmountMax(digitsOnly(e.target.value));
                resetPage();
              }}
            />
            {selected.size > 0 && (
              <>
                <Button
                  color="light"
                  size="sm"
                  disabled={busy}
                  onClick={() => void bulk("query")}
                >
                  <i className="ri-refresh-line align-bottom me-1"></i>
                  {t("mer.payments.bulkQuery", { count: selected.size })}
                </Button>
                <Button
                  color="warning"
                  size="sm"
                  disabled={busy || !selectedRows.some(isPending)}
                  onClick={() =>
                    setConfirm({
                      title: t("mer.payments.bulkCancelTitle"),
                      message: t("mer.payments.bulkCancelMessage", {
                        count: selectedRows.filter(isPending).length,
                      }),
                      confirmLabel: t("mer.payments.cancelPayment"),
                      run: () => bulk("cancel"),
                    })
                  }
                >
                  <i className="ri-close-circle-line align-bottom me-1"></i>
                  {t("mer.payments.bulkCancel")}
                </Button>
              </>
            )}
          </>
        }
        columns={[
          {
            key: "select",
            header: "",
            render: row => (
              <Input
                type="checkbox"
                className="form-check-input"
                checked={selected.has(row.id)}
                aria-label={t("mer.payments.selectTransaction")}
                onClick={e => e.stopPropagation()}
                onChange={() => toggleSelected(row.id)}
              />
            ),
          },
          {
            key: "reference",
            header: t("mer.payments.reference"),
            render: row => (
              <div>
                <div className="fw-medium">{row.reference}</div>
                <div className="text-muted fs-12">
                  {providerName(row.provider)} · {String(row.environment)}
                  {row.simulated ? ` · ${t("mer.payments.environmentSandbox")}` : ""}
                </div>
              </div>
            ),
          },
          {
            key: "amount",
            header: t("mer.payments.amount"),
            render: row => (
              <div>
                <div className="fw-medium">
                  {fmtMoney(row.amount, row.currency, locale)}
                </div>
                {row.refundedAmount > 0 && (
                  <div className="text-muted fs-12">
                    {t("mer.payments.refundedOf", {
                      amount: fmtMoney(row.refundedAmount, row.currency, locale),
                    })}
                  </div>
                )}
              </div>
            ),
          },
          {
            key: "status",
            header: t("mer.payments.status"),
            render: row => <PaymentStatusBadge status={row.status} />,
          },
          {
            key: "channel",
            header: t("mer.payments.channel"),
            render: row =>
              row.channel
                ? t(CHANNEL_KEYS[row.channel] ?? "mer.payments.channelCheckout")
                : "—",
          },
          {
            key: "created",
            header: t("mer.payments.createdAt"),
            render: row => fmtDateTime(row.createdAt, locale),
          },
          {
            key: "actions",
            header: "",
            render: row => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.payments.viewDetail"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(row),
                  },
                  {
                    label: t("mer.payments.queryStatus"),
                    icon: "ri-refresh-line",
                    onClick: () =>
                      void runOne(
                        () => queryPaymentTransaction(orgId, module, row.id),
                        t("mer.payments.statusQueried")
                      ),
                  },
                  {
                    label: t("mer.payments.cancelPayment"),
                    icon: "ri-close-circle-line",
                    color: "warning" as const,
                    hidden: !isPending(row),
                    onClick: () =>
                      setConfirm({
                        title: t("mer.payments.cancelPaymentTitle"),
                        message: t("mer.payments.cancelPaymentMessage", {
                          reference: row.reference,
                        }),
                        confirmLabel: t("mer.payments.cancelPayment"),
                        run: async () => {
                          await runOne(
                            () => cancelPaymentTransaction(orgId, module, row.id),
                            t("mer.payments.paymentCancelled")
                          );
                        },
                      }),
                  },
                  {
                    label: t("mer.payments.refund"),
                    icon: "ri-refund-2-line",
                    hidden: row.refundableAmount <= 0,
                    onClick: () => {
                      setRefundTarget(row);
                      setRefundAmount(String(row.refundableAmount));
                      setRefundReason("");
                    },
                  },
                ]}
              />
            ),
          },
        ]}
      />

      <Modal isOpen={createOpen} toggle={() => setCreateOpen(false)} size="lg" centered>
        <ModalHeader toggle={() => setCreateOpen(false)}>
          {t("mer.payments.createPayment")}
        </ModalHeader>
        <ModalBody>
          <CreatePaymentForm
            orgId={orgId}
            module={module}
            connections={data?.connections ?? []}
            onCreated={() => reload()}
          />
        </ModalBody>
      </Modal>

      <Modal isOpen={Boolean(detail)} toggle={() => setDetail(null)} size="lg" centered>
        <ModalHeader toggle={() => setDetail(null)}>
          {t("mer.payments.transactionDetail")}
        </ModalHeader>
        <ModalBody>
          {detail && (
            <div>
              <PaymentResultPanel transaction={detail} />
              <div className="mt-3">
                <DetailRow label={t("mer.payments.provider")}>
                  {providerName(detail.provider)}
                </DetailRow>
                <DetailRow label={t("mer.payments.environment")}>
                  <PaymentStatusBadge status={String(detail.environment)} />
                </DetailRow>
                {detail.description && (
                  <DetailRow label={t("mer.payments.description")}>
                    {detail.description}
                  </DetailRow>
                )}
                {detail.orderId && (
                  <DetailRow label={t("mer.payments.orderReference")}>
                    {detail.orderId}
                  </DetailRow>
                )}
                {detail.invoiceId && (
                  <DetailRow label={t("mer.payments.invoiceReference")}>
                    {detail.invoiceId}
                  </DetailRow>
                )}
                <DetailRow label={t("mer.payments.refundableAmount")}>
                  {fmtMoney(detail.refundableAmount, detail.currency, locale)}
                </DetailRow>
                <DetailRow label={t("mer.payments.refundedAmount")}>
                  {fmtMoney(detail.refundedAmount, detail.currency, locale)}
                </DetailRow>
                {detail.failureMessage && (
                  <DetailRow label={t("mer.payments.failureReason")}>
                    {detail.failureMessage}
                  </DetailRow>
                )}
              </div>
              <h6 className="mt-4 mb-2">{t("mer.payments.timeline")}</h6>
              <ul className="list-unstyled mb-0">
                <li className="py-1">
                  <i className="ri-add-circle-line text-primary me-2"></i>
                  {t("mer.payments.timelineCreated")} ·{" "}
                  {fmtDateTime(detail.createdAt, locale)}
                </li>
                {detail.paidAt && (
                  <li className="py-1">
                    <i className="ri-checkbox-circle-line text-success me-2"></i>
                    {t("mer.payments.timelinePaid")} ·{" "}
                    {fmtDateTime(detail.paidAt, locale)}
                  </li>
                )}
                {detail.expiresAt && (
                  <li className="py-1">
                    <i className="ri-time-line text-warning me-2"></i>
                    {t("mer.payments.expiresAt")} ·{" "}
                    {fmtDateTime(detail.expiresAt, locale)}
                  </li>
                )}
                <li className="py-1">
                  <i className="ri-history-line text-muted me-2"></i>
                  {t("mer.payments.updatedAt")} ·{" "}
                  {fmtDateTime(detail.updatedAt, locale)}
                </li>
              </ul>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          {detail && isPending(detail) && (
            <Button
              color="warning"
              disabled={busy}
              onClick={() =>
                setConfirm({
                  title: t("mer.payments.cancelPaymentTitle"),
                  message: t("mer.payments.cancelPaymentMessage", {
                    reference: detail.reference,
                  }),
                  confirmLabel: t("mer.payments.cancelPayment"),
                  run: async () => {
                    if (
                      await runOne(
                        () => cancelPaymentTransaction(orgId, module, detail.id),
                        t("mer.payments.paymentCancelled")
                      )
                    ) {
                      setDetail(null);
                    }
                  },
                })
              }
            >
              {t("mer.payments.cancelPayment")}
            </Button>
          )}
          {detail && detail.refundableAmount > 0 && (
            <Button
              color="info"
              disabled={busy}
              onClick={() => {
                setRefundTarget(detail);
                setRefundAmount(String(detail.refundableAmount));
                setRefundReason("");
              }}
            >
              {t("mer.payments.refund")}
            </Button>
          )}
          <Button
            color="light"
            disabled={busy || !detail}
            onClick={() =>
              detail &&
              void runOne(async () => {
                setDetail(await queryPaymentTransaction(orgId, module, detail.id));
              }, t("mer.payments.statusQueried"))
            }
          >
            <i className="ri-refresh-line align-bottom me-1"></i>
            {t("mer.payments.queryStatus")}
          </Button>
          <Button color="primary" onClick={() => setDetail(null)}>
            {t("mer.payments.close")}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={Boolean(refundTarget)}
        toggle={() => setRefundTarget(null)}
        centered
      >
        <ModalHeader toggle={() => setRefundTarget(null)}>
          {t("mer.payments.refundTitle")}
        </ModalHeader>
        <ModalBody>
          {refundTarget && (
            <p className="text-muted">
              {t("mer.payments.refundHint", {
                reference: refundTarget.reference,
                amount: fmtMoney(
                  refundTarget.refundableAmount,
                  refundTarget.currency,
                  locale
                ),
              })}
            </p>
          )}
          <Field
            label={t("mer.payments.refundAmount")}
            error={refundAmount ? refundError : null}
          >
            <Input
              type="text"
              inputMode="numeric"
              value={refundAmount}
              invalid={Boolean(refundAmount && refundError)}
              onChange={e => setRefundAmount(digitsOnly(e.target.value))}
            />
          </Field>
          <Field label={t("mer.payments.refundReason")}>
            <Input
              type="textarea"
              rows={3}
              value={refundReason}
              onChange={e => setRefundReason(e.target.value)}
            />
          </Field>
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={() => setRefundTarget(null)} disabled={busy}>
            {t("mer.common.cancel")}
          </Button>
          <Button
            color="primary"
            disabled={busy || Boolean(refundError) || !refundTarget}
            onClick={() => {
              if (!refundTarget) return;
              void runOne(
                () =>
                  refundPaymentTransaction(orgId, module, refundTarget.id, {
                    amount: Number(refundAmount),
                    reason: refundReason.trim() || undefined,
                  }),
                t("mer.payments.refundCreated")
              ).then(ok => {
                if (ok) {
                  setRefundTarget(null);
                  setDetail(null);
                }
              });
            }}
          >
            {busy && <Spinner size="sm" className="me-2" />}
            {t("mer.payments.refund")}
          </Button>
        </ModalFooter>
      </Modal>

      <ConfirmModal
        open={Boolean(confirm)}
        title={confirm?.title ?? ""}
        message={confirm?.message ?? ""}
        confirmLabel={confirm?.confirmLabel ?? ""}
        color="warning"
        busy={busy}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          void confirm.run().finally(() => setConfirm(null));
        }}
      />
    </div>
  );
}
