/**
 * Commerce Transactions domain (Botble-style payment ledger): every
 * money movement against an order is one ledger row — charge, refund,
 * void, COD collection or manual adjustment — linked to the payment
 * provider that moved it (payment-gateways / wallet / bank-qr) by
 * provider + providerRef instead of duplicating gateway logic.
 * Money is integer VND.
 */

export const TRANSACTION_TYPES = [
	"charge",
	"refund",
	"void",
	"cod-collection",
	"adjustment",
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_STATUSES = ["pending", "succeeded", "failed"] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const TRANSACTION_METHODS = [
	"cod",
	"bank-qr",
	"wallet",
	"gateway",
	"card",
	"bank-transfer",
	"cash",
] as const;
export type TransactionMethod = (typeof TRANSACTION_METHODS)[number];

export interface CommerceTransaction {
	id: string;
	tenantId: string;
	orderId: string;
	/** Denormalized order code for admin lists/search. */
	orderCode: string;
	type: TransactionType;
	method: TransactionMethod;
	/** Integer VND, always positive; direction comes from `type`. */
	amountVnd: number;
	status: TransactionStatus;
	/** Provider key, e.g. vnpay, momo, zalopay, sepay, payos, manual. */
	provider?: string;
	/** Provider-side reference (gateway txn id / bank transfer ref). */
	providerRef?: string;
	note?: string;
	reconciled: boolean;
	reconciledAt?: number;
	reconcileNote?: string;
	/** Idempotency guard for provider callbacks / retries. */
	idempotencyKey?: string;
	createdAt: number;
	updatedAt: number;
}

export interface TransactionDashboard {
	totalTransactions: number;
	/** Succeeded charges + COD collections (integer VND). */
	collectedVnd: number;
	/** Succeeded refunds (integer VND). */
	refundedVnd: number;
	/** collected - refunded (integer VND). */
	netVnd: number;
	pendingCount: number;
	failedCount: number;
	unreconciledCount: number;
	byMethod: Record<
		TransactionMethod,
		{ count: number; collectedVnd: number; refundedVnd: number }
	>;
	byStatus: Record<TransactionStatus, number>;
	byType: Record<TransactionType, number>;
}
