import { paginateListIfRequested } from "@mer/backend-platform";
import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { AccountingService } from "../../application/accounting.service";
import type {
	AccountType,
	JournalLine,
	NormalSide,
} from "../../domain/journal";
import { ACCOUNTING_PERMISSION } from "./permission";
import { requireSessionActor } from "../../../../../../shared/session-actor";

/**
 * Accounting API (ACC): chart of accounts, journal, ledger, trial
 * balance and period locking. Lists follow the ARCH-03 pagination
 * standard; posting and locking require accounting.manage.
 */
@Controller({ path: "orgs/:orgId/accounting", version: "1" })
export class AccountingController {
	constructor(
		@Inject(AccountingService)
		private readonly accounting: AccountingService,
	) {}

	@Get("accounts")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.read")
	async listAccounts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.accounting.listAccounts(orgId),
				page,
				pageSize,
			),
		};
	}

	@Get("accounts/:accountCode")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.read")
	async getAccount(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountCode") accountCode: string,
	) {
		return { data: this.accounting.getAccount(orgId, accountCode) };
	}

	@Post("accounts")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.manage")
	async createAccount(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			name: string;
			type: AccountType;
			normalSide: NormalSide;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.accounting.createAccount(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("journal-entries")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.read")
	async listEntries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("accountCode") accountCode?: string,
		@Query("period") period?: string,
		@Query("referenceId") referenceId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.accounting.listEntries(
				orgId,
				{ accountCode, period, referenceId },
				{ page, pageSize },
			),
		};
	}

	@Post("journal-entries")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.manage")
	async postEntry(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body()
		body: {
			date?: number;
			memo: string;
			lines: JournalLine[];
			referenceType?: string;
			referenceId?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.accounting.postEntry(orgId, body, {
				actorId: requireSessionActor(actorHeader),
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("journal-entries/:entryId")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.read")
	async getEntry(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("entryId", new ParseUUIDPipe()) entryId: string,
	) {
		return { data: this.accounting.getEntry(orgId, entryId) };
	}

	@Get("ledger/:accountCode")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.read")
	async ledger(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountCode") accountCode: string,
		@Query("period") period?: string,
	) {
		return {
			data: this.accounting.getLedger(orgId, accountCode, { period }),
		};
	}

	@Get("trial-balance")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.read")
	async trialBalance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("period") period?: string,
	) {
		return { data: this.accounting.getTrialBalance(orgId, { period }) };
	}

	/**
	 * ACC-EINVOICE-01: validates a supplier invoice before posting —
	 * duplicate number, MST shape, configured risk list. A result
	 * with valid: false blocks the posting and carries the reasons.
	 */
	@Post("input-invoices/validate")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.manage")
	async validateInputInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			invoiceNumber: string;
			supplierTaxCode: string;
			supplierName?: string;
			totalAmount?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.accounting.validateInputInvoice(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	/** ACC-UP26: read-only ledger anomaly scan with suggested fixes. */
	@Get("health-check")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.read")
	async healthCheck(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("period") period?: string,
	) {
		return { data: this.accounting.getHealthCheck(orgId, { period }) };
	}

	@Post("periods/:period/lock")
	@SetMetadata(ACCOUNTING_PERMISSION, "accounting.manage")
	async lockPeriod(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("period") period: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.accounting.lockPeriod(orgId, period, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}
}
