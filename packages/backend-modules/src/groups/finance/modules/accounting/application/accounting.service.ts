import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import {
	ACCOUNT_CODES,
	isPeriod,
	isValidTaxCode,
	periodOf,
} from "../domain/journal";
import type {
	AccountType,
	AccountingHealthIssue,
	AccountingHealthReport,
	InputInvoiceIssue,
	InputInvoiceValidation,
	JournalEntry,
	JournalLine,
	LedgerAccount,
	NormalSide,
} from "../domain/journal";
import type { AccountingStore } from "./accounting-store";

export interface AccountingServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export type SalesPaymentMethod = "cash" | "bank-transfer" | "card" | "credit";

function cashAccountFor(paymentMethod: SalesPaymentMethod): string {
	switch (paymentMethod) {
		case "cash":
			return ACCOUNT_CODES.cash;
		case "credit":
			return ACCOUNT_CODES.receivable;
		default:
			return ACCOUNT_CODES.bank;
	}
}

function assertAmount(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

export interface PostEntryInput {
	date?: number;
	memo: string;
	lines: JournalLine[];
	referenceType?: string;
	referenceId?: string;
}

export interface LedgerLine {
	entryId: string;
	date: number;
	period: string;
	memo: string;
	debit: number;
	credit: number;
	/** Running balance signed by the account's normal side. */
	balance: number;
}

/**
 * Accounting application service (ACC). The ledger is the convergence
 * point of every money flow: source modules never write journals
 * directly for their own documents — they publish events and the
 * accounting handlers post standardized, balanced entries that trace
 * back to the source document by reference.
 */
export class AccountingService {
	constructor(
		private readonly store: AccountingStore,
		private readonly deps: AccountingServiceDeps = {},
	) {}

	// ── Chart of accounts ───────────────────────────────────────────────

	listAccounts(tenantId: string): LedgerAccount[] {
		return this.store
			.listAccounts(tenantId)
			.sort((a, b) => (a.code < b.code ? -1 : 1));
	}

	getAccount(tenantId: string, code: string): LedgerAccount {
		const account = this.store.findAccount(tenantId, code);
		if (!account)
			throw new ApiError(
				"ACCOUNT_NOT_FOUND",
				`Account not found: ${code}`,
				404,
			);
		return account;
	}

	createAccount(
		tenantId: string,
		input: {
			code: string;
			name: string;
			type: AccountType;
			normalSide: NormalSide;
		},
		options: CallOptions = {},
	): LedgerAccount {
		const code = assertNonEmptyString(input.code, "code");
		if (this.store.findAccount(tenantId, code)) {
			throw new ApiError(
				"ACCOUNT_CODE_TAKEN",
				`Account code already exists: ${code}`,
				409,
			);
		}
		const account: LedgerAccount = {
			tenantId: tenantId.trim().toLowerCase(),
			code,
			name: assertNonEmptyString(input.name, "name"),
			type: input.type,
			normalSide: input.normalSide,
			active: true,
			system: false,
		};
		this.store.insertAccount(account);
		this.audit(
			options,
			account.tenantId,
			"accounting.account-created",
			"ledger-account",
			account.code,
			this.accountSnapshot(account),
		);
		return account;
	}

	// ── Journal ─────────────────────────────────────────────────────────

	/**
	 * Posts a balanced double-entry journal. Posting is idempotent by
	 * (referenceType, referenceId): re-processing the same source event
	 * returns the original entry instead of duplicating it.
	 */
	postEntry(
		tenantId: string,
		input: PostEntryInput,
		options: CallOptions = {},
	): JournalEntry {
		if (input.referenceType && input.referenceId) {
			const existing = this.store
				.listEntries(tenantId)
				.find(
					(entry) =>
						entry.referenceType === input.referenceType &&
						entry.referenceId === input.referenceId,
				);
			if (existing) return existing;
		}
		const memo = assertNonEmptyString(input.memo, "memo");
		if (!Array.isArray(input.lines) || input.lines.length < 2) {
			throw new ApiError(
				"JOURNAL_TOO_FEW_LINES",
				"A journal entry needs at least two lines",
				400,
			);
		}
		let totalDebit = 0;
		let totalCredit = 0;
		const lines: JournalLine[] = input.lines.map((line) => {
			if (!line || typeof line !== "object") {
				throw new ApiError(
					"JOURNAL_LINE_INVALID",
					"Each journal line must be an object",
					400,
				);
			}
			const debit = assertAmount(line.debit, "debit");
			const credit = assertAmount(line.credit, "credit");
			if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0)) {
				throw new ApiError(
					"JOURNAL_LINE_INVALID",
					"Each line must carry exactly one of debit or credit",
					400,
				);
			}
			const account = this.getAccount(tenantId, line.accountCode);
			if (!account.active) {
				throw new ApiError(
					"ACCOUNT_INACTIVE",
					`Account is inactive: ${line.accountCode}`,
					409,
				);
			}
			totalDebit += debit;
			totalCredit += credit;
			return { accountCode: line.accountCode, debit, credit };
		});
		if (totalDebit !== totalCredit || totalDebit === 0) {
			throw new ApiError(
				"JOURNAL_NOT_BALANCED",
				"Total debit must equal total credit and be positive",
				422,
				{
					totalDebit,
					totalCredit,
				},
			);
		}
		const date = input.date ?? Date.now();
		const period = periodOf(date);
		if (this.store.isPeriodLocked(tenantId, period)) {
			throw new ApiError(
				"PERIOD_LOCKED",
				`Accounting period is locked: ${period}`,
				409,
				{ period },
			);
		}
		const entryData: JournalEntry = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			date,
			period,
			memo,
			referenceType: input.referenceType,
			referenceId: input.referenceId,
			lines: lines.map((line) =>
				Object.freeze({ ...line }),
			) as JournalLine[],
			totalDebit,
			totalCredit,
			status: "posted",
			correlationId: options.correlationId,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		const entry: JournalEntry = Object.freeze(entryData);
		this.store.appendEntry(entry);
		if (options.emitSideEffects !== false) {
			this.audit(
				options,
				entry.tenantId,
				"accounting.journal-posted",
				"journal-entry",
				entry.id,
				{
					status: entry.status,
					date: entry.date,
					period: entry.period,
					memo: entry.memo,
					referenceType: entry.referenceType ?? null,
					referenceId: entry.referenceId ?? null,
					totalDebit: entry.totalDebit,
					totalCredit: entry.totalCredit,
					lines: entry.lines.map((line) => ({
						accountCode: line.accountCode,
						debit: line.debit,
						credit: line.credit,
					})),
				},
			);
			if (this.deps.outbox && options.correlationId) {
				this.deps.outbox.append({
					eventId: `journal-entry:${entry.id}:posted`,
					type: "accounting.journal-posted",
					tenantId: entry.tenantId,
					correlationId: options.correlationId,
					actorId: options.actorId,
					payload: {
						entryId: entry.id,
						period: entry.period,
						totalDebit: entry.totalDebit,
						totalCredit: entry.totalCredit,
						referenceType: entry.referenceType,
						referenceId: entry.referenceId,
					},
				});
			}
		}
		return entry;
	}

	getEntry(tenantId: string, entryId: string): JournalEntry {
		const entry = this.store.findEntry(tenantId, entryId);
		if (!entry)
			throw new ApiError(
				"JOURNAL_ENTRY_NOT_FOUND",
				"Journal entry not found",
				404,
			);
		return entry;
	}

	listEntries(
		tenantId: string,
		filter: {
			accountCode?: string;
			period?: string;
			referenceType?: string;
			referenceId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<JournalEntry> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listEntries(tenantId)
			.filter((entry) => {
				if (
					filter.period !== undefined &&
					entry.period !== filter.period
				)
					return false;
				if (
					filter.referenceType !== undefined &&
					entry.referenceType !== filter.referenceType
				)
					return false;
				if (
					filter.referenceId !== undefined &&
					entry.referenceId !== filter.referenceId
				)
					return false;
				if (
					filter.accountCode !== undefined &&
					!entry.lines.some(
						(line) => line.accountCode === filter.accountCode,
					)
				)
					return false;
				return true;
			})
			.sort((a, b) => b.date - a.date || b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Ledger & trial balance ──────────────────────────────────────────

	getLedger(
		tenantId: string,
		accountCode: string,
		filter: { period?: string } = {},
	): {
		account: LedgerAccount;
		lines: LedgerLine[];
		totalDebit: number;
		totalCredit: number;
		closingBalance: number;
	} {
		const account = this.getAccount(tenantId, accountCode);
		const entries = this.store
			.listEntries(tenantId)
			.filter(
				(entry) =>
					filter.period === undefined ||
					entry.period === filter.period,
			)
			.sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
		const lines: LedgerLine[] = [];
		let balance = 0;
		let totalDebit = 0;
		let totalCredit = 0;
		for (const entry of entries) {
			for (const line of entry.lines) {
				if (line.accountCode !== accountCode) continue;
				balance +=
					account.normalSide === "debit"
						? line.debit - line.credit
						: line.credit - line.debit;
				totalDebit += line.debit;
				totalCredit += line.credit;
				lines.push({
					entryId: entry.id,
					date: entry.date,
					period: entry.period,
					memo: entry.memo,
					debit: line.debit,
					credit: line.credit,
					balance,
				});
			}
		}
		return {
			account,
			lines,
			totalDebit,
			totalCredit,
			closingBalance: balance,
		};
	}

	getTrialBalance(
		tenantId: string,
		filter: { period?: string } = {},
	): {
		rows: {
			accountCode: string;
			name: string;
			totalDebit: number;
			totalCredit: number;
		}[];
		totalDebit: number;
		totalCredit: number;
	} {
		const totals = new Map<
			string,
			{ totalDebit: number; totalCredit: number }
		>();
		for (const entry of this.store.listEntries(tenantId)) {
			if (filter.period !== undefined && entry.period !== filter.period)
				continue;
			for (const line of entry.lines) {
				const row = totals.get(line.accountCode) ?? {
					totalDebit: 0,
					totalCredit: 0,
				};
				row.totalDebit += line.debit;
				row.totalCredit += line.credit;
				totals.set(line.accountCode, row);
			}
		}
		const rows = [...totals.entries()]
			.map(([accountCode, row]) => ({
				accountCode,
				name: this.getAccount(tenantId, accountCode).name,
				totalDebit: row.totalDebit,
				totalCredit: row.totalCredit,
			}))
			.sort((a, b) => (a.accountCode < b.accountCode ? -1 : 1));
		return {
			rows,
			totalDebit: rows.reduce((sum, row) => sum + row.totalDebit, 0),
			totalCredit: rows.reduce((sum, row) => sum + row.totalCredit, 0),
		};
	}

	// ── Ledger health check (ACC-UP26) ────────────────────────────────

	/**
	 * ACC-UP26: read-only scan of posted entries for anomalies the
	 * posting path normally prevents (legacy/imported rows can still
	 * carry them): missing source reference, lines on accounts that
	 * are not in the chart, entries backdated into a period that was
	 * already locked when they were created, revenue lines netting
	 * negative, and duplicated source references. Every issue
	 * carries a suggested fix; the ledger is never modified here.
	 */
	getHealthCheck(
		tenantId: string,
		input: { period?: unknown } = {},
		now: number = Date.now(),
	): AccountingHealthReport {
		const validator = new FieldValidator();
		let period: string | undefined;
		if (input.period !== undefined) {
			if (typeof input.period === "string" && isPeriod(input.period)) {
				period = input.period;
			} else {
				validator.add(
					"period",
					"INVALID_PERIOD",
					"period must be in the format YYYY-MM",
				);
			}
		}
		validator.throwIfInvalid();

		const accounts = new Map(
			this.store
				.listAccounts(tenantId)
				.map((account) => [account.code, account]),
		);
		const entries = this.store
			.listEntries(tenantId)
			.filter((entry) => period === undefined || entry.period === period)
			.sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
		const issues: AccountingHealthIssue[] = [];
		const seenReferences = new Map<string, string>();
		for (const entry of entries) {
			const base = {
				entryId: entry.id,
				period: entry.period,
				date: entry.date,
				memo: entry.memo,
				referenceType: entry.referenceType,
				referenceId: entry.referenceId,
			};
			if (!entry.referenceType || !entry.referenceId) {
				issues.push({
					...base,
					code: "MISSING_REFERENCE",
					severity: "warning",
					message:
						"Journal entry missing source document reference (referenceType/referenceId)",
					messageKey: "mer.system.accounting.missingReference",
					suggestion:
						"Add source document reference or state the reason for the manual posting in the description",
					suggestionKey:
						"mer.system.accounting.missingReferenceSuggestion",
				});
			} else {
				const key = `${entry.referenceType}:${entry.referenceId}`;
				const firstEntryId = seenReferences.get(key);
				if (firstEntryId !== undefined) {
					issues.push({
						...base,
						code: "DUPLICATE_REFERENCE",
						severity: "error",
						message: `Reference ${key} has already been posted in journal entry ${firstEntryId}`,
						messageKey: "mer.system.accounting.duplicateReference",
						messageParams: {
							v0: entry.referenceId ?? "",
							v1: firstEntryId,
						},
						suggestion:
							"Check the source document; if duplicated, create a journal entry reversal for the journal entry excess entry instead of editing the ledger",
						suggestionKey:
							"mer.system.accounting.duplicateReferenceSuggestion",
					});
				} else {
					seenReferences.set(key, entry.id);
				}
			}
			const unknownCodes = new Set<string>();
			let revenueNet = 0;
			for (const line of entry.lines) {
				const account = accounts.get(line.accountCode);
				if (!account) {
					unknownCodes.add(line.accountCode);
				} else if (account.type === "revenue") {
					revenueNet += line.credit - line.debit;
				}
			}
			for (const accountCode of unknownCodes) {
				issues.push({
					...base,
					code: "UNKNOWN_ACCOUNT",
					severity: "error",
					accountCode,
					message: `Account ${accountCode} is not in chart of accounts`,
					messageKey: "mer.system.accounting.unknownAccount",
					messageParams: { v0: accountCode },
					suggestion:
						"Create account in the chart of accounts or create a journal entry adjustment to the account correct",
					suggestionKey:
						"mer.system.accounting.unknownAccountSuggestion",
				});
			}
			if (
				this.store.isPeriodLocked(tenantId, entry.period) &&
				periodOf(entry.createdAt) > entry.period
			) {
				issues.push({
					...base,
					code: "POSTED_INTO_LOCKED_PERIOD",
					severity: "error",
					message: `Journal entry was created after period ${entry.period} was locked but is dated within that period`,
					messageKey: "mer.system.accounting.postedIntoLockedPeriod",
					messageParams: { v0: entry.period },
					suggestion:
						"Move journal entry to the open period with an journal entry adjustment; do not unlock the old period without does not have approval",
					suggestionKey:
						"mer.system.accounting.postedIntoLockedPeriodSuggestion",
				});
			}
			if (revenueNet < 0) {
				issues.push({
					...base,
					code: "NEGATIVE_REVENUE",
					severity: "warning",
					message: `Revenue of the journal entry is abnormally negative (${revenueNet} VND)`,
					messageKey: "mer.system.accounting.negativeRevenue",
					messageParams: { v0: revenueNet },
					suggestion:
						"Check whether this is a sales return/discount or revenue posted in the wrong direction",
					suggestionKey:
						"mer.system.accounting.negativeRevenueSuggestion",
				});
			}
		}
		const countsByCode: AccountingHealthReport["countsByCode"] = {};
		for (const issue of issues) {
			countsByCode[issue.code] = (countsByCode[issue.code] ?? 0) + 1;
		}
		return {
			generatedAt: now,
			period,
			scannedEntries: entries.length,
			healthy: issues.length === 0,
			countsByCode,
			issues,
		};
	}

	// ── Period locking ──────────────────────────────────────────────────

	lockPeriod(
		tenantId: string,
		period: string,
		options: CallOptions = {},
	): { period: string; locked: true } {
		if (!isPeriod(period)) {
			throw new ApiError(
				"INVALID_PERIOD",
				"period must be formatted YYYY-MM",
				400,
			);
		}
		const wasLocked = this.store.isPeriodLocked(tenantId, period);
		this.store.lockPeriod(tenantId, period);
		this.audit(
			options,
			tenantId.trim().toLowerCase(),
			"accounting.period-locked",
			"accounting-period",
			period,
			{ period, locked: true },
			{ period, locked: wasLocked },
		);
		return { period, locked: true };
	}

	isPeriodLocked(tenantId: string, period: string): boolean {
		return this.store.isPeriodLocked(tenantId, period);
	}

	// ── Input-invoice validation (ACC-EINVOICE-01) ──────────────────────

	/**
	 * Validates a supplier (input) invoice BEFORE anything is posted
	 * from it. Three blocking checks, each with its own reason:
	 * the invoice number must be present, the supplier tax code must
	 * have the Vietnamese MST shape, the pair (invoice number, tax
	 * code) must not already be recorded for this tenant, and the
	 * supplier must not sit on the tenant's configured risk list.
	 * A valid invoice is recorded, which is what makes a later
	 * resubmission of the same invoice a duplicate. An invalid result
	 * blocks posting: callers (the AI proposal flow, future import
	 * screens) must surface the issues instead of booking the invoice.
	 */
	validateInputInvoice(
		tenantId: string,
		input: {
			invoiceNumber: string;
			supplierTaxCode: string;
			supplierName?: string;
			totalAmount?: number;
		},
		options: CallOptions = {},
	): InputInvoiceValidation {
		const invoiceNumber = (input.invoiceNumber ?? "").trim();
		const supplierTaxCode = (input.supplierTaxCode ?? "").trim();
		const issues: InputInvoiceIssue[] = [];
		if (invoiceNumber.length === 0) {
			issues.push({
				code: "missing-invoice-number",
				message: "Input invoice carries no invoice number",
				messageKey: "mer.system.accounting.invoiceMissingNumber",
			});
		}
		if (!isValidTaxCode(supplierTaxCode)) {
			issues.push({
				code: "invalid-tax-code",
				message: `Supplier tax code "${supplierTaxCode}" is not a valid MST (10 digits, optional -NNN branch suffix)`,
				messageKey: "mer.system.accounting.invoiceInvalidTaxCode",
				messageParams: { v0: supplierTaxCode },
			});
		}
		if (invoiceNumber.length > 0 && isValidTaxCode(supplierTaxCode)) {
			const duplicate = this.store.findInputInvoice(
				tenantId,
				invoiceNumber,
				supplierTaxCode,
			);
			if (duplicate) {
				issues.push({
					code: "duplicate-invoice",
					message: `Invoice ${invoiceNumber} from supplier ${supplierTaxCode} is already recorded; posting it again would double-book the payable`,
					messageKey: "mer.system.accounting.invoiceDuplicate",
					messageParams: { v0: invoiceNumber, v1: supplierTaxCode },
				});
			}
			if (
				this.store.listRiskSuppliers(tenantId).includes(supplierTaxCode)
			) {
				issues.push({
					code: "supplier-on-risk-list",
					message: `Supplier ${supplierTaxCode} is on the configured risk list; invoices from this supplier need manual review before posting`,
					messageKey:
						"mer.system.accounting.invoiceSupplierOnRiskList",
					messageParams: { v0: supplierTaxCode },
				});
			}
		}
		const existingRecord =
			invoiceNumber.length > 0 && isValidTaxCode(supplierTaxCode)
				? this.store.findInputInvoice(
						tenantId,
						invoiceNumber,
						supplierTaxCode,
					)
				: undefined;
		const valid = issues.length === 0;
		if (valid) {
			this.store.recordInputInvoice({
				tenantId: tenantId.trim().toLowerCase(),
				invoiceNumber,
				supplierTaxCode,
				supplierName: input.supplierName,
				totalAmount: input.totalAmount ?? 0,
				source: "validation",
				recordedAt: Date.now(),
			});
		}
		this.audit(
			options,
			tenantId.trim().toLowerCase(),
			"accounting.input-invoice-validated",
			"input-invoice",
			invoiceNumber || "(missing)",
			{
				invoiceNumber: invoiceNumber || null,
				supplierTaxCode: supplierTaxCode || null,
				supplierName: input.supplierName ?? null,
				totalAmount: input.totalAmount ?? null,
				valid,
				recorded: valid,
				alreadyRecorded: existingRecord !== undefined,
				issueCodes: issues.map((issue) => issue.code),
			},
			{
				invoiceNumber: invoiceNumber || null,
				supplierTaxCode: supplierTaxCode || null,
				alreadyRecorded: existingRecord !== undefined,
				recordedTotalAmount: existingRecord?.totalAmount ?? null,
			},
		);
		return { valid, invoiceNumber, supplierTaxCode, issues };
	}

	/** Adds a supplier tax code to the tenant's configured risk list. */
	flagRiskSupplier(
		tenantId: string,
		supplierTaxCode: string,
		options: CallOptions = {},
	): { supplierTaxCode: string; riskListed: true } {
		const taxCode = assertNonEmptyString(
			supplierTaxCode,
			"supplierTaxCode",
		);
		const wasRiskListed = this.store
			.listRiskSuppliers(tenantId)
			.includes(taxCode);
		this.store.addRiskSupplier(tenantId, taxCode);
		this.audit(
			options,
			tenantId.trim().toLowerCase(),
			"accounting.supplier-risk-flagged",
			"supplier",
			taxCode,
			{ supplierTaxCode: taxCode, riskListed: true },
			{ supplierTaxCode: taxCode, riskListed: wasRiskListed },
		);
		return { supplierTaxCode: taxCode, riskListed: true };
	}

	// ── Standardized sales postings (consumed from POS events) ─────────

	/**
	 * Revenue posting for a completed POS sale:
	 * Dr cash/bank/receivable (by payment method) for the grand total,
	 * Cr sales revenue for the goods amount, Cr VAT payable for the tax.
	 * Idempotent by orderId.
	 */
	postSalesRevenue(
		tenantId: string,
		input: {
			orderId: string;
			paymentMethod: SalesPaymentMethod;
			goodsAmount: number;
			vatAmount: number;
			date?: number;
		},
		options: CallOptions = {},
	): JournalEntry {
		const goodsAmount = assertAmount(input.goodsAmount, "goodsAmount");
		const vatAmount = assertAmount(input.vatAmount, "vatAmount");
		const lines: JournalLine[] = [
			{
				accountCode: cashAccountFor(input.paymentMethod),
				debit: goodsAmount + vatAmount,
				credit: 0,
			},
			{
				accountCode: ACCOUNT_CODES.revenue,
				debit: 0,
				credit: goodsAmount,
			},
		];
		if (vatAmount > 0) {
			lines.push({
				accountCode: ACCOUNT_CODES.vatPayable,
				debit: 0,
				credit: vatAmount,
			});
		}
		return this.postEntry(
			tenantId,
			{
				date: input.date,
				memo: `POS sale ${input.orderId}`,
				lines,
				referenceType: "pos-order",
				referenceId: input.orderId,
			},
			options,
		);
	}

	/**
	 * Reversal posting for a POS return: mirrors the sale entry so the
	 * original document and its reversal both stay on the ledger.
	 * Idempotent by returnId.
	 */
	postSalesReversal(
		tenantId: string,
		input: {
			returnId: string;
			orderId: string;
			paymentMethod: SalesPaymentMethod;
			goodsAmount: number;
			vatAmount: number;
			date?: number;
		},
		options: CallOptions = {},
	): JournalEntry {
		const goodsAmount = assertAmount(input.goodsAmount, "goodsAmount");
		const vatAmount = assertAmount(input.vatAmount, "vatAmount");
		const lines: JournalLine[] = [
			{
				accountCode: ACCOUNT_CODES.revenue,
				debit: goodsAmount,
				credit: 0,
			},
			{
				accountCode: cashAccountFor(input.paymentMethod),
				debit: 0,
				credit: goodsAmount + vatAmount,
			},
		];
		if (vatAmount > 0) {
			lines.splice(1, 0, {
				accountCode: ACCOUNT_CODES.vatPayable,
				debit: vatAmount,
				credit: 0,
			});
		}
		return this.postEntry(
			tenantId,
			{
				date: input.date,
				memo: `POS return ${input.returnId} for order ${input.orderId}`,
				lines,
				referenceType: "pos-return",
				referenceId: input.returnId,
			},
			options,
		);
	}

	// ── Internals ───────────────────────────────────────────────────────

	/** Allowlist snapshot for the audit trail (no tenant/timestamps). */
	private accountSnapshot(account: LedgerAccount): Record<string, unknown> {
		return {
			code: account.code,
			name: account.name,
			type: account.type,
			normalSide: account.normalSide,
			active: account.active,
			system: account.system,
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
			module: "accounting",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
