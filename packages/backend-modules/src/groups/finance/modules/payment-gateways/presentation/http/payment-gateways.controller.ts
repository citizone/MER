import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { PaymentGatewaysService } from "../../application/payment-gateways.service";
import { PAYMENT_GATEWAYS_PERMISSION } from "./permission";

type BodyRecord = Record<string, unknown> & { actorId?: string };
type QueryRecord = Record<string, string>;

/**
 * Payment gateways API: shared engine for MoMo, ZaloPay, VNPay,
 * VietQR, SePay and payOS (ShopeePay partner-required). Webhook
 * routes are public (provider-signed) and return the raw provider
 * ack without the standard envelope.
 */
@Controller({ path: "orgs/:orgId/payment-gateways", version: "1" })
export class PaymentGatewaysController {
	constructor(
		@Inject(PaymentGatewaysService)
		private readonly payments: PaymentGatewaysService,
	) {}

	@Get("dashboard")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async getDashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.payments.getDashboard(orgId) };
	}

	@Get("providers")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async listProviders(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.payments.listProviders() };
	}

	@Get("connections")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async listConnections(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listConnections(orgId, query) };
	}

	@Post("connections")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async createConnection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.createConnection(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("connections/:connectionId")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async getConnection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("connectionId", new ParseUUIDPipe()) connectionId: string,
	) {
		return { data: this.payments.getConnection(orgId, connectionId) };
	}

	@Patch("connections/:connectionId")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async updateConnection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("connectionId", new ParseUUIDPipe()) connectionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.updateConnection(orgId, connectionId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("connections/:connectionId")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async deleteConnection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("connectionId", new ParseUUIDPipe()) connectionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.deleteConnection(orgId, connectionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("connections/:connectionId/test")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async testConnection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("connectionId", new ParseUUIDPipe()) connectionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.testConnection(orgId, connectionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("connections/:connectionId/enable")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async enableConnection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("connectionId", new ParseUUIDPipe()) connectionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.setConnectionEnabled(orgId, connectionId, true, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("connections/:connectionId/disable")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async disableConnection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("connectionId", new ParseUUIDPipe()) connectionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.setConnectionEnabled(orgId, connectionId, false, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("transactions")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async listTransactions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listTransactions(orgId, query) };
	}

	@Post("transactions")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async createTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.createTransaction(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("transactions/:transactionId")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async getTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
	) {
		return { data: this.payments.getTransaction(orgId, transactionId) };
	}

	@Post("transactions/:transactionId/cancel")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async cancelTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.cancelTransaction(orgId, transactionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("transactions/:transactionId/query")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async queryTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.queryTransaction(orgId, transactionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("transactions/:transactionId/refunds")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async createRefund(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.createRefund(orgId, transactionId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("refunds")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async listRefunds(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listRefunds(orgId, query) };
	}

	@Post("refunds/:refundId/complete")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async completeRefund(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("refundId", new ParseUUIDPipe()) refundId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.completeRefund(orgId, refundId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("webhook-events")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async listWebhookEvents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listWebhookEvents(orgId, query) };
	}

	@Get("reconciliation")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async listReconciliation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listReconciliation(orgId, query) };
	}

	@Post("reconciliation/:itemId/resolve")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async resolveReconciliation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.resolveReconciliation(orgId, itemId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("settings")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.read")
	async getSettings(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.payments.getSettings(orgId) };
	}

	@Patch("settings")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async updateSettings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.updateSettings(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("simulator/scenarios")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "payment-gateways.manage")
	async runSimulatorScenario(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.runSimulatorScenario(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("webhooks/:provider")
	@HttpCode(200)
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async handleWebhook(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("provider") provider: string,
		@Body() body: Record<string, unknown>,
		@Headers() headers: Record<string, string>,
	) {
		// Raw provider ack, no envelope.
		return this.payments.handleWebhook(orgId, provider, body ?? {}, headers);
	}

	@Get("webhooks/vnpay")
	@SetMetadata(PAYMENT_GATEWAYS_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async handleVnpayIpn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
		@Headers() headers: Record<string, string>,
	) {
		return this.payments.handleWebhook(orgId, "vnpay", query, headers);
	}
}
