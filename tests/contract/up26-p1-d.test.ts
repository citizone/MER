import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { ServicesBookingService } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking.service";
import { InMemoryServicesBookingStore } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking-store";
import { ExecutiveWorkspaceService } from "../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace.service";
import { InMemoryExecutiveWorkspaceStore } from "../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace-store";
import { StrategyOkrService } from "../../packages/backend-modules/src/groups/operations/modules/strategy-okr/application/strategy-okr.service";
import { InMemoryStrategyOkrStore } from "../../packages/backend-modules/src/groups/operations/modules/strategy-okr/application/strategy-okr-store";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { AdvancedWarehouseService } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse.service";
import { InMemoryAdvancedWarehouseStore } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { SupplierPortalService } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal.service";
import { InMemorySupplierPortalStore } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal-store";

const T = "11111111-1111-4111-8111-111111111111";
const DAY = 86_400_000;
const NOW = Date.now();

test("SEO-UP26: bulk metadata, traffic alerts, feed auto-fix", () => {
	const products = new InMemoryPublishedProductStore();
	const seo = new ProductSeoService(products, new InMemoryCategoryStore(),
		new InMemoryTagStore(), new RedirectRegistry(), () => NOW);
	products.upsert({ id: "p1", tenantId: T, catalogProductId: "c1", status: "published",
		slug: "", name: "Áo Thun Cotton Cao Cấp", images: [{ url: "https://x/a.jpg", alt: "" }],
		brand: "MER", sku: "AT-1", price: { amount: 199000, currency: "" },
		availability: "in_stock", categoryIds: [], tagIds: [], createdAt: NOW, updatedAt: NOW });
	const bulk = seo.bulkGenerateSeoMetadata(T);
	assert.equal(bulk.changed, 1);
	assert.ok(bulk.results[0]!.seoTitle.length <= 60);
	assert.ok(bulk.results[0]!.seoDescription.length <= 160);
	const fix = seo.autoFixFeedData(T);
	assert.equal(fix.results[0]!.errorsAfter.length, 0);
	assert.ok(fix.results[0]!.fixes.includes("mpn-from-sku"));
	const alerts = seo.detectSeoTrafficAlerts(T, {
		current: [{ page: "/a", clicks: 40, impressions: 1000, ctr: 0.04, position: 9 }],
		previous: [{ page: "/a", clicks: 100, impressions: 1000, ctr: 0.1, position: 3 }] });
	assert.equal(alerts.alerts.length, 1);
	assert.equal(alerts.partnerStatus, "awaiting-google-search-console-account");
});

test("STR-UP26: KPI sync, scenario simulation, decision board", () => {
	const okr = new StrategyOkrService(new InMemoryStrategyOkrStore(), {});
	const objective = okr.createObjective(T, { cycleId: "2026-Q1", title: "Tăng trưởng", ownerId: "u1" });
	const kr = okr.createKeyResult(T, objective.id, { title: "Doanh thu", metricKey: "sales.total",
		unit: "VND", baseline: 0, target: 1000 });
	const synced = okr.syncKeyResultsFromKpis(T, { metrics: [{ metricKey: "sales.total", value: 400 }, { metricKey: "x", value: 1 }] });
	assert.equal(synced.updated[0]!.progress, 0.4);
	assert.deepEqual(synced.unmatched, ["x"]);
	assert.equal(okr.listCheckIns(T, kr.id).length, 1);
	const sim = okr.simulateScenario(T, { baseRevenue: 1000, baseCost: 600, scenarios: [
		{ name: "tốt", revenueChangePct: 20, costChangePct: 5 },
		{ name: "xấu", revenueChangePct: -10, costChangePct: 10 }] });
	assert.equal(sim.scenarios[0]!.name, "tốt");
	assert.equal(sim.scenarios[0]!.profit, 570);
	okr.createDecision(T, { title: "Mở kênh mới", keyResultId: kr.id, ownerId: "u1", reviewCycle: "2026-Q2" });
	const board = okr.decisionVerificationBoard(T);
	assert.equal(board.awaitingVerification, 1);
	assert.equal(board.rows[0]!.currentValue, 400);
});

test("SUP-UP26: lookup by phone/QR, reply suggestion, SLA, survey", () => {
	const audit = new AuditStore(); const outbox = new OutboxStore();
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), { audit, outbox });
	const customer = crm.createCustomer(T, { type: "individual", name: "Khách A", phone: "0901234567" });
	const sup = new SupportWarrantyService(new InMemorySupportWarrantyStore(), { audit, outbox, crm });
	sup.registerSerial(T, { serial: "SN-1", sku: "PHONE-1", customerId: customer.id, soldAt: NOW - DAY, warrantyMonths: 12 });
	assert.equal(sup.lookupWarranty(T, { phone: "+84901234567" }).results.length, 1);
	assert.equal(sup.lookupWarranty(T, { qrPayload: "https://shop.example/warranty?serial=SN-1" }).results[0]!.serial.serial, "SN-1");
	const claim = sup.createClaim(T, { serial: "SN-1", issue: "màn hình nhấp nháy", issueType: "manufacturer-defect" });
	sup.diagnoseClaim(T, claim.id, { diagnosis: "Thay cáp màn hình", estimatedCost: 100000 });
	sup.startRepair(T, claim.id);
	sup.completeClaim(T, claim.id, { actualCost: 100000 });
	const suggestion = sup.suggestReply(T, { issue: "man hinh nhap nhay" });
	assert.equal(suggestion.suggestions.length, 1);
	const ticket = sup.createTicketFromConversation(T, { conversationId: "conv-1", subject: "Hỏi bảo hành", priority: "urgent" });
	assert.ok(sup.slaAlerts(T, { withinHours: 100 }).alerts.some((a) => a.ticketId === ticket.id));
	const survey = sup.createSatisfactionSurvey(T, claim.id);
	sup.submitSatisfactionSurvey(T, survey.id, { score: 5 });
	assert.equal(sup.surveySummary(T).averageScore, 5);
});

test("SUPP-UP26: payment schedule buckets and supplier scorecard", () => {
	const audit = new AuditStore(); const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(new InMemoryInventoryStore(), { audit, outbox });
	const purchasing = new PurchasingService(new InMemoryPurchasingStore(), { audit, outbox, inventory });
	const accounting = new AccountingService(new InMemoryAccountingStore(), { audit, outbox });
	const finance = new FinanceReceivablesService(new InMemoryFinanceReceivablesStore(), { audit, outbox, accounting });
	const portal = new SupplierPortalService(new InMemorySupplierPortalStore(), { audit, outbox, purchasing, finance });
	const wh = inventory.createWarehouse(T, { code: "WH1", name: "Main" });
	const supplier = purchasing.createSupplier(T, { code: "NCC-A", name: "A", paymentTermDays: 30 });
	const order = purchasing.createPurchaseOrder(T, { supplierId: supplier.id, warehouseId: wh.id,
		lines: [{ sku: "SKU-1", quantity: 10, unitCost: 100000, vatRate: 0.1 }], expectedDate: NOW + 7 * DAY });
	purchasing.approvePurchaseOrder(T, order.id);
	portal.createAccount(T, { userId: "user-a", supplierId: supplier.id });
	portal.confirmPurchaseOrder(T, "user-a", order.id, {});
	portal.createAsn(T, "user-a", { purchaseOrderId: order.id, packageCount: 1,
		lines: [{ sku: "SKU-1", quantity: 10 }], expectedArrivalDate: NOW + 5 * DAY });
	finance.createPayable(T, { sourceType: "po", sourceId: order.id, counterpartyId: supplier.id,
		subtotal: 1000000, vatAmount: 100000, dueDate: NOW - DAY });
	const schedule = portal.getPaymentSchedule(T, "user-a", { at: NOW });
	assert.equal(schedule.buckets.overdue, 1100000);
	const score = portal.getSupplierScorecard(T, "user-a");
	assert.equal(score.onTimeRate, 1);
	assert.equal(score.fullConfirmationRate, 1);
	assert.equal(score.score, 100);
});

test("SVC-UP26: booking link, treatment card, commission, review", () => {
	const audit = new AuditStore(); const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), { audit, outbox });
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), { audit, outbox });
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), { audit, outbox, accounting });
	const svc = new ServicesBookingService(new InMemoryServicesBookingStore(), { audit, outbox, hrm, crm, accounting });
	const employee = hrm.createEmployee(T, { code: "NV-1", fullName: "Kỹ thuật viên" });
	const offering = svc.createOffering(T, { name: "Massage", durationMinutes: 60, price: 500000 });
	const link = svc.createBookingLink(T, { serviceId: offering.id, employeeId: employee.id });
	const booking = svc.bookViaLink(T, link.token, { startsAt: NOW + DAY });
	assert.equal(booking.serviceId, offering.id);
	const card = svc.createTreatmentCard(T, { customerId: "cust-1", serviceId: offering.id, totalSessions: 5, price: 2000000 });
	assert.equal(svc.redeemTreatmentSession(T, card.id).remainingSessions, 4);
	assert.equal(svc.listCustomerTreatmentCards(T, "cust-1")[0]!.remainingSessions, 4);
	svc.completeBooking(T, booking.id, {});
	assert.equal(svc.technicianCommissions(T, { ratePct: 10 }).rows[0]!.commission, 50000);
	svc.createServiceReview(T, booking.id, { score: 5 });
	assert.equal(svc.reviewSummary(T).averageScore, 5);
});

test("WMS-UP26: pick wave route + scan, FEFO promotion, cycle count by location", () => {
	const audit = new AuditStore(); const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(new InMemoryInventoryStore(), { audit, outbox });
	const warehouse = new AdvancedWarehouseService(new InMemoryAdvancedWarehouseStore(), { audit, outbox, inventory });
	const wh = inventory.createWarehouse(T, { code: "MAIN", name: "Main" });
	const zone = warehouse.createZone(T, { warehouseId: wh.id, code: "A", name: "Zone A" });
	const bin1 = warehouse.createBin(T, { zoneId: zone.id, code: "A-01" });
	const bin2 = warehouse.createBin(T, { zoneId: zone.id, code: "A-02" });
	warehouse.assignBin(T, { binId: bin2.id, sku: "SKU-B" });
	warehouse.assignBin(T, { binId: bin1.id, sku: "SKU-A" });
	inventory.receiveStock(T, { warehouseId: wh.id, sku: "SKU-A", quantity: 20 });
	inventory.receiveStock(T, { warehouseId: wh.id, sku: "SKU-B", quantity: 20 });
	const task = warehouse.createPickTask(T, { warehouseId: wh.id, referenceType: "pos-order",
		referenceId: "o1", lines: [{ sku: "SKU-B", quantity: 2 }, { sku: "SKU-A", quantity: 3 }] });
	const wave = warehouse.createPickWave(T, { warehouseId: wh.id });
	assert.deepEqual(wave.route.map((r) => r.binCode), ["A-01", "A-02"]);
	warehouse.scanPickWave(T, wave.id, { scannedCode: "A-01" });
	const done = warehouse.scanPickWave(T, wave.id, { scannedCode: "SKU-B" });
	assert.equal(done.status, "picked");
	assert.equal(warehouse.getPickTask(T, task.id).status, "picked");
	inventory.receiveLotStock(T, { warehouseId: wh.id, sku: "SKU-A", quantity: 5,
		lotCode: "LOT-1", expiryDate: NOW + 5 * DAY });
	const fefo = warehouse.fefoPromotionSuggestions(T, { warehouseId: wh.id, at: NOW });
	assert.equal(fefo.rows[0]!.suggestedDiscountPct, 30);
	const count = warehouse.createCycleCountByLocation(T, { warehouseId: wh.id, binCount: 1 });
	assert.equal(count.salesBlocked, false);
	assert.equal(count.locations.length, 1);
});

test("WS-UP26: digest, Vietnamese ask with drilldown, money-prioritized inbox", () => {
	const audit = new AuditStore(); const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), { audit, outbox });
	const finance = new FinanceReceivablesService(new InMemoryFinanceReceivablesStore(), { audit, outbox, accounting });
	const executive = new ExecutiveWorkspaceService(new InMemoryExecutiveWorkspaceStore(), { audit, finance });
	finance.createReceivable(T, { sourceType: "invoice", sourceId: "inv-1", counterpartyId: "cust-1",
		subtotal: 5000000, vatAmount: 0, dueDate: NOW - 40 * DAY });
	finance.createReceivable(T, { sourceType: "invoice", sourceId: "inv-2", counterpartyId: "cust-2",
		subtotal: 1000000, vatAmount: 0, dueDate: NOW - 5 * DAY });
	const inbox = executive.prioritizedInbox(T);
	assert.equal(inbox.items[0]!.moneyImpact, 5000000);
	assert.equal(inbox.totalMoneyImpact, 6000000);
	const answer = executive.askMetrics(T, { question: "Công nợ quá hạn bao nhiêu?" });
	assert.equal(answer.intent, "receivables");
	assert.equal(answer.drilldown.length, 2);
	const digest = executive.getExecutiveDigest(T);
	assert.equal(digest.topMoneyItems[0]!.moneyImpact, 5000000);
	assert.ok(digest.lines.length > 0);
});
