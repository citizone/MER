import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type { AccountingService } from "../../../../finance/modules/accounting/application/accounting.service";
import type { PosSalesService } from "../../../../sales/modules/pos-sales/application/pos-sales.service";
import type { PosOrder } from "../../../../sales/modules/pos-sales/domain/order";
import type { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import type { StockBalance } from "../../../../supply/modules/catalog-inventory/domain/inventory";
import type { PurchasingService } from "../../../../supply/modules/purchasing/application/purchasing.service";
import {
	SENSITIVE_AI_SCOPES,
	type AccountingProposal,
	type AiDocumentExtraction,
	type AiQueryKind,
	type AiQueryLog,
	type AiScope,
	type AnomalyAlert,
	type DraftContent,
	type DraftKind,
	type ExtractionIssue,
	type ForecastDay,
	type ForecastRun,
	type Suggestion,
} from "../domain/ai-copilot";
import type { AiCopilotStore } from "./ai-copilot-store";
import {
	DeterministicMockOcrAdapter,
	type DocumentExtractorAdapter,
	type OcrDocumentPayload,
} from "./ocr-adapter";

export interface AiCopilotServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Ledger writes + input-invoice validation go through accounting. */
	accounting?: AccountingService;
	/** Sales figures are read from POS orders, never from POS tables. */
	posSales?: PosSalesService;
	/** Stock figures are read from inventory balances. */
	inventory?: CatalogInventoryService;
	/** Supplier + lead-time context for purchase suggestions. */
	purchasing?: PurchasingService;
	/** OCR adapter seam; defaults to the deterministic mock adapter. */
	extractor?: DocumentExtractorAdapter;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** Role the actor acts under, for the AIC-01 permission frame. */
	role?: string;
	/** Data scopes explicitly granted to this actor (AIC-01 / AIC-08). */
	scopes?: readonly string[];
	/** Approver's explicit confirmation for uncertain extractions. */
	manualConfirmed?: boolean;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

/** Rule-based account mapping for purchase-document proposals (AIC-03). */
export const AI_ACCOUNT_MAPPING = {
	/** Lines matched to a catalog SKU are goods bought for resale. */
	inventory: "156",
	/** Unmatched lines are treated as services / overhead. */
	expense: "642",
	inputVat: "133",
	payable: "331",
} as const;

const LOW_CONFIDENCE_THRESHOLD = 0.8;
const DAY_MS = 86_400_000;

function dayKey(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

function startOfUtcDay(ms: number): number {
	return Math.floor(ms / DAY_MS) * DAY_MS;
}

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

/**
 * AI Copilot application service (AIC). The copilot reads the business
 * through the owning modules' public services and writes only its own
 * artefacts; the single write it performs into another module is the
 * approval of an accounting proposal, which goes through the
 * accounting service after a human decision and lands in the audit
 * trail. Sensitive scopes (payroll, cost) are refused unless the
 * caller carries an explicit grant — and the refusal itself is logged
 * (AIC-01 / AIC-08).
 */
export class AiCopilotService {
	private readonly extractor: DocumentExtractorAdapter;

	constructor(
		private readonly store: AiCopilotStore,
		private readonly deps: AiCopilotServiceDeps = {},
	) {
		this.extractor = deps.extractor ?? new DeterministicMockOcrAdapter();
	}

	// ── Document extraction (AIC-02) ────────────────────────────────────

	extractDocument(
		tenantId: string,
		payload: OcrDocumentPayload,
		options: CallOptions = {},
	): AiDocumentExtraction {
		if (!payload || !Array.isArray(payload.lines)) {
			throw new ApiError(
				"INVALID_DOCUMENT",
				"document payload must carry a lines array",
				400,
			);
		}
		const result = this.extractor.extract(payload);
		const subtotal = result.lines.reduce(
			(sum, line) => sum + line.amount,
			0,
		);
		const totalAmount = subtotal + result.vatAmount;
		const issues: ExtractionIssue[] = [];
		const isInvoice =
			payload.documentType === "purchase-invoice" ||
			payload.documentType === "sales-invoice";
		if (isInvoice && !payload.supplierTaxCode) {
			issues.push({
				code: "missing-tax-code",
				message:
					"Document carries no supplier tax code (MST); accounting cannot book it as a tax invoice",
			});
		}
		if (
			payload.totalAmount !== undefined &&
			payload.totalAmount !== totalAmount
		) {
			issues.push({
				code: "total-mismatch",
				message: `Declared total ${payload.totalAmount} does not match the computed total ${totalAmount} (lines + VAT)`,
			});
		}
		if (payload.invoiceNumber) {
			const duplicate = this.store.findExtractionByInvoice(
				tenantId,
				payload.invoiceNumber,
				payload.supplierTaxCode,
			);
			if (duplicate) {
				issues.push({
					code: "duplicate-invoice",
					message: `Invoice ${payload.invoiceNumber} was already extracted (${duplicate.id})`,
				});
			}
		}
		result.lines.forEach((line, index) => {
			if (!line.sku) {
				issues.push({
					code: "unmatched-line",
					message: `Line ${index + 1} ("${line.description}") matches no catalog SKU`,
					lineIndex: index,
				});
			}
			if (line.confidence < LOW_CONFIDENCE_THRESHOLD) {
				issues.push({
					code: "low-confidence",
					message: `Line ${index + 1} confidence ${line.confidence.toFixed(2)} is below ${LOW_CONFIDENCE_THRESHOLD}`,
					lineIndex: index,
				});
			}
		});
		const requiresManualConfirmation = issues.length > 0;
		const extraction: AiDocumentExtraction = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			documentType: payload.documentType,
			invoiceNumber: payload.invoiceNumber,
			supplierName: payload.supplierName,
			supplierTaxCode: payload.supplierTaxCode,
			issueDate: payload.issueDate,
			lines: result.lines,
			subtotal,
			vatAmount: result.vatAmount,
			totalAmount,
			declaredTotalAmount: payload.totalAmount,
			confidence: result.confidence,
			issues,
			status: requiresManualConfirmation
				? "needs-confirmation"
				: "extracted",
			requiresManualConfirmation,
			adapterName: this.extractor.name,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertExtraction(extraction);
		this.log(tenantId, "extract", "accounting", options, {
			detail: `extraction ${extraction.id}: ${issues.length} issue(s)`,
		});
		this.audit(tenantId, options, "ai.document-extracted", extraction.id, {
			invoiceNumber: extraction.invoiceNumber,
			totalAmount: extraction.totalAmount,
			issueCount: issues.length,
		});
		return extraction;
	}

	getExtraction(
		tenantId: string,
		extractionId: string,
	): AiDocumentExtraction {
		const extraction = this.store.findExtraction(tenantId, extractionId);
		if (!extraction)
			throw new ApiError(
				"AI_EXTRACTION_NOT_FOUND",
				"Extraction not found",
				404,
			);
		return extraction;
	}

	// ── Accounting proposals (AIC-03) ───────────────────────────────────

	createAccountingProposal(
		tenantId: string,
		extractionId: string,
		options: CallOptions = {},
	): AccountingProposal {
		const extraction = this.getExtraction(tenantId, extractionId);
		const existing = this.store.findProposalByExtraction(
			tenantId,
			extractionId,
		);
		if (existing) return existing;
		if (this.deps.accounting && extraction.invoiceNumber) {
			const validation = this.deps.accounting.validateInputInvoice(
				tenantId,
				{
					invoiceNumber: extraction.invoiceNumber,
					supplierTaxCode: extraction.supplierTaxCode ?? "",
					supplierName: extraction.supplierName,
					totalAmount: extraction.totalAmount,
				},
				{ actorId: options.actorId },
			);
			if (!validation.valid) {
				throw new ApiError(
					"INPUT_INVOICE_INVALID",
					`Input invoice blocked: ${validation.issues
						.map((issue) => issue.message)
						.join("; ")}`,
					422,
					{ issues: validation.issues },
				);
			}
		}
		const debitByAccount = new Map<string, number>();
		for (const line of extraction.lines) {
			const account = line.sku
				? AI_ACCOUNT_MAPPING.inventory
				: AI_ACCOUNT_MAPPING.expense;
			debitByAccount.set(
				account,
				(debitByAccount.get(account) ?? 0) + line.amount,
			);
		}
		const lines = [...debitByAccount.entries()]
			.filter(([, amount]) => amount > 0)
			.map(([accountCode, amount]) => ({
				accountCode,
				debit: amount,
				credit: 0,
			}));
		if (extraction.vatAmount > 0) {
			lines.push({
				accountCode: AI_ACCOUNT_MAPPING.inputVat,
				debit: extraction.vatAmount,
				credit: 0,
			});
		}
		lines.push({
			accountCode: AI_ACCOUNT_MAPPING.payable,
			debit: 0,
			credit: extraction.totalAmount,
		});
		const proposal: AccountingProposal = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			extractionId: extraction.id,
			memo: `Purchase invoice ${extraction.invoiceNumber ?? extraction.id} — ${extraction.supplierName ?? "supplier"} (AI proposal)`,
			lines,
			totalDebit: extraction.totalAmount,
			totalCredit: extraction.totalAmount,
			status: "pending",
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertProposal(proposal);
		this.log(tenantId, "proposal", "accounting", options, {
			detail: `proposal ${proposal.id} for extraction ${extraction.id}`,
		});
		this.audit(tenantId, options, "ai.proposal-created", proposal.id, {
			extractionId: extraction.id,
			totalAmount: extraction.totalAmount,
		});
		return proposal;
	}

	getProposal(tenantId: string, proposalId: string): AccountingProposal {
		const proposal = this.store.findProposal(tenantId, proposalId);
		if (!proposal)
			throw new ApiError(
				"AI_PROPOSAL_NOT_FOUND",
				"Accounting proposal not found",
				404,
			);
		return proposal;
	}

	/**
	 * Approves a proposal: the ONLY path from AI output to the ledger.
	 * Requires the accounting service, and — for extractions flagged
	 * uncertain (AIC-08) — the approver's explicit manual confirmation.
	 * Posting is idempotent by proposal id through accounting's
	 * reference rule.
	 */
	approveProposal(
		tenantId: string,
		proposalId: string,
		options: CallOptions = {},
	): AccountingProposal {
		const proposal = this.getProposal(tenantId, proposalId);
		if (proposal.status !== "pending") {
			throw new ApiError(
				"AI_PROPOSAL_DECIDED",
				`Proposal already ${proposal.status}`,
				409,
			);
		}
		const extraction = this.getExtraction(tenantId, proposal.extractionId);
		if (
			extraction.requiresManualConfirmation &&
			options.manualConfirmed !== true
		) {
			throw new ApiError(
				"AI_MANUAL_CONFIRMATION_REQUIRED",
				"The source extraction has open issues; approval needs manualConfirmed: true (AIC-08)",
				409,
				{ issues: extraction.issues },
			);
		}
		if (!this.deps.accounting) {
			throw new ApiError(
				"AI_ACCOUNTING_NOT_WIRED",
				"Accounting service is not wired into the copilot",
				500,
			);
		}
		const accounting = this.deps.accounting;
		if (
			!accounting
				.listAccounts(tenantId)
				.some((account) => account.code === AI_ACCOUNT_MAPPING.inputVat)
		) {
			accounting.createAccount(tenantId, {
				code: AI_ACCOUNT_MAPPING.inputVat,
				name: "Input VAT",
				type: "asset",
				normalSide: "debit",
			});
		}
		const entry = accounting.postEntry(
			tenantId,
			{
				date: extraction.issueDate,
				memo: proposal.memo,
				lines: proposal.lines,
				referenceType: "ai-accounting-proposal",
				referenceId: proposal.id,
			},
			options,
		);
		const updated: AccountingProposal = {
			...proposal,
			status: "approved",
			journalEntryId: entry.id,
			decidedBy: options.actorId,
			decidedAt: Date.now(),
		};
		this.store.updateProposal(updated);
		this.log(tenantId, "proposal-decision", "accounting", options, {
			detail: `proposal ${proposal.id} approved → journal ${entry.id}`,
		});
		this.audit(tenantId, options, "ai.proposal-approved", proposal.id, {
			journalEntryId: entry.id,
			totalAmount: proposal.totalCredit,
		});
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `ai.proposal-approved:${proposal.id}`,
				type: "ai.proposal-approved",
				tenantId: tenantId.trim().toLowerCase(),
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					proposalId: proposal.id,
					extractionId: extraction.id,
					journalEntryId: entry.id,
					totalAmount: proposal.totalCredit,
				},
			});
		}
		return updated;
	}

	/** Rejects a proposal: nothing is posted, the decision is logged. */
	rejectProposal(
		tenantId: string,
		proposalId: string,
		options: CallOptions & { note?: string } = {},
	): AccountingProposal {
		const proposal = this.getProposal(tenantId, proposalId);
		if (proposal.status !== "pending") {
			throw new ApiError(
				"AI_PROPOSAL_DECIDED",
				`Proposal already ${proposal.status}`,
				409,
			);
		}
		const updated: AccountingProposal = {
			...proposal,
			status: "rejected",
			decidedBy: options.actorId,
			decidedAt: Date.now(),
			decisionNote: options.note,
		};
		this.store.updateProposal(updated);
		this.log(tenantId, "proposal-decision", "accounting", options, {
			detail: `proposal ${proposal.id} rejected${options.note ? `: ${options.note}` : ""}`,
		});
		this.audit(tenantId, options, "ai.proposal-rejected", proposal.id, {
			note: options.note,
		});
		return updated;
	}

	// ── Natural-language questions (AIC-04) ─────────────────────────────

	/**
	 * Answers a question from a small set of controlled report queries.
	 * The question selects a registered source (POS revenue, inventory
	 * balances); the answer always carries the source figures it was
	 * built from, and the query is written to the AIC-01 log. Payroll
	 * and cost questions are sensitive scopes (AIC-08).
	 */
	ask(
		tenantId: string,
		input: { question: string; role?: string; scopes?: readonly string[] },
		options: CallOptions = {},
	): {
		question: string;
		answer: string;
		figures: Record<string, number>;
		sources: { module: string; metric: string }[];
	} {
		const question = assertNonEmptyString(input.question, "question");
		const callOptions: CallOptions = {
			...options,
			role: input.role ?? options.role,
			scopes: input.scopes ?? options.scopes,
		};
		const lower = question.toLowerCase();
		const scope: AiScope = /lương|payroll/.test(lower)
			? "payroll"
			: /giá vốn|cogs|cost of goods/.test(lower)
				? "cost"
				: /tồn kho|stock|inventory/.test(lower)
					? "inventory"
					: /công nợ|phải thu|receivable/.test(lower)
						? "accounting"
						: "sales";
		this.assertScope(tenantId, scope, callOptions, { question });
		const daysMatch = lower.match(/(\d+)\s*ngày/);
		const daysText = daysMatch?.[1];
		const periodDays = daysText ? Math.max(1, parseInt(daysText, 10)) : 7;
		if (scope === "inventory") {
			const balances = this.collectBalances(tenantId);
			const figures = {
				skuCount: balances.length,
				totalOnHand: balances.reduce((sum, b) => sum + b.onHand, 0),
				totalAvailable: balances.reduce(
					(sum, b) => sum + b.available,
					0,
				),
				lowStockCount: balances.filter(
					(b) =>
						b.lowStockThreshold !== undefined &&
						b.available <= b.lowStockThreshold,
				).length,
			};
			const answer = `Hiện có ${figures.skuCount} dòng tồn theo kho/SKU, tổng tồn khả dụng ${figures.totalAvailable} đơn vị, ${figures.lowStockCount} dòng đang ở hoặc dưới ngưỡng tồn thấp.`;
			this.log(tenantId, "ask", scope, callOptions, { question });
			return {
				question,
				answer,
				figures,
				sources: [
					{ module: "catalog-inventory", metric: "stock.balances" },
				],
			};
		}
		if (scope === "accounting") {
			const answer =
				"Số liệu công nợ phải thu do finance-receivables phụ trách; copilot chưa nối nguồn này nên không suy đoán con số. Hãy xem báo cáo tuổi nợ của module công nợ.";
			this.log(tenantId, "ask", scope, callOptions, { question });
			return {
				question,
				answer,
				figures: {},
				sources: [
					{ module: "finance-receivables", metric: "debt.aging" },
				],
			};
		}
		if (scope === "payroll" || scope === "cost") {
			const answer =
				"Phạm vi đã được cấp quyền nhưng nguồn dữ liệu tương ứng chưa nối vào copilot trong triển khai này; không có con số nào được suy đoán.";
			this.log(tenantId, "ask", scope, callOptions, { question });
			return { question, answer, figures: {}, sources: [] };
		}
		const since = Date.now() - periodDays * DAY_MS;
		const orders = this.collectOrders(tenantId).filter(
			(order) => order.createdAt >= since && order.status !== "returned",
		);
		const revenue = orders.reduce((sum, order) => sum + order.total, 0);
		const figures = {
			periodDays,
			revenue,
			orderCount: orders.length,
			averageOrderValue:
				orders.length === 0 ? 0 : Math.round(revenue / orders.length),
		};
		const answer = `Doanh thu ${periodDays} ngày gần nhất: ${revenue} VND từ ${orders.length} đơn POS (trung bình ${figures.averageOrderValue} VND/đơn).`;
		this.log(tenantId, "ask", scope, callOptions, { question });
		return {
			question,
			answer,
			figures,
			sources: [{ module: "pos-sales", metric: "orders.total" }],
		};
	}

	// ── Suggestions (AIC-05) ────────────────────────────────────────────

	/**
	 * Computes purchase / transfer suggestions from POS sales velocity
	 * and live inventory balances. Lead time per SKU comes from the
	 * most recent purchase order carrying it (expected vs created), or
	 * a documented 7-day default when no PO history exists. Results
	 * are snapshotted once per day per SKU + warehouse + kind.
	 */
	getSuggestions(
		tenantId: string,
		options: CallOptions & { windowDays?: number } = {},
	): Suggestion[] {
		const windowDays = options.windowDays ?? 30;
		const velocity = this.salesVelocity(tenantId, windowDays);
		const balances = this.collectBalances(tenantId);
		const today = dayKey(Date.now());
		for (const balance of balances) {
			const dailySales =
				velocity.get(`${balance.warehouseId}:${balance.sku}`) ?? 0;
			if (dailySales <= 0) continue;
			const daysOfCover = balance.available / dailySales;
			const { supplierId, leadTimeDays } = this.leadTimeFor(
				tenantId,
				balance.sku,
				balance.warehouseId,
			);
			if (daysOfCover >= leadTimeDays + 3) continue;
			const deficit = Math.max(
				1,
				Math.ceil(
					dailySales * (leadTimeDays + 3 + 7) - balance.available,
				),
			);
			const donor = balances
				.filter(
					(other) =>
						other.sku === balance.sku &&
						other.warehouseId !== balance.warehouseId &&
						other.available / dailySales > 60,
				)
				.sort((a, b) => b.available - a.available)[0];
			if (donor) {
				const surplus = Math.floor(donor.available - dailySales * 30);
				this.rememberSuggestion(tenantId, {
					kind: "transfer",
					sku: balance.sku,
					warehouseId: balance.warehouseId,
					targetWarehouseId: donor.warehouseId,
					supplierId,
					available: balance.available,
					dailySales,
					daysOfCover,
					leadTimeDays,
					suggestedQuantity: Math.max(
						1,
						Math.min(deficit, Math.max(1, surplus)),
					),
					reason: `Kho ${balance.warehouseId} chỉ còn ${daysOfCover.toFixed(1)} ngày bán cho SKU ${balance.sku}, trong khi kho ${donor.warehouseId} dư trên 60 ngày bán — chuyển kho nhanh hơn đặt mua mới.`,
					key: `${today}:transfer:${balance.sku}:${balance.warehouseId}:${donor.warehouseId}`,
				});
			} else {
				this.rememberSuggestion(tenantId, {
					kind: "purchase",
					sku: balance.sku,
					warehouseId: balance.warehouseId,
					supplierId,
					available: balance.available,
					dailySales,
					daysOfCover,
					leadTimeDays,
					suggestedQuantity: deficit,
					reason: `SKU ${balance.sku} tại kho ${balance.warehouseId} còn ${daysOfCover.toFixed(1)} ngày bán, thấp hơn thời gian giao ${leadTimeDays} ngày + 3 ngày an toàn.`,
					key: `${today}:purchase:${balance.sku}:${balance.warehouseId}:`,
				});
			}
		}
		this.log(tenantId, "suggestion", "purchasing", options, {
			detail: `suggestions computed over ${windowDays} days`,
		});
		return this.store
			.listSuggestions(tenantId)
			.sort(
				(a, b) =>
					(a.daysOfCover ?? Number.MAX_SAFE_INTEGER) -
					(b.daysOfCover ?? Number.MAX_SAFE_INTEGER),
			);
	}

	// ── Forecasts & anomalies (AIC-06) ──────────────────────────────────

	/**
	 * Runs the deterministic forecast documented on ForecastRun:
	 * trailing-window daily mean scaled by weekday seasonality. Also
	 * reports SKUs whose cover ends inside the horizon.
	 */
	runForecast(
		tenantId: string,
		input: { horizonDays?: number; windowDays?: number } = {},
		options: CallOptions = {},
	): ForecastRun {
		const horizonDays = Math.min(90, Math.max(1, input.horizonDays ?? 7));
		const windowDays = Math.min(90, Math.max(7, input.windowDays ?? 28));
		const todayStart = startOfUtcDay(Date.now());
		const history: ForecastDay[] = [];
		const daily = this.dailyRevenue(tenantId);
		for (let offset = windowDays - 1; offset >= 0; offset--) {
			const dayStart = todayStart - offset * DAY_MS;
			history.push({
				date: dayKey(dayStart),
				amount: daily.get(dayKey(dayStart)) ?? 0,
			});
		}
		const baseline =
			history.reduce((sum, day) => sum + day.amount, 0) / windowDays;
		const weekdayMean = new Map<number, { sum: number; count: number }>();
		for (const day of history) {
			const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
			const row = weekdayMean.get(weekday) ?? { sum: 0, count: 0 };
			row.sum += day.amount;
			row.count += 1;
			weekdayMean.set(weekday, row);
		}
		const forecast: ForecastDay[] = [];
		for (let offset = 1; offset <= horizonDays; offset++) {
			const dayStart = todayStart + offset * DAY_MS;
			const weekday = new Date(dayStart).getUTCDay();
			const row = weekdayMean.get(weekday);
			const factor =
				baseline > 0 && row && row.count > 0
					? row.sum / row.count / baseline
					: 1;
			forecast.push({
				date: dayKey(dayStart),
				amount: Math.round(baseline * factor),
			});
		}
		const velocity = this.salesVelocity(tenantId, 30);
		const stockRisks = this.collectBalances(tenantId)
			.map((balance) => {
				const dailySales =
					velocity.get(`${balance.warehouseId}:${balance.sku}`) ?? 0;
				return {
					sku: balance.sku,
					warehouseId: balance.warehouseId,
					daysOfCover:
						dailySales > 0
							? balance.available / dailySales
							: Number.MAX_SAFE_INTEGER,
				};
			})
			.filter((row) => row.daysOfCover < horizonDays)
			.map((row) => ({
				sku: row.sku,
				warehouseId: row.warehouseId,
				daysOfCover: Math.round(row.daysOfCover * 10) / 10,
			}));
		const run: ForecastRun = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			horizonDays,
			windowDays,
			method: "trailing-mean with weekday seasonality (weekday mean / overall mean, factor 1 without history)",
			baselineDailyAverage: Math.round(baseline),
			history,
			forecast,
			totalForecast: forecast.reduce((sum, day) => sum + day.amount, 0),
			stockRisks,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertForecastRun(run);
		this.log(tenantId, "forecast", "sales", options, {
			detail: `forecast ${run.id}: horizon ${horizonDays}d, total ${run.totalForecast}`,
		});
		return run;
	}

	getForecastRun(tenantId: string, runId: string): ForecastRun {
		const run = this.store.findForecastRun(tenantId, runId);
		if (!run)
			throw new ApiError(
				"AI_FORECAST_NOT_FOUND",
				"Forecast run not found",
				404,
			);
		return run;
	}

	/**
	 * Scans for anomalies: yesterday's revenue against the previous
	 * 14-day mean (drop ≤ 70% or spike ≥ 150%), SKUs sold in the last
	 * 7 days that are now out of stock, and SKUs holding more than 90
	 * days of cover. New alerts are persisted, audited and published
	 * as `ai.anomaly-detected`; re-scans do not duplicate them.
	 */
	scanAnomalies(tenantId: string, options: CallOptions = {}): AnomalyAlert[] {
		const daily = this.dailyRevenue(tenantId);
		const todayStart = startOfUtcDay(Date.now());
		const yesterday = dayKey(todayStart - DAY_MS);
		const observed = daily.get(yesterday) ?? 0;
		let baselineSum = 0;
		for (let offset = 2; offset <= 15; offset++) {
			baselineSum += daily.get(dayKey(todayStart - offset * DAY_MS)) ?? 0;
		}
		const baseline = baselineSum / 14;
		if (baseline > 0) {
			const ratio = observed / baseline;
			if (ratio <= 0.7) {
				this.rememberAnomaly(tenantId, options, {
					kind: "revenue-drop",
					metric: `revenue:${yesterday}`,
					observedValue: observed,
					baselineValue: Math.round(baseline),
					deviationRatio: ratio,
					detail: `Doanh thu ${yesterday} đạt ${observed} VND, chỉ bằng ${(ratio * 100).toFixed(0)}% mức trung bình 14 ngày trước đó (${Math.round(baseline)} VND).`,
					key: `revenue-drop:revenue:${yesterday}`,
				});
			} else if (ratio >= 1.5) {
				this.rememberAnomaly(tenantId, options, {
					kind: "revenue-spike",
					metric: `revenue:${yesterday}`,
					observedValue: observed,
					baselineValue: Math.round(baseline),
					deviationRatio: ratio,
					detail: `Doanh thu ${yesterday} đạt ${observed} VND, gấp ${ratio.toFixed(2)} lần mức trung bình 14 ngày trước đó (${Math.round(baseline)} VND).`,
					key: `revenue-spike:revenue:${yesterday}`,
				});
			}
		}
		const velocity = this.salesVelocity(tenantId, 7);
		const soldSkus = new Set(
			[...velocity.entries()]
				.filter(([, dailySales]) => dailySales > 0)
				.map(([key]) => key.split(":").slice(1).join(":")),
		);
		const availableBySku = new Map<string, number>();
		const dailyBySku = new Map<string, number>();
		for (const balance of this.collectBalances(tenantId)) {
			availableBySku.set(
				balance.sku,
				(availableBySku.get(balance.sku) ?? 0) + balance.available,
			);
		}
		for (const [key, dailySales] of velocity.entries()) {
			const sku = key.split(":").slice(1).join(":");
			dailyBySku.set(sku, (dailyBySku.get(sku) ?? 0) + dailySales);
		}
		const today = dayKey(Date.now());
		for (const sku of soldSkus) {
			const available = availableBySku.get(sku) ?? 0;
			if (available <= 0) {
				this.rememberAnomaly(tenantId, options, {
					kind: "stock-out-risk",
					metric: sku,
					observedValue: 0,
					baselineValue: Math.round((dailyBySku.get(sku) ?? 0) * 7),
					deviationRatio: 0,
					detail: `SKU ${sku} vẫn bán trong 7 ngày qua nhưng tồn khả dụng toàn hệ thống đã về 0.`,
					key: `stock-out-risk:${sku}:${today}`,
				});
				continue;
			}
			const dailySales = dailyBySku.get(sku) ?? 0;
			if (dailySales > 0 && available / dailySales > 90) {
				this.rememberAnomaly(tenantId, options, {
					kind: "stock-overstock",
					metric: sku,
					observedValue: available,
					baselineValue: Math.round(dailySales * 90),
					deviationRatio: available / (dailySales * 90),
					detail: `SKU ${sku} tồn ${available} đơn vị, tương đương ${(available / dailySales).toFixed(0)} ngày bán — vượt ngưỡng 90 ngày.`,
					key: `stock-overstock:${sku}:${today}`,
				});
			}
		}
		this.log(tenantId, "anomaly-scan", "sales", options, {
			detail: "anomaly scan completed",
		});
		return this.store
			.listAnomalies(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── Draft content (AIC-07) ──────────────────────────────────────────

	/** Creates AI-suggested content. The output is always a draft. */
	createDraft(
		tenantId: string,
		input: { kind: DraftKind; context: Record<string, unknown> },
		options: CallOptions = {},
	): DraftContent {
		const context = input.context ?? {};
		let title: string;
		let body: string;
		if (input.kind === "product-description") {
			const name = String(
				context.productName ?? context.name ?? "Sản phẩm",
			);
			const sku = String(context.sku ?? "");
			const attributes = Object.entries(context)
				.filter(
					([key]) => !["productName", "name", "sku"].includes(key),
				)
				.map(([key, value]) => `${key}: ${String(value)}`)
				.join("; ");
			title = `Mô tả sản phẩm — ${name}`;
			body = `${name}${sku ? ` (${sku})` : ""} — lựa chọn đáng tin cậy cho nhu cầu hằng ngày, chất lượng được kiểm tra trước khi giao.${attributes ? ` Thông tin thêm: ${attributes}.` : ""} Đặt hàng ngay để được tư vấn và giao nhanh.`;
		} else if (input.kind === "debt-reminder") {
			const customerName = String(context.customerName ?? "Quý khách");
			const amount = assertMoney(context.amount ?? 0, "amount");
			const dueDate = String(context.dueDate ?? "");
			title = `Nhắc nợ — ${customerName}`;
			body = `Kính gửi ${customerName}, chúng tôi xin nhắc khoản công nợ ${amount} VND${dueDate ? ` đến hạn ngày ${dueDate}` : ""}. Quý khách vui lòng kiểm tra và sắp xếp thanh toán; nếu đã thanh toán, xin bỏ qua tin nhắn này. Xin cảm ơn.`;
		} else {
			const question = String(context.question ?? "");
			title = "Trả lời khách — bản nháp";
			body = `Cảm ơn bạn đã liên hệ${question ? ` về "${question}"` : ""}. Chúng tôi đã ghi nhận và sẽ kiểm tra ngay; bạn vui lòng cho xin thêm mã đơn hàng (nếu có) để được hỗ trợ nhanh nhất.`;
		}
		const draft: DraftContent = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			kind: input.kind,
			title,
			body,
			status: "draft",
			context,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertDraft(draft);
		this.log(
			tenantId,
			"draft",
			input.kind === "debt-reminder" ? "accounting" : "sales",
			options,
			{ detail: `draft ${draft.id} (${input.kind})` },
		);
		return draft;
	}

	listDrafts(
		tenantId: string,
		filter: { kind?: DraftKind } = {},
	): DraftContent[] {
		return this.store
			.listDrafts(tenantId)
			.filter(
				(draft) =>
					filter.kind === undefined || draft.kind === filter.kind,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── Query log (AIC-01) ──────────────────────────────────────────────

	listAuditLog(
		tenantId: string,
		filter: { kind?: AiQueryKind; blocked?: boolean } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<AiQueryLog> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listQueryLogs(tenantId)
			.filter((log) => {
				if (filter.kind !== undefined && log.kind !== filter.kind)
					return false;
				if (
					filter.blocked !== undefined &&
					log.blocked !== filter.blocked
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

	// ── Internals ───────────────────────────────────────────────────────

	private assertScope(
		tenantId: string,
		scope: AiScope,
		options: CallOptions,
		extra: { question?: string } = {},
	): void {
		if (!SENSITIVE_AI_SCOPES.includes(scope)) return;
		if ((options.scopes ?? []).includes(scope)) return;
		this.log(tenantId, "ask", scope, options, {
			question: extra.question,
			blocked: true,
			detail: `blocked: scope ${scope} not granted`,
		});
		throw new ApiError(
			"AI_SCOPE_FORBIDDEN",
			`Scope "${scope}" is sensitive: it needs an explicit grant for role ${options.role ?? "unknown"} (AIC-08)`,
			403,
			{ scope },
		);
	}

	private log(
		tenantId: string,
		kind: AiQueryKind,
		scope: AiScope,
		options: CallOptions,
		extra: { question?: string; blocked?: boolean; detail?: string },
	): AiQueryLog {
		const row: AiQueryLog = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			kind,
			actorId: options.actorId,
			role: options.role,
			scope,
			question: extra.question,
			blocked: extra.blocked ?? false,
			detail: extra.detail,
			correlationId: options.correlationId,
			createdAt: Date.now(),
		};
		this.store.insertQueryLog(row);
		return row;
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
			objectType: "ai-copilot",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}

	private collectOrders(tenantId: string): PosOrder[] {
		if (!this.deps.posSales) return [];
		const orders: PosOrder[] = [];
		let page = 1;
		for (;;) {
			const result = this.deps.posSales.listOrders(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			orders.push(...result.items);
			if (orders.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return orders;
	}

	private collectBalances(tenantId: string): StockBalance[] {
		if (!this.deps.inventory) return [];
		const balances: StockBalance[] = [];
		let page = 1;
		for (;;) {
			const result = this.deps.inventory.listBalances(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			balances.push(...result.items);
			if (balances.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return balances;
	}

	/** Mean units sold per day per warehouse + SKU over the window. */
	private salesVelocity(
		tenantId: string,
		windowDays: number,
	): Map<string, number> {
		const since = Date.now() - windowDays * DAY_MS;
		const quantities = new Map<string, number>();
		for (const order of this.collectOrders(tenantId)) {
			if (order.createdAt < since || order.status === "returned")
				continue;
			for (const line of order.lines) {
				const key = `${order.warehouseId}:${line.sku}`;
				quantities.set(key, (quantities.get(key) ?? 0) + line.quantity);
			}
		}
		const velocity = new Map<string, number>();
		for (const [key, quantity] of quantities.entries()) {
			velocity.set(key, quantity / windowDays);
		}
		return velocity;
	}

	private dailyRevenue(tenantId: string): Map<string, number> {
		const daily = new Map<string, number>();
		for (const order of this.collectOrders(tenantId)) {
			if (order.status === "returned") continue;
			const key = dayKey(order.createdAt);
			daily.set(key, (daily.get(key) ?? 0) + order.total);
		}
		return daily;
	}

	private leadTimeFor(
		tenantId: string,
		sku: string,
		warehouseId: string,
	): { supplierId?: string; leadTimeDays: number } {
		if (!this.deps.purchasing) return { leadTimeDays: 7 };
		let page = 1;
		let best: { supplierId: string; leadTimeDays: number } | undefined;
		for (;;) {
			const result = this.deps.purchasing.listPurchaseOrders(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			for (const order of result.items) {
				if (!order.lines.some((line) => line.sku === sku)) continue;
				if (best) continue;
				const leadTimeDays = order.expectedDate
					? Math.max(
							1,
							Math.round(
								(order.expectedDate - order.createdAt) / DAY_MS,
							),
						)
					: 7;
				best = { supplierId: order.supplierId, leadTimeDays };
				void warehouseId;
			}
			if (best || result.items.length === 0 || page * 200 >= result.total)
				break;
			page += 1;
		}
		return best ?? { leadTimeDays: 7 };
	}

	private rememberSuggestion(
		tenantId: string,
		input: Omit<Suggestion, "id" | "tenantId" | "createdAt"> & {
			key: string;
		},
	): void {
		const { key, ...fields } = input;
		if (this.store.findSuggestionByKey(tenantId, key)) return;
		const suggestion: Suggestion = {
			...fields,
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			createdAt: Date.now(),
		};
		this.store.insertSuggestion(suggestion);
		this.store.rememberSuggestionKey(tenantId, key, suggestion.id);
	}

	private rememberAnomaly(
		tenantId: string,
		options: CallOptions,
		input: Omit<AnomalyAlert, "id" | "tenantId" | "createdAt"> & {
			key: string;
		},
	): void {
		const { key, ...fields } = input;
		if (this.store.findAnomalyByKey(tenantId, key)) return;
		const alert: AnomalyAlert = {
			...fields,
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			createdAt: Date.now(),
		};
		this.store.insertAnomaly(alert);
		this.store.rememberAnomalyKey(tenantId, key, alert.id);
		this.audit(tenantId, options, "ai.anomaly-detected", alert.id, {
			kind: alert.kind,
			metric: alert.metric,
		});
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `ai.anomaly-detected:${alert.id}`,
				type: "ai.anomaly-detected",
				tenantId: tenantId.trim().toLowerCase(),
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					alertId: alert.id,
					kind: alert.kind,
					metric: alert.metric,
					deviationRatio: alert.deviationRatio,
				},
			});
		}
	}
}
