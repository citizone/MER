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
    ) {}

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
            data: this.companies.consolidate(body.orgIds, {
                period: body.period,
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
        return { data: this.companies.updateCompany(orgId, companyId, body) };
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
