import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;
const T0 = 1_800_000_000_000;

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const sup = new SupportWarrantyService(new InMemorySupportWarrantyStore(), {
        audit,
        outbox,
    });
    return { audit, outbox, sup };
}

test("serials: registration is idempotent, conflicts are rejected", () => {
    const s = makeStack();
    const record = s.sup.registerSerial(TENANT_A, {
        serial: "imei-001",
        sku: "PHONE-1",
        category: "phone",
        sourceType: "pos-order",
        sourceId: "ORD-1",
        soldAt: T0,
        warrantyMonths: 12,
    });
    assert.equal(record.serial, "IMEI-001");
    const replay = s.sup.registerSerial(TENANT_A, {
        serial: "IMEI-001",
        sku: "PHONE-1",
        sourceType: "pos-order",
        sourceId: "ORD-1",
        soldAt: T0,
        warrantyMonths: 12,
    });
    assert.equal(replay.id, record.id);
    throwsCode(
        () =>
            s.sup.registerSerial(TENANT_A, {
                serial: "IMEI-001",
                sku: "PHONE-2",
                sourceType: "pos-order",
                sourceId: "ORD-2",
            }),
        "SERIAL_ALREADY_REGISTERED",
    );
    // Bulk registration from one sale document replays safely.
    const bulk = s.sup.registerSerialsFromSale(TENANT_A, {
        sourceType: "b2b-order",
        sourceId: "B2B-1",
        soldAt: T0,
        lines: [
            { serial: "SN-A", sku: "LAPTOP-1", warrantyMonths: 24 },
            { serial: "SN-B", sku: "LAPTOP-1", warrantyMonths: 24 },
        ],
    });
    assert.equal(bulk.length, 2);
    const bulkReplay = s.sup.registerSerialsFromSale(TENANT_A, {
        sourceType: "b2b-order",
        sourceId: "B2B-1",
        soldAt: T0,
        lines: [
            { serial: "SN-A", sku: "LAPTOP-1", warrantyMonths: 24 },
            { serial: "SN-B", sku: "LAPTOP-1", warrantyMonths: 24 },
        ],
    });
    assert.deepEqual(
        bulkReplay.map((entry) => entry.id),
        bulk.map((entry) => entry.id),
    );
    // The same serial value is a different unit in another tenant.
    const other = s.sup.registerSerial(TENANT_B, {
        serial: "IMEI-001",
        sku: "PHONE-1",
        soldAt: T0,
    });
    assert.notEqual(other.id, record.id);
    assert.equal(s.sup.listSerials(TENANT_B).total, 1);
});

test("components: a PC build's parts hang off the parent serial", () => {
    const s = makeStack();
    s.sup.registerSerial(TENANT_A, {
        serial: "PC-BUILD-1",
        sku: "PC-CUSTOM",
        soldAt: T0,
        warrantyMonths: 36,
    });
    s.sup.registerSerial(TENANT_A, {
        serial: "GPU-001",
        sku: "GPU-RTX",
        parentSerial: "PC-BUILD-1",
        soldAt: T0,
        warrantyMonths: 36,
    });
    const lookup = s.sup.lookupSerial(TENANT_A, "PC-BUILD-1", { at: T0 });
    assert.equal(lookup.coverage, "in-warranty");
    assert.equal(lookup.components.length, 1);
    assert.equal(lookup.components[0]?.serial, "GPU-001");
    throwsCode(
        () =>
            s.sup.registerSerial(TENANT_A, {
                serial: "RAM-001",
                sku: "RAM-16G",
                parentSerial: "NO-SUCH-BUILD",
            }),
        "PARENT_SERIAL_NOT_FOUND",
    );
});

test("claims: in-warranty repair is covered, exchange inside the window", () => {
    const s = makeStack();
    s.sup.registerSerial(TENANT_A, {
        serial: "IMEI-100",
        sku: "PHONE-1",
        category: "phone",
        soldAt: T0,
        warrantyMonths: 12,
    });
    const claim = s.sup.createClaim(TENANT_A, {
        serial: "IMEI-100",
        issue: "Does not power on",
        issueType: "manufacturer-defect",
        reportedAt: T0 + 10 * DAY,
    });
    assert.equal(claim.inWarranty, true);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "sup.claim-created" }).length,
        1,
    );
    const exchanged = s.sup.approveExchange(TENANT_A, claim.id, {
        replacementSerial: "IMEI-101",
    });
    assert.equal(exchanged.status, "done");
    assert.equal(exchanged.outcome, "replaced");
    assert.equal(exchanged.customerCharge, 0);
    assert.ok(exchanged.replacementSerialId);
    assert.equal(
        s.sup.lookupSerial(TENANT_A, "IMEI-100", { at: T0 + 11 * DAY })
            .coverage,
        "exchanged",
    );
    assert.equal(
        s.outbox.list(TENANT_A, { type: "sup.exchange-approved" }).length,
        1,
    );
    // A defect reported after the 30-day window cannot be exchanged.
    s.sup.registerSerial(TENANT_A, {
        serial: "IMEI-200",
        sku: "PHONE-1",
        category: "phone",
        soldAt: T0,
        warrantyMonths: 12,
    });
    const late = s.sup.createClaim(TENANT_A, {
        serial: "IMEI-200",
        issue: "Screen flicker",
        issueType: "manufacturer-defect",
        reportedAt: T0 + 45 * DAY,
    });
    throwsCode(
        () => s.sup.approveExchange(TENANT_A, late.id),
        "EXCHANGE_WINDOW_EXPIRED",
    );
});

test("claims: out-of-warranty completion bills the customer in full", () => {
    const s = makeStack();
    s.sup.registerSerial(TENANT_A, {
        serial: "IMEI-OLD",
        sku: "PHONE-0",
        soldAt: T0 - 400 * DAY,
        warrantyMonths: 12,
    });
    const claim = s.sup.createClaim(TENANT_A, {
        serial: "IMEI-OLD",
        issue: "Battery swollen",
        issueType: "wear",
        reportedAt: T0,
    });
    assert.equal(claim.inWarranty, false);
    s.sup.diagnoseClaim(TENANT_A, claim.id, {
        diagnosis: "Battery replacement needed",
        estimatedCost: 450_000,
    });
    s.sup.startRepair(TENANT_A, claim.id);
    const done = s.sup.completeClaim(TENANT_A, claim.id, {
        actualCost: 450_000,
    });
    assert.equal(done.coveredAmount, 0);
    assert.equal(done.customerCharge, 450_000);
    // Completing twice returns the finished claim without a second event.
    const again = s.sup.completeClaim(TENANT_A, claim.id, {
        actualCost: 450_000,
    });
    assert.equal(again.id, done.id);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "sup.claim-completed" }).length,
        1,
    );
    assert.equal(s.sup.listClaims(TENANT_B).total, 0);
});

test("extended packs move the coverage end; policy windows are per tenant", () => {
    const s = makeStack();
    const record = s.sup.registerSerial(TENANT_A, {
        serial: "IMEI-EXT",
        sku: "PHONE-1",
        soldAt: T0,
        warrantyMonths: 12,
    });
    const before = record.warrantyExpiresAt;
    s.sup.sellExtendedWarranty(TENANT_A, record.id, {
        extraMonths: 12,
        fee: 990_000,
    });
    const after = s.sup.getSerial(TENANT_A, record.id);
    assert.ok(after.warrantyExpiresAt > before);
    assert.equal(s.sup.listPacks(TENANT_A).total, 1);
    assert.equal(s.sup.getPolicy(TENANT_A).exchangeWindowDays, 30);
    s.sup.updatePolicy(TENANT_A, { exchangeWindowDays: 15 });
    assert.equal(s.sup.getPolicy(TENANT_A).exchangeWindowDays, 15);
    assert.equal(s.sup.getPolicy(TENANT_B).exchangeWindowDays, 30);
});
