import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { DeliveryCodService } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod.service";
import { InMemoryDeliveryCodStore } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { LogisticsService } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics.service";
import { InMemoryLogisticsStore } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics-store";

const TENANT = "11111111-1111-4111-8111-111111111111";

/**
 * Phase-2 Batch 2 stack: logistics-fulfilment on the shared backbone,
 * reading stock through catalog-inventory, platform fee/SLA tables
 * through delivery-cod (GAP-10), and handing COD reconciliations to
 * finance-receivables over the shared outbox — wired exactly as the
 * Nest modules wire them.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const deliveryCod = new DeliveryCodService(new InMemoryDeliveryCodStore(), {
		audit,
		outbox,
	});
	const logistics = new LogisticsService(new InMemoryLogisticsStore(), {
		audit,
		outbox,
		inventory,
		deliveryCod,
	});
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting },
	);
	finance.registerOutboxHandlers(outbox);
	logistics.registerOutboxHandlers(outbox);
	return {
		audit,
		outbox,
		inventory,
		deliveryCod,
		logistics,
		accounting,
		finance,
	};
}

function seedCarriers(stack: ReturnType<typeof makeStack>) {
	const ghn = stack.logistics.createCarrier(TENANT, {
		code: "ghn",
		name: "Express North",
	});
	const ghtk = stack.logistics.createCarrier(TENANT, {
		code: "ghtk",
		name: "Saver Delivery",
	});
	stack.logistics.createCarrierService(TENANT, ghn.id, {
		code: "express",
		name: "Express",
		estimatedTransitHours: 24,
	});
	stack.logistics.createRateTable(TENANT, {
		carrierId: ghn.id,
		zone: "HN",
		minDistanceKm: 0,
		maxDistanceKm: 20,
		baseFee: 30000,
		perKmFee: 2000,
	});
	stack.logistics.createRateTable(TENANT, {
		carrierId: ghtk.id,
		zone: "HN",
		minDistanceKm: 0,
		maxDistanceKm: 20,
		baseFee: 20000,
		perKmFee: 1000,
		perKgFee: 5000,
	});
	return { ghn, ghtk };
}

test("phase-2 batch 2: rate quote picks the cheapest matching carrier and carries the GAP-10 platform fee", () => {
	const s = makeStack();
	const { ghn, ghtk } = seedCarriers(s);
	s.deliveryCod.createFeeTable(TENANT, {
		name: "HN inner",
		zone: "HN",
		minDistanceKm: 0,
		maxDistanceKm: 20,
		baseFee: 15000,
		perKmFee: 1000,
	});
	s.deliveryCod.createSlaWindow(TENANT, {
		name: "HN same-day",
		zone: "HN",
		minDistanceKm: 0,
		maxDistanceKm: 20,
		promisedHours: 24,
		cutoffHour: 15,
	});
	const { quotes, platformFee } = s.logistics.quoteRates(TENANT, {
		zone: "HN",
		distanceKm: 10,
		weightGrams: 2000,
	});
	assert.equal(quotes.length, 2);
	// ghtk: 20000 + 1000*10 + 5000*2 = 40000 beats ghn: 30000 + 2000*10 = 50000.
	assert.equal(quotes[0]!.carrierId, ghtk.id);
	assert.equal(quotes[0]!.fee, 40000);
	assert.equal(quotes[1]!.carrierId, ghn.id);
	assert.equal(quotes[1]!.fee, 50000);
	// GAP-10 platform table: 15000 + 1000*10 = 25000 with a 24h promise.
	assert.equal(platformFee?.fee, 25000);
	assert.equal(platformFee?.promisedHours, 24);
});

test("phase-2 batch 2: shipment lifecycle, COD reconciliation with a difference, and the finance receivable", async () => {
	const s = makeStack();
	const { ghtk } = seedCarriers(s);
	const shipment = s.logistics.createShipment(TENANT, {
		sourceType: "omni-order",
		sourceId: "order-1001",
		carrierId: ghtk.id,
		zone: "HN",
		distanceKm: 10,
		weightGrams: 2000,
		address: "12 Hang Bai, Hoan Kiem",
		codAmount: 500000,
	});
	assert.equal(shipment.status, "created");
	assert.equal(shipment.shippingFee, 40000);

	const [dispatched] = s.logistics.bulkDispatch(TENANT, {
		shipmentIds: [shipment.id],
	});
	assert.equal(dispatched!.status, "dispatched");
	assert.equal(dispatched!.trackingCode, "GHTK-SH-0001");

	const batch = s.logistics.createLabelBatch(TENANT, {
		shipmentIds: [shipment.id],
	});
	assert.equal(batch.labels.length, 1);
	assert.equal(batch.labels[0]!.trackingCode, "GHTK-SH-0001");

	const inTransit = s.logistics.ingestCarrierWebhook(TENANT, "ghtk", {
		eventId: "wh-1",
		trackingCode: "GHTK-SH-0001",
		status: "in_transit",
	});
	assert.equal(inTransit.status, "in-transit");

	const delivered = s.logistics.ingestCarrierWebhook(TENANT, "ghtk", {
		eventId: "wh-2",
		trackingCode: "GHTK-SH-0001",
		status: "delivered",
		actualFee: 41000,
	});
	assert.equal(delivered.status, "delivered");
	assert.equal(delivered.actualFee, 41000);

	const reconciliation = s.logistics.createCodReconciliation(TENANT, {
		carrierId: ghtk.id,
		shipmentIds: [shipment.id],
		remittedAmount: 480000,
	});
	assert.equal(reconciliation.expectedAmount, 500000);
	assert.equal(reconciliation.difference, -20000);
	assert.equal(reconciliation.status, "open");

	// A difference must be explained before the reconciliation closes.
	assert.throws(() =>
		s.logistics.resolveCodReconciliation(TENANT, reconciliation.id, {}),
	);
	const resolved = s.logistics.resolveCodReconciliation(
		TENANT,
		reconciliation.id,
		{ note: "Carrier deducted a 20000 re-delivery fee, receipt attached" },
	);
	assert.equal(resolved.status, "resolved");

	// The cod-reconciled event opens the carrier receivable in finance.
	await s.outbox.dispatchPending();
	const document = s.finance.getDocumentBySource(
		TENANT,
		"logistics-cod-reconciliation",
		reconciliation.id,
	);
	assert.ok(document);
	assert.equal(document.direction, "receivable");
	assert.equal(document.counterpartyId, ghtk.id);
	assert.equal(document.total, 500000);
});

test("phase-2 batch 2: routing picks the nearest warehouse that actually has stock", () => {
	const s = makeStack();
	seedCarriers(s);
	const near = s.inventory.createWarehouse(TENANT, {
		code: "NEAR",
		name: "Near warehouse",
	});
	const far = s.inventory.createWarehouse(TENANT, {
		code: "FAR",
		name: "Far warehouse",
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: far.id,
		sku: "SKU-ROUTING",
		quantity: 5,
	});
	s.logistics.createRoutingRule(TENANT, {
		zone: "HN",
		warehouseId: near.id,
		distanceKm: 2,
		priority: 1,
	});
	s.logistics.createRoutingRule(TENANT, {
		zone: "HN",
		warehouseId: far.id,
		distanceKm: 15,
		priority: 2,
	});
	// The near warehouse is empty for this SKU, so routing falls
	// through to the far warehouse that can cover the lines.
	const routed = s.logistics.createShipment(TENANT, {
		zone: "HN",
		address: "1 Ba Trieu",
		lines: [{ sku: "SKU-ROUTING", quantity: 2 }],
	});
	assert.equal(routed.warehouseId, far.id);
	// Without lines there is nothing to cover: nearest wins.
	const unrouted = s.logistics.createShipment(TENANT, {
		zone: "HN",
		address: "1 Ba Trieu",
	});
	assert.equal(unrouted.warehouseId, near.id);
});

test("phase-2 batch 2: webhook replay is idempotent and terminal shipments ignore late events", () => {
	const s = makeStack();
	const { ghtk } = seedCarriers(s);
	const shipment = s.logistics.createShipment(TENANT, {
		carrierId: ghtk.id,
		zone: "HN",
		address: "9 Trang Tien",
	});
	const [dispatched] = s.logistics.bulkDispatch(TENANT, {
		shipmentIds: [shipment.id],
	});
	const trackingCode = dispatched!.trackingCode!;
	s.logistics.ingestCarrierWebhook(TENANT, "ghtk", {
		eventId: "wh-final",
		trackingCode,
		status: "delivered",
	});
	const before = s.logistics.getTracking(TENANT, shipment.id);
	assert.equal(before.shipment.status, "delivered");

	// Exact replay: same carrier event id, nothing is recorded twice.
	const replayed = s.logistics.ingestCarrierWebhook(TENANT, "ghtk", {
		eventId: "wh-final",
		trackingCode,
		status: "delivered",
	});
	assert.equal(replayed.status, "delivered");
	const afterReplay = s.logistics.getTracking(TENANT, shipment.id);
	assert.equal(afterReplay.events.length, before.events.length);

	// A late, different event cannot move a delivered shipment back.
	s.logistics.ingestCarrierWebhook(TENANT, "ghtk", {
		eventId: "wh-late",
		trackingCode,
		status: "in_transit",
	});
	const afterLate = s.logistics.getTracking(TENANT, shipment.id);
	assert.equal(afterLate.shipment.status, "delivered");
	assert.equal(afterLate.events.length, before.events.length);
});
