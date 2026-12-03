import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import type { DomainEventEnvelope } from "../../packages/backend-platform/src/events/event-registry";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { AdvancedWarehouseService } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse.service";
import { InMemoryAdvancedWarehouseStore } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { outstandingOf } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/domain/finance-receivables";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { B2bSalesService } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales.service";
import { InMemoryB2bSalesStore } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales-store";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TENANT_OTHER = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;
const SKU = "SKU-TEE";

/**
 * The full batch-2 stack on one shared audit store and one shared
 * outbox — the same composition the API module graph approximates —
 * with every event consumer registered.
 */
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
    const purchasing = new PurchasingService(new InMemoryPurchasingStore(), {
        audit,
        outbox,
        inventory,
    });
    const warehouse = new AdvancedWarehouseService(
        new InMemoryAdvancedWarehouseStore(),
        { audit, outbox, inventory },
    );
    const omni = new OmnichannelService(new InMemoryOmnichannelStore(), {
        audit,
        outbox,
        inventory,
        accounting,
        crm,
    });
    const b2b = new B2bSalesService(new InMemoryB2bSalesStore(), {
        audit,
        outbox,
        crm,
        inventory,
        accounting,
        finance,
    });
    finance.registerOutboxHandlers(outbox);
    warehouse.registerOutboxHandlers(outbox);
    b2b.registerOutboxHandlers(outbox);
    return {
        audit,
        outbox,
        inventory,
        accounting,
        crm,
        finance,
        purchasing,
        warehouse,
        omni,
        b2b,
    };
}

test("batch-2 end-to-end: buy 100, count -2, sell 30 on credit, part-pay, import web order twice", async () => {
    const s = makeStack();
    const warehouse = s.inventory.createWarehouse(TENANT, {
        code: "MAIN",
        name: "Main warehouse",
    });

    // Warehouse layout first, so putaway can point at a real bin.
    const zone = s.warehouse.createZone(TENANT, {
        warehouseId: warehouse.id,
        code: "A",
        name: "Zone A",
    });
    const bin = s.warehouse.createBin(TENANT, {
        zoneId: zone.id,
        code: "A-01",
    });
    s.warehouse.assignBin(TENANT, { binId: bin.id, sku: SKU });

    // ── 1. PUR receives 100 units → INV up, FIN payable, ACC Dr156/Dr133/Cr331 ──
    const supplier = s.purchasing.createSupplier(TENANT, {
        code: "SUP-1",
        name: "Supplier One",
        paymentTermDays: 30,
    });
    const po = s.purchasing.createPurchaseOrder(TENANT, {
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        lines: [{ sku: SKU, quantity: 100, unitCost: 50_000, vatRate: 0.1 }],
    });
    s.purchasing.approvePurchaseOrder(TENANT, po.id);
    const { receipt } = s.purchasing.receiveGoods(TENANT, po.id, {
        lines: [{ sku: SKU, quantity: 100 }],
    });
    assert.equal(s.inventory.getBalance(TENANT, warehouse.id, SKU).onHand, 100);

    await s.outbox.dispatchPending();

    const payables = s.finance.listPayables(TENANT);
    assert.equal(payables.total, 1);
    const payable = payables.items[0]!;
    assert.equal(payable.total, 5_500_000);
    assert.equal(
        payable.dueDate - payable.issueDate,
        30 * DAY,
        "payable follows the supplier payment terms",
    );
    const purchaseJournal = s.accounting.listEntries(TENANT, {
        referenceType: "goods-received",
        referenceId: receipt.id,
    });
    assert.equal(purchaseJournal.total, 1);
    const pjLines = purchaseJournal.items[0]!.lines;
    assert.equal(
        pjLines.find((line) => line.accountCode === "156")?.debit,
        5_000_000,
    );
    assert.equal(
        pjLines.find((line) => line.accountCode === "133")?.debit,
        500_000,
    );
    assert.equal(
        pjLines.find((line) => line.accountCode === "331")?.credit,
        5_500_000,
    );
    assert.equal(
        pjLines.reduce((sum, line) => sum + line.debit, 0),
        pjLines.reduce((sum, line) => sum + line.credit, 0),
        "purchase journal balances",
    );

    // Re-delivery of the same event changes nothing (idempotent consumers).
    const goodsEvent = s.outbox.list(TENANT, { type: "pur.goods-received" })[0]!
        .envelope;
    s.finance.handleGoodsReceived(
        goodsEvent as DomainEventEnvelope<"pur.goods-received">,
    );
    assert.equal(s.finance.listPayables(TENANT).total, 1);
    assert.equal(
        s.accounting.listEntries(TENANT, { referenceType: "goods-received" })
            .total,
        1,
    );

    // ── 2. WMS putaway + cycle count with a -2 variance ──
    const suggestions = s.warehouse.listPutawaySuggestions(TENANT, {
        warehouseId: warehouse.id,
    });
    assert.equal(suggestions.total, 1);
    assert.equal(suggestions.items[0]!.suggestedBinId, bin.id);

    const session = s.warehouse.createCountSession(TENANT, {
        warehouseId: warehouse.id,
        skus: [SKU],
    });
    assert.equal(session.lines[0]!.expectedQuantity, 100);
    s.warehouse.recordCount(TENANT, session.id, {
        sku: SKU,
        countedQuantity: 98,
    });
    s.warehouse.closeCountSession(TENANT, session.id, {
        correlationId: "corr-count",
    });
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, SKU).onHand,
        98,
        "variance settled in the INV ledger",
    );
    const countMovements = s.inventory
        .listMovements(TENANT, { warehouseId: warehouse.id })
        .items.filter((movement) => movement.referenceType === "cycle-count");
    assert.equal(countMovements.length, 1);
    assert.equal(countMovements[0]!.quantityDelta, -2);
    assert.ok(
        s.audit.query(TENANT, { action: "inventory.stock-adjusted" }).total >=
            1,
        "the count adjustment is audited",
    );

    // ── 3. B2B credit sale of 30 units to a CRM customer ──
    const customer = s.crm.createCustomer(TENANT, {
        type: "business",
        name: "Acme Corp",
        taxCode: "0101234567",
    });
    const segment = s.crm.createSegment(TENANT, { name: "Wholesale" });
    s.crm.assignSegment(TENANT, customer.id, segment.id);
    s.b2b.setPriceListEntry(TENANT, {
        segmentId: segment.id,
        sku: SKU,
        unitPrice: 80_000,
    });

    const quotation = s.b2b.createQuotation(TENANT, {
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: SKU, quantity: 30 }],
    });
    assert.equal(quotation.total, 2_640_000);
    s.b2b.sendQuotation(TENANT, quotation.id);
    s.b2b.acceptQuotation(TENANT, quotation.id);
    const order = s.b2b.createOrderFromQuotation(TENANT, quotation.id);
    s.b2b.deliverOrder(TENANT, order.id);
    assert.equal(s.inventory.getBalance(TENANT, warehouse.id, SKU).onHand, 68);

    const invoice = s.b2b.issueInvoice(TENANT, order.id, { dueDays: 30 });
    await s.outbox.dispatchPending();

    const receivable = s.finance.getDocumentBySource(
        TENANT,
        "b2b-invoice",
        invoice.id,
    );
    assert.ok(receivable, "FIN holds the receivable");
    assert.equal(receivable!.total, 2_640_000);
    assert.equal(receivable!.dueDate, invoice.dueDate);
    assert.ok(
        Math.abs(receivable!.dueDate - (invoice.issuedAt + 30 * DAY)) < 1000,
        "AR is due in 30 days",
    );
    assert.equal(
        s.finance.listReceivables(TENANT).total,
        1,
        "event re-delivery did not duplicate the AR",
    );

    const salesJournal = s.accounting.listEntries(TENANT, {
        referenceType: "pos-order",
        referenceId: invoice.id,
    });
    assert.equal(salesJournal.total, 1);
    const sjLines = salesJournal.items[0]!.lines;
    assert.equal(
        sjLines.find((line) => line.accountCode === "131")?.debit,
        2_640_000,
    );
    assert.equal(
        sjLines.find((line) => line.accountCode === "511")?.credit,
        2_400_000,
    );
    assert.equal(
        sjLines.find((line) => line.accountCode === "3331")?.credit,
        240_000,
    );

    // ── 4. Partial payment: allocation, Dr111/Cr131 journal, partial status ──
    const payment = s.finance.recordPayment(TENANT, {
        direction: "in",
        counterpartyId: customer.id,
        method: "cash",
        amount: 1_000_000,
        allocations: [{ documentId: receivable!.id, amount: 1_000_000 }],
    });
    const afterPayment = s.finance.getDocument(TENANT, receivable!.id);
    assert.equal(afterPayment.status, "partially-paid");
    assert.equal(outstandingOf(afterPayment), 1_640_000);
    const paymentJournal = s.accounting.listEntries(TENANT, {
        referenceType: "fin-payment",
        referenceId: payment.id,
    });
    assert.equal(paymentJournal.total, 1);
    const payLines = paymentJournal.items[0]!.lines;
    assert.equal(
        payLines.find((line) => line.accountCode === "111")?.debit,
        1_000_000,
    );
    assert.equal(
        payLines.find((line) => line.accountCode === "131")?.credit,
        1_000_000,
    );

    await s.outbox.dispatchPending();
    assert.equal(s.b2b.getInvoice(TENANT, invoice.id).status, "partially-paid");
    assert.equal(s.b2b.getOrder(TENANT, order.id).status, "partially-paid");

    // ── 5. OMNI web order imported twice: processed exactly once ──
    const channel = s.omni.createChannel(TENANT, {
        type: "web-storefront",
        name: "Web store",
        warehouseId: warehouse.id,
        stockBuffer: 0,
    });
    const importInput = {
        channelId: channel.id,
        externalOrderId: "WEB-1001",
        customerId: customer.id,
        lines: [{ sku: SKU, quantity: 5, unitPrice: 90_000, vatRate: 0.1 }],
    };
    const first = s.omni.importOrder(TENANT, importInput);
    assert.equal(first.duplicated, false);
    const second = s.omni.importOrder(TENANT, importInput);
    assert.equal(second.duplicated, true);
    assert.equal(second.order.id, first.order.id);
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, SKU).onHand,
        63,
        "stock drops by 5 once: 68 - 5",
    );
    assert.equal(
        s.accounting.listEntries(TENANT, {
            referenceType: "pos-order",
            referenceId: "WEB-1001",
        }).total,
        1,
        "channel revenue is posted once",
    );
    await s.outbox.dispatchPending();
    const pickTasks = s.warehouse.listPickTasks(TENANT, {
        referenceId: first.order.id,
    });
    assert.equal(
        pickTasks.total,
        1,
        "the imported order produced one WMS pick task",
    );
    assert.equal(pickTasks.items[0]!.lines[0]!.quantity, 5);

    // ── 6. Aging reflects exactly what is still owed ──
    const aging = s.finance.getAging(TENANT, { asOf: Date.now() });
    assert.equal(aging.receivables.total, 1_640_000);
    assert.equal(aging.receivables.current, 1_640_000);
    assert.equal(aging.payables.total, 5_500_000);
    assert.equal(aging.payables.current, 5_500_000);

    const trial = s.accounting.getTrialBalance(TENANT);
    assert.equal(
        trial.totalDebit,
        trial.totalCredit,
        "the whole flow keeps the ledger balanced",
    );

    // Nothing leaks to another tenant.
    assert.equal(s.finance.listDocuments(TENANT_OTHER).total, 0);
    assert.equal(
        s.inventory.getBalance(TENANT_OTHER, warehouse.id, SKU).onHand,
        0,
    );
    assert.equal(s.b2b.listOrders(TENANT_OTHER).total, 0);
});
