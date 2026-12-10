import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { ServicesBookingService } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking.service";
import { InMemoryServicesBookingStore } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking-store";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { B2bSalesService } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales.service";
import { InMemoryB2bSalesStore } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { MockWinbackNotifier } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/winback-notifier";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CustomerSelfServiceService } from "../../packages/backend-modules/src/groups/sales/modules/customer-self-service/application/customer-self-service.service";
import { InMemoryCustomerSelfServiceStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-self-service/application/customer-self-service-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { LogisticsService } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics.service";
import { InMemoryLogisticsStore } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const DAY_MS = 86_400_000;
const T0 = 1_800_000_000_000;

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

/**
 * Phase-2 Batch 6 stack: customer self-service wired exactly as its
 * Nest module wires it — CRM, POS, omnichannel, B2B, logistics,
 * support-warranty and services-booking are the real services on the
 * shared audit + outbox backbone, and CRM's winback reactivation
 * handlers are subscribed to the same outbox, as in production.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const winbackNotifier = new MockWinbackNotifier();
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
		winbackNotifier,
	});
	crm.registerOutboxHandlers(outbox);
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const finance = new FinanceReceivablesService(
		new InMemoryFinanceReceivablesStore(),
		{ audit, outbox, accounting },
	);
	const posStore = new InMemoryPosStore();
	const pos = new PosSalesService(posStore, { audit, outbox });
	const masterPrices = new Map<string, number>([
		["SKU-1", 1_000_000],
		["SKU-2", 500_000],
	]);
	const omni = new OmnichannelService(new InMemoryOmnichannelStore(), {
		audit,
		outbox,
		inventory,
		accounting,
		crm,
		masterPrices: {
			resolveMasterPrice: async (_tenantId: string, sku: string) =>
				masterPrices.get(sku),
		},
	});
	const b2b = new B2bSalesService(new InMemoryB2bSalesStore(), {
		audit,
		outbox,
		crm,
		inventory,
		accounting,
		finance,
	});
	const logistics = new LogisticsService(new InMemoryLogisticsStore(), {
		audit,
		outbox,
		inventory,
	});
	const support = new SupportWarrantyService(
		new InMemorySupportWarrantyStore(),
		{ audit, outbox, crm },
	);
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
		audit,
		outbox,
		accounting,
	});
	const bookings = new ServicesBookingService(
		new InMemoryServicesBookingStore(),
		{ audit, outbox, hrm, crm, accounting },
	);
	const selfService = new CustomerSelfServiceService(
		new InMemoryCustomerSelfServiceStore(),
		{
			audit,
			outbox,
			crm,
			pos,
			omni,
			b2b,
			logistics,
			support,
			bookings,
		},
	);
	return {
		audit,
		outbox,
		winbackNotifier,
		crm,
		inventory,
		accounting,
		finance,
		pos,
		posStore,
		omni,
		b2b,
		logistics,
		support,
		hrm,
		bookings,
		selfService,
	};
}

/** Seeds customers A and B, their accounts, and one POS order for A. */
function seedCustomers(s: ReturnType<typeof makeStack>) {
	const customerA = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Nguyen Van A",
		phone: "0901000001",
	});
	const customerB = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Tran Thi B",
		phone: "0901000002",
	});
	const accountA = s.selfService.createAccount(TENANT, {
		userId: "user-a",
		customerId: customerA.id,
	});
	const accountB = s.selfService.createAccount(TENANT, {
		userId: "user-b",
		customerId: customerB.id,
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "WH1",
		name: "Main warehouse",
	});
	const posOrderA = s.pos.recordCompletedOrder(TENANT, {
		shiftId: "shift-1",
		customerId: customerA.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1_000_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-pos-a",
	});
	return { customerA, customerB, accountA, accountB, warehouse, posOrderA };
}

test("self-service accounts isolate customers from each other (CSS-01/CSS-09)", () => {
	const s = makeStack();
	const { customerA, accountB, posOrderA } = seedCustomers(s);
	s.support.registerSerial(TENANT, {
		serial: "SN-A-001",
		sku: "SKU-1",
		customerId: customerA.id,
		soldAt: Date.now(),
		warrantyMonths: 12,
	});

	// B sees none of A's orders, and A's order id is "not found" for B.
	assert.equal(s.selfService.listOwnOrders(TENANT, "user-b").total, 0);
	throwsCode(
		() => s.selfService.getOwnOrder(TENANT, "user-b", "pos", posOrderA.id),
		"ORDER_NOT_FOUND",
	);
	// B cannot read A's warranty record by serial either.
	throwsCode(
		() => s.selfService.getOwnWarranty(TENANT, "user-b", "SN-A-001"),
		"SERIAL_NOT_FOUND",
	);
	assert.equal(s.selfService.getOwnWarranty(TENANT, "user-b").length, 0);
	// A does see their own warranty.
	const ownWarranty = s.selfService.getOwnWarranty(
		TENANT,
		"user-a",
		"SN-A-001",
	);
	assert.equal(ownWarranty.length, 1);
	assert.equal(ownWarranty[0]!.coverage, "in-warranty");
	// CSS-07: A tunes notification channels per topic; the choice is
	// stored on A's account only, and unknown topics/channels are
	// rejected instead of silently muting a channel.
	const tuned = s.selfService.setNotificationPreferences(TENANT, "user-a", {
		order: ["push", "zalo"],
		promotion: ["email"],
	});
	assert.deepEqual(tuned.notificationPreferences.order, ["push", "zalo"]);
	assert.deepEqual(
		s.selfService.resolveAccount(TENANT, "user-a").notificationPreferences
			.promotion,
		["email"],
	);
	assert.deepEqual(
		s.selfService.resolveAccount(TENANT, "user-b").notificationPreferences,
		{},
	);
	throwsCode(
		() =>
			s.selfService.setNotificationPreferences(TENANT, "user-a", {
				order: ["pigeon"],
			} as never),
		"INVALID_NOTIFICATION_PREFERENCE",
	);
	throwsCode(
		() =>
			s.selfService.setNotificationPreferences(TENANT, "user-stranger", {
				order: ["push"],
			}),
		"CUSTOMER_ACCESS_DENIED",
	);
	// A user with no account gets nothing at all.
	throwsCode(
		() => s.selfService.listOwnOrders(TENANT, "user-stranger"),
		"CUSTOMER_ACCESS_DENIED",
	);
	// Deactivation cuts access immediately.
	s.selfService.deactivateAccount(TENANT, accountB.id);
	throwsCode(
		() => s.selfService.listOwnOrders(TENANT, "user-b"),
		"CUSTOMER_ACCOUNT_INACTIVE",
	);
});

test("order aggregation merges POS and omnichannel orders of the right customer only (CSS-03)", () => {
	const s = makeStack();
	const { customerA, customerB, warehouse, posOrderA } = seedCustomers(s);
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 10,
		referenceType: "test-seed",
	});
	const channel = s.omni.createChannel(TENANT, {
		type: "marketplace",
		name: "Marketplace X",
		warehouseId: warehouse.id,
	});
	const imported = s.omni.importOrder(TENANT, {
		channelId: channel.id,
		externalOrderId: "EXT-1001",
		customerId: customerA.id,
		lines: [{ sku: "SKU-1", quantity: 2, unitPrice: 1_000_000 }],
	});
	// An order of customer B must not leak into A's history.
	s.pos.recordCompletedOrder(TENANT, {
		shiftId: "shift-1",
		customerId: customerB.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1_000_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-pos-b",
	});

	const history = s.selfService.listOwnOrders(TENANT, "user-a");
	assert.equal(history.total, 2);
	assert.deepEqual(history.items.map((order) => order.source).sort(), [
		"omnichannel",
		"pos",
	]);
	const omniOrder = history.items.find(
		(order) => order.source === "omnichannel",
	);
	assert.equal(omniOrder?.id, imported.order.id);
	assert.equal(omniOrder?.number, "EXT-1001");
	const detail = s.selfService.getOwnOrder(
		TENANT,
		"user-a",
		"pos",
		posOrderA.id,
	);
	assert.equal(detail.total, posOrderA.total);
	// The source filter narrows the aggregation.
	assert.equal(
		s.selfService.listOwnOrders(TENANT, "user-a", { source: "b2b" }).total,
		0,
	);
});

test("tracking reads the shipment journey from logistics (CSS-05)", () => {
	const s = makeStack();
	const { posOrderA } = seedCustomers(s);
	const shipment = s.logistics.createShipment(TENANT, {
		sourceType: "pos-order",
		sourceId: posOrderA.id,
		zone: "HN",
		address: "1 Example Street",
		lines: [{ sku: "SKU-1", quantity: 1 }],
	});
	const tracking = s.selfService.getOwnOrderTracking(
		TENANT,
		"user-a",
		"pos",
		posOrderA.id,
	);
	assert.equal(tracking.shipmentId, shipment.id);
	assert.equal(tracking.shipmentStatus, "created");
	// Another order of A without a shipment reports a null shipment.
	const other = s.pos.recordCompletedOrder(TENANT, {
		shiftId: "shift-1",
		customerId: posOrderA.customerId,
		warehouseId: posOrderA.warehouseId,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-pos-a2",
	});
	const empty = s.selfService.getOwnOrderTracking(
		TENANT,
		"user-a",
		"pos",
		other.id,
	);
	assert.equal(empty.shipmentId, null);
	assert.deepEqual(empty.events, []);
});

test("return requests respect the support policy window", () => {
	const s = makeStack();
	const { customerA, warehouse, posOrderA } = seedCustomers(s);
	// Default policy (30-day exchange window): a fresh order is inside.
	const request = s.selfService.createReturnRequest(TENANT, "user-a", {
		source: "pos",
		orderId: posOrderA.id,
		reason: "Changed my mind",
	});
	assert.equal(request.status, "requested");
	assert.equal(request.policyWindowDays, 30);
	const events = s.outbox.list(TENANT, {
		type: "selfservice.return-requested",
	});
	assert.equal(events.length, 1);
	assert.equal(
		s.selfService.listOwnReturnRequests(TENANT, "user-a").total,
		1,
	);
	// An order bought 40 days ago is outside the same 30-day window:
	// the request is rejected with the window end as the reason.
	const lateOrder = s.pos.recordCompletedOrder(TENANT, {
		shiftId: "shift-1",
		customerId: customerA.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-pos-late",
	});
	const stored = s.posStore.findOrder(TENANT, lateOrder.id);
	assert.ok(stored);
	stored.createdAt = Date.now() - 40 * DAY_MS;
	throwsCode(
		() =>
			s.selfService.createReturnRequest(TENANT, "user-a", {
				source: "pos",
				orderId: lateOrder.id,
				reason: "Too late",
			}),
		"RETURN_WINDOW_EXPIRED",
	);
});

test("loyalty view and service booking go through CRM and services-booking (CSS-02)", () => {
	const s = makeStack();
	const { customerA } = seedCustomers(s);
	s.crm.recordPurchase(TENANT, {
		customerId: customerA.id,
		orderId: "seed-order-1",
		total: 20_000_000,
		occurredAt: Date.now(),
	});
	const loyalty = s.selfService.getOwnLoyalty(TENANT, "user-a");
	assert.equal(loyalty.customerId, customerA.id);
	assert.equal(loyalty.pointsBalance, 2000);
	// 2,000 points -> silver points tier; 20,000,000 VND spend ->
	// gold spend tier; the effective tier is the higher of the two.
	assert.equal(loyalty.pointsTier, "silver");
	assert.equal(loyalty.effectiveTier, "gold");

	const employee = s.hrm.createEmployee(TENANT, {
		code: "NV-001",
		fullName: "Provider One",
	});
	const offering = s.bookings.createOffering(TENANT, {
		name: "Device setup",
		durationMinutes: 60,
		price: 300_000,
	});
	const booking = s.selfService.createOwnBooking(TENANT, "user-a", {
		serviceId: offering.id,
		employeeId: employee.id,
		startsAt: Date.now() + 2 * DAY_MS,
	});
	assert.equal(booking.customerId, customerA.id);
	assert.equal(s.selfService.listOwnBookings(TENANT, "user-a").total, 1);
	assert.equal(s.selfService.listOwnBookings(TENANT, "user-b").total, 0);
});

test("CLV matches the hand-computed value on seeded purchases (CRM-CLV-01)", () => {
	const s = makeStack();
	const customer = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "CLV Customer",
	});
	s.crm.recordPurchase(TENANT, {
		customerId: customer.id,
		orderId: "clv-1",
		total: 1_000_000,
		occurredAt: T0,
	});
	s.crm.recordPurchase(TENANT, {
		customerId: customer.id,
		orderId: "clv-2",
		total: 2_000_000,
		occurredAt: T0 + 30 * DAY_MS,
	});
	s.crm.recordPurchase(TENANT, {
		customerId: customer.id,
		orderId: "clv-3",
		total: 3_000_000,
		occurredAt: T0 + 60 * DAY_MS,
	});
	s.crm.recordReturn(TENANT, {
		customerId: customer.id,
		returnId: "clv-r1",
		orderId: "clv-3",
		refundTotal: 500_000,
		occurredAt: T0 + 61 * DAY_MS,
	});
	const clv = s.crm.getCustomerClv(TENANT, customer.id, T0 + 60 * DAY_MS);
	assert.equal(clv.grossValue, 6_000_000);
	assert.equal(clv.historicalValue, 5_500_000);
	assert.equal(clv.orderCount, 3);
	assert.equal(clv.returnCount, 1);
	assert.equal(clv.averageOrderValue, 2_000_000);
	// 60-day span -> ceil(61 / 30) = 3 months observed, 1 order/month.
	assert.equal(clv.monthsObserved, 3);
	assert.equal(clv.ordersPerMonth, 1);
	// Last purchase is "today" at compute time -> retention factor 1.
	assert.equal(clv.retentionFactor, 1);
	assert.equal(clv.projectedNext12MonthsValue, 24_000_000);
	assert.equal(clv.clv, 29_500_000);
	// A customer without purchases has a zero CLV.
	const empty = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "No Purchases",
	});
	assert.equal(s.crm.getCustomerClv(TENANT, empty.id, T0).clv, 0);
});

test("winback targets only inactive customers and stops on reactivation (CRM-WINBACK-01)", async () => {
	const s = makeStack();
	const now = T0 + 200 * DAY_MS;
	const inactive = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Inactive Ivan",
		// CRM-UP26: winback only contacts customers who consented.
		consent: { channels: ["sms"], source: "pos" },
	});
	s.crm.recordPurchase(TENANT, {
		customerId: inactive.id,
		orderId: "wb-old",
		total: 500_000,
		occurredAt: T0 + 100 * DAY_MS,
	});
	const recent = s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Recent Rita",
	});
	s.crm.recordPurchase(TENANT, {
		customerId: recent.id,
		orderId: "wb-recent",
		total: 500_000,
		occurredAt: now - 2 * DAY_MS,
	});
	s.crm.createCustomer(TENANT, {
		type: "individual",
		name: "Never Bought",
	});
	const campaign = s.crm.createWinbackCampaign(TENANT, {
		name: "Winback Q1",
		inactiveDays: 90,
		channel: "sms",
		messageTemplate: "Hi {name}, we miss you — {days} days away!",
	});
	const run = s.crm.runWinbackCampaign(TENANT, campaign.id, { now });
	assert.equal(run.targeted, 1);
	assert.equal(run.sent, 1);
	assert.equal(s.winbackNotifier.sent.length, 1);
	assert.equal(s.winbackNotifier.sent[0]!.customerId, inactive.id);
	assert.match(s.winbackNotifier.sent[0]!.message, /Inactive Ivan/);
	assert.match(s.winbackNotifier.sent[0]!.message, /100 days/);
	// A second run does not contact the same customer again.
	const rerun = s.crm.runWinbackCampaign(TENANT, campaign.id, { now });
	assert.equal(rerun.sent, 0);
	assert.equal(rerun.skippedAlreadyContacted, 1);
	// The customer buys again: the order event flips the outreach to
	// reactivated and the campaign stops for them.
	s.outbox.append({
		eventId: "test-reactivation-1",
		type: "pos.order-completed",
		tenantId: TENANT,
		correlationId: "corr-reactivation",
		payload: {
			orderId: "wb-new-order",
			shiftId: "shift-1",
			customerId: inactive.id,
			warehouseId: "wh-1",
			subtotal: 100_000,
			discountTotal: 0,
			vatRate: 0.1,
			vatAmount: 10_000,
			total: 110_000,
			paymentMethod: "cash",
			lineCount: 1,
		},
	});
	await s.outbox.dispatchPending();
	const outreaches = s.crm.listWinbackOutreaches(TENANT, campaign.id);
	assert.equal(outreaches.total, 1);
	assert.equal(outreaches.items[0]!.status, "reactivated");
});

test("price drift is detected and corrected per policy, with a change log (OMNI-PRICE-01)", async () => {
	const s = makeStack();
	const { warehouse } = seedCustomers(s);
	const channel = s.omni.createChannel(TENANT, {
		type: "web-storefront",
		name: "Web store",
		warehouseId: warehouse.id,
	});
	s.omni.setChannelPrice(TENANT, channel.id, {
		sku: "SKU-1",
		price: 900_000,
	});
	s.omni.setChannelPrice(TENANT, channel.id, {
		sku: "SKU-2",
		price: 500_000,
	});
	s.omni.setChannelPrice(TENANT, channel.id, {
		sku: "SKU-UNKNOWN",
		price: 123_000,
	});
	// Report-only first: drift is measured, nothing is rewritten.
	const drift = await s.omni.getPriceDrift(TENANT, {
		channelId: channel.id,
	});
	const bySku = new Map(drift.map((entry) => [entry.sku, entry]));
	assert.equal(bySku.get("SKU-1")?.status, "drifted");
	assert.equal(bySku.get("SKU-1")?.masterPrice, 1_000_000);
	assert.equal(bySku.get("SKU-1")?.driftPercent, 10);
	assert.equal(bySku.get("SKU-2")?.status, "in-sync");
	assert.equal(bySku.get("SKU-UNKNOWN")?.status, "no-master-price");
	const reportRun = await s.omni.runPriceSync(TENANT, {});
	assert.equal(reportRun.checked, 3);
	assert.equal(reportRun.drifted, 1);
	assert.equal(reportRun.corrected, 0);
	// Apply-master: the drifted price is rewritten to the master
	// price and the change lands in the log with the run id.
	const applyRun = await s.omni.runPriceSync(TENANT, {
		policy: { mode: "apply-master", driftThresholdPercent: 0 },
	});
	assert.equal(applyRun.corrected, 1);
	const prices = s.omni.listChannelPrices(TENANT, {
		channelId: channel.id,
	});
	assert.equal(
		prices.items.find((entry) => entry.sku === "SKU-1")?.price,
		1_000_000,
	);
	const log = s.omni.listPriceChangeLog(TENANT, { sku: "SKU-1" });
	const syncEntries = log.items.filter(
		(entry) => entry.source === "price-sync",
	);
	assert.equal(syncEntries.length, 1);
	assert.equal(syncEntries[0]!.oldPrice, 900_000);
	assert.equal(syncEntries[0]!.newPrice, 1_000_000);
	assert.equal(syncEntries[0]!.runId, applyRun.id);
	// After correction the drift report is clean for SKU-1.
	const after = await s.omni.getPriceDrift(TENANT, {
		channelId: channel.id,
	});
	assert.equal(
		after.find((entry) => entry.sku === "SKU-1")?.status,
		"in-sync",
	);
});
