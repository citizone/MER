import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertEmail,
	assertNonEmptyString,
	assertNumber,
	createCorrelationId,
	paginate,
	parsePageQuery,
	matchesSearch,
	divideTo,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
	DomainEventEnvelope,
	SupplierAsnCreatedPayload,
} from "@mer/backend-platform/src/events/event-registry";
import { CatalogInventoryService } from "../../catalog-inventory/public";
import { priceLine } from "../domain/purchasing";
import type {
	DraftGoodsReceipt,
	DraftGoodsReceiptLine,
	GoodsReceipt,
	PurchaseOrder,
	PurchaseOrderLine,
	PurchaseOrderStatus,
	PurchaseReturn,
	PurchasingBreakdown,
	PurchasingBreakdownGroup,
	PurchasingGranularity,
	PurchasingTimeSeries,
	Supplier,
} from "../domain/purchasing";
import type { PurchasingStore } from "./purchasing-store";

export interface PurchasingServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Stock moves only through the inventory ledger (INV). */
	inventory: CatalogInventoryService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface PurchaseOrderLineInput {
	sku: string;
	quantity: number;
	unitCost: number;
	/** Defaults to 0.1 (10% VAT). */
	vatRate?: number;
}

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function normalizeSku(value: unknown): string {
	const sku = assertNonEmptyString(value, "sku").trim().toUpperCase();
	if (!/^[A-Z0-9_-]{1,64}$/.test(sku)) {
		throw new ApiError(
			"INVALID_SKU",
			"sku may only contain letters, digits, '-' and '_'",
			400,
		);
	}
	return sku;
}

function assertPositiveQuantity(value: unknown, field = "quantity"): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_QUANTITY",
			`${field} must be a positive integer`,
			400,
		);
	}
	return value;
}

function assertMoney(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function assertVatRate(value: unknown): number {
	if (
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		value < 0 ||
		value > 1
	) {
		throw new ApiError(
			"INVALID_VAT_RATE",
			"vatRate must be between 0 and 1",
			400,
		);
	}
	return value;
}

/**
 * Purchasing application service (PUR). Owns suppliers, purchase orders
 * and goods receipts. Receiving goods is the integration point of the
 * supply chain: stock enters through the inventory ledger, and the
 * `pur.goods-received` event lets finance create the payable and post
 * the purchase journal — this service writes neither book itself.
 */
const registeredOutboxes = new WeakSet<OutboxStore>();

export class PurchasingService {
	constructor(
		private readonly store: PurchasingStore,
		private readonly deps: PurchasingServiceDeps,
	) {}

	/**
	 * Subscribes the handlers that prepare purchasing artefacts from
	 * other modules' facts (Phase-2 Batch 5): a supplier's advance
	 * shipping notice becomes a draft goods receipt. Registration is
	 * idempotent per outbox instance and the handler is idempotent
	 * by ASN id, so re-delivery changes nothing.
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("supplier.asn-created", (envelope) => {
			const typed =
				envelope as DomainEventEnvelope<"supplier.asn-created">;
			const payload = typed.payload as SupplierAsnCreatedPayload;
			this.createDraftReceipt(
				typed.tenantId,
				{
					purchaseOrderId: payload.purchaseOrderId,
					asnId: payload.asnId,
					lines: payload.lines,
				},
				{
					actorId: typed.actorId,
					correlationId: typed.correlationId,
				},
			);
		});
	}

	// ── Suppliers ───────────────────────────────────────────────────────

	createSupplier(
		tenantId: string,
		input: {
			code: string;
			name: string;
			taxCode?: string;
			contactName?: string;
			email?: string;
			phone?: string;
			address?: string;
			paymentTermDays?: number;
			leadTimeDays?: number;
		},
		options: CallOptions = {},
	): Supplier {
		const code = assertNonEmptyString(input.code, "code").toUpperCase();
		if (this.store.findSupplierByCode(tenantId, code)) {
			throw new ApiError(
				"SUPPLIER_CODE_TAKEN",
				`Supplier code already exists: ${code}`,
				409,
			);
		}
		const paymentTermDays =
			input.paymentTermDays ??
			getNumberSetting(tenantId, "purchasing.defaultPaymentTermDays", 30);
		if (!Number.isInteger(paymentTermDays) || paymentTermDays < 0) {
			throw new ApiError(
				"INVALID_PAYMENT_TERM",
				"paymentTermDays must be a non-negative integer",
				400,
			);
		}
		const now = Date.now();
		const supplier: Supplier = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			code,
			name: assertNonEmptyString(input.name, "name"),
			taxCode: input.taxCode,
			contactName: input.contactName,
			email:
				input.email === undefined
					? undefined
					: assertEmail(input.email),
			phone: input.phone,
			address: input.address,
			paymentTermDays,
			leadTimeDays:
				input.leadTimeDays === undefined
					? undefined
					: assertNumber(input.leadTimeDays, "leadTimeDays", {
							integer: true,
							min: 0,
							max: 365,
						}),
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertSupplier(supplier);
		this.audit(
			options,
			supplier.tenantId,
			"purchasing.supplier-created",
			"supplier",
			supplier.id,
			this.supplierSnapshot(supplier),
		);
		return supplier;
	}

	getSupplier(tenantId: string, supplierId: string): Supplier {
		const supplier = this.store.findSupplier(tenantId, supplierId);
		if (!supplier)
			throw new ApiError("SUPPLIER_NOT_FOUND", "Supplier not found", 404);
		return supplier;
	}

	listSuppliers(
		tenantId: string,
		filter: { search?: string; active?: boolean } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Supplier> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listSuppliers(tenantId)
			.filter((supplier) => {
				if (
					filter.active !== undefined &&
					supplier.active !== filter.active
				)
					return false;
				if (
					!matchesSearch(
						filter.search,
						supplier.code,
						supplier.name,
						supplier.taxCode,
					)
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	updateSupplier(
		tenantId: string,
		supplierId: string,
		patch: {
			name?: string;
			taxCode?: string;
			contactName?: string;
			email?: string;
			phone?: string;
			address?: string;
			paymentTermDays?: number;
			leadTimeDays?: number;
			active?: boolean;
		},
		options: CallOptions = {},
	): Supplier {
		const supplier = this.getSupplier(tenantId, supplierId);
		if (
			patch.paymentTermDays !== undefined &&
			(!Number.isInteger(patch.paymentTermDays) ||
				patch.paymentTermDays < 0)
		) {
			throw new ApiError(
				"INVALID_PAYMENT_TERM",
				"paymentTermDays must be a non-negative integer",
				400,
			);
		}
		const updated: Supplier = {
			...supplier,
			name:
				patch.name !== undefined
					? assertNonEmptyString(patch.name, "name")
					: supplier.name,
			taxCode: patch.taxCode ?? supplier.taxCode,
			contactName: patch.contactName ?? supplier.contactName,
			email:
				patch.email === undefined
					? supplier.email
					: assertEmail(patch.email),
			phone: patch.phone ?? supplier.phone,
			address: patch.address ?? supplier.address,
			paymentTermDays: patch.paymentTermDays ?? supplier.paymentTermDays,
			leadTimeDays:
				patch.leadTimeDays === undefined
					? supplier.leadTimeDays
					: assertNumber(patch.leadTimeDays, "leadTimeDays", {
							integer: true,
							min: 0,
							max: 365,
						}),
			active: patch.active ?? supplier.active,
			updatedAt: Date.now(),
		};
		this.store.updateSupplier(updated);
		this.audit(
			options,
			updated.tenantId,
			"purchasing.supplier-updated",
			"supplier",
			updated.id,
			this.supplierSnapshot(updated),
			this.supplierSnapshot(supplier),
		);
		return updated;
	}

	deleteSupplier(
		tenantId: string,
		supplierId: string,
		options: CallOptions = {},
	): Supplier {
		const supplier = this.getSupplier(tenantId, supplierId);
		// Every purchasing record that references the supplier blocks
		// deletion — orders alone left quotes/invoices/returns orphaned.
		const inUse =
			this.store
				.listOrders(tenantId)
				.some((order) => order.supplierId === supplier.id) ||
			this.store
				.listReceipts(tenantId)
				.some((receipt) => receipt.supplierId === supplier.id) ||
			this.store
				.listReturns(tenantId)
				.some((entry) => entry.supplierId === supplier.id) ||
			this.store
				.listQuotes(tenantId)
				.some((quote) => quote.supplierId === supplier.id) ||
			this.store
				.listInvoices(tenantId)
				.some((invoice) => invoice.supplierId === supplier.id);
		if (inUse) {
			throw new ApiError(
				"SUPPLIER_IN_USE",
				"Supplier has purchasing records and cannot be deleted; deactivate it instead",
				409,
			);
		}
		const before = this.supplierSnapshot(supplier);
		this.store.deleteSupplier(tenantId, supplier.id);
		this.audit(
			options,
			supplier.tenantId,
			"purchasing.supplier-deleted",
			"supplier",
			supplier.id,
			{ ...before, deleted: true },
			{ ...before, deleted: false },
		);
		return supplier;
	}

	// ── Purchase orders ─────────────────────────────────────────────────

	createPurchaseOrder(
		tenantId: string,
		input: {
			supplierId: string;
			warehouseId: string;
			lines: PurchaseOrderLineInput[];
			expectedDate?: number;
			note?: string;
		},
		options: CallOptions = {},
	): PurchaseOrder {
		const supplier = this.getSupplier(tenantId, input.supplierId);
		if (!supplier.active) {
			throw new ApiError(
				"SUPPLIER_INACTIVE",
				"Supplier is inactive",
				409,
				{ supplierId: supplier.id },
			);
		}
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_ORDER",
				"A purchase order needs at least one line",
				400,
			);
		}
		const lines: PurchaseOrderLine[] = input.lines.map((line) => ({
			sku: normalizeSku(line.sku),
			quantity: assertPositiveQuantity(line.quantity),
			unitCost: assertMoney(line.unitCost, "unitCost"),
			vatRate: assertVatRate(line.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1)),
			receivedQuantity: 0,
			returnedQuantity: 0,
		}));
		let subtotal = 0;
		let vatAmount = 0;
		for (const line of lines) {
			const priced = priceLine(
				line.quantity,
				line.unitCost,
				line.vatRate,
			);
			subtotal += priced.subtotal;
			vatAmount += priced.vatAmount;
		}
		const now = Date.now();
		const sequence = this.store.nextOrderSequence(tenantId);
		const order: PurchaseOrder = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			number: `PO-${String(sequence).padStart(4, "0")}`,
			supplierId: supplier.id,
			warehouseId: input.warehouseId,
			status: "draft",
			lines,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			expectedDate: input.expectedDate,
			note: input.note,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertOrder(order);
		this.audit(
			options,
			order.tenantId,
			"purchasing.order-created",
			"purchase-order",
			order.id,
			this.orderSnapshot(order),
		);
		return order;
	}

	getPurchaseOrder(tenantId: string, orderId: string): PurchaseOrder {
		const order = this.store.findOrder(tenantId, orderId);
		if (!order)
			throw new ApiError(
				"PURCHASE_ORDER_NOT_FOUND",
				"Purchase order not found",
				404,
			);
		return order;
	}

	/**
	 * PO committed value vs goods-receipt received value chart series
	 * by day/week/month/quarter/year. Cancelled POs excluded.
	 */
	getPurchasingTimeSeries(
		tenantId: string,
		input: {
			granularity?: string;
			from?: string;
			to?: string;
			supplierId?: string;
			warehouseId?: string;
			status?: string;
		} = {},
	): PurchasingTimeSeries {
		const tenant = normalizeTenant(tenantId);
		const granularity = assertPurchasingGranularity(input.granularity);
		const range = resolvePurchasingRange(input, granularity);
		const buckets = buildPurchasingBuckets(range, granularity);
		const indexByKey = new Map(buckets.map((b, i) => [b.key, i]));
		const status = assertPurchasingStatus(input.status);
		const data = {
			poValue: buckets.map(() => 0),
			poCount: buckets.map(() => 0),
			receiptValue: buckets.map(() => 0),
			receiptCount: buckets.map(() => 0),
		};
		const add = (series: number[], index: number, amount: number) => {
			series[index] = (series[index] ?? 0) + amount;
		};
		for (const order of this.store.listOrders(tenant)) {
			if (order.status === "cancelled") continue;
			if (order.createdAt < range.from || order.createdAt >= range.to) continue;
			if (input.supplierId && order.supplierId !== input.supplierId) continue;
			if (input.warehouseId && order.warehouseId !== input.warehouseId) continue;
			if (status && order.status !== status) continue;
			const index = indexByKey.get(purchasingBucketKey(order.createdAt, granularity));
			if (index === undefined) continue;
			add(data.poValue, index, order.total);
			add(data.poCount, index, 1);
		}
		for (const receipt of this.store.listReceipts(tenant)) {
			if (receipt.createdAt < range.from || receipt.createdAt >= range.to) continue;
			if (input.supplierId && receipt.supplierId !== input.supplierId) continue;
			if (input.warehouseId && receipt.warehouseId !== input.warehouseId) continue;
			const index = indexByKey.get(purchasingBucketKey(receipt.createdAt, granularity));
			if (index === undefined) continue;
			add(data.receiptValue, index, receipt.total);
			add(data.receiptCount, index, 1);
		}
		const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
		return {
			granularity,
			timezone: "UTC",
			range,
			categories: buckets,
			series: [
				{ key: "poValue", unit: "VND", data: data.poValue },
				{ key: "poCount", unit: "count", data: data.poCount },
				{ key: "receiptValue", unit: "VND", data: data.receiptValue },
				{ key: "receiptCount", unit: "count", data: data.receiptCount },
			],
			totals: {
				poValue: sum(data.poValue),
				poCount: sum(data.poCount),
				receiptValue: sum(data.receiptValue),
				receiptCount: sum(data.receiptCount),
			},
		};
	}

	/** PO value breakdown by supplier/status/warehouse for donut/bar. */
	getPurchasingBreakdown(
		tenantId: string,
		input: { groupBy?: string; from?: string; to?: string; limit?: string } = {},
	): PurchasingBreakdown {
		const tenant = normalizeTenant(tenantId);
		const groupBy = assertPurchasingBreakdownGroup(input.groupBy);
		const range = resolvePurchasingRange(input, "day");
		const limit = assertPurchasingLimit(input.limit);
		const counts = new Map<string, number>();
		let total = 0;
		for (const order of this.store.listOrders(tenant)) {
			if (order.status === "cancelled") continue;
			if (order.createdAt < range.from || order.createdAt >= range.to) continue;
			const key =
				groupBy === "supplier"
					? order.supplierId
					: groupBy === "warehouse"
						? order.warehouseId
						: order.status;
			counts.set(key, (counts.get(key) ?? 0) + order.total);
			total += order.total;
		}
		const statusOrder: readonly string[] = [
			"draft",
			"approved",
			"partially-received",
			"received",
		];
		const keys =
			groupBy === "status"
				? statusOrder.filter((key) => (counts.get(key) ?? 0) > 0)
				: [...counts.keys()]
						.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
						.slice(0, limit);
		const shown = keys.reduce((sum, key) => sum + (counts.get(key) ?? 0), 0);
		const items = keys.map((key) => {
			const value = counts.get(key) ?? 0;
			return {
				key,
				value,
				percent: total === 0 ? 0 : divideTo(value * 100, total, 1),
			};
		});
		if (groupBy !== "status" && total > shown) {
			const value = total - shown;
			items.push({
				key: "__other",
				value,
				percent: total === 0 ? 0 : divideTo(value * 100, total, 1),
			});
		}
		return {
			groupBy,
			range,
			labels: items.map((item) => item.key),
			series: items.map((item) => item.value),
			items,
			total,
		};
	}

	listPurchaseOrders(
		tenantId: string,
		filter: { supplierId?: string; status?: PurchaseOrder["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PurchaseOrder> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listOrders(tenantId)
			.filter((order) => {
				if (
					filter.supplierId !== undefined &&
					order.supplierId !== filter.supplierId
				)
					return false;
				if (
					filter.status !== undefined &&
					order.status !== filter.status
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/** Draft-only edit: supplier/warehouse/lines/expected date/note, totals recomputed. */
	updatePurchaseOrder(
		tenantId: string,
		orderId: string,
		patch: {
			supplierId?: string;
			warehouseId?: string;
			lines?: PurchaseOrderLineInput[];
			expectedDate?: number;
			note?: string;
		},
		options: CallOptions = {},
	): PurchaseOrder {
		const order = this.getPurchaseOrder(tenantId, orderId);
		if (order.status !== "draft") {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				`Only a draft order can be edited (current: ${order.status})`,
				409,
			);
		}
		const supplier =
			patch.supplierId === undefined
				? undefined
				: this.getSupplier(tenantId, patch.supplierId);
		if (supplier && !supplier.active) {
			throw new ApiError(
				"SUPPLIER_INACTIVE",
				"Supplier is inactive",
				409,
				{
					supplierId: supplier.id,
				},
			);
		}
		if (patch.warehouseId !== undefined) {
			this.deps.inventory.getWarehouse(tenantId, patch.warehouseId);
		}
		let lines = order.lines;
		if (patch.lines !== undefined) {
			if (!Array.isArray(patch.lines) || patch.lines.length === 0) {
				throw new ApiError(
					"EMPTY_ORDER",
					"A purchase order needs at least one line",
					400,
				);
			}
			lines = patch.lines.map((line) => ({
				sku: normalizeSku(line.sku),
				quantity: assertPositiveQuantity(line.quantity),
				unitCost: assertMoney(line.unitCost, "unitCost"),
				vatRate: assertVatRate(line.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1)),
				receivedQuantity: 0,
			returnedQuantity: 0,
			}));
		}
		let subtotal = 0;
		let vatAmount = 0;
		for (const line of lines) {
			const priced = priceLine(
				line.quantity,
				line.unitCost,
				line.vatRate,
			);
			subtotal += priced.subtotal;
			vatAmount += priced.vatAmount;
		}
		const updated: PurchaseOrder = {
			...order,
			supplierId: supplier?.id ?? order.supplierId,
			warehouseId: patch.warehouseId ?? order.warehouseId,
			lines,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			expectedDate: patch.expectedDate ?? order.expectedDate,
			note: patch.note ?? order.note,
			updatedAt: Date.now(),
		};
		this.store.updateOrder(updated);
		this.audit(
			options,
			updated.tenantId,
			"purchasing.order-updated",
			"purchase-order",
			updated.id,
			this.orderSnapshot(updated),
			this.orderSnapshot(order),
		);
		return updated;
	}

	/** Only draft/cancelled orders (nothing received, no commitment) can be deleted. */
	deletePurchaseOrder(
		tenantId: string,
		orderId: string,
		options: CallOptions = {},
	): PurchaseOrder {
		const order = this.getPurchaseOrder(tenantId, orderId);
		if (order.status !== "draft" && order.status !== "cancelled") {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				`Only a draft or cancelled order can be deleted (current: ${order.status})`,
				409,
			);
		}
		const before = this.orderSnapshot(order);
		this.store.deleteOrder(tenantId, order.id);
		this.audit(
			options,
			order.tenantId,
			"purchasing.order-deleted",
			"purchase-order",
			order.id,
			{ ...before, deleted: true },
			{ ...before, deleted: false },
		);
		return order;
	}

	approvePurchaseOrder(
		tenantId: string,
		orderId: string,
		options: CallOptions = {},
	): PurchaseOrder {
		const order = this.getPurchaseOrder(tenantId, orderId);
		if (order.status !== "draft") {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				`Only a draft order can be approved (current: ${order.status})`,
				409,
			);
		}
		const updated: PurchaseOrder = {
			...order,
			status: "approved",
			updatedAt: Date.now(),
		};
		this.store.updateOrder(updated);
		const correlationId = options.correlationId ?? createCorrelationId();
		if (options.emitSideEffects !== false) {
			this.audit(
				{ ...options, correlationId },
				updated.tenantId,
				"purchasing.order-approved",
				"purchase-order",
				updated.id,
				this.orderSnapshot(updated),
				this.orderSnapshot(order),
			);
			this.deps.outbox?.append({
				eventId: `pur.order-approved:${updated.id}`,
				type: "pur.order-approved",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					purchaseOrderId: updated.id,
					supplierId: updated.supplierId,
					warehouseId: updated.warehouseId,
					subtotal: updated.subtotal,
					vatAmount: updated.vatAmount,
					total: updated.total,
					lineCount: updated.lines.length,
				},
			});
			void this.deps.outbox?.dispatchPending();
		}
		return updated;
	}

	cancelPurchaseOrder(
		tenantId: string,
		orderId: string,
		options: CallOptions = {},
	): PurchaseOrder {
		const order = this.getPurchaseOrder(tenantId, orderId);
		const received = order.lines.reduce(
			(sum, line) => sum + line.receivedQuantity,
			0,
		);
		if (
			(order.status !== "draft" && order.status !== "approved") ||
			received > 0
		) {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				"Only an unreceived draft/approved order can be cancelled",
				409,
				{
					status: order.status,
					receivedQuantity: received,
				},
			);
		}
		const updated: PurchaseOrder = {
			...order,
			status: "cancelled",
			updatedAt: Date.now(),
		};
		this.store.updateOrder(updated);
		this.audit(
			options,
			updated.tenantId,
			"purchasing.order-cancelled",
			"purchase-order",
			updated.id,
			this.orderSnapshot(updated),
			this.orderSnapshot(order),
		);
		return updated;
	}

	// ── Goods receipts ──────────────────────────────────────────────────

	/**
	 * Receives goods against an approved order. Every line is validated
	 * before any stock moves; stock then enters through the inventory
	 * ledger under one receipt id, the order advances to
	 * partially-received / received, and `pur.goods-received` is appended
	 * to the outbox with a stable event id (the receipt id), so finance
	 * can build the payable and the purchase journal exactly once.
	 */
	receiveGoods(
		tenantId: string,
		orderId: string,
		input: { lines: { sku: string; quantity: number }[] },
		options: CallOptions = {},
	): { receipt: GoodsReceipt; order: PurchaseOrder } {
		const order = this.getPurchaseOrder(tenantId, orderId);
		if (
			order.status !== "approved" &&
			order.status !== "partially-received"
		) {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				`Cannot receive goods for an order in status ${order.status}`,
				409,
			);
		}
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_RECEIPT",
				"A goods receipt needs at least one line",
				400,
			);
		}
		const requested = new Map<string, number>();
		for (const line of input.lines) {
			const sku = normalizeSku(line.sku);
			requested.set(
				sku,
				(requested.get(sku) ?? 0) +
					assertPositiveQuantity(line.quantity),
			);
		}
		// A PO may carry the same SKU on several lines (different costs).
		// Validate and price against the aggregate, then distribute the
		// received quantity across those lines in order — matching only
		// the first line both rejected valid receipts and, in the
		// update below, double-counted receivedQuantity on every line.
		const allocations = new Map<number, number>();
		const receiptLines: {
			sku: string;
			quantity: number;
			unitCost: number;
			vatRate: number;
		}[] = [];
		for (const [sku, quantity] of requested) {
			const lineIndexes = order.lines
				.map((line, index) => ({ line, index }))
				.filter(({ line }) => line.sku === sku);
			if (lineIndexes.length === 0) {
				throw new ApiError(
					"RECEIPT_LINE_NOT_IN_ORDER",
					`SKU was not part of the purchase order: ${sku}`,
					400,
				);
			}
			const ordered = lineIndexes.reduce(
				(sum, { line }) => sum + line.quantity,
				0,
			);
			const alreadyReceived = lineIndexes.reduce(
				(sum, { line }) => sum + line.receivedQuantity,
				0,
			);
			if (alreadyReceived + quantity > ordered) {
				throw new ApiError(
					"RECEIPT_EXCEEDS_ORDER",
					"Received quantity exceeds the ordered quantity",
					409,
					{ sku, ordered, alreadyReceived, requested: quantity },
				);
			}
			let remaining = quantity;
			for (const { line, index } of lineIndexes) {
				if (remaining === 0) break;
				const take = Math.min(
					remaining,
					line.quantity - line.receivedQuantity,
				);
				if (take <= 0) continue;
				allocations.set(index, take);
				receiptLines.push({
					sku,
					quantity: take,
					unitCost: line.unitCost,
					vatRate: line.vatRate,
				});
				remaining -= take;
			}
		}

		const correlationId = options.correlationId ?? createCorrelationId();
		const receiptId = randomUUID();
		let subtotal = 0;
		let vatAmount = 0;
		for (const line of receiptLines) {
			const priced = priceLine(
				line.quantity,
				line.unitCost,
				line.vatRate,
			);
			subtotal += priced.subtotal;
			vatAmount += priced.vatAmount;
		}

		// Pre-flight everything that can refuse before the first
		// stock move: a warehouse/supplier failure mid-loop would
		// leave earlier lines received with no receipt or audit.
		this.deps.inventory.getWarehouse(tenantId, order.warehouseId);
		const supplier = this.getSupplier(tenantId, order.supplierId);

		for (const line of receiptLines) {
			this.deps.inventory.receiveStock(tenantId, {
				warehouseId: order.warehouseId,
				sku: line.sku,
				quantity: line.quantity,
				referenceType: "goods-receipt",
				referenceId: receiptId,
				actorId: options.actorId,
				correlationId,
			});
		}

		const updatedLines = order.lines.map((line, index) => ({
			...line,
			receivedQuantity:
				line.receivedQuantity + (allocations.get(index) ?? 0),
		}));
		const fullyReceived = updatedLines.every(
			(line) => line.receivedQuantity >= line.quantity,
		);
		const updated: PurchaseOrder = {
			...order,
			lines: updatedLines,
			status: fullyReceived ? "received" : "partially-received",
			updatedAt: Date.now(),
		};
		this.store.updateOrder(updated);

		const receipt: GoodsReceipt = {
			id: receiptId,
			tenantId: order.tenantId,
			purchaseOrderId: order.id,
			supplierId: order.supplierId,
			warehouseId: order.warehouseId,
			lines: receiptLines,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			receivedBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertReceipt(receipt);

		if (options.emitSideEffects !== false) {
			this.audit(
				{ ...options, correlationId },
				order.tenantId,
				"purchasing.goods-received",
				"goods-receipt",
				receipt.id,
				{
					...this.orderSnapshot(updated),
					purchaseOrderId: order.id,
					receiptLines: receipt.lines.map((line) => ({ ...line })),
					receiptSubtotal: receipt.subtotal,
					receiptVatAmount: receipt.vatAmount,
					receiptTotal: receipt.total,
				},
				this.orderSnapshot(order),
			);
			this.deps.outbox?.append({
				eventId: `pur.goods-received:${receipt.id}`,
				type: "pur.goods-received",
				tenantId: order.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					purchaseOrderId: order.id,
					receiptId: receipt.id,
					supplierId: order.supplierId,
					warehouseId: order.warehouseId,
					paymentTermDays: supplier.paymentTermDays,
					subtotal: receipt.subtotal,
					vatAmount: receipt.vatAmount,
					total: receipt.total,
					lines: receipt.lines,
				},
			});
			void this.deps.outbox?.dispatchPending();
		}
		return { receipt, order: updated };
	}


	// ── Purchase returns (goods back to the supplier) ─────────────────

	/**
	 * Sends received goods back to the supplier against a PO
	 * (MER-025). Quantity per SKU may never exceed
	 * received − already returned; prices come from the PO lines
	 * (allocated in line order, like receipts). Every line is
	 * validated and stock availability pre-flighted before the
	 * first stock move, so a refusal leaves stock, PO and books
	 * untouched. Stock leaves through the inventory ledger as an
	 * adjustment (not an issue: a return is not demand, and expired
	 * lots — a prime return reason — must be returnable even though
	 * they may never be sold). `pur.goods-returned` then lets
	 * finance offset the payable / book the reverse journal.
	 */
	returnGoods(
		tenantId: string,
		orderId: string,
		input: { lines: { sku: string; quantity: number }[]; reason: string },
		options: CallOptions = {},
	): { purchaseReturn: PurchaseReturn; order: PurchaseOrder } {
		const order = this.getPurchaseOrder(tenantId, orderId);
		if (
			order.status !== "partially-received" &&
			order.status !== "received"
		) {
			throw new ApiError(
				"INVALID_ORDER_STATUS",
				`Cannot return goods for an order in status ${order.status}`,
				409,
			);
		}
		const reason = assertNonEmptyString(input.reason, "reason");
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_RETURN",
				"A purchase return needs at least one line",
				400,
			);
		}
		const requested = new Map<string, number>();
		for (const line of input.lines) {
			const sku = normalizeSku(line.sku);
			requested.set(
				sku,
				(requested.get(sku) ?? 0) +
					assertPositiveQuantity(line.quantity),
			);
		}
		const allocations = new Map<number, number>();
		const returnLines: PurchaseReturn["lines"] = [];
		for (const [sku, quantity] of requested) {
			const lineIndexes = order.lines
				.map((line, index) => ({ line, index }))
				.filter(({ line }) => line.sku === sku);
			if (lineIndexes.length === 0) {
				throw new ApiError(
					"RETURN_LINE_NOT_IN_ORDER",
					`SKU was not part of the purchase order: ${sku}`,
					400,
				);
			}
			const received = lineIndexes.reduce(
				(sum, { line }) => sum + line.receivedQuantity,
				0,
			);
			const alreadyReturned = lineIndexes.reduce(
				(sum, { line }) => sum + (line.returnedQuantity ?? 0),
				0,
			);
			if (alreadyReturned + quantity > received) {
				throw new ApiError(
					"RETURN_EXCEEDS_RECEIVED",
					"Returned quantity exceeds the received quantity",
					409,
					{ sku, received, alreadyReturned, requested: quantity },
				);
			}
			let remaining = quantity;
			for (const { line, index } of lineIndexes) {
				if (remaining === 0) break;
				const take = Math.min(
					remaining,
					line.receivedQuantity - (line.returnedQuantity ?? 0),
				);
				if (take <= 0) continue;
				allocations.set(index, take);
				returnLines.push({
					sku,
					quantity: take,
					unitCost: line.unitCost,
					vatRate: line.vatRate,
				});
				remaining -= take;
			}
		}
		// Pre-flight warehouse, supplier and available stock for
		// every SKU before the first stock move (reserved stock is
		// promised to customers and cannot go back).
		this.deps.inventory.getWarehouse(tenantId, order.warehouseId);
		this.getSupplier(tenantId, order.supplierId);
		for (const [sku, quantity] of requested) {
			const balance = this.deps.inventory.getBalance(
				tenantId,
				order.warehouseId,
				sku,
			);
			if (balance.available < quantity) {
				throw new ApiError(
					"INSUFFICIENT_STOCK",
					`Not enough available stock to return SKU ${sku}`,
					409,
					{
						sku,
						warehouseId: order.warehouseId,
						available: balance.available,
						requested: quantity,
					},
				);
			}
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const returnId = randomUUID();
		let subtotal = 0;
		let vatAmount = 0;
		for (const line of returnLines) {
			const priced = priceLine(line.quantity, line.unitCost, line.vatRate);
			subtotal += priced.subtotal;
			vatAmount += priced.vatAmount;
		}
		for (const line of returnLines) {
			this.deps.inventory.adjustStock(tenantId, {
				warehouseId: order.warehouseId,
				sku: line.sku,
				delta: -line.quantity,
				reason: `supplier-return:${reason}`,
				referenceType: "purchase-return",
				referenceId: returnId,
				actorId: options.actorId,
				correlationId,
			});
		}
		const updated: PurchaseOrder = {
			...order,
			lines: order.lines.map((line, index) => ({
				...line,
				returnedQuantity:
					(line.returnedQuantity ?? 0) + (allocations.get(index) ?? 0),
			})),
			updatedAt: Date.now(),
		};
		this.store.updateOrder(updated);
		const purchaseReturn: PurchaseReturn = {
			id: returnId,
			tenantId: order.tenantId,
			number: `PRT-${String(this.store.nextReturnSequence(tenantId)).padStart(4, "0")}`,
			purchaseOrderId: order.id,
			supplierId: order.supplierId,
			warehouseId: order.warehouseId,
			lines: returnLines,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			reason,
			returnedBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertReturn(purchaseReturn);
		if (options.emitSideEffects !== false) {
			this.audit(
				{ ...options, correlationId },
				order.tenantId,
				"purchasing.goods-returned",
				"purchase-return",
				purchaseReturn.id,
				{
					...this.orderSnapshot(updated),
					purchaseOrderId: order.id,
					returnNumber: purchaseReturn.number,
					reason,
					returnLines: returnLines.map((line) => ({ ...line })),
					returnSubtotal: subtotal,
					returnVatAmount: vatAmount,
					returnTotal: purchaseReturn.total,
				},
				this.orderSnapshot(order),
			);
			this.deps.outbox?.append({
				eventId: `pur.goods-returned:${purchaseReturn.id}`,
				type: "pur.goods-returned",
				tenantId: order.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					purchaseOrderId: order.id,
					returnId: purchaseReturn.id,
					supplierId: order.supplierId,
					warehouseId: order.warehouseId,
					subtotal,
					vatAmount,
					total: purchaseReturn.total,
					reason,
					lines: returnLines,
				},
			});
			void this.deps.outbox?.dispatchPending();
		}
		return { purchaseReturn, order: updated };
	}

	listReturns(
		tenantId: string,
		filter: { purchaseOrderId?: string; supplierId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PurchaseReturn> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listReturns(tenantId)
			.filter(
				(entry) =>
					(filter.purchaseOrderId === undefined ||
						entry.purchaseOrderId === filter.purchaseOrderId) &&
					(filter.supplierId === undefined ||
						entry.supplierId === filter.supplierId),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getReturn(tenantId: string, returnId: string): PurchaseReturn {
		const purchaseReturn = this.store.findReturn(tenantId, returnId);
		if (!purchaseReturn)
			throw new ApiError(
				"PURCHASE_RETURN_NOT_FOUND",
				"Purchase return not found",
				404,
			);
		return purchaseReturn;
	}

	// ── Draft goods receipts (from supplier ASNs) ───────────────────────

	/**
	 * Prepares a draft goods receipt from a supplier-portal ASN
	 * (SUP-03). The draft carries the announced lots and quantities
	 * so the warehouse can verify the physical delivery against it;
	 * stock and payables only move when the real receipt is confirmed
	 * through receiveGoods. Idempotent by ASN id.
	 */
	createDraftReceipt(
		tenantId: string,
		input: {
			purchaseOrderId: string;
			asnId: string;
			lines: DraftGoodsReceiptLine[];
		},
		options: CallOptions = {},
	): DraftGoodsReceipt {
		const existing = this.store.findDraftReceiptByAsn(
			tenantId,
			input.asnId,
		);
		if (existing) return existing;
		const order = this.getPurchaseOrder(tenantId, input.purchaseOrderId);
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_RECEIPT",
				"A draft goods receipt needs at least one line",
				400,
			);
		}
		const lines: DraftGoodsReceiptLine[] = input.lines.map((line) => {
			const sku = normalizeSku(line.sku);
			if (!order.lines.some((entry) => entry.sku === sku)) {
				throw new ApiError(
					"RECEIPT_LINE_NOT_IN_ORDER",
					`SKU was not part of the purchase order: ${sku}`,
					400,
				);
			}
			return {
				sku,
				quantity: assertPositiveQuantity(line.quantity),
				lot: line.lot,
				expiryDate: line.expiryDate,
			};
		});
		const draft: DraftGoodsReceipt = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			asnId: input.asnId,
			purchaseOrderId: order.id,
			supplierId: order.supplierId,
			warehouseId: order.warehouseId,
			lines,
			status: "draft",
			createdAt: Date.now(),
		};
		this.store.insertDraftReceipt(draft);
		this.audit(
			options,
			draft.tenantId,
			"purchasing.draft-receipt-created",
			"draft-goods-receipt",
			draft.id,
			{
				asnId: draft.asnId,
				purchaseOrderId: draft.purchaseOrderId,
				supplierId: draft.supplierId,
				warehouseId: draft.warehouseId,
				status: draft.status,
				lines: draft.lines.map((line) => ({
					sku: line.sku,
					quantity: line.quantity,
					lot: line.lot ?? null,
					expiryDate: line.expiryDate ?? null,
				})),
			},
		);
		return draft;
	}

	listDraftReceipts(
		tenantId: string,
		filter: { purchaseOrderId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<DraftGoodsReceipt> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listDraftReceipts(tenantId)
			.filter(
				(receipt) =>
					filter.purchaseOrderId === undefined ||
					receipt.purchaseOrderId === filter.purchaseOrderId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	listReceipts(
		tenantId: string,
		filter: { purchaseOrderId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<GoodsReceipt> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listReceipts(tenantId)
			.filter(
				(receipt) =>
					filter.purchaseOrderId === undefined ||
					receipt.purchaseOrderId === filter.purchaseOrderId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getReceipt(tenantId: string, receiptId: string): GoodsReceipt {
		const receipt = this.store.findReceipt(tenantId, receiptId);
		if (!receipt)
			throw new ApiError(
				"GOODS_RECEIPT_NOT_FOUND",
				"Goods receipt not found",
				404,
			);
		return receipt;
	}

	// ── Internals ───────────────────────────────────────────────────────

	/** Allowlist snapshots for the audit trail (no tenant/timestamps). */
	private supplierSnapshot(supplier: Supplier): Record<string, unknown> {
		return {
			code: supplier.code,
			name: supplier.name,
			taxCode: supplier.taxCode ?? null,
			contactName: supplier.contactName ?? null,
			email: supplier.email ?? null,
			phone: supplier.phone ?? null,
			address: supplier.address ?? null,
			// termDays: "payment*" keys trip the sensitive-key redactor.
			termDays: supplier.paymentTermDays,
			leadTimeDays: supplier.leadTimeDays ?? null,
			active: supplier.active,
		};
	}

	private orderSnapshot(order: PurchaseOrder): Record<string, unknown> {
		return {
			number: order.number,
			supplierId: order.supplierId,
			warehouseId: order.warehouseId,
			status: order.status,
			lines: order.lines.map((line) => ({ ...line })),
			subtotal: order.subtotal,
			vatAmount: order.vatAmount,
			total: order.total,
			expectedDate: order.expectedDate ?? null,
			note: order.note ?? null,
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "purchasing",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}

// ── Purchasing chart bucketing (UTC calendar buckets) ───────────────

const PURCHASING_GRANULARITIES: readonly PurchasingGranularity[] = [
	"day",
	"week",
	"month",
	"quarter",
	"year",
];
const PURCHASING_MAX_BUCKETS: Record<PurchasingGranularity, number> = {
	day: 366,
	week: 260,
	month: 120,
	quarter: 80,
	year: 50,
};
const PURCHASING_DEFAULT_BUCKETS: Record<PurchasingGranularity, number> = {
	day: 30,
	week: 12,
	month: 12,
	quarter: 8,
	year: 5,
};
const PURCHASING_DAY_MS = 86_400_000;

function assertPurchasingGranularity(
	value: string | undefined,
): PurchasingGranularity {
	if (value === undefined || value === "") return "day";
	if ((PURCHASING_GRANULARITIES as readonly string[]).includes(value)) {
		return value as PurchasingGranularity;
	}
	throw new ApiError(
		"INVALID_GRANULARITY",
		`granularity must be one of ${PURCHASING_GRANULARITIES.join("|")}`,
		400,
	);
}

function assertPurchasingStatus(
	value: string | undefined,
): PurchaseOrderStatus | undefined {
	if (value === undefined || value === "") return undefined;
	const statuses: readonly PurchaseOrderStatus[] = [
		"draft",
		"approved",
		"partially-received",
		"received",
		"cancelled",
	];
	if (!statuses.includes(value as PurchaseOrderStatus)) {
		throw new ApiError(
			"INVALID_STATUS",
			`status must be one of ${statuses.join("|")}`,
			400,
		);
	}
	return value as PurchaseOrderStatus;
}

function assertPurchasingBreakdownGroup(
	value: string | undefined,
): PurchasingBreakdownGroup {
	if (value === undefined || value === "") return "supplier";
	const groups: readonly PurchasingBreakdownGroup[] = [
		"supplier",
		"status",
		"warehouse",
	];
	if (!groups.includes(value as PurchasingBreakdownGroup)) {
		throw new ApiError(
			"INVALID_GROUP_BY",
			`groupBy must be one of ${groups.join("|")}`,
			400,
		);
	}
	return value as PurchasingBreakdownGroup;
}

function assertPurchasingLimit(value: string | undefined): number {
	if (value === undefined || value === "") return 10;
	const limit = Number(value);
	if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
		throw new ApiError("INVALID_LIMIT", "limit must be 1..50", 400);
	}
	return limit;
}

function parsePurchasingBound(
	value: string | undefined,
	field: "from" | "to",
): number | undefined {
	if (value === undefined || value.trim() === "") return undefined;
	const text = value.trim();
	if (/^\d+$/.test(text)) return Number(text);
	if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
		const ms = Date.parse(`${text}T00:00:00.000Z`);
		if (
			!Number.isFinite(ms) ||
			new Date(ms).toISOString().slice(0, 10) !== text
		) {
			throw new ApiError("INVALID_DATE", `${field} is not a real date`, 400);
		}
		return field === "to" ? ms + PURCHASING_DAY_MS : ms;
	}
	const ms = Date.parse(text);
	if (!Number.isFinite(ms)) {
		throw new ApiError(
			"INVALID_DATE",
			`${field} must be YYYY-MM-DD, ISO datetime, or epoch ms`,
			400,
		);
	}
	return ms;
}

function purchasingBucketStart(ms: number, g: PurchasingGranularity): number {
	const d = new Date(ms);
	const y = d.getUTCFullYear();
	const m = d.getUTCMonth();
	switch (g) {
		case "day":
			return Date.UTC(y, m, d.getUTCDate());
		case "week": {
			const day = Date.UTC(y, m, d.getUTCDate());
			return day - ((new Date(day).getUTCDay() + 6) % 7) * PURCHASING_DAY_MS;
		}
		case "month":
			return Date.UTC(y, m, 1);
		case "quarter":
			return Date.UTC(y, Math.floor(m / 3) * 3, 1);
		case "year":
			return Date.UTC(y, 0, 1);
	}
}

function nextPurchasingBucket(start: number, g: PurchasingGranularity): number {
	const d = new Date(start);
	const y = d.getUTCFullYear();
	const m = d.getUTCMonth();
	switch (g) {
		case "day":
			return start + PURCHASING_DAY_MS;
		case "week":
			return start + 7 * PURCHASING_DAY_MS;
		case "month":
			return Date.UTC(y, m + 1, 1);
		case "quarter":
			return Date.UTC(y, m + 3, 1);
		case "year":
			return Date.UTC(y + 1, 0, 1);
	}
}

function previousPurchasingBucket(
	start: number,
	g: PurchasingGranularity,
): number {
	const d = new Date(start);
	const y = d.getUTCFullYear();
	const m = d.getUTCMonth();
	switch (g) {
		case "day":
			return start - PURCHASING_DAY_MS;
		case "week":
			return start - 7 * PURCHASING_DAY_MS;
		case "month":
			return Date.UTC(y, m - 1, 1);
		case "quarter":
			return Date.UTC(y, m - 3, 1);
		case "year":
			return Date.UTC(y - 1, 0, 1);
	}
}

function purchasingBucketKey(ms: number, g: PurchasingGranularity): string {
	const start = purchasingBucketStart(ms, g);
	const iso = new Date(start).toISOString();
	if (g === "day" || g === "week") return iso.slice(0, 10);
	if (g === "month") return iso.slice(0, 7);
	if (g === "year") return iso.slice(0, 4);
	return `${iso.slice(0, 4)}-Q${Math.floor(new Date(start).getUTCMonth() / 3) + 1}`;
}

function resolvePurchasingRange(
	input: { from?: string; to?: string },
	g: PurchasingGranularity,
): { from: number; to: number } {
	let to = parsePurchasingBound(input.to, "to");
	let from = parsePurchasingBound(input.from, "from");
	if (to === undefined) {
		to = nextPurchasingBucket(purchasingBucketStart(Date.now(), g), g);
	}
	if (from === undefined) {
		from = to;
		for (let i = 0; i < PURCHASING_DEFAULT_BUCKETS[g]; i++) {
			from = previousPurchasingBucket(from, g);
		}
	}
	if (from >= to) {
		throw new ApiError("INVALID_RANGE", "from must be before to", 400);
	}
	return {
		from: purchasingBucketStart(from, g),
		to: nextPurchasingBucket(purchasingBucketStart(to - 1, g), g),
	};
}

function buildPurchasingBuckets(
	range: { from: number; to: number },
	g: PurchasingGranularity,
): { key: string; label: string; bucketStart: number }[] {
	const buckets: { key: string; label: string; bucketStart: number }[] = [];
	let start = purchasingBucketStart(range.from, g);
	while (start < range.to) {
		if (buckets.length >= PURCHASING_MAX_BUCKETS[g]) {
			throw new ApiError(
				"INVALID_RANGE",
				`range exceeds ${PURCHASING_MAX_BUCKETS[g]} ${g} buckets`,
				400,
			);
		}
		const d = new Date(start);
		const dd = String(d.getUTCDate()).padStart(2, "0");
		const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
		const label =
			g === "day" || g === "week"
				? `${dd}/${mm}`
				: g === "month"
					? `${mm}/${d.getUTCFullYear()}`
					: g === "quarter"
						? `Q${Math.floor(d.getUTCMonth() / 3) + 1}/${d.getUTCFullYear()}`
						: `${d.getUTCFullYear()}`;
		buckets.push({
			key: purchasingBucketKey(start, g),
			label,
			bucketStart: start,
		});
		start = nextPurchasingBucket(start, g);
	}
	return buckets;
}
