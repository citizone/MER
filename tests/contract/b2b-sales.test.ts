import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { B2bSalesService } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales.service";
import { InMemoryB2bSalesStore } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const inventory = new CatalogInventoryService(
        new InMemoryInventoryStore(),
        { audit, outbox },
    );
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
        audit,
        outbox,
    });
    const finance = new FinanceReceivablesService(
        new InMemoryFinanceReceivablesStore(),
        { audit, outbox, accounting },
    );
    const b2b = new B2bSalesService(new InMemoryB2bSalesStore(), {
        audit,
        outbox,
        crm,
        inventory,
        accounting,
        finance,
    });
    finance.registerOutboxHandlers(outbox);
    b2b.registerOutboxHandlers(outbox);
    return { audit, outbox, inventory, accounting, crm, finance, b2b };
}

function makeCustomerWithStock(
    stack: ReturnType<typeof makeStack>,
    stock = 100,
) {
    const warehouse = stack.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    stack.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: stock,
    });
    const customer = stack.crm.createCustomer(TENANT_A, {
        type: "business",
        name: "Acme Corp",
        taxCode: "0101234567",
    });
    const segment = stack.crm.createSegment(TENANT_A, { name: "Wholesale" });
    stack.crm.assignSegment(TENANT_A, customer.id, segment.id);
    stack.b2b.setPriceListEntry(TENANT_A, {
        segmentId: segment.id,
        sku: "SKU-TEE",
        unitPrice: 80_000,
    });
    return { warehouse, customer, segment };
}

function acceptedOrder(stack: ReturnType<typeof makeStack>, quantity = 30) {
    const { warehouse, customer } = makeCustomerWithStock(stack);
    const quotation = stack.b2b.createQuotation(TENANT_A, {
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "SKU-TEE", quantity }],
    });
    stack.b2b.sendQuotation(TENANT_A, quotation.id);
    stack.b2b.acceptQuotation(TENANT_A, quotation.id);
    const order = stack.b2b.createOrderFromQuotation(TENANT_A, quotation.id);
    return { warehouse, customer, quotation, order };
}

test("quotation prices resolve from the customer segment price list", () => {
    const stack = makeStack();
    const { warehouse, customer } = makeCustomerWithStock(stack);
    const quotation = stack.b2b.createQuotation(TENANT_A, {
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "SKU-TEE", quantity: 10 }],
    });
    assert.equal(quotation.lines[0]!.unitPrice, 80_000, "segment price wins");
    assert.equal(quotation.subtotal, 800_000);
    assert.equal(quotation.vatAmount, 80_000);
    assert.equal(quotation.total, 880_000);
    assert.equal(quotation.status, "draft");
    throwsCode(
        () =>
            stack.b2b.createQuotation(TENANT_A, {
                customerId: customer.id,
                warehouseId: warehouse.id,
                lines: [{ sku: "SKU-UNKNOWN", quantity: 1 }],
            }),
        "PRICE_NOT_FOUND",
    );
    assert.equal(stack.b2b.listQuotations(TENANT_B).total, 0);
});

test("quotation state machine: only sent can be accepted, expired cannot", () => {
    const stack = makeStack();
    const { warehouse, customer } = makeCustomerWithStock(stack);
    const draft = stack.b2b.createQuotation(TENANT_A, {
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "SKU-TEE", quantity: 1 }],
    });
    throwsCode(
        () => stack.b2b.acceptQuotation(TENANT_A, draft.id),
        "INVALID_QUOTATION_STATUS",
    );
    const stale = stack.b2b.createQuotation(TENANT_A, {
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "SKU-TEE", quantity: 1 }],
        validUntil: Date.now() - 1000,
    });
    throwsCode(
        () => stack.b2b.sendQuotation(TENANT_A, stale.id),
        "QUOTATION_EXPIRED",
    );
    assert.equal(stack.b2b.getQuotation(TENANT_A, stale.id).status, "expired");
    throwsCode(
        () => stack.b2b.acceptQuotation(TENANT_A, stale.id),
        "INVALID_QUOTATION_STATUS",
    );
});

test("one order per accepted quotation; delivery issues stock all-or-nothing", () => {
    const stack = makeStack();
    const { warehouse, order } = acceptedOrder(stack, 30);
    assert.equal(order.status, "confirmed");
    throwsCode(
        () => stack.b2b.createOrderFromQuotation(TENANT_A, order.quotationId),
        "ORDER_ALREADY_CREATED",
    );
    const delivered = stack.b2b.deliverOrder(TENANT_A, order.id);
    assert.equal(delivered.status, "delivered");
    assert.equal(
        stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        70,
    );

    const stack2 = makeStack();
    const big = acceptedOrder(stack2, 30);
    // Drain stock below the order demand: delivery must refuse and issue nothing.
    stack2.inventory.issueStock(TENANT_A, {
        warehouseId: big.warehouse.id,
        sku: "SKU-TEE",
        quantity: 80,
    });
    throwsCode(
        () => stack2.b2b.deliverOrder(TENANT_A, big.order.id),
        "INSUFFICIENT_STOCK",
    );
    assert.equal(
        stack2.inventory.getBalance(TENANT_A, big.warehouse.id, "SKU-TEE")
            .onHand,
        20,
    );
});

test("invoicing posts Dr131 revenue, creates the FIN receivable and is idempotent", async () => {
    const stack = makeStack();
    const { order } = acceptedOrder(stack, 30);
    stack.b2b.deliverOrder(TENANT_A, order.id);
    const invoice = stack.b2b.issueInvoice(TENANT_A, order.id, { dueDays: 30 });
    assert.equal(invoice.total, 2_640_000);
    assert.equal(invoice.dueDate - invoice.issuedAt >= 30 * DAY - 1000, true);
    assert.equal(stack.b2b.getOrder(TENANT_A, order.id).status, "invoiced");

    const revenue = stack.accounting.listEntries(TENANT_A, {
        referenceType: "pos-order",
        referenceId: invoice.id,
    });
    assert.equal(revenue.total, 1);
    const lines = revenue.items[0]!.lines;
    assert.equal(
        lines.find((line) => line.accountCode === "131")?.debit,
        2_640_000,
    );
    assert.equal(
        lines.find((line) => line.accountCode === "511")?.credit,
        2_400_000,
    );
    assert.equal(
        lines.find((line) => line.accountCode === "3331")?.credit,
        240_000,
    );

    const receivable = stack.finance.getDocumentBySource(
        TENANT_A,
        "b2b-invoice",
        invoice.id,
    );
    assert.ok(receivable);
    assert.equal(receivable!.total, 2_640_000);
    assert.equal(receivable!.dueDate, invoice.dueDate);

    // The b2b.invoice-issued event also reaches FIN: still one receivable.
    await stack.outbox.dispatchPending();
    assert.equal(stack.finance.listReceivables(TENANT_A).total, 1);
    // Re-issuing returns the same invoice and posts nothing new.
    const again = stack.b2b.issueInvoice(TENANT_A, order.id);
    assert.equal(again.id, invoice.id);
    assert.equal(
        stack.accounting.listEntries(TENANT_A, { referenceId: invoice.id })
            .total,
        1,
    );
});
