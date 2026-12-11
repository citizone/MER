/**
 * Finance group barrel (Notion group C — finance & accounting).
 *
 * Modules in this group own the money books: the accounting ledger
 * every revenue and expense flow converges into. See
 * docs/index.md for the group taxonomy.
 * NOTE: this barrel is not yet re-exported from
 * packages/backend-modules/src/public.ts — see the batch-1
 * registration checklist.
 */
export { AccountingModule } from "./modules/accounting/accounting.module";
export { ACCOUNTING_PERMISSION } from "./modules/accounting/presentation/http/permission";
export { AccountingService } from "./modules/accounting/application/accounting.service";
export { InMemoryAccountingStore } from "./modules/accounting/application/accounting-store";
export { FinanceReceivablesModule } from "./modules/finance-receivables/finance-receivables.module";
export { FINANCE_RECEIVABLES_PERMISSION } from "./modules/finance-receivables/presentation/http/permission";
export { FinanceReceivablesService } from "./modules/finance-receivables/application/finance-receivables.service";
export { InMemoryFinanceReceivablesStore } from "./modules/finance-receivables/application/finance-receivables-store";
export { IntegrationsInvoicingModule } from "./modules/integrations-invoicing/integrations-invoicing.module";
export { INTEGRATIONS_INVOICING_PERMISSION } from "./modules/integrations-invoicing/presentation/http/permission";
export { IntegrationsInvoicingService } from "./modules/integrations-invoicing/application/integrations-invoicing.service";
export { InMemoryIntegrationsInvoicingStore } from "./modules/integrations-invoicing/application/integrations-invoicing-store";
export { PaymentGatewaysModule } from "./modules/payment-gateways/payment-gateways.module";
export { PAYMENT_GATEWAYS_PERMISSION } from "./modules/payment-gateways/presentation/http/permission";
export { PaymentGatewaysService } from "./modules/payment-gateways/application/payment-gateways.service";
export { InMemoryPaymentGatewaysStore } from "./modules/payment-gateways/application/payment-gateways-store";
export { WalletPaymentsModule } from "./modules/wallet-payments/wallet-payments.module";
export { WALLET_PAYMENTS_PERMISSION } from "./modules/wallet-payments/presentation/http/permission";
export { BankQrPaymentsModule } from "./modules/bank-qr-payments/bank-qr-payments.module";
export { BANK_QR_PAYMENTS_PERMISSION } from "./modules/bank-qr-payments/presentation/http/permission";
