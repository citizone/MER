import {
	Body, Controller, Get, HttpCode, Headers, Inject, Param, ParseUUIDPipe, Post, Query, SetMetadata,
} from "@nestjs/common";
import { ApiError, PUBLIC_ROUTE } from "@mer/backend-platform";
import { PaymentGatewaysService } from "../../../payment-gateways/application/payment-gateways.service";
import { WALLET_PAYMENTS_PERMISSION } from "./permission";

type BodyRecord = Record<string, unknown> & { actorId?: string };
type QueryRecord = Record<string, string>;

/**
 * Wallet payments facade (MoMo + ZaloPay; ShopeePay partner-required)
 * over the shared payment-gateways engine and store.
 */
@Controller({ path: "orgs/:orgId/wallet-payments", version: "1" })
export class WalletPaymentsController {
	constructor(
		@Inject(PaymentGatewaysService)
		private readonly payments: PaymentGatewaysService,
	) {}

	@Get("dashboard")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.read")
	async getDashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.payments.getDashboard(orgId, "wallet") };
	}

	@Get("providers")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.read")
	async listProviders(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.payments.listProviders("wallet") };
	}

	@Get("connections")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.read")
	async listConnections(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listConnections(orgId, query, "wallet") };
	}

	@Post("sessions")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.manage")
	async createSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.createTransaction(
				orgId, body ?? {}, { actorId: body?.actorId }, "wallet",
			),
		};
	}

	@Get("transactions")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.read")
	async listTransactions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listTransactions(orgId, query, "wallet") };
	}

	@Get("transactions/:transactionId")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.read")
	async getTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
	) {
		return { data: this.payments.getTransaction(orgId, transactionId, "wallet") };
	}

	@Post("transactions/:transactionId/query")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.manage")
	async queryTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.queryTransaction(
				orgId, transactionId, { actorId: body?.actorId }, "wallet",
			),
		};
	}

	@Post("transactions/:transactionId/cancel")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.manage")
	async cancelTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.cancelTransaction(
				orgId, transactionId, { actorId: body?.actorId }, "wallet",
			),
		};
	}

	@Post("transactions/:transactionId/refunds")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.manage")
	async createRefund(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.createRefund(
				orgId, transactionId, body ?? {}, { actorId: body?.actorId }, "wallet",
			),
		};
	}

	@Get("refunds")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.read")
	async listRefunds(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listRefunds(orgId, query, "wallet") };
	}

	@Get("settings")
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "wallet-payments.read")
	async getSettings(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.payments.getSettings(orgId, "wallet") };
	}

	@Post("webhooks/:provider")
	@HttpCode(200)
	@SetMetadata(WALLET_PAYMENTS_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async handleWebhook(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("provider") provider: string,
		@Body() body: Record<string, unknown>,
		@Headers() headers: Record<string, string>,
	) {
		if (provider !== "momo" && provider !== "zalopay") {
			throw new ApiError("NOT_FOUND", "Wallet webhook provider not found", 404);
		}
		return this.payments.handleWebhook(orgId, provider, body ?? {}, headers);
	}
}
