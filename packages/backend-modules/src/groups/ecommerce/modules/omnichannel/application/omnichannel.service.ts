import { randomUUID } from "node:crypto";
import {
	applyRate,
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
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import { AccountingService } from "../../../../finance/modules/accounting/public";
import { CustomerCrmService } from "../../../../sales/modules/customer-crm/public";
import { CHANNEL_TYPES } from "../domain/omnichannel";
import type {
	ChannelAvailability,
	ChannelFeeReport,
	ChannelFeeStatement,
	ChannelFeeStatus,
	ChannelPrice,
	ChannelType,
	ImportedOrder,
	ImportedOrderLine,
	PreOrder,
	PreOrderFulfillment,
	PriceChangeLogEntry,
	PriceDriftEntry,
	PriceSyncPolicy,
	PriceSyncRun,
	SalesChannel,
} from "../domain/omnichannel";
import type { OmnichannelStore } from "./omnichannel-store";

/**
 * OMNI-PRICE-01 master-price seam: the master price list lives in
 * the catalog module (variant prices); omnichannel only reads it
 * through this lookup, the same seam pattern catalog-inventory uses
 * for SKU condition data. Without a wired lookup every compared
 * price reports `no-master-price` and nothing is auto-corrected.
 */
export interface MasterPriceLookup {
	resolveMasterPrice(
		tenantId: string,
		sku: string,
	): Promise<number | undefined>;
}

export interface OmnichannelServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	inventory: CatalogInventoryService;
	accounting: AccountingService;
	crm: CustomerCrmService;
	/** OMNI-PRICE-01: master prices from the catalog module. */
	masterPrices?: MasterPriceLookup;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface ImportOrderLineInput {
	sku: string;
	quantity: number;
	unitPrice: number;
	vatRate?: number;
}

export interface ImportOrderInput {
	channelId: string;
	externalOrderId: string;
	/** Existing CRM customer id, when the channel knows it. */
	customerId?: string;
	/** Otherwise a customer is created from these details... */
	customer?: { name: string; phone?: string; email?: string };
	lines: ImportOrderLineInput[];
}


/** OMNI-UP26: one marketplace fee-statement row (JSON import). */
export interface ChannelFeeRowInput {
	externalOrderId: string;
	/** Marketplace fee charged for the order (integer VND, >= 0). */
	feeAmount: number;
	/** Amount the marketplace actually paid out (integer VND, >= 0). */
	payoutAmount: number;
}

export interface ImportChannelFeesResult {
	channelId: string;
	imported: number;
	/** Rows already present from an earlier import (idempotent replay). */
	duplicated: number;
	matched: number;
	discrepancy: number;
	unmatched: number;
	statements: ChannelFeeStatement[];
}

/** OMNI-UP26: default |discrepancy| still treated as matched (VND). */
export const DEFAULT_FEE_TOLERANCE_AMOUNT = 1_000;

function assertFeeAmount(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_FEE_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
			{ field },
		);
	}
	return value;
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

/** GAP-08: how long a pre-order holds stock when the caller sets no deadline. */

export interface CreatePreOrderInput {
	/** Existing CRM customer id. */
	customerId: string;
	/** Store/warehouse holding the stock; defaults to the channel's warehouse. */
	warehouseId?: string;
	channelId?: string;
	sku: string;
	quantity: number;
	unitPrice: number;
	/** Deposit already taken (integer VND). Defaults to 0. */
	depositAmount?: number;
	/** Defaults to "store-pickup" (click & collect). */
	fulfillment?: PreOrderFulfillment;
	/** Hold length in days from creation (default 3). */
	holdDays?: number;
	/** Absolute hold deadline (epoch ms); wins over holdDays. */
	holdUntil?: number;
}

/** Six-digit pickup code derived from a UUID, shown to the customer. */
function generatePickupCode(): string {
	const digits = randomUUID().replace(/\D/g, "");
	const value = Number.parseInt(digits.slice(0, 6) || "0", 10);
	return String(100_000 + (value % 900_000));
}

function normalizeSku(value: unknown): string {
	return assertNonEmptyString(value, "sku").toUpperCase();
}

function priceLine(
	quantity: number,
	unitPrice: number,
	vatRate: number,
): ImportedOrderLine {
	const subtotal = quantity * unitPrice;
	const vatAmount = applyRate(subtotal, vatRate);
	return {
		sku: "",
		quantity,
		unitPrice,
		vatRate,
		subtotal,
		vatAmount,
		total: subtotal + vatAmount,
	};
}

/**
 * Omnichannel application service (OMNI). Registers external sales
 * channels, derives the stock each channel may sell from the inventory
 * ledger (available minus the channel buffer), and imports external
 * orders exactly once per (channel, externalOrderId): the import
 * issues stock through INV, posts revenue through the accounting
 * module's sales-revenue helper keyed by the external order id, and
 * records the purchase in CRM — mirroring the POS checkout pipeline
 * at service level, without a POS shift (channel orders belong to no
 * cashier session).
 */
export class OmnichannelService {
	constructor(
		private readonly store: OmnichannelStore,
		private readonly deps: OmnichannelServiceDeps,
	) {}

	// ── Channels ────────────────────────────────────────────────────────

	createChannel(
		tenantId: string,
		input: {
			type: ChannelType;
			name: string;
			warehouseId: string;
			stockBuffer?: number;
		},
		options: CallOptions = {},
	): SalesChannel {
		if (!CHANNEL_TYPES.includes(input.type)) {
			throw new ApiError(
				"INVALID_CHANNEL_TYPE",
				`type must be one of: ${CHANNEL_TYPES.join(", ")}`,
				400,
			);
		}
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		const stockBuffer = input.stockBuffer ?? 0;
		if (!Number.isInteger(stockBuffer) || stockBuffer < 0) {
			throw new ApiError(
				"INVALID_STOCK_BUFFER",
				"stockBuffer must be a non-negative integer",
				400,
			);
		}
		const now = Date.now();
		const channel: SalesChannel = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			type: input.type,
			name: assertNonEmptyString(input.name, "name", { maxLength: 255 }),
			warehouseId: input.warehouseId,
			stockBuffer,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertChannel(channel);
		this.audit(
			options,
			channel.tenantId,
			"omni.channel-created",
			"sales-channel",
			channel.id,
			this.channelSnapshot(channel),
		);
		return channel;
	}

	getChannel(tenantId: string, channelId: string): SalesChannel {
		const channel = this.store.findChannel(tenantId, channelId);
		if (!channel)
			throw new ApiError(
				"CHANNEL_NOT_FOUND",
				"Sales channel not found",
				404,
			);
		return channel;
	}

	listChannels(
		tenantId: string,
		filter: { type?: ChannelType; active?: boolean; search?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SalesChannel> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listChannels(tenantId)
			.filter((channel) => {
				if (filter.type !== undefined && channel.type !== filter.type)
					return false;
				if (
					filter.active !== undefined &&
					channel.active !== filter.active
				)
					return false;
				return matchesSearch(filter.search, [
					channel.id,
					channel.name,
					channel.warehouseId,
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

	updateChannel(
		tenantId: string,
		channelId: string,
		patch: {
			name?: string;
			warehouseId?: string;
			stockBuffer?: number;
			active?: boolean;
		},
		options: CallOptions = {},
	): SalesChannel {
		const channel = this.getChannel(tenantId, channelId);
		if (patch.warehouseId !== undefined)
			this.deps.inventory.getWarehouse(tenantId, patch.warehouseId);
		if (
			patch.stockBuffer !== undefined &&
			(!Number.isInteger(patch.stockBuffer) || patch.stockBuffer < 0)
		) {
			throw new ApiError(
				"INVALID_STOCK_BUFFER",
				"stockBuffer must be a non-negative integer",
				400,
			);
		}
		const updated: SalesChannel = {
			...channel,
			name:
				patch.name !== undefined
					? assertNonEmptyString(patch.name, "name", {
							maxLength: 255,
						})
					: channel.name,
			warehouseId: patch.warehouseId ?? channel.warehouseId,
			stockBuffer: patch.stockBuffer ?? channel.stockBuffer,
			active: patch.active ?? channel.active,
			updatedAt: Date.now(),
		};
		this.store.updateChannel(updated);
		this.audit(
			options,
			updated.tenantId,
			"omni.channel-updated",
			"sales-channel",
			updated.id,
			this.channelSnapshot(updated),
			this.channelSnapshot(channel),
		);
		return updated;
	}

	/**
	 * What the channel may still sell, per SKU, read live from INV.
	 * Every balance page is folded in — capping at the first page
	 * would silently drop SKUs past it from the stock sync. An
	 * inactive channel may sell nothing, so its sync quantity is 0
	 * even though the warehouse still holds stock.
	 */
	getChannelAvailability(
		tenantId: string,
		channelId: string,
	): ChannelAvailability[] {
		const channel = this.getChannel(tenantId, channelId);
		const rows: ChannelAvailability[] = [];
		for (let page = 1; ; page += 1) {
			const balances = this.deps.inventory.listBalances(
				tenantId,
				{ warehouseId: channel.warehouseId },
				{ page, pageSize: 200 },
			);
			for (const balance of balances.items) {
				rows.push({
					sku: balance.sku,
					onHand: balance.onHand,
					available: balance.available,
					buffer: channel.stockBuffer,
					channelAvailable: channel.active
						? Math.max(0, balance.available - channel.stockBuffer)
						: 0,
				});
			}
			if (balances.items.length === 0 || rows.length >= balances.total)
				break;
		}
		return rows;
	}

	// ── Order import ────────────────────────────────────────────────────

	/**
	 * Imports one normalised external order. The (channel,
	 * externalOrderId) pair is the idempotency key: a retried import
	 * returns the original internal order flagged `duplicated` and moves
	 * no stock, posts no revenue and grants no points a second time.
	 *
	 * For a fresh import the whole demand is availability-checked first
	 * (INV available minus the channel buffer); only then is stock
	 * issued, revenue posted (ACC sales-revenue helper, reference = the
	 * external order id) and the purchase recorded in CRM, all under one
	 * correlation id.
	 */
	importOrder(
		tenantId: string,
		input: ImportOrderInput,
		options: CallOptions = {},
	): { order: ImportedOrder; duplicated: boolean } {
		const channel = this.getChannel(tenantId, input.channelId);
		const externalOrderId = assertNonEmptyString(
			input.externalOrderId,
			"externalOrderId",
		);
		const existing = this.store.findOrderByExternal(
			tenantId,
			channel.id,
			externalOrderId,
		);
		if (existing) return { order: existing, duplicated: true };
		if (!channel.active) {
			throw new ApiError(
				"CHANNEL_INACTIVE",
				`Channel is inactive: ${channel.name}`,
				409,
			);
		}
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_ORDER",
				"An imported order needs at least one line",
				400,
			);
		}
		const lines: ImportedOrderLine[] = input.lines.map((line) => {
			if (!line || typeof line !== "object") {
				throw new ApiError(
					"INVALID_LINE",
					"Each order line must be an object",
					400,
				);
			}
			if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
				throw new ApiError(
					"INVALID_QUANTITY",
					"quantity must be a positive integer",
					400,
				);
			}
			if (!Number.isInteger(line.unitPrice) || line.unitPrice < 0) {
				throw new ApiError(
					"INVALID_AMOUNT",
					"unitPrice must be a non-negative integer amount (VND)",
					400,
				);
			}
			const vatRate = line.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
			if (typeof vatRate !== "number" || vatRate < 0 || vatRate > 1) {
				throw new ApiError(
					"INVALID_VAT_RATE",
					"vatRate must be between 0 and 1",
					400,
				);
			}
			return {
				...priceLine(line.quantity, line.unitPrice, vatRate),
				sku: normalizeSku(line.sku),
			};
		});

		const demand = new Map<string, number>();
		for (const line of lines)
			demand.set(line.sku, (demand.get(line.sku) ?? 0) + line.quantity);
		for (const [sku, quantity] of demand) {
			const balance = this.deps.inventory.getBalance(
				tenantId,
				channel.warehouseId,
				sku,
			);
			const channelAvailable = Math.max(
				0,
				balance.available - channel.stockBuffer,
			);
			if (channelAvailable < quantity) {
				throw new ApiError(
					"INSUFFICIENT_CHANNEL_STOCK",
					`Channel stock is insufficient for SKU ${sku}`,
					409,
					{
						sku,
						warehouseId: channel.warehouseId,
						channelAvailable,
						requested: quantity,
					},
				);
			}
			// Expired-lot units count in `available` but issueStock
			// refuses them; surface that here, before a customer or
			// order record exists, instead of mid-issue rollback.
			this.deps.inventory.assertSellable(
				tenantId,
				channel.warehouseId,
				sku,
				quantity,
			);
		}

		const customer = this.resolveCustomer(tenantId, input, options);
		const correlationId = options.correlationId ?? createCorrelationId();
		const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
		const vatAmount = lines.reduce((sum, line) => sum + line.vatAmount, 0);
		const order: ImportedOrder = {
			id: randomUUID(),
			tenantId: channel.tenantId,
			channelId: channel.id,
			externalOrderId,
			customerId: customer.id,
			warehouseId: channel.warehouseId,
			lines,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			status: "imported",
			createdAt: Date.now(),
		};
		this.store.insertOrder(order);

		// Compensating rollback: if any leg fails after stock was
		// issued, return the issued units and drop the imported order
		// so a retry starts clean instead of finding a half-imported
		// order that blocks re-import while stock/revenue disagree.
		const issued: [string, number][] = [];
		try {
			for (const [sku, quantity] of demand) {
				this.deps.inventory.issueStock(tenantId, {
					warehouseId: channel.warehouseId,
					sku,
					quantity,
					referenceType: "omni-order",
					referenceId: order.id,
					actorId: options.actorId,
					correlationId,
					emitSideEffects: false,
				});
				issued.push([sku, quantity]);
			}
			this.deps.crm.recordPurchase(
				tenantId,
				{
					customerId: customer.id,
					orderId: order.id,
					total: order.total,
				},
				{
					actorId: options.actorId,
					correlationId,
					emitSideEffects: false,
				},
			);
			this.deps.accounting.postSalesRevenue(
				tenantId,
				{
					orderId: externalOrderId,
					paymentMethod: "bank-transfer",
					goodsAmount: subtotal,
					vatAmount,
				},
				{
					actorId: options.actorId,
					correlationId,
					emitSideEffects: false,
				},
			);
		} catch (error) {
			for (const [sku, quantity] of issued) {
				try {
					this.deps.inventory.returnStock(tenantId, {
						warehouseId: channel.warehouseId,
						sku,
						quantity,
						referenceType: "omni-order-rollback",
						referenceId: order.id,
						actorId: options.actorId,
						correlationId,
						emitSideEffects: false,
					});
				} catch {
					// Best-effort compensation; the original error wins.
				}
			}
			this.store.removeOrder(tenantId, order.id);
			throw error;
		}

		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `omni.order-imported:${channel.id}:${externalOrderId}`,
				type: "omni.order-imported",
				tenantId: order.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					channelId: channel.id,
					channelType: channel.type,
					externalOrderId,
					orderId: order.id,
					customerId: customer.id,
					warehouseId: channel.warehouseId,
					subtotal,
					vatAmount,
					total: order.total,
					lineCount: lines.length,
					lines: lines.map((line) => ({
						sku: line.sku,
						quantity: line.quantity,
					})),
				},
			});
			this.audit(
				{ ...options, correlationId },
				order.tenantId,
				"omni.order-imported",
				"omni-order",
				order.id,
				{
					channelId: channel.id,
					externalOrderId,
					customerId: order.customerId,
					warehouseId: order.warehouseId,
					status: order.status,
					subtotal: order.subtotal,
					vatAmount: order.vatAmount,
					total: order.total,
					lineCount: order.lines.length,
					lines: order.lines.map((line) => ({
						sku: line.sku,
						quantity: line.quantity,
						unitPrice: line.unitPrice,
					})),
				},
			);
		}
		return { order, duplicated: false };
	}

	// ── Pre-orders & click & collect (GAP-08 + GAP-11) ─────────────────

	/**
	 * Creates a pre-order and immediately tries to hold the stock: when
	 * the INV ledger has enough available units at the store, they are
	 * reserved through INV's own reserve mechanism with the pre-order
	 * id as the movement reference (idempotent — the status gate in
	 * tryReserve means a pre-order is only ever reserved once). When
	 * stock is short the pre-order stays `pending` until a later
	 * reserve attempt succeeds or the hold deadline lapses.
	 */
	createPreOrder(
		tenantId: string,
		input: CreatePreOrderInput,
		options: CallOptions = {},
	): PreOrder {
		const sku = normalizeSku(input.sku);
		if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
			throw new ApiError(
				"INVALID_QUANTITY",
				"quantity must be a positive integer",
				400,
			);
		}
		if (!Number.isInteger(input.unitPrice) || input.unitPrice < 0) {
			throw new ApiError(
				"INVALID_AMOUNT",
				"unitPrice must be a non-negative integer amount (VND)",
				400,
			);
		}
		const depositAmount = input.depositAmount ?? 0;
		if (
			!Number.isInteger(depositAmount) ||
			depositAmount < 0 ||
			depositAmount > input.quantity * input.unitPrice
		) {
			throw new ApiError(
				"INVALID_DEPOSIT",
				"depositAmount must be an integer between 0 and the pre-order total",
				400,
			);
		}
		const fulfillment = input.fulfillment ?? "store-pickup";
		if (fulfillment !== "store-pickup" && fulfillment !== "delivery") {
			throw new ApiError(
				"INVALID_FULFILLMENT",
				"fulfillment must be store-pickup or delivery",
				400,
			);
		}
		let warehouseId = input.warehouseId;
		if (input.channelId) {
			const channel = this.getChannel(tenantId, input.channelId);
			if (!channel.active) {
				throw new ApiError(
					"CHANNEL_INACTIVE",
					`Channel is inactive: ${channel.name}`,
					409,
				);
			}
			if (
				warehouseId !== undefined &&
				warehouseId !== channel.warehouseId
			) {
				throw new ApiError(
					"PREORDER_WAREHOUSE_MISMATCH",
					"warehouseId must be the channel's warehouse",
					400,
				);
			}
			warehouseId = channel.warehouseId;
		}
		if (!warehouseId) {
			throw new ApiError(
				"INVALID_WAREHOUSE",
				"warehouseId is required when no channelId is given",
				400,
			);
		}
		this.deps.inventory.getWarehouse(tenantId, warehouseId);
		const customer = this.deps.crm.resolveCustomer(
			tenantId,
			input.customerId,
		);
		const now = Date.now();
		if (
			input.holdDays !== undefined &&
			(!Number.isInteger(input.holdDays) || input.holdDays <= 0)
		) {
			throw new ApiError(
				"INVALID_HOLD",
				"holdDays must be a positive integer",
				400,
			);
		}
		const holdUntil =
			input.holdUntil ??
			now + (input.holdDays ?? getNumberSetting(tenantId, "omnichannel.preorderHoldDays", 3)) * DAY_MS;
		if (holdUntil <= now) {
			throw new ApiError(
				"INVALID_HOLD",
				"holdUntil must be in the future",
				400,
			);
		}
		const preOrder: PreOrder = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			customerId: customer.id,
			warehouseId,
			channelId: input.channelId,
			sku,
			quantity: input.quantity,
			unitPrice: input.unitPrice,
			depositAmount,
			fulfillment,
			status: "pending",
			holdUntil,
			pickupCode: generatePickupCode(),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertPreOrder(preOrder);
		this.audit(
			options,
			preOrder.tenantId,
			"omni.preorder-created",
			"omni-preorder",
			preOrder.id,
			this.preOrderSnapshot(preOrder),
		);
		return this.tryReserve(preOrder, options);
	}

	getPreOrder(tenantId: string, preOrderId: string): PreOrder {
		const preOrder = this.store.findPreOrder(tenantId, preOrderId);
		if (!preOrder)
			throw new ApiError(
				"PREORDER_NOT_FOUND",
				"Pre-order not found",
				404,
			);
		return preOrder;
	}

	listPreOrders(
		tenantId: string,
		filter: {
			customerId?: string;
			channelId?: string;
			status?: PreOrder["status"];
			search?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PreOrder> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPreOrders(tenantId)
			.filter((preOrder) => {
				if (
					filter.customerId !== undefined &&
					preOrder.customerId !== filter.customerId
				)
					return false;
				if (
					filter.channelId !== undefined &&
					preOrder.channelId !== filter.channelId
				)
					return false;
				if (
					filter.status !== undefined &&
					preOrder.status !== filter.status
				)
					return false;
				return matchesSearch(filter.search, [
					preOrder.id,
					preOrder.sku,
					preOrder.customerId,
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
	 * Retries the stock hold for a pending pre-order (e.g. after a goods
	 * receipt). Idempotent: a pre-order that already holds stock is
	 * returned unchanged.
	 */
	reservePreOrder(
		tenantId: string,
		preOrderId: string,
		options: CallOptions = {},
	): PreOrder {
		const preOrder = this.getPreOrder(tenantId, preOrderId);
		if (
			preOrder.status === "reserved" ||
			preOrder.status === "ready-for-pickup"
		)
			return preOrder;
		if (preOrder.status !== "pending") {
			throw new ApiError(
				"PREORDER_NOT_RESERVABLE",
				`Pre-order in status ${preOrder.status} cannot be reserved`,
				409,
				{ status: preOrder.status },
			);
		}
		return this.tryReserve(preOrder, options);
	}

	/** Cancels a pre-order, releasing its stock hold when it has one. */
	cancelPreOrder(
		tenantId: string,
		preOrderId: string,
		options: CallOptions = {},
	): PreOrder {
		const preOrder = this.getPreOrder(tenantId, preOrderId);
		if (preOrder.status === "cancelled") return preOrder;
		if (preOrder.status === "picked-up") {
			throw new ApiError(
				"PREORDER_ALREADY_PICKED_UP",
				"A picked-up pre-order cannot be cancelled",
				409,
			);
		}
		if (preOrder.status === "expired") return preOrder;
		const correlationId = options.correlationId ?? createCorrelationId();
		if (
			preOrder.status === "reserved" ||
			preOrder.status === "ready-for-pickup"
		) {
			this.releaseHold(preOrder, correlationId, options);
		}
		const updated: PreOrder = {
			...preOrder,
			status: "cancelled",
			cancelledAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updatePreOrder(updated);
		this.audit(
			options,
			updated.tenantId,
			"omni.preorder-cancelled",
			"omni-preorder",
			updated.id,
			this.preOrderSnapshot(updated),
			this.preOrderSnapshot(preOrder),
		);
		return updated;
	}

	/**
	 * GAP-11 click & collect hand-over. The customer presents the
	 * pickup code; on a match the hold is released and the units are
	 * issued out of the store under the pre-order reference. The
	 * status gate makes confirmation idempotent: a second confirmation
	 * returns the stored record and issues nothing again.
	 */
	confirmPickup(
		tenantId: string,
		preOrderId: string,
		input: { pickupCode: string },
		options: CallOptions = {},
	): PreOrder {
		const preOrder = this.getPreOrder(tenantId, preOrderId);
		if (preOrder.status === "picked-up") return preOrder;
		if (preOrder.status !== "ready-for-pickup") {
			throw new ApiError(
				"PREORDER_NOT_READY",
				`Pre-order in status ${preOrder.status} is not ready for pickup`,
				409,
				{ status: preOrder.status },
			);
		}
		if (
			assertNonEmptyString(input.pickupCode, "pickupCode") !==
			preOrder.pickupCode
		) {
			throw new ApiError(
				"INVALID_PICKUP_CODE",
				"Pickup code does not match this pre-order",
				403,
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		this.releaseHold(preOrder, correlationId, options);
		try {
			this.deps.inventory.issueStock(tenantId, {
				warehouseId: preOrder.warehouseId,
				sku: preOrder.sku,
				quantity: preOrder.quantity,
				referenceType: "omni-preorder-pickup",
				referenceId: preOrder.id,
				actorId: options.actorId,
				correlationId,
				emitSideEffects: false,
			});
		} catch (error) {
			// Put the hold back so the pre-order stays ready-for-pickup
			// and a retry does not release units it no longer holds.
			try {
				this.deps.inventory.reserveStock(tenantId, {
					warehouseId: preOrder.warehouseId,
					sku: preOrder.sku,
					quantity: preOrder.quantity,
					referenceType: "omni-preorder",
					referenceId: preOrder.id,
					actorId: options.actorId,
					correlationId,
					emitSideEffects: false,
				});
			} catch {
				// Best-effort compensation; the original error wins.
			}
			throw error;
		}
		const updated: PreOrder = {
			...preOrder,
			status: "picked-up",
			pickedUpAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updatePreOrder(updated);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `omni.order-picked-up:${updated.id}`,
				type: "omni.order-picked-up",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					preOrderId: updated.id,
					customerId: updated.customerId,
					warehouseId: updated.warehouseId,
					channelId: updated.channelId,
					sku: updated.sku,
					quantity: updated.quantity,
				},
			});
			this.audit(
				{ ...options, correlationId },
				updated.tenantId,
				"omni.preorder-picked-up",
				"omni-preorder",
				updated.id,
				this.preOrderSnapshot(updated),
				this.preOrderSnapshot(preOrder),
			);
		}
		return updated;
	}

	/**
	 * Expires every pre-order whose hold deadline has passed, releasing
	 * any stock hold first. Safe to call repeatedly: expired records
	 * are terminal and never re-processed.
	 */
	expireOverduePreOrders(
		tenantId: string,
		options: CallOptions = {},
	): PreOrder[] {
		const now = Date.now();
		const expired: PreOrder[] = [];
		for (const preOrder of this.store.listPreOrders(tenantId)) {
			if (
				(preOrder.status !== "pending" &&
					preOrder.status !== "reserved" &&
					preOrder.status !== "ready-for-pickup") ||
				preOrder.holdUntil >= now
			)
				continue;
			const correlationId =
				options.correlationId ?? createCorrelationId();
			if (preOrder.status !== "pending")
				this.releaseHold(preOrder, correlationId, options);
			const updated: PreOrder = {
				...preOrder,
				status: "expired",
				updatedAt: now,
			};
			this.store.updatePreOrder(updated);
			expired.push(updated);
			this.audit(
				options,
				updated.tenantId,
				"omni.preorder-expired",
				"omni-preorder",
				updated.id,
				this.preOrderSnapshot(updated),
				this.preOrderSnapshot(preOrder),
			);
		}
		return expired;
	}

	/**
	 * Holds the pre-order's units through the INV ledger when enough
	 * stock is available; a no-op in every other state, so callers can
	 * retry freely. A store-pickup hold flips straight to
	 * ready-for-pickup and announces it on the outbox.
	 */
	private tryReserve(preOrder: PreOrder, options: CallOptions): PreOrder {
		if (preOrder.status !== "pending") return preOrder;
		const balance = this.deps.inventory.getBalance(
			preOrder.tenantId,
			preOrder.warehouseId,
			preOrder.sku,
		);
		// A channel pre-order sells from the channel allocation, so
		// the channel buffer stays held back exactly as in order
		// import; reserving into the buffer would oversell it.
		const buffer = preOrder.channelId
			? (this.store.findChannel(preOrder.tenantId, preOrder.channelId)
					?.stockBuffer ?? 0)
			: 0;
		if (balance.available - buffer < preOrder.quantity) return preOrder;
		try {
			// Never hold expired-lot units: pickup issue would refuse
			// them after the hold was released, stranding the order.
			this.deps.inventory.assertSellable(
				preOrder.tenantId,
				preOrder.warehouseId,
				preOrder.sku,
				preOrder.quantity,
			);
		} catch (error) {
			if (error instanceof ApiError) return preOrder;
			throw error;
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		this.deps.inventory.reserveStock(preOrder.tenantId, {
			warehouseId: preOrder.warehouseId,
			sku: preOrder.sku,
			quantity: preOrder.quantity,
			referenceType: "omni-preorder",
			referenceId: preOrder.id,
			actorId: options.actorId,
			correlationId,
			emitSideEffects: false,
		});
		const now = Date.now();
		const isPickup = preOrder.fulfillment === "store-pickup";
		const updated: PreOrder = {
			...preOrder,
			status: isPickup ? "ready-for-pickup" : "reserved",
			reservedAt: now,
			readyAt: isPickup ? now : undefined,
			updatedAt: now,
		};
		this.store.updatePreOrder(updated);
		if (options.emitSideEffects !== false) {
			this.audit(
				{ ...options, correlationId },
				updated.tenantId,
				"omni.preorder-reserved",
				"omni-preorder",
				updated.id,
				this.preOrderSnapshot(updated),
				this.preOrderSnapshot(preOrder),
			);
			if (isPickup) {
				this.deps.outbox?.append({
					eventId: `omni.order-ready-for-pickup:${updated.id}`,
					type: "omni.order-ready-for-pickup",
					tenantId: updated.tenantId,
					correlationId,
					actorId: options.actorId,
					payload: {
						preOrderId: updated.id,
						customerId: updated.customerId,
						warehouseId: updated.warehouseId,
						channelId: updated.channelId,
						sku: updated.sku,
						quantity: updated.quantity,
					},
				});
			}
		}
		return updated;
	}

	/** Releases the INV hold placed by tryReserve (same reference). */
	private releaseHold(
		preOrder: PreOrder,
		correlationId: string,
		options: CallOptions,
	): void {
		this.deps.inventory.releaseStock(preOrder.tenantId, {
			warehouseId: preOrder.warehouseId,
			sku: preOrder.sku,
			quantity: preOrder.quantity,
			referenceType: "omni-preorder",
			referenceId: preOrder.id,
			actorId: options.actorId,
			correlationId,
			emitSideEffects: false,
		});
	}

	private resolveCustomer(
		tenantId: string,
		input: ImportOrderInput,
		options: CallOptions,
	): { id: string } {
		if (input.customerId) {
			return this.deps.crm.resolveCustomer(tenantId, input.customerId);
		}
		if (input.customer?.name) {
			return this.deps.crm.createCustomer(
				tenantId,
				{
					type: "individual",
					name: input.customer.name,
					phone: input.customer.phone,
					email: input.customer.email,
				},
				{
					actorId: options.actorId,
					correlationId: options.correlationId,
					emitSideEffects: false,
				},
			);
		}
		return this.deps.crm.getOrCreateWalkIn(tenantId);
	}

	getOrder(tenantId: string, orderId: string): ImportedOrder {
		const order = this.store.findOrder(tenantId, orderId);
		if (!order)
			throw new ApiError(
				"OMNI_ORDER_NOT_FOUND",
				"Imported order not found",
				404,
			);
		return order;
	}

	listOrders(
		tenantId: string,
		filter: {
			channelId?: string;
			customerId?: string;
			search?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ImportedOrder> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listOrders(tenantId)
			.filter((order) => {
				if (
					filter.channelId !== undefined &&
					order.channelId !== filter.channelId
				)
					return false;
				if (
					filter.customerId !== undefined &&
					order.customerId !== filter.customerId
				)
					return false;
				return matchesSearch(filter.search, [
					order.id,
					order.externalOrderId,
					order.customerId,
					...order.lines.map((l) => l.sku),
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
	// ── OMNI-UP26: marketplace fee statement reconciliation ─────────────

	/**
	 * Imports a marketplace fee/payout statement (JSON rows) and
	 * reconciles each row against the imported order with the same
	 * externalOrderId on this channel. Expected payout is
	 * order.total - feeAmount; |payout - expected| within
	 * toleranceAmount (default 1,000 VND) is matched, beyond it is a
	 * discrepancy, and a row with no imported order is unmatched.
	 * Re-importing the same (channelId, externalOrderId) is idempotent:
	 * the first statement stands and the row counts as duplicated.
	 */
	importChannelFeeStatement(
		tenantId: string,
		input: {
			channelId: string;
			rows: ChannelFeeRowInput[];
			toleranceAmount?: number;
		},
		options: CallOptions = {},
	): ImportChannelFeesResult {
		const channel = this.getChannel(tenantId, input.channelId);
		if (!Array.isArray(input.rows) || input.rows.length === 0) {
			throw new ApiError(
				"INVALID_FEE_STATEMENT",
				"rows must be a non-empty array of {externalOrderId, feeAmount, payoutAmount}",
				400,
			);
		}
		const tolerance =
			input.toleranceAmount === undefined
				? getNumberSetting(tenantId, "omnichannel.feeToleranceVnd", DEFAULT_FEE_TOLERANCE_AMOUNT)
				: assertFeeAmount(input.toleranceAmount, "toleranceAmount");
		// Validate every row before writing any of them.
		const rows = input.rows.map((row) => ({
			externalOrderId: assertNonEmptyString(
				row?.externalOrderId,
				"rows[].externalOrderId",
			),
			feeAmount: assertFeeAmount(row?.feeAmount, "rows[].feeAmount"),
			payoutAmount: assertFeeAmount(
				row?.payoutAmount,
				"rows[].payoutAmount",
			),
		}));
		const statements: ChannelFeeStatement[] = [];
		let duplicated = 0;
		for (const row of rows) {
			const existing = this.store.findFeeStatement(
				tenantId,
				channel.id,
				row.externalOrderId,
			);
			if (existing) {
				duplicated += 1;
				statements.push(existing);
				continue;
			}
			const order = this.store.findOrderByExternal(
				tenantId,
				channel.id,
				row.externalOrderId,
			);
			let statement: ChannelFeeStatement;
			if (!order) {
				statement = {
					id: randomUUID(),
					tenantId: channel.tenantId,
					channelId: channel.id,
					externalOrderId: row.externalOrderId,
					feeAmount: row.feeAmount,
					payoutAmount: row.payoutAmount,
					status: "unmatched",
					importedAt: Date.now(),
				};
			} else {
				const expectedPayout = order.total - row.feeAmount;
				const discrepancyAmount = row.payoutAmount - expectedPayout;
				statement = {
					id: randomUUID(),
					tenantId: channel.tenantId,
					channelId: channel.id,
					externalOrderId: row.externalOrderId,
					orderId: order.id,
					orderTotal: order.total,
					feeAmount: row.feeAmount,
					payoutAmount: row.payoutAmount,
					expectedPayout,
					discrepancyAmount,
					status:
						Math.abs(discrepancyAmount) <= tolerance
							? "matched"
							: "discrepancy",
					importedAt: Date.now(),
				};
			}
			this.store.insertFeeStatement(statement);
			statements.push(statement);
		}
		const count = (status: ChannelFeeStatus) =>
			statements.filter((s) => s.status === status).length;
		const result: ImportChannelFeesResult = {
			channelId: channel.id,
			imported: statements.length - duplicated,
			duplicated,
			matched: count("matched"),
			discrepancy: count("discrepancy"),
			unmatched: count("unmatched"),
			statements,
		};
		this.audit(
			options,
			channel.tenantId,
			"omnichannel.fee-statement-imported",
			"sales-channel",
			channel.id,
			{
				channelId: channel.id,
				imported: result.imported,
				duplicated: result.duplicated,
				matched: result.matched,
				discrepancy: result.discrepancy,
				unmatched: result.unmatched,
				toleranceAmount: tolerance,
				totalFees: statements.reduce((sum, row) => sum + row.feeAmount, 0),
				totalPayout: statements.reduce(
					(sum, row) => sum + row.payoutAmount,
					0,
				),
			},
		);
		return result;
	}

	listChannelFeeStatements(
		tenantId: string,
		filter: { channelId?: string; status?: ChannelFeeStatus } = {},
	): ChannelFeeStatement[] {
		return this.store
			.listFeeStatements(tenantId)
			.filter(
				(s) =>
					(filter.channelId === undefined ||
						s.channelId === filter.channelId) &&
					(filter.status === undefined || s.status === filter.status),
			)
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.importedAt - a.importedAt);
	}

	/** OMNI-UP26: total fees / payouts / discrepancies, optionally per channel. */
	getChannelFeeReport(
		tenantId: string,
		filter: { channelId?: string } = {},
	): ChannelFeeReport {
		const statements = this.listChannelFeeStatements(tenantId, filter);
		const sum = (pick: (s: ChannelFeeStatement) => number) =>
			statements.reduce((total, s) => total + pick(s), 0);
		return {
			channelId: filter.channelId,
			statementCount: statements.length,
			matchedCount: statements.filter((s) => s.status === "matched")
				.length,
			discrepancyCount: statements.filter(
				(s) => s.status === "discrepancy",
			).length,
			unmatchedCount: statements.filter((s) => s.status === "unmatched")
				.length,
			totalFees: sum((s) => s.feeAmount),
			totalPayout: sum((s) => s.payoutAmount),
			totalExpectedPayout: sum((s) => s.expectedPayout ?? 0),
			totalDiscrepancy: sum((s) => s.discrepancyAmount ?? 0),
			totalAbsoluteDiscrepancy: sum((s) =>
				Math.abs(s.discrepancyAmount ?? 0),
			),
		};
	}

	// ── OMNI-PRICE-01: channel price lists & price sync ─────────────────

	/**
	 * Sets (creates or replaces) the price of one SKU on one channel.
	 * Every change is written to the price change log with its
	 * before/after values (OMNI-PRICE-01 audit requirement).
	 */
	setChannelPrice(
		tenantId: string,
		channelId: string,
		input: { sku: string; price: number },
		options: CallOptions = {},
	): ChannelPrice {
		const channel = this.getChannel(tenantId, channelId);
		const sku = assertNonEmptyString(input.sku, "sku").toUpperCase();
		if (!Number.isInteger(input.price) || input.price < 0) {
			throw new ApiError(
				"INVALID_PRICE",
				"price must be a non-negative integer amount (VND)",
				400,
			);
		}
		const now = Date.now();
		const existing = this.store.findChannelPrice(tenantId, channel.id, sku);
		const record: ChannelPrice = existing
			? { ...existing, price: input.price, updatedAt: now }
			: {
					id: randomUUID(),
					tenantId: tenantId.trim().toLowerCase(),
					channelId: channel.id,
					sku,
					price: input.price,
					createdAt: now,
					updatedAt: now,
				};
		this.store.upsertChannelPrice(record);
		const correlationId = options.correlationId ?? createCorrelationId();
		if (!existing || existing.price !== input.price) {
			this.store.insertPriceChangeLog({
				id: randomUUID(),
				tenantId: record.tenantId,
				channelId: channel.id,
				sku,
				oldPrice: existing?.price,
				newPrice: input.price,
				source: "manual",
				correlationId,
				createdAt: now,
			});
		}
		this.audit(
			{ ...options, correlationId },
			record.tenantId,
			"omnichannel.channel-price-set",
			"channel-price",
			record.id,
			{ channelId: channel.id, sku, price: input.price },
			{ channelId: channel.id, sku, price: existing?.price ?? null },
		);
		return record;
	}

	listChannelPrices(
		tenantId: string,
		filter: { channelId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ChannelPrice> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listChannelPrices(tenantId)
			.filter(
				(entry) =>
					filter.channelId === undefined ||
					entry.channelId === filter.channelId,
			)
			.sort((a, b) => a.sku.localeCompare(b.sku));
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getPriceSyncPolicy(tenantId: string): PriceSyncPolicy {
		const stored = this.store.getPriceSyncPolicy(tenantId);
		if (stored) return stored;
		// Price-drift tolerance is an operator setting
		// (omnichannel.priceDriftThresholdPercent, percent) until a
		// policy is stored explicitly; clamped to the policy bounds
		// so a bad stored value can never widen tolerance silently.
		const threshold = getNumberSetting(
			tenantId,
			"omnichannel.priceDriftThresholdPercent",
			0,
		);
		return {
			mode: "report-only",
			driftThresholdPercent: Math.min(100, Math.max(0, threshold)),
		};
	}

	private assertPriceSyncPolicy(policy: PriceSyncPolicy): PriceSyncPolicy {
		if (
			!policy ||
			(policy.mode !== "report-only" && policy.mode !== "apply-master")
		) {
			throw new ApiError(
				"INVALID_PRICE_SYNC_MODE",
				"mode must be report-only or apply-master",
				400,
			);
		}
		if (
			typeof policy.driftThresholdPercent !== "number" ||
			!Number.isFinite(policy.driftThresholdPercent) ||
			policy.driftThresholdPercent < 0 ||
			policy.driftThresholdPercent > 100
		) {
			throw new ApiError(
				"INVALID_DRIFT_THRESHOLD",
				"driftThresholdPercent must be between 0 and 100",
				400,
			);
		}
		return policy;
	}

	setPriceSyncPolicy(
		tenantId: string,
		policy: PriceSyncPolicy,
		options: CallOptions = {},
	): PriceSyncPolicy {
		this.assertPriceSyncPolicy(policy);
		const previousPolicy = this.getPriceSyncPolicy(tenantId);
		this.store.setPriceSyncPolicy(tenantId, policy);
		this.audit(
			options,
			tenantId.trim().toLowerCase(),
			"omnichannel.price-sync-policy-set",
			"price-sync-policy",
			tenantId.trim().toLowerCase(),
			{ ...policy },
			{ ...previousPolicy },
		);
		return policy;
	}

	/** Compares one channel price against the catalog master price. */
	private async evaluatePrice(
		tenantId: string,
		entry: ChannelPrice,
		policy: PriceSyncPolicy,
	): Promise<PriceDriftEntry> {
		const masterPrice = await this.deps.masterPrices?.resolveMasterPrice(
			tenantId,
			entry.sku,
		);
		if (
			masterPrice === undefined ||
			!Number.isInteger(masterPrice) ||
			masterPrice < 0
		) {
			// A malformed master price is no master price: report it,
			// never let apply-master write it onto a channel.
			return {
				channelId: entry.channelId,
				sku: entry.sku,
				channelPrice: entry.price,
				status: "no-master-price",
			};
		}
		const driftPercent =
			masterPrice === 0
				? entry.price === 0
					? 0
					: 100
				: (Math.abs(entry.price - masterPrice) / masterPrice) * 100;
		const drifted =
			entry.price !== masterPrice &&
			driftPercent > policy.driftThresholdPercent;
		return {
			channelId: entry.channelId,
			sku: entry.sku,
			channelPrice: entry.price,
			masterPrice,
			driftPercent,
			status: drifted ? "drifted" : "in-sync",
		};
	}

	/**
	 * OMNI-PRICE-01 drift report: the current channel prices compared
	 * against the master price list, without changing anything and
	 * without recording a run.
	 */
	async getPriceDrift(
		tenantId: string,
		filter: { channelId?: string } = {},
	): Promise<PriceDriftEntry[]> {
		if (filter.channelId !== undefined)
			this.getChannel(tenantId, filter.channelId);
		const policy = this.getPriceSyncPolicy(tenantId);
		const prices = this.store
			.listChannelPrices(tenantId)
			.filter(
				(entry) =>
					filter.channelId === undefined ||
					entry.channelId === filter.channelId,
			)
			.sort((a, b) => a.sku.localeCompare(b.sku));
		const entries: PriceDriftEntry[] = [];
		for (const entry of prices) {
			entries.push(await this.evaluatePrice(tenantId, entry, policy));
		}
		return entries;
	}

	/**
	 * OMNI-PRICE-01 sync run: evaluates every channel price (or one
	 * channel's) against the master list. Under the `apply-master`
	 * policy each drifted price is rewritten to the master price and
	 * the change is logged with the run id; under `report-only`
	 * nothing is rewritten. The run itself is stored, so drift
	 * history is auditable.
	 */
	async runPriceSync(
		tenantId: string,
		input: { channelId?: string; policy?: PriceSyncPolicy } = {},
		options: CallOptions = {},
	): Promise<PriceSyncRun> {
		if (input.channelId !== undefined)
			this.getChannel(tenantId, input.channelId);
		const policy =
			input.policy !== undefined
				? this.assertPriceSyncPolicy(input.policy)
				: this.getPriceSyncPolicy(tenantId);
		const correlationId = options.correlationId ?? createCorrelationId();
		const run: PriceSyncRun = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			policy,
			channelId: input.channelId,
			checked: 0,
			drifted: 0,
			corrected: 0,
			entries: [],
			correlationId,
			createdAt: Date.now(),
		};
		const prices = this.store
			.listChannelPrices(tenantId)
			.filter(
				(entry) =>
					input.channelId === undefined ||
					entry.channelId === input.channelId,
			)
			.sort((a, b) => a.sku.localeCompare(b.sku));
		for (const entry of prices) {
			const evaluated = await this.evaluatePrice(tenantId, entry, policy);
			run.checked += 1;
			if (evaluated.status === "drifted") {
				run.drifted += 1;
				if (policy.mode === "apply-master") {
					const corrected: ChannelPrice = {
						...entry,
						price: evaluated.masterPrice!,
						updatedAt: Date.now(),
					};
					this.store.upsertChannelPrice(corrected);
					this.store.insertPriceChangeLog({
						id: randomUUID(),
						tenantId: run.tenantId,
						channelId: entry.channelId,
						sku: entry.sku,
						oldPrice: entry.price,
						newPrice: evaluated.masterPrice!,
						source: "price-sync",
						runId: run.id,
						correlationId,
						createdAt: Date.now(),
					});
					run.corrected += 1;
					evaluated.status = "corrected";
					this.audit(
						{ ...options, correlationId },
						run.tenantId,
						"omnichannel.channel-price-corrected",
						"channel-price",
						entry.id,
						{
							channelId: entry.channelId,
							sku: entry.sku,
							price: evaluated.masterPrice!,
							runId: run.id,
						},
						{
							channelId: entry.channelId,
							sku: entry.sku,
							price: entry.price,
							runId: run.id,
						},
					);
				}
			}
			run.entries.push(evaluated);
		}
		this.store.insertPriceSyncRun(run);
		this.audit(
			{ ...options, correlationId },
			run.tenantId,
			"omnichannel.price-sync-run",
			"price-sync-run",
			run.id,
			{
				channelId: run.channelId ?? null,
				checked: run.checked,
				drifted: run.drifted,
				corrected: run.corrected,
				mode: policy.mode,
				driftThresholdPercent: policy.driftThresholdPercent,
			},
		);
		return run;
	}

	listPriceChangeLog(
		tenantId: string,
		filter: { channelId?: string; sku?: string; search?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PriceChangeLogEntry> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPriceChangeLog(tenantId)
			.filter(
				(entry) =>
					filter.channelId === undefined ||
					entry.channelId === filter.channelId,
			)
			.filter(
				(entry) =>
					filter.sku === undefined ||
					entry.sku === filter.sku.trim().toUpperCase(),
			)
			.filter((entry) => matchesSearch(filter.search, [entry.sku]))
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Audit (before/after allowlist snapshots) ────────────────────

	/** Allowlist snapshot: no tenant/timestamps, no secrets. */
	private channelSnapshot(channel: SalesChannel): Record<string, unknown> {
		return {
			type: channel.type,
			name: channel.name,
			warehouseId: channel.warehouseId,
			stockBuffer: channel.stockBuffer,
			active: channel.active,
		};
	}

	/**
	 * Allowlist snapshot. `pickupCode` is a customer credential and is
	 * deliberately never written to the audit trail.
	 */
	private preOrderSnapshot(preOrder: PreOrder): Record<string, unknown> {
		return {
			status: preOrder.status,
			customerId: preOrder.customerId,
			warehouseId: preOrder.warehouseId,
			channelId: preOrder.channelId ?? null,
			sku: preOrder.sku,
			quantity: preOrder.quantity,
			unitPrice: preOrder.unitPrice,
			depositAmount: preOrder.depositAmount,
			fulfillment: preOrder.fulfillment,
			holdUntil: preOrder.holdUntil,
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
			module: "omnichannel",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
