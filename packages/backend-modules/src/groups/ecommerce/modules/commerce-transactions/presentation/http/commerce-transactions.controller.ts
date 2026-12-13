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
import { CommerceTransactionsService } from "../../application/commerce-transactions.service";
import type { RecordTransactionInput } from "../../application/commerce-transactions.service";
import type {
	TransactionMethod,
	TransactionStatus,
	TransactionType,
} from "../../domain/commerce-transactions";
import { COMMERCE_TRANSACTIONS_PERMISSION } from "./permission";

/**
 * Commerce Transactions API: the order payment ledger — record
 * charges/COD collections/refunds, confirm provider outcomes,
 * reconcile against statements, and report totals. Admin-only.
 */
@Controller({ path: "orgs/:orgId/commerce-transactions", version: "1" })
export class CommerceTransactionsController {
	constructor(
		@Inject(CommerceTransactionsService)
		private readonly transactions: CommerceTransactionsService,
	) {}

	@Post("transactions")
	@SetMetadata(
		COMMERCE_TRANSACTIONS_PERMISSION,
		"commerce-transactions.manage",
	)
	async record(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: RecordTransactionInput & { actorId?: string },
	) {
		return {
			data: this.transactions.record(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("transactions")
	@SetMetadata(COMMERCE_TRANSACTIONS_PERMISSION, "commerce-transactions.read")
	async listTransactions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("orderId") orderId?: string,
		@Query("type") type?: TransactionType,
		@Query("method") method?: TransactionMethod,
		@Query("status") status?: TransactionStatus,
		@Query("reconciled") reconciled?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.transactions.listTransactions(
				orgId,
				{
					orderId,
					type,
					method,
					status,
					reconciled:
						reconciled === undefined
							? undefined
							: reconciled === "true",
					search,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("dashboard")
	@SetMetadata(COMMERCE_TRANSACTIONS_PERMISSION, "commerce-transactions.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.transactions.dashboard(orgId) };
	}

	@Get("orders/:orderId/transactions")
	@SetMetadata(COMMERCE_TRANSACTIONS_PERMISSION, "commerce-transactions.read")
	async listByOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return {
			data: {
				items: this.transactions.listByOrder(orgId, orderId),
				totals: this.transactions.orderTotals(orgId, orderId),
			},
		};
	}

	@Get("transactions/:transactionId")
	@SetMetadata(COMMERCE_TRANSACTIONS_PERMISSION, "commerce-transactions.read")
	async getTransaction(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
	) {
		return { data: this.transactions.getTransaction(orgId, transactionId) };
	}

	@Post("orders/:orderId/cod-collection")
	@SetMetadata(
		COMMERCE_TRANSACTIONS_PERMISSION,
		"commerce-transactions.manage",
	)
	async recordCodCollection(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: {
			amountVnd: number;
			note?: string;
			idempotencyKey?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.transactions.recordCodCollection(
				orgId,
				orderId,
				body?.amountVnd,
				{
					note: body?.note,
					idempotencyKey: body?.idempotencyKey,
					actorId: body?.actorId,
				},
			),
		};
	}

	@Post("orders/:orderId/refunds")
	@SetMetadata(
		COMMERCE_TRANSACTIONS_PERMISSION,
		"commerce-transactions.manage",
	)
	async refund(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: {
			amountVnd: number;
			method: TransactionMethod;
			provider?: string;
			providerRef?: string;
			note?: string;
			idempotencyKey?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.transactions.refund(orgId, orderId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Patch("transactions/:transactionId/status")
	@SetMetadata(
		COMMERCE_TRANSACTIONS_PERMISSION,
		"commerce-transactions.manage",
	)
	async updateStatus(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body()
		body: {
			status: TransactionStatus;
			providerRef?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.transactions.updateStatus(
				orgId,
				transactionId,
				body?.status,
				{ providerRef: body?.providerRef, actorId: body?.actorId },
			),
		};
	}

	@Post("transactions/:transactionId/reconcile")
	@SetMetadata(
		COMMERCE_TRANSACTIONS_PERMISSION,
		"commerce-transactions.manage",
	)
	async reconcile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("transactionId", new ParseUUIDPipe()) transactionId: string,
		@Body()
		body: { reconciled?: boolean; note?: string; actorId?: string },
	) {
		return {
			data: this.transactions.reconcile(
				orgId,
				transactionId,
				body ?? {},
				{
					actorId: body?.actorId,
				},
			),
		};
	}
}
