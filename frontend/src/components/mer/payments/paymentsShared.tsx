"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  Col,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Spinner,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import {
  StatusBadge,
  type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import { errText } from "@/components/mer/shared";
import type { PaymentTransaction, PaymentsModule } from "@/lib/mer/payments";

// Shared Velzon building blocks for the three payments modules
// (card-animate KPI widgets, soft status badges, form controls with
// inline validation) in the same shape as the finance screens.

export const PAGE_SIZE = 20;
export const FETCH_SIZE = 200;

export function useLoad<T>(
  loader: () => Promise<T>,
  deps: React.DependencyList
): {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick(value => value + 1), []);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loader()
      .then(result => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errText(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, loading, error, reload };
}

export function useLocale(): string {
  const { i18n } = useTranslation();
  return i18n.language?.startsWith("en") ? "en-US" : "vi-VN";
}

export function fmtMoney(
  value: number | null | undefined,
  currency = "VND",
  locale = "vi-VN"
): string {
  if (value === null || value === undefined) return "—";
  if (!currency || currency === "VND") {
    return `${value.toLocaleString(locale)} ₫`;
  }
  return `${value.toLocaleString(locale)} ${currency}`;
}

export function fmtDateTime(
  value: string | number | null | undefined,
  locale = "vi-VN"
): string {
  if (value === null || value === undefined || value === "") return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(locale, { hour12: false });
}

export function fmtDate(
  value: string | number | null | undefined,
  locale = "vi-VN"
): string {
  if (value === null || value === undefined || value === "") return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(locale);
}

const STATUS_KEYS: Record<string, string> = {
  pending: "mer.payments.statusPending",
  processing: "mer.payments.statusProcessing",
  paid: "mer.payments.statusPaid",
  succeeded: "mer.payments.statusSucceeded",
  success: "mer.payments.statusPaid",
  completed: "mer.payments.statusCompleted",
  failed: "mer.payments.statusFailed",
  cancelled: "mer.payments.statusCancelled",
  canceled: "mer.payments.statusCancelled",
  expired: "mer.payments.statusExpired",
  refunded: "mer.payments.statusRefunded",
  partially_refunded: "mer.payments.statusPartiallyRefunded",
  partial_refund: "mer.payments.statusPartiallyRefunded",
  open: "mer.payments.statusOpen",
  resolved: "mer.payments.statusResolved",
  ignored: "mer.payments.statusIgnored",
  matched: "mer.payments.statusMatched",
  accepted: "mer.payments.statusAccepted",
  duplicate: "mer.payments.statusDuplicate",
  rejected: "mer.payments.statusRejected",
  ready: "mer.payments.statusReady",
  partner_required: "mer.payments.statusPartnerRequired",
  enabled: "mer.payments.statusEnabled",
  disabled: "mer.payments.statusDisabled",
  connected: "mer.payments.statusConnected",
  disconnected: "mer.payments.statusDisconnected",
  healthy: "mer.payments.statusConnected",
  error: "mer.payments.statusError",
  untested: "mer.payments.statusUntested",
  manual_review: "mer.payments.statusManualReview",
  mismatch: "mer.payments.statusMismatch",
  not_configured: "mer.payments.statusNotConfigured",
  received: "mer.payments.statusReceived",
  processed: "mer.payments.statusProcessed",
  unmatched: "mer.payments.statusUnmatched",
  amount_mismatch: "mer.payments.statusAmountMismatch",
  sandbox: "mer.payments.environmentSandbox",
  production: "mer.payments.environmentProduction",
};

const STATUS_COLORS: Record<string, CrudBadgeColor> = {
  pending: "warning",
  processing: "info",
  paid: "success",
  succeeded: "success",
  success: "success",
  completed: "success",
  failed: "danger",
  cancelled: "secondary",
  canceled: "secondary",
  expired: "secondary",
  refunded: "info",
  partially_refunded: "info",
  partial_refund: "info",
  open: "warning",
  resolved: "success",
  ignored: "secondary",
  matched: "success",
  accepted: "success",
  duplicate: "secondary",
  rejected: "danger",
  ready: "success",
  partner_required: "warning",
  enabled: "success",
  disabled: "secondary",
  connected: "success",
  disconnected: "danger",
  healthy: "success",
  error: "danger",
  untested: "secondary",
  manual_review: "warning",
  mismatch: "danger",
  not_configured: "warning",
  received: "info",
  processed: "success",
  unmatched: "warning",
  amount_mismatch: "danger",
  sandbox: "info",
  production: "primary",
};

export function normalizeStatus(status: string | null | undefined): string {
  return (status ?? "").trim().toLowerCase().replace(/[-\s]+/g, "_");
}

export function PaymentStatusBadge({
  status,
}: {
  status: string | null | undefined;
}) {
  const { t } = useTranslation();
  const normalized = normalizeStatus(status);
  if (!normalized) return <span className="text-muted">—</span>;
  const key = STATUS_KEYS[normalized];
  return (
    <StatusBadge color={STATUS_COLORS[normalized] ?? "secondary"}>
      {key ? t(key) : status}
    </StatusBadge>
  );
}

const CAPABILITY_KEYS: Record<string, string> = {
  checkout: "mer.payments.capabilityCheckout",
  qr: "mer.payments.capabilityQr",
  vietqr: "mer.payments.capabilityQr",
  wallet: "mer.payments.capabilityWallet",
  refund: "mer.payments.capabilityRefund",
  refunds: "mer.payments.capabilityRefund",
  webhook: "mer.payments.capabilityWebhook",
  webhooks: "mer.payments.capabilityWebhook",
  deeplink: "mer.payments.capabilityDeeplink",
  bank_transfer: "mer.payments.capabilityBankTransfer",
  card: "mer.payments.capabilityCard",
  query: "mer.payments.capabilityQuery",
  cancel: "mer.payments.capabilityCancel",
  simulator: "mer.payments.capabilitySimulator",
  create: "mer.payments.capabilityCreate",
  redirect: "mer.payments.capabilityRedirect",
};

export function CapabilityBadge({ capability }: { capability: string }) {
  const { t } = useTranslation();
  const key = CAPABILITY_KEYS[normalizeStatus(capability)];
  return (
    <span className="badge bg-light text-body border me-1 mb-1">
      {key ? t(key) : capability}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  icon,
  loading,
  hint,
}: {
  label: string;
  value: string;
  icon: string;
  loading?: boolean;
  hint?: string;
}) {
  return (
    <Col xl={2} md={4} sm={6} className="d-flex">
      <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
        <CardBody>
          <div className="d-flex align-items-center">
            <div className="flex-grow-1 overflow-hidden">
              <p
                className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                title={label}
              >
                {label}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">
                {loading ? <Spinner size="sm" /> : value}
              </h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">
                {hint || "\u00a0"}
              </p>
            </div>
            <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
              <span className="avatar-title bg-primary-subtle text-primary rounded fs-3">
                <i className={icon}></i>
              </span>
            </div>
          </div>
        </CardBody>
      </Card>
    </Col>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <FormGroup>
      <Label className="form-label">{label}</Label>
      {children}
      {error ? (
        <FormFeedback className="d-block">{error}</FormFeedback>
      ) : hint ? (
        <div className="form-text">{hint}</div>
      ) : null}
    </FormGroup>
  );
}

export function FilterSelect({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  ariaLabel: string;
}) {
  return (
    <Input
      type="select"
      className="form-select"
      style={{ width: 180 }}
      value={value}
      aria-label={ariaLabel}
      onChange={e => onChange(e.target.value)}
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Input>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  color = "primary",
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  color?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal isOpen={open} toggle={onClose} centered>
      <ModalHeader toggle={onClose}>{title}</ModalHeader>
      <ModalBody>
        <p className="mb-0">{message}</p>
      </ModalBody>
      <ModalFooter>
        <Button color="light" onClick={onClose} disabled={busy}>
          {t("mer.common.cancel")}
        </Button>
        <Button color={color} onClick={onConfirm} disabled={busy}>
          {busy && <Spinner size="sm" className="me-2" />}
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="d-flex justify-content-between gap-3 py-2 border-bottom">
      <span className="text-muted">{label}</span>
      <span className="fw-medium text-end text-break">{children}</span>
    </div>
  );
}

// ── Inline validation (checked while typing, never only on save) ────────────

export const digitsOnly = (value: string): string => value.replace(/[^\d]/g, "");

export function amountError(
  value: string,
  min: number,
  messages: { required: string; tooSmall: string }
): string | null {
  if (!value) return messages.required;
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < min) return messages.tooSmall;
  return null;
}

export function referenceError(
  value: string,
  message: string
): string | null {
  if (!value) return null;
  return /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/.test(value) ? null : message;
}

export function httpsUrlError(value: string, message: string): string | null {
  if (!value) return null;
  try {
    return new URL(value).protocol === "https:" ? null : message;
  } catch {
    return message;
  }
}

export function binError(value: string, message: string): string | null {
  if (!value) return null;
  return /^\d{6}$/.test(value) ? null : message;
}

export function accountError(value: string, message: string): string | null {
  if (!value) return null;
  return /^\d{6,19}$/.test(value) ? null : message;
}

// ── Payment result (checkout link / QR payload / deeplink / bank info) ─────

export function PaymentResultPanel({
  transaction,
}: {
  transaction: PaymentTransaction;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const bank = transaction.bank ?? null;
  return (
    <div>
      <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
        <PaymentStatusBadge status={transaction.status} />
        {transaction.simulated && (
          <span className="badge bg-info-subtle text-info text-uppercase fs-11">
            {t("mer.payments.environmentSandbox")}
          </span>
        )}
        <span className="fw-semibold">
          {fmtMoney(transaction.amount, transaction.currency, locale)}
        </span>
        <span className="text-muted">{transaction.reference}</span>
      </div>
      <p className="text-muted fs-13">{t("mer.payments.resultHint")}</p>
      {transaction.checkoutUrl && (
        <Button
          color="primary"
          className="me-2 mb-2"
          tag="a"
          href={transaction.checkoutUrl}
          target="_blank"
          rel="noreferrer"
        >
          <i className="ri-external-link-line align-bottom me-1"></i>
          {t("mer.payments.openCheckout")}
        </Button>
      )}
      {transaction.deeplink && (
        <Button
          color="light"
          className="me-2 mb-2"
          tag="a"
          href={transaction.deeplink}
        >
          <i className="ri-smartphone-line align-bottom me-1"></i>
          {t("mer.payments.openDeeplink")}
        </Button>
      )}
      {transaction.qrPayload && (
        <div className="border rounded p-3 bg-light mb-3">
          <div className="d-flex align-items-center gap-2 mb-2">
            <i className="ri-qr-code-line fs-18 text-primary"></i>
            <span className="fw-medium">{t("mer.payments.qrPayload")}</span>
          </div>
          <pre
            className="mb-0 text-break"
            style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}
          >
            {transaction.qrPayload}
          </pre>
        </div>
      )}
      {bank && (bank.name || bank.accountNumber || bank.accountNo) && (
        <div className="mb-2">
          {bank.name && (
            <DetailRow label={t("mer.payments.bankName")}>{bank.name}</DetailRow>
          )}
          {bank.bin && (
            <DetailRow label={t("mer.payments.bankBin")}>{bank.bin}</DetailRow>
          )}
          {(bank.accountNumber || bank.accountNo) && (
            <DetailRow label={t("mer.payments.bankAccountNumber")}>
              {bank.accountNumber || bank.accountNo}
            </DetailRow>
          )}
          {bank.accountName && (
            <DetailRow label={t("mer.payments.bankAccountName")}>
              {bank.accountName}
            </DetailRow>
          )}
        </div>
      )}
      {transaction.expiresAt && (
        <DetailRow label={t("mer.payments.expiresAt")}>
          {fmtDateTime(transaction.expiresAt, locale)}
        </DetailRow>
      )}
    </div>
  );
}

export const MODULE_TITLE_KEYS: Record<PaymentsModule, string> = {
  "payment-gateways": "mer.payments.moduleGateways",
  "wallet-payments": "mer.payments.moduleWallets",
  "bank-qr-payments": "mer.payments.moduleBankQr",
};
