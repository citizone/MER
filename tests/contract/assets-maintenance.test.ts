import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { AssetsMaintenanceService } from "../../packages/backend-modules/src/groups/industry/modules/assets-maintenance/application/assets-maintenance.service";
import { InMemoryAssetsMaintenanceStore } from "../../packages/backend-modules/src/groups/industry/modules/assets-maintenance/application/assets-maintenance-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const JAN_15_2026 = Date.UTC(2026, 0, 15);
const APR_15_2026 = Date.UTC(2026, 3, 15);

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
        audit,
        outbox,
        accounting,
    });
    const ast = new AssetsMaintenanceService(
        new InMemoryAssetsMaintenanceStore(),
        { audit, outbox, hrm },
    );
    return { audit, outbox, accounting, hrm, ast };
}

function makeAsset(stack: ReturnType<typeof makeStack>) {
    return stack.ast.createAsset(TENANT_A, {
        code: "AST-001",
        name: "Delivery motorbike",
        category: "vehicle",
        purchasedAt: JAN_15_2026,
        purchasePrice: 36_000_000,
        depreciationMonths: 36,
    });
}

test("register: duplicate code rejected, unknown department rejected", () => {
    const s = makeStack();
    const asset = makeAsset(s);
    assert.equal(asset.status, "active");
    throwsCode(() => makeAsset(s), "ASSET_CODE_TAKEN");
    throwsCode(
        () =>
            s.ast.createAsset(TENANT_A, {
                code: "AST-002",
                name: "Ghost asset",
                category: "vehicle",
                purchasedAt: JAN_15_2026,
                purchasePrice: 1_000_000,
                depreciationMonths: 12,
                departmentId: "00000000-0000-4000-8000-000000000000",
            }),
        "DEPARTMENT_NOT_FOUND",
    );
});

test("depreciation: straight line over whole calendar months, zero at end of life", () => {
    const s = makeStack();
    const asset = makeAsset(s);
    const atPurchase = s.ast.getDepreciation(TENANT_A, asset.id, JAN_15_2026);
    assert.equal(atPurchase.elapsedMonths, 0);
    assert.equal(atPurchase.bookValue, 36_000_000);
    const after3 = s.ast.getDepreciation(TENANT_A, asset.id, APR_15_2026);
    assert.equal(after3.monthlyAmount, 1_000_000);
    assert.equal(after3.elapsedMonths, 3);
    assert.equal(after3.accumulated, 3_000_000);
    assert.equal(after3.bookValue, 33_000_000);
    assert.equal(after3.fullyDepreciated, false);
    const afterLife = s.ast.getDepreciation(
        TENANT_A,
        asset.id,
        Date.UTC(2030, 0, 15),
    );
    assert.equal(afterLife.elapsedMonths, 36);
    assert.equal(afterLife.accumulated, 36_000_000);
    assert.equal(afterLife.bookValue, 0);
    assert.equal(afterLife.fullyDepreciated, true);
});

test("schedules: due check emits once per due date; completing the ticket rolls the schedule forward", () => {
    const s = makeStack();
    const asset = makeAsset(s);
    const schedule = s.ast.createSchedule(TENANT_A, {
        assetId: asset.id,
        intervalMonths: 3,
    });
    // First due three months after purchase.
    assert.equal(schedule.nextDueAt, APR_15_2026);
    assert.equal(
        s.ast.checkMaintenanceDue(TENANT_A, { at: Date.UTC(2026, 3, 14) })
            .length,
        0,
    );
    const due = s.ast.checkMaintenanceDue(TENANT_A, { at: APR_15_2026 });
    assert.equal(due.length, 1);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "ast.maintenance-due" }).length,
        1,
    );
    // Re-checking the same due date emits nothing new.
    assert.equal(
        s.ast.checkMaintenanceDue(TENANT_A, { at: APR_15_2026 }).length,
        0,
    );
    // Do the work; the schedule advances one interval from completion.
    const ticket = s.ast.createTicket(TENANT_A, {
        assetId: asset.id,
        scheduleId: schedule.id,
        title: "Quarterly service",
    });
    s.ast.startTicket(TENANT_A, ticket.id);
    const done = s.ast.completeTicket(TENANT_A, ticket.id, { cost: 450_000 });
    assert.equal(done.status, "done");
    assert.equal(done.cost, 450_000);
    const rolled = s.ast.listSchedules(TENANT_A, { assetId: asset.id })[0]!;
    assert.ok(rolled.nextDueAt > APR_15_2026);
    assert.equal(rolled.lastNotifiedDueAt, undefined);
});

test("retirement freezes the asset and announces the book value", () => {
    const s = makeStack();
    const asset = makeAsset(s);
    const retired = s.ast.retireAsset(TENANT_A, asset.id);
    assert.equal(retired.status, "retired");
    assert.equal(
        s.outbox.list(TENANT_A, { type: "ast.asset-retired" }).length,
        1,
    );
    // Retiring again is a no-op.
    s.ast.retireAsset(TENANT_A, asset.id);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "ast.asset-retired" }).length,
        1,
    );
    throwsCode(
        () => s.ast.createTicket(TENANT_A, { assetId: asset.id, title: "Fix" }),
        "ASSET_RETIRED",
    );
});

test("cross-tenant isolation for assets, schedules and tickets", () => {
    const s = makeStack();
    const asset = makeAsset(s);
    s.ast.createSchedule(TENANT_A, { assetId: asset.id, intervalMonths: 6 });
    const ticket = s.ast.createTicket(TENANT_A, {
        assetId: asset.id,
        title: "Inspect",
    });
    assert.equal(s.ast.listAssets(TENANT_B).total, 0);
    assert.equal(s.ast.listSchedules(TENANT_B).length, 0);
    assert.equal(s.ast.listTickets(TENANT_B).total, 0);
    throwsCode(() => s.ast.getAsset(TENANT_B, asset.id), "ASSET_NOT_FOUND");
    throwsCode(
        () => s.ast.getTicket(TENANT_B, ticket.id),
        "MAINTENANCE_TICKET_NOT_FOUND",
    );
});
