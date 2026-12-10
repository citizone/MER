import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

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
	const omni = new OmnichannelService(new InMemoryOmnichannelStore(), {
		audit,
		outbox,
		inventory,
		accounting,
		crm,
	});
	return { audit, outbox, inventory, accounting, crm, omni };
}

function makeChannel(stack: ReturnType<typeof makeStack>, stockBuffer = 0) {
	const warehouse = stack.inventory.createWarehouse(TENANT_A, {
		code: "MAIN",
		name: "Main",
	});
	stack.inventory.receiveStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "SKU-TEE",
		quantity: 20,
	});
	const channel = stack.omni.createChannel(TENANT_A, {
		type: "web-storefront",
		name: "Web store",
		warehouseId: warehouse.id,
		stockBuffer,
	});
	return { warehouse, channel };
}

test("channel availability is INV available minus the configured buffer", () => {
	const stack = makeStack();
	const { channel } = makeChannel(stack, 5);
	const availability = stack.omni.getChannelAvailability(
		TENANT_A,
		channel.id,
	);
	assert.equal(availability.length, 1);
	assert.equal(availability[0]!.available, 20);
	assert.equal(availability[0]!.channelAvailable, 15);
	throwsCode(
		() =>
			stack.omni.importOrder(TENANT_A, {
				channelId: channel.id,
				externalOrderId: "WEB-1",
				lines: [{ sku: "SKU-TEE", quantity: 16, unitPrice: 90_000 }],
			}),
		"INSUFFICIENT_CHANNEL_STOCK",
	);
});

test("an imported order issues stock, posts revenue once and records the CRM purchase", () => {
	const stack = makeStack();
	const { warehouse, channel } = makeChannel(stack);
	const customer = stack.crm.createCustomer(TENANT_A, {
		type: "individual",
		name: "Web Buyer",
	});
	const { order, duplicated } = stack.omni.importOrder(TENANT_A, {
		channelId: channel.id,
		externalOrderId: "WEB-100",
		customerId: customer.id,
		lines: [
			{ sku: "SKU-TEE", quantity: 5, unitPrice: 90_000, vatRate: 0.1 },
		],
	});
	assert.equal(duplicated, false);
	assert.equal(order.total, 495_000);
	assert.equal(
		stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
		15,
	);
	const revenue = stack.accounting.listEntries(TENANT_A, {
		referenceType: "pos-order",
		referenceId: "WEB-100",
	});
	assert.equal(revenue.total, 1, "revenue is keyed by the external order id");
	assert.equal(stack.crm.getPurchaseHistory(TENANT_A, customer.id).total, 1);
	assert.equal(
		stack.crm.getCustomer(TENANT_A, customer.id).loyaltyPoints,
		49,
	);
	const events = stack.outbox.list(TENANT_A, { type: "omni.order-imported" });
	assert.equal(events.length, 1);
});

test("importing the same external order twice processes it exactly once", () => {
	const stack = makeStack();
	const { warehouse, channel } = makeChannel(stack);
	const input = {
		channelId: channel.id,
		externalOrderId: "WEB-200",
		lines: [
			{ sku: "SKU-TEE", quantity: 5, unitPrice: 90_000, vatRate: 0.1 },
		],
	};
	const first = stack.omni.importOrder(TENANT_A, input);
	const second = stack.omni.importOrder(TENANT_A, input);
	assert.equal(second.duplicated, true);
	assert.equal(second.order.id, first.order.id);
	assert.equal(
		stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
		15,
		"stock is deducted once",
	);
	assert.equal(
		stack.accounting.listEntries(TENANT_A, { referenceId: "WEB-200" })
			.total,
		1,
		"revenue is posted once",
	);
	assert.equal(stack.omni.listOrders(TENANT_A).total, 1);
});

test("channels and orders never leak across tenants; inactive channels refuse imports", () => {
	const stack = makeStack();
	const { channel } = makeChannel(stack);
	assert.equal(stack.omni.listChannels(TENANT_B).total, 0);
	throwsCode(
		() => stack.omni.getChannel(TENANT_B, channel.id),
		"CHANNEL_NOT_FOUND",
	);
	stack.omni.updateChannel(TENANT_A, channel.id, { active: false });
	throwsCode(
		() =>
			stack.omni.importOrder(TENANT_A, {
				channelId: channel.id,
				externalOrderId: "WEB-300",
				lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 1_000 }],
			}),
		"CHANNEL_INACTIVE",
	);
});

test("OMNI-UP26: fee statement import matches, flags discrepancy/unmatched, is idempotent and reports totals", () => {
	const stack = makeStack();
	const { channel } = makeChannel(stack);
	// Order total = 2 x 90,000 + 10% VAT = 198,000.
	stack.omni.importOrder(TENANT_A, {
		channelId: channel.id,
		externalOrderId: "SP-1",
		lines: [{ sku: "SKU-TEE", quantity: 2, unitPrice: 90_000 }],
	});
	stack.omni.importOrder(TENANT_A, {
		channelId: channel.id,
		externalOrderId: "SP-2",
		lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 90_000 }],
	});
	const rows = [
		// Expected payout 198,000 - 19,800 = 178,200: exact match.
		{ externalOrderId: "SP-1", feeAmount: 19_800, payoutAmount: 178_200 },
		// Expected 99,000 - 9,900 = 89,100 but paid 80,000: discrepancy -9,100.
		{ externalOrderId: "SP-2", feeAmount: 9_900, payoutAmount: 80_000 },
		{ externalOrderId: "SP-404", feeAmount: 5_000, payoutAmount: 45_000 },
	];
	const imported = stack.omni.importChannelFeeStatement(TENANT_A, {
		channelId: channel.id,
		rows,
	});
	assert.equal(imported.imported, 3);
	assert.equal(imported.matched, 1);
	assert.equal(imported.discrepancy, 1);
	assert.equal(imported.unmatched, 1);
	const replay = stack.omni.importChannelFeeStatement(TENANT_A, {
		channelId: channel.id,
		rows,
	});
	assert.equal(replay.imported, 0);
	assert.equal(replay.duplicated, 3);
	assert.equal(stack.omni.listChannelFeeStatements(TENANT_A).length, 3);
	const report = stack.omni.getChannelFeeReport(TENANT_A, {
		channelId: channel.id,
	});
	assert.equal(report.statementCount, 3);
	assert.equal(report.totalFees, 34_700);
	assert.equal(report.totalPayout, 303_200);
	assert.equal(report.totalDiscrepancy, -9_100);
	assert.equal(report.totalAbsoluteDiscrepancy, 9_100);
	assert.equal(report.discrepancyCount, 1);
	assert.equal(report.unmatchedCount, 1);
});

test("admin auto-search filters channels/orders/pre-orders; channels newest-first", () => {
	const stack = makeStack();
	const { warehouse, channel } = makeChannel(stack);
	const second = stack.omni.createChannel(TENANT_A, {
		type: "marketplace",
		name: "Shopee Mall",
		warehouseId: warehouse.id,
	});
	const channels = stack.omni.listChannels(TENANT_A, {});
	assert.equal(channels.items[0]?.id, second.id);
	assert.equal(
		stack.omni.listChannels(TENANT_A, { search: "shopee" }).total,
		1,
	);
	stack.omni.importOrder(TENANT_A, {
		channelId: channel.id,
		externalOrderId: "WEB-SEARCH-1",
		lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 90_000 }],
	});
	assert.equal(
		stack.omni.listOrders(TENANT_A, { search: "web-search" }).total,
		1,
	);
	assert.equal(
		stack.omni.listOrders(TENANT_A, { search: "sku-tee" }).total,
		1,
	);
	assert.equal(
		stack.omni.listOrders(TENANT_B, { search: "web-search" }).total,
		0,
	);
	const customer = stack.crm.createCustomer(TENANT_A, {
		type: "individual",
		name: "Khach Dat Truoc",
	});
	const pre = stack.omni.createPreOrder(TENANT_A, {
		customerId: customer.id,
		warehouseId: warehouse.id,
		sku: "SKU-PRE-01",
		quantity: 1,
		unitPrice: 100_000,
	});
	assert.equal(
		stack.omni.listPreOrders(TENANT_A, { search: "pre-01" }).items[0]?.id,
		pre.id,
	);
});
