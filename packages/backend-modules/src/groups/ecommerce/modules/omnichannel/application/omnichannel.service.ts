import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import { AccountingService } from "../../../../finance/modules/accounting/public";
import { CustomerCrmService } from "../../../../sales/modules/customer-crm/public";
import { CHANNEL_TYPES } from "../domain/omnichannel";
import type {
    ChannelAvailability,
    ChannelType,
    ImportedOrder,
    ImportedOrderLine,
    SalesChannel,
} from "../domain/omnichannel";
import type { OmnichannelStore } from "./omnichannel-store";

export interface OmnichannelServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    inventory: CatalogInventoryService;
    accounting: AccountingService;
    crm: CustomerCrmService;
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

const DEFAULT_VAT_RATE = 0.1;

function normalizeSku(value: unknown): string {
    return assertNonEmptyString(value, "sku").toUpperCase();
}

function priceLine(
    quantity: number,
    unitPrice: number,
    vatRate: number,
): ImportedOrderLine {
    const subtotal = quantity * unitPrice;
    const vatAmount = Math.round(subtotal * vatRate);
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
            name: assertNonEmptyString(input.name, "name"),
            warehouseId: input.warehouseId,
            stockBuffer,
            active: true,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertChannel(channel);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: channel.tenantId,
                actorId: options.actorId ?? "system",
                action: "omni.channel-created",
                objectType: "sales-channel",
                objectId: channel.id,
                correlationId: options.correlationId,
                after: {
                    type: channel.type,
                    name: channel.name,
                    warehouseId: channel.warehouseId,
                },
            });
        }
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
        filter: { type?: ChannelType; active?: boolean } = {},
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
                return true;
            })
            .sort((a, b) => a.createdAt - b.createdAt);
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
                    ? assertNonEmptyString(patch.name, "name")
                    : channel.name,
            warehouseId: patch.warehouseId ?? channel.warehouseId,
            stockBuffer: patch.stockBuffer ?? channel.stockBuffer,
            active: patch.active ?? channel.active,
            updatedAt: Date.now(),
        };
        this.store.updateChannel(updated);
        return updated;
    }

    /** What the channel may still sell, per SKU, read live from INV. */
    getChannelAvailability(
        tenantId: string,
        channelId: string,
    ): ChannelAvailability[] {
        const channel = this.getChannel(tenantId, channelId);
        const balances = this.deps.inventory.listBalances(
            tenantId,
            { warehouseId: channel.warehouseId },
            { page: 1, pageSize: 200 },
        );
        return balances.items.map((balance) => ({
            sku: balance.sku,
            onHand: balance.onHand,
            available: balance.available,
            buffer: channel.stockBuffer,
            channelAvailable: Math.max(
                0,
                balance.available - channel.stockBuffer,
            ),
        }));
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
            const vatRate = line.vatRate ?? DEFAULT_VAT_RATE;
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
        }
        this.deps.accounting.postSalesRevenue(
            tenantId,
            {
                orderId: externalOrderId,
                paymentMethod: "bank-transfer",
                goodsAmount: subtotal,
                vatAmount,
            },
            { actorId: options.actorId, correlationId, emitSideEffects: false },
        );
        this.deps.crm.recordPurchase(
            tenantId,
            { customerId: customer.id, orderId: order.id, total: order.total },
            { actorId: options.actorId, correlationId, emitSideEffects: false },
        );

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
            this.deps.audit?.append({
                tenantId: order.tenantId,
                actorId: options.actorId ?? "system",
                action: "omni.order-imported",
                objectType: "omni-order",
                objectId: order.id,
                correlationId,
                after: {
                    channelId: channel.id,
                    externalOrderId,
                    total: order.total,
                },
            });
        }
        return { order, duplicated: false };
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
        filter: { channelId?: string; customerId?: string } = {},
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
}
