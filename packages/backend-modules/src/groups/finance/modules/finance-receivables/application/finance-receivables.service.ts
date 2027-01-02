import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	assertNumber,
	createCorrelationId,
	paginate,
	parsePageQuery,
	percentOf,
	divideTo,
	allocateAmount,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
	B2bInvoiceIssuedPayload,
	DomainEventEnvelope,
	LogisticsCodReconciledPayload,
	PurGoodsReturnedPayload,
} from "@mer/backend-platform/src/events/event-registry";
import { AccountingService, periodOf } from "../../accounting/public";
import {
	AGING_BUCKETS,
	agencyCommission,
	bucketFor,
	outstandingOf,
	reminderTierFor,
} from "../domain/finance-receivables";
import type {
	AgencyCollection,
	CashflowBreakdown,
	CashflowBreakdownGroup,
	CashflowForecast,
	CashflowGranularity,
	CashflowTimeSeries,
	AgencyPartner,
	AgencySettlementRun,
	AgingBucket,
	BankStatementLine,
	DebtReminderChannel,
	DebtReminderLog,
	DebtReminderRule,
	DebtReminderTier,
	FinanceDirection,
	FinanceDocument,
	FinanceDocumentStatus,
	FinancePayment,
	InstallmentContract,
	InstallmentContractStatus,
	InstallmentPeriod,
	InstallmentSource,
	PaymentAllocation,
	PaymentDirection,
	PaymentMethod,
} from "../domain/finance-receivables";
import type { DebtReminderNotifier } from "./debt-reminder-notifier";
import { MockDebtReminderNotifier } from "./debt-reminder-notifier";
import type { FinanceReceivablesStore } from "./finance-receivables-store";

export interface FinanceReceivablesServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	accounting: AccountingService;
	/** Debt-reminder delivery seam; defaults to the mock sender. */
	notifier?: DebtReminderNotifier;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface CreateDocumentInput {
	sourceType: string;
	sourceId: string;
	counterpartyId: string;
	issueDate?: number;
	dueDate: number;
	subtotal: number;
	vatAmount: number;
}

export interface CreateInstallmentContractInput {
	source: InstallmentSource;
	provider: string;
	flatFeePercent?: number;
	orderReference: string;
	customerId: string;
	goodsAmount: number;
	downPayment?: number;
	termMonths: number;
	/** Epoch milliseconds of the first period's due date; defaults to
	 * one month after creation. */
	firstDueDate?: number;
}

export interface AgingReport {
	asOf: number;
	receivables: Record<AgingBucket, number> & { total: number };
	payables: Record<AgingBucket, number> & { total: number };
	documents: {
		documentId: string;
		direction: FinanceDirection;
		counterpartyId: string;
		dueDate: number;
		outstanding: number;
		bucket: AgingBucket;
	}[];
}

const DAY_MS = 86_400_000;
/** Input VAT account (Vietnamese chart): deductible VAT on purchases. */
const INPUT_VAT_ACCOUNT = "133";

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
	if (amount <= 0)
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be greater than zero`,
			400,
		);
	return amount;
}

function statusFor(document: FinanceDocument): FinanceDocumentStatus {
	if (document.status === "void") return "void";
	if (document.paidAmount <= 0) return "open";
	if (document.paidAmount >= document.total) return "paid";
	return "partially-paid";
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * Finance receivables application service (FIN): the AR/AP subledger.
 *
 * Documents are created from source events — `pur.goods-received`
 * builds a payable (and the purchase journal Dr 156 / Dr 133 / Cr 331),
 * `b2b.invoice-issued` builds a receivable. Payments allocate across
 * documents, never beyond what is owed, and post their own journal
 * (Dr 111/112 – Cr 131 for receipts, Dr 331 – Cr 111/112 for payments
 * out) idempotently by payment id. Aging and a reduced bank
 * reconciliation sit on top of the same records.
 */
export class FinanceReceivablesService {
	constructor(
		private readonly store: FinanceReceivablesStore,
		private readonly deps: FinanceReceivablesServiceDeps,
	) {}

	/**
	 * Subscribes the event handlers that build the subledger from other
	 * modules' facts. Registration is idempotent per outbox instance
	 * (the POS checkout pattern); handlers are safe to re-deliver
	 * because document creation and journals key off the source id.
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("pur.goods-received", (envelope) => {
			this.handleGoodsReceived(
				envelope as DomainEventEnvelope<"pur.goods-received">,
			);
		});
		outbox.subscribe("pur.goods-returned", (envelope) => {
			this.handleGoodsReturned(
				envelope as DomainEventEnvelope<"pur.goods-returned">,
			);
		});
		outbox.subscribe("b2b.invoice-issued", (envelope) => {
			this.handleInvoiceIssued(
				envelope as DomainEventEnvelope<"b2b.invoice-issued">,
			);
		});
		outbox.subscribe("logistics.cod-reconciled", (envelope) => {
			this.handleCodReconciled(
				envelope as DomainEventEnvelope<"logistics.cod-reconciled">,
			);
		});
	}

	// ── Documents ───────────────────────────────────────────────────────

	createReceivable(
		tenantId: string,
		input: CreateDocumentInput,
		options: CallOptions = {},
	): FinanceDocument {
		return this.createDocument(tenantId, "receivable", input, options);
	}

	createPayable(
		tenantId: string,
		input: CreateDocumentInput,
		options: CallOptions = {},
	): FinanceDocument {
		return this.createDocument(tenantId, "payable", input, options);
	}

	/**
	 * Creates a finance document. Idempotent by (sourceType, sourceId):
	 * re-delivering the source event returns the existing document.
	 */
	private createDocument(
		tenantId: string,
		direction: FinanceDirection,
		input: CreateDocumentInput,
		options: CallOptions,
	): FinanceDocument {
		const sourceType = assertNonEmptyString(input.sourceType, "sourceType");
		const sourceId = assertNonEmptyString(input.sourceId, "sourceId");
		const existing = this.store.findDocumentBySource(
			tenantId,
			sourceType,
			sourceId,
		);
		if (existing) {
			if (existing.direction !== direction) {
				throw new ApiError(
					"DOCUMENT_SOURCE_CONFLICT",
					`Source ${sourceType}/${sourceId} already created a ${existing.direction}`,
					409,
				);
			}
			return existing;
		}
		const subtotal = assertMoney(input.subtotal, "subtotal");
		const vatAmount = assertMoney(input.vatAmount, "vatAmount");
		if (!Number.isFinite(input.dueDate)) {
			throw new ApiError(
				"INVALID_DUE_DATE",
				"dueDate must be an epoch-millisecond timestamp",
				400,
			);
		}
		const document: FinanceDocument = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			direction,
			sourceType,
			sourceId,
			counterpartyId: assertNonEmptyString(
				input.counterpartyId,
				"counterpartyId",
			),
			issueDate: input.issueDate ?? Date.now(),
			dueDate: input.dueDate,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			paidAmount: 0,
			status: "open",
			createdAt: Date.now(),
		};
		this.store.insertDocument(document);
		this.audit(
			options,
			document.tenantId,
			direction === "receivable"
				? "finance.receivable-created"
				: "finance.payable-created",
			"finance-document",
			document.id,
			this.documentSnapshot(document),
		);
		return document;
	}

	getDocument(tenantId: string, documentId: string): FinanceDocument {
		const document = this.store.findDocument(tenantId, documentId);
		if (!document)
			throw new ApiError(
				"FINANCE_DOCUMENT_NOT_FOUND",
				"Finance document not found",
				404,
			);
		return document;
	}

	getDocumentBySource(
		tenantId: string,
		sourceType: string,
		sourceId: string,
	): FinanceDocument | undefined {
		return this.store.findDocumentBySource(tenantId, sourceType, sourceId);
	}

	/**
	 * Cash in/out/net chart series by day/week/month/quarter/year
	 * from real payments, alongside receivable/payable documents
	 * issued in each bucket (void excluded). Read-only.
	 */
	getCashflowTimeSeries(
		tenantId: string,
		input: {
			granularity?: string;
			from?: string;
			to?: string;
			counterpartyId?: string;
			method?: string;
		} = {},
	): CashflowTimeSeries {
		const granularity = assertCashflowGranularity(input.granularity);
		const range = resolveCashflowRange(input, granularity);
		const buckets = buildCashflowBuckets(range, granularity);
		const indexByKey = new Map(buckets.map((b, i) => [b.key, i]));
		const method = assertCashflowMethod(input.method);
		const data = {
			cashIn: buckets.map(() => 0),
			cashOut: buckets.map(() => 0),
			netCash: buckets.map(() => 0),
			receivableIssued: buckets.map(() => 0),
			payableIssued: buckets.map(() => 0),
		};
		const add = (series: number[], index: number, amount: number) => {
			series[index] = (series[index] ?? 0) + amount;
		};
		for (const payment of this.store.listPayments(tenantId)) {
			if (payment.createdAt < range.from || payment.createdAt >= range.to)
				continue;
			if (
				input.counterpartyId &&
				payment.counterpartyId !== input.counterpartyId
			)
				continue;
			if (method && payment.method !== method) continue;
			const index = indexByKey.get(
				cashflowBucketKey(payment.createdAt, granularity),
			);
			if (index === undefined) continue;
			if (payment.direction === "in") {
				add(data.cashIn, index, payment.amount);
				add(data.netCash, index, payment.amount);
			} else {
				add(data.cashOut, index, payment.amount);
				add(data.netCash, index, -payment.amount);
			}
		}
		for (const document of this.store.listDocuments(tenantId)) {
			if (document.status === "void") continue;
			if (document.issueDate < range.from || document.issueDate >= range.to)
				continue;
			if (
				input.counterpartyId &&
				document.counterpartyId !== input.counterpartyId
			)
				continue;
			const index = indexByKey.get(
				cashflowBucketKey(document.issueDate, granularity),
			);
			if (index === undefined) continue;
			add(
				document.direction === "receivable"
					? data.receivableIssued
					: data.payableIssued,
				index,
				document.total,
			);
		}
		const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
		return {
			granularity,
			timezone: "UTC",
			range,
			categories: buckets,
			series: (
				[
					"cashIn",
					"cashOut",
					"netCash",
					"receivableIssued",
					"payableIssued",
				] as const
			).map((key) => ({ key, unit: "VND" as const, data: data[key] })),
			totals: {
				cashIn: sum(data.cashIn),
				cashOut: sum(data.cashOut),
				netCash: sum(data.netCash),
				receivableIssued: sum(data.receivableIssued),
				payableIssued: sum(data.payableIssued),
			},
		};
	}

	/**
	 * Cashflow breakdown for donut/bar: payment amount by method, or
	 * document total by status/direction (void excluded), in range.
	 */
	getCashflowBreakdown(
		tenantId: string,
		input: { groupBy?: string; from?: string; to?: string } = {},
	): CashflowBreakdown {
		const groupBy = assertCashflowBreakdownGroup(input.groupBy);
		const range = resolveCashflowRange(input, "day");
		const counts = new Map<string, number>();
		let total = 0;
		const bump = (key: string, amount: number) => {
			counts.set(key, (counts.get(key) ?? 0) + amount);
			total += amount;
		};
		if (groupBy === "paymentMethod") {
			for (const payment of this.store.listPayments(tenantId)) {
				if (payment.createdAt < range.from || payment.createdAt >= range.to)
					continue;
				bump(payment.method, payment.amount);
			}
		} else {
			for (const document of this.store.listDocuments(tenantId)) {
				if (document.status === "void") continue;
				if (document.issueDate < range.from || document.issueDate >= range.to)
					continue;
				bump(
					groupBy === "documentStatus" ? document.status : document.direction,
					document.total,
				);
			}
		}
		const order: readonly string[] =
			groupBy === "paymentMethod"
				? ["cash", "bank-transfer"]
				: groupBy === "documentStatus"
					? ["open", "partially-paid", "paid"]
					: ["receivable", "payable"];
		const items = order
			.filter((key) => (counts.get(key) ?? 0) > 0)
			.map((key) => {
				const value = counts.get(key) ?? 0;
				return {
					key,
					value,
					percent: total === 0 ? 0 : divideTo(value * 100, total, 1),
				};
			});
		return {
			groupBy,
			range,
			labels: items.map((item) => item.key),
			series: items.map((item) => item.value),
			items,
			total,
		};
	}

	listDocuments(
		tenantId: string,
		filter: {
			direction?: FinanceDirection;
			status?: FinanceDocumentStatus;
			counterpartyId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<FinanceDocument> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listDocuments(tenantId)
			.filter((document) => {
				if (
					filter.direction !== undefined &&
					document.direction !== filter.direction
				)
					return false;
				if (
					filter.status !== undefined &&
					document.status !== filter.status
				)
					return false;
				if (
					filter.counterpartyId !== undefined &&
					document.counterpartyId !== filter.counterpartyId
				)
					return false;
				return true;
			})
			.sort((a, b) => a.dueDate - b.dueDate);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	listReceivables(
		tenantId: string,
		filter: {
			status?: FinanceDocumentStatus;
			counterpartyId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<FinanceDocument> {
		return this.listDocuments(
			tenantId,
			{ ...filter, direction: "receivable" },
			pageInput,
		);
	}

	listPayables(
		tenantId: string,
		filter: {
			status?: FinanceDocumentStatus;
			counterpartyId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<FinanceDocument> {
		return this.listDocuments(
			tenantId,
			{ ...filter, direction: "payable" },
			pageInput,
		);
	}

	// ── Event handlers ──────────────────────────────────────────────────

	/**
	 * pur.goods-received → accounts payable + purchase journal.
	 * The payable's due date follows the supplier's payment terms from
	 * the event payload. Both the document and the journal are keyed by
	 * the receipt id, so re-delivery changes nothing.
	 */
	handleGoodsReceived(
		envelope: DomainEventEnvelope<"pur.goods-received">,
	): FinanceDocument {
		const payload = envelope.payload;
		const occurredAt = envelope.occurredAt;
		const document = this.createPayable(
			envelope.tenantId,
			{
				sourceType: "goods-receipt",
				sourceId: payload.receiptId,
				counterpartyId: payload.supplierId,
				issueDate: Number.isFinite(occurredAt)
					? occurredAt
					: Date.now(),
				dueDate:
					(Number.isFinite(occurredAt) ? occurredAt : Date.now()) +
					payload.paymentTermDays * DAY_MS,
				subtotal: payload.subtotal,
				vatAmount: payload.vatAmount,
			},
			{
				actorId: envelope.actorId,
				correlationId: envelope.correlationId,
				// No emitSideEffects:false here: createDocument's only
				// side effect is the audit entry, and the finance
				// document's own history must show its creation even
				// though another module's event triggered it.
			},
		);
		this.postGoodsReceiptJournal(
			envelope.tenantId,
			{
				receiptId: payload.receiptId,
				subtotal: payload.subtotal,
				vatAmount: payload.vatAmount,
				total: payload.total,
			},
			{
				actorId: envelope.actorId,
				correlationId: envelope.correlationId,
			},
		);
		return document;
	}


	/**
	 * pur.goods-returned → payable offset + reverse journal (MER-025).
	 * The return value first settles the supplier's open payables
	 * oldest-due first (paidAmount is the settled amount, cash or
	 * offset); any excess — the payable was already paid — becomes a
	 * receivable the supplier owes back. The journal reverses the
	 * purchase: Dr 331 / Cr 156 / Cr 133 (VAT capitalised into 156
	 * when 133 is unavailable, mirroring the receipt journal).
	 * Idempotent by return id through the journal reference: a
	 * re-delivery changes nothing.
	 */
	handleGoodsReturned(
		envelope: DomainEventEnvelope<"pur.goods-returned">,
	): {
		offsetAmount: number;
		receivable?: FinanceDocument;
		alreadyApplied: boolean;
	} {
		const payload: PurGoodsReturnedPayload = envelope.payload;
		const tenantId = envelope.tenantId;
		const subtotal = assertMoney(payload.subtotal, "subtotal");
		const vatAmount = assertMoney(payload.vatAmount, "vatAmount");
		const total = assertPositiveMoney(payload.total, "total");
		if (subtotal + vatAmount !== total) {
			throw new ApiError(
				"RETURN_TOTAL_MISMATCH",
				"Return total must equal subtotal + vatAmount",
				400,
				{ subtotal, vatAmount, total },
			);
		}
		const existingJournal = this.deps.accounting.listEntries(tenantId, {
			referenceType: "goods-returned",
			referenceId: payload.returnId,
		});
		if (existingJournal.total > 0) {
			return {
				offsetAmount: 0,
				receivable: this.getDocumentBySource(
					tenantId,
					"supplier-return",
					payload.returnId,
				),
				alreadyApplied: true,
			};
		}
		// Pre-flight the journal before touching the subledger: a
		// locked period must refuse the whole offset, not half of it.
		if (
			this.deps.accounting.isPeriodLocked(tenantId, periodOf(Date.now()))
		) {
			throw new ApiError(
				"PERIOD_LOCKED",
				"The current accounting period is locked",
				409,
			);
		}
		const options: CallOptions = {
			actorId: envelope.actorId,
			correlationId: envelope.correlationId,
		};
		let remaining = total;
		const openPayables = this.store
			.listDocuments(tenantId)
			.filter(
				(document) =>
					document.direction === "payable" &&
					document.counterpartyId === payload.supplierId &&
					document.status !== "void" &&
					outstandingOf(document) > 0,
			)
			.sort(
				(a, b) => a.dueDate - b.dueDate || a.createdAt - b.createdAt,
			);
		for (const document of openPayables) {
			if (remaining === 0) break;
			const offset = Math.min(remaining, outstandingOf(document));
			const updated: FinanceDocument = {
				...document,
				paidAmount: document.paidAmount + offset,
			};
			updated.status = statusFor(updated);
			this.store.updateDocument(updated);
			this.audit(
				options,
				tenantId,
				"finance.payable-offset-by-return",
				"finance-document",
				document.id,
				{
					...this.documentSnapshot(updated),
					returnId: payload.returnId,
					offsetAmount: offset,
				},
				this.documentSnapshot(document),
			);
			remaining -= offset;
		}
		let receivable: FinanceDocument | undefined;
		if (remaining > 0) {
			const split = allocateAmount(remaining, [subtotal, vatAmount]);
			const [excessSubtotal, excessVat] = split.ok
				? split.value
				: [remaining, 0];
			const issuedAt = Number.isFinite(envelope.occurredAt)
				? envelope.occurredAt
				: Date.now();
			receivable = this.createReceivable(
				tenantId,
				{
					sourceType: "supplier-return",
					sourceId: payload.returnId,
					counterpartyId: payload.supplierId,
					issueDate: issuedAt,
					dueDate: issuedAt,
					subtotal: excessSubtotal ?? remaining,
					vatAmount: excessVat ?? 0,
				},
				options,
			);
		}
		const vatSeparated =
			vatAmount > 0 && this.ensureInputVatAccount(tenantId, options);
		const lines = vatSeparated
			? [
					{ accountCode: "331", debit: total, credit: 0 },
					{ accountCode: "156", debit: 0, credit: subtotal },
					{
						accountCode: INPUT_VAT_ACCOUNT,
						debit: 0,
						credit: vatAmount,
					},
				]
			: [
					{ accountCode: "331", debit: total, credit: 0 },
					{ accountCode: "156", debit: 0, credit: total },
				];
		this.deps.accounting.postEntry(
			tenantId,
			{
				memo: `Purchase return ${payload.returnId}`,
				lines,
				referenceType: "goods-returned",
				referenceId: payload.returnId,
			},
			options,
		);
		return {
			offsetAmount: total - remaining,
			receivable,
			alreadyApplied: false,
		};
	}

	/**
	 * logistics.cod-reconciled → carrier COD receivable (Phase-2 Batch 2).
	 * The carrier owes the shop the COD its delivered shipments
	 * collected: the receivable opens for the expected amount against
	 * the carrier as counterparty, due 7 days after the reconciliation.
	 * Idempotent by reconciliation id through createDocument's source
	 * rule; the cash the carrier already handed back is settled through
	 * the normal payment flow, never by editing this document.
	 */
	handleCodReconciled(
		envelope: DomainEventEnvelope<"logistics.cod-reconciled">,
	): FinanceDocument {
		const payload: LogisticsCodReconciledPayload = envelope.payload;
		const issuedAt = envelope.occurredAt || Date.now();
		return this.createReceivable(
			envelope.tenantId,
			{
				sourceType: "logistics-cod-reconciliation",
				sourceId: payload.reconciliationId,
				counterpartyId: payload.carrierId,
				issueDate: issuedAt,
				dueDate: issuedAt + 7 * DAY_MS,
				subtotal: payload.expectedAmount,
				vatAmount: 0,
			},
			{
				actorId: envelope.actorId,
				correlationId: envelope.correlationId,
				// No emitSideEffects:false here: createDocument's only
				// side effect is the audit entry, and the finance
				// document's own history must show its creation even
				// though another module's event triggered it.
			},
		);
	}

	/** b2b.invoice-issued → accounts receivable (due date from the invoice). */
	handleInvoiceIssued(
		envelope: DomainEventEnvelope<"b2b.invoice-issued">,
	): FinanceDocument {
		const payload: B2bInvoiceIssuedPayload = envelope.payload;
		return this.createReceivable(
			envelope.tenantId,
			{
				sourceType: "b2b-invoice",
				sourceId: payload.invoiceId,
				counterpartyId: payload.customerId,
				issueDate: envelope.occurredAt || Date.now(),
				dueDate: payload.dueDate,
				subtotal: payload.subtotal,
				vatAmount: payload.vatAmount,
			},
			{
				actorId: envelope.actorId,
				correlationId: envelope.correlationId,
				// No emitSideEffects:false here: createDocument's only
				// side effect is the audit entry, and the finance
				// document's own history must show its creation even
				// though another module's event triggered it.
			},
		);
	}

	/**
	 * Ensures the tenant's chart carries the input-VAT account 133 using
	 * the accounting module's own extension mechanism (createAccount) —
	 * the accounting module itself is never modified. Returns false when
	 * the account cannot be made available.
	 */
	private ensureInputVatAccount(
		tenantId: string,
		options: CallOptions = {},
	): boolean {
		try {
			this.deps.accounting.getAccount(tenantId, INPUT_VAT_ACCOUNT);
			return true;
		} catch {
			try {
				this.deps.accounting.createAccount(
					tenantId,
					{
						code: INPUT_VAT_ACCOUNT,
						name: "VAT deductible (input VAT)",
						type: "asset",
						normalSide: "debit",
					},
					options,
				);
				return true;
			} catch (error) {
				if (
					error instanceof ApiError &&
					error.code === "ACCOUNT_CODE_TAKEN"
				)
					return true;
				return false;
			}
		}
	}

	/**
	 * Purchase journal for a goods receipt: Dr 156 goods, Dr 133 input
	 * VAT (when the amount is non-zero and the account is available),
	 * Cr 331 supplier. When 133 is unavailable the VAT is capitalised
	 * into inventory so the entry still balances. Idempotent by receipt
	 * id through the accounting module's reference rule.
	 */
	postGoodsReceiptJournal(
		tenantId: string,
		input: {
			receiptId: string;
			subtotal: number;
			vatAmount: number;
			total: number;
		},
		options: CallOptions = {},
	): void {
		const lines: { accountCode: string; debit: number; credit: number }[] =
			[];
		const vatSeparated =
			input.vatAmount > 0 &&
			this.ensureInputVatAccount(tenantId, options);
		if (vatSeparated) {
			lines.push({
				accountCode: "156",
				debit: input.subtotal,
				credit: 0,
			});
			lines.push({
				accountCode: INPUT_VAT_ACCOUNT,
				debit: input.vatAmount,
				credit: 0,
			});
		} else {
			lines.push({ accountCode: "156", debit: input.total, credit: 0 });
		}
		lines.push({ accountCode: "331", debit: 0, credit: input.total });
		this.deps.accounting.postEntry(
			tenantId,
			{
				memo: `Goods receipt ${input.receiptId}`,
				lines,
				referenceType: "goods-received",
				referenceId: input.receiptId,
			},
			{
				actorId: options.actorId,
				correlationId: options.correlationId,
				emitSideEffects: options.emitSideEffects,
			},
		);
	}

	// ── Payments ────────────────────────────────────────────────────────

	/**
	 * Records a payment and allocates it across finance documents.
	 * Allocations must sum exactly to the payment amount and may never
	 * exceed a document's outstanding balance — both are validated
	 * before anything is written. The cash journal is posted through the
	 * accounting module, idempotent by payment id, and the matching
	 * fin.payment-received / fin.payment-made event is emitted.
	 */
	recordPayment(
		tenantId: string,
		input: {
			direction: PaymentDirection;
			counterpartyId: string;
			method: PaymentMethod;
			amount: number;
			allocations: PaymentAllocation[];
			reference?: string;
		},
		options: CallOptions = {},
	): FinancePayment {
		const amount = assertPositiveMoney(input.amount, "amount");
		if (input.direction !== "in" && input.direction !== "out") {
			throw new ApiError(
				"INVALID_PAYMENT_DIRECTION",
				"direction must be 'in' or 'out'",
				400,
			);
		}
		if (input.method !== "cash" && input.method !== "bank-transfer") {
			throw new ApiError(
				"INVALID_PAYMENT_METHOD",
				"method must be 'cash' or 'bank-transfer'",
				400,
			);
		}
		if (
			!Array.isArray(input.allocations) ||
			input.allocations.length === 0
		) {
			throw new ApiError(
				"EMPTY_ALLOCATIONS",
				"A payment must allocate to at least one document",
				400,
			);
		}
		const counterpartyId = assertNonEmptyString(
			input.counterpartyId,
			"counterpartyId",
		);
		const expectedDirection: FinanceDirection =
			input.direction === "in" ? "receivable" : "payable";
		// Aggregate duplicate allocations per document first: validating
		// each line in isolation let two lines that each fit the
		// outstanding balance overpay the document together.
		const aggregated = new Map<string, number>();
		for (const allocation of input.allocations) {
			if (!allocation || typeof allocation !== "object") {
				throw new ApiError(
					"ALLOCATION_INVALID",
					"Each allocation must be an object",
					400,
				);
			}
			const allocated = assertPositiveMoney(
				allocation.amount,
				"allocation.amount",
			);
			const documentId = assertNonEmptyString(
				allocation.documentId,
				"allocation.documentId",
			);
			aggregated.set(
				documentId,
				(aggregated.get(documentId) ?? 0) + allocated,
			);
		}
		const documents = [...aggregated.entries()].map(
			([documentId, allocated]) => {
				const document = this.getDocument(tenantId, documentId);
				if (document.counterpartyId !== counterpartyId) {
					throw new ApiError(
						"ALLOCATION_COUNTERPARTY_MISMATCH",
						`Document ${document.id} belongs to a different counterparty`,
						409,
						{ documentId: document.id },
					);
				}
				if (document.direction !== expectedDirection) {
					throw new ApiError(
						"ALLOCATION_DIRECTION_MISMATCH",
						`Document ${document.id} is a ${document.direction}`,
						400,
					);
				}
				if (document.status === "paid" || document.status === "void") {
					throw new ApiError(
						"DOCUMENT_NOT_PAYABLE",
						`Document ${document.id} is ${document.status}`,
						409,
					);
				}
				if (allocated > outstandingOf(document)) {
					throw new ApiError(
						"ALLOCATION_EXCEEDS_OUTSTANDING",
						`Allocation exceeds the outstanding balance of document ${document.id}`,
						409,
						{
							documentId: document.id,
							outstanding: outstandingOf(document),
							requested: allocated,
						},
					);
				}
				return { document, amount: allocated };
			},
		);
		const allocatedTotal = documents.reduce(
			(sum, entry) => sum + entry.amount,
			0,
		);
		if (allocatedTotal !== amount) {
			throw new ApiError(
				"PAYMENT_ALLOCATION_MISMATCH",
				"Allocations must sum exactly to the payment amount",
				400,
				{
					paymentAmount: amount,
					allocatedTotal,
				},
			);
		}

		// The cash journal posts after the payment/document writes, so a
		// locked period must be refused up front — otherwise the caller
		// sees an error while the debt was already settled (no rollback).
		if (
			this.deps.accounting.isPeriodLocked(tenantId, periodOf(Date.now()))
		) {
			throw new ApiError(
				"PERIOD_LOCKED",
				"The current accounting period is locked",
				409,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const payment: FinancePayment = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			direction: input.direction,
			counterpartyId,
			method: input.method,
			amount,
			allocations: documents.map((entry) => ({
				documentId: entry.document.id,
				amount: entry.amount,
			})),
			reference: input.reference,
			actorId: options.actorId,
			correlationId,
			createdAt: Date.now(),
		};
		this.store.insertPayment(payment);
		const updatedDocuments: FinanceDocument[] = [];
		for (const entry of documents) {
			const updated: FinanceDocument = {
				...entry.document,
				paidAmount: entry.document.paidAmount + entry.amount,
			};
			updated.status = statusFor(updated);
			this.store.updateDocument(updated);
			updatedDocuments.push(updated);
		}

		const cashAccount = input.method === "cash" ? "111" : "112";
		const lines =
			input.direction === "in"
				? [
						{ accountCode: cashAccount, debit: amount, credit: 0 },
						{ accountCode: "131", debit: 0, credit: amount },
					]
				: [
						{ accountCode: "331", debit: amount, credit: 0 },
						{ accountCode: cashAccount, debit: 0, credit: amount },
					];
		this.deps.accounting.postEntry(
			tenantId,
			{
				memo:
					input.direction === "in"
						? `Customer payment ${payment.id}`
						: `Supplier payment ${payment.id}`,
				lines,
				referenceType: "fin-payment",
				referenceId: payment.id,
			},
			{ actorId: options.actorId, correlationId, emitSideEffects: false },
		);

		if (options.emitSideEffects !== false) {
			const allocations = payment.allocations.map((allocation) => ({
				documentId: allocation.documentId,
				amount: allocation.amount,
			}));
			if (input.direction === "in") {
				this.deps.outbox?.append({
					eventId: `fin.payment-received:${payment.id}`,
					type: "fin.payment-received",
					tenantId: payment.tenantId,
					correlationId,
					actorId: options.actorId,
					payload: {
						paymentId: payment.id,
						customerId: payment.counterpartyId,
						method: input.method,
						amount,
						allocations,
					},
				});
			} else {
				this.deps.outbox?.append({
					eventId: `fin.payment-made:${payment.id}`,
					type: "fin.payment-made",
					tenantId: payment.tenantId,
					correlationId,
					actorId: options.actorId,
					payload: {
						paymentId: payment.id,
						supplierId: payment.counterpartyId,
						counterpartyId: payment.counterpartyId,
						method: input.method,
						amount,
						allocations,
					},
				});
			}
			this.audit(
				{ ...options, correlationId },
				payment.tenantId,
				input.direction === "in"
					? "finance.payment-received"
					: "finance.payment-made",
				"finance-payment",
				payment.id,
				{
					direction: payment.direction,
					counterpartyId: payment.counterpartyId,
					method: payment.method,
					amount,
					reference: payment.reference ?? null,
					allocations: payment.allocations.map((allocation) => ({
						...allocation,
					})),
					documents: updatedDocuments.map((document) =>
						this.documentSnapshot(document),
					),
				},
				{
					documents: documents.map((entry) =>
						this.documentSnapshot(entry.document),
					),
				},
			);
			// Deliver to subscribers (B2B invoice status, supplier
			// portal notifications) on the shared outbox.
			void this.deps.outbox?.dispatchPending();
		}
		return payment;
	}

	getPayment(tenantId: string, paymentId: string): FinancePayment {
		const payment = this.store.findPayment(tenantId, paymentId);
		if (!payment)
			throw new ApiError("PAYMENT_NOT_FOUND", "Payment not found", 404);
		return payment;
	}

	listPayments(
		tenantId: string,
		filter: { direction?: PaymentDirection; counterpartyId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<FinancePayment> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPayments(tenantId)
			.filter((payment) => {
				if (
					filter.direction !== undefined &&
					payment.direction !== filter.direction
				)
					return false;
				if (
					filter.counterpartyId !== undefined &&
					payment.counterpartyId !== filter.counterpartyId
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

	// ── Aging ───────────────────────────────────────────────────────────

	/** Open-balance aging over both subledgers at a point in time. */
	getAging(tenantId: string, input: { asOf?: number } = {}): AgingReport {
		if (input.asOf !== undefined && !Number.isFinite(input.asOf)) {
			throw new ApiError(
				"INVALID_AS_OF",
				"asOf must be a valid number",
				400,
			);
		}
		const asOf = input.asOf ?? Date.now();
		const empty = (): Record<AgingBucket, number> & { total: number } => ({
			current: 0,
			"1-30": 0,
			"31-60": 0,
			"61-90": 0,
			"90+": 0,
			total: 0,
		});
		const receivables = empty();
		const payables = empty();
		const documents: AgingReport["documents"] = [];
		for (const document of this.store.listDocuments(tenantId)) {
			const outstanding = outstandingOf(document);
			if (outstanding <= 0 || document.status === "void") continue;
			const bucket = bucketFor(document.dueDate, asOf);
			const target =
				document.direction === "receivable" ? receivables : payables;
			target[bucket] += outstanding;
			target.total += outstanding;
			documents.push({
				documentId: document.id,
				direction: document.direction,
				counterpartyId: document.counterpartyId,
				dueDate: document.dueDate,
				outstanding,
				bucket,
			});
		}
		documents.sort((a, b) => a.dueDate - b.dueDate);
		return { asOf, receivables, payables, documents };
	}

	// ── Cashflow forecast (FIN-UP26) ──────────────────────────────────

	/**
	 * FIN-UP26: weekly cashflow forecast from open documents.
	 * Receivables are inflow, payables outflow, bucketed by due
	 * date into 7-day weeks starting now; everything already
	 * overdue lands in week 0 (it is due immediately). Void and
	 * fully-paid documents are excluded, partially-paid ones count
	 * only their outstanding remainder. `firstNegativeWeek` is the
	 * first week the cumulative net goes below zero.
	 */
	getCashflowForecast(
		tenantId: string,
		input: { weeks?: unknown } = {},
		now: number = Date.now(),
	): CashflowForecast {
		const validator = new FieldValidator();
		let weekCount = 8;
		if (input.weeks !== undefined) {
			validator.check(() => {
				weekCount = assertNumber(input.weeks, "weeks", {
					integer: true,
					min: 1,
					max: 52,
				});
			});
		}
		validator.throwIfInvalid();

		const weekMs = 7 * 86_400_000;
		const weeks: CashflowForecast["weeks"] = Array.from(
			{ length: weekCount },
			(_, index) => ({
				index,
				periodStart: now + index * weekMs,
				periodEnd: now + (index + 1) * weekMs,
				inflow: 0,
				outflow: 0,
				net: 0,
				cumulativeNet: 0,
				receivableCount: 0,
				payableCount: 0,
			}),
		);
		const beyondHorizon = { inflow: 0, outflow: 0, documentCount: 0 };
		for (const document of this.store.listDocuments(tenantId)) {
			const outstanding = outstandingOf(document);
			if (outstanding <= 0 || document.status === "void") continue;
			const index =
				document.dueDate < now
					? 0
					: Math.floor((document.dueDate - now) / weekMs);
			if (index >= weekCount) {
				if (document.direction === "receivable") {
					beyondHorizon.inflow += outstanding;
				} else {
					beyondHorizon.outflow += outstanding;
				}
				beyondHorizon.documentCount += 1;
				continue;
			}
			const week = weeks[index] as CashflowForecast["weeks"][number];
			if (document.direction === "receivable") {
				week.inflow += outstanding;
				week.receivableCount += 1;
			} else {
				week.outflow += outstanding;
				week.payableCount += 1;
			}
		}
		let cumulativeNet = 0;
		let firstNegativeWeek: number | null = null;
		for (const week of weeks) {
			week.net = week.inflow - week.outflow;
			cumulativeNet += week.net;
			week.cumulativeNet = cumulativeNet;
			if (firstNegativeWeek === null && cumulativeNet < 0) {
				firstNegativeWeek = week.index;
			}
		}
		return {
			generatedAt: now,
			weeks,
			totals: {
				inflow: weeks.reduce((sum, week) => sum + week.inflow, 0),
				outflow: weeks.reduce((sum, week) => sum + week.outflow, 0),
				net: cumulativeNet,
			},
			beyondHorizon,
			firstNegativeWeek,
		};
	}

	// ── Debt reminders (FIN-REMIND-01) ──────────────────────────────────

	/**
	 * Creates or updates a tiered reminder rule. Rules are unique per
	 * (direction, tier, offsetDays): re-posting the same triple updates
	 * the template/channel instead of duplicating the rule.
	 */
	upsertReminderRule(
		tenantId: string,
		input: {
			direction?: FinanceDirection;
			tier: DebtReminderTier;
			offsetDays?: number;
			channel: DebtReminderChannel;
			template: string;
			active?: boolean;
		},
		options: CallOptions = {},
	): DebtReminderRule {
		const direction = input.direction ?? "receivable";
		const tiers: DebtReminderTier[] = ["before-due", "due", "overdue"];
		if (!tiers.includes(input.tier)) {
			throw new ApiError(
				"INVALID_REMINDER_TIER",
				`tier must be one of ${tiers.join(", ")}`,
				400,
			);
		}
		const channels: DebtReminderChannel[] = [
			"email",
			"sms",
			"zalo",
			"internal",
		];
		if (!channels.includes(input.channel)) {
			throw new ApiError(
				"INVALID_REMINDER_CHANNEL",
				`channel must be one of ${channels.join(", ")}`,
				400,
			);
		}
		const offsetDays = input.offsetDays ?? 0;
		if (!Number.isInteger(offsetDays) || offsetDays < 0) {
			throw new ApiError(
				"INVALID_REMINDER_OFFSET",
				"offsetDays must be a non-negative integer",
				400,
			);
		}
		if (input.tier === "overdue" && offsetDays < 1) {
			throw new ApiError(
				"INVALID_REMINDER_OFFSET",
				"An overdue rule needs offsetDays of at least 1",
				400,
			);
		}
		const template = assertNonEmptyString(input.template, "template");
		const existing = this.store
			.listReminderRules(tenantId)
			.find(
				(rule) =>
					rule.direction === direction &&
					rule.tier === input.tier &&
					rule.offsetDays === offsetDays,
			);
		const now = Date.now();
		if (existing) {
			const updated: DebtReminderRule = {
				...existing,
				channel: input.channel,
				template,
				active: input.active ?? existing.active,
				updatedAt: now,
			};
			this.store.updateReminderRule(updated);
			this.audit(
				options,
				updated.tenantId,
				"finance.debt-reminder-rule-upserted",
				"debt-reminder-rule",
				updated.id,
				this.reminderRuleSnapshot(updated),
				this.reminderRuleSnapshot(existing),
			);
			return updated;
		}
		const rule: DebtReminderRule = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			direction,
			tier: input.tier,
			offsetDays,
			channel: input.channel,
			template,
			active: input.active ?? true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertReminderRule(rule);
		this.audit(
			options,
			rule.tenantId,
			"finance.debt-reminder-rule-upserted",
			"debt-reminder-rule",
			rule.id,
			this.reminderRuleSnapshot(rule),
		);
		return rule;
	}

	listReminderRules(
		tenantId: string,
		filter: { direction?: FinanceDirection } = {},
	): DebtReminderRule[] {
		return this.store
			.listReminderRules(tenantId)
			.filter(
				(rule) =>
					filter.direction === undefined ||
					rule.direction === filter.direction,
			)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	/**
	 * Evaluates every open document against the active rules and
	 * sends the reminders whose tier matches the document's age
	 * (before-due / due / overdue). Each document is reminded at most
	 * once per rule per day, so re-running the job the same day sends
	 * nothing new. Delivery goes through the notifier seam (mock
	 * sender until a provider is wired at pilot).
	 */
	runDebtReminders(
		tenantId: string,
		input: { asOf?: number; direction?: FinanceDirection } = {},
		options: CallOptions = {},
	): {
		asOf: number;
		evaluated: number;
		sent: DebtReminderLog[];
		skipped: number;
	} {
		const asOf = input.asOf ?? Date.now();
		const dayKey = new Date(asOf).toISOString().slice(0, 10);
		const rules = this.store
			.listReminderRules(tenantId)
			.filter((rule) => rule.active)
			.filter(
				(rule) =>
					input.direction === undefined ||
					rule.direction === input.direction,
			);
		const notifier = this.deps.notifier ?? new MockDebtReminderNotifier();
		const sent: DebtReminderLog[] = [];
		let evaluated = 0;
		let skipped = 0;
		for (const document of this.store.listDocuments(tenantId)) {
			const outstanding = outstandingOf(document);
			if (outstanding <= 0 || document.status === "void") continue;
			if (
				input.direction !== undefined &&
				document.direction !== input.direction
			)
				continue;
			evaluated += 1;
			const { tier, days } = reminderTierFor(document.dueDate, asOf);
			const candidates = rules
				.filter(
					(rule) =>
						rule.direction === document.direction &&
						rule.tier === tier,
				)
				.filter((rule) => {
					if (tier === "before-due") return days <= rule.offsetDays;
					if (tier === "overdue") return days >= rule.offsetDays;
					return true;
				})
				.sort((a, b) =>
					tier === "before-due"
						? a.offsetDays - b.offsetDays
						: b.offsetDays - a.offsetDays,
				);
			const rule = candidates[0];
			if (!rule) continue;
			const idempotencyKey = `${document.id}|${rule.id}|${dayKey}`;
			if (this.store.findReminderLogByKey(tenantId, idempotencyKey)) {
				skipped += 1;
				continue;
			}
			const renderedMessage = rule.template
				.replaceAll("{counterpartyId}", document.counterpartyId)
				.replaceAll("{amount}", String(outstanding))
				.replaceAll(
					"{dueDate}",
					new Date(document.dueDate).toISOString().slice(0, 10),
				)
				.replaceAll("{days}", String(days))
				.replaceAll("{documentId}", document.id);
			const result = notifier.send({
				channel: rule.channel,
				counterpartyId: document.counterpartyId,
				message: renderedMessage,
			});
			const correlationId =
				options.correlationId ?? createCorrelationId();
			const log: DebtReminderLog = {
				id: randomUUID(),
				tenantId: document.tenantId,
				ruleId: rule.id,
				documentId: document.id,
				counterpartyId: document.counterpartyId,
				direction: document.direction,
				tier,
				channel: rule.channel,
				outstanding,
				renderedMessage,
				status: result.delivered ? "sent" : "failed",
				idempotencyKey,
				correlationId,
				sentAt: Date.now(),
			};
			this.store.insertReminderLog(log);
			sent.push(log);
			if (options.emitSideEffects !== false) {
				this.audit(
					{ ...options, correlationId },
					log.tenantId,
					"finance.debt-reminder-sent",
					"finance-document",
					document.id,
					{
						ruleId: rule.id,
						counterpartyId: document.counterpartyId,
						direction: document.direction,
						tier,
						channel: rule.channel,
						outstanding,
						status: log.status,
					},
				);
				this.deps.outbox?.append({
					eventId: `finance.debt-reminder-sent:${log.id}`,
					type: "finance.debt-reminder-sent",
					tenantId: log.tenantId,
					correlationId,
					actorId: options.actorId,
					payload: {
						logId: log.id,
						documentId: document.id,
						counterpartyId: document.counterpartyId,
						direction: document.direction,
						tier,
						channel: rule.channel,
						outstanding,
					},
				});
			}
		}
		return { asOf, evaluated, sent, skipped };
	}

	listReminderLog(
		tenantId: string,
		filter: {
			documentId?: string;
			counterpartyId?: string;
			tier?: DebtReminderTier;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<DebtReminderLog> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listReminderLogs(tenantId)
			.filter((log) => {
				if (
					filter.documentId !== undefined &&
					log.documentId !== filter.documentId
				)
					return false;
				if (
					filter.counterpartyId !== undefined &&
					log.counterpartyId !== filter.counterpartyId
				)
					return false;
				if (filter.tier !== undefined && log.tier !== filter.tier)
					return false;
				return true;
			})
			.sort((a, b) => b.sentAt - a.sentAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Bank reconciliation (reduced) ──────────────────────────────────

	importStatementLines(
		tenantId: string,
		lines: {
			date: number;
			amount: number;
			reference?: string;
			description?: string;
		}[],
		options: CallOptions = {},
	): BankStatementLine[] {
		if (!Array.isArray(lines) || lines.length === 0) {
			throw new ApiError(
				"EMPTY_STATEMENT",
				"At least one statement line is required",
				400,
			);
		}
		for (const line of lines) {
			if (!line || typeof line !== "object" || Array.isArray(line)) {
				throw new ApiError(
					"INVALID_STATEMENT_LINE",
					"Each statement line must be a valid object",
					400,
				);
			}
			if (!Number.isFinite(line.date)) {
				throw new ApiError(
					"INVALID_STATEMENT_LINE",
					"Statement line date must be a valid number",
					400,
				);
			}
		}
		return lines.map((line) => {
			if (!Number.isInteger(line.amount) || line.amount === 0) {
				throw new ApiError(
					"INVALID_AMOUNT",
					"Statement line amount must be a non-zero integer (signed VND)",
					400,
				);
			}
			const record: BankStatementLine = {
				id: randomUUID(),
				tenantId: tenantId.trim().toLowerCase(),
				date: line.date,
				amount: line.amount,
				reference: line.reference,
				description: line.description,
				status: "unmatched",
				createdAt: Date.now(),
			};
			this.store.insertBankLine(record);
			this.audit(
				options,
				record.tenantId,
				"finance.statement-line-imported",
				"bank-statement-line",
				record.id,
				this.statementLineSnapshot(record),
			);
			return record;
		});
	}

	listStatementLines(
		tenantId: string,
		filter: { status?: BankStatementLine["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<BankStatementLine> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listBankLines(tenantId)
			.filter(
				(line) =>
					filter.status === undefined ||
					line.status === filter.status,
			)
			.sort((a, b) => a.date - b.date);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getStatementLine(tenantId: string, lineId: string): BankStatementLine {
		const line = this.store.findBankLine(tenantId, lineId);
		if (!line)
			throw new ApiError(
				"STATEMENT_LINE_NOT_FOUND",
				"Bank statement line not found",
				404,
			);
		return line;
	}

	matchStatementLine(
		tenantId: string,
		lineId: string,
		paymentId: string,
		options: CallOptions = {},
	): BankStatementLine {
		const line = this.getStatementLine(tenantId, lineId);
		if (line.status === "matched") {
			throw new ApiError(
				"STATEMENT_LINE_ALREADY_MATCHED",
				"Statement line is already matched",
				409,
			);
		}
		const payment = this.getPayment(tenantId, paymentId);
		const expectedSign = payment.direction === "in" ? 1 : -1;
		if (
			Math.sign(line.amount) !== expectedSign ||
			Math.abs(line.amount) !== payment.amount
		) {
			throw new ApiError(
				"STATEMENT_AMOUNT_MISMATCH",
				"Statement line amount does not match the payment",
				400,
			);
		}
		const updated: BankStatementLine = {
			...line,
			status: "matched",
			matchedPaymentId: payment.id,
		};
		this.store.updateBankLine(updated);
		this.audit(
			options,
			updated.tenantId,
			"finance.statement-line-matched",
			"bank-statement-line",
			updated.id,
			{ ...this.statementLineSnapshot(updated), matchSource: "manual" },
			{ ...this.statementLineSnapshot(line), matchSource: null },
		);
		return updated;
	}

	/**
	 * Automatic matching: an unmatched statement line matches the first
	 * still-unmatched payment with the same absolute amount and sign
	 * whose id — or whose allocated documents' source ids — appear in
	 * the line's reference.
	 */
	autoMatchStatement(
		tenantId: string,
		options: CallOptions = {},
	): {
		matched: { lineId: string; paymentId: string }[];
		unmatchedCount: number;
	} {
		const payments = this.store.listPayments(tenantId);
		const usedPaymentIds = new Set(
			this.store
				.listBankLines(tenantId)
				.filter((line) => line.matchedPaymentId)
				.map((line) => line.matchedPaymentId!),
		);
		const matched: { lineId: string; paymentId: string }[] = [];
		for (const line of this.store.listBankLines(tenantId)) {
			if (line.status === "matched") continue;
			const candidate = payments.find((payment) => {
				if (usedPaymentIds.has(payment.id)) return false;
				const expectedSign = payment.direction === "in" ? 1 : -1;
				if (
					Math.sign(line.amount) !== expectedSign ||
					Math.abs(line.amount) !== payment.amount
				)
					return false;
				if (!line.reference) return false;
				if (line.reference.includes(payment.id)) return true;
				return payment.allocations.some((allocation) => {
					const document = this.store.findDocument(
						tenantId,
						allocation.documentId,
					);
					return (
						document !== undefined &&
						line.reference!.includes(document.sourceId)
					);
				});
			});
			if (candidate) {
				const updatedLine: BankStatementLine = {
					...line,
					status: "matched",
					matchedPaymentId: candidate.id,
				};
				this.store.updateBankLine(updatedLine);
				this.audit(
					options,
					updatedLine.tenantId,
					"finance.statement-line-matched",
					"bank-statement-line",
					updatedLine.id,
					{
						...this.statementLineSnapshot(updatedLine),
						matchSource: "auto",
					},
					{
						...this.statementLineSnapshot(line),
						matchSource: null,
					},
				);
				usedPaymentIds.add(candidate.id);
				matched.push({ lineId: line.id, paymentId: candidate.id });
			}
		}
		const unmatchedCount = this.store
			.listBankLines(tenantId)
			.filter((line) => line.status === "unmatched").length;
		return { matched, unmatchedCount };
	}
	// ── Consumer installments (GAP-02) ──────────────────────────────

	/**
	 * Creates a consumer installment contract in `pending-approval`.
	 * The financed amount is split into `termMonths` monthly periods of
	 * equal rounded amounts; the final period absorbs the remainder so
	 * the schedule always sums exactly to `totalPayable`.
	 */
	createInstallmentContract(
		tenantId: string,
		input: CreateInstallmentContractInput,
		options: CallOptions = {},
	): { contract: InstallmentContract; periods: InstallmentPeriod[] } {
		if (
			input.source !== "credit-card" &&
			input.source !== "finance-company" &&
			input.source !== "bnpl"
		) {
			throw new ApiError(
				"INVALID_INSTALLMENT_SOURCE",
				"source must be 'credit-card', 'finance-company' or 'bnpl'",
				400,
			);
		}
		const goodsAmount = assertPositiveMoney(
			input.goodsAmount,
			"goodsAmount",
		);
		const downPayment = assertMoney(input.downPayment ?? 0, "downPayment");
		if (downPayment >= goodsAmount) {
			throw new ApiError(
				"DOWN_PAYMENT_NOT_BELOW_TOTAL",
				"downPayment must be smaller than goodsAmount",
				400,
			);
		}
		if (
			!Number.isInteger(input.termMonths) ||
			input.termMonths < 3 ||
			input.termMonths > 18
		) {
			throw new ApiError(
				"INVALID_INSTALLMENT_TERM",
				"termMonths must be an integer between 3 and 18",
				400,
			);
		}
		const flatFeePercent = input.flatFeePercent ?? 0;
		if (
			typeof flatFeePercent !== "number" ||
			!Number.isFinite(flatFeePercent) ||
			flatFeePercent < 0 ||
			flatFeePercent > 100
		) {
			throw new ApiError(
				"INVALID_FEE_PERCENT",
				"flatFeePercent must be a number between 0 and 100",
				400,
			);
		}
		const financedAmount = goodsAmount - downPayment;
		const feeAmount = percentOf(financedAmount, flatFeePercent);
		const totalPayable = financedAmount + feeAmount;
		const now = Date.now();
		const firstDueDate = input.firstDueDate ?? now + 30 * DAY_MS;
		if (!Number.isFinite(firstDueDate)) {
			throw new ApiError(
				"INVALID_DUE_DATE",
				"firstDueDate must be epoch milliseconds",
				400,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const contract: InstallmentContract = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			source: input.source,
			provider: assertNonEmptyString(input.provider, "provider"),
			flatFeePercent,
			orderReference: assertNonEmptyString(
				input.orderReference,
				"orderReference",
			),
			customerId: assertNonEmptyString(input.customerId, "customerId"),
			goodsAmount,
			downPayment,
			financedAmount,
			feeAmount,
			totalPayable,
			termMonths: input.termMonths,
			status: "pending-approval",
			actorId: options.actorId,
			correlationId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertInstallmentContract(contract);
		const perPeriod = Math.floor(totalPayable / input.termMonths);
		const periods: InstallmentPeriod[] = [];
		for (let index = 1; index <= input.termMonths; index += 1) {
			const amount =
				index < input.termMonths
					? perPeriod
					: totalPayable - perPeriod * (input.termMonths - 1);
			const period: InstallmentPeriod = {
				id: randomUUID(),
				tenantId: contract.tenantId,
				contractId: contract.id,
				periodIndex: index,
				dueDate: firstDueDate + (index - 1) * 30 * DAY_MS,
				amount,
				status: "scheduled",
				createdAt: now,
				updatedAt: now,
			};
			this.store.insertInstallmentPeriod(period);
			periods.push(period);
		}
		this.audit(
			{ ...options, correlationId },
			contract.tenantId,
			"finance.installment-created",
			"installment-contract",
			contract.id,
			{
				...this.contractSnapshot(contract),
				periods: periods.map((period) => this.periodSnapshot(period)),
			},
		);
		return { contract, periods };
	}

	getInstallmentContract(
		tenantId: string,
		contractId: string,
	): { contract: InstallmentContract; periods: InstallmentPeriod[] } {
		const contract = this.requireInstallmentContract(tenantId, contractId);
		return {
			contract,
			periods: this.store.listInstallmentPeriodsByContract(
				tenantId,
				contract.id,
			),
		};
	}

	listInstallmentContracts(
		tenantId: string,
		filter: {
			status?: InstallmentContractStatus;
			customerId?: string;
		} = {},
		pageInput?: { page?: string; pageSize?: string },
	): PaginatedResult<InstallmentContract> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listInstallmentContracts(tenantId)
			.filter((contract) => {
				if (filter.status && contract.status !== filter.status)
					return false;
				if (
					filter.customerId &&
					contract.customerId !== filter.customerId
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

	/** Approves (→ active) or rejects (→ cancelled) a pending contract. */
	decideInstallmentContract(
		tenantId: string,
		contractId: string,
		decision: "approve" | "reject",
		options: CallOptions = {},
	): InstallmentContract {
		const contract = this.requireInstallmentContract(tenantId, contractId);
		if (contract.status !== "pending-approval") {
			throw new ApiError(
				"INSTALLMENT_NOT_PENDING",
				`Installment contract is ${contract.status}, not pending-approval`,
				409,
			);
		}
		const updated: InstallmentContract = {
			...contract,
			status: decision === "approve" ? "active" : "cancelled",
			updatedAt: Date.now(),
		};
		this.store.updateInstallmentContract(updated);
		this.audit(
			options,
			updated.tenantId,
			decision === "approve"
				? "finance.installment-approved"
				: "finance.installment-rejected",
			"installment-contract",
			updated.id,
			this.contractSnapshot(updated),
			this.contractSnapshot(contract),
		);
		return updated;
	}

	cancelInstallmentContract(
		tenantId: string,
		contractId: string,
		options: CallOptions = {},
	): InstallmentContract {
		const contract = this.requireInstallmentContract(tenantId, contractId);
		if (
			contract.status === "completed" ||
			contract.status === "cancelled"
		) {
			throw new ApiError(
				"INSTALLMENT_NOT_CANCELLABLE",
				`Installment contract is ${contract.status}`,
				409,
			);
		}
		const settled = this.store
			.listInstallmentPeriodsByContract(tenantId, contract.id)
			.some((period) => period.status !== "scheduled");
		if (settled) {
			throw new ApiError(
				"INSTALLMENT_HAS_RECEIVABLES",
				"Installment contract already has generated or paid periods",
				409,
			);
		}
		const updated: InstallmentContract = {
			...contract,
			status: "cancelled",
			updatedAt: Date.now(),
		};
		this.store.updateInstallmentContract(updated);
		this.audit(
			options,
			updated.tenantId,
			"finance.installment-cancelled",
			"installment-contract",
			updated.id,
			this.contractSnapshot(updated),
			this.contractSnapshot(contract),
		);
		return updated;
	}

	/**
	 * Turns every due, not-yet-generated period of every active
	 * contract into a FIN receivable document (sourceType
	 * 'installment-period', sourceId = period id), so the standard
	 * payment/allocation flow settles it. Idempotent: a period whose
	 * document already exists is never generated twice.
	 */
	generateDueReceivables(
		tenantId: string,
		input: { asOf?: number } = {},
		options: CallOptions = {},
	): { generated: FinanceDocument[] } {
		const asOf = input.asOf ?? Date.now();
		const generated: FinanceDocument[] = [];
		const contracts = this.store
			.listInstallmentContracts(tenantId)
			.filter((contract) => contract.status === "active");
		for (const contract of contracts) {
			const periods = this.store.listInstallmentPeriodsByContract(
				tenantId,
				contract.id,
			);
			for (const period of periods) {
				if (period.status !== "scheduled") continue;
				if (period.dueDate > asOf) continue;
				const existing = this.store.findDocumentBySource(
					tenantId,
					"installment-period",
					period.id,
				);
				if (existing) {
					const updatedPeriod: InstallmentPeriod = {
						...period,
						status: "receivable-generated",
						documentId: existing.id,
						updatedAt: Date.now(),
					};
					this.store.updateInstallmentPeriod(updatedPeriod);
					this.audit(
						options,
						updatedPeriod.tenantId,
						"finance.installment-period-generated",
						"installment-period",
						updatedPeriod.id,
						this.periodSnapshot(updatedPeriod),
						this.periodSnapshot(period),
					);
					continue;
				}
				const document = this.createReceivable(
					tenantId,
					{
						sourceType: "installment-period",
						sourceId: period.id,
						counterpartyId: contract.customerId,
						issueDate: period.dueDate,
						dueDate: period.dueDate,
						subtotal: period.amount,
						vatAmount: 0,
					},
					options,
				);
				const updatedPeriod: InstallmentPeriod = {
					...period,
					status: "receivable-generated",
					documentId: document.id,
					updatedAt: Date.now(),
				};
				this.store.updateInstallmentPeriod(updatedPeriod);
				this.audit(
					options,
					updatedPeriod.tenantId,
					"finance.installment-period-generated",
					"installment-period",
					updatedPeriod.id,
					this.periodSnapshot(updatedPeriod),
					this.periodSnapshot(period),
				);
				generated.push(document);
			}
		}
		return { generated };
	}

	/**
	 * Recomputes period + contract status from the settled state of the
	 * period receivable documents. Call after payments allocate to
	 * installment documents (payments themselves stay generic FIN
	 * payments — this is the read-side sync that marks periods paid,
	 * completes fully settled contracts and flags overdue active ones
	 * as defaulted). Idempotent.
	 */
	syncInstallmentStatuses(
		tenantId: string,
		input: { asOf?: number } = {},
		options: CallOptions = {},
	): { contracts: InstallmentContract[] } {
		const asOf = input.asOf ?? Date.now();
		const touched: InstallmentContract[] = [];
		for (const contract of this.store.listInstallmentContracts(tenantId)) {
			if (contract.status !== "active" && contract.status !== "defaulted")
				continue;
			const periods = this.store.listInstallmentPeriodsByContract(
				tenantId,
				contract.id,
			);
			let allPaid = periods.length > 0;
			let hasOverdue = false;
			for (const period of periods) {
				if (period.status === "paid") continue;
				const document = period.documentId
					? this.store.findDocument(tenantId, period.documentId)
					: this.store.findDocumentBySource(
							tenantId,
							"installment-period",
							period.id,
						);
				if (document && document.status === "paid") {
					const updatedPeriod: InstallmentPeriod = {
						...period,
						status: "paid",
						documentId: document.id,
						updatedAt: Date.now(),
					};
					this.store.updateInstallmentPeriod(updatedPeriod);
					this.audit(
						options,
						updatedPeriod.tenantId,
						"finance.installment-period-paid",
						"installment-period",
						updatedPeriod.id,
						this.periodSnapshot(updatedPeriod),
						this.periodSnapshot(period),
					);
					continue;
				}
				allPaid = false;
				if (period.dueDate < asOf) hasOverdue = true;
			}
			const nextStatus: InstallmentContractStatus = allPaid
				? "completed"
				: hasOverdue
					? "defaulted"
					: "active";
			if (nextStatus !== contract.status) {
				const updated: InstallmentContract = {
					...contract,
					status: nextStatus,
					updatedAt: Date.now(),
				};
				this.store.updateInstallmentContract(updated);
				this.audit(
					options,
					updated.tenantId,
					"finance.installment-status-synced",
					"installment-contract",
					updated.id,
					this.contractSnapshot(updated),
					this.contractSnapshot(contract),
				);
				touched.push(updated);
			}
		}
		return { contracts: touched };
	}

	// ── GAP-18: agency bill collection ──────────────────────────────────

	/**
	 * Registers an agency partner (utility / telecom / ...) whose bills
	 * the store collects at the counter. The code is the stable handle
	 * POS lines reference; commission is a percent with ≤ 2 decimals.
	 */
	createAgencyPartner(
		tenantId: string,
		input: { code: string; name: string; commissionPercent: number },
		options: CallOptions = {},
	): AgencyPartner {
		const code = assertNonEmptyString(input.code, "code")
			.trim()
			.toUpperCase();
		if (
			typeof input.commissionPercent !== "number" ||
			!Number.isFinite(input.commissionPercent) ||
			input.commissionPercent < 0 ||
			input.commissionPercent > 100
		) {
			throw new ApiError(
				"INVALID_COMMISSION_PERCENT",
				"commissionPercent must be between 0 and 100",
				400,
			);
		}
		if (this.store.findAgencyPartnerByCode(tenantId, code)) {
			throw new ApiError(
				"AGENCY_PARTNER_CODE_TAKEN",
				`An agency partner with code ${code} already exists`,
				409,
			);
		}
		const now = Date.now();
		const partner: AgencyPartner = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			code,
			name: assertNonEmptyString(input.name, "name"),
			commissionPercent: input.commissionPercent,
			status: "active",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertAgencyPartner(partner);
		this.audit(
			options,
			partner.tenantId,
			"finance.agency-partner-created",
			"agency-partner",
			partner.id,
			this.agencyPartnerSnapshot(partner),
		);
		return partner;
	}

	getAgencyPartner(tenantId: string, partnerId: string): AgencyPartner {
		const partner = this.store.findAgencyPartner(tenantId, partnerId);
		if (!partner) {
			throw new ApiError(
				"AGENCY_PARTNER_NOT_FOUND",
				"Agency partner not found",
				404,
			);
		}
		return partner;
	}

	getAgencyPartnerByCode(
		tenantId: string,
		code: string,
	): AgencyPartner | undefined {
		return this.store.findAgencyPartnerByCode(
			tenantId,
			code.trim().toUpperCase(),
		);
	}

	listAgencyPartners(tenantId: string): AgencyPartner[] {
		return this.store
			.listAgencyPartners(tenantId)
			.sort((a, b) => (a.code < b.code ? -1 : 1));
	}

	updateAgencyPartner(
		tenantId: string,
		partnerId: string,
		patch: {
			name?: string;
			commissionPercent?: number;
			status?: "active" | "inactive";
		},
		options: CallOptions = {},
	): AgencyPartner {
		const partner = this.getAgencyPartner(tenantId, partnerId);
		const before = this.agencyPartnerSnapshot(partner);
		// Validate every field into a fresh record first: mutating
		// the stored partner in place meant a later invalid field
		// left a partial, unaudited change behind.
		if (
			patch.commissionPercent !== undefined &&
			(typeof patch.commissionPercent !== "number" ||
				!Number.isFinite(patch.commissionPercent) ||
				patch.commissionPercent < 0 ||
				patch.commissionPercent > 100)
		) {
			throw new ApiError(
				"INVALID_COMMISSION_PERCENT",
				"commissionPercent must be between 0 and 100",
				400,
			);
		}
		if (
			patch.status !== undefined &&
			patch.status !== "active" &&
			patch.status !== "inactive"
		) {
			throw new ApiError(
				"INVALID_PARTNER_STATUS",
				"status must be 'active' or 'inactive'",
				400,
			);
		}
		const updated: AgencyPartner = {
			...partner,
			commissionPercent:
				patch.commissionPercent ?? partner.commissionPercent,
			name:
				patch.name !== undefined
					? assertNonEmptyString(patch.name, "name")
					: partner.name,
			status: patch.status ?? partner.status,
			updatedAt: Date.now(),
		};
		this.store.updateAgencyPartner(updated);
		this.audit(
			options,
			updated.tenantId,
			"finance.agency-partner-updated",
			"agency-partner",
			updated.id,
			this.agencyPartnerSnapshot(updated),
			before,
		);
		return updated;
	}

	/**
	 * Records one agency collection: cash taken from a walk-in customer
	 * for a partner bill. Books the payable document owed to the
	 * partner (amount − commission) and the journal Dr cash /
	 * Cr 331 payable / Cr 511 service revenue (the commission).
	 * Idempotent by (partnerId, externalReference) — and the payable
	 * document and journal are themselves idempotent by the
	 * collection id, so a replay never books twice.
	 */
	recordAgencyCollection(
		tenantId: string,
		input: {
			partnerId: string;
			externalReference: string;
			customerReference?: string;
			amount: number;
			method?: PaymentMethod;
			posOrderId?: string;
		},
		options: CallOptions = {},
	): AgencyCollection {
		const partner = this.getAgencyPartner(tenantId, input.partnerId);
		if (partner.status !== "active") {
			throw new ApiError(
				"AGENCY_PARTNER_INACTIVE",
				`Agency partner ${partner.code} is inactive`,
				409,
			);
		}
		const externalReference = assertNonEmptyString(
			input.externalReference,
			"externalReference",
		);
		const existing = this.store.findAgencyCollectionByReference(
			tenantId,
			partner.id,
			externalReference,
		);
		if (existing) return existing;
		const amount = assertPositiveMoney(input.amount, "amount");
		const commissionAmount = agencyCommission(
			amount,
			partner.commissionPercent,
		);
		const payableAmount = amount - commissionAmount;
		const correlationId = options.correlationId ?? createCorrelationId();
		const collectionId = randomUUID();
		const payable = this.createPayable(
			tenantId,
			{
				sourceType: "agency-collection",
				sourceId: collectionId,
				counterpartyId: partner.id,
				dueDate: Date.now(),
				subtotal: payableAmount,
				vatAmount: 0,
			},
			{ ...options, correlationId, emitSideEffects: false },
		);
		const cashAccount = (input.method ?? "cash") === "cash" ? "111" : "112";
		const lines = [{ accountCode: cashAccount, debit: amount, credit: 0 }];
		if (payableAmount > 0) {
			lines.push({ accountCode: "331", debit: 0, credit: payableAmount });
		}
		if (commissionAmount > 0) {
			lines.push({
				accountCode: "511",
				debit: 0,
				credit: commissionAmount,
			});
		}
		this.deps.accounting.postEntry(
			tenantId,
			{
				memo: `Agency collection ${partner.code} ${externalReference}`,
				lines,
				referenceType: "agency-collection",
				referenceId: collectionId,
			},
			{
				actorId: options.actorId,
				correlationId,
				emitSideEffects: false,
			},
		);
		const collection: AgencyCollection = {
			id: collectionId,
			tenantId: tenantId.trim().toLowerCase(),
			partnerId: partner.id,
			externalReference,
			customerReference: input.customerReference,
			posOrderId: input.posOrderId,
			amount,
			commissionAmount,
			payableAmount,
			payableDocumentId: payable.id,
			status: "collected",
			correlationId,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertAgencyCollection(collection);
		if (options.emitSideEffects !== false) {
			this.audit(
				{ ...options, correlationId },
				collection.tenantId,
				"finance.agency-collection-recorded",
				"agency-collection",
				collection.id,
				{
					partnerId: partner.id,
					externalReference,
					customerReference: collection.customerReference ?? null,
					posOrderId: collection.posOrderId ?? null,
					method: input.method ?? "cash",
					amount,
					commissionAmount,
					payableAmount,
					payableDocumentId: payable.id,
					status: collection.status,
				},
			);
			this.deps.outbox?.append({
				eventId: `fin.agency-collection-recorded:${collection.id}`,
				type: "fin.agency-collection-recorded",
				tenantId: collection.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					collectionId: collection.id,
					partnerId: partner.id,
					externalReference,
					amount,
					commissionAmount,
					payableAmount,
					payableDocumentId: payable.id,
				},
			});
		}
		return collection;
	}

	listAgencyCollections(
		tenantId: string,
		filter: {
			partnerId?: string;
			status?: AgencyCollection["status"];
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<AgencyCollection> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listAgencyCollections(tenantId)
			.filter(
				(collection) =>
					(filter.partnerId === undefined ||
						collection.partnerId === filter.partnerId) &&
					(filter.status === undefined ||
						collection.status === filter.status),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Settles every still-open collection of one partner in a single
	 * run: the collections are stamped with the run id and the run
	 * carries the exact totals to remit (totalPayable) and to keep
	 * (totalCommission). A run with nothing to settle is an error, so
	 * an accidental double-run can never fabricate a zero settlement.
	 */
	runAgencySettlement(
		tenantId: string,
		input: { partnerId: string },
		options: CallOptions = {},
	): AgencySettlementRun {
		const partner = this.getAgencyPartner(tenantId, input.partnerId);
		const open = this.store
			.listAgencyCollections(tenantId)
			.filter(
				(collection) =>
					collection.partnerId === partner.id &&
					collection.status === "collected",
			)
			.sort((a, b) => a.createdAt - b.createdAt);
		if (open.length === 0) {
			throw new ApiError(
				"AGENCY_SETTLEMENT_EMPTY",
				`No unsettled collections for partner ${partner.code}`,
				409,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const run: AgencySettlementRun = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			partnerId: partner.id,
			collectionIds: open.map((collection) => collection.id),
			collectionCount: open.length,
			totalCollected: open.reduce(
				(sum, collection) => sum + collection.amount,
				0,
			),
			totalCommission: open.reduce(
				(sum, collection) => sum + collection.commissionAmount,
				0,
			),
			totalPayable: open.reduce(
				(sum, collection) => sum + collection.payableAmount,
				0,
			),
			correlationId,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertAgencySettlementRun(run);
		for (const collection of open) {
			this.store.updateAgencyCollection({
				...collection,
				status: "settled",
				settlementRunId: run.id,
			});
		}
		if (options.emitSideEffects !== false) {
			this.audit(
				{ ...options, correlationId },
				run.tenantId,
				"finance.agency-settled",
				"agency-settlement-run",
				run.id,
				{
					partnerId: partner.id,
					collectionIds: [...run.collectionIds],
					collectionCount: run.collectionCount,
					totalCollected: run.totalCollected,
					totalCommission: run.totalCommission,
					totalPayable: run.totalPayable,
					collectionStatus: "settled",
				},
				{
					partnerId: partner.id,
					collectionIds: [...run.collectionIds],
					collectionCount: run.collectionCount,
					totalCollected: run.totalCollected,
					totalCommission: run.totalCommission,
					totalPayable: run.totalPayable,
					collectionStatus: "collected",
				},
			);
			this.deps.outbox?.append({
				eventId: `fin.agency-settled:${run.id}`,
				type: "fin.agency-settled",
				tenantId: run.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					settlementRunId: run.id,
					partnerId: partner.id,
					collectionCount: run.collectionCount,
					totalCollected: run.totalCollected,
					totalCommission: run.totalCommission,
					totalPayable: run.totalPayable,
				},
			});
		}
		return run;
	}

	listAgencySettlementRuns(
		tenantId: string,
		filter: { partnerId?: string } = {},
	): AgencySettlementRun[] {
		return this.store
			.listAgencySettlementRuns(tenantId)
			.filter(
				(run) =>
					filter.partnerId === undefined ||
					run.partnerId === filter.partnerId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── Internals ───────────────────────────────────────────────────────

	/** Allowlist snapshots for the audit trail (no tenant/timestamps,
	 * no rendered reminder text, no statement-line description). */
	private documentSnapshot(
		document: FinanceDocument,
	): Record<string, unknown> {
		return {
			direction: document.direction,
			sourceType: document.sourceType,
			sourceId: document.sourceId,
			counterpartyId: document.counterpartyId,
			issueDate: document.issueDate,
			dueDate: document.dueDate,
			subtotal: document.subtotal,
			vatAmount: document.vatAmount,
			total: document.total,
			paidAmount: document.paidAmount,
			outstanding: outstandingOf(document),
			status: document.status,
		};
	}

	private reminderRuleSnapshot(
		rule: DebtReminderRule,
	): Record<string, unknown> {
		return {
			direction: rule.direction,
			tier: rule.tier,
			offsetDays: rule.offsetDays,
			channel: rule.channel,
			template: rule.template,
			active: rule.active,
		};
	}

	private statementLineSnapshot(
		line: BankStatementLine,
	): Record<string, unknown> {
		return {
			date: line.date,
			amount: line.amount,
			reference: line.reference ?? null,
			status: line.status,
			// matchedId: "*PaymentId" keys trip the sensitive-key redactor.
			matchedId: line.matchedPaymentId ?? null,
		};
	}

	private contractSnapshot(
		contract: InstallmentContract,
	): Record<string, unknown> {
		return {
			source: contract.source,
			provider: contract.provider,
			flatFeePercent: contract.flatFeePercent,
			orderReference: contract.orderReference,
			customerId: contract.customerId,
			goodsAmount: contract.goodsAmount,
			// upfrontAmount: "*Payment" keys trip the sensitive-key redactor.
			upfrontAmount: contract.downPayment,
			financedAmount: contract.financedAmount,
			feeAmount: contract.feeAmount,
			totalPayable: contract.totalPayable,
			termMonths: contract.termMonths,
			status: contract.status,
		};
	}

	private periodSnapshot(period: InstallmentPeriod): Record<string, unknown> {
		return {
			contractId: period.contractId,
			periodIndex: period.periodIndex,
			dueDate: period.dueDate,
			amount: period.amount,
			status: period.status,
			documentId: period.documentId ?? null,
		};
	}

	private agencyPartnerSnapshot(
		partner: AgencyPartner,
	): Record<string, unknown> {
		return {
			code: partner.code,
			name: partner.name,
			commissionPercent: partner.commissionPercent,
			status: partner.status,
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "finance-receivables",
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private requireInstallmentContract(
		tenantId: string,
		contractId: string,
	): InstallmentContract {
		const contract = this.store.findInstallmentContract(
			tenantId,
			contractId,
		);
		if (!contract) {
			throw new ApiError(
				"INSTALLMENT_CONTRACT_NOT_FOUND",
				`Installment contract not found: ${contractId}`,
				404,
			);
		}
		return contract;
	}
}

export { AGING_BUCKETS };

// ── Cashflow chart bucketing (UTC calendar buckets) ─────────────────

const CASHFLOW_GRANULARITIES: readonly CashflowGranularity[] = [
	"day",
	"week",
	"month",
	"quarter",
	"year",
];
const CASHFLOW_MAX_BUCKETS: Record<CashflowGranularity, number> = {
	day: 366,
	week: 260,
	month: 120,
	quarter: 80,
	year: 50,
};
const CASHFLOW_DEFAULT_BUCKETS: Record<CashflowGranularity, number> = {
	day: 30,
	week: 12,
	month: 12,
	quarter: 8,
	year: 5,
};
const CASHFLOW_DAY_MS = 86_400_000;

function assertCashflowGranularity(
	value: string | undefined,
): CashflowGranularity {
	if (value === undefined || value === "") return "day";
	if ((CASHFLOW_GRANULARITIES as readonly string[]).includes(value)) {
		return value as CashflowGranularity;
	}
	throw new ApiError(
		"INVALID_GRANULARITY",
		`granularity must be one of ${CASHFLOW_GRANULARITIES.join("|")}`,
		400,
	);
}

function assertCashflowMethod(
	value: string | undefined,
): PaymentMethod | undefined {
	if (value === undefined || value === "") return undefined;
	if (value !== "cash" && value !== "bank-transfer") {
		throw new ApiError(
			"INVALID_METHOD",
			"method must be one of cash|bank-transfer",
			400,
		);
	}
	return value;
}

function assertCashflowBreakdownGroup(
	value: string | undefined,
): CashflowBreakdownGroup {
	if (value === undefined || value === "") return "paymentMethod";
	const groups: readonly CashflowBreakdownGroup[] = [
		"paymentMethod",
		"documentStatus",
		"direction",
	];
	if (!groups.includes(value as CashflowBreakdownGroup)) {
		throw new ApiError(
			"INVALID_GROUP_BY",
			`groupBy must be one of ${groups.join("|")}`,
			400,
		);
	}
	return value as CashflowBreakdownGroup;
}

function parseCashflowBound(
	value: string | undefined,
	field: "from" | "to",
): number | undefined {
	if (value === undefined || value.trim() === "") return undefined;
	const text = value.trim();
	if (/^\d+$/.test(text)) return Number(text);
	if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
		const ms = Date.parse(`${text}T00:00:00.000Z`);
		if (
			!Number.isFinite(ms) ||
			new Date(ms).toISOString().slice(0, 10) !== text
		) {
			throw new ApiError("INVALID_DATE", `${field} is not a real date`, 400);
		}
		return field === "to" ? ms + CASHFLOW_DAY_MS : ms;
	}
	const ms = Date.parse(text);
	if (!Number.isFinite(ms)) {
		throw new ApiError(
			"INVALID_DATE",
			`${field} must be YYYY-MM-DD, ISO datetime, or epoch ms`,
			400,
		);
	}
	return ms;
}

function cashflowBucketStart(ms: number, g: CashflowGranularity): number {
	const d = new Date(ms);
	const y = d.getUTCFullYear();
	const m = d.getUTCMonth();
	switch (g) {
		case "day":
			return Date.UTC(y, m, d.getUTCDate());
		case "week": {
			const day = Date.UTC(y, m, d.getUTCDate());
			return day - ((new Date(day).getUTCDay() + 6) % 7) * CASHFLOW_DAY_MS;
		}
		case "month":
			return Date.UTC(y, m, 1);
		case "quarter":
			return Date.UTC(y, Math.floor(m / 3) * 3, 1);
		case "year":
			return Date.UTC(y, 0, 1);
	}
}

function nextCashflowBucket(start: number, g: CashflowGranularity): number {
	const d = new Date(start);
	const y = d.getUTCFullYear();
	const m = d.getUTCMonth();
	switch (g) {
		case "day":
			return start + CASHFLOW_DAY_MS;
		case "week":
			return start + 7 * CASHFLOW_DAY_MS;
		case "month":
			return Date.UTC(y, m + 1, 1);
		case "quarter":
			return Date.UTC(y, m + 3, 1);
		case "year":
			return Date.UTC(y + 1, 0, 1);
	}
}

function previousCashflowBucket(
	start: number,
	g: CashflowGranularity,
): number {
	const d = new Date(start);
	const y = d.getUTCFullYear();
	const m = d.getUTCMonth();
	switch (g) {
		case "day":
			return start - CASHFLOW_DAY_MS;
		case "week":
			return start - 7 * CASHFLOW_DAY_MS;
		case "month":
			return Date.UTC(y, m - 1, 1);
		case "quarter":
			return Date.UTC(y, m - 3, 1);
		case "year":
			return Date.UTC(y - 1, 0, 1);
	}
}

function cashflowBucketKey(ms: number, g: CashflowGranularity): string {
	const start = cashflowBucketStart(ms, g);
	const iso = new Date(start).toISOString();
	if (g === "day" || g === "week") return iso.slice(0, 10);
	if (g === "month") return iso.slice(0, 7);
	if (g === "year") return iso.slice(0, 4);
	return `${iso.slice(0, 4)}-Q${Math.floor(new Date(start).getUTCMonth() / 3) + 1}`;
}

function resolveCashflowRange(
	input: { from?: string; to?: string },
	g: CashflowGranularity,
): { from: number; to: number } {
	let to = parseCashflowBound(input.to, "to");
	let from = parseCashflowBound(input.from, "from");
	if (to === undefined) {
		to = nextCashflowBucket(cashflowBucketStart(Date.now(), g), g);
	}
	if (from === undefined) {
		from = to;
		for (let i = 0; i < CASHFLOW_DEFAULT_BUCKETS[g]; i++) {
			from = previousCashflowBucket(from, g);
		}
	}
	if (from >= to) {
		throw new ApiError("INVALID_RANGE", "from must be before to", 400);
	}
	return {
		from: cashflowBucketStart(from, g),
		to: nextCashflowBucket(cashflowBucketStart(to - 1, g), g),
	};
}

function buildCashflowBuckets(
	range: { from: number; to: number },
	g: CashflowGranularity,
): { key: string; label: string; bucketStart: number }[] {
	const buckets: { key: string; label: string; bucketStart: number }[] = [];
	let start = cashflowBucketStart(range.from, g);
	while (start < range.to) {
		if (buckets.length >= CASHFLOW_MAX_BUCKETS[g]) {
			throw new ApiError(
				"INVALID_RANGE",
				`range exceeds ${CASHFLOW_MAX_BUCKETS[g]} ${g} buckets`,
				400,
			);
		}
		const d = new Date(start);
		const dd = String(d.getUTCDate()).padStart(2, "0");
		const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
		const label =
			g === "day" || g === "week"
				? `${dd}/${mm}`
				: g === "month"
					? `${mm}/${d.getUTCFullYear()}`
					: g === "quarter"
						? `Q${Math.floor(d.getUTCMonth() / 3) + 1}/${d.getUTCFullYear()}`
						: `${d.getUTCFullYear()}`;
		buckets.push({
			key: cashflowBucketKey(start, g),
			label,
			bucketStart: start,
		});
		start = nextCashflowBucket(start, g);
	}
	return buckets;
}
