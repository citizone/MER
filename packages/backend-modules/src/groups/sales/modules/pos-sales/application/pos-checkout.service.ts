import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	traceStep,
} from "@mer/backend-platform";
import type { AuditStore, TraceStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
	PosOrderCompletedPayload,
	PosOrderReturnedPayload,
} from "@mer/backend-platform/src/events/event-registry";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import { CustomerCrmService } from "../../customer-crm/public";
import { PerformanceService } from "../../../../people/modules/performance/public";
import {
	AccountingService,
	periodOf,
} from "../../../../finance/modules/accounting/public";
import type {
	OrderLineInput,
	PaymentMethod,
	PosOrder,
	PosReturn,
} from "../domain/order";
import { computeOrderTotals, PosSalesService } from "./pos-sales.service";

export interface PosCheckoutDeps {
	pos: PosSalesService;
	inventory: CatalogInventoryService;
	crm: CustomerCrmService;
	accounting: AccountingService;
	outbox: OutboxStore;
	audit: AuditStore;
	traces?: TraceStore;
	/**
	 * Phase-2 (Batch 1): when wired, a completed order carrying a
	 * salespersonId accrues its sales commission in the performance
	 * module through the pos.order-completed handler below.
	 */
	performance?: PerformanceService;
}

export interface CheckoutInput {
	shiftId: string;
	warehouseId: string;
	/** Omit for an anonymous walk-in sale. */
	customerId?: string;
	lines: OrderLineInput[];
	paymentMethod: PaymentMethod;
	/** Defaults to 0.1 (10% VAT). */
	vatRate?: number;
	actorId: string;
	correlationId?: string;
	/** GAP-19: HRM employee who made the sale (commission + KPI). */
	salespersonId?: string;
	/**
	 * Phase-2: finance-receivables installment contract this sale is
	 * settled under. Stored on the order and carried by the
	 * order-completed event as an ID reference only.
	 */
	installmentContractId?: string;
	/**
	 * Loyalty points the customer spends at this checkout (CRM points
	 * ledger, GAP-06). Their VND value becomes an order-level discount.
	 * Requires an identified customer.
	 */
	pointsToSpend?: number;
	/**
	 * Apply the customer's CRM tier benefit (GAP-05 effective-tier
	 * category discount, 'default' category) as an order-level discount.
	 */
	applyTierBenefits?: boolean;
}

export interface ReturnInput {
	orderId: string;
	lines: { sku: string; quantity: number }[];
	reason: string;
	actorId: string;
	correlationId?: string;
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * Cross-module checkout orchestration (batch-1 integration core).
 *
 * One sale touches four modules under a single correlation id:
 *   POS records the order -> inventory deducts stock (all-or-nothing)
 *   -> outbox events -> accounting posts revenue + VAT -> CRM adds
 *   loyalty points and purchase history.
 * Every step also writes to the shared AuditStore, so the audit trail
 * shows the whole transaction across all four modules.
 *
 * The orchestrator owns audit + event emission for the flow: the
 * partner services are called with emitSideEffects=false so nothing is
 * ever recorded twice.
 */
export class PosCheckoutService {
	private readonly journalByOrder = new Map<string, string>();
	private readonly journalByReturn = new Map<string, string>();

	constructor(private readonly deps: PosCheckoutDeps) {
		this.registerHandlers();
	}

	async checkout(
		tenantId: string,
		input: CheckoutInput,
	): Promise<{ order: PosOrder; journalEntryId?: string }> {
		const { pos, inventory, crm, accounting, outbox, audit } = this.deps;
		const correlationId = input.correlationId ?? createCorrelationId();
		const vatRate = input.vatRate ?? 0.1;

		// 1) Validate everything before any write: shift, customer, totals,
		//    stock for the whole basket, and an open accounting period.
		const shift = pos.getShift(tenantId, input.shiftId);
		if (shift.status !== "open") {
			throw new ApiError("SHIFT_NOT_OPEN", "Shift is not open", 409, {
				shiftId: shift.id,
			});
		}
		const customer = input.customerId
			? crm.resolveCustomer(tenantId, input.customerId)
			: crm.getOrCreateWalkIn(tenantId);
		const totals = computeOrderTotals(input.lines, vatRate);
		const required = new Map<string, number>();
		for (const line of totals.lines) {
			required.set(
				line.sku,
				(required.get(line.sku) ?? 0) + line.quantity,
			);
		}
		for (const [sku, quantity] of required) {
			const balance = inventory.getBalance(
				tenantId,
				input.warehouseId,
				sku,
			);
			if (balance.available < quantity) {
				throw new ApiError(
					"INSUFFICIENT_STOCK",
					`Not enough available stock for SKU ${sku}`,
					409,
					{
						sku,
						available: balance.available,
						requested: quantity,
					},
				);
			}
		}
		if (accounting.isPeriodLocked(tenantId, periodOf(Date.now()))) {
			throw new ApiError(
				"PERIOD_LOCKED",
				"The current accounting period is locked",
				409,
			);
		}
		// Loyalty inputs are validated before any write, like everything
		// else in this step: spending points needs an identified customer,
		// and the tier benefit is priced off the CRM benefit view (the
		// 'default' category rate) so POS never keeps its own tier table.
		if (
			input.pointsToSpend !== undefined &&
			(!Number.isInteger(input.pointsToSpend) || input.pointsToSpend <= 0)
		) {
			throw new ApiError(
				"INVALID_POINTS",
				"pointsToSpend must be a positive integer",
				400,
			);
		}
		if (input.pointsToSpend !== undefined && customer.isWalkIn) {
			throw new ApiError(
				"POINTS_REQUIRE_CUSTOMER",
				"Spending loyalty points requires an identified customer",
				400,
			);
		}
		let tierDiscount = 0;
		let tierApplied: string | undefined;
		if (input.applyTierBenefits && !customer.isWalkIn) {
			const benefits = crm.getCustomerBenefits(tenantId, customer.id);
			const percent =
				benefits.discountPercent ??
				benefits.discountPercentByCategory["default"] ??
				0;
			if (percent > 0) {
				tierDiscount = Math.round((totals.subtotal * percent) / 100);
				tierApplied = benefits.effectiveTier;
			}
		}

		const orderId = randomUUID();
		const deducted: { sku: string; quantity: number }[] = [];
		try {
			// 2) Deduct stock line by line (pre-checked above, so this cannot
			//    partially fail on availability).
			await this.step(tenantId, correlationId, "inventory.issue", () => {
				for (const line of totals.lines) {
					inventory.issueStock(tenantId, {
						warehouseId: input.warehouseId,
						sku: line.sku,
						quantity: line.quantity,
						referenceType: "pos-order",
						referenceId: orderId,
						actorId: input.actorId,
						correlationId,
						emitSideEffects: false,
					});
					deducted.push({ sku: line.sku, quantity: line.quantity });
				}
			});

			// 2b) Spend the customer's loyalty points. The CRM ledger is
			//     idempotent by (spend, order id), so a replayed checkout
			//     never spends twice; if the spend throws, the catch below
			//     still compensates the stock deducted in step 2.
			let pointsDiscount = 0;
			if (input.pointsToSpend !== undefined) {
				const spend = await this.step(
					tenantId,
					correlationId,
					"crm.points-spend",
					() =>
						crm.recordPointsSpend(
							tenantId,
							{
								customerId: customer.id,
								points: input.pointsToSpend!,
								reference: orderId,
							},
							{
								actorId: input.actorId,
								correlationId,
								emitSideEffects: false,
							},
						),
				);
				pointsDiscount = Math.min(
					spend.vndValue,
					totals.subtotal - tierDiscount,
				);
				audit.append({
					tenantId: customer.tenantId,
					actorId: input.actorId,
					action: "crm.points-spent",
					objectType: "customer",
					objectId: customer.id,
					correlationId,
					metadata: {
						orderId,
						points: input.pointsToSpend,
						vndValue: spend.vndValue,
						pointsDiscount,
					},
				});
			}

			// 3) Record the order and the payment.
			const order = await this.step(
				tenantId,
				correlationId,
				"pos.order-record",
				() =>
					pos.recordCompletedOrder(tenantId, {
						id: orderId,
						shiftId: shift.id,
						customerId: customer.id,
						warehouseId: input.warehouseId,
						lines: totals.lines,
						vatRate,
						paymentMethod: input.paymentMethod,
						correlationId,
						createdBy: input.actorId,
						salespersonId: input.salespersonId,
						installmentContractId: input.installmentContractId,
						pointsSpent: input.pointsToSpend,
						pointsDiscount:
							input.pointsToSpend === undefined
								? undefined
								: pointsDiscount,
						tierDiscount:
							tierDiscount > 0 ? tierDiscount : undefined,
						tierApplied,
					}),
			);

			// 4) Audit + domain events for the POS and inventory steps.
			for (const line of deducted) {
				const balance = inventory.getBalance(
					tenantId,
					input.warehouseId,
					line.sku,
				);
				audit.append({
					tenantId: order.tenantId,
					actorId: input.actorId,
					action: "inventory.stock-adjusted",
					objectType: "stock-movement",
					objectId: orderId,
					correlationId,
					after: {
						warehouseId: input.warehouseId,
						sku: line.sku,
						movementType: "issue",
						quantityDelta: -line.quantity,
						available: balance.available,
					},
				});
				outbox.append({
					type: "inventory.stock-adjusted",
					tenantId: order.tenantId,
					correlationId,
					actorId: input.actorId,
					payload: {
						movementId: orderId,
						warehouseId: input.warehouseId,
						sku: line.sku,
						movementType: "issue",
						quantityDelta: -line.quantity,
						onHandAfter: balance.onHand,
						availableAfter: balance.available,
						referenceType: "pos-order",
						referenceId: orderId,
					},
				});
			}
			audit.append({
				tenantId: order.tenantId,
				actorId: input.actorId,
				action: "pos.payment-recorded",
				objectType: "pos-payment",
				objectId: orderId,
				correlationId,
				after: {
					paymentMethod: input.paymentMethod,
					amount: order.total,
				},
			});
			audit.append({
				tenantId: order.tenantId,
				actorId: input.actorId,
				action: "pos.order-completed",
				objectType: "pos-order",
				objectId: orderId,
				correlationId,
				after: {
					total: order.total,
					paymentMethod: input.paymentMethod,
					customerId: customer.id,
				},
			});
			outbox.append({
				type: "pos.payment-recorded",
				tenantId: order.tenantId,
				correlationId,
				actorId: input.actorId,
				payload: {
					orderId,
					paymentMethod: input.paymentMethod,
					amount: order.total,
				},
			});
			const completedPayload: PosOrderCompletedPayload = {
				orderId,
				shiftId: shift.id,
				customerId: customer.id,
				warehouseId: input.warehouseId,
				subtotal: order.subtotal,
				discountTotal: order.discountTotal,
				vatRate: order.vatRate,
				vatAmount: order.vatAmount,
				total: order.total,
				paymentMethod: input.paymentMethod,
				lineCount: order.lines.length,
				salespersonId: order.salespersonId,
				pointsSpent: order.pointsSpent,
				installmentContractId: order.installmentContractId,
			};
			outbox.append({
				type: "pos.order-completed",
				tenantId: order.tenantId,
				correlationId,
				actorId: input.actorId,
				payload: completedPayload,
			});

			// 5) Dispatch: accounting + CRM handlers (registered below) post
			//    the journal and the loyalty/purchase records.
			const result = await this.step(
				tenantId,
				correlationId,
				"outbox.dispatch",
				() => outbox.dispatchPending(),
			);
			if (result.failed > 0) {
				throw new ApiError(
					"INTEGRATION_DISPATCH_FAILED",
					"Some domain event handlers failed",
					502,
					result,
				);
			}
			return { order, journalEntryId: this.journalByOrder.get(orderId) };
		} catch (error) {
			// Compensate any stock already deducted so a failed checkout
			// never leaves phantom deductions behind.
			for (const line of deducted) {
				try {
					inventory.returnStock(tenantId, {
						warehouseId: input.warehouseId,
						sku: line.sku,
						quantity: line.quantity,
						referenceType: "pos-checkout-compensation",
						referenceId: orderId,
						actorId: input.actorId,
						correlationId,
						emitSideEffects: false,
					});
				} catch {
					// Best effort: the original error is the one that matters.
				}
			}
			throw error;
		}
	}

	async processReturn(
		tenantId: string,
		input: ReturnInput,
	): Promise<{ record: PosReturn; journalEntryId?: string }> {
		const { pos, inventory, accounting, outbox, audit } = this.deps;
		const correlationId = input.correlationId ?? createCorrelationId();
		const reason = assertNonEmptyString(input.reason, "reason");
		const order = pos.getOrder(tenantId, input.orderId);
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_RETURN",
				"A return needs at least one line",
				400,
			);
		}
		const alreadyReturned = pos.returnedQuantities(tenantId, order.id);
		let refundSubtotal = 0;
		for (const line of input.lines) {
			if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
				throw new ApiError(
					"INVALID_QUANTITY",
					"quantity must be a positive integer",
					400,
				);
			}
			const orderLine = order.lines.find(
				(entry) => entry.sku === line.sku,
			);
			if (!orderLine) {
				throw new ApiError(
					"RETURN_LINE_NOT_IN_ORDER",
					`SKU was not part of the order: ${line.sku}`,
					400,
				);
			}
			const returned = alreadyReturned.get(line.sku) ?? 0;
			if (returned + line.quantity > orderLine.quantity) {
				throw new ApiError(
					"RETURN_QUANTITY_EXCEEDED",
					"Returned quantity exceeds the sold quantity",
					409,
					{
						sku: line.sku,
						sold: orderLine.quantity,
						alreadyReturned: returned,
						requested: line.quantity,
					},
				);
			}
			refundSubtotal += Math.round(
				(orderLine.lineTotal * line.quantity) / orderLine.quantity,
			);
		}
		if (accounting.isPeriodLocked(tenantId, periodOf(Date.now()))) {
			throw new ApiError(
				"PERIOD_LOCKED",
				"The current accounting period is locked",
				409,
			);
		}
		const vatRefund = Math.round(refundSubtotal * order.vatRate);
		const returnId = randomUUID();

		for (const line of input.lines) {
			inventory.returnStock(tenantId, {
				warehouseId: order.warehouseId,
				sku: line.sku,
				quantity: line.quantity,
				referenceType: "pos-return",
				referenceId: returnId,
				reason,
				actorId: input.actorId,
				correlationId,
				emitSideEffects: false,
			});
			audit.append({
				tenantId: order.tenantId,
				actorId: input.actorId,
				action: "inventory.stock-adjusted",
				objectType: "stock-movement",
				objectId: returnId,
				correlationId,
				after: {
					warehouseId: order.warehouseId,
					sku: line.sku,
					movementType: "return",
					quantityDelta: line.quantity,
				},
			});
		}
		const record = pos.recordReturn(tenantId, {
			id: returnId,
			orderId: order.id,
			lines: input.lines,
			refundSubtotal,
			vatRefund,
			reason,
			correlationId,
			createdBy: input.actorId,
		});
		audit.append({
			tenantId: order.tenantId,
			actorId: input.actorId,
			action: "pos.order-returned",
			objectType: "pos-order",
			objectId: order.id,
			correlationId,
			after: { returnId, refundTotal: record.refundTotal, reason },
		});
		const payload: PosOrderReturnedPayload = {
			orderId: order.id,
			returnId,
			refundTotal: record.refundTotal,
			vatRefund,
			reason,
		};
		outbox.append({
			type: "pos.order-returned",
			tenantId: order.tenantId,
			correlationId,
			actorId: input.actorId,
			payload,
		});
		const result = await outbox.dispatchPending();
		if (result.failed > 0) {
			throw new ApiError(
				"INTEGRATION_DISPATCH_FAILED",
				"Some domain event handlers failed",
				502,
				result,
			);
		}
		return { record, journalEntryId: this.journalByReturn.get(returnId) };
	}

	// ── Event handlers: the actual cross-module wiring ─────────────────

	private registerHandlers(): void {
		const { outbox, accounting, crm, pos, audit } = this.deps;
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);

		outbox.subscribe("pos.order-completed", (envelope) => {
			const payload = envelope.payload as PosOrderCompletedPayload;
			if (payload.total <= 0) return;
			const entry = accounting.postSalesRevenue(
				envelope.tenantId,
				{
					orderId: payload.orderId,
					paymentMethod: payload.paymentMethod as
						"cash" | "bank-transfer" | "card",
					goodsAmount: payload.subtotal,
					vatAmount: payload.vatAmount,
				},
				{
					actorId: envelope.actorId,
					correlationId: envelope.correlationId,
					emitSideEffects: false,
				},
			);
			this.journalByOrder.set(payload.orderId, entry.id);
			audit.append({
				tenantId: envelope.tenantId,
				actorId: envelope.actorId ?? "system",
				action: "accounting.journal-posted",
				objectType: "journal-entry",
				objectId: entry.id,
				correlationId: envelope.correlationId,
				after: {
					period: entry.period,
					totalDebit: entry.totalDebit,
					totalCredit: entry.totalCredit,
					referenceType: "pos-order",
					referenceId: payload.orderId,
				},
			});
			outbox.append({
				type: "accounting.journal-posted",
				tenantId: envelope.tenantId,
				correlationId: envelope.correlationId,
				actorId: envelope.actorId,
				payload: {
					entryId: entry.id,
					period: entry.period,
					totalDebit: entry.totalDebit,
					totalCredit: entry.totalCredit,
					referenceType: "pos-order",
					referenceId: payload.orderId,
				},
			});
		});

		outbox.subscribe("pos.order-completed", (envelope) => {
			const payload = envelope.payload as PosOrderCompletedPayload;
			crm.recordPurchase(
				envelope.tenantId,
				{
					customerId: payload.customerId,
					orderId: payload.orderId,
					total: payload.total,
				},
				{
					actorId: envelope.actorId,
					correlationId: envelope.correlationId,
					emitSideEffects: false,
				},
			);
			audit.append({
				tenantId: envelope.tenantId,
				actorId: envelope.actorId ?? "system",
				action: "crm.purchase-recorded",
				objectType: "customer",
				objectId: payload.customerId,
				correlationId: envelope.correlationId,
				metadata: { orderId: payload.orderId, total: payload.total },
			});
		});

		// Phase-2 (Batch 1): the sales→payroll spine. An order carrying
		// a salespersonId accrues its commission in the performance
		// module (idempotent by order id there); payroll later pulls the
		// accrual into a run through the performance service.
		outbox.subscribe("pos.order-completed", (envelope) => {
			const performance = this.deps.performance;
			const payload = envelope.payload as PosOrderCompletedPayload;
			if (!performance || !payload.salespersonId) return;
			const accrual = performance.accrueCommissionForOrder(
				envelope.tenantId,
				{
					orderId: payload.orderId,
					salespersonId: payload.salespersonId,
					total: payload.total,
					occurredAt: envelope.occurredAt,
				},
				{
					actorId: envelope.actorId,
					correlationId: envelope.correlationId,
					emitSideEffects: false,
				},
			);
			if (accrual) {
				audit.append({
					tenantId: envelope.tenantId,
					actorId: envelope.actorId ?? "system",
					action: "performance.commission-accrued",
					objectType: "commission-accrual",
					objectId: accrual.id,
					correlationId: envelope.correlationId,
					after: {
						salespersonId: accrual.salespersonId,
						orderId: accrual.orderId,
						amount: accrual.amount,
						ruleId: accrual.ruleId,
					},
				});
			}
		});

		outbox.subscribe("pos.order-returned", (envelope) => {
			const payload = envelope.payload as PosOrderReturnedPayload;
			const order = pos.getOrder(envelope.tenantId, payload.orderId);
			const entry = accounting.postSalesReversal(
				envelope.tenantId,
				{
					returnId: payload.returnId,
					orderId: payload.orderId,
					paymentMethod: order.paymentMethod,
					goodsAmount: payload.refundTotal - payload.vatRefund,
					vatAmount: payload.vatRefund,
				},
				{
					actorId: envelope.actorId,
					correlationId: envelope.correlationId,
					emitSideEffects: false,
				},
			);
			this.journalByReturn.set(payload.returnId, entry.id);
			audit.append({
				tenantId: envelope.tenantId,
				actorId: envelope.actorId ?? "system",
				action: "accounting.journal-posted",
				objectType: "journal-entry",
				objectId: entry.id,
				correlationId: envelope.correlationId,
				after: {
					period: entry.period,
					totalDebit: entry.totalDebit,
					totalCredit: entry.totalCredit,
					referenceType: "pos-return",
					referenceId: payload.returnId,
				},
			});
			outbox.append({
				type: "accounting.journal-posted",
				tenantId: envelope.tenantId,
				correlationId: envelope.correlationId,
				actorId: envelope.actorId,
				payload: {
					entryId: entry.id,
					period: entry.period,
					totalDebit: entry.totalDebit,
					totalCredit: entry.totalCredit,
					referenceType: "pos-return",
					referenceId: payload.returnId,
				},
			});
		});

		outbox.subscribe("pos.order-returned", (envelope) => {
			const payload = envelope.payload as PosOrderReturnedPayload;
			const order = pos.getOrder(envelope.tenantId, payload.orderId);
			crm.recordReturn(
				envelope.tenantId,
				{
					customerId: order.customerId,
					returnId: payload.returnId,
					orderId: payload.orderId,
					refundTotal: payload.refundTotal,
				},
				{
					actorId: envelope.actorId,
					correlationId: envelope.correlationId,
					emitSideEffects: false,
				},
			);
			audit.append({
				tenantId: envelope.tenantId,
				actorId: envelope.actorId ?? "system",
				action: "crm.purchase-returned",
				objectType: "customer",
				objectId: order.customerId,
				correlationId: envelope.correlationId,
				metadata: {
					orderId: payload.orderId,
					returnId: payload.returnId,
					refundTotal: payload.refundTotal,
				},
			});
		});
	}

	/** Records an observability trace step when a TraceStore is wired. */
	private async step<T>(
		tenantId: string,
		correlationId: string,
		name: string,
		fn: () => Promise<T> | T,
	): Promise<T> {
		if (!this.deps.traces) return fn();
		return traceStep(
			this.deps.traces,
			tenantId,
			correlationId,
			name,
			"api",
			fn,
		);
	}
}
