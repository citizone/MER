import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertEnum,
	assertNumber,
	assertString,
	matchesSearch,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { CommerceOrdersService } from "../../commerce-orders/application/commerce-orders.service";
import {
	TRANSACTION_METHODS,
	TRANSACTION_STATUSES,
	TRANSACTION_TYPES,
} from "../domain/commerce-transactions";
import type {
	CommerceTransaction,
	TransactionDashboard,
	TransactionMethod,
	TransactionStatus,
	TransactionType,
} from "../domain/commerce-transactions";
import type { CommerceTransactionsStore } from "./commerce-transactions-store";

export interface CommerceTransactionsServiceDeps {
	audit?: AuditStore;
	/** Orders seam: validates the order and projects payment status. */
	orders: CommerceOrdersService;
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
}

export interface RecordTransactionInput {
	orderId: string;
	type: TransactionType;
	method: TransactionMethod;
	amountVnd: number;
	/** Defaults to succeeded for manual/COD records, pending for charges. */
	status?: TransactionStatus;
	provider?: string;
	providerRef?: string;
	note?: string;
	idempotencyKey?: string;
}

export interface ListTransactionsQuery {
	orderId?: string;
	type?: TransactionType;
	method?: TransactionMethod;
	status?: TransactionStatus;
	reconciled?: boolean;
	search?: string;
}

const MAX_MONEY_VND = 1_000_000_000_000;

function tenantKey(tenantId: string): string {
	if (typeof tenantId !== "string" || tenantId.trim().length === 0) {
		throw new ApiError("VALIDATION_FAILED", "orgId is required", 400, {
			fields: [
				{
					field: "orgId",
					code: "REQUIRED",
					message: "orgId is required",
				},
			],
		});
	}
	return tenantId.trim().toLowerCase();
}

function notFound(): ApiError {
	return new ApiError("TRANSACTION_NOT_FOUND", "Transaction not found", 404);
}

/**
 * Commerce Transactions service: the order payment ledger. Charges
 * start pending until the provider confirms, COD collections and
 * manual records land succeeded, refunds can never exceed what was
 * actually collected, and every change re-projects the order's
 * payment status through commerce-orders.
 */
export class CommerceTransactionsService {
	constructor(
		private readonly store: CommerceTransactionsStore,
		private readonly deps: CommerceTransactionsServiceDeps,
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	private audit(
		transaction: CommerceTransaction,
		action: string,
		options: CallOptions,
		after?: Record<string, unknown>,
	): void {
		this.deps.audit?.append({
			tenantId: transaction.tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "commerce-transaction",
			objectId: transaction.id,
			correlationId: options.correlationId,
			after,
		});
	}

	private requireTransaction(
		tenantId: string,
		transactionId: string,
	): CommerceTransaction {
		const transaction = this.store.get(tenantKey(tenantId), transactionId);
		if (!transaction) throw notFound();
		return transaction;
	}

	/** Collected / refunded totals over succeeded rows of one order. */
	orderTotals(
		tenantId: string,
		orderId: string,
	): { collectedVnd: number; refundedVnd: number; netVnd: number } {
		const rows = this.store
			.listByOrder(tenantKey(tenantId), orderId)
			.filter((row) => row.status === "succeeded");
		// Voids cancel collected money: they reduce the collected
		// balance, so a refund after a void cannot pay out twice.
		const collectedVnd =
			rows
				.filter(
					(row) =>
						row.type === "charge" || row.type === "cod-collection",
				)
				.reduce((sum, row) => sum + row.amountVnd, 0) -
			rows
				.filter((row) => row.type === "void")
				.reduce((sum, row) => sum + row.amountVnd, 0);
		const refundedVnd = rows
			.filter((row) => row.type === "refund")
			.reduce((sum, row) => sum + row.amountVnd, 0);
		return {
			collectedVnd,
			refundedVnd,
			netVnd: collectedVnd - refundedVnd,
		};
	}

	private projectOrderPayment(
		tenantId: string,
		orderId: string,
		options: CallOptions,
	): void {
		const totals = this.orderTotals(tenantId, orderId);
		this.deps.orders.applyPaymentTotals(
			tenantId,
			orderId,
			totals.collectedVnd,
			totals.refundedVnd,
			options,
		);
	}

	// ── Recording ──────────────────────────────────────────────────────

	record(
		tenantId: string,
		input: RecordTransactionInput,
		options: CallOptions = {},
	): CommerceTransaction {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let orderId: string | undefined;
		let type: TransactionType | undefined;
		let method: TransactionMethod | undefined;
		let amountVnd: number | undefined;
		let status: TransactionStatus | undefined;
		let provider: string | undefined;
		let providerRef: string | undefined;
		let note: string | undefined;
		v.check(() => {
			orderId = assertString(input?.orderId, "orderId", {
				maxLength: 128,
			});
		});
		v.check(() => {
			type = assertEnum(input?.type, "type", TRANSACTION_TYPES);
		});
		v.check(() => {
			method = assertEnum(input?.method, "method", TRANSACTION_METHODS);
		});
		v.check(() => {
			amountVnd = assertNumber(input?.amountVnd, "amountVnd", {
				integer: true,
				min: 1,
				max: MAX_MONEY_VND,
			});
		});
		if (input?.status !== undefined) {
			v.check(() => {
				status = assertEnum(
					input.status,
					"status",
					TRANSACTION_STATUSES,
				);
			});
		}
		if (input?.provider) {
			v.check(() => {
				provider = assertString(input.provider, "provider", {
					maxLength: 64,
				}).toLowerCase();
			});
		}
		if (input?.providerRef) {
			v.check(() => {
				providerRef = assertString(input.providerRef, "providerRef", {
					maxLength: 255,
				});
			});
		}
		if (input?.note) {
			v.check(() => {
				note = assertString(input.note, "note", { maxLength: 1_000 });
			});
		}
		v.throwIfInvalid();

		// Idempotent replay returns the original row — but only for the
		// same payload. Reusing a key for a different order/amount is a
		// conflict, never a silent success for money that did not move.
		if (input?.idempotencyKey) {
			const existing = this.store.findByIdempotencyKey(
				tenant,
				input.idempotencyKey,
			);
			if (existing) {
				if (
					existing.orderId !== orderId ||
					existing.type !== type ||
					existing.method !== method ||
					existing.amountVnd !== amountVnd
				) {
					throw new ApiError(
						"IDEMPOTENCY_KEY_CONFLICT",
						"Idempotency key was already used for a different transaction",
						409,
						{ idempotencyKey: input.idempotencyKey },
					);
				}
				return existing;
			}
		}

		// The order must exist in this tenant (404 across orgs).
		const order = this.deps.orders.getOrder(tenant, orderId!);
		const resolvedStatus: TransactionStatus =
			status ?? (type === "charge" ? "pending" : "succeeded");

		if (
			order.status === "cancelled" &&
			(type === "charge" || type === "cod-collection")
		) {
			throw new ApiError(
				"ORDER_NOT_PAYABLE",
				"A cancelled order cannot take a new charge or collection",
				409,
				{ orderId: order.id, status: order.status },
			);
		}
		if (
			(type === "charge" || type === "cod-collection") &&
			resolvedStatus !== "failed"
		) {
			this.assertCollectionWithinOrder(tenant, order, amountVnd!);
		}
		if (type === "refund" && resolvedStatus === "succeeded") {
			this.assertRefundWithinCollected(tenant, orderId!, amountVnd!);
		}
		if (type === "void" && resolvedStatus === "succeeded") {
			const totals = this.orderTotals(tenant, orderId!);
			if (amountVnd! > totals.netVnd) {
				throw new ApiError(
					"VOID_EXCEEDS_COLLECTED",
					"Void amount exceeds the collected balance of this order",
					409,
					{ amountVnd, netVnd: totals.netVnd },
				);
			}
		}

		const now = this.now();
		const transaction: CommerceTransaction = {
			id: randomUUID(),
			tenantId: tenant,
			orderId: order.id,
			orderCode: order.code,
			type: type!,
			method: method!,
			amountVnd: amountVnd!,
			status: resolvedStatus,
			provider,
			providerRef,
			note,
			reconciled: false,
			idempotencyKey: input.idempotencyKey,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insert(transaction);
		this.projectOrderPayment(tenant, order.id, options);
		this.audit(transaction, "commerce-transaction.recorded", options, {
			orderId: order.id,
			type: transaction.type,
			method: transaction.method,
			amountVnd: transaction.amountVnd,
			status: transaction.status,
		});
		return transaction;
	}

	/**
	 * Collected + still-pending charges may never exceed the order
	 * grand total: two pending full-amount charges cannot both confirm,
	 * and a COD collection cannot take more than the order is worth.
	 */
	private assertCollectionWithinOrder(
		tenantId: string,
		order: { id: string; totals: { grandTotalVnd: number } },
		amountVnd: number,
		excludeTransactionId?: string,
	): void {
		const totals = this.orderTotals(tenantId, order.id);
		const pendingVnd = this.store
			.listByOrder(tenantKey(tenantId), order.id)
			.filter(
				(row) =>
					row.status === "pending" &&
					(row.type === "charge" || row.type === "cod-collection") &&
					row.id !== excludeTransactionId,
			)
			.reduce((sum, row) => sum + row.amountVnd, 0);
		if (
			totals.netVnd + pendingVnd + amountVnd >
			order.totals.grandTotalVnd
		) {
			throw new ApiError(
				"COLLECTION_EXCEEDS_ORDER_TOTAL",
				"Collected amount would exceed the order grand total",
				409,
				{
					amountVnd,
					grandTotalVnd: order.totals.grandTotalVnd,
					netVnd: totals.netVnd,
					pendingVnd,
				},
			);
		}
	}

	private assertRefundWithinCollected(
		tenantId: string,
		orderId: string,
		amountVnd: number,
	): void {
		const totals = this.orderTotals(tenantId, orderId);
		if (amountVnd > totals.netVnd) {
			throw new ApiError(
				"REFUND_EXCEEDS_COLLECTED",
				"Refund amount exceeds the collected balance of this order",
				409,
				{
					amountVnd,
					collectedVnd: totals.collectedVnd,
					refundedVnd: totals.refundedVnd,
					netVnd: totals.netVnd,
				},
			);
		}
	}

	/** Record cash collected on delivery (COD), succeeded immediately. */
	recordCodCollection(
		tenantId: string,
		orderId: string,
		amountVnd: number,
		options: CallOptions & { note?: string; idempotencyKey?: string } = {},
	): CommerceTransaction {
		return this.record(
			tenantId,
			{
				orderId,
				type: "cod-collection",
				method: "cod",
				amountVnd,
				status: "succeeded",
				provider: "manual",
				note: options.note,
				idempotencyKey: options.idempotencyKey,
			},
			options,
		);
	}

	/** Refund part or all of what was collected; never more. */
	refund(
		tenantId: string,
		orderId: string,
		input: {
			amountVnd: number;
			method: TransactionMethod;
			provider?: string;
			providerRef?: string;
			note?: string;
			idempotencyKey?: string;
		},
		options: CallOptions = {},
	): CommerceTransaction {
		return this.record(
			tenantId,
			{ ...input, orderId, type: "refund", status: "succeeded" },
			options,
		);
	}

	/**
	 * Provider outcome for a pending charge/refund (gateway webhook or
	 * manual confirmation). Succeeded refunds are re-checked against
	 * the collected balance at confirmation time.
	 */
	updateStatus(
		tenantId: string,
		transactionId: string,
		status: TransactionStatus,
		options: CallOptions & { providerRef?: string } = {},
	): CommerceTransaction {
		const transaction = this.requireTransaction(tenantId, transactionId);
		const v = new FieldValidator();
		let parsed: TransactionStatus | undefined;
		v.check(() => {
			parsed = assertEnum(status, "status", TRANSACTION_STATUSES);
		});
		v.throwIfInvalid();
		if (transaction.status === parsed) return transaction;
		if (transaction.status !== "pending") {
			throw new ApiError(
				"TRANSACTION_ALREADY_FINAL",
				`Transaction is already ${transaction.status}`,
				409,
				{ status: transaction.status },
			);
		}
		if (parsed === "succeeded" && transaction.type === "refund") {
			this.assertRefundWithinCollected(
				transaction.tenantId,
				transaction.orderId,
				transaction.amountVnd,
			);
		}
		if (parsed === "succeeded" && transaction.type === "void") {
			const totals = this.orderTotals(
				transaction.tenantId,
				transaction.orderId,
			);
			if (transaction.amountVnd > totals.netVnd) {
				throw new ApiError(
					"VOID_EXCEEDS_COLLECTED",
					"Void amount exceeds the collected balance of this order",
					409,
					{ amountVnd: transaction.amountVnd, netVnd: totals.netVnd },
				);
			}
		}
		if (
			parsed === "succeeded" &&
			(transaction.type === "charge" ||
				transaction.type === "cod-collection")
		) {
			const order = this.deps.orders.getOrder(
				transaction.tenantId,
				transaction.orderId,
			);
			if (order.status === "cancelled") {
				throw new ApiError(
					"ORDER_NOT_PAYABLE",
					"A cancelled order cannot take a new charge or collection",
					409,
					{ orderId: order.id, status: order.status },
				);
			}
			this.assertCollectionWithinOrder(
				transaction.tenantId,
				order,
				transaction.amountVnd,
				transaction.id,
			);
		}
		transaction.status = parsed!;
		if (options.providerRef) transaction.providerRef = options.providerRef;
		transaction.updatedAt = this.now();
		this.store.update(transaction);
		this.projectOrderPayment(
			transaction.tenantId,
			transaction.orderId,
			options,
		);
		this.audit(
			transaction,
			"commerce-transaction.status-changed",
			options,
			{
				status: parsed,
			},
		);
		return transaction;
	}

	/** Mark a ledger row reconciled against bank/provider statements. */
	reconcile(
		tenantId: string,
		transactionId: string,
		input: { reconciled?: boolean; note?: string } = {},
		options: CallOptions = {},
	): CommerceTransaction {
		const transaction = this.requireTransaction(tenantId, transactionId);
		transaction.reconciled = input.reconciled ?? true;
		transaction.reconciledAt = transaction.reconciled
			? this.now()
			: undefined;
		if (input.note) transaction.reconcileNote = input.note.slice(0, 1_000);
		transaction.updatedAt = this.now();
		this.store.update(transaction);
		this.audit(transaction, "commerce-transaction.reconciled", options, {
			reconciled: transaction.reconciled,
		});
		return transaction;
	}

	// ── Reads ──────────────────────────────────────────────────────────

	getTransaction(
		tenantId: string,
		transactionId: string,
	): CommerceTransaction {
		return this.requireTransaction(tenantId, transactionId);
	}

	listTransactions(
		tenantId: string,
		query: ListTransactionsQuery = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CommerceTransaction> {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let type: TransactionType | undefined;
		let method: TransactionMethod | undefined;
		let status: TransactionStatus | undefined;
		if (query.type !== undefined) {
			v.check(() => {
				type = assertEnum(query.type, "type", TRANSACTION_TYPES);
			});
		}
		if (query.method !== undefined) {
			v.check(() => {
				method = assertEnum(
					query.method,
					"method",
					TRANSACTION_METHODS,
				);
			});
		}
		if (query.status !== undefined) {
			v.check(() => {
				status = assertEnum(
					query.status,
					"status",
					TRANSACTION_STATUSES,
				);
			});
		}
		v.throwIfInvalid();
		const matched = this.store
			.listByTenant(tenant)
			.filter((row) => !query.orderId || row.orderId === query.orderId)
			.filter((row) => !type || row.type === type)
			.filter((row) => !method || row.method === method)
			.filter((row) => !status || row.status === status)
			.filter(
				(row) =>
					query.reconciled === undefined ||
					row.reconciled === query.reconciled,
			)
			.filter((row) =>
				matchesSearch(
					query.search?.slice(0, 100),
					row.orderCode,
					row.provider,
					row.providerRef,
					row.note,
				),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const page = parsePageQuery(pageInput ?? {});
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			matched.slice(start, start + page.pageSize),
			matched.length,
			page,
		);
	}

	listByOrder(tenantId: string, orderId: string): CommerceTransaction[] {
		// 404 when the order belongs to another tenant.
		this.deps.orders.getOrder(tenantKey(tenantId), orderId);
		return this.store
			.listByOrder(tenantKey(tenantId), orderId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	dashboard(tenantId: string): TransactionDashboard {
		const rows = this.store.listByTenant(tenantKey(tenantId));
		const byMethod = Object.fromEntries(
			TRANSACTION_METHODS.map((method) => [
				method,
				{ count: 0, collectedVnd: 0, refundedVnd: 0 },
			]),
		) as TransactionDashboard["byMethod"];
		const byStatus = Object.fromEntries(
			TRANSACTION_STATUSES.map((status) => [status, 0]),
		) as Record<TransactionStatus, number>;
		const byType = Object.fromEntries(
			TRANSACTION_TYPES.map((type) => [type, 0]),
		) as Record<TransactionType, number>;
		let collectedVnd = 0;
		let refundedVnd = 0;
		for (const row of rows) {
			byStatus[row.status] += 1;
			byType[row.type] += 1;
			byMethod[row.method].count += 1;
			if (row.status !== "succeeded") continue;
			if (row.type === "charge" || row.type === "cod-collection") {
				collectedVnd += row.amountVnd;
				byMethod[row.method].collectedVnd += row.amountVnd;
			}
			if (row.type === "refund") {
				refundedVnd += row.amountVnd;
				byMethod[row.method].refundedVnd += row.amountVnd;
			}
		}
		return {
			totalTransactions: rows.length,
			collectedVnd,
			refundedVnd,
			netVnd: collectedVnd - refundedVnd,
			pendingCount: byStatus.pending,
			failedCount: byStatus.failed,
			unreconciledCount: rows.filter(
				(row) => row.status === "succeeded" && !row.reconciled,
			).length,
			byMethod,
			byStatus,
			byType,
		};
	}
}
