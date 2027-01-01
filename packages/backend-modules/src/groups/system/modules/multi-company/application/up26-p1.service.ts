import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import { ApiError, assertEnum, assertString } from "@mer/backend-platform";
import type { MultiCompanyService } from "./multi-company.service";
import type { Up26Store } from "../../industry-packs/application/up26-p1.service";

/**
 * UP26 P1 (GOV): real-time consolidated view over the company registry,
 * two-sided intercompany auto-matching, and per-entity access grants
 * for outsourced accounting firms managing many businesses.
 */
interface AccountantGrant {
	id: string;
	tenantId: string;
	accountantId: string;
	companyId: string;
	role: "viewer" | "preparer" | "approver";
	status: "active" | "revoked";
	grantedBy?: string;
	createdAt: number;
	revokedAt?: number;
}

export class MultiCompanyUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly companies: MultiCompanyService,
		private readonly auditStore?: AuditStore,
	) {}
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
					"address",
					"name",
					"partnerName",
					"message",
					"text",
					"body",
					"content",
					"caption",
					"note",
					"reason",
					"description",
					"secret",
					"token",
					"password",
					"apiKey",
					"keyHash",
					"webhookUrl",
					"url",
					"qrPayload",
					"errors",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			if (key === "validRows" && Array.isArray(entry)) {
				out.validRowCount = entry.length;
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
	): void {
		this.auditStore?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: actorId ?? "",
			action,
			objectType: "multi-company",
			objectId,
			module: "multi-company",
			result,
			before,
			after,
		});
	}

	/**
	 * Consolidated report generated on demand from the live trial
	 * balances (existing consolidate()) plus per-entity intercompany
	 * totals and the elimination candidates the matcher found.
	 */
	consolidatedRealtime(
		tenantId: string,
		input: { orgIds?: string[]; period?: string } = {},
	) {
		const registry = this.companies.listCompanies(
			tenantId,
			{},
			{
				page: 1,
				pageSize: 200,
			},
		);
		const orgIds =
			input.orgIds && input.orgIds.length > 0 ? input.orgIds : [tenantId];
		const report = this.companies.consolidate(orgIds, {
			period: input.period,
			callerTenantId: tenantId,
		});
		const matching = this.matchIntercompany(tenantId);
		const perCompany = registry.items.map((company) => {
			const outgoing = this.transactions(tenantId).filter(
				(tx) => tx.fromCompanyId === company.id,
			);
			const incoming = this.transactions(tenantId).filter(
				(tx) => tx.toCompanyId === company.id,
			);
			return {
				companyId: company.id,
				code: company.code,
				name: company.name,
				status: company.status,
				intercompanyOut: sum(outgoing),
				intercompanyIn: sum(incoming),
				netIntercompany: sum(incoming) - sum(outgoing),
			};
		});
		return {
			generatedAt: Date.now(),
			period: input.period,
			companyCount: registry.items.length,
			consolidation: report,
			perCompany,
			eliminationCandidates: matching.matched.map((pair) => ({
				amount: pair.amount,
				type: pair.type,
				reference: pair.reference,
			})),
			eliminationTotal: matching.matched.reduce(
				(total, pair) => total + pair.amount,
				0,
			),
			unmatchedCount: matching.unmatched.length,
		};
	}

	/**
	 * Two-sided matching: a transaction A→B matches B→A of the same type
	 * and amount (same reference when both carry one) within 31 days.
	 * Each transaction matches at most once; leftovers are reported.
	 */
	matchIntercompany(tenantId: string) {
		const all = this.transactions(tenantId).sort((a, b) => a.date - b.date);
		const used = new Set<string>();
		const matched: {
			leftId: string;
			rightId: string;
			type: string;
			amount: number;
			reference?: string;
		}[] = [];
		for (const tx of all) {
			if (used.has(tx.id)) continue;
			const mirror = all.find(
				(other) =>
					other.id !== tx.id &&
					!used.has(other.id) &&
					other.fromCompanyId === tx.toCompanyId &&
					other.toCompanyId === tx.fromCompanyId &&
					other.type === tx.type &&
					other.amount === tx.amount &&
					(!tx.reference ||
						!other.reference ||
						tx.reference === other.reference) &&
					Math.abs(other.date - tx.date) <= 31 * 24 * 3600 * 1000,
			);
			if (mirror) {
				used.add(tx.id);
				used.add(mirror.id);
				matched.push({
					leftId: tx.id,
					rightId: mirror.id,
					type: tx.type,
					amount: tx.amount,
					reference: tx.reference ?? mirror.reference,
				});
			}
		}
		const unmatched = all
			.filter((tx) => !used.has(tx.id))
			.map((tx) => ({
				id: tx.id,
				fromCompanyId: tx.fromCompanyId,
				toCompanyId: tx.toCompanyId,
				type: tx.type,
				amount: tx.amount,
				date: tx.date,
				reference: tx.reference,
			}));
		return {
			matchedCount: matched.length,
			matched,
			unmatchedCount: unmatched.length,
			unmatched,
		};
	}

	grantAccountantAccess(
		tenantId: string,
		input: {
			accountantId: string;
			companyId: string;
			role: string;
			actorId?: string;
		},
	) {
		const accountantId = assertString(input?.accountantId, "accountantId");
		const company = this.companies.getCompany(
			tenantId,
			assertString(input?.companyId, "companyId"),
		);
		const role = assertEnum(input?.role, "role", [
			"viewer",
			"preparer",
			"approver",
		] as const);
		const existing = this.grants(tenantId).find(
			(grant) =>
				grant.accountantId === accountantId &&
				grant.companyId === company.id &&
				grant.status === "active",
		);
		if (existing) {
			const beforeGrant = this.snapshot(existing);
			existing.role = role;
			this.store.up26Update(tenantId, "accountant-grants", existing);
			this.audit(
				tenantId,
				"multi-company.accountant-access-granted",
				existing.id,
				this.snapshot(existing),
				beforeGrant,
				"allowed",
				input.actorId,
			);
			return existing;
		}
		const grant: AccountantGrant = {
			id: randomUUID(),
			tenantId,
			accountantId,
			companyId: company.id,
			role,
			status: "active",
			grantedBy: input.actorId,
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "accountant-grants", grant);
		this.audit(
			tenantId,
			"multi-company.accountant-access-granted",
			grant.id,
			this.snapshot(grant),
			{
				companyId: company.id,
				companyCode: company.code,
				companyStatus: company.status,
			},
			"allowed",
			input.actorId,
		);
		return grant;
	}

	revokeAccountantAccess(tenantId: string, grantId: string) {
		const grant = this.grants(tenantId).find(
			(entry) => entry.id === grantId,
		);
		if (!grant)
			throw new ApiError(
				"GRANT_NOT_FOUND",
				"Not found: access permission",
				404,
			);
		const beforeGrant = this.snapshot(grant);
		grant.status = "revoked";
		grant.revokedAt = Date.now();
		this.store.up26Update(tenantId, "accountant-grants", grant);
		this.audit(
			tenantId,
			"multi-company.accountant-access-revoked",
			grant.id,
			this.snapshot(grant),
			beforeGrant,
		);
		return grant;
	}

	/** Entities one outsourced accountant may work on, with their role. */
	accountantPortfolio(tenantId: string, accountantId: string) {
		const actor = assertString(accountantId, "accountantId");
		const grants = this.grants(tenantId).filter(
			(grant) =>
				grant.accountantId === actor && grant.status === "active",
		);
		return {
			accountantId: actor,
			companies: grants.map((grant) => {
				const company = this.companies.getCompany(
					tenantId,
					grant.companyId,
				);
				return {
					companyId: company.id,
					code: company.code,
					name: company.name,
					role: grant.role,
					grantId: grant.id,
				};
			}),
		};
	}

	listGrants(tenantId: string) {
		return this.grants(tenantId);
	}

	private grants(tenantId: string) {
		return this.store.up26List<AccountantGrant>(
			tenantId,
			"accountant-grants",
		);
	}

	private transactions(tenantId: string) {
		return this.companies.listIntercompanyTransactions(
			tenantId,
			{},
			{ page: 1, pageSize: 500 },
		).items;
	}
}

function sum(rows: { amount: number }[]) {
	return rows.reduce((total, row) => total + row.amount, 0);
}
