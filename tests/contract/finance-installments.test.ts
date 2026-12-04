import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;
const T0 = 1_700_000_000_000;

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
    const finance = new FinanceReceivablesService(
        new InMemoryFinanceReceivablesStore(),
        { audit, outbox, accounting },
    );
    return { audit, outbox, accounting, finance };
}

test("GAP-02: contract splits into equal periods, the last absorbing the remainder", () => {
    const { finance } = makeStack();
    const { contract, periods } = finance.createInstallmentContract(TENANT_A, {
        source: "finance-company",
        provider: "Home Credit",
        orderReference: "pos-order-1",
        customerId: "customer-1",
        goodsAmount: 1_000_000,
        termMonths: 3,
        firstDueDate: T0,
    });
    assert.equal(contract.financedAmount, 1_000_000);
    assert.equal(contract.feeAmount, 0);
    assert.equal(contract.totalPayable, 1_000_000);
    assert.equal(contract.status, "pending-approval");
    assert.deepEqual(
        periods.map((period) => period.amount),
        [333_333, 333_333, 333_334],
    );
    assert.equal(
        periods.reduce((sum, period) => sum + period.amount, 0),
        contract.totalPayable,
    );
    assert.deepEqual(
        periods.map((period) => period.dueDate),
        [T0, T0 + 30 * DAY, T0 + 60 * DAY],
    );
});

test("GAP-02: flat provider fee is charged on the financed amount", () => {
    const { finance } = makeStack();
    const { contract } = finance.createInstallmentContract(TENANT_A, {
        source: "credit-card",
        provider: "VCB",
        flatFeePercent: 10,
        orderReference: "pos-order-2",
        customerId: "customer-1",
        goodsAmount: 12_000_000,
        downPayment: 2_000_000,
        termMonths: 10,
        firstDueDate: T0,
    });
    assert.equal(contract.financedAmount, 10_000_000);
    assert.equal(contract.feeAmount, 1_000_000);
    assert.equal(contract.totalPayable, 11_000_000);
});

test("GAP-02: due periods become receivables once, payments settle them, contract completes", () => {
    const { finance } = makeStack();
    const { contract, periods } = finance.createInstallmentContract(TENANT_A, {
        source: "finance-company",
        provider: "Home Credit",
        orderReference: "pos-order-3",
        customerId: "customer-1",
        goodsAmount: 12_000_000,
        downPayment: 2_000_000,
        termMonths: 10,
        firstDueDate: T0,
    });
    assert.equal(contract.financedAmount, 10_000_000);
    assert.ok(periods.every((period) => period.amount === 1_000_000));

    // Generation only scans active contracts: a pending contract
    // produces nothing yet.
    assert.deepEqual(
        finance.generateDueReceivables(TENANT_A, { asOf: T0 }).generated,
        [],
    );

    finance.decideInstallmentContract(TENANT_A, contract.id, "approve");
    const first = finance.generateDueReceivables(TENANT_A, { asOf: T0 });
    assert.equal(first.generated.length, 1);
    const document = first.generated[0]!;
    assert.equal(document.sourceType, "installment-period");
    assert.equal(document.sourceId, periods[0]!.id);
    assert.equal(document.total, 1_000_000);
    assert.equal(document.counterpartyId, "customer-1");

    // Idempotent: generating again creates nothing new.
    assert.deepEqual(
        finance.generateDueReceivables(TENANT_A, { asOf: T0 }).generated,
        [],
    );

    finance.recordPayment(TENANT_A, {
        direction: "in",
        counterpartyId: "customer-1",
        method: "bank-transfer",
        amount: 1_000_000,
        allocations: [{ documentId: document.id, amount: 1_000_000 }],
    });
    const synced = finance.syncInstallmentStatuses(TENANT_A, { asOf: T0 });
    const view = finance.getInstallmentContract(TENANT_A, contract.id);
    assert.equal(view.periods[0]!.status, "paid");
    assert.equal(view.contract.status, "active");
    assert.equal(synced.contracts.length, 0);

    // Generate and pay every remaining period, then the contract completes.
    const rest = finance.generateDueReceivables(TENANT_A, {
        asOf: T0 + 9 * 30 * DAY,
    });
    assert.equal(rest.generated.length, 9);
    for (const doc of rest.generated) {
        finance.recordPayment(TENANT_A, {
            direction: "in",
            counterpartyId: "customer-1",
            method: "cash",
            amount: doc.total,
            allocations: [{ documentId: doc.id, amount: doc.total }],
        });
    }
    finance.syncInstallmentStatuses(TENANT_A, { asOf: T0 + 9 * 30 * DAY });
    const done = finance.getInstallmentContract(TENANT_A, contract.id);
    assert.equal(done.contract.status, "completed");
    assert.ok(done.periods.every((period) => period.status === "paid"));
});

test("GAP-02: overdue unpaid periods flag the contract defaulted", () => {
    const { finance } = makeStack();
    const { contract } = finance.createInstallmentContract(TENANT_A, {
        source: "bnpl",
        provider: "Kredivo",
        orderReference: "pos-order-4",
        customerId: "customer-2",
        goodsAmount: 3_000_000,
        termMonths: 3,
        firstDueDate: T0,
    });
    finance.decideInstallmentContract(TENANT_A, contract.id, "approve");
    finance.generateDueReceivables(TENANT_A, { asOf: T0 });
    const touched = finance.syncInstallmentStatuses(TENANT_A, {
        asOf: T0 + DAY,
    });
    assert.equal(touched.contracts.length, 1);
    assert.equal(
        finance.getInstallmentContract(TENANT_A, contract.id).contract.status,
        "defaulted",
    );
});

test("GAP-02: validation and tenant isolation", () => {
    const { finance } = makeStack();
    throwsCode(
        () =>
            finance.createInstallmentContract(TENANT_A, {
                source: "bnpl",
                provider: "Kredivo",
                orderReference: "pos-order-5",
                customerId: "customer-1",
                goodsAmount: 3_000_000,
                termMonths: 2,
            }),
        "INVALID_INSTALLMENT_TERM",
    );
    throwsCode(
        () =>
            finance.createInstallmentContract(TENANT_A, {
                source: "bnpl",
                provider: "Kredivo",
                orderReference: "pos-order-5",
                customerId: "customer-1",
                goodsAmount: 3_000_000,
                downPayment: 3_000_000,
                termMonths: 6,
            }),
        "DOWN_PAYMENT_NOT_BELOW_TOTAL",
    );
    const { contract } = finance.createInstallmentContract(TENANT_A, {
        source: "credit-card",
        provider: "TCB",
        orderReference: "pos-order-6",
        customerId: "customer-1",
        goodsAmount: 6_000_000,
        termMonths: 6,
    });
    throwsCode(
        () => finance.getInstallmentContract(TENANT_B, contract.id),
        "INSTALLMENT_CONTRACT_NOT_FOUND",
    );
    // A rejected contract cannot be decided again.
    finance.decideInstallmentContract(TENANT_A, contract.id, "reject");
    throwsCode(
        () => finance.decideInstallmentContract(TENANT_A, contract.id, "approve"),
        "INSTALLMENT_NOT_PENDING",
    );
});
