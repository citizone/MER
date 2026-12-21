import { paginateListIfRequested } from "@mer/backend-platform";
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
import { IntegrationsInvoicingService } from "../../application/integrations-invoicing.service";
import type {
	EInvoiceSourceType,
	PaymentMethodKind,
	ProviderKind,
	ProviderStatementLine,
} from "../../domain/integrations-invoicing";
import { INTEGRATIONS_INVOICING_PERMISSION } from "./permission";

/**
 * Integrations & invoicing API (INT): per-tenant provider configuration,
 * payment-gateway transactions with reconciliation, and electronic
 * invoices drafted from source documents (GAP-14).
 */
@Controller({ path: "orgs/:orgId/integrations", version: "1" })
export class IntegrationsInvoicingController {
	constructor(
		@Inject(IntegrationsInvoicingService)
		private readonly integrations: IntegrationsInvoicingService,
	) {}

	@Post("providers")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async createProvider(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			kind: ProviderKind;
			provider: string;
			displayName: string;
			settings?: Record<string, unknown>;
			actorId?: string;
		},
	) {
		return {
			data: this.integrations.createProvider(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("providers")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async listProviders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kind") kind?: ProviderKind,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.integrations.listProviders(
				orgId,
				{ kind },
				{ page, pageSize },
			),
		};
	}

	@Patch("providers/:providerId")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async updateProvider(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("providerId", new ParseUUIDPipe()) providerId: string,
		@Body()
		body: {
			displayName?: string;
			settings?: Record<string, unknown>;
			active?: boolean;
			actorId?: string;
		},
	) {
		return {
			data: this.integrations.updateProvider(orgId, providerId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("payments")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async createPayment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			provider: string;
			method: PaymentMethodKind;
			amount: number;
			providerReference: string;
			referenceType?: string;
			referenceId?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.integrations.createPayment(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("payments")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async listPayments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("provider") provider?: string,
		@Query("status") status?: string,
		@Query("referenceId") referenceId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.integrations.listPayments(
				orgId,
				{
					provider,
					status:
						status === "pending" ||
						status === "succeeded" ||
						status === "failed" ||
						status === "refunded"
							? status
							: undefined,
					referenceId,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("payments/:transactionId")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async getPayment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
	) {
		return { data: this.integrations.getPayment(orgId, transactionId) };
	}

	@Post("payments/:transactionId/succeed")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async markPaymentSucceeded(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.integrations.markPaymentSucceeded(orgId, transactionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("payments/:transactionId/fail")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async markPaymentFailed(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: { reason: string; actorId?: string },
	) {
		return {
			data: this.integrations.markPaymentFailed(
				orgId,
				transactionId,
				body,
				{
					actorId: body.actorId,
				},
			),
		};
	}

	@Post("payments/:transactionId/refund")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async refundPayment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: { amount: number; actorId?: string },
	) {
		return {
			data: this.integrations.refundPayment(orgId, transactionId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("payments/reconcile")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async reconcileProvider(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { provider: string; lines: ProviderStatementLine[] },
	) {
		return {
			data: this.integrations.reconcileProvider(
				orgId,
				body.provider,
				body.lines,
			),
		};
	}

	@Post("einvoices")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async createEInvoiceDraft(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sourceType: EInvoiceSourceType;
			sourceId: string;
			buyerName?: string;
			buyerTaxCode?: string;
			subtotal?: number;
			vatAmount?: number;
			provider?: string;
			series?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.integrations.createEInvoiceDraft(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("einvoices")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async listEInvoices(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("sourceId") sourceId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.integrations.listEInvoices(
				orgId,
				{
					status:
						status === "draft" ||
						status === "issued" ||
						status === "cancelled" ||
						status === "replaced"
							? status
							: undefined,
					sourceId,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("einvoices/by-number/:number")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async getEInvoiceByNumber(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("number") number: string,
	) {
		return { data: this.integrations.getEInvoiceByNumber(orgId, number) };
	}

	@Get("einvoices/:einvoiceId")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async getEInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("einvoiceId", new ParseUUIDPipe()) einvoiceId: string,
	) {
		return { data: this.integrations.getEInvoice(orgId, einvoiceId) };
	}

	@Post("einvoices/:einvoiceId/issue")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async issueEInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("einvoiceId", new ParseUUIDPipe()) einvoiceId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.integrations.issueEInvoice(orgId, einvoiceId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("einvoices/:einvoiceId/cancel")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async cancelEInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("einvoiceId", new ParseUUIDPipe()) einvoiceId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.integrations.cancelEInvoice(orgId, einvoiceId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("einvoices/:einvoiceId/replace")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async replaceEInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("einvoiceId", new ParseUUIDPipe()) einvoiceId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.integrations.replaceEInvoice(orgId, einvoiceId, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── EINV-CASHREG-01: cash registers (Phase-2 Batch 10) ──────────

	@Post("cash-registers")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async createCashRegister(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			name: string;
			warehouseId: string;
			provider?: string;
			series?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.integrations.createCashRegister(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("cash-registers")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async listCashRegisters(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.integrations.listCashRegisters(orgId, {
					status:
						status === "active" || status === "inactive"
							? status
							: undefined,
				}),
				page,
				pageSize,
			),
		};
	}

	@Get("cash-registers/:registerId")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async getCashRegister(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("registerId", new ParseUUIDPipe()) registerId: string,
	) {
		return { data: this.integrations.getCashRegister(orgId, registerId) };
	}

	@Patch("cash-registers/:registerId")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async updateCashRegister(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("registerId", new ParseUUIDPipe()) registerId: string,
		@Body()
		body: {
			name?: string;
			provider?: string;
			series?: string;
			status?: "active" | "inactive";
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.integrations.updateCashRegister(
				orgId,
				registerId,
				body,
				{
					actorId: body.actorId,
					correlationId: body.correlationId,
				},
			),
		};
	}

	@Post("cash-registers/:registerId/transmission-batches")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async createCashRegisterBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("registerId", new ParseUUIDPipe()) registerId: string,
		@Body()
		body: {
			periodStart: string;
			periodEnd: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.integrations.createCashRegisterBatch(
				orgId,
				registerId,
				body,
				{
					actorId: body.actorId,
					correlationId: body.correlationId,
				},
			),
		};
	}

	@Get("cash-registers/:registerId/transmission-batches")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async listCashRegisterBatches(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("registerId", new ParseUUIDPipe()) registerId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.integrations.listCashRegisterBatches(orgId, registerId),
				page,
				pageSize,
			),
		};
	}

	@Get("cash-registers/:registerId/transmission-batches/:batchId")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async getCashRegisterBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("registerId", new ParseUUIDPipe()) registerId: string,
		@Param("batchId", new ParseUUIDPipe()) batchId: string,
	) {
		return {
			data: this.integrations.getCashRegisterBatch(
				orgId,
				registerId,
				batchId,
			),
		};
	}

	/** INT-UP26: per-provider/register integration health summary. */
	@Get("health")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.read")
	async integrationHealth(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.integrations.getIntegrationHealth(orgId) };
	}

	@Post("cash-registers/:registerId/transmission-batches/:batchId/retry")
	@SetMetadata(INTEGRATIONS_INVOICING_PERMISSION, "integrations-invoicing.manage")
	async retryCashRegisterBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("registerId", new ParseUUIDPipe()) registerId: string,
		@Param("batchId", new ParseUUIDPipe()) batchId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.integrations.retryCashRegisterBatch(
				orgId,
				registerId,
				batchId,
				{
					actorId: body?.actorId,
					correlationId: body?.correlationId,
				},
			),
		};
	}
}
