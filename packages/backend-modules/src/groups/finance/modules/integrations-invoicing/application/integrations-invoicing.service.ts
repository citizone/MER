import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	mockProvidersAllowed,
	getStringSetting,
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { FinanceReceivablesService } from "../../finance-receivables/public";
import {
	DRAFT_EINVOICE_OVERDUE_MS,
	MockCashRegisterTaxAdapter,
	PENDING_PAYMENT_OVERDUE_MS,
	MockEInvoiceProviderAdapter,
	type CashRegister,
	type CashRegisterBatch,
	type CashRegisterBatchPayload,
	type CashRegisterSalesSource,
	type CashRegisterTaxAdapter,
	type EInvoice,
	type EInvoiceProviderAdapter,
	type EInvoiceSourceType,
	type IntegrationHealthReport,
	type ProviderHealth,
	type PaymentMethodKind,
	type PaymentTransaction,
	type ProviderConfig,
	type ProviderKind,
	type ProviderStatementLine,
	type ReconciliationReport,
} from "../domain/integrations-invoicing";
import type { IntegrationsInvoicingStore } from "./integrations-invoicing-store";

export interface IntegrationsInvoicingServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	fin?: FinanceReceivablesService;
	einvoiceAdapter?: EInvoiceProviderAdapter;
	/** EINV-CASHREG-01: tax-transmission adapter (mock by default). */
	cashRegisterAdapter?: CashRegisterTaxAdapter;
	/**
	 * EINV-CASHREG-01: POS sales read port. Optional at construction —
	 * the composition root wires it via setCashRegisterSalesSource
	 * (the GAP-15 pattern: the module that owns both sides does the
	 * wiring, so no import cycle appears).
	 */
	cashRegisterSales?: CashRegisterSalesSource;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

const DEFAULT_EINVOICE_PROVIDER = "mock-einvoice";
const DEFAULT_SERIES = "1C26TAA";

function assertMoney(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function assertPositiveMoney(value: unknown, field: string): number {
	const amount = assertMoney(value, field);
	if (amount === 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be greater than zero`,
			400,
		);
	}
	return amount;
}

const PERIOD_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Validate a 'YYYY-MM-DD' period boundary and return it unchanged. */
function assertPeriodDate(value: unknown, field: string): string {
	const text = assertNonEmptyString(value, field);
	if (
		!PERIOD_DATE_PATTERN.test(text) ||
		Number.isNaN(Date.parse(`${text}T00:00:00Z`))
	) {
		throw new ApiError(
			"INVALID_PERIOD_DATE",
			`${field} must be a 'YYYY-MM-DD' date`,
			400,
		);
	}
	return text;
}

/**
 * Integrations & invoicing application service (INT) — GAP-14.
 *
 * Two provider boundaries live here. Payments: every gateway
 * transaction is recorded once, keyed by (provider, providerReference),
 * so duplicate callbacks and client retries collapse onto one record;
 * success is an event the rest of the ERP can trust, and provider
 * statements reconcile against the ledger without side effects.
 * E-invoices: a draft is created from the source document (totals are
 * pulled from finance-receivables when the source is a finance
 * document, so the invoice can never disagree with the receivable),
 * issuance goes through the adapter and allocates the tenant's next
 * invoice number, and cancel/replace follow the usual tax-document
 * lifecycle. One live e-invoice exists per source document.
 */
export class IntegrationsInvoicingService {
	private readonly einvoiceAdapter: EInvoiceProviderAdapter;
	private readonly cashRegisterAdapter: CashRegisterTaxAdapter;
	private cashRegisterSales?: CashRegisterSalesSource;

	constructor(
		private readonly store: IntegrationsInvoicingStore,
		private readonly deps: IntegrationsInvoicingServiceDeps = {},
	) {
		// Muse 009: mock adapters are dev/demo seams. In production
		// they fail closed instead of issuing fake e-invoices or
		// reporting fake tax transmissions.
		this.einvoiceAdapter =
			deps.einvoiceAdapter ??
			(mockProvidersAllowed()
				? new MockEInvoiceProviderAdapter()
				: {
						issue: () => {
							throw new ApiError(
								"EINVOICE_PROVIDER_NOT_CONFIGURED",
								"No real e-invoice provider is configured; refusing to issue through the mock adapter in production",
								503,
							);
						},
					});
		this.cashRegisterAdapter =
			deps.cashRegisterAdapter ??
			(mockProvidersAllowed()
				? new MockCashRegisterTaxAdapter()
				: {
						transmit: () => {
							throw new ApiError(
								"CASH_REGISTER_PROVIDER_NOT_CONFIGURED",
								"No real cash-register tax provider is configured; refusing to transmit through the mock adapter in production",
								503,
							);
						},
					});
		this.cashRegisterSales = deps.cashRegisterSales;
	}

	/** Composition wiring for the POS sales read port (see deps). */
	setCashRegisterSalesSource(source: CashRegisterSalesSource): void {
		this.cashRegisterSales = source;
	}

	// ── Provider configuration ──────────────────────────────────────────

	createProvider(
		tenantId: string,
		input: {
			kind: ProviderKind;
			provider: string;
			displayName: string;
			settings?: Record<string, unknown>;
		},
		options: CallOptions = {},
	): ProviderConfig {
		const providerKey = assertNonEmptyString(input.provider, "provider");
		const duplicate = this.store
			.listProviders(tenantId)
			.find(
				(entry) =>
					entry.kind === input.kind && entry.provider === providerKey,
			);
		if (duplicate) {
			throw new ApiError(
				"PROVIDER_ALREADY_CONFIGURED",
				`Provider ${providerKey} (${input.kind}) is already configured`,
				409,
				{ provider: providerKey, kind: input.kind },
			);
		}
		const now = Date.now();
		const provider: ProviderConfig = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			kind: input.kind,
			provider: providerKey,
			displayName: assertNonEmptyString(input.displayName, "displayName"),
			settings: input.settings ?? {},
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertProvider(provider);
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.provider-created",
			provider.id,
			{ provider: providerKey, kind: input.kind },
		);
		return provider;
	}

	listProviders(
		tenantId: string,
		filter: { kind?: ProviderKind } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ProviderConfig> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listProviders(tenantId)
			.filter(
				(provider) =>
					filter.kind === undefined || provider.kind === filter.kind,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	updateProvider(
		tenantId: string,
		providerId: string,
		patch: {
			displayName?: string;
			settings?: Record<string, unknown>;
			active?: boolean;
		},
		options: CallOptions = {},
	): ProviderConfig {
		const provider = this.store.findProvider(tenantId, providerId);
		if (!provider) {
			throw new ApiError(
				"PROVIDER_NOT_FOUND",
				"Provider configuration not found",
				404,
			);
		}
		const updated: ProviderConfig = {
			...provider,
			displayName:
				patch.displayName !== undefined
					? assertNonEmptyString(patch.displayName, "displayName")
					: provider.displayName,
			settings: patch.settings ?? provider.settings,
			active: patch.active ?? provider.active,
			updatedAt: Date.now(),
		};
		this.store.updateProvider(updated);
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.provider-updated",
			updated.id,
			{},
		);
		return updated;
	}

	// ── Payment transactions ────────────────────────────────────────────

	/**
	 * Records a gateway transaction. Idempotent by
	 * (provider, providerReference): a repeated callback returns the
	 * stored transaction untouched.
	 */
	createPayment(
		tenantId: string,
		input: {
			provider: string;
			method: PaymentMethodKind;
			amount: number;
			providerReference: string;
			referenceType?: string;
			referenceId?: string;
		},
		options: CallOptions = {},
	): PaymentTransaction {
		const provider = assertNonEmptyString(input.provider, "provider");
		const providerReference = assertNonEmptyString(
			input.providerReference,
			"providerReference",
		);
		const existing = this.store.findTransactionByReference(
			tenantId,
			provider,
			providerReference,
		);
		if (existing) return existing;
		const now = Date.now();
		const sequence = this.store.nextTransactionSequence(tenantId);
		const transaction: PaymentTransaction = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			number: `PT-${String(sequence).padStart(4, "0")}`,
			provider,
			method: input.method,
			amount: assertPositiveMoney(input.amount, "amount"),
			providerReference,
			referenceType: input.referenceType,
			referenceId: input.referenceId,
			status: "pending",
			refundedAmount: 0,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTransaction(transaction);
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.payment-created",
			transaction.id,
			{
				provider,
				providerReference,
				amount: transaction.amount,
			},
		);
		return transaction;
	}

	listPayments(
		tenantId: string,
		filter: {
			provider?: string;
			status?: PaymentTransaction["status"];
			referenceId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PaymentTransaction> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listTransactions(tenantId)
			.filter((transaction) => {
				if (
					filter.provider !== undefined &&
					normalizeSearchText(transaction.provider) !==
						normalizeSearchText(filter.provider)
				)
					return false;
				if (
					filter.status !== undefined &&
					transaction.status !== filter.status
				)
					return false;
				if (
					filter.referenceId !== undefined &&
					transaction.referenceId !== filter.referenceId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getPayment(tenantId: string, transactionId: string): PaymentTransaction {
		const transaction = this.store.findTransaction(tenantId, transactionId);
		if (!transaction) {
			throw new ApiError(
				"PAYMENT_NOT_FOUND",
				"Payment transaction not found",
				404,
			);
		}
		return transaction;
	}

	/** Marks a transaction succeeded; repeats are no-ops (one event). */
	markPaymentSucceeded(
		tenantId: string,
		transactionId: string,
		options: CallOptions = {},
	): PaymentTransaction {
		const transaction = this.getPayment(tenantId, transactionId);
		if (transaction.status === "succeeded") return transaction;
		if (transaction.status !== "pending") {
			throw new ApiError(
				"PAYMENT_NOT_SETTLEABLE",
				`Payment in status ${transaction.status} cannot succeed`,
				409,
				{ transactionId, status: transaction.status },
			);
		}
		const updated: PaymentTransaction = {
			...transaction,
			status: "succeeded",
			settledAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateTransaction(updated);
		const correlationId = options.correlationId ?? createCorrelationId();
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.payment-succeeded",
			updated.id,
			{ amount: updated.amount },
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `int.payment-succeeded:${updated.id}`,
				type: "int.payment-succeeded",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					transactionId: updated.id,
					provider: updated.provider,
					method: updated.method,
					amount: updated.amount,
					referenceType: updated.referenceType,
					referenceId: updated.referenceId,
				},
			});
		}
		return updated;
	}

	markPaymentFailed(
		tenantId: string,
		transactionId: string,
		input: { reason: string },
		options: CallOptions = {},
	): PaymentTransaction {
		const transaction = this.getPayment(tenantId, transactionId);
		if (transaction.status === "failed") return transaction;
		if (transaction.status !== "pending") {
			throw new ApiError(
				"PAYMENT_NOT_SETTLEABLE",
				`Payment in status ${transaction.status} cannot fail`,
				409,
				{ transactionId, status: transaction.status },
			);
		}
		const updated: PaymentTransaction = {
			...transaction,
			status: "failed",
			failureReason: assertNonEmptyString(input.reason, "reason"),
			updatedAt: Date.now(),
		};
		this.store.updateTransaction(updated);
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.payment-failed",
			updated.id,
			{ reason: updated.failureReason },
		);
		return updated;
	}

	/** Refunds against a succeeded payment, partially or in full. */
	refundPayment(
		tenantId: string,
		transactionId: string,
		input: { amount: number },
		options: CallOptions = {},
	): PaymentTransaction {
		const transaction = this.getPayment(tenantId, transactionId);
		if (
			transaction.status !== "succeeded" &&
			transaction.status !== "refunded"
		) {
			throw new ApiError(
				"PAYMENT_NOT_REFUNDABLE",
				`Payment in status ${transaction.status} cannot be refunded`,
				409,
				{ transactionId, status: transaction.status },
			);
		}
		const amount = assertPositiveMoney(input.amount, "amount");
		const refundedAmount = transaction.refundedAmount + amount;
		if (refundedAmount > transaction.amount) {
			throw new ApiError(
				"REFUND_EXCEEDS_AMOUNT",
				"Cumulative refunds cannot exceed the payment amount",
				409,
				{ transactionId, amount: transaction.amount },
			);
		}
		const updated: PaymentTransaction = {
			...transaction,
			refundedAmount,
			status:
				refundedAmount === transaction.amount
					? "refunded"
					: transaction.status,
			updatedAt: Date.now(),
		};
		this.store.updateTransaction(updated);
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.payment-refunded",
			updated.id,
			{ amount, refundedAmount },
		);
		return updated;
	}

	/**
	 * Compares a provider statement with the module's ledger for that
	 * provider. Pure read: nothing is created or settled here, the
	 * report is the work product an accountant acts on.
	 */
	reconcileProvider(
		tenantId: string,
		provider: string,
		lines: ProviderStatementLine[],
	): ReconciliationReport {
		const providerKey = assertNonEmptyString(provider, "provider");
		if (!Array.isArray(lines)) {
			throw new ApiError(
				"INVALID_STATEMENT",
				"lines must be an array of statement lines",
				400,
			);
		}
		for (const line of lines) {
			if (
				!line ||
				typeof line !== "object" ||
				Array.isArray(line) ||
				typeof line.providerReference !== "string" ||
				line.providerReference.trim().length === 0 ||
				!Number.isFinite(line.amount)
			) {
				throw new ApiError(
					"INVALID_STATEMENT_LINE",
					"Each statement line needs providerReference and a valid amount",
					400,
				);
			}
		}
		const system = this.store
			.listTransactions(tenantId)
			.filter((transaction) => transaction.provider === providerKey);
		const byReference = new Map(
			system.map((transaction) => [
				transaction.providerReference,
				transaction,
			]),
		);
		const report: ReconciliationReport = {
			provider: providerKey,
			matched: 0,
			missingInSystem: [],
			missingAtProvider: [],
			amountMismatches: [],
		};
		const seen = new Set<string>();
		for (const line of lines) {
			seen.add(line.providerReference);
			const transaction = byReference.get(line.providerReference);
			if (!transaction) {
				report.missingInSystem.push(line.providerReference);
				continue;
			}
			if (transaction.amount !== line.amount) {
				report.amountMismatches.push({
					providerReference: line.providerReference,
					systemAmount: transaction.amount,
					providerAmount: line.amount,
				});
				continue;
			}
			report.matched += 1;
		}
		for (const transaction of system) {
			if (
				transaction.status === "succeeded" &&
				!seen.has(transaction.providerReference)
			) {
				report.missingAtProvider.push(transaction.providerReference);
			}
		}
		return report;
	}

	// ── Electronic invoices ─────────────────────────────────────────────

	/**
	 * Drafts an e-invoice from its source document. One live e-invoice
	 * exists per source: re-drafting the same source returns it. When
	 * the source is a finance document and finance-receivables is
	 * wired, totals are taken from that document so the tax invoice
	 * cannot disagree with the receivable.
	 */
	createEInvoiceDraft(
		tenantId: string,
		input: {
			sourceType: EInvoiceSourceType;
			sourceId: string;
			buyerName?: string;
			buyerTaxCode?: string;
			subtotal?: number;
			vatAmount?: number;
			provider?: string;
			series?: string;
		},
		options: CallOptions = {},
	): EInvoice {
		const sourceId = assertNonEmptyString(input.sourceId, "sourceId");
		const existing = this.store.findEInvoiceBySource(
			tenantId,
			input.sourceType,
			sourceId,
		);
		if (existing) return existing;
		let subtotal = input.subtotal;
		let vatAmount = input.vatAmount;
		if (input.sourceType === "finance-document" && this.deps.fin) {
			const document = this.deps.fin.getDocument(tenantId, sourceId);
			subtotal = document.subtotal;
			vatAmount = document.vatAmount;
		}
		if (subtotal === undefined || vatAmount === undefined) {
			throw new ApiError(
				"EINVOICE_TOTALS_REQUIRED",
				"subtotal and vatAmount are required when the source totals cannot be resolved",
				400,
			);
		}
		assertMoney(subtotal, "subtotal");
		assertMoney(vatAmount, "vatAmount");
		const now = Date.now();
		const invoice: EInvoice = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			series:
				input.series ??
				getStringSetting(tenantId, "einvoice.defaultSeries", DEFAULT_SERIES),
			sourceType: input.sourceType,
			sourceId,
			buyerName: input.buyerName,
			buyerTaxCode: input.buyerTaxCode,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			status: "draft",
			provider:
				input.provider ??
				getStringSetting(
					tenantId,
					"einvoice.defaultProvider",
					DEFAULT_EINVOICE_PROVIDER,
				),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertEInvoice(invoice);
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.einvoice-drafted",
			invoice.id,
			{ sourceType: input.sourceType, sourceId, total: invoice.total },
		);
		return invoice;
	}

	listEInvoices(
		tenantId: string,
		filter: { status?: EInvoice["status"]; sourceId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<EInvoice> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listEInvoices(tenantId)
			.filter((invoice) => {
				if (
					filter.status !== undefined &&
					invoice.status !== filter.status
				)
					return false;
				if (
					filter.sourceId !== undefined &&
					invoice.sourceId !== filter.sourceId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getEInvoice(tenantId: string, einvoiceId: string): EInvoice {
		const invoice = this.store.findEInvoice(tenantId, einvoiceId);
		if (!invoice) {
			throw new ApiError(
				"EINVOICE_NOT_FOUND",
				"Electronic invoice not found",
				404,
			);
		}
		return invoice;
	}

	getEInvoiceByNumber(tenantId: string, invoiceNumber: string): EInvoice {
		const invoice = this.store.findEInvoiceByNumber(
			tenantId,
			invoiceNumber,
		);
		if (!invoice) {
			throw new ApiError(
				"EINVOICE_NOT_FOUND",
				"Electronic invoice not found",
				404,
				{ invoiceNumber },
			);
		}
		return invoice;
	}

	/**
	 * Issues a draft through the provider adapter: the tenant's next
	 * invoice number is allocated and the provider's own id recorded.
	 * Issuing an already-issued invoice returns it untouched, so the
	 * number sequence never burns a number on a retry.
	 */
	issueEInvoice(
		tenantId: string,
		einvoiceId: string,
		options: CallOptions = {},
	): EInvoice {
		const invoice = this.getEInvoice(tenantId, einvoiceId);
		if (invoice.status === "issued") return invoice;
		if (invoice.status !== "draft") {
			throw new ApiError(
				"EINVOICE_NOT_ISSUABLE",
				`E-invoice in status ${invoice.status} cannot be issued`,
				409,
				{ einvoiceId, status: invoice.status },
			);
		}
		const sequence = this.store.nextInvoiceSequence(tenantId);
		const invoiceNumber = String(sequence).padStart(7, "0");
		const issued = this.einvoiceAdapter.issue({
			invoiceNumber,
			series: invoice.series,
			total: invoice.total,
		});
		const updated: EInvoice = {
			...invoice,
			invoiceNumber,
			providerInvoiceId: issued.providerInvoiceId,
			status: "issued",
			issuedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateEInvoice(updated);
		const correlationId = options.correlationId ?? createCorrelationId();
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.einvoice-issued",
			updated.id,
			{ invoiceNumber, total: updated.total },
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `int.einvoice-issued:${updated.id}`,
				type: "int.einvoice-issued",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					einvoiceId: updated.id,
					invoiceNumber,
					sourceType: updated.sourceType,
					sourceId: updated.sourceId,
					total: updated.total,
				},
			});
		}
		return updated;
	}

	cancelEInvoice(
		tenantId: string,
		einvoiceId: string,
		options: CallOptions = {},
	): EInvoice {
		const invoice = this.getEInvoice(tenantId, einvoiceId);
		if (invoice.status === "cancelled") return invoice;
		if (invoice.status === "replaced") {
			throw new ApiError(
				"EINVOICE_NOT_CANCELLABLE",
				"A replaced e-invoice cannot be cancelled",
				409,
				{ einvoiceId },
			);
		}
		const updated: EInvoice = {
			...invoice,
			status: "cancelled",
			updatedAt: Date.now(),
		};
		this.store.updateEInvoice(updated);
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.einvoice-cancelled",
			updated.id,
			{ invoiceNumber: updated.invoiceNumber },
		);
		return updated;
	}

	/**
	 * Replaces an issued e-invoice: the original is marked replaced and
	 * a fresh draft (same totals, correctable by the caller) takes its
	 * place as the source's live invoice.
	 */
	replaceEInvoice(
		tenantId: string,
		einvoiceId: string,
		options: CallOptions = {},
	): EInvoice {
		const invoice = this.getEInvoice(tenantId, einvoiceId);
		if (invoice.status !== "issued") {
			throw new ApiError(
				"EINVOICE_NOT_REPLACEABLE",
				`E-invoice in status ${invoice.status} cannot be replaced`,
				409,
				{ einvoiceId, status: invoice.status },
			);
		}
		const now = Date.now();
		const replacement: EInvoice = {
			id: randomUUID(),
			tenantId: invoice.tenantId,
			series: invoice.series,
			sourceType: invoice.sourceType,
			sourceId: invoice.sourceId,
			buyerName: invoice.buyerName,
			buyerTaxCode: invoice.buyerTaxCode,
			subtotal: invoice.subtotal,
			vatAmount: invoice.vatAmount,
			total: invoice.total,
			status: "draft",
			provider: invoice.provider,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertEInvoice(replacement);
		this.store.updateEInvoice({
			...invoice,
			status: "replaced",
			replacedById: replacement.id,
			updatedAt: now,
		});
		this.audit(
			tenantId,
			options,
			"integrations-invoicing.einvoice-replaced",
			invoice.id,
			{ replacementId: replacement.id },
		);
		return replacement;
	}

	// ── Internals ───────────────────────────────────────────────────────

	// ── EINV-CASHREG-01: cash registers (Phase-2 Batch 10) ──────────

	createCashRegister(
		tenantId: string,
		input: {
			code: string;
			name: string;
			warehouseId: string;
			provider?: string;
			series?: string;
		},
		options: CallOptions = {},
	): CashRegister {
		const code = assertNonEmptyString(input.code, "code").toUpperCase();
		if (this.store.findCashRegisterByCode(tenantId, code)) {
			throw new ApiError(
				"CASH_REGISTER_CODE_TAKEN",
				`Cash register code already exists: ${code}`,
				409,
			);
		}
		const now = Date.now();
		const register: CashRegister = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			code,
			name: assertNonEmptyString(input.name, "name"),
			warehouseId: assertNonEmptyString(input.warehouseId, "warehouseId"),
			provider:
				input.provider ??
				getStringSetting(
					tenantId,
					"einvoice.defaultProvider",
					DEFAULT_EINVOICE_PROVIDER,
				),
			series:
				input.series ??
				getStringSetting(tenantId, "einvoice.defaultSeries", DEFAULT_SERIES),
			status: "active",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCashRegister(register);
		this.audit(
			tenantId,
			options,
			"integrations.cash-register-created",
			register.id,
			{ code, warehouseId: register.warehouseId },
		);
		return register;
	}

	listCashRegisters(
		tenantId: string,
		filter: { status?: "active" | "inactive" } = {},
	): CashRegister[] {
		return this.store
			.listCashRegisters(tenantId)
			.filter(
				(register) =>
					filter.status === undefined ||
					register.status === filter.status,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getCashRegister(tenantId: string, registerId: string): CashRegister {
		const register = this.store.findCashRegister(tenantId, registerId);
		if (!register)
			throw new ApiError(
				"CASH_REGISTER_NOT_FOUND",
				"Cash register not found",
				404,
			);
		return register;
	}

	updateCashRegister(
		tenantId: string,
		registerId: string,
		input: {
			name?: string;
			provider?: string;
			series?: string;
			status?: "active" | "inactive";
		},
		options: CallOptions = {},
	): CashRegister {
		const current = this.getCashRegister(tenantId, registerId);
		const updated: CashRegister = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			provider: input.provider ?? current.provider,
			series: input.series ?? current.series,
			status: input.status ?? current.status,
			updatedAt: Date.now(),
		};
		this.store.updateCashRegister(updated);
		this.audit(
			tenantId,
			options,
			"integrations.cash-register-updated",
			updated.id,
			{ status: updated.status },
		);
		return updated;
	}

	/**
	 * Create (and immediately transmit) the tax-report batch for one
	 * register + period. Idempotent by (register, period): when a
	 * batch already exists for the period it is returned as-is — a
	 * transmitted period is never reported twice, and a failed one is
	 * resumed through the retry endpoint, not by re-creating.
	 */
	createCashRegisterBatch(
		tenantId: string,
		registerId: string,
		input: { periodStart: string; periodEnd: string },
		options: CallOptions = {},
	): CashRegisterBatch {
		const register = this.getCashRegister(tenantId, registerId);
		if (register.status !== "active") {
			throw new ApiError(
				"CASH_REGISTER_INACTIVE",
				"Cash register is inactive",
				409,
			);
		}
		const periodStart = assertPeriodDate(input.periodStart, "periodStart");
		const periodEnd = assertPeriodDate(input.periodEnd, "periodEnd");
		if (periodEnd < periodStart) {
			throw new ApiError(
				"INVALID_PERIOD",
				"periodEnd must not be before periodStart",
				400,
			);
		}
		const existing = this.store.findCashRegisterBatchByPeriod(
			tenantId,
			register.id,
			periodStart,
			periodEnd,
		);
		if (existing) return existing;
		if (!this.cashRegisterSales) {
			throw new ApiError(
				"CASH_REGISTER_SALES_SOURCE_MISSING",
				"No POS sales source is wired for cash-register reporting",
				409,
			);
		}
		const summary = this.cashRegisterSales.summarizeRegisterSales(
			tenantId,
			register.warehouseId,
			Date.parse(`${periodStart}T00:00:00Z`),
			Date.parse(`${periodEnd}T23:59:59.999Z`),
		);
		const payload: CashRegisterBatchPayload = {
			registerCode: register.code,
			series: register.series,
			periodStart,
			periodEnd,
			orderCount: summary.orderCount,
			subtotal: summary.subtotal,
			vatAmount: summary.vatAmount,
			total: summary.total,
			currency: "VND",
			orderIds: summary.orderIds,
		};
		const now = Date.now();
		const batch: CashRegisterBatch = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			registerId: register.id,
			number: `CRB-${String(this.store.nextCashRegisterBatchSequence(tenantId)).padStart(4, "0")}`,
			periodStart,
			periodEnd,
			orderCount: summary.orderCount,
			subtotal: summary.subtotal,
			vatAmount: summary.vatAmount,
			total: summary.total,
			payload,
			status: "failed",
			attempts: 0,
			lastAttemptAt: now,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCashRegisterBatch(batch);
		return this.transmitCashRegisterBatch(batch, options);
	}

	listCashRegisterBatches(
		tenantId: string,
		registerId: string,
	): CashRegisterBatch[] {
		this.getCashRegister(tenantId, registerId);
		return this.store
			.listCashRegisterBatches(tenantId)
			.filter((batch) => batch.registerId === registerId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getCashRegisterBatch(
		tenantId: string,
		registerId: string,
		batchId: string,
	): CashRegisterBatch {
		this.getCashRegister(tenantId, registerId);
		const batch = this.store.findCashRegisterBatch(tenantId, batchId);
		if (!batch || batch.registerId !== registerId)
			throw new ApiError(
				"CASH_REGISTER_BATCH_NOT_FOUND",
				"Cash register batch not found",
				404,
			);
		return batch;
	}

	/**
	 * Re-transmit a failed batch. The payload and the idempotency key
	 * are the original ones, so a provider that actually received the
	 * first attempt dedupes on its side — a retry can never produce a
	 * second report for the period.
	 */
	retryCashRegisterBatch(
		tenantId: string,
		registerId: string,
		batchId: string,
		options: CallOptions = {},
	): CashRegisterBatch {
		const batch = this.getCashRegisterBatch(tenantId, registerId, batchId);
		if (batch.status === "transmitted") return batch;
		return this.transmitCashRegisterBatch(batch, options);
	}

	/** One transmission attempt; the outcome is recorded on the batch. */
	private transmitCashRegisterBatch(
		batch: CashRegisterBatch,
		options: CallOptions,
	): CashRegisterBatch {
		const register = this.getCashRegister(batch.tenantId, batch.registerId);
		const idempotencyKey = `${register.code}:${batch.periodStart}:${batch.periodEnd}`;
		const attemptedAt = Date.now();
		let updated: CashRegisterBatch;
		try {
			const result = this.cashRegisterAdapter.transmit({
				idempotencyKey,
				payload: batch.payload,
			});
			updated = {
				...batch,
				status: "transmitted",
				providerReference: result.providerReference,
				attempts: batch.attempts + 1,
				lastError: undefined,
				lastAttemptAt: attemptedAt,
				transmittedAt: attemptedAt,
				updatedAt: attemptedAt,
			};
		} catch (error) {
			updated = {
				...batch,
				status: "failed",
				attempts: batch.attempts + 1,
				lastError:
					error instanceof Error
						? error.message
						: "Transmission failed",
				lastAttemptAt: attemptedAt,
				updatedAt: attemptedAt,
			};
		}
		this.store.updateCashRegisterBatch(updated);
		this.audit(
			batch.tenantId,
			options,
			updated.status === "transmitted"
				? "integrations.cash-register-batch-transmitted"
				: "integrations.cash-register-batch-failed",
			updated.id,
			{
				number: updated.number,
				registerCode: register.code,
				periodStart: updated.periodStart,
				periodEnd: updated.periodEnd,
				total: updated.total,
				attempts: updated.attempts,
				providerReference: updated.providerReference,
			},
		);
		if (
			updated.status === "transmitted" &&
			updated.providerReference &&
			this.deps.outbox &&
			options.correlationId
		) {
			this.deps.outbox.append({
				type: "int.cash-register-batch-transmitted",
				tenantId: updated.tenantId,
				correlationId: options.correlationId,
				actorId: options.actorId,
				payload: {
					batchId: updated.id,
					batchNumber: updated.number,
					registerId: register.id,
					registerCode: register.code,
					periodStart: updated.periodStart,
					periodEnd: updated.periodEnd,
					orderCount: updated.orderCount,
					total: updated.total,
					providerReference: updated.providerReference,
					idempotencyKey,
				},
			});
		}
		return updated;
	}


	// ── Integration health (INT-UP26) ─────────────────────────────────

	/**
	 * INT-UP26: one health view per provider (cash registers roll up
	 * under their tax-reporting provider): failed transmission
	 * batches with attempts and the latest error, draft e-invoices
	 * older than 24h, and gateway payments pending longer than
	 * 30 minutes. `needsAction` plus Vietnamese suggested actions
	 * tell the operator exactly what to do today — in particular,
	 * failed cash-register batches must be retried the same day so
	 * the tax report is not late.
	 */
	getIntegrationHealth(
		tenantId: string,
		now: number = Date.now(),
	): IntegrationHealthReport {
		const byProvider = new Map<string, ProviderHealth>();
		const ensure = (provider: string): ProviderHealth => {
			let health = byProvider.get(provider);
			if (!health) {
				health = {
					provider,
					kinds: [],
					configured: false,
					registers: [],
					failedBatches: [],
					failedBatchCount: 0,
					failedBatchAttempts: 0,
					overdueDraftInvoices: [],
					overdueDraftCount: 0,
					overduePendingPayments: [],
					overduePendingCount: 0,
					needsAction: false,
					suggestedActions: [],
				};
				byProvider.set(provider, health);
			}
			return health;
		};
		for (const config of this.store.listProviders(tenantId)) {
			const health = ensure(config.provider);
			if (!health.kinds.includes(config.kind)) health.kinds.push(config.kind);
			if (config.active) health.configured = true;
		}
		const registers = this.store.listCashRegisters(tenantId);
		const registerById = new Map(registers.map((r) => [r.id, r]));
		for (const register of registers) {
			ensure(register.provider).registers.push({
				registerId: register.id,
				code: register.code,
				status: register.status,
			});
		}
		for (const batch of this.store.listCashRegisterBatches(tenantId)) {
			if (batch.status !== "failed") continue;
			const register = registerById.get(batch.registerId);
			const health = ensure(register?.provider ?? "unknown");
			health.failedBatches.push({
				batchId: batch.id,
				number: batch.number,
				registerId: batch.registerId,
				registerCode: register?.code,
				periodStart: batch.periodStart,
				periodEnd: batch.periodEnd,
				attempts: batch.attempts,
				lastError: batch.lastError,
				lastAttemptAt: batch.lastAttemptAt,
			});
		}
		const draftOverdueMs =
			getNumberSetting(
				tenantId,
				"einvoice.draftOverdueHours",
				DRAFT_EINVOICE_OVERDUE_MS / 3_600_000,
			) * 3_600_000;
		const pendingOverdueMs =
			getNumberSetting(
				tenantId,
				"einvoice.pendingPaymentOverdueMinutes",
				PENDING_PAYMENT_OVERDUE_MS / 60_000,
			) * 60_000;
		for (const invoice of this.store.listEInvoices(tenantId)) {
			if (invoice.status !== "draft") continue;
			if (now - invoice.createdAt <= draftOverdueMs) continue;
			ensure(invoice.provider).overdueDraftInvoices.push({
				einvoiceId: invoice.id,
				series: invoice.series,
				sourceType: invoice.sourceType,
				sourceId: invoice.sourceId,
				total: invoice.total,
				createdAt: invoice.createdAt,
				ageHours:
					Math.round(((now - invoice.createdAt) / 3_600_000) * 10) / 10,
			});
		}
		for (const tx of this.store.listTransactions(tenantId)) {
			if (tx.status !== "pending") continue;
			if (now - tx.createdAt <= pendingOverdueMs) continue;
			ensure(tx.provider).overduePendingPayments.push({
				transactionId: tx.id,
				number: tx.number,
				amount: tx.amount,
				providerReference: tx.providerReference,
				createdAt: tx.createdAt,
				ageMinutes: Math.floor((now - tx.createdAt) / 60_000),
			});
		}
		const providers = [...byProvider.values()].sort((a, b) =>
			a.provider < b.provider ? -1 : a.provider > b.provider ? 1 : 0,
		);
		for (const health of providers) {
			health.failedBatches.sort((a, b) => b.lastAttemptAt - a.lastAttemptAt);
			health.failedBatchCount = health.failedBatches.length;
			health.failedBatchAttempts = health.failedBatches.reduce(
				(sum, batch) => sum + batch.attempts,
				0,
			);
			health.lastError = health.failedBatches[0]?.lastError;
			health.overdueDraftInvoices.sort((a, b) => a.createdAt - b.createdAt);
			health.overdueDraftCount = health.overdueDraftInvoices.length;
			health.overduePendingPayments.sort((a, b) => a.createdAt - b.createdAt);
			health.overduePendingCount = health.overduePendingPayments.length;
			if (health.failedBatchCount > 0) {
				health.suggestedActions.push(
					`Resend ${health.failedBatchCount} failed cash-register data batches today (last error: ${health.lastError ?? "unknown"})`,
				);
			}
			if (health.overdueDraftCount > 0) {
				health.suggestedActions.push(
					`Issue or cancel ${health.overdueDraftCount} draft e-invoices older than 24 hours`,
				);
			}
			if (health.overduePendingCount > 0) {
				health.suggestedActions.push(
					`Check the status of ${health.overduePendingCount} payments pending over 30 minutes with the provider and reconcile again`,
				);
			}
			health.needsAction = health.suggestedActions.length > 0;
		}
		const totals = {
			failedBatches: providers.reduce(
				(sum, h) => sum + h.failedBatchCount,
				0,
			),
			overdueDraftInvoices: providers.reduce(
				(sum, h) => sum + h.overdueDraftCount,
				0,
			),
			overduePendingPayments: providers.reduce(
				(sum, h) => sum + h.overduePendingCount,
				0,
			),
			providersNeedingAction: providers.filter((h) => h.needsAction).length,
		};
		return {
			generatedAt: now,
			thresholds: {
				draftInvoiceOverdueHours: draftOverdueMs / 3_600_000,
				pendingPaymentOverdueMinutes: pendingOverdueMs / 60_000,
			},
			needsAction: totals.providersNeedingAction > 0,
			totals,
			providers,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "integrations-invoicing",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
