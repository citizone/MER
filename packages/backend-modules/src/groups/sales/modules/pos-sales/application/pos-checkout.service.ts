import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	traceStep,
	applyRate,
	divideTo,
	percentOf,
} from "@mer/backend-platform";
import type { AuditStore, TraceStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
	PosOrderCompletedPayload,
	PosOrderReturnedPayload,
} from "@mer/backend-platform/src/events/event-registry";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import { ManageProducts } from "../../../../ecommerce/modules/catalog/public";
import { CustomerCrmService } from "../../customer-crm/public";
import { PerformanceService } from "../../../../people/modules/performance/public";
import {
	AccountingService,
	periodOf,
} from "../../../../finance/modules/accounting/public";
import { FinanceReceivablesService } from "../../../../finance/modules/finance-receivables/public";
import { SupportWarrantyService } from "../../../../operations/modules/support-warranty/public";
import type {
	OrderLineInput,
	PaymentMethod,
	PaymentTender,
	PosBuildOrder,
	PosOrder,
	PosReturn,
} from "../domain/order";
import {
	computeOrderTotals,
	PosSalesService,
	validatePaymentTenders,
} from "./pos-sales.service";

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
	/**
	 * GAP-18 (Phase-2 Batch 9): when wired, agency-collection order
	 * lines are handed to finance-receivables, which books the
	 * partner payable + commission and settles periodically.
	 */
	finance?: FinanceReceivablesService;
	/**
	 * GAP-16 (Phase-2 Batch 9): when wired, completing a build order
	 * registers the assembled unit's serial plus one serial per
	 * component (per-component warranty terms) in support-warranty.
	 */
	warranty?: SupportWarrantyService;
	/**
	 * PIM-02 (Phase-2 Batch 11): when wired, a checkout line whose
	 * SKU is a catalog combo product is sold as the combo — the
	 * combo's own price, a component snapshot on the order line, and
	 * stock issued against the components instead of the combo SKU.
	 */
	catalog?: ManageProducts;
}

export interface CheckoutInput {
	shiftId: string;
	warehouseId: string;
	/** Omit for an anonymous walk-in sale. */
	customerId?: string;
	lines: OrderLineInput[];
	paymentMethod: PaymentMethod;
	/** POS-UP26: split tenders; sum must equal the order total. */
	payments?: PaymentTender[];
	/** POS-UP26: offline client idempotency key; replay returns the original order. */
	clientOrderId?: string;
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
	): Promise<{
		order: PosOrder;
		journalEntryId?: string;
		/** POS-UP26: true when clientOrderId replayed an earlier checkout. */
		duplicated?: boolean;
	}> {
		const { pos, inventory, crm, accounting, outbox, audit } = this.deps;
		// POS-UP26: offline replay dedupe happens before any validation
		// or write — the original order is returned as-is, stock is not
		// deducted again and no second journal/loyalty record is made.
		if (input.clientOrderId !== undefined) {
			const clientOrderId = assertNonEmptyString(
				input.clientOrderId,
				"clientOrderId",
			);
			const existing = pos.findOrderByClientOrderId(
				tenantId,
				clientOrderId,
			);
			if (existing) {
				// Same key, different basket is a client bug (or a
				// collision), not a replay: refuse instead of silently
				// returning an order for goods the caller did not ask
				// for. Combo lines store the catalog price, so price is
				// only compared when the caller sent one and it differs
				// from every stored line for that SKU.
				const aggregate = (
					lines: { sku: string; quantity: number }[],
				) => {
					const map = new Map<string, number>();
					for (const line of lines ?? [])
						map.set(
							line.sku,
							(map.get(line.sku) ?? 0) + line.quantity,
						);
					return map;
				};
				const wanted = aggregate(input.lines ?? []);
				const stored = aggregate(existing.lines);
				const sameBasket =
					wanted.size === stored.size &&
					[...wanted.entries()].every(
						([sku, quantity]) => stored.get(sku) === quantity,
					);
				const priceMismatch = (input.lines ?? []).some(
					(line) =>
						line.unitPrice !== undefined &&
						!existing.lines.some(
							(entry) =>
								entry.sku === line.sku &&
								(entry.unitPrice === line.unitPrice ||
									entry.comboComponents !== undefined),
						),
				);
				if (
					!sameBasket ||
					priceMismatch ||
					(input.warehouseId !== undefined &&
						input.warehouseId !== existing.warehouseId) ||
					(input.shiftId !== undefined &&
						input.shiftId !== existing.shiftId) ||
					(input.customerId !== undefined &&
						input.customerId !== existing.customerId)
				) {
					throw new ApiError(
						"IDEMPOTENCY_CONFLICT",
						"clientOrderId was already used with a different payload",
						409,
						{ clientOrderId, orderId: existing.id },
					);
				}
				return {
					order: existing,
					journalEntryId: this.journalByOrder.get(existing.id),
					duplicated: true,
				};
			}
		}
		if (
			input.paymentMethod !== "cash" &&
			input.paymentMethod !== "bank-transfer" &&
			input.paymentMethod !== "card"
		) {
			throw new ApiError(
				"INVALID_PAYMENT_METHOD",
				"paymentMethod must be one of cash, bank-transfer, card",
				400,
			);
		}
		validatePaymentTenders(input.payments);
		const correlationId = input.correlationId ?? createCorrelationId();
		const vatRate = input.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);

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
		// PIM-02: combo lines are expanded against the catalog
		// definition before totals: the line keeps the combo SKU and
		// takes the combo's own price, and it carries the component
		// snapshot every later stock movement (issue now, return
		// later) is derived from. A combo outside its effective
		// window cannot be sold as a combo at all.
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_ORDER",
				"An order needs at least one line",
				400,
			);
		}
		const expandedLines: OrderLineInput[] = [];
		for (const line of input.lines) {
			if (
				!line ||
				typeof line !== "object" ||
				typeof line.sku !== "string"
			) {
				throw new ApiError(
					"INVALID_LINE",
					"Each order line needs a sku",
					400,
				);
			}
			const combo =
				this.deps.catalog &&
				(line.lineType === undefined || line.lineType === "goods")
					? await this.deps.catalog.resolveComboBySku(
							tenantId,
							line.sku,
						)
					: undefined;
			if (!combo) {
				expandedLines.push(line);
				continue;
			}
			if (!combo.active) {
				throw new ApiError(
					"COMBO_NOT_ACTIVE",
					`Combo ${combo.product.sku} is outside its effective window`,
					409,
					{ sku: combo.product.sku },
				);
			}
			expandedLines.push({
				...line,
				name: line.name ?? combo.product.name,
				unitPrice: combo.comboSpec.price,
				comboComponents: combo.comboSpec.components.map(
					(component) => ({
						sku: component.sku,
						quantity: component.quantity,
					}),
				),
				comboVersion: combo.comboSpec.version,
			});
		}
		const totals = computeOrderTotals(expandedLines, vatRate);
		// GAP-18: agency-collection lines carry third-party money. They
		// are validated up front (partner + bill reference + the finance
		// module wired) and, like digital-service lines, never touch
		// stock — only goods lines reserve/issue inventory.
		for (const line of totals.lines) {
			if (line.lineType === "agency-collection") {
				if (!this.deps.finance) {
					throw new ApiError(
						"AGENCY_FINANCE_UNAVAILABLE",
						"Agency collection requires the finance-receivables module",
						503,
					);
				}
				if (!line.agencyPartnerId || !line.externalReference) {
					throw new ApiError(
						"AGENCY_LINE_INCOMPLETE",
						"An agency-collection line needs agencyPartnerId and externalReference",
						400,
						{ sku: line.sku },
					);
				}
			}
		}
		const required = new Map<string, number>();
		for (const line of totals.lines) {
			if (line.lineType !== undefined && line.lineType !== "goods")
				continue;
			// PIM-02: a combo line reserves its components, never the
			// combo SKU itself (the combo holds no stock of its own).
			if (line.comboComponents) {
				for (const component of line.comboComponents) {
					required.set(
						component.sku,
						(required.get(component.sku) ?? 0) +
							component.quantity * line.quantity,
					);
				}
				continue;
			}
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
				tierDiscount = percentOf(totals.subtotal, percent);
				tierApplied = benefits.effectiveTier;
			}
		}

		// POS-UP26: exact tender check before stock moves whenever the
		// total is already knowable (no points spend in play); with
		// points, recordCompletedOrder re-checks against the final total.
		if (input.payments !== undefined && input.pointsToSpend === undefined) {
			const expectedSubtotal = totals.subtotal - tierDiscount;
			validatePaymentTenders(
				input.payments,
				expectedSubtotal + applyRate(expectedSubtotal, vatRate),
			);
		}

		const orderId = randomUUID();
		const deducted: { sku: string; quantity: number }[] = [];
		try {
			// 2) Deduct stock line by line (pre-checked above, so this cannot
			//    partially fail on availability).
			await this.step(tenantId, correlationId, "inventory.issue", () => {
				for (const line of totals.lines) {
					if (
						line.lineType !== undefined &&
						line.lineType !== "goods"
					)
						continue;
					// PIM-02: combo lines issue every component; the
					// deducted list (compensation + audit below) is
					// per component SKU, exactly what moved.
					const issues = line.comboComponents
						? line.comboComponents.map((component) => ({
								sku: component.sku,
								quantity: component.quantity * line.quantity,
							}))
						: [{ sku: line.sku, quantity: line.quantity }];
					for (const issue of issues) {
						inventory.issueStock(tenantId, {
							warehouseId: input.warehouseId,
							sku: issue.sku,
							quantity: issue.quantity,
							referenceType: "pos-order",
							referenceId: orderId,
							actorId: input.actorId,
							correlationId,
							emitSideEffects: false,
						});
						deducted.push(issue);
					}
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
						payments: input.payments,
						clientOrderId: input.clientOrderId,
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
					before: {
						warehouseId: input.warehouseId,
						sku: line.sku,
						onHand: balance.onHand + line.quantity,
						reserved: balance.reserved,
						available: balance.available + line.quantity,
					},
					after: {
						warehouseId: input.warehouseId,
						sku: line.sku,
						movementType: "issue",
						quantityDelta: -line.quantity,
						onHand: balance.onHand,
						reserved: balance.reserved,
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

			// 4b) GAP-18: hand each agency-collection line to
			//     finance-receivables, which books the partner payable
			//     and the commission revenue and holds the collection
			//     for the next settlement run. Idempotent per
			//     (partner, bill reference), so a replayed checkout
			//     never collects twice. The collection amount is the
			//     line total (the bill amount the customer paid).
			const agencyLines = totals.lines.filter(
				(line) => line.lineType === "agency-collection",
			);
			if (agencyLines.length > 0 && this.deps.finance) {
				const finance = this.deps.finance;
				await this.step(
					tenantId,
					correlationId,
					"finance.agency-collection",
					async () => {
						for (const line of agencyLines) {
							await finance.recordAgencyCollection(
								tenantId,
								{
									partnerId: line.agencyPartnerId!,
									externalReference: line.externalReference!,
									amount: line.lineTotal,
									// Finance books collections to cash (111)
									// or bank (112); a card payment settles
									// through the bank account.
									method:
										input.paymentMethod === "cash"
											? "cash"
											: "bank-transfer",
									posOrderId: orderId,
								},
								{ actorId: input.actorId, correlationId },
							);
						}
					},
				);
			}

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

	/**
	 * GAP-16: completes a reserved build order. The component
	 * reservations become issues, the sale is recorded as one POS
	 * order (a single build line at the build price, so the standard
	 * order-completed handlers post the revenue journal and the CRM
	 * purchase), and — when support-warranty is wired — the assembled
	 * unit's serial plus one serial per component are registered with
	 * the components' own warranty terms, linked under the unit.
	 */
	async completeBuildOrder(
		tenantId: string,
		input: {
			buildOrderId: string;
			shiftId: string;
			paymentMethod: PaymentMethod;
			vatRate?: number;
			actorId: string;
			correlationId?: string;
			/** Serial of the assembled unit; generated when omitted. */
			unitSerial?: string;
			/** Real component serials by slot key; generated when omitted. */
			componentSerials?: Record<string, string>;
		},
	): Promise<{
		buildOrder: PosBuildOrder;
		order: PosOrder;
		journalEntryId?: string;
	}> {
		const { pos, inventory, crm, accounting, outbox, audit } = this.deps;
		const correlationId = input.correlationId ?? createCorrelationId();
		const vatRate = input.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
		const buildOrder = pos.getBuildOrder(tenantId, input.buildOrderId);
		if (buildOrder.status !== "reserved") {
			throw new ApiError(
				"BUILD_ORDER_NOT_RESERVED",
				`Build order is ${buildOrder.status} and cannot be completed`,
				409,
			);
		}
		const shift = pos.getShift(tenantId, input.shiftId);
		if (shift.status !== "open") {
			throw new ApiError("SHIFT_NOT_OPEN", "Shift is not open", 409, {
				shiftId: shift.id,
			});
		}
		const customer = buildOrder.customerId
			? crm.resolveCustomer(tenantId, buildOrder.customerId)
			: crm.getOrCreateWalkIn(tenantId);
		if (accounting.isPeriodLocked(tenantId, periodOf(Date.now()))) {
			throw new ApiError(
				"PERIOD_LOCKED",
				"The current accounting period is locked",
				409,
			);
		}
		const orderId = randomUUID();
		const issued: { sku: string; quantity: number }[] = [];
		try {
			// Convert each reservation into an issue: release first so
			// the reserved quantity returns to available, then issue
			// deducts on-hand (net effect: onHand −q, reserved −q).
			await this.step(tenantId, correlationId, "inventory.issue", () => {
				for (const component of buildOrder.components) {
					inventory.releaseStock(tenantId, {
						warehouseId: buildOrder.warehouseId,
						sku: component.sku,
						quantity: component.quantity,
						referenceType: "pos-build-order",
						referenceId: buildOrder.id,
						actorId: input.actorId,
						correlationId,
						emitSideEffects: false,
					});
					inventory.issueStock(tenantId, {
						warehouseId: buildOrder.warehouseId,
						sku: component.sku,
						quantity: component.quantity,
						referenceType: "pos-order",
						referenceId: orderId,
						actorId: input.actorId,
						correlationId,
						emitSideEffects: false,
					});
					issued.push({
						sku: component.sku,
						quantity: component.quantity,
					});
				}
			});

			const order = await this.step(
				tenantId,
				correlationId,
				"pos.order-record",
				() =>
					pos.recordCompletedOrder(tenantId, {
						id: orderId,
						shiftId: shift.id,
						customerId: customer.id,
						warehouseId: buildOrder.warehouseId,
						lines: [
							{
								sku: buildOrder.buildProductSku,
								name: buildOrder.buildProductName,
								quantity: buildOrder.quantity,
								unitPrice:
									buildOrder.totalPrice / buildOrder.quantity,
							},
						],
						vatRate,
						paymentMethod: input.paymentMethod,
						correlationId,
						createdBy: input.actorId,
					}),
			);

			// Per-component warranties (GAP-16): the assembled unit is
			// registered first, then every component under it with the
			// component's own catalog warranty term.
			let unitSerial: string | undefined;
			if (this.deps.warranty) {
				unitSerial =
					input.unitSerial ??
					`BLD-${buildOrder.id.slice(0, 8).toUpperCase()}`;
				const warranty = this.deps.warranty;
				await this.step(
					tenantId,
					correlationId,
					"warranty.register-build",
					() =>
						warranty.registerSerialsFromSale(tenantId, {
							sourceType: "pos-order",
							sourceId: orderId,
							customerId: customer.isWalkIn
								? undefined
								: customer.id,
							lines: [
								{
									serial: unitSerial!,
									sku: buildOrder.buildProductSku,
								},
								...buildOrder.components.map((component) => ({
									serial:
										input.componentSerials?.[
											component.slotKey
										] ??
										`${unitSerial}-${component.slotKey.toUpperCase()}`,
									sku: component.sku,
									warrantyMonths: component.warrantyMonths,
									parentSerial: unitSerial,
								})),
							],
						}),
				);
			}

			const completed = pos.markBuildOrderCompleted(
				tenantId,
				buildOrder.id,
				{ orderId, unitSerial },
			);
			audit.append({
				tenantId: order.tenantId,
				actorId: input.actorId,
				action: "pos.build-order-completed",
				objectType: "pos-build-order",
				objectId: buildOrder.id,
				correlationId,
				after: { orderId, total: order.total, unitSerial },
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
					buildOrderId: buildOrder.id,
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
				warehouseId: buildOrder.warehouseId,
				subtotal: order.subtotal,
				discountTotal: order.discountTotal,
				vatRate: order.vatRate,
				vatAmount: order.vatAmount,
				total: order.total,
				paymentMethod: input.paymentMethod,
				lineCount: order.lines.length,
			};
			outbox.append({
				type: "pos.order-completed",
				tenantId: order.tenantId,
				correlationId,
				actorId: input.actorId,
				payload: completedPayload,
			});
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
			return {
				buildOrder: completed,
				order,
				journalEntryId: this.journalByOrder.get(orderId),
			};
		} catch (error) {
			for (const line of issued) {
				try {
					inventory.returnStock(tenantId, {
						warehouseId: buildOrder.warehouseId,
						sku: line.sku,
						quantity: line.quantity,
						referenceType: "pos-build-compensation",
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
		// Aggregate duplicate SKUs in the request and on the order, and
		// count exchanged units as taken (the exchange flow already
		// counts returns): per-line checks let 2+2 return against 2
		// sold, and a return after an exchange refunded the same unit
		// twice while inflating stock.
		const aggregated = new Map<string, number>();
		for (const line of input.lines) {
			if (
				!line ||
				!Number.isInteger(line.quantity) ||
				line.quantity <= 0
			) {
				throw new ApiError(
					"INVALID_QUANTITY",
					"quantity must be a positive integer",
					400,
				);
			}
			aggregated.set(
				line.sku,
				(aggregated.get(line.sku) ?? 0) + line.quantity,
			);
		}
		const returnLines = [...aggregated.entries()].map(
			([sku, quantity]) => ({ sku, quantity }),
		);
		const alreadyReturned = pos.returnedQuantities(tenantId, order.id);
		const alreadyExchanged = pos.exchangedQuantities(tenantId, order.id);
		let refundSubtotal = 0;
		for (const line of returnLines) {
			const matching = order.lines.filter(
				(entry) => entry.sku === line.sku,
			);
			if (matching.length === 0) {
				throw new ApiError(
					"RETURN_LINE_NOT_IN_ORDER",
					`SKU was not part of the order: ${line.sku}`,
					400,
				);
			}
			const sold = matching.reduce(
				(sum, entry) => sum + entry.quantity,
				0,
			);
			const soldTotal = matching.reduce(
				(sum, entry) => sum + entry.lineTotal,
				0,
			);
			const taken =
				(alreadyReturned.get(line.sku) ?? 0) +
				(alreadyExchanged.get(line.sku) ?? 0);
			if (taken + line.quantity > sold) {
				throw new ApiError(
					"RETURN_QUANTITY_EXCEEDED",
					"Returned quantity exceeds the sold quantity",
					409,
					{
						sku: line.sku,
						sold,
						alreadyReturned: taken,
						requested: line.quantity,
					},
				);
			}
			refundSubtotal += divideTo(soldTotal * line.quantity, sold);
		}
		if (accounting.isPeriodLocked(tenantId, periodOf(Date.now()))) {
			throw new ApiError(
				"PERIOD_LOCKED",
				"The current accounting period is locked",
				409,
			);
		}
		const vatRefund = applyRate(refundSubtotal, order.vatRate);
		const returnId = randomUUID();

		for (const line of returnLines) {
			// PIM-02: returning a combo restores its components by
			// the sale-time snapshot — exactly the quantities the
			// sale issued, never the combo SKU itself.
			const orderLine = order.lines.find(
				(entry) => entry.sku === line.sku,
			);
			const restores = orderLine?.comboComponents
				? orderLine.comboComponents.map((component) => ({
						sku: component.sku,
						quantity: component.quantity * line.quantity,
					}))
				: [{ sku: line.sku, quantity: line.quantity }];
			for (const restore of restores) {
				const balanceBefore = inventory.getBalance(
					tenantId,
					order.warehouseId,
					restore.sku,
				);
				inventory.returnStock(tenantId, {
					warehouseId: order.warehouseId,
					sku: restore.sku,
					quantity: restore.quantity,
					referenceType: "pos-return",
					referenceId: returnId,
					reason,
					actorId: input.actorId,
					correlationId,
					emitSideEffects: false,
				});
				const balanceAfter = inventory.getBalance(
					tenantId,
					order.warehouseId,
					restore.sku,
				);
				audit.append({
					tenantId: order.tenantId,
					actorId: input.actorId,
					action: "inventory.stock-adjusted",
					objectType: "stock-movement",
					objectId: returnId,
					correlationId,
					before: {
						warehouseId: order.warehouseId,
						sku: restore.sku,
						onHand: balanceBefore.onHand,
						reserved: balanceBefore.reserved,
						available: balanceBefore.available,
					},
					after: {
						warehouseId: order.warehouseId,
						sku: restore.sku,
						movementType: "return",
						quantityDelta: restore.quantity,
						onHand: balanceAfter.onHand,
						reserved: balanceAfter.reserved,
						available: balanceAfter.available,
					},
				});
			}
		}
		const record = pos.recordReturn(tenantId, {
			id: returnId,
			orderId: order.id,
			lines: returnLines,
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
			// DEPLOY-FIX-2212: a later handler failing marks the whole
			// record failed; retry must not post a second journal or
			// append a second journal-posted event (retry storm).
			if (this.journalByOrder.has(payload.orderId)) return;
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
				eventId: `pos-order:${payload.orderId}:journal-posted`,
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
			if (this.journalByReturn.has(payload.returnId)) return;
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
				eventId: `pos-return:${payload.returnId}:journal-posted`,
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
