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
import { HrmPayrollService } from "../../../../people/modules/hrm-payroll/public";
import type {
    CodRemittance,
    CodSummary,
    Delivery,
    DeliverySourceType,
    DeliveryStatus,
} from "../domain/delivery-cod";
import type { DeliveryCodStore } from "./delivery-cod-store";

export interface DeliveryCodServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    hrm?: HrmPayrollService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

const SOURCE_TYPES: readonly DeliverySourceType[] = [
    "pos-order",
    "b2b-order",
    "omni-order",
];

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

function shipperMatches(
    delivery: Delivery,
    shipper: { shipperId?: string; shipperName?: string },
): boolean {
    if (shipper.shipperId !== undefined) {
        return delivery.shipperId === shipper.shipperId;
    }
    if (shipper.shipperName !== undefined) {
        return delivery.shipperName === shipper.shipperName;
    }
    return false;
}

/**
 * Delivery & COD application service (LOG). A delivery never owns
 * the sale — it references a POS, B2B or omnichannel order and drives
 * the transport lifecycle around it. Delivery is also the COD moment:
 * a successful drop on a COD order flips the cash to "collected" in
 * the shipper's hands, and remittances reconcile what the shipper
 * hands back against what the deliveries say they collected.
 */
export class DeliveryCodService {
    constructor(
        private readonly store: DeliveryCodStore,
        private readonly deps: DeliveryCodServiceDeps = {},
    ) {}

    // ── Deliveries ──────────────────────────────────────────────────────

    createDelivery(
        tenantId: string,
        input: {
            sourceType: DeliverySourceType;
            sourceId: string;
            address: string;
            shippingFee?: number;
            codAmount?: number;
            shipperId?: string;
            shipperName?: string;
        },
        options: CallOptions = {},
    ): Delivery {
        if (!SOURCE_TYPES.includes(input.sourceType)) {
            throw new ApiError(
                "INVALID_SOURCE_TYPE",
                "sourceType must be pos-order, b2b-order or omni-order",
                400,
            );
        }
        const sourceId = assertNonEmptyString(input.sourceId, "sourceId");
        const address = assertNonEmptyString(input.address, "address");
        const shippingFee = assertMoney(input.shippingFee ?? 0, "shippingFee");
        const codAmount = assertMoney(input.codAmount ?? 0, "codAmount");
        if (input.shipperId) this.assertShipper(tenantId, input.shipperId);
        const now = Date.now();
        const sequence = this.store.nextDeliverySequence(tenantId);
        const delivery: Delivery = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            number: `DL-${String(sequence).padStart(4, "0")}`,
            sourceType: input.sourceType,
            sourceId,
            shipperId: input.shipperId,
            shipperName: input.shipperName,
            address,
            shippingFee,
            codAmount,
            status: "created",
            codStatus: codAmount > 0 ? "pending" : "none",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertDelivery(delivery);
        this.audit(
            tenantId,
            options,
            "delivery-cod.delivery-created",
            delivery.id,
            {
                number: delivery.number,
                sourceType: delivery.sourceType,
                sourceId,
                codAmount,
            },
        );
        return delivery;
    }

    listDeliveries(
        tenantId: string,
        filter: {
            sourceType?: DeliverySourceType;
            sourceId?: string;
            status?: DeliveryStatus;
            shipperId?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Delivery> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listDeliveries(tenantId)
            .filter((delivery) => {
                if (
                    filter.sourceType !== undefined &&
                    delivery.sourceType !== filter.sourceType
                )
                    return false;
                if (
                    filter.sourceId !== undefined &&
                    delivery.sourceId !== filter.sourceId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    delivery.status !== filter.status
                )
                    return false;
                if (
                    filter.shipperId !== undefined &&
                    delivery.shipperId !== filter.shipperId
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

    getDelivery(tenantId: string, deliveryId: string): Delivery {
        const delivery = this.store.findDelivery(tenantId, deliveryId);
        if (!delivery) {
            throw new ApiError("DELIVERY_NOT_FOUND", "Delivery not found", 404);
        }
        return delivery;
    }

    assignShipper(
        tenantId: string,
        deliveryId: string,
        input: { shipperId?: string; shipperName?: string },
        options: CallOptions = {},
    ): Delivery {
        const delivery = this.getDelivery(tenantId, deliveryId);
        if (delivery.status !== "created" && delivery.status !== "picked") {
            throw new ApiError(
                "DELIVERY_NOT_ASSIGNABLE",
                `Delivery in status ${delivery.status} cannot be reassigned`,
                409,
                { deliveryId, status: delivery.status },
            );
        }
        if (!input.shipperId && !input.shipperName) {
            throw new ApiError(
                "SHIPPER_REQUIRED",
                "shipperId or shipperName is required",
                400,
            );
        }
        if (input.shipperId) this.assertShipper(tenantId, input.shipperId);
        const updated: Delivery = {
            ...delivery,
            shipperId: input.shipperId,
            shipperName: input.shipperName,
            updatedAt: Date.now(),
        };
        this.store.updateDelivery(updated);
        this.audit(
            tenantId,
            options,
            "delivery-cod.shipper-assigned",
            updated.id,
            {
                shipperId: updated.shipperId,
                shipperName: updated.shipperName,
            },
        );
        return updated;
    }

    markPicked(
        tenantId: string,
        deliveryId: string,
        options: CallOptions = {},
    ): Delivery {
        const delivery = this.getDelivery(tenantId, deliveryId);
        if (delivery.status !== "created") {
            throw new ApiError(
                "DELIVERY_NOT_PICKABLE",
                `Delivery in status ${delivery.status} cannot be picked up`,
                409,
                { deliveryId, status: delivery.status },
            );
        }
        const updated: Delivery = {
            ...delivery,
            status: "picked",
            pickedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateDelivery(updated);
        this.audit(tenantId, options, "delivery-cod.picked", updated.id, {});
        return updated;
    }

    markDispatched(
        tenantId: string,
        deliveryId: string,
        options: CallOptions = {},
    ): Delivery {
        const delivery = this.getDelivery(tenantId, deliveryId);
        if (delivery.status !== "picked") {
            throw new ApiError(
                "DELIVERY_NOT_DISPATCHABLE",
                `Delivery in status ${delivery.status} cannot be dispatched`,
                409,
                { deliveryId, status: delivery.status },
            );
        }
        const updated: Delivery = {
            ...delivery,
            status: "in-transit",
            updatedAt: Date.now(),
        };
        this.store.updateDelivery(updated);
        this.audit(
            tenantId,
            options,
            "delivery-cod.dispatched",
            updated.id,
            {},
        );
        return updated;
    }

    /**
     * A successful delivery records its proof (who received the goods,
     * when) and, on a COD order, flips the cash to collected in the
     * shipper's hands. Delivering twice returns the delivery
     * untouched, so neither event can fire twice.
     */
    markDelivered(
        tenantId: string,
        deliveryId: string,
        input: { receiverName: string; note?: string },
        options: CallOptions = {},
    ): Delivery {
        const delivery = this.getDelivery(tenantId, deliveryId);
        if (delivery.status === "delivered") return delivery;
        if (delivery.status !== "in-transit") {
            throw new ApiError(
                "DELIVERY_NOT_DELIVERABLE",
                `Delivery in status ${delivery.status} cannot be delivered`,
                409,
                { deliveryId, status: delivery.status },
            );
        }
        const receiverName = assertNonEmptyString(
            input.receiverName,
            "receiverName",
        );
        const now = Date.now();
        const correlationId = options.correlationId ?? createCorrelationId();
        const updated: Delivery = {
            ...delivery,
            status: "delivered",
            deliveredAt: now,
            proof: { receiverName, receivedAt: now, note: input.note },
            codStatus: delivery.codAmount > 0 ? "collected" : "none",
            updatedAt: now,
        };
        this.store.updateDelivery(updated);
        if (options.emitSideEffects !== false) {
            this.audit(
                tenantId,
                options,
                "delivery-cod.delivered",
                updated.id,
                {
                    receiverName,
                    codAmount: updated.codAmount,
                },
            );
            this.deps.outbox?.append({
                eventId: `log.delivery-completed:${updated.id}`,
                type: "log.delivery-completed",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    deliveryId: updated.id,
                    sourceType: updated.sourceType,
                    sourceId: updated.sourceId,
                    codAmount: updated.codAmount,
                },
            });
            if (updated.codAmount > 0) {
                this.deps.outbox?.append({
                    eventId: `log.cod-collected:${updated.id}`,
                    type: "log.cod-collected",
                    tenantId: updated.tenantId,
                    correlationId,
                    actorId: options.actorId,
                    payload: {
                        deliveryId: updated.id,
                        shipperId: updated.shipperId,
                        amount: updated.codAmount,
                    },
                });
            }
        }
        return updated;
    }

    markFailed(
        tenantId: string,
        deliveryId: string,
        input: { reason: string },
        options: CallOptions = {},
    ): Delivery {
        const delivery = this.getDelivery(tenantId, deliveryId);
        if (delivery.status !== "picked" && delivery.status !== "in-transit") {
            throw new ApiError(
                "DELIVERY_NOT_FAILABLE",
                `Delivery in status ${delivery.status} cannot be marked failed`,
                409,
                { deliveryId, status: delivery.status },
            );
        }
        const updated: Delivery = {
            ...delivery,
            status: "failed",
            failureReason: assertNonEmptyString(input.reason, "reason"),
            updatedAt: Date.now(),
        };
        this.store.updateDelivery(updated);
        this.audit(tenantId, options, "delivery-cod.failed", updated.id, {
            reason: updated.failureReason,
        });
        return updated;
    }

    markReturned(
        tenantId: string,
        deliveryId: string,
        options: CallOptions = {},
    ): Delivery {
        const delivery = this.getDelivery(tenantId, deliveryId);
        if (delivery.status !== "failed" && delivery.status !== "in-transit") {
            throw new ApiError(
                "DELIVERY_NOT_RETURNABLE",
                `Delivery in status ${delivery.status} cannot be marked returned`,
                409,
                { deliveryId, status: delivery.status },
            );
        }
        const updated: Delivery = {
            ...delivery,
            status: "returned",
            updatedAt: Date.now(),
        };
        this.store.updateDelivery(updated);
        this.audit(tenantId, options, "delivery-cod.returned", updated.id, {});
        return updated;
    }

    // ── COD reconciliation ──────────────────────────────────────────────

    getCodSummary(
        tenantId: string,
        shipper: { shipperId?: string; shipperName?: string },
    ): CodSummary {
        const deliveries = this.store
            .listDeliveries(tenantId)
            .filter((delivery) => shipperMatches(delivery, shipper));
        let collected = 0;
        let remitted = 0;
        for (const delivery of deliveries) {
            if (delivery.codStatus === "collected") {
                collected += delivery.codAmount;
            } else if (delivery.codStatus === "remitted") {
                collected += delivery.codAmount;
                remitted += delivery.codAmount;
            }
        }
        return {
            shipperId: shipper.shipperId,
            shipperName: shipper.shipperName,
            collected,
            remitted,
            outstanding: collected - remitted,
            deliveryCount: deliveries.length,
        };
    }

    /**
     * Records one remittance: the shipper hands back the COD cash for
     * a set of deliveries. Every listed delivery must be in the
     * collected state for this shipper; the recorded difference
     * (remitted - expected) is what the reconciliation must explain.
     */
    createRemittance(
        tenantId: string,
        input: {
            shipperId?: string;
            shipperName?: string;
            deliveryIds: string[];
            remittedAmount: number;
        },
        options: CallOptions = {},
    ): CodRemittance {
        if (!input.shipperId && !input.shipperName) {
            throw new ApiError(
                "SHIPPER_REQUIRED",
                "shipperId or shipperName is required",
                400,
            );
        }
        if (
            !Array.isArray(input.deliveryIds) ||
            input.deliveryIds.length === 0
        ) {
            throw new ApiError(
                "REMITTANCE_EMPTY",
                "A remittance needs at least one delivery",
                400,
            );
        }
        const remittedAmount = assertMoney(
            input.remittedAmount,
            "remittedAmount",
        );
        const deliveries = input.deliveryIds.map((deliveryId) => {
            const delivery = this.getDelivery(tenantId, deliveryId);
            if (!shipperMatches(delivery, input)) {
                throw new ApiError(
                    "DELIVERY_SHIPPER_MISMATCH",
                    "Delivery does not belong to this shipper",
                    409,
                    { deliveryId },
                );
            }
            if (delivery.codStatus !== "collected") {
                throw new ApiError(
                    "COD_NOT_COLLECTED",
                    "Only collected COD can be remitted",
                    409,
                    { deliveryId, codStatus: delivery.codStatus },
                );
            }
            return delivery;
        });
        const expectedAmount = deliveries.reduce(
            (sum, delivery) => sum + delivery.codAmount,
            0,
        );
        const remittance: CodRemittance = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            shipperId: input.shipperId,
            shipperName: input.shipperName,
            deliveryIds: [...input.deliveryIds],
            expectedAmount,
            remittedAmount,
            difference: remittedAmount - expectedAmount,
            createdAt: Date.now(),
        };
        for (const delivery of deliveries) {
            this.store.updateDelivery({
                ...delivery,
                codStatus: "remitted",
                updatedAt: Date.now(),
            });
        }
        this.store.insertRemittance(remittance);
        this.audit(
            tenantId,
            options,
            "delivery-cod.cod-remitted",
            remittance.id,
            {
                expectedAmount,
                remittedAmount,
                difference: remittance.difference,
            },
        );
        return remittance;
    }

    listRemittances(
        tenantId: string,
        filter: { shipperId?: string; shipperName?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<CodRemittance> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listRemittances(tenantId)
            .filter((remittance) => {
                if (
                    filter.shipperId !== undefined &&
                    remittance.shipperId !== filter.shipperId
                )
                    return false;
                if (
                    filter.shipperName !== undefined &&
                    remittance.shipperName !== filter.shipperName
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

    // ── Internals ───────────────────────────────────────────────────────

    private assertShipper(tenantId: string, shipperId: string): void {
        // In-house shippers are HRM employees; a bad id fails here with
        // the HRM module's own not-found error.
        this.deps.hrm?.getEmployee(tenantId, shipperId);
    }

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "delivery-cod",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
