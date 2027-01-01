import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { MultiCompanyService } from "../../application/multi-company.service";
import { MultiCompanyUp26Service } from "../../application/up26-p1.service";
import type {
	CompanyStatus,
	IntercompanyTransactionType,
} from "../../domain/multi-company";
import { MULTI_COMPANY_PERMISSION } from "./permission";

interface CompanyBody {
	code: string;
	name: string;
	taxCode?: string;
	parentCompanyId?: string;
	actorId?: string;
}

interface IntercompanyBody {
	fromCompanyId: string;
	toCompanyId: string;
	type: IntercompanyTransactionType;
	amount: number;
	date?: number;
	reference?: string;
	note?: string;
	actorId?: string;
}

/**
 * Multi-company API (GOV): the subsidiary/branch registry, ownership
 * links, intercompany transaction records and the reduced consolidated
 * report. Writes declare the multi-company.manage permission.
 */
@Controller({ path: "orgs/:orgId/companies", version: "1" })
export class MultiCompanyController {
	constructor(
		@Inject(MultiCompanyService)
		private readonly companies: MultiCompanyService,
		@Inject(MultiCompanyUp26Service)
		private readonly up26: MultiCompanyUp26Service,
	) {}

	@Post("consolidated-realtime")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async up26Consolidated(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { orgIds?: string[]; period?: string },
	) {
		return { data: this.up26.consolidatedRealtime(orgId, body ?? {}) };
	}

	@Get("intercompany-matching")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async up26Matching(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.matchIntercompany(orgId) };
	}

	@Post("accountant-grants")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.manage")
	async up26Grant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			accountantId: string;
			companyId: string;
			role: string;
			actorId?: string;
		},
	) {
		return { data: this.up26.grantAccountantAccess(orgId, body) };
	}

	@Get("accountant-grants")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async up26ListGrants(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listGrants(orgId) };
	}

	@Post("accountant-grants/:grantId/revoke")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.manage")
	async up26Revoke(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("grantId") grantId: string,
	) {
		return { data: this.up26.revokeAccountantAccess(orgId, grantId) };
	}

	@Get("accountant-portfolio")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async up26Portfolio(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("accountantId") accountantId: string,
	) {
		return { data: this.up26.accountantPortfolio(orgId, accountantId) };
	}

	@Post()
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.manage")
	async registerCompany(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CompanyBody,
	) {
		return {
			data: this.companies.registerCompany(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get()
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async listCompanies(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: CompanyStatus,
		@Query("parentCompanyId") parentCompanyId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.companies.listCompanies(
				orgId,
				{ status, parentCompanyId },
				{ page, pageSize },
			),
		};
	}

	@Post("intercompany-transactions")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.manage")
	async recordIntercompanyTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: IntercompanyBody,
	) {
		return {
			data: this.companies.recordIntercompanyTransaction(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	/** GAP-17: book a chain points settlement as an intercompany record. */
	@Post("points-settlements")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.manage")
	async recordPointsSettlement(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			chainId: string;
			fromCompanyId: string;
			toCompanyId: string;
			netPoints: number;
			pointsToVnd: number;
			reference?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.companies.recordPointsSettlement(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("intercompany-transactions")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async listIntercompanyTransactions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("fromCompanyId") fromCompanyId?: string,
		@Query("toCompanyId") toCompanyId?: string,
		@Query("type") type?: IntercompanyTransactionType,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.companies.listIntercompanyTransactions(
				orgId,
				{ fromCompanyId, toCompanyId, type },
				{ page, pageSize },
			),
		};
	}

	@Post("consolidation")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async consolidate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { orgIds: string[]; period?: string },
	) {
		return {
			data: this.companies.consolidate(body?.orgIds, {
				period: body?.period,
				callerTenantId: orgId,
			}),
		};
	}

	@Get(":companyId")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async getCompany(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("companyId", new ParseUUIDPipe()) companyId: string,
	) {
		return { data: this.companies.getCompany(orgId, companyId) };
	}

	@Patch(":companyId")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.manage")
	async updateCompany(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("companyId", new ParseUUIDPipe()) companyId: string,
		@Body() body: Partial<CompanyBody> & { status?: CompanyStatus },
	) {
		return {
			data: this.companies.updateCompany(orgId, companyId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get(":companyId/subsidiaries")
	@SetMetadata(MULTI_COMPANY_PERMISSION, "multi-company.read")
	async listSubsidiaries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("companyId", new ParseUUIDPipe()) companyId: string,
	) {
		return { data: this.companies.listSubsidiaries(orgId, companyId) };
	}
}
