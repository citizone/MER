import {
    Body,
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { FinanceReceivablesService } from "../../application/finance-receivables.service";
import type {
    FinanceDocumentStatus,
    PaymentDirection,
    PaymentMethod,
} from "../../domain/finance-receivables";
import { FINANCE_RECEIVABLES_PERMISSION } from "./permission";

interface CreateDocumentBody {
    sourceType: string;
    sourceId: string;
    counterpartyId: string;
    issueDate?: number;
    dueDate: number;
    subtotal: number;
    vatAmount: number;
    actorId?: string;
}

interface PaymentBody {
    direction: PaymentDirection;
    counterpartyId: string;
    method: PaymentMethod;
    amount: number;
    allocations: { documentId: string; amount: number }[];
    reference?: string;
    actorId?: string;
}

/**
 * Finance API (FIN): the AR/AP subledger — receivables, payables,
 * payments with allocation, aging and bank reconciliation.
 */
@Controller({ path: "orgs/:orgId/finance", version: "1" })
export class FinanceReceivablesController {
    constructor(
        @Inject(FinanceReceivablesService)
        private readonly finance: FinanceReceivablesService,
    ) {}

    @Get("receivables")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listReceivables(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("status") status?: FinanceDocumentStatus,
        @Query("counterpartyId") counterpartyId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.finance.listReceivables(
                orgId,
                { status, counterpartyId },
                { page, pageSize },
            ),
        };
    }

    @Post("receivables")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async createReceivable(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: CreateDocumentBody,
    ) {
        return {
            data: this.finance.createReceivable(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("payables")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listPayables(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("status") status?: FinanceDocumentStatus,
        @Query("counterpartyId") counterpartyId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.finance.listPayables(
                orgId,
                { status, counterpartyId },
                { page, pageSize },
            ),
        };
    }

    @Post("payables")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async createPayable(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: CreateDocumentBody,
    ) {
        return {
            data: this.finance.createPayable(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("documents/:documentId")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getDocument(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("documentId", new ParseUUIDPipe()) documentId: string,
    ) {
        return { data: this.finance.getDocument(orgId, documentId) };
    }

    @Post("payments")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async recordPayment(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: PaymentBody,
    ) {
        return {
            data: this.finance.recordPayment(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("payments")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listPayments(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("direction") direction?: PaymentDirection,
        @Query("counterpartyId") counterpartyId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.finance.listPayments(
                orgId,
                { direction, counterpartyId },
                { page, pageSize },
            ),
        };
    }

    @Get("payments/:paymentId")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getPayment(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("paymentId", new ParseUUIDPipe()) paymentId: string,
    ) {
        return { data: this.finance.getPayment(orgId, paymentId) };
    }

    @Get("aging")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getAging(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("asOf") asOf?: string,
    ) {
        return {
            data: this.finance.getAging(orgId, {
                asOf: asOf ? Number(asOf) : undefined,
            }),
        };
    }

    @Post("bank-reconciliation/lines")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async importStatementLines(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            lines: {
                date: number;
                amount: number;
                reference?: string;
                description?: string;
            }[];
        },
    ) {
        return { data: this.finance.importStatementLines(orgId, body.lines) };
    }

    @Get("bank-reconciliation/lines")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listStatementLines(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("status") status?: "unmatched" | "matched",
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.finance.listStatementLines(
                orgId,
                { status },
                { page, pageSize },
            ),
        };
    }

    @Get("bank-reconciliation/lines/:lineId")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getStatementLine(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("lineId", new ParseUUIDPipe()) lineId: string,
    ) {
        return { data: this.finance.getStatementLine(orgId, lineId) };
    }

    @Post("bank-reconciliation/auto-match")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async autoMatch(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
        return { data: this.finance.autoMatchStatement(orgId) };
    }

    @Post("bank-reconciliation/lines/:lineId/match")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async matchStatementLine(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("lineId", new ParseUUIDPipe()) lineId: string,
        @Body() body: { paymentId: string },
    ) {
        return {
            data: this.finance.matchStatementLine(
                orgId,
                lineId,
                body.paymentId,
            ),
        };
    }
}
