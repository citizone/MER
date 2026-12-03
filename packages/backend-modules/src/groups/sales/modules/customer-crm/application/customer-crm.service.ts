import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { POINTS_PER_VND, tierForPoints } from "../domain/customer";
import type {
    Customer,
    CustomerSegment,
    CustomerType,
    MembershipTier,
    PurchaseRecord,
} from "../domain/customer";
import type { CustomerStore } from "./customer-store";

export interface CustomerServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /**
     * When false, the caller (e.g. the POS checkout orchestrator) owns
     * audit + event emission and the service stays silent, so a
     * cross-module flow never double-records.
     */
    emitSideEffects?: boolean;
}

const WALK_IN_NAME = "Walk-in customer";

/**
 * Customer application service (CRM). Owns the customer master record,
 * segments, loyalty points/tiers and the purchase history that sales
 * channels write into through recordPurchase / recordReturn.
 */
export class CustomerCrmService {
    constructor(
        private readonly store: CustomerStore,
        private readonly deps: CustomerServiceDeps = {},
    ) {}

    // ── Customers ───────────────────────────────────────────────────────

    createCustomer(
        tenantId: string,
        input: {
            type: CustomerType;
            name: string;
            phone?: string;
            email?: string;
            taxCode?: string;
            address?: string;
        },
        options: CallOptions = {},
    ): Customer {
        const name = assertNonEmptyString(input.name, "name");
        if (input.type !== "individual" && input.type !== "business") {
            throw new ApiError(
                "INVALID_CUSTOMER_TYPE",
                "type must be individual or business",
                400,
            );
        }
        const now = Date.now();
        const customer: Customer = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            type: input.type,
            name,
            phone: input.phone,
            email: input.email,
            taxCode: input.taxCode,
            address: input.address,
            segmentIds: [],
            loyaltyPoints: 0,
            tier: "standard",
            status: "active",
            isWalkIn: false,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertCustomer(customer);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: customer.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.customer-created",
                objectType: "customer",
                objectId: customer.id,
                correlationId: options.correlationId,
                after: { type: customer.type, name: customer.name },
            });
            if (this.deps.outbox && options.correlationId) {
                this.deps.outbox.append({
                    type: "crm.customer-created",
                    tenantId: customer.tenantId,
                    correlationId: options.correlationId,
                    actorId: options.actorId,
                    payload: {
                        customerId: customer.id,
                        customerType: customer.type,
                        name: customer.name,
                    },
                });
            }
        }
        return customer;
    }

    /**
     * The shared walk-in pseudo customer for anonymous sales. One per
     * tenant, created lazily; it accumulates history but never earns
     * loyalty points.
     */
    getOrCreateWalkIn(tenantId: string): Customer {
        const existing = this.store
            .listCustomers(tenantId)
            .find((customer) => customer.isWalkIn);
        if (existing) return existing;
        const now = Date.now();
        const customer: Customer = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            type: "individual",
            name: WALK_IN_NAME,
            segmentIds: [],
            loyaltyPoints: 0,
            tier: "standard",
            status: "active",
            isWalkIn: true,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertCustomer(customer);
        return customer;
    }

    getCustomer(tenantId: string, customerId: string): Customer {
        const customer = this.store.findCustomer(tenantId, customerId);
        if (!customer)
            throw new ApiError("CUSTOMER_NOT_FOUND", "Customer not found", 404);
        return customer;
    }

    /** Follows merge links to the surviving primary record. */
    resolveCustomer(tenantId: string, customerId: string): Customer {
        let customer = this.getCustomer(tenantId, customerId);
        const seen = new Set<string>();
        while (customer.status === "merged" && customer.mergedIntoId) {
            if (seen.has(customer.id))
                throw new ApiError(
                    "CUSTOMER_MERGE_LOOP",
                    "Customer merge chain is cyclic",
                    500,
                );
            seen.add(customer.id);
            customer = this.getCustomer(tenantId, customer.mergedIntoId);
        }
        return customer;
    }

    listCustomers(
        tenantId: string,
        filter: {
            segmentId?: string;
            tier?: MembershipTier;
            search?: string;
            includeMerged?: boolean;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Customer> {
        const query = parsePageQuery(pageInput ?? {});
        const search = filter.search?.trim().toLowerCase();
        const matched = this.store
            .listCustomers(tenantId)
            .filter((customer) => {
                if (
                    filter.includeMerged !== true &&
                    customer.status === "merged"
                )
                    return false;
                if (
                    filter.segmentId !== undefined &&
                    !customer.segmentIds.includes(filter.segmentId)
                )
                    return false;
                if (filter.tier !== undefined && customer.tier !== filter.tier)
                    return false;
                if (search !== undefined && search.length > 0) {
                    const haystack =
                        `${customer.name} ${customer.phone ?? ""} ${customer.email ?? ""}`.toLowerCase();
                    if (!haystack.includes(search)) return false;
                }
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

    updateCustomer(
        tenantId: string,
        customerId: string,
        patch: {
            name?: string;
            phone?: string;
            email?: string;
            taxCode?: string;
            address?: string;
        },
        options: CallOptions = {},
    ): Customer {
        const customer = this.getCustomer(tenantId, customerId);
        if (customer.status === "merged") {
            throw new ApiError(
                "CUSTOMER_MERGED",
                "A merged customer can no longer be edited",
                409,
            );
        }
        const before = { ...customer };
        const updated: Customer = {
            ...customer,
            name:
                patch.name !== undefined
                    ? assertNonEmptyString(patch.name, "name")
                    : customer.name,
            phone: patch.phone ?? customer.phone,
            email: patch.email ?? customer.email,
            taxCode: patch.taxCode ?? customer.taxCode,
            address: patch.address ?? customer.address,
            updatedAt: Date.now(),
        };
        this.store.updateCustomer(updated);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.customer-updated",
                objectType: "customer",
                objectId: updated.id,
                correlationId: options.correlationId,
                before: {
                    name: before.name,
                    phone: before.phone,
                    email: before.email,
                },
                after: {
                    name: updated.name,
                    phone: updated.phone,
                    email: updated.email,
                },
            });
        }
        return updated;
    }

    // ── Segments ────────────────────────────────────────────────────────

    createSegment(
        tenantId: string,
        input: { name: string; description?: string },
    ): CustomerSegment {
        const segment: CustomerSegment = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            name: assertNonEmptyString(input.name, "name"),
            description: input.description,
            createdAt: Date.now(),
        };
        this.store.insertSegment(segment);
        return segment;
    }

    listSegments(tenantId: string): CustomerSegment[] {
        return this.store.listSegments(tenantId);
    }

    assignSegment(
        tenantId: string,
        customerId: string,
        segmentId: string,
    ): Customer {
        const customer = this.getCustomer(tenantId, customerId);
        if (!this.store.findSegment(tenantId, segmentId)) {
            throw new ApiError("SEGMENT_NOT_FOUND", "Segment not found", 404);
        }
        if (customer.segmentIds.includes(segmentId)) return customer;
        const updated: Customer = {
            ...customer,
            segmentIds: [...customer.segmentIds, segmentId],
            updatedAt: Date.now(),
        };
        this.store.updateCustomer(updated);
        return updated;
    }

    // ── Purchases, points, returns ──────────────────────────────────────

    /**
     * Records a completed sale against a customer: appends to the
     * purchase history and grants loyalty points. Idempotent by orderId —
     * processing the same order-completed event twice never double-counts.
     */
    recordPurchase(
        tenantId: string,
        input: {
            customerId: string;
            orderId: string;
            total: number;
            occurredAt?: number;
        },
        options: CallOptions = {},
    ): { purchase: PurchaseRecord; customer: Customer } {
        if (!Number.isInteger(input.total) || input.total < 0) {
            throw new ApiError(
                "INVALID_TOTAL",
                "total must be a non-negative integer amount (VND)",
                400,
            );
        }
        const customer = this.resolveCustomer(tenantId, input.customerId);
        const existing = this.store
            .listPurchases(tenantId)
            .find(
                (record) =>
                    record.customerId === customer.id &&
                    record.orderId === input.orderId &&
                    record.total >= 0,
            );
        if (existing) return { purchase: existing, customer };
        const pointsEarned = customer.isWalkIn
            ? 0
            : Math.floor(input.total / POINTS_PER_VND);
        const purchase: PurchaseRecord = {
            id: randomUUID(),
            tenantId: customer.tenantId,
            customerId: customer.id,
            orderId: input.orderId,
            total: input.total,
            pointsEarned,
            occurredAt: input.occurredAt ?? Date.now(),
            correlationId: options.correlationId,
        };
        this.store.appendPurchase(purchase);
        const updated = this.applyPoints(customer, pointsEarned);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: customer.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.purchase-recorded",
                objectType: "customer",
                objectId: customer.id,
                correlationId: options.correlationId,
                metadata: {
                    orderId: input.orderId,
                    total: input.total,
                    pointsEarned,
                },
            });
        }
        return { purchase, customer: updated };
    }

    /**
     * Records a return against the original customer: appends a negative
     * history record and claws back the points the refund represents
     * (points never drop below zero). Idempotent by returnId.
     */
    recordReturn(
        tenantId: string,
        input: {
            customerId: string;
            returnId: string;
            orderId: string;
            refundTotal: number;
            occurredAt?: number;
        },
        options: CallOptions = {},
    ): { purchase: PurchaseRecord; customer: Customer } {
        if (!Number.isInteger(input.refundTotal) || input.refundTotal < 0) {
            throw new ApiError(
                "INVALID_TOTAL",
                "refundTotal must be a non-negative integer amount (VND)",
                400,
            );
        }
        const customer = this.resolveCustomer(tenantId, input.customerId);
        const existing = this.store
            .listPurchases(tenantId)
            .find(
                (record) =>
                    record.customerId === customer.id &&
                    record.orderId === input.returnId,
            );
        if (existing) return { purchase: existing, customer };
        const clawback = customer.isWalkIn
            ? 0
            : Math.floor(input.refundTotal / POINTS_PER_VND);
        const effectiveDelta = -Math.min(clawback, customer.loyaltyPoints);
        const purchase: PurchaseRecord = {
            id: randomUUID(),
            tenantId: customer.tenantId,
            customerId: customer.id,
            orderId: input.returnId,
            total: -input.refundTotal,
            pointsEarned: effectiveDelta,
            occurredAt: input.occurredAt ?? Date.now(),
            correlationId: options.correlationId,
        };
        this.store.appendPurchase(purchase);
        const updated = this.applyPoints(customer, effectiveDelta);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: customer.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.purchase-returned",
                objectType: "customer",
                objectId: customer.id,
                correlationId: options.correlationId,
                metadata: {
                    orderId: input.orderId,
                    returnId: input.returnId,
                    refundTotal: input.refundTotal,
                },
            });
        }
        return { purchase, customer: updated };
    }

    getPurchaseHistory(
        tenantId: string,
        customerId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PurchaseRecord> {
        const customer = this.getCustomer(tenantId, customerId);
        const query = parsePageQuery(pageInput ?? {});
        const ids = this.collectCustomerIds(tenantId, customer.id);
        const matched = this.store
            .listPurchases(tenantId)
            .filter((record) => ids.has(record.customerId))
            .sort((a, b) => b.occurredAt - a.occurredAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    // ── Merge ───────────────────────────────────────────────────────────

    /**
     * Merges a duplicate customer into a primary: purchase history,
     * points and segments move to the primary; the duplicate is kept as a
     * 'merged' tombstone that resolveCustomer follows, so historical
     * references never break.
     */
    mergeCustomers(
        tenantId: string,
        input: { primaryId: string; duplicateId: string },
        options: CallOptions = {},
    ): {
        primary: Customer;
        duplicate: Customer;
        movedPurchases: number;
        movedPoints: number;
    } {
        if (input.primaryId === input.duplicateId) {
            throw new ApiError(
                "INVALID_MERGE",
                "A customer cannot be merged into itself",
                400,
            );
        }
        const primary = this.getCustomer(tenantId, input.primaryId);
        const duplicate = this.getCustomer(tenantId, input.duplicateId);
        if (primary.status === "merged" || duplicate.status === "merged") {
            throw new ApiError(
                "CUSTOMER_MERGED",
                "One of the customers has already been merged",
                409,
            );
        }
        // History rows stay immutable and keep pointing at the duplicate;
        // reads through the primary collect them via the merge link.
        const movedPurchases = this.store
            .listPurchases(tenantId)
            .filter((record) => record.customerId === duplicate.id).length;
        const movedPoints = duplicate.loyaltyPoints;
        const updatedPrimary: Customer = {
            ...primary,
            loyaltyPoints: primary.loyaltyPoints + movedPoints,
            tier: tierForPoints(primary.loyaltyPoints + movedPoints),
            segmentIds: [
                ...new Set([...primary.segmentIds, ...duplicate.segmentIds]),
            ],
            updatedAt: Date.now(),
        };
        this.store.updateCustomer(updatedPrimary);
        const updatedDuplicate: Customer = {
            ...duplicate,
            status: "merged",
            mergedIntoId: primary.id,
            loyaltyPoints: 0,
            tier: "standard",
            updatedAt: Date.now(),
        };
        this.store.updateCustomer(updatedDuplicate);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: primary.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.customer-merged",
                objectType: "customer",
                objectId: primary.id,
                correlationId: options.correlationId,
                metadata: {
                    duplicateId: duplicate.id,
                    movedPurchases,
                    movedPoints,
                },
            });
            if (this.deps.outbox && options.correlationId) {
                this.deps.outbox.append({
                    type: "crm.customer-merged",
                    tenantId: primary.tenantId,
                    correlationId: options.correlationId,
                    actorId: options.actorId,
                    payload: {
                        primaryCustomerId: primary.id,
                        duplicateCustomerId: duplicate.id,
                        movedPurchases,
                        movedPoints,
                    },
                });
            }
        }
        return {
            primary: updatedPrimary,
            duplicate: updatedDuplicate,
            movedPurchases,
            movedPoints,
        };
    }

    // ── Internals ───────────────────────────────────────────────────────

    /** The customer plus every record merged into it, transitively. */
    private collectCustomerIds(tenantId: string, rootId: string): Set<string> {
        const ids = new Set<string>([rootId]);
        let grew = true;
        while (grew) {
            grew = false;
            for (const customer of this.store.listCustomers(tenantId)) {
                if (
                    customer.mergedIntoId &&
                    ids.has(customer.mergedIntoId) &&
                    !ids.has(customer.id)
                ) {
                    ids.add(customer.id);
                    grew = true;
                }
            }
        }
        return ids;
    }

    private applyPoints(customer: Customer, delta: number): Customer {
        const loyaltyPoints = Math.max(0, customer.loyaltyPoints + delta);
        const updated: Customer = {
            ...customer,
            loyaltyPoints,
            tier: tierForPoints(loyaltyPoints),
            updatedAt: Date.now(),
        };
        this.store.updateCustomer(updated);
        return updated;
    }
}
