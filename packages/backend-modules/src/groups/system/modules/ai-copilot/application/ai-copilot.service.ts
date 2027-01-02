import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
	createCorrelationId,
	FieldValidator,
	paginate,
	parsePageQuery,
	normalizeSearchText,
	applyRate,
	divideTo,
	roundTo,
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
	type ConversationCommitment,
	type ConversationMessageInput,
	type ConversationNextAction,
	type ConversationSummary,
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

export const DRAFT_KINDS: readonly DraftKind[] = [
	"product-description",
	"debt-reminder",
	"customer-reply",
	"sales-order",
];

/** Validated sales-order specification carried by a sales-order draft. */
export interface SalesOrderDraftContext {
	shiftId: string;
	customerId: string;
	customerName?: string;
	warehouseId: string;
	lines: {
		sku: string;
		name?: string;
		quantity: number;
		unitPrice: number;
		discountAmount?: number;
	}[];
	vatRate: number;
	paymentMethod: "cash" | "bank-transfer" | "card";
}

/**
 * Validates a sales-order draft context at the service boundary
 * (ARCH-03): every wrong field is reported together in one
 * VALIDATION_FAILED response instead of failing one field at a time.
 */
export function parseSalesOrderDraftContext(
	context: Record<string, unknown>,
): SalesOrderDraftContext {
	const validator = new FieldValidator();
	let shiftId = "";
	let customerId = "";
	let warehouseId = "";
	let vatRate = 0.1;
	let paymentMethod: SalesOrderDraftContext["paymentMethod"] = "cash";
	const lines: SalesOrderDraftContext["lines"] = [];
	validator
		.check(() => {
			shiftId = assertString(context.shiftId, "context.shiftId");
		})
		.check(() => {
			customerId = assertString(context.customerId, "context.customerId");
		})
		.check(() => {
			warehouseId = assertString(
				context.warehouseId,
				"context.warehouseId",
			);
		})
		.check(() => {
			if (context.vatRate !== undefined) {
				vatRate = assertNumber(context.vatRate, "context.vatRate", {
					min: 0,
					max: 1,
				});
			}
		})
		.check(() => {
			if (context.paymentMethod !== undefined) {
				paymentMethod = assertEnum(
					context.paymentMethod,
					"context.paymentMethod",
					["cash", "bank-transfer", "card"] as const,
				);
			}
		});
	if (!Array.isArray(context.lines) || context.lines.length === 0) {
		validator.add(
			"context.lines",
			"REQUIRED",
			"context.lines must be an array with at least 1 line item",
		);
	} else if (context.lines.length > 100) {
		validator.add(
			"context.lines",
			"TOO_MANY",
			"context.lines at most 100 line items",
		);
	} else {
		context.lines.forEach((raw, index) => {
			const field = `context.lines[${index}]`;
			if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
				validator.add(
					field,
					"INVALID_LINE",
					`${field} must be an object`,
				);
				return;
			}
			const line = raw as Record<string, unknown>;
			let sku = "";
			let quantity = 0;
			let unitPrice = 0;
			let discountAmount: number | undefined;
			validator
				.check(() => {
					sku = assertString(line.sku, `${field}.sku`);
				})
				.check(() => {
					quantity = assertNumber(
						line.quantity,
						`${field}.quantity`,
						{
							integer: true,
							min: 1,
						},
					);
				})
				.check(() => {
					unitPrice = assertNumber(
						line.unitPrice,
						`${field}.unitPrice`,
						{ integer: true, min: 0 },
					);
				})
				.check(() => {
					if (line.discountAmount !== undefined) {
						discountAmount = assertNumber(
							line.discountAmount,
							`${field}.discountAmount`,
							{ integer: true, min: 0 },
						);
					}
				});
			if (
				discountAmount !== undefined &&
				quantity > 0 &&
				discountAmount > quantity * unitPrice
			) {
				validator.add(
					`${field}.discountAmount`,
					"TOO_LARGE",
					`${field}.discountAmount must not exceed the line amount`,
				);
			}
			lines.push({
				sku,
				name:
					typeof line.name === "string" && line.name.trim()
						? line.name.trim()
						: undefined,
				quantity,
				unitPrice,
				discountAmount,
			});
		});
	}
	validator.throwIfInvalid();
	return {
		shiftId,
		customerId,
		customerName:
			typeof context.customerName === "string" &&
			context.customerName.trim()
				? context.customerName.trim()
				: undefined,
		warehouseId,
		lines,
		vatRate,
		paymentMethod,
	};
}

/** Amounts like 1.500.000đ, 500k, 2,5 triệu — deterministic rules. */
function extractAmount(text: string): number | undefined {
	const scaled = text.match(
		/(\d+(?:[.,]\d+)?)\s*(triệu|trieu|tr|nghìn|nghin|ngàn|ngan|k)\b/i,
	);
	if (scaled) {
		const value = Number(scaled[1]!.replace(",", "."));
		const unit = scaled[2]!.toLowerCase();
		const factor =
			unit === "triệu" || unit === "trieu" || unit === "tr"
				? 1_000_000
				: 1_000;
		if (Number.isFinite(value) && value > 0)
			return applyRate(value, factor);
	}
	const grouped = text.match(
		/(\d{1,3}(?:[.,]\d{3})+)\s*(?:đ|vnd|vnđ|đồng|dong)?\b/i,
	);
	if (grouped) {
		const value = Number(grouped[1]!.replace(/[.,]/g, ""));
		if (value > 0) return value;
	}
	const plain = text.match(/(\d{5,})\s*(?:đ|vnd|vnđ|đồng|dong)\b/i);
	if (plain) return Number(plain[1]);
	return undefined;
}

function extractOrderCode(text: string): string | undefined {
	const labelled = text.match(
		/(?:mã|ma)\s*(?:đơn|don|hàng|hang)?\s*[:#]?\s*([A-Za-z]{1,5}[-_]?\d{3,})/i,
	);
	if (labelled) return labelled[1]!.toUpperCase();
	const coded = text.match(/\b((?:DH|ORD|SO|HD)[-_]?\d{3,})\b/i);
	return coded ? coded[1]!.toUpperCase() : undefined;
}

function isoDate(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

/** Explicit dd/mm/yyyy, dd-mm-yyyy, yyyy-mm-dd, plus relative phrases. */
function extractDueDate(text: string, now: number): string | undefined {
	const lower = text.toLowerCase();
	const dmy = lower.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
	if (dmy) {
		const day = Number(dmy[1]);
		const month = Number(dmy[2]);
		const year = Number(dmy[3]);
		const ms = Date.UTC(year, month - 1, day);
		const check = new Date(ms);
		if (
			check.getUTCDate() === day &&
			check.getUTCMonth() === month - 1 &&
			check.getUTCFullYear() === year
		) {
			return isoDate(ms);
		}
		return undefined;
	}
	const ymd = lower.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
	if (ymd) {
		const ms = Date.UTC(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
		if (isoDate(ms) === ymd[0]) return ymd[0];
		return undefined;
	}
	const norm = normalizeSearchText(text);
	if (norm.includes("ngay kia")) return isoDate(now + 2 * DAY_MS);
	if (norm.includes("ngay mai")) return isoDate(now + DAY_MS);
	if (norm.includes("tuan sau")) return isoDate(now + 7 * DAY_MS);
	if (norm.includes("hom nay")) return isoDate(now);
	return undefined;
}

// Matched against normalizeSearchText(message) so accented and
// unaccented phrasing ("cam kết" / "cam ket") both count.
const COMMITMENT_PATTERN =
	/\bse\b|cam ket|\bhua\b|thanh toan|chuyen khoan|giao hang|gui hang|chot don|xac nhan|\bhen\b|tra tien|dat hang|giu hang/;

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
				messageKey: "mer.system.aiCopilot.issueMissingTaxCode",
			});
		}
		if (
			payload.totalAmount !== undefined &&
			payload.totalAmount !== totalAmount
		) {
			issues.push({
				code: "total-mismatch",
				message: `Declared total ${payload.totalAmount} does not match the computed total ${totalAmount} (lines + VAT)`,
				messageKey: "mer.system.aiCopilot.issueTotalMismatch",
				messageParams: { v0: payload.totalAmount, v1: totalAmount },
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
					messageKey: "mer.system.aiCopilot.issueDuplicateInvoice",
					messageParams: { v0: payload.invoiceNumber },
				});
			}
		}
		const lowConfidenceThreshold = getNumberSetting(tenantId, "aiCopilot.lowConfidenceThreshold", LOW_CONFIDENCE_THRESHOLD);
		result.lines.forEach((line, index) => {
			if (!line.sku) {
				issues.push({
					code: "unmatched-line",
					message: `Line ${index + 1} ("${line.description}") matches no catalog SKU`,
					messageKey: "mer.system.aiCopilot.issueUnmatchedLine",
					messageParams: { v0: index + 1, v1: line.description },
					lineIndex: index,
				});
			}
			if (line.confidence < lowConfidenceThreshold) {
				issues.push({
					code: "low-confidence",
					message: `Line ${index + 1} confidence ${line.confidence.toFixed(2)} is below ${lowConfidenceThreshold}`,
					messageKey: "mer.system.aiCopilot.issueLowConfidence",
					messageParams: {
						v0: index + 1,
						v1: line.confidence.toFixed(2),
						v2: lowConfidenceThreshold,
					},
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
			...this.snapshot(extraction),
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
				this.audit(
					tenantId,
					options,
					"ai.proposal-created",
					extraction.id,
					{
						issueCodes: validation.issues.map(
							(issue) => issue.code,
						),
						reasonCode: "INPUT_INVOICE_INVALID",
					},
					this.snapshot(extraction),
					"denied",
				);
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
		this.audit(
			tenantId,
			options,
			"ai.proposal-created",
			proposal.id,
			this.snapshot(proposal),
			this.snapshot(extraction),
		);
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
			this.audit(
				tenantId,
				options,
				"ai.proposal-approved",
				proposal.id,
				{ status: "approved", reasonCode: "AI_PROPOSAL_DECIDED" },
				this.snapshot(proposal),
				"denied",
			);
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
			this.audit(
				tenantId,
				options,
				"ai.proposal-approved",
				proposal.id,
				{
					extractionId: extraction.id,
					issueCodes: extraction.issues.map((issue) => issue.code),
					reasonCode: "AI_MANUAL_CONFIRMATION_REQUIRED",
				},
				this.snapshot(proposal),
				"denied",
			);
			throw new ApiError(
				"AI_MANUAL_CONFIRMATION_REQUIRED",
				"The source extraction has open issues; approval needs manualConfirmed: true (AIC-08)",
				409,
				{ issues: extraction.issues },
			);
		}
		if (!this.deps.accounting) {
			this.audit(
				tenantId,
				options,
				"ai.proposal-approved",
				proposal.id,
				{ status: "approved", reasonCode: "AI_ACCOUNTING_NOT_WIRED" },
				this.snapshot(proposal),
				"denied",
			);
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
		this.audit(
			tenantId,
			options,
			"ai.proposal-approved",
			proposal.id,
			{ ...this.snapshot(updated), totalAmount: proposal.totalCredit },
			this.snapshot(proposal),
		);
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
			this.audit(
				tenantId,
				options,
				"ai.proposal-rejected",
				proposal.id,
				{
					status: "rejected",
					hasDecisionNote: Boolean(options.note),
					reasonCode: "AI_PROPOSAL_DECIDED",
				},
				this.snapshot(proposal),
				"denied",
			);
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
		this.audit(
			tenantId,
			options,
			"ai.proposal-rejected",
			proposal.id,
			{
				...this.snapshot(updated),
				hasDecisionNote: Boolean(options.note),
			},
			this.snapshot(proposal),
		);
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
		/** Locale key (mer.system.aiCopilot.*) for `answer`. */
		answerKey: string;
		answerParams?: Record<string, string | number>;
		figures: Record<string, number>;
		sources: { module: string; metric: string }[];
	} {
		const question = assertNonEmptyString(input.question, "question");
		const callOptions: CallOptions = {
			...options,
			role: input.role ?? options.role,
			scopes: input.scopes ?? options.scopes,
		};
		const lower = normalizeSearchText(question);
		const scope: AiScope = /luong|payroll/.test(lower)
			? "payroll"
			: /gia von|cogs|cost of goods/.test(lower)
				? "cost"
				: /ton kho|stock|inventory/.test(lower)
					? "inventory"
					: /cong no|phai thu|receivable/.test(lower)
						? "accounting"
						: "sales";
		this.assertScope(tenantId, scope, callOptions, { question });
		const daysMatch = lower.match(/(\d+)\s*ngay/);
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
			const answer = `There are ${figures.skuCount} stock lines by warehouse/SKU, total available stock ${figures.totalAvailable} units, ${figures.lowStockCount} lines at or below the low-stock threshold.`;
			this.log(tenantId, "ask", scope, callOptions, { question });
			return {
				question,
				answer,
				answerKey: "mer.system.aiCopilot.answerInventory",
				answerParams: {
					v0: figures.skuCount,
					v1: figures.totalAvailable,
					v2: figures.lowStockCount,
				},
				figures,
				sources: [
					{ module: "catalog-inventory", metric: "stock.balances" },
				],
			};
		}
		if (scope === "accounting") {
			const answer =
				"Receivables figures are owned by finance-receivables; the copilot is not connected to this source yet, so no figures are guessed. See the receivables aging report.";
			this.log(tenantId, "ask", scope, callOptions, { question });
			return {
				question,
				answer,
				answerKey: "mer.system.aiCopilot.answerReceivablesUnavailable",
				figures: {},
				sources: [
					{ module: "finance-receivables", metric: "debt.aging" },
				],
			};
		}
		if (scope === "payroll" || scope === "cost") {
			const answer =
				"The scope is granted but the corresponding data source is not connected to the copilot in this deployment; no figures are guessed.";
			this.log(tenantId, "ask", scope, callOptions, { question });
			return {
				question,
				answer,
				answerKey: "mer.system.aiCopilot.answerScopeUnavailable",
				figures: {},
				sources: [],
			};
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
				orders.length === 0 ? 0 : divideTo(revenue, orders.length),
		};
		const answer = `Doanh thu ${periodDays} last days: ${revenue} VND from ${orders.length} POS orders (average ${figures.averageOrderValue} VND/order).`;
		this.log(tenantId, "ask", scope, callOptions, { question });
		return {
			question,
			answer,
			answerKey: "mer.system.aiCopilot.answerRevenue",
			answerParams: {
				v0: periodDays,
				v1: revenue,
				v2: orders.length,
				v3: figures.averageOrderValue,
			},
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
				this.rememberSuggestion(tenantId, options, {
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
					reason: `Kho ${balance.warehouseId} has only ${daysOfCover.toFixed(1)} days of stock for SKU ${balance.sku}, trong khi kho ${donor.warehouseId} has over 60 days of stock — transferring is faster than reordering.`,
					reasonKey: "mer.system.aiCopilot.suggestionTransfer",
					reasonParams: {
						v0: balance.warehouseId,
						v1: daysOfCover.toFixed(1),
						v2: balance.sku,
						v3: donor.warehouseId,
					},
					key: `${today}:transfer:${balance.sku}:${balance.warehouseId}:${donor.warehouseId}`,
				});
			} else {
				this.rememberSuggestion(tenantId, options, {
					kind: "purchase",
					sku: balance.sku,
					warehouseId: balance.warehouseId,
					supplierId,
					available: balance.available,
					dailySales,
					daysOfCover,
					leadTimeDays,
					suggestedQuantity: deficit,
					reason: `SKU ${balance.sku} at warehouse ${balance.warehouseId} still has ${daysOfCover.toFixed(1)} days of stock, below the lead time of ${leadTimeDays} days + 3 safety days.`,
					reasonKey: "mer.system.aiCopilot.suggestionPurchase",
					reasonParams: {
						v0: balance.sku,
						v1: balance.warehouseId,
						v2: daysOfCover.toFixed(1),
						v3: leadTimeDays,
					},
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
		// Out-of-range windows are a validation error, not silently clamped.
		const validator = new FieldValidator();
		const horizonDays = input.horizonDays ?? 7;
		const windowDays = input.windowDays ?? 28;
		if (
			!Number.isInteger(horizonDays) ||
			horizonDays < 1 ||
			horizonDays > 90
		) {
			validator.add(
				"horizonDays",
				"OUT_OF_RANGE",
				"horizonDays must be an integer 1..90",
			);
		}
		if (
			!Number.isInteger(windowDays) ||
			windowDays < 7 ||
			windowDays > 90
		) {
			validator.add(
				"windowDays",
				"OUT_OF_RANGE",
				"windowDays must be an integer 7..90",
			);
		}
		validator.throwIfInvalid();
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
				amount: applyRate(baseline, factor),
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
			baselineDailyAverage: roundTo(baseline),
			history,
			forecast,
			totalForecast: forecast.reduce((sum, day) => sum + day.amount, 0),
			stockRisks,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertForecastRun(run);
		this.audit(
			tenantId,
			options,
			"ai.forecast-run",
			run.id,
			this.snapshot(run),
		);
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
					baselineValue: roundTo(baseline),
					deviationRatio: ratio,
					detail: `Doanh thu ${yesterday} reached ${observed} VND, only ${(ratio * 100).toFixed(0)}% of the previous 14-day average (${roundTo(baseline)} VND).`,
					detailKey: "mer.system.aiCopilot.anomalyRevenueDrop",
					detailParams: {
						v0: yesterday,
						v1: observed,
						v2: (ratio * 100).toFixed(0),
						v3: roundTo(baseline),
					},
					key: `revenue-drop:revenue:${yesterday}`,
				});
			} else if (ratio >= 1.5) {
				this.rememberAnomaly(tenantId, options, {
					kind: "revenue-spike",
					metric: `revenue:${yesterday}`,
					observedValue: observed,
					baselineValue: roundTo(baseline),
					deviationRatio: ratio,
					detail: `Doanh thu ${yesterday} reached ${observed} VND, is ${ratio.toFixed(2)} times the previous 14-day average (${roundTo(baseline)} VND).`,
					detailKey: "mer.system.aiCopilot.anomalyRevenueSpike",
					detailParams: {
						v0: yesterday,
						v1: observed,
						v2: ratio.toFixed(2),
						v3: roundTo(baseline),
					},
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
					detail: `SKU ${sku} still sold in the last 7 days but system-wide available stock is now 0.`,
					detailKey: "mer.system.aiCopilot.anomalyStockOutRisk",
					detailParams: { v0: sku },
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
					detail: `SKU ${sku} has stock of ${available} units, equivalent to ${(available / dailySales).toFixed(0)} days of stock — exceeding the 90-day threshold.`,
					detailKey: "mer.system.aiCopilot.anomalyStockOverstock",
					detailParams: {
						v0: sku,
						v1: available,
						v2: (available / dailySales).toFixed(0),
					},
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

	/**
	 * Creates AI-suggested content. The output is always a draft.
	 * A "sales-order" draft (AIC-UP26) validates and normalises the
	 * order specification up front, so approval never discovers a
	 * malformed order; the normalised context is what approval posts.
	 */
	createDraft(
		tenantId: string,
		input: { kind: DraftKind; context: Record<string, unknown> },
		options: CallOptions = {},
	): DraftContent {
		const kind = assertEnum(input.kind, "kind", DRAFT_KINDS);
		if (
			input.context !== undefined &&
			(typeof input.context !== "object" ||
				input.context === null ||
				Array.isArray(input.context))
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"context must be an object",
				400,
				{
					fields: [
						{
							field: "context",
							code: "INVALID_OBJECT",
							message: "context must be an object",
						},
					],
				},
			);
		}
		let context: Record<string, unknown> = input.context ?? {};
		let title: string;
		let body: string;
		if (kind === "sales-order") {
			const order = parseSalesOrderDraftContext(context);
			context = { ...order };
			const subtotal = order.lines.reduce(
				(sum, line) =>
					sum +
					line.quantity * line.unitPrice -
					(line.discountAmount ?? 0),
				0,
			);
			const total = subtotal + applyRate(subtotal, order.vatRate);
			title = `Sales order draft — ${order.customerName ?? order.customerId}`;
			body =
				order.lines
					.map(
						(line) =>
							`${line.sku}${line.name ? ` (${line.name})` : ""} × ${line.quantity} @ ${line.unitPrice} VND`,
					)
					.join("; ") +
				`. Estimated total ${total} VND (including VAT ${(order.vatRate * 100).toFixed(0)}%). The order is only created when the approver confirms.`;
		} else if (kind === "product-description") {
			const name = String(
				context.productName ?? context.name ?? "Product",
			);
			const sku = String(context.sku ?? "");
			const attributes = Object.entries(context)
				.filter(
					([key]) => !["productName", "name", "sku"].includes(key),
				)
				.map(([key, value]) => `${key}: ${String(value)}`)
				.join("; ");
			title = `Product description — ${name}`;
			body = `${name}${sku ? ` (${sku})` : ""} — lựa chọn đáng tin cậy cho nhu cầu hằng ngày, chất lượng được kiểm tra trước khi giao.${attributes ? ` Thông tin thêm: ${attributes}.` : ""} Đặt hàng ngay để được tư vấn và giao nhanh.`;
		} else if (kind === "debt-reminder") {
			const customerName = String(context.customerName ?? "Quý khách");
			const amount = assertMoney(context.amount ?? 0, "amount");
			const dueDate = String(context.dueDate ?? "");
			title = `Payment reminder — ${customerName}`;
			body = `Kính gửi ${customerName}, chúng tôi xin nhắc khoản công nợ ${amount} VND${dueDate ? ` đến hạn ngày ${dueDate}` : ""}. Quý khách vui lòng kiểm tra và sắp xếp thanh toán; nếu đã thanh toán, xin bỏ qua tin nhắn này. Xin cảm ơn.`;
		} else {
			const question = String(context.question ?? "");
			title = "Customer reply — draft";
			body = `Cảm ơn bạn đã liên hệ${question ? ` về "${question}"` : ""}. Chúng tôi đã ghi nhận và sẽ kiểm tra ngay; bạn vui lòng cho xin thêm mã đơn hàng (nếu có) để được hỗ trợ nhanh nhất.`;
		}
		const draft: DraftContent = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			kind,
			title,
			body,
			status: "draft",
			context,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertDraft(draft);
		this.audit(tenantId, options, "ai.draft-created", draft.id, {
			...this.snapshot(draft),
			contextKeys: Object.keys(context),
		});
		this.log(
			tenantId,
			"draft",
			kind === "debt-reminder" ? "accounting" : "sales",
			options,
			{ detail: `draft ${draft.id} (${kind})` },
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

	getDraft(tenantId: string, draftId: string): DraftContent {
		const draft = this.store.findDraft(tenantId, draftId);
		if (!draft)
			throw new ApiError("AI_DRAFT_NOT_FOUND", "Draft not found", 404);
		return draft;
	}

	/**
	 * Approves a sales-order draft (AIC-UP26): creates the real POS
	 * order through the injected PosSalesService — the copilot never
	 * writes POS data directly. Idempotent: re-approving returns the
	 * already-created order (matched by draft status, then by the
	 * order's correlation id) and never creates a duplicate. Content
	 * drafts are not approvable here and fail with a clear error.
	 */
	approveDraft(
		tenantId: string,
		draftId: string,
		options: CallOptions = {},
	): { draft: DraftContent; order: PosOrder; alreadyApproved: boolean } {
		const draft = this.getDraft(tenantId, draftId);
		if (draft.kind !== "sales-order") {
			this.audit(
				tenantId,
				options,
				"ai.draft-approved",
				draft.id,
				{
					kind: draft.kind,
					status: "approved",
					reasonCode: "AI_DRAFT_NOT_APPROVABLE",
				},
				this.snapshot(draft),
				"denied",
			);
			throw new ApiError(
				"AI_DRAFT_NOT_APPROVABLE",
				`Draft of type "${draft.kind}" cannot be approved to create an order; only "sales-order" drafts can be approved through this endpoint`,
				422,
				{ kind: draft.kind },
			);
		}
		if (!this.deps.posSales) {
			this.audit(
				tenantId,
				options,
				"ai.draft-approved",
				draft.id,
				{
					kind: draft.kind,
					status: "approved",
					reasonCode: "AI_POS_NOT_WIRED",
				},
				this.snapshot(draft),
				"denied",
			);
			throw new ApiError(
				"AI_POS_NOT_WIRED",
				"PosSalesService is not wired into the copilot",
				500,
			);
		}
		const correlationId = `ai-draft:${draft.id}`;
		const existing = this.collectOrders(tenantId).find(
			(order) =>
				order.id === draft.approvedOrderId ||
				order.correlationId === correlationId,
		);
		if (existing) {
			const approved: DraftContent =
				draft.status === "approved" &&
				draft.approvedOrderId === existing.id
					? draft
					: {
							...draft,
							status: "approved",
							approvedOrderId: existing.id,
							decidedBy: draft.decidedBy ?? options.actorId,
							decidedAt: draft.decidedAt ?? Date.now(),
						};
			if (approved !== draft) this.store.updateDraft(approved);
			return { draft: approved, order: existing, alreadyApproved: true };
		}
		const spec = parseSalesOrderDraftContext(draft.context ?? {});
		const order = this.deps.posSales.recordCompletedOrder(tenantId, {
			shiftId: spec.shiftId,
			customerId: spec.customerId,
			warehouseId: spec.warehouseId,
			lines: spec.lines,
			vatRate: spec.vatRate,
			paymentMethod: spec.paymentMethod,
			correlationId,
			createdBy: options.actorId,
		});
		const approved: DraftContent = {
			...draft,
			status: "approved",
			approvedOrderId: order.id,
			decidedBy: options.actorId,
			decidedAt: Date.now(),
		};
		this.store.updateDraft(approved);
		this.log(tenantId, "draft-approval", "sales", options, {
			detail: `draft ${draft.id} approved → POS order ${order.id} (${order.total} VND)`,
		});
		this.audit(
			tenantId,
			options,
			"ai.draft-approved",
			draft.id,
			{
				...this.snapshot(approved),
				orderId: order.id,
				total: order.total,
				customerId: spec.customerId,
				warehouseId: spec.warehouseId,
				lineCount: spec.lines.length,
			},
			this.snapshot(draft),
		);
		return { draft: approved, order, alreadyApproved: false };
	}

	// ── Conversation summary (AIC-UP26) ─────────────────────────────────

	/**
	 * Summarises a conversation and extracts commitments with
	 * deterministic rules: amounts (1.500.000đ, 500k, 2,5 triệu),
	 * promised dates (dd/mm/yyyy, yyyy-mm-dd, ngày mai/kia, tuần sau,
	 * hôm nay) and order codes (DH-1234, mã đơn: ...). A message is a
	 * commitment when it carries a commitment verb or any extracted
	 * amount/date/order code. Every commitment becomes a next action
	 * with a due date (the promised date, else tomorrow).
	 */
	summarizeConversation(
		tenantId: string,
		input: { messages: ConversationMessageInput[] },
		options: CallOptions = {},
	): ConversationSummary {
		const validator = new FieldValidator();
		if (!Array.isArray(input?.messages) || input.messages.length === 0) {
			validator.add(
				"messages",
				"REQUIRED",
				"messages must be an array with at least 1 message",
			);
		} else if (input.messages.length > 200) {
			validator.add(
				"messages",
				"TOO_MANY",
				"messages at most 200 messages",
			);
		}
		const messages: ConversationMessageInput[] = [];
		if (Array.isArray(input?.messages)) {
			input.messages.forEach((raw, index) => {
				const field = `messages[${index}]`;
				if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
					validator.add(
						field,
						"INVALID_MESSAGE",
						`${field} must be an object with a text field`,
					);
					return;
				}
				let text = "";
				validator.check(() => {
					text = assertString(raw.text, `${field}.text`, {
						maxLength: 4000,
					});
				});
				if (
					raw.sender !== undefined &&
					typeof raw.sender !== "string"
				) {
					validator.add(
						`${field}.sender`,
						"INVALID_SENDER",
						`${field}.sender must be a string`,
					);
				}
				if (
					raw.sentAt !== undefined &&
					(typeof raw.sentAt !== "number" ||
						!Number.isFinite(raw.sentAt) ||
						raw.sentAt < 0)
				) {
					validator.add(
						`${field}.sentAt`,
						"INVALID_NUMBER",
						`${field}.sentAt must be a number non-negative epoch milliseconds`,
					);
				}
				messages.push({
					sender:
						typeof raw.sender === "string" && raw.sender.trim()
							? raw.sender.trim()
							: undefined,
					text,
					sentAt: raw.sentAt,
				});
			});
		}
		validator.throwIfInvalid();
		const now = Date.now();
		const commitments: ConversationCommitment[] = [];
		for (const message of messages) {
			const amount = extractAmount(message.text);
			const dueDate = extractDueDate(message.text, now);
			const orderCode = extractOrderCode(message.text);
			if (
				COMMITMENT_PATTERN.test(normalizeSearchText(message.text)) ||
				amount !== undefined ||
				dueDate !== undefined ||
				orderCode !== undefined
			) {
				commitments.push({
					text: message.text,
					sender: message.sender,
					amount,
					dueDate,
					orderCode,
				});
			}
		}
		const nextActions: ConversationNextAction[] = commitments.map(
			(commitment) => ({
				title:
					`Fulfil commitment${commitment.orderCode ? ` for order ${commitment.orderCode}` : ""}` +
					`${commitment.amount !== undefined ? ` (${commitment.amount} VND)` : ""}: ${commitment.text}`,
				dueDate: commitment.dueDate ?? isoDate(now + DAY_MS),
				amount: commitment.amount,
				orderCode: commitment.orderCode,
			}),
		);
		const amounts = [
			...new Set(
				commitments
					.map((c) => c.amount)
					.filter((a): a is number => a !== undefined),
			),
		];
		const orderCodes = [
			...new Set(
				commitments
					.map((c) => c.orderCode)
					.filter((c): c is string => c !== undefined),
			),
		];
		const dueDates = commitments
			.map((c) => c.dueDate)
			.filter((d): d is string => d !== undefined)
			.sort();
		const participants = [
			...new Set(
				messages
					.map((m) => m.sender)
					.filter((s): s is string => s !== undefined),
			),
		];
		const summary =
			`Conversation ${messages.length} messages` +
			`${participants.length ? ` between ${participants.join(", ")}` : ""}: ` +
			`${commitments.length} commitments extracted` +
			`${amounts.length ? `, amounts mentioned: ${amounts.join(", ")} VND` : ""}` +
			`${orderCodes.length ? `, order codes: ${orderCodes.join(", ")}` : ""}` +
			`${dueDates.length ? `, nearest due date: ${dueDates[0]}` : ""}.`;
		this.log(tenantId, "conversation-summary", "sales", options, {
			detail: `${messages.length} messages → ${commitments.length} commitment(s)`,
		});
		return {
			summary,
			messageCount: messages.length,
			participants,
			commitments,
			nextActions,
			amounts,
			orderCodes,
			nearestDueDate: dueDates[0],
		};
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
		this.audit(
			tenantId,
			options,
			"ai.question-asked",
			scope,
			{
				scope,
				role: options.role,
				grantedScopes: options.scopes ?? [],
				questionLength: extra.question?.length ?? 0,
				reasonCode: "AI_SCOPE_FORBIDDEN",
			},
			{ scope, sensitive: true },
			"denied",
		);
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

	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"supplierName",
					"memo",
					"title",
					"body",
					"context",
					"question",
					"detail",
					"decisionNote",
					"reason",
				].includes(key)
			)
				continue;
			if (key === "supplierTaxCode" && typeof entry === "string") {
				out.supplierTaxCodeLast4 = entry.slice(-4);
				continue;
			}
			if (key === "lines" && Array.isArray(entry)) {
				out.lines = entry.map((line) => {
					if (!line || typeof line !== "object") return line;
					const {
						description: _description,
						name: _name,
						...rest
					} = line as Record<string, unknown>;
					return rest;
				});
				continue;
			}
			if (key === "issues" && Array.isArray(entry)) {
				out.issueCodes = entry.map(
					(issue) => (issue as { code?: unknown })?.code,
				);
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "ai-copilot",
			objectId,
			module: "ai-copilot",
			result,
			correlationId: options.correlationId,
			before,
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
		options: CallOptions,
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
		this.audit(
			tenantId,
			options,
			"ai.suggestion-created",
			suggestion.id,
			this.snapshot(suggestion),
		);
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
		this.audit(
			tenantId,
			options,
			"ai.anomaly-detected",
			alert.id,
			this.snapshot(alert),
		);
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
