import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// Payments admin API surface: payment-gateways (core), wallet-payments and
// bank-qr-payments. All three modules share the same resource shapes; the
// core module owns connection/settings/simulator/refund-completion and
// reconciliation-resolution mutations, wallet/bank create payment sessions
// and read their connections/settings.
//
// Every path is written as a full static template literal per module (no
// `/orgs/${orgId}/${module}/…` interpolation) so the frontend-API inventory
// can resolve each call to a real backend route. The public provider
// webhook endpoints are never called from the admin.
// ─────────────────────────────────────────────────────────────────────────────

export type PaymentsModule =
  | "payment-gateways"
  | "wallet-payments"
  | "bank-qr-payments";

export const PAYMENTS_MODULES: readonly PaymentsModule[] = [
  "payment-gateways",
  "wallet-payments",
  "bank-qr-payments",
];

export function isPaymentsModule(value: string): value is PaymentsModule {
  return (PAYMENTS_MODULES as readonly string[]).includes(value);
}

export const paymentsOrgId = (): string => getDefaultOrgId();

export type PaymentEnvironment = "sandbox" | "production";

export interface PaymentCredentialFieldSpec {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
}

export interface PaymentProvider {
  code: string;
  name: string;
  category: string;
  /** "ready" | "partner-required" (other values render as-is via i18n fallback). */
  status: string;
  capabilities: string[] | Record<string, boolean>;
  credentialFields: PaymentCredentialFieldSpec[];
  sandboxAvailable: boolean;
  // Present in the payload for completeness; never rendered in the admin.
  docsUrl?: string | null;
}

export interface PaymentConnectionCredentialState {
  key: string;
  label?: string;
  secret?: boolean;
  required?: boolean;
  configured: boolean;
  maskedValue?: string | null;
}

export interface PaymentConnection {
  id: string;
  provider: string;
  environment: PaymentEnvironment | string;
  displayName: string;
  enabled: boolean;
  status: string;
  config: Record<string, unknown>;
  credentialFields: PaymentConnectionCredentialState[];
  webhookUrl?: string | null;
  createdAt: string | number;
  updatedAt: string | number;
  lastTestedAt?: string | number | null;
  lastTestStatus?: string | null;
}

export interface PaymentBankInfo {
  bin?: string | null;
  code?: string | null;
  name?: string | null;
  accountNumber?: string | null;
  accountNo?: string | null;
  accountName?: string | null;
  [key: string]: unknown;
}

export interface PaymentTransaction {
  id: string;
  reference: string;
  provider: string;
  environment: PaymentEnvironment | string;
  amount: number;
  currency: string;
  description?: string | null;
  status: string;
  channel?: string | null;
  orderId?: string | null;
  invoiceId?: string | null;
  customerId?: string | null;
  checkoutUrl?: string | null;
  qrPayload?: string | null;
  deeplink?: string | null;
  bank?: PaymentBankInfo | null;
  expiresAt?: string | number | null;
  paidAt?: string | number | null;
  refundedAmount: number;
  refundableAmount: number;
  providerTransactionId?: string | null;
  failureCode?: string | null;
  failureMessage?: string | null;
  simulated: boolean;
  createdAt: string | number;
  updatedAt: string | number;
}

export interface PaymentRefund {
  id: string;
  transactionId: string;
  amount: number;
  reason?: string | null;
  status: string;
  providerRefundId?: string | null;
  createdAt: string | number;
  updatedAt: string | number;
}

export interface PaymentWebhookEvent {
  id: string;
  provider: string;
  eventType: string;
  status: string;
  reference?: string | null;
  amount?: number | null;
  detail?: string | null;
  createdAt: string | number;
}

export interface PaymentReconciliationItem {
  id: string;
  type: string;
  provider: string;
  reference?: string | null;
  amount: number;
  expectedAmount?: number | null;
  transactionId?: string | null;
  status: string;
  detail?: string | null;
  createdAt: string | number;
}

export interface PaymentsSettings {
  simulatorEnabled: boolean;
  autoExpireMinutes: number;
  requireManualReviewOnMismatch: boolean;
  defaultEnvironment: PaymentEnvironment | string;
}

export interface PaymentBank {
  bin: string;
  code: string;
  name: string;
  shortName?: string;
}

export interface PaymentsDashboardTotals {
  paidAmount?: number;
  totalAmount?: number;
  transactions?: number;
  totalTransactions?: number;
  pending?: number;
  pendingCount?: number;
  failed?: number;
  failedCount?: number;
  refundedAmount?: number;
  refunded?: number;
  openReconciliation?: number;
  openReconciliationCount?: number;
  [key: string]: unknown;
}

export interface PaymentsDashboardDay {
  date?: string;
  day?: string;
  amount?: number;
  paidAmount?: number;
  count?: number;
  transactions?: number;
  [key: string]: unknown;
}

export interface PaymentsDashboard {
  totals: PaymentsDashboardTotals;
  byStatus: unknown;
  byProvider: unknown;
  byDay: PaymentsDashboardDay[];
  recentTransactions: PaymentTransaction[];
  connections:
    | PaymentConnection[]
    | {
        total: number;
        enabled: number;
        sandbox: number;
        production: number;
        error: number;
      };
}

export interface PaymentListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  provider?: string;
  status?: string;
  environment?: string;
  [key: string]: unknown;
}

export interface PaymentConnectionBody {
  provider: string;
  environment: PaymentEnvironment;
  displayName: string;
  credentials?: Record<string, string>;
  config?: Record<string, unknown>;
}

export interface PaymentSessionBody {
  connectionId: string;
  amount: number;
  reference?: string;
  description?: string;
  orderId?: string;
  invoiceId?: string;
  customerId?: string;
  channel?: string;
  method?: string;
  currency?: string;
}

export interface PaymentSimulatorBody {
  connectionId: string;
  scenario: string;
  amount: number;
  reference?: string;
}

function toPage<T>(data: unknown, query: PaymentListQuery = {}): PageResult<T> {
  const page = Number(query.page ?? 1);
  const pageSize = Number(query.pageSize ?? 20);
  if (Array.isArray(data)) {
    return { items: data as T[], total: data.length, page, pageSize, totalPages: 1 };
  }
  const record = (data ?? {}) as {
    items?: T[];
    total?: number;
    page?: number;
    pageSize?: number;
    totalPages?: number;
  };
  const items = record.items ?? [];
  const total = record.total ?? items.length;
  const resolvedPageSize = record.pageSize ?? pageSize;
  return {
    items,
    total,
    page: record.page ?? page,
    pageSize: resolvedPageSize,
    totalPages:
      record.totalPages ??
      (total > 0 ? Math.ceil(total / resolvedPageSize) : 0),
  };
}

function toArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const items = (data as { items?: T[] } | null)?.items;
  return items ?? [];
}

function cleanParams(query: PaymentListQuery): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      // Backend list search is `q`; accept `search` as the UI-facing alias.
      params[key === "search" ? "q" : key] = value;
    }
  }
  return params;
}

function assertModule(module: PaymentsModule): void {
  if (!isPaymentsModule(module)) {
    throw new Error(`Unknown payments module: ${module}`);
  }
}

// ── Dashboard / providers / connections (read, all three modules) ────────────

export async function paymentsDashboard(
  orgId: string,
  module: PaymentsModule
): Promise<PaymentsDashboard> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return merGet<PaymentsDashboard>(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/dashboard`);
    case "wallet-payments":
      return merGet<PaymentsDashboard>(`/orgs/${encodeURIComponent(orgId)}/wallet-payments/dashboard`);
    case "bank-qr-payments":
      return merGet<PaymentsDashboard>(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/dashboard`);
  }
}

export async function paymentsProviders(
  orgId: string,
  module: PaymentsModule
): Promise<PaymentProvider[]> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return toArray<PaymentProvider>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/providers`)
      );
    case "wallet-payments":
      return toArray<PaymentProvider>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/wallet-payments/providers`)
      );
    case "bank-qr-payments":
      return toArray<PaymentProvider>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/providers`)
      );
  }
}

export async function paymentsConnections(
  orgId: string,
  module: PaymentsModule,
  query: PaymentListQuery = {}
): Promise<PageResult<PaymentConnection>> {
  assertModule(module);
  const params = cleanParams(query);
  switch (module) {
    case "payment-gateways":
      return toPage<PaymentConnection>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/connections`, { params }),
        query
      );
    case "wallet-payments":
      return toPage<PaymentConnection>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/wallet-payments/connections`, { params }),
        query
      );
    case "bank-qr-payments":
      return toPage<PaymentConnection>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/connections`, { params }),
        query
      );
  }
}

// ── Connection mutations (core module only) ─────────────────────────────────

export async function createPaymentConnection(
  orgId: string,
  body: PaymentConnectionBody
): Promise<PaymentConnection> {
  return merPost<PaymentConnection>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/connections`,
    body
  );
}

export async function updatePaymentConnection(
  orgId: string,
  connectionId: string,
  body: Partial<PaymentConnectionBody>
): Promise<PaymentConnection> {
  return merPatch<PaymentConnection>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/connections/${encodeURIComponent(connectionId)}`,
    body
  );
}

export async function deletePaymentConnection(
  orgId: string,
  connectionId: string
): Promise<void> {
  await merDelete(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/connections/${encodeURIComponent(connectionId)}`
  );
}

export async function testPaymentConnection(
  orgId: string,
  connectionId: string
): Promise<PaymentConnection> {
  return merPost<PaymentConnection>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/connections/${encodeURIComponent(connectionId)}/test`,
    {}
  );
}

export async function setPaymentConnectionEnabled(
  orgId: string,
  connectionId: string,
  enabled: boolean
): Promise<PaymentConnection> {
  if (enabled) {
    return merPost<PaymentConnection>(
      `/orgs/${encodeURIComponent(orgId)}/payment-gateways/connections/${encodeURIComponent(connectionId)}/enable`,
      {}
    );
  }
  return merPost<PaymentConnection>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/connections/${encodeURIComponent(connectionId)}/disable`,
    {}
  );
}

// ── Transactions / sessions ─────────────────────────────────────────────────

export async function paymentsTransactions(
  orgId: string,
  module: PaymentsModule,
  query: PaymentListQuery = {}
): Promise<PageResult<PaymentTransaction>> {
  assertModule(module);
  const params = cleanParams(query);
  switch (module) {
    case "payment-gateways":
      return toPage<PaymentTransaction>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/transactions`, { params }),
        query
      );
    case "wallet-payments":
      return toPage<PaymentTransaction>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/wallet-payments/transactions`, { params }),
        query
      );
    case "bank-qr-payments":
      return toPage<PaymentTransaction>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/transactions`, { params }),
        query
      );
  }
}

/**
 * Create a payment: core posts to transactions, wallet/bank post to
 * sessions. The returned transaction carries checkoutUrl / qrPayload /
 * deeplink for the customer; it is never marked paid from the admin.
 */
export async function createPaymentSession(
  orgId: string,
  module: PaymentsModule,
  body: PaymentSessionBody
): Promise<PaymentTransaction> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/payment-gateways/transactions`,
        body
      );
    case "wallet-payments":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/wallet-payments/sessions`,
        body
      );
    case "bank-qr-payments":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/sessions`,
        body
      );
  }
}

export async function paymentTransaction(
  orgId: string,
  module: PaymentsModule,
  transactionId: string
): Promise<PaymentTransaction> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return merGet<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/payment-gateways/transactions/${encodeURIComponent(transactionId)}`
      );
    case "wallet-payments":
      return merGet<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/wallet-payments/transactions/${encodeURIComponent(transactionId)}`
      );
    case "bank-qr-payments":
      return merGet<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/transactions/${encodeURIComponent(transactionId)}`
      );
  }
}

export async function cancelPaymentTransaction(
  orgId: string,
  module: PaymentsModule,
  transactionId: string
): Promise<PaymentTransaction> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/payment-gateways/transactions/${encodeURIComponent(transactionId)}/cancel`,
        {}
      );
    case "wallet-payments":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/wallet-payments/transactions/${encodeURIComponent(transactionId)}/cancel`,
        {}
      );
    case "bank-qr-payments":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/transactions/${encodeURIComponent(transactionId)}/cancel`,
        {}
      );
  }
}

export async function queryPaymentTransaction(
  orgId: string,
  module: PaymentsModule,
  transactionId: string
): Promise<PaymentTransaction> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/payment-gateways/transactions/${encodeURIComponent(transactionId)}/query`,
        {}
      );
    case "wallet-payments":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/wallet-payments/transactions/${encodeURIComponent(transactionId)}/query`,
        {}
      );
    case "bank-qr-payments":
      return merPost<PaymentTransaction>(
        `/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/transactions/${encodeURIComponent(transactionId)}/query`,
        {}
      );
  }
}

export async function refundPaymentTransaction(
  orgId: string,
  module: PaymentsModule,
  transactionId: string,
  body: { amount: number; reason?: string }
): Promise<PaymentRefund> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return merPost<PaymentRefund>(
        `/orgs/${encodeURIComponent(orgId)}/payment-gateways/transactions/${encodeURIComponent(transactionId)}/refunds`,
        body
      );
    case "wallet-payments":
      return merPost<PaymentRefund>(
        `/orgs/${encodeURIComponent(orgId)}/wallet-payments/transactions/${encodeURIComponent(transactionId)}/refunds`,
        body
      );
    case "bank-qr-payments":
      return merPost<PaymentRefund>(
        `/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/transactions/${encodeURIComponent(transactionId)}/refunds`,
        body
      );
  }
}

// ── Refunds ─────────────────────────────────────────────────────────────────

export async function paymentsRefunds(
  orgId: string,
  module: PaymentsModule,
  query: PaymentListQuery = {}
): Promise<PageResult<PaymentRefund>> {
  assertModule(module);
  const params = cleanParams(query);
  switch (module) {
    case "payment-gateways":
      return toPage<PaymentRefund>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/refunds`, { params }),
        query
      );
    case "wallet-payments":
      return toPage<PaymentRefund>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/wallet-payments/refunds`, { params }),
        query
      );
    case "bank-qr-payments":
      return toPage<PaymentRefund>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/refunds`, { params }),
        query
      );
  }
}

/** Complete a pending manual refund (core module only). */
export async function completePaymentRefund(
  orgId: string,
  refundId: string
): Promise<PaymentRefund> {
  return merPost<PaymentRefund>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/refunds/${encodeURIComponent(refundId)}/complete`,
    {}
  );
}

// ── Webhook events / reconciliation (core; bank reconciliation is read) ─────

export async function paymentsWebhookEvents(
  orgId: string,
  query: PaymentListQuery = {}
): Promise<PageResult<PaymentWebhookEvent>> {
  return toPage<PaymentWebhookEvent>(
    await merGet(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/webhook-events`, {
      params: cleanParams(query),
    }),
    query
  );
}

export async function paymentsReconciliation(
  orgId: string,
  module: "payment-gateways" | "bank-qr-payments",
  query: PaymentListQuery = {}
): Promise<PageResult<PaymentReconciliationItem>> {
  const params = cleanParams(query);
  switch (module) {
    case "payment-gateways":
      return toPage<PaymentReconciliationItem>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/reconciliation`, { params }),
        query
      );
    case "bank-qr-payments":
      return toPage<PaymentReconciliationItem>(
        await merGet(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/reconciliation`, { params }),
        query
      );
  }
}

export async function resolvePaymentReconciliation(
  orgId: string,
  itemId: string,
  body: {
    action: "resolved" | "ignored" | "match";
    note?: string;
    transactionId?: string;
  }
): Promise<PaymentReconciliationItem> {
  return merPost<PaymentReconciliationItem>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/reconciliation/${encodeURIComponent(itemId)}/resolve`,
    body
  );
}

// ── Settings / simulator / banks ────────────────────────────────────────────

export async function paymentsSettings(
  orgId: string,
  module: PaymentsModule
): Promise<PaymentsSettings> {
  assertModule(module);
  switch (module) {
    case "payment-gateways":
      return merGet<PaymentsSettings>(`/orgs/${encodeURIComponent(orgId)}/payment-gateways/settings`);
    case "wallet-payments":
      return merGet<PaymentsSettings>(`/orgs/${encodeURIComponent(orgId)}/wallet-payments/settings`);
    case "bank-qr-payments":
      return merGet<PaymentsSettings>(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/settings`);
  }
}

/** Settings are edited in the core module; wallet/bank read the same values. */
export async function updatePaymentsSettings(
  orgId: string,
  body: Partial<PaymentsSettings>
): Promise<PaymentsSettings> {
  return merPatch<PaymentsSettings>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/settings`,
    body
  );
}

export async function runPaymentSimulator(
  orgId: string,
  body: PaymentSimulatorBody
): Promise<PaymentTransaction> {
  const data = await merPost<PaymentTransaction | { transaction: PaymentTransaction }>(
    `/orgs/${encodeURIComponent(orgId)}/payment-gateways/simulator/scenarios`,
    body
  );
  return "transaction" in data && data.transaction ? data.transaction : (data as PaymentTransaction);
}

export async function paymentBanks(orgId: string): Promise<PaymentBank[]> {
  return toArray<PaymentBank>(
    await merGet(`/orgs/${encodeURIComponent(orgId)}/bank-qr-payments/banks`)
  );
}
