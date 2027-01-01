import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertEnum,
	assertNonEmptyString,
	assertString,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { AccountingService } from "../../../../finance/modules/accounting/public";
import type {
	Company,
	CompanyStatus,
	ConsolidationReport,
	ConsolidationRow,
	IntercompanyTransaction,
	IntercompanyTransactionType,
} from "../domain/multi-company";
import type { MultiCompanyStore } from "./multi-company-store";

export interface MultiCompanyServiceDeps {
	audit?: AuditStore;
	/** Source of the trial balances summed by `consolidate`. */
	accounting: AccountingService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit emission. */
	emitSideEffects?: boolean;
}

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function assertPositiveMoney(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a positive integer amount (VND)`,
			400,
		);
	}
	return value;
}

/**
 * Multi-company application service (GOV). Owns the registry of
 * subsidiaries/branches of a tenant, their parent → child ownership
 * links, and the intercompany transaction records (facts only — the
 * mirror journals live in each company's own books). `consolidate`
 * sums the trial balances of the org ids it is given through the
 * shared AccountingService: a gross, reduced consolidation with no
 * intercompany eliminations, valid only for books held in the same
 * accounting store/process (see the domain model and README).
 */
export class MultiCompanyService {
	constructor(
		private readonly store: MultiCompanyStore,
		private readonly deps: MultiCompanyServiceDeps,
	) {}

	// ── Company registry ────────────────────────────────────────────────

	registerCompany(
		tenantId: string,
		input: {
			code: string;
			name: string;
			taxCode?: string;
			parentCompanyId?: string;
		},
		options: CallOptions = {},
	): Company {
		const code = assertString(input?.code, "code", { maxLength: 64 }).toUpperCase();
		if (this.store.findCompanyByCode(tenantId, code)) {
			throw new ApiError(
				"COMPANY_CODE_TAKEN",
				`Company code already exists: ${code}`,
				409,
			);
		}
		if (input.parentCompanyId)
			this.getCompany(tenantId, input.parentCompanyId);
		const now = Date.now();
		const company: Company = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			code,
			name: assertString(input?.name, "name", { maxLength: 200 }),
			taxCode: input.taxCode,
			parentCompanyId: input.parentCompanyId,
			status: "active",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCompany(company);
		this.audit(
			options,
			company.tenantId,
			"multi-company.company-registered",
			"company",
			company.id,
			this.companySnapshot(company),
		);
		return company;
	}

	getCompany(tenantId: string, companyId: string): Company {
		const company = this.store.findCompany(tenantId, companyId);
		if (!company)
			throw new ApiError("COMPANY_NOT_FOUND", "Company not found", 404);
		return company;
	}

	listCompanies(
		tenantId: string,
		filter: { status?: CompanyStatus; parentCompanyId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Company> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listCompanies(tenantId)
			.filter((company) => {
				if (
					filter.status !== undefined &&
					company.status !== filter.status
				)
					return false;
				if (
					filter.parentCompanyId !== undefined &&
					company.parentCompanyId !== filter.parentCompanyId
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

	updateCompany(
		tenantId: string,
		companyId: string,
		patch: {
			name?: string;
			taxCode?: string;
			parentCompanyId?: string;
			status?: CompanyStatus;
		},
		options: CallOptions = {},
	): Company {
		const company = this.getCompany(tenantId, companyId);
		patch = patch ?? {};
		if (patch.status !== undefined)
			assertEnum(patch.status, "status", ["active", "inactive"] as const);
		if (patch.taxCode !== undefined && typeof patch.taxCode !== "string")
			throw new ApiError("VALIDATION_FAILED", "taxCode must be a string", 400);
		if (patch.parentCompanyId) {
			if (patch.parentCompanyId === company.id) {
				throw new ApiError(
					"COMPANY_PARENT_SELF",
					"A company cannot be its own parent",
					400,
				);
			}
			this.getCompany(tenantId, patch.parentCompanyId);
		}
		const updated: Company = {
			...company,
			name:
				patch.name !== undefined
					? assertNonEmptyString(patch.name, "name")
					: company.name,
			taxCode: patch.taxCode ?? company.taxCode,
			parentCompanyId: patch.parentCompanyId ?? company.parentCompanyId,
			status: patch.status ?? company.status,
			updatedAt: Date.now(),
		};
		this.store.updateCompany(updated);
		this.audit(
			options,
			updated.tenantId,
			"multi-company.company-updated",
			"company",
			updated.id,
			this.companySnapshot(updated),
			this.companySnapshot(company),
		);
		return updated;
	}

	/** Direct subsidiaries of a company (parent → child links). */
	listSubsidiaries(tenantId: string, companyId: string): Company[] {
		this.getCompany(tenantId, companyId);
		return this.store
			.listCompanies(tenantId)
			.filter((company) => company.parentCompanyId === companyId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── Intercompany transactions ───────────────────────────────────────

	/**
	 * Records an intercompany transaction between two registered
	 * companies. Record-only: the mirror booking is described in
	 * `mirrorNote` for the counterparty's books, never posted here.
	 */
	recordIntercompanyTransaction(
		tenantId: string,
		input: {
			fromCompanyId: string;
			toCompanyId: string;
			type: IntercompanyTransactionType;
			amount: number;
			date?: number;
			reference?: string;
			note?: string;
		},
		options: CallOptions = {},
	): IntercompanyTransaction {
		input = input ?? ({} as typeof input);
		assertEnum(input.type, "type", [
			"sale",
			"purchase",
			"loan",
			"service",
			"dividend",
			"other",
		] as const);
		if (
			input.date !== undefined &&
			(typeof input.date !== "number" || !Number.isFinite(input.date))
		)
			throw new ApiError("VALIDATION_FAILED", "date must be epoch ms", 400);
		if (input.fromCompanyId === input.toCompanyId) {
			throw new ApiError(
				"INTERCOMPANY_SAME_COMPANY",
				"fromCompanyId and toCompanyId must differ",
				400,
			);
		}
		const from = this.getCompany(tenantId, input.fromCompanyId);
		const to = this.getCompany(tenantId, input.toCompanyId);
		const amount = assertPositiveMoney(input.amount, "amount");
		const transaction: IntercompanyTransaction = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			fromCompanyId: from.id,
			toCompanyId: to.id,
			type: input.type,
			amount,
			date: input.date ?? Date.now(),
			reference: input.reference,
			note: input.note,
			mirrorNote:
				`${to.code} records the mirror of ${input.type} ${amount} VND from ${from.code}` +
				(input.reference ? ` (reference ${input.reference})` : ""),
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertTransaction(transaction);
		this.audit(
			options,
			transaction.tenantId,
			"multi-company.intercompany-recorded",
			"intercompany-transaction",
			transaction.id,
			{
				// fromId/toId: "*CompanyId" keys trip the /pan/i redactor.
				fromId: transaction.fromCompanyId,
				toId: transaction.toCompanyId,
				type: transaction.type,
				amount: transaction.amount,
				date: transaction.date,
				reference: transaction.reference ?? null,
			},
		);
		return transaction;
	}

	/**
	 * GAP-17: books one chain points settlement between two companies
	 * of the group. The CRM chain settlement summary reports, per
	 * store, a net points position; this endpoint turns one such
	 * position into the intercompany record the two companies'
	 * books settle against — amount = |netPoints| × pointsToVnd,
	 * flowing from the company whose customers' points were spent
	 * elsewhere (net outflow) to the company that honoured them
	 * (net inflow). Idempotent by the derived reference: replaying
	 * the same settlement returns the original record.
	 */
	recordPointsSettlement(
		tenantId: string,
		input: {
			chainId: string;
			fromCompanyId: string;
			toCompanyId: string;
			netPoints: number;
			pointsToVnd: number;
			reference?: string;
		},
		options: CallOptions = {},
	): IntercompanyTransaction {
		const chainId = assertNonEmptyString(input?.chainId, "chainId");
		if (!Number.isInteger(input.netPoints) || input.netPoints === 0) {
			throw new ApiError(
				"INVALID_POINTS",
				"netPoints must be a non-zero integer",
				400,
			);
		}
		if (!Number.isInteger(input.pointsToVnd) || input.pointsToVnd <= 0) {
			throw new ApiError(
				"INVALID_POINTS_RATE",
				"pointsToVnd must be a positive integer",
				400,
			);
		}
		const reference =
			input.reference ??
			`chain-points-settlement:${chainId}:${input.fromCompanyId}:${input.toCompanyId}:${input.netPoints}`;
		const existing = this.store
			.listTransactions(tenantId)
			.find((entry) => entry.reference === reference);
		if (existing) return existing;
		return this.recordIntercompanyTransaction(
			tenantId,
			{
				fromCompanyId: input.fromCompanyId,
				toCompanyId: input.toCompanyId,
				type: "other",
				amount: Math.abs(input.netPoints) * input.pointsToVnd,
				reference,
				note:
					`GAP-17 chain points settlement for chain ${chainId}: ` +
					`${input.netPoints} net points at ${input.pointsToVnd} VND/point`,
			},
			options,
		);
	}

	listIntercompanyTransactions(
		tenantId: string,
		filter: {
			fromCompanyId?: string;
			toCompanyId?: string;
			type?: IntercompanyTransactionType;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<IntercompanyTransaction> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listTransactions(tenantId)
			.filter((transaction) => {
				if (
					filter.fromCompanyId !== undefined &&
					transaction.fromCompanyId !== filter.fromCompanyId
				)
					return false;
				if (
					filter.toCompanyId !== undefined &&
					transaction.toCompanyId !== filter.toCompanyId
				)
					return false;
				if (
					filter.type !== undefined &&
					transaction.type !== filter.type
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

	// ── Consolidation ───────────────────────────────────────────────────

	/**
	 * Reduced consolidation: sums the trial balance of every given org
	 * id (each company's own books, keyed by its tenant/org id in the
	 * accounting store) account by account. Gross sum — intercompany
	 * balances are NOT eliminated, and only orgs whose books live in
	 * this AccountingService are visible; an org without journals
	 * contributes nothing.
	 */
	consolidate(
		orgIds: string[],
		filter: { period?: string; callerTenantId?: string } = {},
	): ConsolidationReport {
		// HTTP callers may only consolidate their own books. There is
		// no group-membership registry yet, so accepting arbitrary
		// orgIds would let any tenant read another tenant's trial
		// balance. Trusted in-process callers omit callerTenantId.
		if (filter.callerTenantId !== undefined) {
			const caller = normalizeTenant(filter.callerTenantId);
			const foreign = (Array.isArray(orgIds) ? orgIds : []).filter(
				(orgId) =>
					typeof orgId !== "string" ||
					normalizeTenant(orgId) !== caller,
			);
			if (foreign.length > 0) {
				throw new ApiError(
					"CONSOLIDATION_ORG_FORBIDDEN",
					"A tenant may only consolidate its own books",
					403,
				);
			}
		}
		if (!Array.isArray(orgIds) || orgIds.length === 0) {
			throw new ApiError(
				"CONSOLIDATION_ORGS_REQUIRED",
				"consolidate needs at least one org id",
				400,
			);
		}
		const totals = new Map<string, ConsolidationRow>();
		for (const orgId of orgIds) {
			const trialBalance = this.deps.accounting.getTrialBalance(
				orgId,
				filter,
			);
			for (const row of trialBalance.rows) {
				const existing = totals.get(row.accountCode) ?? {
					accountCode: row.accountCode,
					name: row.name,
					totalDebit: 0,
					totalCredit: 0,
				};
				existing.totalDebit += row.totalDebit;
				existing.totalCredit += row.totalCredit;
				totals.set(row.accountCode, existing);
			}
		}
		const rows = [...totals.values()].sort((a, b) =>
			a.accountCode < b.accountCode ? -1 : 1,
		);
		const totalDebit = rows.reduce((sum, row) => sum + row.totalDebit, 0);
		const totalCredit = rows.reduce((sum, row) => sum + row.totalCredit, 0);
		return {
			orgIds: [...orgIds],
			rows,
			totalDebit,
			totalCredit,
			balanced: totalDebit === totalCredit,
			generatedAt: Date.now(),
		};
	}

	// ── Internals ───────────────────────────────────────────────────────

	/**
	 * Allowlist snapshot for the audit trail (no tenant/timestamps).
	 * The parent link is keyed ownerId: the redactor masks any key
	 * matching /pan/i, which every "*CompanyId" key would trip.
	 */
	private companySnapshot(company: Company): Record<string, unknown> {
		return {
			code: company.code,
			name: company.name,
			taxCode: company.taxCode ?? null,
			ownerId: company.parentCompanyId ?? null,
			status: company.status,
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
			module: "multi-company",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
