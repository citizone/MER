import { randomUUID } from "node:crypto"
import {
    ApiError,
    assertNonEmptyString,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform"
import type { AuditStore, PaginatedResult } from "@mer/backend-platform"
import { OutboxStore } from "@mer/backend-platform/src/events/outbox"
import {
    DEFAULT_TIER_CATEGORY_DISCOUNTS,
    POINTS_PER_VND,
    higherTier,
    tierForPoints,
    tierForSpend,
} from "../domain/customer"
import type {
    BenefitClaim,
    Customer,
    CustomerAudience,
    CustomerBenefits,
    CustomerSegment,
    CustomerType,
    LoyaltyConfig,
    MembershipTier,
    PointLot,
    PointTransaction,
    PurchaseRecord,
} from "../domain/customer"
import type { CustomerStore } from "./customer-store"

export interface CustomerServiceDeps {
    audit?: AuditStore
    outbox?: OutboxStore
    /** GAP-05/GAP-06 tenant-tunable loyalty parameters. */
    loyalty?: LoyaltyConfig
}

export interface CallOptions {
    actorId?: string
    correlationId?: string
    /**
     * When false, the caller (e.g. the POS checkout orchestrator) owns
     * audit + event emission and the service stays silent, so a
     * cross-module flow never double-records.
     */
    emitSideEffects?: boolean
}

const WALK_IN_NAME = "Walk-in customer"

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
            type: CustomerType
            name: string
            phone?: string
            email?: string
            taxCode?: string
            address?: string
            birthDate?: string
            audience?: CustomerAudience
        },
        options: CallOptions = {},
    ): Customer {
        const name = assertNonEmptyString(input.name, "name")
        if (input.type !== "individual" && input.type !== "business") {
            throw new ApiError(
                "INVALID_CUSTOMER_TYPE",
                "type must be individual or business",
                400,
            )
        }
        const now = Date.now()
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
            spendCurrentYear: 0,
            spendPreviousYear: 0,
            spendTier: "standard",
            birthDate: input.birthDate,
            audience: input.audience,
            status: "active",
            isWalkIn: false,
            createdAt: now,
            updatedAt: now,
        }
        this.store.insertCustomer(customer)
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: customer.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.customer-created",
                objectType: "customer",
                objectId: customer.id,
                correlationId: options.correlationId,
                after: { type: customer.type, name: customer.name },
            })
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
                })
            }
        }
        return customer
    }

    /**
     * The shared walk-in pseudo customer for anonymous sales. One per
     * tenant, created lazily; it accumulates history but never earns
     * loyalty points.
     */
    getOrCreateWalkIn(tenantId: string): Customer {
        const existing = this.store
            .listCustomers(tenantId)
            .find((customer) => customer.isWalkIn)
        if (existing) return existing
        const now = Date.now()
        const customer: Customer = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            type: "individual",
            name: WALK_IN_NAME,
            segmentIds: [],
            loyaltyPoints: 0,
            tier: "standard",
            spendCurrentYear: 0,
            spendPreviousYear: 0,
            spendTier: "standard",
            status: "active",
            isWalkIn: true,
            createdAt: now,
            updatedAt: now,
        }
        this.store.insertCustomer(customer)
        return customer
    }

    getCustomer(tenantId: string, customerId: string): Customer {
        const customer = this.store.findCustomer(tenantId, customerId)
        if (!customer)
            throw new ApiError("CUSTOMER_NOT_FOUND", "Customer not found", 404)
        return customer
    }

    /** Follows merge links to the surviving primary record. */
    resolveCustomer(tenantId: string, customerId: string): Customer {
        let customer = this.getCustomer(tenantId, customerId)
        const seen = new Set<string>()
        while (customer.status === "merged" && customer.mergedIntoId) {
            if (seen.has(customer.id))
                throw new ApiError(
                    "CUSTOMER_MERGE_LOOP",
                    "Customer merge chain is cyclic",
                    500,
                )
            seen.add(customer.id)
            customer = this.getCustomer(tenantId, customer.mergedIntoId)
        }
        return customer
    }

    listCustomers(
        tenantId: string,
        filter: {
            segmentId?: string
            tier?: MembershipTier
            search?: string
            includeMerged?: boolean
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Customer> {
        const query = parsePageQuery(pageInput ?? {})
        const search = filter.search?.trim().toLowerCase()
        const matched = this.store
            .listCustomers(tenantId)
            .filter((customer) => {
                if (
                    filter.includeMerged !== true &&
                    customer.status === "merged"
                )
                    return false
                if (
                    filter.segmentId !== undefined &&
                    !customer.segmentIds.includes(filter.segmentId)
                )
                    return false
                if (filter.tier !== undefined && customer.tier !== filter.tier)
                    return false
                if (search !== undefined && search.length > 0) {
                    const haystack =
                        `${customer.name} ${customer.phone ?? ""} ${customer.email ?? ""}`.toLowerCase()
                    if (!haystack.includes(search)) return false
                }
                return true
            })
            .sort((a, b) => a.createdAt - b.createdAt)
        const start = (query.page - 1) * query.pageSize
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        )
    }

    updateCustomer(
        tenantId: string,
        customerId: string,
        patch: {
            name?: string
            phone?: string
            email?: string
            taxCode?: string
            address?: string
            birthDate?: string
            audience?: CustomerAudience
        },
        options: CallOptions = {},
    ): Customer {
        const customer = this.getCustomer(tenantId, customerId)
        if (customer.status === "merged") {
            throw new ApiError(
                "CUSTOMER_MERGED",
                "A merged customer can no longer be edited",
                409,
            )
        }
        const before = { ...customer }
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
            birthDate: patch.birthDate ?? customer.birthDate,
            audience: patch.audience ?? customer.audience,
            updatedAt: Date.now(),
        }
        this.store.updateCustomer(updated)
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
            })
        }
        return updated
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
        }
        this.store.insertSegment(segment)
        return segment
    }

    listSegments(tenantId: string): CustomerSegment[] {
        return this.store.listSegments(tenantId)
    }

    assignSegment(
        tenantId: string,
        customerId: string,
        segmentId: string,
    ): Customer {
        const customer = this.getCustomer(tenantId, customerId)
        if (!this.store.findSegment(tenantId, segmentId)) {
            throw new ApiError("SEGMENT_NOT_FOUND", "Segment not found", 404)
        }
        if (customer.segmentIds.includes(segmentId)) return customer
        const updated: Customer = {
            ...customer,
            segmentIds: [...customer.segmentIds, segmentId],
            updatedAt: Date.now(),
        }
        this.store.updateCustomer(updated)
        return updated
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
            customerId: string
            orderId: string
            total: number
            occurredAt?: number
        },
        options: CallOptions = {},
    ): { purchase: PurchaseRecord; customer: Customer } {
        if (!Number.isInteger(input.total) || input.total < 0) {
            throw new ApiError(
                "INVALID_TOTAL",
                "total must be a non-negative integer amount (VND)",
                400,
            )
        }
        const customer = this.resolveCustomer(tenantId, input.customerId)
        const existing = this.store
            .listPurchases(tenantId)
            .find(
                (record) =>
                    record.customerId === customer.id &&
                    record.orderId === input.orderId &&
                    record.total >= 0,
            )
        if (existing) return { purchase: existing, customer }
        const pointsEarned = customer.isWalkIn
            ? 0
            : Math.floor(input.total / POINTS_PER_VND)
        const purchase: PurchaseRecord = {
            id: randomUUID(),
            tenantId: customer.tenantId,
            customerId: customer.id,
            orderId: input.orderId,
            total: input.total,
            pointsEarned,
            occurredAt: input.occurredAt ?? Date.now(),
            correlationId: options.correlationId,
        }
        this.store.appendPurchase(purchase)
        // GAP-05: the same event feeds the cumulative-spend window.
        // GAP-06: earned points land in an expiring lot, not a bare total.
        const withSpend = customer.isWalkIn
            ? customer
            : this.addSpend(customer, input.total, purchase.occurredAt)
        if (pointsEarned > 0) {
            const lot = this.createLot(
                withSpend,
                pointsEarned,
                input.orderId,
                purchase.occurredAt,
            )
            this.store.appendPointTransaction({
                id: randomUUID(),
                tenantId: withSpend.tenantId,
                customerId: withSpend.id,
                type: "earn",
                points: pointsEarned,
                reference: input.orderId,
                lotAllocations: [{ lotId: lot.id, points: pointsEarned }],
                createdAt: purchase.occurredAt,
                correlationId: options.correlationId,
            })
        }
        const updated = this.refreshLoyalty(withSpend)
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
            })
        }
        return { purchase, customer: updated }
    }

    /**
     * Records a return against the original customer: appends a negative
     * history record and claws back the points the refund represents
     * (points never drop below zero). Idempotent by returnId.
     */
    recordReturn(
        tenantId: string,
        input: {
            customerId: string
            returnId: string
            orderId: string
            refundTotal: number
            occurredAt?: number
        },
        options: CallOptions = {},
    ): { purchase: PurchaseRecord; customer: Customer } {
        if (!Number.isInteger(input.refundTotal) || input.refundTotal < 0) {
            throw new ApiError(
                "INVALID_TOTAL",
                "refundTotal must be a non-negative integer amount (VND)",
                400,
            )
        }
        const customer = this.resolveCustomer(tenantId, input.customerId)
        const existing = this.store
            .listPurchases(tenantId)
            .find(
                (record) =>
                    record.customerId === customer.id &&
                    record.orderId === input.returnId,
            )
        if (existing) return { purchase: existing, customer }
        const clawback = customer.isWalkIn
            ? 0
            : Math.floor(input.refundTotal / POINTS_PER_VND)
        // GAP-06: clawback consumes lots FIFO like a spend, capped at the
        // spendable balance so points never drop below zero.
        const occurredAt = input.occurredAt ?? Date.now()
        const spendable = this.spendablePoints(customer, occurredAt)
        const consumed =
            clawback > 0 && spendable > 0
                ? this.consumeLots(
                      customer,
                      Math.min(clawback, spendable),
                      input.returnId,
                      "adjust",
                      occurredAt,
                      options.correlationId,
                  )
                : undefined
        const effectiveDelta = consumed ? consumed.points : 0
        const purchase: PurchaseRecord = {
            id: randomUUID(),
            tenantId: customer.tenantId,
            customerId: customer.id,
            orderId: input.returnId,
            total: -input.refundTotal,
            pointsEarned: effectiveDelta,
            occurredAt,
            correlationId: options.correlationId,
        }
        this.store.appendPurchase(purchase)
        const withSpend = customer.isWalkIn
            ? customer
            : this.addSpend(customer, -input.refundTotal, occurredAt)
        const updated = this.refreshLoyalty(withSpend)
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
            })
        }
        return { purchase, customer: updated }
    }

    getPurchaseHistory(
        tenantId: string,
        customerId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PurchaseRecord> {
        const customer = this.getCustomer(tenantId, customerId)
        const query = parsePageQuery(pageInput ?? {})
        const ids = this.collectCustomerIds(tenantId, customer.id)
        const matched = this.store
            .listPurchases(tenantId)
            .filter((record) => ids.has(record.customerId))
            .sort((a, b) => b.occurredAt - a.occurredAt)
        const start = (query.page - 1) * query.pageSize
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        )
    }

    // ── GAP-05: spend tiers & benefits ──────────────────────────────────

    /**
     * The benefit view for a customer: points tier, spend tier and the
     * effective tier (the higher of the two) that POS and marketing
     * price benefits off. The stored `customer.tier` intentionally stays
     * the points tier for backward compatibility — see
     * docs/modules/customer-crm.md.
     */
    getCustomerBenefits(
        tenantId: string,
        customerId: string,
        categoryId?: string,
    ): CustomerBenefits {
        const customer = this.resolveCustomer(tenantId, customerId)
        const effectiveTier = higherTier(customer.tier, customer.spendTier)
        const table =
            this.deps.loyalty?.categoryDiscounts ??
            DEFAULT_TIER_CATEGORY_DISCOUNTS
        const discountPercentByCategory: Record<string, number> = {}
        for (const [category, byTier] of Object.entries(table)) {
            discountPercentByCategory[category] = byTier[effectiveTier]
        }
        const year = new Date().getFullYear()
        return {
            customerId: customer.id,
            pointsTier: customer.tier,
            spendTier: customer.spendTier,
            effectiveTier,
            spendCurrentYear: customer.spendCurrentYear,
            spendPreviousYear: customer.spendPreviousYear,
            spendTotal: customer.spendCurrentYear + customer.spendPreviousYear,
            discountPercentByCategory,
            discountPercent:
                categoryId === undefined
                    ? undefined
                    : (discountPercentByCategory[categoryId] ??
                      discountPercentByCategory["default"] ??
                      0),
            birthdayVoucherEligible: customer.birthDate !== undefined,
            birthdayVoucherClaimedThisYear: this.store
                .listBenefitClaims(tenantId)
                .some(
                    (claim) =>
                        claim.customerId === customer.id &&
                        claim.kind === "birthday-voucher" &&
                        claim.year === year,
                ),
            audience: customer.audience,
        }
    }

    /**
     * Issues the birthday-voucher benefit claim for a calendar year.
     * One claim per customer per year — replays return the original.
     */
    claimBirthdayVoucher(
        tenantId: string,
        customerId: string,
        year: number = new Date().getFullYear(),
        options: CallOptions = {},
    ): BenefitClaim {
        const customer = this.resolveCustomer(tenantId, customerId)
        if (customer.birthDate === undefined) {
            throw new ApiError(
                "BIRTHDATE_REQUIRED",
                "A birth date is required to claim the birthday voucher",
                400,
            )
        }
        const existing = this.store
            .listBenefitClaims(tenantId)
            .find(
                (claim) =>
                    claim.customerId === customer.id &&
                    claim.kind === "birthday-voucher" &&
                    claim.year === year,
            )
        if (existing) return existing
        const claim: BenefitClaim = {
            id: randomUUID(),
            tenantId: customer.tenantId,
            customerId: customer.id,
            kind: "birthday-voucher",
            year,
            status: "issued",
            createdAt: Date.now(),
        }
        this.store.insertBenefitClaim(claim)
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: customer.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.benefit-claimed",
                objectType: "customer",
                objectId: customer.id,
                correlationId: options.correlationId,
                metadata: { kind: claim.kind, year },
            })
        }
        return claim
    }

    // ── GAP-06: points ledger ───────────────────────────────────────────

    getPointsBalance(
        tenantId: string,
        customerId: string,
        now: number = Date.now(),
    ): {
        customerId: string
        balance: number
        spendable: number
        expiredPending: number
        pointsToVnd: number
    } {
        const customer = this.resolveCustomer(tenantId, customerId)
        const spendable = this.spendablePoints(customer, now)
        return {
            customerId: customer.id,
            balance: customer.loyaltyPoints,
            spendable,
            expiredPending: customer.loyaltyPoints - spendable,
            pointsToVnd: this.pointsToVnd(),
        }
    }

    /** Lots of a customer, earliest expiry first (the FIFO spend order). */
    listPointLots(tenantId: string, customerId: string): PointLot[] {
        const customer = this.resolveCustomer(tenantId, customerId)
        return this.store
            .listPointLots(tenantId)
            .filter((lot) => lot.customerId === customer.id)
            .sort(
                (a, b) => a.expiresAt - b.expiresAt || a.earnedAt - b.earnedAt,
            )
    }

    getPointTransactions(
        tenantId: string,
        customerId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PointTransaction> {
        const customer = this.getCustomer(tenantId, customerId)
        const query = parsePageQuery(pageInput ?? {})
        const ids = this.collectCustomerIds(tenantId, customer.id)
        const matched = this.store
            .listPointTransactions(tenantId)
            .filter((entry) => ids.has(entry.customerId))
            .sort((a, b) => b.createdAt - a.createdAt)
        const start = (query.page - 1) * query.pageSize
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        )
    }

    /**
     * Spends points against a sale. This is the POS touchpoint: POS
     * calls it with the order id as reference, so a replayed checkout
     * never spends twice. Returns the VND value of the spend at the
     * configured rate (default 1 point = 1 VND).
     */
    spendPoints(
        tenantId: string,
        input: { customerId: string; points: number; reference: string },
        options: CallOptions = {},
    ): { transaction: PointTransaction; customer: Customer; vndValue: number } {
        return this.recordPointsSpend(tenantId, input, options)
    }

    /** POS-facing alias of spendPoints (reference = the sale order id). */
    recordPointsSpend(
        tenantId: string,
        input: { customerId: string; points: number; reference: string },
        options: CallOptions = {},
    ): { transaction: PointTransaction; customer: Customer; vndValue: number } {
        const points = assertPositivePoints(input.points)
        const reference = assertNonEmptyString(input.reference, "reference")
        const customer = this.resolveCustomer(tenantId, input.customerId)
        const existing = this.findPointTransaction(
            tenantId,
            customer.id,
            "spend",
            reference,
        )
        if (existing) {
            return {
                transaction: existing,
                customer,
                vndValue: existing.vndValue ?? 0,
            }
        }
        if (customer.isWalkIn) {
            throw new ApiError(
                "INSUFFICIENT_POINTS",
                "The walk-in customer has no points to spend",
                409,
            )
        }
        const transaction = this.consumeLots(
            customer,
            points,
            reference,
            "spend",
            Date.now(),
            options.correlationId,
        )
        const updated = this.refreshLoyalty(customer)
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: customer.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.points-spent",
                objectType: "customer",
                objectId: customer.id,
                correlationId: options.correlationId,
                metadata: { points, reference, vndValue: transaction.vndValue },
            })
        }
        return {
            transaction,
            customer: updated,
            vndValue: transaction.vndValue ?? 0,
        }
    }

    /**
     * Manual two-way adjustment (support corrections, goodwill grants).
     * Positive points open a new earn lot; negative points consume lots
     * FIFO. Idempotent by (type=adjust, reference).
     */
    adjustPoints(
        tenantId: string,
        input: {
            customerId: string
            points: number
            reference: string
            reason?: string
        },
        options: CallOptions = {},
    ): { transaction: PointTransaction; customer: Customer } {
        if (!Number.isInteger(input.points) || input.points === 0) {
            throw new ApiError(
                "INVALID_POINTS",
                "points must be a non-zero integer",
                400,
            )
        }
        const reference = assertNonEmptyString(input.reference, "reference")
        const customer = this.resolveCustomer(tenantId, input.customerId)
        const existing = this.findPointTransaction(
            tenantId,
            customer.id,
            "adjust",
            reference,
        )
        if (existing) return { transaction: existing, customer }
        let transaction: PointTransaction
        if (input.points > 0) {
            const now = Date.now()
            const lot = this.createLot(customer, input.points, reference, now)
            transaction = {
                id: randomUUID(),
                tenantId: customer.tenantId,
                customerId: customer.id,
                type: "adjust",
                points: input.points,
                reference,
                lotAllocations: [{ lotId: lot.id, points: input.points }],
                reason: input.reason,
                createdAt: now,
                correlationId: options.correlationId,
            }
            this.store.appendPointTransaction(transaction)
        } else {
            transaction = this.consumeLots(
                customer,
                -input.points,
                reference,
                "adjust",
                Date.now(),
                options.correlationId,
                input.reason,
            )
        }
        const updated = this.refreshLoyalty(customer)
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: customer.tenantId,
                actorId: options.actorId ?? "system",
                action: "crm.points-adjusted",
                objectType: "customer",
                objectId: customer.id,
                correlationId: options.correlationId,
                metadata: {
                    points: input.points,
                    reference,
                    reason: input.reason,
                },
            })
        }
        return { transaction, customer: updated }
    }

    /**
     * Sweeps lots whose expiry has passed: their remaining points leave
     * the balance through one expire transaction per lot (idempotent by
     * the lot-derived reference).
     */
    expirePoints(
        tenantId: string,
        customerId: string,
        now: number = Date.now(),
        options: CallOptions = {},
    ): { expiredPoints: number; transactions: PointTransaction[] } {
        const customer = this.resolveCustomer(tenantId, customerId)
        const transactions: PointTransaction[] = []
        let expiredPoints = 0
        for (const lot of this.listPointLots(tenantId, customer.id)) {
            if (lot.pointsRemaining <= 0 || lot.expiresAt > now) continue
            const reference = `expire:${lot.id}`
            const existing = this.findPointTransaction(
                tenantId,
                customer.id,
                "expire",
                reference,
            )
            if (existing) {
                transactions.push(existing)
                continue
            }
            const amount = lot.pointsRemaining
            this.store.updatePointLot({ ...lot, pointsRemaining: 0 })
            const transaction: PointTransaction = {
                id: randomUUID(),
                tenantId: customer.tenantId,
                customerId: customer.id,
                type: "expire",
                points: -amount,
                reference,
                lotAllocations: [{ lotId: lot.id, points: amount }],
                createdAt: now,
                correlationId: options.correlationId,
            }
            this.store.appendPointTransaction(transaction)
            transactions.push(transaction)
            expiredPoints += amount
        }
        if (expiredPoints > 0) {
            this.refreshLoyalty(customer)
            if (options.emitSideEffects !== false) {
                this.deps.audit?.append({
                    tenantId: customer.tenantId,
                    actorId: options.actorId ?? "system",
                    action: "crm.points-expired",
                    objectType: "customer",
                    objectId: customer.id,
                    correlationId: options.correlationId,
                    metadata: { expiredPoints },
                })
            }
        }
        return { expiredPoints, transactions }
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
        primary: Customer
        duplicate: Customer
        movedPurchases: number
        movedPoints: number
    } {
        if (input.primaryId === input.duplicateId) {
            throw new ApiError(
                "INVALID_MERGE",
                "A customer cannot be merged into itself",
                400,
            )
        }
        const primary = this.getCustomer(tenantId, input.primaryId)
        const duplicate = this.getCustomer(tenantId, input.duplicateId)
        if (primary.status === "merged" || duplicate.status === "merged") {
            throw new ApiError(
                "CUSTOMER_MERGED",
                "One of the customers has already been merged",
                409,
            )
        }
        // History rows stay immutable and keep pointing at the duplicate;
        // reads through the primary collect them via the merge link.
        const movedPurchases = this.store
            .listPurchases(tenantId)
            .filter((record) => record.customerId === duplicate.id).length
        const movedPoints = duplicate.loyaltyPoints
        // GAP-06: the duplicate's point lots move to the primary, so the
        // balance stays backed by lots after the merge. GAP-05: the
        // spend window moves too — the survivor keeps the full history.
        for (const lot of this.store.listPointLots(tenantId)) {
            if (lot.customerId === duplicate.id) {
                this.store.updatePointLot({ ...lot, customerId: primary.id })
            }
        }
        const primaryWithSpend: Customer = {
            ...primary,
            spendCurrentYear:
                primary.spendCurrentYear + duplicate.spendCurrentYear,
            spendPreviousYear:
                primary.spendPreviousYear + duplicate.spendPreviousYear,
            segmentIds: [
                ...new Set([...primary.segmentIds, ...duplicate.segmentIds]),
            ],
        }
        const updatedPrimary = this.refreshLoyalty(primaryWithSpend)
        const updatedDuplicate: Customer = {
            ...duplicate,
            status: "merged",
            mergedIntoId: primary.id,
            loyaltyPoints: 0,
            tier: "standard",
            spendCurrentYear: 0,
            spendPreviousYear: 0,
            spendTier: "standard",
            updatedAt: Date.now(),
        }
        this.store.updateCustomer(updatedDuplicate)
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
            })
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
                })
            }
        }
        return {
            primary: updatedPrimary,
            duplicate: updatedDuplicate,
            movedPurchases,
            movedPoints,
        }
    }

    // ── Internals ───────────────────────────────────────────────────────

    /** The customer plus every record merged into it, transitively. */
    private collectCustomerIds(tenantId: string, rootId: string): Set<string> {
        const ids = new Set<string>([rootId])
        let grew = true
        while (grew) {
            grew = false
            for (const customer of this.store.listCustomers(tenantId)) {
                if (
                    customer.mergedIntoId &&
                    ids.has(customer.mergedIntoId) &&
                    !ids.has(customer.id)
                ) {
                    ids.add(customer.id)
                    grew = true
                }
            }
        }
        return ids
    }

    // ── GAP-05/GAP-06 internals ─────────────────────────────────────────

    private pointsToVnd(): number {
        return this.deps.loyalty?.pointsToVnd ?? 1
    }

    private pointExpiryMonths(): number {
        return this.deps.loyalty?.pointExpiryMonths ?? 12
    }

    /**
     * Adds a purchase total to the rolling spend window: the bucket is
     * chosen by the calendar year of the purchase relative to today
     * (older purchases fall outside the GAP-05 window and do not count).
     * Negative totals (returns) shrink the matching bucket, floored at 0.
     */
    private addSpend(
        customer: Customer,
        total: number,
        occurredAt: number,
    ): Customer {
        const year = new Date(occurredAt).getFullYear()
        const currentYear = new Date().getFullYear()
        if (year === currentYear) {
            return {
                ...customer,
                spendCurrentYear: Math.max(
                    0,
                    customer.spendCurrentYear + total,
                ),
            }
        }
        if (year === currentYear - 1) {
            return {
                ...customer,
                spendPreviousYear: Math.max(
                    0,
                    customer.spendPreviousYear + total,
                ),
            }
        }
        return customer
    }

    /** Creates an earn lot expiring after the configured lifetime. */
    private createLot(
        customer: Customer,
        points: number,
        reference: string,
        earnedAt: number,
    ): PointLot {
        const expires = new Date(earnedAt)
        expires.setMonth(expires.getMonth() + this.pointExpiryMonths())
        const lot: PointLot = {
            id: randomUUID(),
            tenantId: customer.tenantId,
            customerId: customer.id,
            reference,
            pointsGranted: points,
            pointsRemaining: points,
            earnedAt,
            expiresAt: expires.getTime(),
        }
        this.store.insertPointLot(lot)
        return lot
    }

    /** Points that can actually be spent right now (unexpired lots). */
    private spendablePoints(customer: Customer, now: number): number {
        return this.store
            .listPointLots(customer.tenantId)
            .filter(
                (lot) =>
                    lot.customerId === customer.id &&
                    lot.pointsRemaining > 0 &&
                    lot.expiresAt > now,
            )
            .reduce((sum, lot) => sum + lot.pointsRemaining, 0)
    }

    /**
     * Consumes points FIFO by earliest expiry and records the ledger
     * entry. Throws INSUFFICIENT_POINTS (409) when the spendable balance
     * cannot cover the amount — balances never go negative.
     */
    private consumeLots(
        customer: Customer,
        points: number,
        reference: string,
        type: "spend" | "adjust",
        now: number,
        correlationId?: string,
        reason?: string,
    ): PointTransaction {
        const lots = this.store
            .listPointLots(customer.tenantId)
            .filter(
                (lot) =>
                    lot.customerId === customer.id &&
                    lot.pointsRemaining > 0 &&
                    lot.expiresAt > now,
            )
            .sort(
                (a, b) => a.expiresAt - b.expiresAt || a.earnedAt - b.earnedAt,
            )
        const available = lots.reduce(
            (sum, lot) => sum + lot.pointsRemaining,
            0,
        )
        if (points > available) {
            throw new ApiError(
                "INSUFFICIENT_POINTS",
                `Cannot consume ${points} points: only ${available} spendable`,
                409,
            )
        }
        const allocations: { lotId: string; points: number }[] = []
        let remaining = points
        for (const lot of lots) {
            if (remaining <= 0) break
            const take = Math.min(lot.pointsRemaining, remaining)
            this.store.updatePointLot({
                ...lot,
                pointsRemaining: lot.pointsRemaining - take,
            })
            allocations.push({ lotId: lot.id, points: take })
            remaining -= take
        }
        const transaction: PointTransaction = {
            id: randomUUID(),
            tenantId: customer.tenantId,
            customerId: customer.id,
            type,
            points: -points,
            reference,
            lotAllocations: allocations,
            vndValue:
                type === "spend" ? points * this.pointsToVnd() : undefined,
            reason,
            createdAt: now,
            correlationId,
        }
        this.store.appendPointTransaction(transaction)
        return transaction
    }

    private findPointTransaction(
        tenantId: string,
        customerId: string,
        type: PointTransaction["type"],
        reference: string,
    ): PointTransaction | undefined {
        return this.store
            .listPointTransactions(tenantId)
            .find(
                (entry) =>
                    entry.customerId === customerId &&
                    entry.type === type &&
                    entry.reference === reference,
            )
    }

    /**
     * Recomputes the derived loyalty fields from their sources of truth:
     * the balance is the sum of lot remainings, the points tier follows
     * the balance, and the spend tier follows the GAP-05 window. The
     * stored `tier` stays the points tier (backward compatibility).
     */
    private refreshLoyalty(customer: Customer): Customer {
        const loyaltyPoints = this.store
            .listPointLots(customer.tenantId)
            .filter((lot) => lot.customerId === customer.id)
            .reduce((sum, lot) => sum + lot.pointsRemaining, 0)
        const updated: Customer = {
            ...customer,
            loyaltyPoints,
            tier: tierForPoints(loyaltyPoints),
            spendTier: tierForSpend(
                customer.spendCurrentYear + customer.spendPreviousYear,
                this.deps.loyalty?.spendThresholds,
            ),
            updatedAt: Date.now(),
        }
        this.store.updateCustomer(updated)
        return updated
    }
}

function assertPositivePoints(value: unknown): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new ApiError(
            "INVALID_POINTS",
            "points must be a positive integer",
            400,
        )
    }
    return value
}
