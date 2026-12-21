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
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { FnbKitchenService } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen.service";
import { InMemoryFnbKitchenStore } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen-store";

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
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const fnb = new FnbKitchenService(new InMemoryFnbKitchenStore(), {
		audit,
		outbox,
		pos,
		inventory,
		accounting,
		crm,
	});
	return { audit, outbox, inventory, accounting, crm, pos, fnb };
}

function makeRoom(stack: ReturnType<typeof makeStack>) {
	const warehouse = stack.inventory.createWarehouse(TENANT_A, {
		code: "MAIN",
		name: "Main",
	});
	const area = stack.fnb.createArea(TENANT_A, { name: "Terrace" });
	const table = stack.fnb.createTable(TENANT_A, {
		areaId: area.id,
		code: "T1",
		seats: 4,
	});
	const shift = stack.pos.openShift(TENANT_A, {
		cashierId: "cashier-1",
		openingCash: 1_000_000,
	});
	return { warehouse, area, table, shift };
}

test("tables: duplicate code rejected, occupied table cannot take a second order", () => {
	const s = makeStack();
	const { warehouse, area, table, shift } = makeRoom(s);
	throwsCode(
		() =>
			s.fnb.createTable(TENANT_A, {
				areaId: area.id,
				code: "t1",
				seats: 2,
			}),
		"TABLE_CODE_TAKEN",
	);
	const order = s.fnb.openOrder(TENANT_A, {
		tableId: table.id,
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "PHO", quantity: 1, unitPrice: 50_000 }],
		paymentMethod: "cash",
	});
	assert.equal(order.status, "open");
	assert.equal(order.total, 55_000);
	assert.equal(s.fnb.getTable(TENANT_A, table.id).status, "occupied");
	throwsCode(
		() =>
			s.fnb.openOrder(TENANT_A, {
				tableId: table.id,
				shiftId: shift.id,
				warehouseId: warehouse.id,
				lines: [{ sku: "PHO", quantity: 1, unitPrice: 50_000 }],
				paymentMethod: "cash",
			}),
		"TABLE_OCCUPIED",
	);
	// The sale exists once in POS and the revenue once in accounting.
	assert.equal(s.pos.listOrders(TENANT_A).total, 1);
	assert.equal(
		s.accounting.listEntries(TENANT_A, { referenceId: order.posOrderId })
			.total,
		1,
	);
});

test("kitchen: completing a ticket consumes recipe ingredients exactly once", () => {
	const s = makeStack();
	const { warehouse, table, shift } = makeRoom(s);
	s.inventory.receiveStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "FLOUR",
		quantity: 100,
	});
	s.inventory.receiveStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "EGG",
		quantity: 100,
	});
	s.fnb.upsertRecipe(TENANT_A, {
		dishSku: "CAKE",
		ingredients: [
			{ sku: "FLOUR", quantity: 2 },
			{ sku: "EGG", quantity: 1 },
		],
	});
	const order = s.fnb.openOrder(TENANT_A, {
		tableId: table.id,
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "CAKE", quantity: 3, unitPrice: 40_000 }],
		paymentMethod: "cash",
	});
	const ticket = s.fnb.getTicket(TENANT_A, order.ticketIds[0]!);
	assert.equal(ticket.status, "queued");
	s.fnb.startTicket(TENANT_A, ticket.id);
	const served = s.fnb.completeTicket(TENANT_A, ticket.id);
	assert.equal(served.status, "served");
	// 3 cakes x (2 flour + 1 egg).
	assert.equal(
		s.inventory.getBalance(TENANT_A, warehouse.id, "FLOUR").onHand,
		94,
	);
	assert.equal(
		s.inventory.getBalance(TENANT_A, warehouse.id, "EGG").onHand,
		97,
	);
	// Completing again deducts nothing more.
	s.fnb.completeTicket(TENANT_A, ticket.id);
	assert.equal(
		s.inventory.getBalance(TENANT_A, warehouse.id, "FLOUR").onHand,
		94,
	);
	// Table can close once the kitchen is done.
	const closed = s.fnb.closeTable(TENANT_A, table.id);
	assert.equal(closed.status, "free");
	assert.equal(s.fnb.getOrder(TENANT_A, order.id).status, "closed");
});

test("kitchen: insufficient ingredients block completion and keep the ticket cooking", () => {
	const s = makeStack();
	const { warehouse, table, shift } = makeRoom(s);
	s.inventory.receiveStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "FLOUR",
		quantity: 1,
	});
	s.fnb.upsertRecipe(TENANT_A, {
		dishSku: "CAKE",
		ingredients: [{ sku: "FLOUR", quantity: 2 }],
	});
	const order = s.fnb.openOrder(TENANT_A, {
		tableId: table.id,
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "CAKE", quantity: 1, unitPrice: 40_000 }],
		paymentMethod: "cash",
	});
	const ticket = s.fnb.getTicket(TENANT_A, order.ticketIds[0]!);
	throwsCode(
		() => s.fnb.completeTicket(TENANT_A, ticket.id),
		"INSUFFICIENT_STOCK",
	);
	assert.equal(s.fnb.getTicket(TENANT_A, ticket.id).status, "queued");
	// Closing the table is blocked while the ticket is open.
	throwsCode(
		() => s.fnb.closeTable(TENANT_A, table.id),
		"TABLE_HAS_OPEN_TICKETS",
	);
	// Cancelling the ticket unblocks the table.
	s.fnb.cancelTicket(TENANT_A, ticket.id);
	assert.equal(s.fnb.closeTable(TENANT_A, table.id).status, "free");
});

test("cross-tenant isolation for tables, recipes and tickets", () => {
	const s = makeStack();
	const { table } = makeRoom(s);
	s.fnb.upsertRecipe(TENANT_A, {
		dishSku: "PHO",
		ingredients: [{ sku: "FLOUR", quantity: 1 }],
	});
	assert.equal(s.fnb.listTables(TENANT_B).total, 0);
	assert.equal(s.fnb.listRecipes(TENANT_B).length, 0);
	assert.equal(s.fnb.listTickets(TENANT_B).total, 0);
	throwsCode(() => s.fnb.getTable(TENANT_B, table.id), "TABLE_NOT_FOUND");
	throwsCode(() => s.fnb.getRecipe(TENANT_B, "PHO"), "RECIPE_NOT_FOUND");
});

test("FNB-UP26: tickets split by station and dish-profit/table-turnover reports compute from sales data", () => {
	const s = makeStack();
	const { warehouse, table, shift } = makeRoom(s);
	s.fnb.upsertRecipe(TENANT_A, {
		dishSku: "PHO",
		station: "stove",
		ingredients: [{ sku: "BEEF", quantity: 1, unitCost: 20_000 }],
	});
	s.fnb.upsertRecipe(TENANT_A, {
		dishSku: "GOI-CUON",
		station: "cold",
		ingredients: [{ sku: "SHRIMP", quantity: 2 }],
	});
	const order = s.fnb.openOrder(TENANT_A, {
		tableId: table.id,
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [
			{ sku: "PHO", quantity: 2, unitPrice: 50_000 },
			{ sku: "PHO", quantity: 1, unitPrice: 50_000 },
			{ sku: "GOI-CUON", quantity: 1, unitPrice: 40_000 },
			{ sku: "TRA-DA", quantity: 1, unitPrice: 5_000 },
		],
		paymentMethod: "cash",
	});
	assert.equal(order.ticketIds.length, 3, "stove + cold + default station");
	const tickets = s.fnb.listTickets(TENANT_A, { orderId: order.id }).items;
	const stove = tickets.find((ticket) => ticket.station === "stove")!;
	assert.deepEqual(stove.lines, [
		{ dishSku: "PHO", quantity: 3, station: "stove" },
	]);
	assert.ok(tickets.some((ticket) => ticket.station === "cold"));
	assert.ok(tickets.some((ticket) => ticket.station === "kitchen"));
	assert.equal(
		s.fnb.listTickets(TENANT_A, { station: "cold" }).total,
		1,
	);
	const profit = s.fnb.getDishProfitReport(TENANT_A);
	const pho = profit.rows.find((row) => row.dishSku === "PHO")!;
	assert.equal(pho.quantitySold, 3);
	assert.equal(pho.revenue, 150_000);
	assert.equal(pho.ingredientCost, 60_000);
	assert.equal(pho.grossProfit, 90_000);
	assert.equal(pho.marginRate, 0.6);
	const goi = profit.rows.find((row) => row.dishSku === "GOI-CUON")!;
	assert.equal(goi.costKnown, false, "no unitCost -> profit not invented");
	assert.equal(goi.grossProfit, null);
	for (const ticket of tickets) s.fnb.cancelTicket(TENANT_A, ticket.id);
	s.fnb.closeTable(TENANT_A, table.id);
	const turnover = s.fnb.getTableTurnoverReport(TENANT_A);
	const row = turnover.find((entry) => entry.tableId === table.id)!;
	assert.equal(row.orderCount, 1);
	assert.equal(row.closedOrderCount, 1);
	assert.equal(row.totalRevenue, order.total);
	assert.equal(row.averageOrderValue, order.total);
	assert.ok(row.averageOccupancyMinutes !== null);
});
