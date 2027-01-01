import {
    Body,
    Controller,
    Get,
    Headers,
    Inject,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { FinanceReceivablesService } from "../../application/finance-receivables.service";
import type {
    FinanceDocumentStatus,
    InstallmentContractStatus,
    InstallmentSource,
    PaymentDirection,
    PaymentMethod,
} from "../../domain/finance-receivables";
import { FINANCE_RECEIVABLES_PERMISSION } from "./permission";
import { requireSessionActor } from "../../../../../../shared/session-actor";

interface CreateDocumentBody {
    sourceType: string;
    sourceId: string;
    counterpartyId: string;
    issueDate?: number;
    dueDate: number;
    subtotal: number;
    vatAmount: number;
    actorId?: string;
    correlationId?: string;
}

interface InstallmentBody {
    source: InstallmentSource;
    provider: string;
    flatFeePercent?: number;
    orderReference: string;
    customerId: string;
    goodsAmount: number;
    downPayment?: number;
    termMonths: number;
    firstDueDate?: number;
    actorId?: string;
    correlationId?: string;
}

interface PaymentBody {
    direction: PaymentDirection;
    counterpartyId: string;
    method: PaymentMethod;
    amount: number;
    allocations: { documentId: string; amount: number }[];
    reference?: string;
    actorId?: string;
    correlationId?: string;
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
                correlationId: body.correlationId,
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
                correlationId: body.correlationId,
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
        @Headers("x-actor-id") actorHeader: string | undefined,
        @Body() body: PaymentBody,
    ) {
        return {
            data: this.finance.recordPayment(orgId, body, {
                actorId: requireSessionActor(actorHeader),
                correlationId: body.correlationId,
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

    /** Cash in/out/net + issued AR/AP chart series by day/week/month/quarter/year. */
    @Get("charts/time-series")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getCashflowTimeSeries(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("granularity") granularity?: string,
        @Query("from") from?: string,
        @Query("to") to?: string,
        @Query("counterpartyId") counterpartyId?: string,
        @Query("method") method?: string,
    ) {
        return {
            data: this.finance.getCashflowTimeSeries(orgId, {
                granularity,
                from,
                to,
                counterpartyId,
                method,
            }),
        };
    }

    /** Cashflow breakdown by payment method / document status / direction. */
    @Get("charts/breakdown")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getCashflowBreakdown(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("groupBy") groupBy?: string,
        @Query("from") from?: string,
        @Query("to") to?: string,
    ) {
        return {
            data: this.finance.getCashflowBreakdown(orgId, { groupBy, from, to }),
        };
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

    /** FIN-UP26: weekly cashflow forecast from open documents. */
    @Get("cashflow-forecast")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getCashflowForecast(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("weeks") weeks?: string,
    ) {
        return {
            data: this.finance.getCashflowForecast(orgId, {
                weeks: weeks === undefined ? undefined : Number(weeks),
            }),
        };
    }

    @Post("debt-reminders/rules")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async upsertReminderRule(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            direction?: "receivable" | "payable";
            tier: "before-due" | "due" | "overdue";
            offsetDays?: number;
            channel: "email" | "sms" | "zalo" | "internal";
            template: string;
            active?: boolean;
            actorId?: string;
            correlationId?: string;
        },
    ) {
        return {
            data: this.finance.upsertReminderRule(orgId, body, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
    }

    @Post("debt-reminders/run")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async runDebtReminders(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            asOf?: number;
            direction?: "receivable" | "payable";
            actorId?: string;
            correlationId?: string;
        },
    ) {
        return {
            data: this.finance.runDebtReminders(orgId, body ?? {}, {
                actorId: body?.actorId,
                correlationId: body?.correlationId,
            }),
        };
    }

    @Get("debt-reminders/log")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listReminderLog(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("documentId") documentId?: string,
        @Query("counterpartyId") counterpartyId?: string,
        @Query("tier") tier?: "before-due" | "due" | "overdue",
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.finance.listReminderLog(
                orgId,
                { documentId, counterpartyId, tier },
                { page, pageSize },
            ),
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
            actorId?: string;
            correlationId?: string;
        },
    ) {
        return {
            data: this.finance.importStatementLines(orgId, body.lines, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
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
    async autoMatch(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.autoMatchStatement(orgId, {
                actorId: body?.actorId,
                correlationId: body?.correlationId,
            }),
        };
    }

    @Post("bank-reconciliation/lines/:lineId/match")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async matchStatementLine(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("lineId", new ParseUUIDPipe()) lineId: string,
        @Body()
        body: { paymentId: string; actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.matchStatementLine(orgId, lineId, body.paymentId, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
    }

    // ── Consumer installments (GAP-02) ──────────────────────────────

    @Post("installments/generate-due")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async generateDueInstallmentReceivables(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: { asOf?: number; actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.generateDueReceivables(
                orgId,
                { asOf: body?.asOf },
                {
                    actorId: body?.actorId,
                    correlationId: body?.correlationId,
                },
            ),
        };
    }

    @Post("installments/sync-statuses")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async syncInstallmentStatuses(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: { asOf?: number; actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.syncInstallmentStatuses(
                orgId,
                { asOf: body?.asOf },
                {
                    actorId: body?.actorId,
                    correlationId: body?.correlationId,
                },
            ),
        };
    }

    @Post("installments")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async createInstallmentContract(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: InstallmentBody,
    ) {
        return {
            data: this.finance.createInstallmentContract(orgId, body, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
    }

    @Get("installments")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listInstallmentContracts(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("status") status?: InstallmentContractStatus,
        @Query("customerId") customerId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.finance.listInstallmentContracts(
                orgId,
                { status, customerId },
                { page, pageSize },
            ),
        };
    }

    @Get("installments/:contractId")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getInstallmentContract(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("contractId", new ParseUUIDPipe()) contractId: string,
    ) {
        return { data: this.finance.getInstallmentContract(orgId, contractId) };
    }

    @Post("installments/:contractId/approve")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async approveInstallmentContract(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("contractId", new ParseUUIDPipe()) contractId: string,
        @Headers("x-actor-id") actorHeader: string | undefined,
        @Body() body: { actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.decideInstallmentContract(orgId, contractId, "approve", {
                actorId: requireSessionActor(actorHeader),
                correlationId: body?.correlationId,
            }),
        };
    }

    @Post("installments/:contractId/reject")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async rejectInstallmentContract(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("contractId", new ParseUUIDPipe()) contractId: string,
        @Headers("x-actor-id") actorHeader: string | undefined,
        @Body() body: { actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.decideInstallmentContract(orgId, contractId, "reject", {
                actorId: requireSessionActor(actorHeader),
                correlationId: body?.correlationId,
            }),
        };
    }

    @Post("installments/:contractId/cancel")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async cancelInstallmentContract(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("contractId", new ParseUUIDPipe()) contractId: string,
        @Body() body: { actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.cancelInstallmentContract(orgId, contractId, {
                actorId: body?.actorId,
                correlationId: body?.correlationId,
            }),
        };
    }

    // ── GAP-18: agency bill collection ─────────────────────────────

    @Post("agency-partners")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async createAgencyPartner(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            code: string;
            name: string;
            commissionPercent: number;
            actorId?: string;
            correlationId?: string;
        },
    ) {
        return {
            data: this.finance.createAgencyPartner(orgId, body, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
    }

    @Get("agency-partners")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listAgencyPartners(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
    ) {
        return { data: this.finance.listAgencyPartners(orgId) };
    }

    @Get("agency-partners/:partnerId")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async getAgencyPartner(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("partnerId", new ParseUUIDPipe()) partnerId: string,
    ) {
        return { data: this.finance.getAgencyPartner(orgId, partnerId) };
    }

    @Patch("agency-partners/:partnerId")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async updateAgencyPartner(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("partnerId", new ParseUUIDPipe()) partnerId: string,
        @Body()
        body: {
            name?: string;
            commissionPercent?: number;
            status?: "active" | "inactive";
            actorId?: string;
            correlationId?: string;
        },
    ) {
        return {
            data: this.finance.updateAgencyPartner(orgId, partnerId, body, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
    }

    @Post("agency-collections")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async recordAgencyCollection(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            partnerId: string;
            externalReference: string;
            customerReference?: string;
            amount: number;
            method?: PaymentMethod;
            actorId?: string;
            correlationId?: string;
        },
    ) {
        return {
            data: this.finance.recordAgencyCollection(orgId, body, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
    }

    @Get("agency-collections")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listAgencyCollections(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("partnerId") partnerId?: string,
        @Query("status") status?: "collected" | "settled",
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.finance.listAgencyCollections(
                orgId,
                { partnerId, status },
                { page, pageSize },
            ),
        };
    }

    @Post("agency-settlements")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.manage")
    async runAgencySettlement(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: { partnerId: string; actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.finance.runAgencySettlement(orgId, body, {
                actorId: body.actorId,
                correlationId: body.correlationId,
            }),
        };
    }

    @Get("agency-settlements")
    @SetMetadata(FINANCE_RECEIVABLES_PERMISSION, "finance-receivables.read")
    async listAgencySettlementRuns(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("partnerId") partnerId?: string,
    ) {
        return {
            data: this.finance.listAgencySettlementRuns(orgId, { partnerId }),
        };
    }
}
