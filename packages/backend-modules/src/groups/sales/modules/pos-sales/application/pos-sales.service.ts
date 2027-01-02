import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	matchesSearch as matchesNormalizedSearch,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SupportWarrantyService } from "../../../../operations/modules/support-warranty/public";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import { ManageProducts } from "../../../../ecommerce/modules/catalog/public";
import { HrmPayrollService } from "../../../../people/modules/hrm-payroll/public";
import type {
	BuildOrderStatus,
	OrderDisplayState,
	OrderLineInput,
	OrderTotals,
	PaymentMethod,
	PaymentTender,
	PosBuildOrder,
	PosBuyBack,
	PosExchange,
	PosOrder,
	PosReturn,
	Shift,
	ShiftPaymentReconciliation,
	UpsellSuggestion,
} from "../domain/order";
import type { PosStore } from "./pos-store";

export interface PosServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/**
	 * GAP-12: the exchange window is read from the support-warranty
	 * policy (tenant default + per-category overrides) — POS never
	 * keeps its own copy of the policy. When the dep is not wired the
	 * service falls back to the same 30-day default SUP itself uses.
	 */
	warranty?: SupportWarrantyService;
	/** GAP-12: buy-back units are received into stock through INV. */
	inventory?: CatalogInventoryService;
	/**
	 * POS-UPSELL-01: catalog master data (category/brand relations) the
	 * upsell suggestions are derived from. Without it the suggestions
	 * endpoint reports itself unavailable instead of guessing.
	 */
	catalog?: ManageProducts;
	/**
	 * HR-SHIFT-01: HRM owns the employee's shift eligibility (active
	 * contract, approved leave). When wired, opening a shift with an
	 * employeeId is refused for ineligible employees.
	 */
	hrm?: HrmPayrollService;
}

const DAY_MS = 86_400_000;

/** Admin auto-search: accent/whitespace/case-insensitive substring over the given fields. */
function matchesSearch(
	search: string | undefined,
	fields: (string | undefined)[],
): boolean {
	// Accent/whitespace/case-insensitive (see @mer/backend-platform).
	return matchesNormalizedSearch(search?.slice(0, 100), ...fields);
}

/** Mirrors the support-warranty default exchange window (days). */
const DEFAULT_EXCHANGE_WINDOW_DAYS = 30;

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

const MAX_MONEY_VND = 999_999_999_999;

function assertMoney(value: unknown, field: string): number {
	if (
		typeof value !== "number" ||
		!Number.isInteger(value) ||
		value < 0 ||
		value > MAX_MONEY_VND
	) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

const PAYMENT_METHODS: readonly PaymentMethod[] = [
	"cash",
	"bank-transfer",
	"card",
];

/**
 * POS-UP26: validates split-payment tenders. Shape always; the sum
 * too when the expected order total is known. Returns a normalised
 * copy (same-method tenders merged) so reconciliation stays simple.
 */
export function validatePaymentTenders(
	payments: PaymentTender[] | undefined,
	expectedTotal?: number,
): PaymentTender[] | undefined {
	if (payments === undefined) return undefined;
	if (!Array.isArray(payments) || payments.length === 0) {
		throw new ApiError(
			"INVALID_PAYMENT_TENDERS",
			"payments must be a non-empty array of {method, amount} tenders",
			400,
		);
	}
	const merged = new Map<PaymentMethod, number>();
	for (const tender of payments) {
		if (!tender || !PAYMENT_METHODS.includes(tender.method)) {
			throw new ApiError(
				"INVALID_PAYMENT_METHOD",
				`payments[].method must be one of ${PAYMENT_METHODS.join(", ")}`,
				400,
				{ method: tender?.method },
			);
		}
		const amount = assertMoney(tender.amount, "payments[].amount");
		if (amount <= 0) {
			throw new ApiError(
				"INVALID_PAYMENT_TENDERS",
				"payments[].amount must be a positive integer amount (VND)",
				400,
			);
		}
		merged.set(tender.method, (merged.get(tender.method) ?? 0) + amount);
	}
	const tenders = [...merged.entries()].map(([method, amount]) => ({
		method,
		amount,
	}));
	if (expectedTotal !== undefined) {
		const tenderTotal = tenders.reduce((sum, x) => sum + x.amount, 0);
		if (tenderTotal !== expectedTotal) {
			throw new ApiError(
				"PAYMENT_TENDERS_MISMATCH",
				`payments total ${tenderTotal} does not match order total ${expectedTotal}`,
				400,
				{ tenderTotal, orderTotal: expectedTotal },
			);
		}
	}
	return tenders;
}

/** POS-UP26: tenders of an order, synthesising legacy single-method rows. */
export function orderTenders(order: PosOrder): PaymentTender[] {
	return (
		order.payments ?? [{ method: order.paymentMethod, amount: order.total }]
	);
}

/**
 * The one place order totals are computed (POS): line totals, order
 * discount, VAT on top at the order rate. Every surface (checkout,
 * receipt, returns) uses these numbers, never recomputed variants.
 */
export function computeOrderTotals(
	lines: OrderLineInput[],
	vatRate: number,
): OrderTotals {
	if (!Array.isArray(lines) || lines.length === 0) {
		throw new ApiError(
			"EMPTY_ORDER",
			"An order needs at least one line",
			400,
		);
	}
	if (typeof vatRate !== "number" || !(vatRate >= 0) || vatRate > 1) {
		throw new ApiError(
			"INVALID_VAT_RATE",
			"vatRate must be between 0 and 1",
			400,
		);
	}
	let subtotal = 0;
	let discountTotal = 0;
	const computed = lines.map((line) => {
		if (!line || typeof line !== "object") {
			throw new ApiError("INVALID_LINE", "Each order line must be an object", 400);
		}
		if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
			throw new ApiError(
				"INVALID_QUANTITY",
				"quantity must be a positive integer",
				400,
			);
		}
		const unitPrice = assertMoney(line.unitPrice, "unitPrice");
		const discountAmount = assertMoney(
			line.discountAmount ?? 0,
			"discountAmount",
		);
		const gross = line.quantity * unitPrice;
		if (discountAmount > gross) {
			throw new ApiError(
				"INVALID_DISCOUNT",
				"discountAmount cannot exceed the line gross amount",
				400,
			);
		}
		const lineTotal = gross - discountAmount;
		subtotal += lineTotal;
		discountTotal += discountAmount;
		return { ...line, discountAmount, lineTotal };
	});
	const vatAmount = Math.round(subtotal * vatRate);
	return {
		lines: computed,
		subtotal,
		discountTotal,
		vatAmount,
		total: subtotal + vatAmount,
	};
}

/**
 * POS application service: shifts and the order/return records. The
 * cross-module sale itself (stock, journal, loyalty) is orchestrated
 * by PosCheckoutService; this service owns POS-local state and rules.
 */
/** DH-000123 — short business code shown in admin instead of the UUID. */
export function formatPosOrderCode(sequence: number): string {
	return `DH-${String(sequence).padStart(6, "0")}`;
}

function posOrderCodeSequence(code: string | undefined): number {
	const match = code?.match(/^DH-(\d+)$/);
	return match ? Number(match[1]) : 0;
}

/**
 * Legacy orders predate the code field: derive their display code from
 * chronological rank within the tenant so list/detail/receipt always
 * show a stable DH-###### (never a truncated UUID). Orders that carry
 * a persisted code keep it. Returns copies; stored rows are untouched.
 */
export function withPosOrderDisplayCodes(orders: PosOrder[]): PosOrder[] {
	const chronological = [...orders].sort(
		(a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
	);
	const used = new Set(
		orders.map((order) => posOrderCodeSequence(order.code)).filter(Boolean),
	);
	const derived = new Map<string, string>();
	let sequence = 0;
	for (const order of chronological) {
		if (order.code) continue;
		do {
			sequence += 1;
		} while (used.has(sequence));
		used.add(sequence);
		derived.set(order.id, formatPosOrderCode(sequence));
	}
	return orders.map((order) =>
		order.code ? order : { ...order, code: derived.get(order.id) },
	);
}

export class PosSalesService {
	constructor(
		private readonly store: PosStore,
		private readonly deps: PosServiceDeps = {},
	) {}

	// ── Shifts ──────────────────────────────────────────────────────────

	openShift(
		tenantId: string,
		input: { cashierId: string; openingCash: number; employeeId?: string },
		options: CallOptions = {},
	): Shift {
		const cashierId = assertNonEmptyString(input.cashierId, "cashierId");
		const openingCash = assertMoney(input.openingCash, "openingCash");
		// HR-SHIFT-01: a shift opened for an HRM employee must belong to
		// someone allowed to work today (active + active contract + not
		// on approved leave). HRM decides; POS only enforces the verdict.
		if (input.employeeId !== undefined && this.deps.hrm) {
			const eligibility = this.deps.hrm.getShiftEligibility(
				tenantId,
				input.employeeId,
			);
			if (!eligibility.eligible) {
				throw new ApiError(
					"SHIFT_NOT_ELIGIBLE",
					"Employee is not eligible to open a POS shift",
					409,
					{
						employeeId: input.employeeId,
						reasons: eligibility.reasons,
					},
				);
			}
		}
		const existing = this.store
			.listShifts(tenantId)
			.find(
				(shift) =>
					shift.cashierId === cashierId &&
					shift.status === "open",
			);
		if (existing) {
			throw new ApiError(
				"SHIFT_ALREADY_OPEN",
				"This cashier already has an open shift",
				409,
				{
					shiftId: existing.id,
				},
			);
		}
		const shift: Shift = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			cashierId,
			employeeId: input.employeeId,
			status: "open",
			openingCash,
			openedAt: Date.now(),
		};
		this.store.insertShift(shift);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: shift.tenantId,
				actorId: options.actorId ?? cashierId,
				action: "pos.shift-opened",
				module: "pos-sales",
				result: "allowed",
				objectType: "pos-shift",
				objectId: shift.id,
				correlationId: options.correlationId,
				after: { cashierId: shift.cashierId, openingCash },
			});
		}
		return shift;
	}

	getShift(tenantId: string, shiftId: string): Shift {
		const shift = this.store.findShift(tenantId, shiftId);
		if (!shift)
			throw new ApiError("SHIFT_NOT_FOUND", "Shift not found", 404);
		return shift;
	}

	listShifts(
		tenantId: string,
		filter: {
			cashierId?: string;
			status?: "open" | "closed";
			search?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Shift> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listShifts(tenantId)
			.filter((shift) => {
				if (
					filter.cashierId !== undefined &&
					shift.cashierId !== filter.cashierId
				)
					return false;
				if (
					filter.status !== undefined &&
					shift.status !== filter.status
				)
					return false;
				return matchesSearch(filter.search, [
					shift.id,
					shift.cashierId,
					shift.employeeId,
				]);
			})
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.openedAt - a.openedAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	closeShift(
		tenantId: string,
		shiftId: string,
		input: { closingCash?: number; countedCash?: number } = {},
		options: CallOptions = {},
	): Shift {
		const shift = this.getShift(tenantId, shiftId);
		if (shift.status === "closed") {
			throw new ApiError(
				"SHIFT_ALREADY_CLOSED",
				"Shift is already closed",
				409,
			);
		}
		const orders = this.store
			.listOrders(tenantId)
			.filter((order) => order.shiftId === shiftId);
		const returns = this.store
			.listReturns(tenantId)
			.filter((record) =>
				orders.some((order) => order.id === record.orderId),
			);
		// POS-UP26: reconcile per payment method from the actual
		// tenders (legacy orders synthesise one tender from
		// paymentMethod). A refund is attributed to the order's
		// tenders pro-rata by tender share, cash first for the drawer.
		const rows = new Map<PaymentMethod, ShiftPaymentReconciliation>(
			PAYMENT_METHODS.map((method) => [
				method,
				{ method, orderCount: 0, gross: 0, refunds: 0, net: 0 },
			]),
		);
		for (const order of orders) {
			for (const tender of orderTenders(order)) {
				const row = rows.get(tender.method)!;
				row.orderCount += 1;
				row.gross += tender.amount;
			}
		}
		const orderById = new Map(orders.map((order) => [order.id, order]));
		for (const record of returns) {
			const order = orderById.get(record.orderId);
			if (!order || order.total <= 0) continue;
			let remaining = record.refundTotal;
			const tenders = orderTenders(order);
			tenders.forEach((tender, index) => {
				const share =
					index === tenders.length - 1
						? remaining
						: Math.round(
								(record.refundTotal * tender.amount) /
									order.total,
							);
				const attributed = Math.max(0, Math.min(share, remaining));
				rows.get(tender.method)!.refunds += attributed;
				remaining -= attributed;
			});
		}
		const paymentReconciliation = [...rows.values()].map((row) => ({
			...row,
			net: row.gross - row.refunds,
		}));
		const cashRow = rows.get("cash")!;
		const expectedCash =
			shift.openingCash + cashRow.gross - cashRow.refunds;
		const countedCash =
			input.countedCash !== undefined
				? assertMoney(input.countedCash, "countedCash")
				: undefined;
		const closed: Shift = {
			...shift,
			status: "closed",
			closedAt: Date.now(),
			closingCash:
				input.closingCash !== undefined
					? assertMoney(input.closingCash, "closingCash")
					: countedCash,
			expectedCash,
			countedCash,
			cashVariance:
				countedCash === undefined
					? undefined
					: countedCash - expectedCash,
			paymentReconciliation,
		};
		this.store.updateShift(closed);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: closed.tenantId,
				actorId: options.actorId ?? closed.cashierId,
				action: "pos.shift-closed",
				module: "pos-sales",
				result: "allowed",
				objectType: "pos-shift",
				objectId: closed.id,
				correlationId: options.correlationId,
				before: {
					status: shift.status,
					openingCash: shift.openingCash,
				},
				after: {
					status: closed.status,
					openingCash: closed.openingCash,
					expectedCash: closed.expectedCash,
					closingCash: closed.closingCash,
					cashVariance: closed.cashVariance,
					paymentReconciliation,
				},
			});
			if (this.deps.outbox && options.correlationId) {
				this.deps.outbox.append({
					type: "pos.shift-closed",
					tenantId: closed.tenantId,
					correlationId: options.correlationId,
					actorId: options.actorId,
					payload: {
						shiftId: closed.id,
						cashierId: closed.cashierId,
						openingCash: closed.openingCash,
						expectedCash: closed.expectedCash ?? 0,
						closingCash: closed.closingCash ?? null,
						orderCount: orders.length,
						totalSales: orders.reduce(
							(sum, order) => sum + order.total,
							0,
						),
					},
				});
			}
		}
		return closed;
	}

	// ── Orders & returns (records; orchestration lives in checkout) ────

	recordCompletedOrder(
		tenantId: string,
		input: {
			id?: string;
			shiftId: string;
			customerId: string;
			warehouseId: string;
			lines: OrderLineInput[];
			vatRate: number;
			paymentMethod: PaymentMethod;
			/** POS-UP26: split tenders; sum must equal the order total. */
			payments?: PaymentTender[];
			/** POS-UP26: offline client idempotency key. */
			clientOrderId?: string;
			correlationId: string;
			createdBy?: string;
			/** GAP-19: HRM employee who made the sale. */
			salespersonId?: string;
			/** Phase-2: FIN installment contract linked by ID only. */
			installmentContractId?: string;
			/** Loyalty points spent at this checkout (CRM ledger). */
			pointsSpent?: number;
			/** VND value of the points spend (order-level discount). */
			pointsDiscount?: number;
			/** Tier-benefit discount (VND) from the CRM effective tier. */
			tierDiscount?: number;
			tierApplied?: string;
		},
	): PosOrder {
		const totals = computeOrderTotals(input.lines, input.vatRate);
		// Order-level loyalty/tier discounts reduce the VAT base: the
		// order subtotal is what remains payable for the goods, so VAT,
		// the accounting journal and the CRM purchase all read the same
		// net numbers. Line discounts stay inside discountTotal as well.
		const pointsDiscount = assertMoney(
			input.pointsDiscount ?? 0,
			"pointsDiscount",
		);
		const tierDiscount = assertMoney(
			input.tierDiscount ?? 0,
			"tierDiscount",
		);
		const orderDiscount = pointsDiscount + tierDiscount;
		if (orderDiscount > totals.subtotal) {
			throw new ApiError(
				"INVALID_DISCOUNT",
				"points/tier discounts cannot exceed the order subtotal",
				400,
				{ subtotal: totals.subtotal, orderDiscount },
			);
		}
		const subtotal = totals.subtotal - orderDiscount;
		const vatAmount = Math.round(subtotal * input.vatRate);
		const payments = validatePaymentTenders(
			input.payments,
			subtotal + vatAmount,
		);
		const existingOrders = this.store.listOrders(tenantId);
		const nextSequence =
			Math.max(
				existingOrders.length,
				...existingOrders.map((entry) => posOrderCodeSequence(entry.code)),
			) + 1;
		const order: PosOrder = {
			id: input.id ?? randomUUID(),
			code: formatPosOrderCode(nextSequence),
			tenantId: tenantId.trim().toLowerCase(),
			shiftId: input.shiftId,
			customerId: input.customerId,
			warehouseId: input.warehouseId,
			lines: totals.lines,
			subtotal,
			discountTotal: totals.discountTotal + orderDiscount,
			vatRate: input.vatRate,
			vatAmount,
			total: subtotal + vatAmount,
			paymentMethod: input.paymentMethod,
			payments,
			clientOrderId: input.clientOrderId,
			status: "completed",
			correlationId: input.correlationId,
			createdBy: input.createdBy,
			createdAt: Date.now(),
			salespersonId: input.salespersonId,
			installmentContractId: input.installmentContractId,
			pointsSpent: input.pointsSpent,
			pointsDiscount:
				input.pointsDiscount === undefined ? undefined : pointsDiscount,
			tierDiscount:
				input.tierDiscount === undefined ? undefined : tierDiscount,
			tierApplied: input.tierApplied,
		};
		this.store.insertOrder(order);
		return order;
	}

	/** POS-UP26: offline replay lookup by client-generated order id. */
	findOrderByClientOrderId(
		tenantId: string,
		clientOrderId: string,
	): PosOrder | undefined {
		return this.store
			.listOrders(tenantId)
			.find((order) => order.clientOrderId === clientOrderId);
	}

	/**
	 * POS-DEVICE-01: the customer-display state of an order. A pure
	 * projection of the stored order — the second screen polls this and
	 * renders exactly what the receipt will show.
	 */
	getOrderDisplayState(tenantId: string, orderId: string): OrderDisplayState {
		const order = this.getOrder(tenantId, orderId);
		return {
			orderId: order.id,
			status: order.status,
			lines: order.lines,
			subtotal: order.subtotal,
			discountTotal: order.discountTotal,
			vatAmount: order.vatAmount,
			total: order.total,
			paymentMethod: order.paymentMethod,
			pointsSpent: order.pointsSpent,
			pointsDiscount: order.pointsDiscount,
			tierDiscount: order.tierDiscount,
			updatedAt: order.createdAt,
		};
	}

	/**
	 * POS-UPSELL-01: deterministic upsell suggestions for a catalog
	 * product. Rule-based only (no ML, no randomness): products sharing
	 * the category score highest, then products sharing the brand; when
	 * a warehouse is given, suggestions are restricted to SKUs with
	 * available stock there and annotated with that availability.
	 * Ordering is stable: score desc, available desc, name asc.
	 */
	async getUpsellSuggestions(
		tenantId: string,
		productId: string,
		options: { warehouseId?: string; limit?: number } = {},
	): Promise<{ productId: string; suggestions: UpsellSuggestion[] }> {
		if (!this.deps.catalog) {
			throw new ApiError(
				"UPSELL_UNAVAILABLE",
				"Upsell suggestions need the catalog module to be wired",
				501,
			);
		}
		const catalog = this.deps.catalog;
		const base = await catalog.get(tenantId, productId);
		const limit = Math.min(Math.max(options.limit ?? 5, 1), 20);
		const listed = await catalog.list(
			tenantId,
			{ status: "active" },
			{ page: 1, pageSize: 100 },
		);
		const scored: (UpsellSuggestion & { score: number })[] = [];
		for (const candidate of listed.items) {
			if (candidate.id === base.id) continue;
			const sameCategory =
				base.categoryId !== undefined &&
				candidate.categoryId === base.categoryId;
			const sameBrand =
				base.brandId !== undefined &&
				candidate.brandId === base.brandId;
			if (!sameCategory && !sameBrand) continue;
			let available: number | undefined;
			if (options.warehouseId !== undefined && this.deps.inventory) {
				const stock = this.deps.inventory.getBalance(
					tenantId,
					options.warehouseId,
					candidate.sku,
				).available;
				if (stock <= 0) continue;
				available = stock;
			}
			scored.push({
				productId: candidate.id,
				sku: candidate.sku,
				name: candidate.name,
				reason:
					sameCategory && sameBrand
						? "same-category-and-brand"
						: sameCategory
							? "same-category"
							: "same-brand",
				available,
				score: (sameCategory ? 2 : 0) + (sameBrand ? 1 : 0),
			});
		}
		scored.sort(
			(a, b) =>
				b.score - a.score ||
				(b.available ?? 0) - (a.available ?? 0) ||
				(a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
		);
		return {
			productId: base.id,
			suggestions: scored
				.slice(0, limit)
				.map(({ score: _score, ...suggestion }) => suggestion),
		};
	}

	/**
	 * PIM-02: combo availability at one warehouse — how many whole
	 * combos this warehouse can still sell, from the available stock
	 * of every component, and which components limit the count. The
	 * till shows this before offering the combo; the checkout itself
	 * re-derives the components from the catalog definition, so the
	 * number shown and the stock moved can never diverge.
	 */
	async getComboAvailability(
		tenantId: string,
		productId: string,
		warehouseId: string,
	): Promise<{
		productId: string;
		sku: string;
		warehouseId: string;
		price: number;
		version: number;
		active: boolean;
		combosAvailable: number;
		limitingSkus: string[];
		components: {
			sku: string;
			quantity: number;
			available: number;
			combos: number;
		}[];
	}> {
		if (!this.deps.catalog) {
			throw new ApiError(
				"COMBO_CATALOG_UNAVAILABLE",
				"Combo availability requires the catalog module",
				503,
			);
		}
		if (!this.deps.inventory) {
			throw new ApiError(
				"COMBO_INVENTORY_UNAVAILABLE",
				"Combo availability requires the inventory module",
				503,
			);
		}
		const product = await this.deps.catalog.get(tenantId, productId);
		if (
			(product.productType ?? "standard") !== "combo" ||
			!product.comboSpec
		) {
			throw new ApiError(
				"NOT_A_COMBO_PRODUCT",
				`Product ${product.sku} is not a combo product`,
				400,
			);
		}
		const spec = product.comboSpec;
		const components = spec.components.map((component) => {
			const available = this.deps.inventory!.getBalance(
				tenantId,
				warehouseId,
				component.sku,
			).available;
			return {
				sku: component.sku,
				quantity: component.quantity,
				available,
				combos: Math.floor(available / component.quantity),
			};
		});
		const combosAvailable = Math.min(
			...components.map((entry) => entry.combos),
		);
		const now = Date.now();
		return {
			productId: product.id,
			sku: product.sku,
			warehouseId,
			price: spec.price,
			version: spec.version,
			active:
				(spec.effectiveFrom === undefined ||
					now >= spec.effectiveFrom) &&
				(spec.effectiveTo === undefined || now < spec.effectiveTo),
			combosAvailable,
			limitingSkus: components
				.filter((entry) => entry.combos === combosAvailable)
				.map((entry) => entry.sku),
			components,
		};
	}

	getOrder(tenantId: string, orderId: string): PosOrder {
		const order = this.store.findOrder(tenantId, orderId);
		if (!order)
			throw new ApiError("ORDER_NOT_FOUND", "Order not found", 404);
		if (order.code) return order;
		return (
			withPosOrderDisplayCodes(this.store.listOrders(tenantId)).find(
				(entry) => entry.id === orderId,
			) ?? order
		);
	}

	listOrders(
		tenantId: string,
		filter: {
			shiftId?: string;
			customerId?: string;
			status?: string;
			search?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PosOrder> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = withPosOrderDisplayCodes(this.store.listOrders(tenantId))
			.filter((order) => {
				if (
					filter.shiftId !== undefined &&
					order.shiftId !== filter.shiftId
				)
					return false;
				if (
					filter.customerId !== undefined &&
					order.customerId !== filter.customerId
				)
					return false;
				if (
					filter.status !== undefined &&
					order.status !== filter.status
				)
					return false;
				return matchesSearch(filter.search, [
					order.code,
					order.id,
					order.customerId,
					order.shiftId,
					...order.lines.flatMap((l) => [l.sku, l.name]),
				]);
			})
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	recordReturn(
		tenantId: string,
		input: {
			id?: string;
			orderId: string;
			lines: { sku: string; quantity: number }[];
			refundSubtotal: number;
			vatRefund: number;
			reason: string;
			correlationId: string;
			createdBy?: string;
		},
	): PosReturn {
		const record: PosReturn = {
			id: input.id ?? randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			orderId: input.orderId,
			lines: input.lines,
			refundSubtotal: input.refundSubtotal,
			vatRefund: input.vatRefund,
			refundTotal: input.refundSubtotal + input.vatRefund,
			reason: input.reason,
			correlationId: input.correlationId,
			createdBy: input.createdBy,
			createdAt: Date.now(),
		};
		this.store.insertReturn(record);
		const order = this.getOrder(tenantId, input.orderId);
		const returned = this.returnedQuantities(tenantId, input.orderId);
		const fullyReturned = order.lines.every(
			(line) => (returned.get(line.sku) ?? 0) >= line.quantity,
		);
		const anyReturned = [...returned.values()].some(
			(quantity) => quantity > 0,
		);
		const status = fullyReturned
			? "returned"
			: anyReturned
				? "partially-returned"
				: order.status;
		if (status !== order.status)
			this.store.updateOrder({ ...order, status });
		return record;
	}

	listReturns(tenantId: string, orderId: string): PosReturn[] {
		this.getOrder(tenantId, orderId);
		return this.store
			.listReturns(tenantId)
			.filter((record) => record.orderId === orderId)
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/** Total returned quantity per SKU for one order. */
	returnedQuantities(tenantId: string, orderId: string): Map<string, number> {
		const totals = new Map<string, number>();
		for (const record of this.store.listReturns(tenantId)) {
			if (record.orderId !== orderId) continue;
			for (const line of record.lines) {
				totals.set(
					line.sku,
					(totals.get(line.sku) ?? 0) + line.quantity,
				);
			}
		}
		return totals;
	}

	/** Receipt view of an order: the document a customer walks away with. */
	getReceipt(
		tenantId: string,
		orderId: string,
	): {
		order: PosOrder;
		shift: Shift;
		returns: PosReturn[];
	} {
		const order = this.getOrder(tenantId, orderId);
		return {
			order,
			shift: this.getShift(tenantId, order.shiftId),
			returns: this.listReturns(tenantId, orderId),
		};
	}

	// ── Exchanges & buy-backs (GAP-12) ──────────────────────────────────

	/**
	 * The exchange window for a tenant + optional policy category,
	 * read live from the support-warranty policy: the per-category
	 * override wins over the tenant default, exactly as SUP resolves
	 * it for warranty claims.
	 */
	resolveExchangeWindowDays(tenantId: string, category?: string): number {
		const policy = this.deps.warranty?.getPolicy(tenantId);
		if (!policy) return getNumberSetting(tenantId, "pos.exchangeWindowDays", DEFAULT_EXCHANGE_WINDOW_DAYS);
		if (category !== undefined) {
			const override = policy.categoryExchangeWindows[category];
			if (override !== undefined) return override;
		}
		return policy.exchangeWindowDays;
	}

	/**
	 * Records a policy-checked exchange against a completed order. The
	 * window check is the gate: past the SUP policy window the
	 * exchange is rejected with POLICY_WINDOW_EXPIRED. Returned goods
	 * are valued with the same per-line rounding the return pipeline
	 * uses; the record carries both totals and the price difference,
	 * which the existing return + sale pipelines then settle — this
	 * method deliberately moves no stock and posts no journal.
	 */
	createExchange(
		tenantId: string,
		input: {
			orderId: string;
			returnedLines: { sku: string; quantity: number }[];
			newLines: OrderLineInput[];
			category?: string;
			reason: string;
		},
		options: CallOptions = {},
	): PosExchange {
		const reason = assertNonEmptyString(input.reason, "reason");
		const order = this.getOrder(tenantId, input.orderId);
		const windowDays = this.resolveExchangeWindowDays(
			tenantId,
			input.category,
		);
		const ageDays = Math.floor((Date.now() - order.createdAt) / DAY_MS);
		if (ageDays > windowDays) {
			throw new ApiError(
				"POLICY_WINDOW_EXPIRED",
				`Exchange window of ${windowDays} days has expired for this order`,
				409,
				{
					orderId: order.id,
					policyWindowDays: windowDays,
					ageDays,
					purchasedAt: order.createdAt,
				},
			);
		}
		if (
			!Array.isArray(input.returnedLines) ||
			input.returnedLines.length === 0
		) {
			throw new ApiError(
				"EMPTY_EXCHANGE",
				"An exchange needs at least one returned line",
				400,
			);
		}
		// Aggregate duplicate SKUs in the request and on the order
		// before comparing with what returns/exchanges already took.
		const aggregated = new Map<string, number>();
		for (const line of input.returnedLines) {
			if (!line || !Number.isInteger(line.quantity) || line.quantity <= 0) {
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
		const returnedLines = [...aggregated.entries()].map(
			([sku, quantity]) => ({ sku, quantity }),
		);
		const alreadyReturned = this.returnedQuantities(tenantId, order.id);
		const alreadyExchanged = this.exchangedQuantities(tenantId, order.id);
		let returnedSubtotal = 0;
		for (const line of returnedLines) {
			const matching = order.lines.filter(
				(entry) => entry.sku === line.sku,
			);
			if (matching.length === 0) {
				throw new ApiError(
					"EXCHANGE_LINE_NOT_IN_ORDER",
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
					"EXCHANGE_QUANTITY_EXCEEDED",
					"Exchanged quantity exceeds the sold quantity",
					409,
					{
						sku: line.sku,
						sold,
						alreadyReturnedOrExchanged: taken,
						requested: line.quantity,
					},
				);
			}
			returnedSubtotal += Math.round((soldTotal * line.quantity) / sold);
		}
		const newTotals = computeOrderTotals(input.newLines, order.vatRate);
		const returnedVat = Math.round(returnedSubtotal * order.vatRate);
		const returnedTotal = returnedSubtotal + returnedVat;
		const priceDifference = newTotals.total - returnedTotal;
		const correlationId = options.correlationId ?? createCorrelationId();
		const record: PosExchange = {
			id: randomUUID(),
			tenantId: order.tenantId,
			orderId: order.id,
			category: input.category,
			policyWindowDays: windowDays,
			returnedLines,
			newLines: newTotals.lines,
			returnedSubtotal,
			returnedVat,
			returnedTotal,
			newSubtotal: newTotals.subtotal,
			newVat: newTotals.vatAmount,
			newTotal: newTotals.total,
			priceDifference,
			settlement:
				priceDifference > 0
					? "customer-pays"
					: priceDifference < 0
						? "refund-due"
						: "even",
			reason,
			correlationId,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertExchange(record);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: record.tenantId,
				actorId: options.actorId ?? "system",
				action: "pos.exchange-created",
				module: "pos-sales",
				result: "allowed",
				objectType: "pos-order",
				objectId: order.id,
				correlationId,
				after: {
					exchangeId: record.id,
					policyWindowDays: windowDays,
					returnedTotal,
					newTotal: newTotals.total,
					priceDifference,
					settlement: record.settlement,
				},
			});
		}
		return record;
	}

	listExchanges(tenantId: string, orderId: string): PosExchange[] {
		this.getOrder(tenantId, orderId);
		return this.store
			.listExchanges(tenantId)
			.filter((record) => record.orderId === orderId)
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/** Total exchanged quantity per SKU for one order. */
	exchangedQuantities(
		tenantId: string,
		orderId: string,
	): Map<string, number> {
		const totals = new Map<string, number>();
		for (const record of this.store.listExchanges(tenantId)) {
			if (record.orderId !== orderId) continue;
			for (const line of record.returnedLines) {
				totals.set(
					line.sku,
					(totals.get(line.sku) ?? 0) + line.quantity,
				);
			}
		}
		return totals;
	}

	/**
	 * Records a buy-back: the store pays the customer for a used unit
	 * and the unit enters INV stock under the buy-back reference, so
	 * the used-goods line (GAP-13) can sell it on. When an original
	 * order is referenced it must exist; a GAP-03 trade-in valuation
	 * can be linked by id without POS depending on the trade-in module.
	 */
	createBuyBack(
		tenantId: string,
		input: {
			warehouseId: string;
			sku: string;
			quantity: number;
			amount: number;
			customerId?: string;
			orderId?: string;
			tradeInValuationId?: string;
		},
		options: CallOptions = {},
	): PosBuyBack {
		if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
			throw new ApiError(
				"INVALID_QUANTITY",
				"quantity must be a positive integer",
				400,
			);
		}
		const amount = assertMoney(input.amount, "amount");
		const sku = assertNonEmptyString(input.sku, "sku").toUpperCase();
		if (input.orderId) this.getOrder(tenantId, input.orderId);
		const correlationId = options.correlationId ?? createCorrelationId();
		const record: PosBuyBack = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			orderId: input.orderId,
			tradeInValuationId: input.tradeInValuationId,
			customerId: input.customerId,
			warehouseId: input.warehouseId,
			sku,
			quantity: input.quantity,
			amount,
			correlationId,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		if (this.deps.inventory) {
			this.deps.inventory.receiveStock(tenantId, {
				warehouseId: input.warehouseId,
				sku,
				quantity: input.quantity,
				referenceType: "pos-buyback",
				referenceId: record.id,
				actorId: options.actorId,
				correlationId,
				emitSideEffects: false,
			});
		}
		this.store.insertBuyBack(record);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: record.tenantId,
				actorId: options.actorId ?? "system",
				action: "pos.buyback-recorded",
				module: "pos-sales",
				result: "allowed",
				objectType: "pos-buyback",
				objectId: record.id,
				correlationId,
				after: {
					warehouseId: record.warehouseId,
					sku: record.sku,
					quantity: record.quantity,
					amount: record.amount,
					orderId: record.orderId,
					tradeInValuationId: record.tradeInValuationId,
				},
			});
		}
		return record;
	}

	// ── GAP-16: build-to-order ──────────────────────────────────────

	/**
	 * Creates a build order: the selection is evaluated against the
	 * catalog build spec (compatibility rules included — a violated
	 * rule is rejected with the rule named), priced as components +
	 * assembly fee, and every component is reserved in stock. The
	 * sale itself happens at completion (PosCheckoutService), which
	 * converts the reservations into issues.
	 */
	async createBuildOrder(
		tenantId: string,
		input: {
			buildProductId: string;
			selections: { slotKey: string; sku: string }[];
			warehouseId: string;
			customerId?: string;
			quantity?: number;
		},
		options: CallOptions = {},
	): Promise<PosBuildOrder> {
		if (!this.deps.catalog) {
			throw new ApiError(
				"BUILD_CATALOG_UNAVAILABLE",
				"Build orders require the catalog module",
				503,
			);
		}
		if (!this.deps.inventory) {
			throw new ApiError(
				"BUILD_INVENTORY_UNAVAILABLE",
				"Build orders require the inventory module",
				503,
			);
		}
		const quantity = input.quantity ?? 1;
		if (!Number.isInteger(quantity) || quantity <= 0) {
			throw new ApiError(
				"INVALID_QUANTITY",
				"quantity must be a positive integer",
				400,
			);
		}
		const evaluation = await this.deps.catalog.evaluateBuildQuote(
			tenantId,
			input.buildProductId,
			input.selections ?? [],
		);
		if (!evaluation.valid) {
			throw new ApiError(
				"BUILD_INCOMPATIBLE",
				"The selected components do not form a valid build",
				422,
				{ violations: evaluation.violations },
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const buildOrderId = randomUUID();
		const components = Object.entries(evaluation.components).map(
			([slotKey, component]) => ({
				slotKey,
				sku: component.sku,
				quantity,
				unitPrice: component.price,
				warrantyMonths: component.warrantyMonths,
			}),
		);
		const reserved: { sku: string; quantity: number }[] = [];
		try {
			for (const component of components) {
				this.deps.inventory.reserveStock(tenantId, {
					warehouseId: input.warehouseId,
					sku: component.sku,
					quantity: component.quantity,
					referenceType: "pos-build-order",
					referenceId: buildOrderId,
					actorId: options.actorId,
					correlationId,
					emitSideEffects: false,
				});
				reserved.push({
					sku: component.sku,
					quantity: component.quantity,
				});
			}
		} catch (error) {
			for (const entry of reserved) {
				try {
					this.deps.inventory.releaseStock(tenantId, {
						warehouseId: input.warehouseId,
						sku: entry.sku,
						quantity: entry.quantity,
						referenceType: "pos-build-order-compensation",
						referenceId: buildOrderId,
						actorId: options.actorId,
						correlationId,
						emitSideEffects: false,
					});
				} catch {
					// Best effort: the original error is the one that matters.
				}
			}
			throw error;
		}
		const now = Date.now();
		const record: PosBuildOrder = {
			id: buildOrderId,
			tenantId: tenantId.trim().toLowerCase(),
			buildProductId: evaluation.product.id,
			buildProductSku: evaluation.product.sku,
			buildProductName: evaluation.product.name,
			warehouseId: input.warehouseId,
			customerId: input.customerId,
			quantity,
			components,
			componentsTotal: evaluation.componentsTotal * quantity,
			assemblyFee: evaluation.assemblyFee * quantity,
			totalPrice: evaluation.totalPrice * quantity,
			status: "reserved",
			correlationId,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertBuildOrder(record);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: record.tenantId,
				actorId: options.actorId ?? "system",
				action: "pos.build-order-created",
				module: "pos-sales",
				result: "allowed",
				objectType: "pos-build-order",
				objectId: record.id,
				correlationId,
				after: {
					buildProductSku: record.buildProductSku,
					totalPrice: record.totalPrice,
					components: components.map((component) => ({
						slotKey: component.slotKey,
						sku: component.sku,
						quantity: component.quantity,
					})),
				},
			});
		}
		return record;
	}

	getBuildOrder(tenantId: string, buildOrderId: string): PosBuildOrder {
		const record = this.store.findBuildOrder(tenantId, buildOrderId);
		if (!record) {
			throw new ApiError(
				"BUILD_ORDER_NOT_FOUND",
				"Build order not found",
				404,
			);
		}
		return record;
	}

	listBuildOrders(
		tenantId: string,
		filter: {
			status?: BuildOrderStatus;
			customerId?: string;
			search?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PosBuildOrder> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listBuildOrders(tenantId)
			.filter((record) => {
				if (
					filter.status !== undefined &&
					record.status !== filter.status
				)
					return false;
				if (
					filter.customerId !== undefined &&
					record.customerId !== filter.customerId
				)
					return false;
				return matchesSearch(filter.search, [
					record.id,
					record.buildProductName,
					record.buildProductSku,
					record.customerId,
					record.unitSerial,
				]);
			})
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Cancels a still-reserved build order: every component
	 * reservation is released back to available stock. A completed
	 * build can no longer be cancelled — it is a sale, handled
	 * per component through support-warranty (GAP-16).
	 */
	cancelBuildOrder(
		tenantId: string,
		buildOrderId: string,
		options: CallOptions = {},
	): PosBuildOrder {
		const record = this.getBuildOrder(tenantId, buildOrderId);
		if (record.status !== "reserved") {
			throw new ApiError(
				"BUILD_ORDER_NOT_RESERVED",
				`Build order is ${record.status} and cannot be cancelled`,
				409,
			);
		}
		if (this.deps.inventory) {
			for (const component of record.components) {
				this.deps.inventory.releaseStock(tenantId, {
					warehouseId: record.warehouseId,
					sku: component.sku,
					quantity: component.quantity,
					referenceType: "pos-build-order-cancel",
					referenceId: record.id,
					actorId: options.actorId,
					correlationId: options.correlationId,
					emitSideEffects: false,
				});
			}
		}
		const before = {
			status: record.status,
			warehouseId: record.warehouseId,
			componentCount: record.components.length,
		};
		record.status = "cancelled";
		record.updatedAt = Date.now();
		this.store.updateBuildOrder(record);
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: record.tenantId,
				actorId: options.actorId ?? "system",
				action: "pos.build-order-cancelled",
				module: "pos-sales",
				result: "allowed",
				objectType: "pos-build-order",
				objectId: record.id,
				correlationId: options.correlationId,
				before,
				after: { ...before, status: record.status },
			});
		}
		return record;
	}

	/**
	 * State transition used by the checkout orchestrator once the
	 * sale is recorded: reserved → completed, carrying the POS order
	 * id and the assembled unit's serial.
	 */
	markBuildOrderCompleted(
		tenantId: string,
		buildOrderId: string,
		input: { orderId: string; unitSerial?: string },
	): PosBuildOrder {
		const record = this.getBuildOrder(tenantId, buildOrderId);
		if (record.status !== "reserved") {
			throw new ApiError(
				"BUILD_ORDER_NOT_RESERVED",
				`Build order is ${record.status} and cannot be completed`,
				409,
			);
		}
		record.status = "completed";
		record.orderId = input.orderId;
		record.unitSerial = input.unitSerial;
		record.updatedAt = Date.now();
		this.store.updateBuildOrder(record);
		return record;
	}

	listBuyBacks(
		tenantId: string,
		filter: { customerId?: string; orderId?: string; search?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PosBuyBack> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listBuyBacks(tenantId)
			.filter((record) => {
				if (
					filter.customerId !== undefined &&
					record.customerId !== filter.customerId
				)
					return false;
				if (
					filter.orderId !== undefined &&
					record.orderId !== filter.orderId
				)
					return false;
				return matchesSearch(filter.search, [
					record.id,
					record.sku,
					record.customerId,
					record.orderId,
					record.warehouseId,
				]);
			})
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}
}
