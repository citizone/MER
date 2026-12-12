import {
	Body, Controller, Get, HttpCode, Headers, Inject, Param, ParseUUIDPipe, Post, Query, SetMetadata,
} from "@nestjs/common";
import { ApiError, PUBLIC_ROUTE } from "@mer/backend-platform";
import { PaymentGatewaysService } from "../../../payment-gateways/application/payment-gateways.service";
import { BANK_QR_PAYMENTS_PERMISSION } from "./permission";

type BodyRecord = Record<string, unknown> & { actorId?: string };
type QueryRecord = Record<string, string>;

/**
 * Bank QR payments facade (VNPay + VietQR + SePay + payOS)
 * over the shared payment-gateways engine and store.
 */
@Controller({ path: "orgs/:orgId/bank-qr-payments", version: "1" })
export class BankQrPaymentsController {
	constructor(
		@Inject(PaymentGatewaysService)
		private readonly payments: PaymentGatewaysService,
	) {}

	@Get("dashboard")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async getDashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.payments.getDashboard(orgId, "bank") };
	}

	@Get("providers")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async listProviders(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.payments.listProviders("bank") };
	}

	@Get("connections")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async listConnections(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listConnections(orgId, query, "bank") };
	}

	@Post("sessions")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.manage")
	async createSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.createTransaction(
				orgId, body ?? {}, { actorId: body?.actorId }, "bank",
			),
		};
	}

	@Get("transactions")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async listTransactions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listTransactions(orgId, query, "bank") };
	}

	@Get("transactions/:transactionId")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async getTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
	) {
		return { data: this.payments.getTransaction(orgId, transactionId, "bank") };
	}

	@Post("transactions/:transactionId/query")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.manage")
	async queryTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.queryTransaction(
				orgId, transactionId, { actorId: body?.actorId }, "bank",
			),
		};
	}

	@Post("transactions/:transactionId/cancel")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.manage")
	async cancelTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.cancelTransaction(
				orgId, transactionId, { actorId: body?.actorId }, "bank",
			),
		};
	}

	@Post("transactions/:transactionId/refunds")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.manage")
	async createRefund(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: await this.payments.createRefund(
				orgId, transactionId, body ?? {}, { actorId: body?.actorId }, "bank",
			),
		};
	}

	@Get("refunds")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async listRefunds(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listRefunds(orgId, query, "bank") };
	}

	@Get("banks")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async listBanks(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.payments.listBanks() };
	}

	@Get("reconciliation")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async listReconciliation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: QueryRecord,
	) {
		return { data: this.payments.listReconciliation(orgId, query, "bank") };
	}

	@Post("reconciliation/:itemId/resolve")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.manage")
	async resolveReconciliation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
		@Body() body: BodyRecord,
	) {
		return {
			data: this.payments.resolveReconciliation(
				orgId, itemId, body ?? {}, { actorId: body?.actorId }, "bank",
			),
		};
	}

	@Get("settings")
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "bank-qr-payments.read")
	async getSettings(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.payments.getSettings(orgId, "bank") };
	}

	@Post("webhooks/:provider")
	@HttpCode(200)
	@SetMetadata(BANK_QR_PAYMENTS_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async handleWebhook(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("provider") provider: string,
		@Body() body: Record<string, unknown>,
		@Headers() headers: Record<string, string>,
	) {
		if (provider !== "sepay" && provider !== "payos" && provider !== "vietqr") {
			throw new ApiError("NOT_FOUND", "Bank webhook provider not found", 404);
		}
		return this.payments.handleWebhook(orgId, provider, body ?? {}, headers);
	}
}
