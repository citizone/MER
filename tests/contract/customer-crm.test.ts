import assert from "node:assert/strict"
import test from "node:test"
import { ApiError } from "../../packages/backend-platform/src/api-standard"
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox"
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service"
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store"
import { tierForPoints } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/domain/customer"

const TENANT_A = "11111111-1111-4111-8111-111111111111"
const TENANT_B = "22222222-2222-4222-8222-222222222222"

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    )
}

test("customers are created with a standard tier and creation is emitted as an event", () => {
    const outbox = new OutboxStore()
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), { outbox })
    const customer = crm.createCustomer(
        TENANT_A,
        { type: "business", name: "Acme Co", taxCode: "0101234567" },
        { correlationId: "corr-1", actorId: "staff-1" },
    )
    assert.equal(customer.tier, "standard")
    assert.equal(customer.loyaltyPoints, 0)
    assert.equal(customer.taxCode, "0101234567")
    const events = outbox.list(TENANT_A, { type: "crm.customer-created" })
    assert.equal(events.length, 1)
    assert.equal(events[0]?.envelope.correlationId, "corr-1")
})

test("purchases grant points (1 per 10,000 VND), build history and are idempotent per order", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Nguyen Van A",
    })
    const first = crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "order-1",
        total: 250_000,
    })
    assert.equal(first.purchase.pointsEarned, 25)
    assert.equal(first.customer.loyaltyPoints, 25)
    const replay = crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "order-1",
        total: 250_000,
    })
    assert.equal(replay.purchase.id, first.purchase.id)
    assert.equal(
        crm.getCustomer(TENANT_A, customer.id).loyaltyPoints,
        25,
        "replayed events never double-count points",
    )
    assert.equal(crm.getPurchaseHistory(TENANT_A, customer.id).total, 1)
})

test("tiers follow point thresholds", () => {
    assert.equal(tierForPoints(0), "standard")
    assert.equal(tierForPoints(999), "standard")
    assert.equal(tierForPoints(1_000), "silver")
    assert.equal(tierForPoints(5_000), "gold")
    assert.equal(tierForPoints(20_000), "platinum")
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Big Spender",
    })
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "order-big",
        total: 50_000_000,
    })
    assert.equal(crm.getCustomer(TENANT_A, customer.id).tier, "gold")
})

test("the walk-in customer is a stable per-tenant record that never earns points", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const first = crm.getOrCreateWalkIn(TENANT_A)
    const second = crm.getOrCreateWalkIn(TENANT_A)
    assert.equal(second.id, first.id)
    assert.equal(first.isWalkIn, true)
    crm.recordPurchase(TENANT_A, {
        customerId: first.id,
        orderId: "order-walk-in",
        total: 500_000,
    })
    assert.equal(crm.getCustomer(TENANT_A, first.id).loyaltyPoints, 0)
    assert.equal(crm.getPurchaseHistory(TENANT_A, first.id).total, 1)
})

test("segments group customers and list filters by segment", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const segment = crm.createSegment(TENANT_A, { name: "VIP" })
    const a = crm.createCustomer(TENANT_A, { type: "individual", name: "A" })
    crm.createCustomer(TENANT_A, { type: "individual", name: "B" })
    crm.assignSegment(TENANT_A, a.id, segment.id)
    const filtered = crm.listCustomers(TENANT_A, { segmentId: segment.id })
    assert.equal(filtered.total, 1)
    assert.equal(filtered.items[0]?.id, a.id)
    throwsCode(
        () => crm.assignSegment(TENANT_A, a.id, "missing-segment"),
        "SEGMENT_NOT_FOUND",
    )
})

test("merging a duplicate moves points and history and keeps references resolvable", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const primary = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Nguyen Van A",
        phone: "0901",
    })
    const duplicate = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "N. V. A",
        phone: "0902",
    })
    crm.recordPurchase(TENANT_A, {
        customerId: primary.id,
        orderId: "o1",
        total: 100_000,
    })
    crm.recordPurchase(TENANT_A, {
        customerId: duplicate.id,
        orderId: "o2",
        total: 300_000,
    })
    const result = crm.mergeCustomers(TENANT_A, {
        primaryId: primary.id,
        duplicateId: duplicate.id,
    })
    assert.equal(result.movedPoints, 30)
    assert.equal(result.movedPurchases, 1)
    assert.equal(result.primary.loyaltyPoints, 40)
    assert.equal(result.duplicate.status, "merged")
    assert.equal(
        crm.getPurchaseHistory(TENANT_A, primary.id).total,
        2,
        "history survives the merge",
    )
    assert.equal(
        crm.resolveCustomer(TENANT_A, duplicate.id).id,
        primary.id,
        "old references resolve to the primary",
    )
    throwsCode(
        () => crm.updateCustomer(TENANT_A, duplicate.id, { name: "Edited" }),
        "CUSTOMER_MERGED",
    )
    assert.equal(
        crm.listCustomers(TENANT_A).total,
        1,
        "merged records are hidden from default lists",
    )
})

test("returns claw points back without going below zero and are idempotent per return", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "A",
    })
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "o1",
        total: 330_000,
    })
    assert.equal(crm.getCustomer(TENANT_A, customer.id).loyaltyPoints, 33)
    const returned = crm.recordReturn(TENANT_A, {
        customerId: customer.id,
        returnId: "r1",
        orderId: "o1",
        refundTotal: 165_000,
    })
    assert.equal(returned.purchase.total, -165_000)
    assert.equal(returned.customer.loyaltyPoints, 17)
    crm.recordReturn(TENANT_A, {
        customerId: customer.id,
        returnId: "r1",
        orderId: "o1",
        refundTotal: 165_000,
    })
    assert.equal(
        crm.getCustomer(TENANT_A, customer.id).loyaltyPoints,
        17,
        "replayed returns never claw back twice",
    )
    assert.equal(crm.getPurchaseHistory(TENANT_A, customer.id).total, 2)
})

test("GAP-05: spend over 15tr lifts the spend tier to gold even with few points", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Saver",
        birthDate: "1990-05-10",
        audience: { kind: "teacher", verified: true },
    })
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "s1",
        total: 10_000_000,
    })
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "s2",
        total: 6_000_000,
    })
    const stored = crm.getCustomer(TENANT_A, customer.id)
    assert.equal(stored.spendCurrentYear, 16_000_000)
    assert.equal(stored.spendTier, "gold")
    assert.equal(stored.loyaltyPoints, 1_600)
    assert.equal(
        stored.tier,
        "silver",
        "the stored tier stays the points tier (backward compatibility)",
    )
    const benefits = crm.getCustomerBenefits(TENANT_A, customer.id)
    assert.equal(benefits.effectiveTier, "gold")
    assert.equal(benefits.pointsTier, "silver")
    assert.equal(benefits.spendTier, "gold")
    assert.equal(benefits.spendTotal, 16_000_000)
    assert.equal(benefits.discountPercentByCategory.accessories, 10)
    assert.equal(
        crm.getCustomerBenefits(TENANT_A, customer.id, "accessories")
            .discountPercent,
        10,
    )
    assert.equal(benefits.birthdayVoucherEligible, true)
    assert.equal(benefits.audience?.kind, "teacher")
    const claim = crm.claimBirthdayVoucher(TENANT_A, customer.id, 2026)
    assert.equal(claim.status, "issued")
    const replay = crm.claimBirthdayVoucher(TENANT_A, customer.id, 2026)
    assert.equal(replay.id, claim.id, "one birthday claim per year")
})

test("GAP-05: birthday voucher requires a birth date", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "No Birthday",
    })
    assert.equal(
        crm.getCustomerBenefits(TENANT_A, customer.id).birthdayVoucherEligible,
        false,
    )
    throwsCode(
        () => crm.claimBirthdayVoucher(TENANT_A, customer.id, 2026),
        "BIRTHDATE_REQUIRED",
    )
})

test("GAP-06: point spends consume lots FIFO by earliest expiry and never double-spend", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Points Holder",
    })
    const elevenMonthsAgo = new Date()
    elevenMonthsAgo.setMonth(elevenMonthsAgo.getMonth() - 11)
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "old-order",
        total: 1_000_000,
        occurredAt: elevenMonthsAgo.getTime(),
    })
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "new-order",
        total: 500_000,
    })
    assert.equal(crm.getCustomer(TENANT_A, customer.id).loyaltyPoints, 150)
    const lots = crm.listPointLots(TENANT_A, customer.id)
    assert.equal(lots.length, 2)
    assert.equal(lots[0]?.reference, "old-order")

    const spent = crm.recordPointsSpend(TENANT_A, {
        customerId: customer.id,
        points: 120,
        reference: "checkout-1",
    })
    assert.equal(spent.transaction.points, -120)
    assert.equal(spent.vndValue, 120, "1 point = 1 VND by default")
    assert.deepEqual(spent.transaction.lotAllocations, [
        { lotId: lots[0]?.id, points: 100 },
        { lotId: lots[1]?.id, points: 20 },
    ])
    const after = crm.listPointLots(TENANT_A, customer.id)
    assert.equal(after[0]?.pointsRemaining, 0)
    assert.equal(after[1]?.pointsRemaining, 30)
    assert.equal(crm.getPointsBalance(TENANT_A, customer.id).balance, 30)

    const replay = crm.recordPointsSpend(TENANT_A, {
        customerId: customer.id,
        points: 120,
        reference: "checkout-1",
    })
    assert.equal(replay.transaction.id, spent.transaction.id)
    assert.equal(
        crm.getPointsBalance(TENANT_A, customer.id).balance,
        30,
        "a replayed spend never deducts twice",
    )
    throwsCode(
        () =>
            crm.recordPointsSpend(TENANT_A, {
                customerId: customer.id,
                points: 31,
                reference: "checkout-2",
            }),
        "INSUFFICIENT_POINTS",
    )
    assert.equal(crm.getPointTransactions(TENANT_A, customer.id).total, 3)
})

test("GAP-06: expired lots leave the balance through the expiry sweep", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Expiring",
    })
    const thirteenMonthsAgo = new Date()
    thirteenMonthsAgo.setMonth(thirteenMonthsAgo.getMonth() - 13)
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "ancient-order",
        total: 1_000_000,
        occurredAt: thirteenMonthsAgo.getTime(),
    })
    assert.equal(crm.getCustomer(TENANT_A, customer.id).loyaltyPoints, 100)
    const balance = crm.getPointsBalance(TENANT_A, customer.id)
    assert.equal(balance.spendable, 0, "expired points are not spendable")
    assert.equal(balance.expiredPending, 100)
    const swept = crm.expirePoints(TENANT_A, customer.id)
    assert.equal(swept.expiredPoints, 100)
    assert.equal(crm.getCustomer(TENANT_A, customer.id).loyaltyPoints, 0)
    const again = crm.expirePoints(TENANT_A, customer.id)
    assert.equal(again.expiredPoints, 0, "the sweep is idempotent")
})

test("GAP-06: manual adjustments move points both ways, idempotent by reference", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Adjusted",
    })
    const granted = crm.adjustPoints(TENANT_A, {
        customerId: customer.id,
        points: 50,
        reference: "goodwill-1",
        reason: "service recovery",
    })
    assert.equal(granted.customer.loyaltyPoints, 50)
    const replay = crm.adjustPoints(TENANT_A, {
        customerId: customer.id,
        points: 50,
        reference: "goodwill-1",
    })
    assert.equal(replay.transaction.id, granted.transaction.id)
    assert.equal(crm.getCustomer(TENANT_A, customer.id).loyaltyPoints, 50)
    const deducted = crm.adjustPoints(TENANT_A, {
        customerId: customer.id,
        points: -20,
        reference: "correction-1",
    })
    assert.equal(deducted.customer.loyaltyPoints, 30)
    throwsCode(
        () =>
            crm.adjustPoints(TENANT_A, {
                customerId: customer.id,
                points: -31,
                reference: "correction-2",
            }),
        "INSUFFICIENT_POINTS",
    )
})

test("customers never leak across tenants", () => {
    const crm = new CustomerCrmService(new InMemoryCustomerStore())
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "A",
    })
    throwsCode(
        () => crm.getCustomer(TENANT_B, customer.id),
        "CUSTOMER_NOT_FOUND",
    )
    throwsCode(
        () => crm.resolveCustomer(TENANT_B, customer.id),
        "CUSTOMER_NOT_FOUND",
    )
    assert.equal(crm.listCustomers(TENANT_B).total, 0)
})
