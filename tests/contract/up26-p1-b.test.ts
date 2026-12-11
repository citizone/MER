import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { IndustryPacksService } from "../../packages/backend-modules/src/groups/system/modules/industry-packs/application/industry-packs.service";
import { InMemoryIndustryPacksStore } from "../../packages/backend-modules/src/groups/system/modules/industry-packs/application/industry-packs-store";
import { IndustryPacksUp26Service } from "../../packages/backend-modules/src/groups/system/modules/industry-packs/application/up26-p1.service";
import { DocumentsApprovalsService } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals.service";
import { InMemoryDocumentsApprovalsStore } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals-store";
import { DocumentsUp26Service } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/up26-p1.service";
import { MultiCompanyService } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company.service";
import { InMemoryMultiCompanyStore } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company-store";
import { MultiCompanyUp26Service } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/up26-p1.service";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { HrmUp26Service } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/up26-p1.service";
import { DeliveryCodService } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod.service";
import { InMemoryDeliveryCodStore } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod-store";
import { DeliveryCodUp26Service } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/up26-p1.service";
import { LogisticsService } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics.service";
import { InMemoryLogisticsStore } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics-store";
import { LogisticsUp26Service } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/up26-p1.service";
import { MarketingAutomationService } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation.service";
import { InMemoryMarketingAutomationStore } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation-store";
import { MarketingUp26Service } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/up26-p1.service";
import { ManufacturingQualityService } from "../../packages/backend-modules/src/groups/industry/modules/manufacturing-quality/application/manufacturing-quality.service";
import { InMemoryManufacturingQualityStore } from "../../packages/backend-modules/src/groups/industry/modules/manufacturing-quality/application/manufacturing-quality-store";
import { ManufacturingUp26Service } from "../../packages/backend-modules/src/groups/industry/modules/manufacturing-quality/application/up26-p1.service";

const TENANT = "11111111-1111-4111-8111-111111111111";

test("ENT/DEC: starter kit 15 phut, import preview bao loi tung dong, feature toggle, goi y nang cap", () => {
	const store = new InMemoryIndustryPacksStore();
	const packs = new IndustryPacksService(store, {});
	const up26 = new IndustryPacksUp26Service(store, packs);
	const kit = up26.starterKit(TENANT, "pharmacy");
	assert.equal(kit.totalEstimatedMinutes, 15);
	assert.ok(kit.features.includes("lot-expiry-tracking"));
	assert.ok(kit.templates.reports.length > 0);
	for (const code of ["fashion", "spa", "building-materials", "fnb"])
		assert.ok(packs.getPack(code));
	const preview = up26.previewImport(TENANT, {
		entity: "customer",
		rows: [
			{ name: "Nguyen A", phone: "0901234567" },
			{ name: "", phone: "123" },
			{ name: "Tran B", email: "khong-phai-email" },
		],
	});
	assert.equal(preview.validCount, 1);
	assert.ok(preview.errorCount >= 3);
	const committed = up26.commitImport(TENANT, preview.id);
	assert.equal(committed.acceptedRows, 1);
	assert.throws(() => up26.commitImport(TENANT, preview.id));
	const toggle = up26.setFeature(TENANT, {
		storeId: "store-1",
		packCode: "pharmacy",
		feature: "expiry-alerts",
		enabled: true,
	});
	assert.equal(toggle.enabled, true);
	assert.throws(() =>
		up26.setFeature(TENANT, {
			storeId: "store-1",
			packCode: "pharmacy",
			feature: "trade-in",
			enabled: true,
		}),
	);
	const hints = up26.upgradeSuggestions(TENANT, {
		ordersPerMonth: 2000,
		branches: 3,
	});
	assert.deepEqual(
		hints.suggestions.map((s) => s.code),
		["omnichannel", "multi-company"],
	);
});

test("DMS: hop duyet mot cham kem so lieu, ky so hang loat va OCR la seam cho doi tac", () => {
	const store = new InMemoryDocumentsApprovalsStore();
	const documents = new DocumentsApprovalsService(store, {});
	const up26 = new DocumentsUp26Service(store, documents);
	const doc = documents.createDocument(TENANT, {
		title: "PO mua hang",
		documentType: "purchase-order",
		content: "Thanh toan 1.500.000 VND truoc 15/01/2027",
	});
	const workflow = documents.startApproval(TENANT, doc.id, {
		steps: [{ approverId: "lead-1" }],
	});
	const inbox = up26.approvalInbox(TENANT, "lead-1");
	assert.equal(inbox.pendingCount, 1);
	assert.equal(inbox.items[0]?.context.maxAmount, 1_500_000);
	assert.throws(() =>
		up26.requestBulkSigning(TENANT, { documentIds: [doc.id] }),
	);
	up26.decideOneTap(TENANT, workflow.id, {
		decision: "approved",
		actorId: "lead-1",
	});
	const batch = up26.requestBulkSigning(TENANT, {
		documentIds: [doc.id],
		provider: "remote-ca",
	});
	assert.equal(batch.status, "awaiting-provider");
	const done = up26.recordSigningResult(TENANT, batch.id, {
		results: [{ documentId: doc.id, signed: true, providerRef: "sig-1" }],
	});
	assert.equal(done.status, "completed");
	const ocr = up26.requestOcr(TENANT, {
		documentType: "invoice",
		imageRef: "uploads/inv.jpg",
	});
	assert.equal(ocr.status, "awaiting-provider");
	assert.equal(
		up26.recordOcrResult(TENANT, ocr.id, {
			extractedFields: { total: 500000 },
		}).status,
		"completed",
	);
});

test("GOV: khop giao dich noi bo hai phia, phan quyen ke toan dich vu, hop nhat thoi gian thuc", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const store = new InMemoryMultiCompanyStore();
	const companies = new MultiCompanyService(store, { audit, accounting });
	const up26 = new MultiCompanyUp26Service(store, companies);
	const a = companies.registerCompany(TENANT, {
		code: "A",
		name: "Cong ty A",
	});
	const b = companies.registerCompany(TENANT, {
		code: "B",
		name: "Cong ty B",
	});
	companies.recordIntercompanyTransaction(TENANT, {
		fromCompanyId: a.id,
		toCompanyId: b.id,
		type: "sale",
		amount: 10_000_000,
		reference: "IC-1",
	});
	companies.recordIntercompanyTransaction(TENANT, {
		fromCompanyId: b.id,
		toCompanyId: a.id,
		type: "sale",
		amount: 10_000_000,
		reference: "IC-1",
	});
	companies.recordIntercompanyTransaction(TENANT, {
		fromCompanyId: a.id,
		toCompanyId: b.id,
		type: "loan",
		amount: 5_000_000,
	});
	const matching = up26.matchIntercompany(TENANT);
	assert.equal(matching.matchedCount, 1);
	assert.equal(matching.unmatchedCount, 1);
	const grant = up26.grantAccountantAccess(TENANT, {
		accountantId: "acct-1",
		companyId: a.id,
		role: "preparer",
	});
	assert.equal(
		up26.accountantPortfolio(TENANT, "acct-1").companies.length,
		1,
	);
	up26.revokeAccountantAccess(TENANT, grant.id);
	assert.equal(
		up26.accountantPortfolio(TENANT, "acct-1").companies.length,
		0,
	);
	const report = up26.consolidatedRealtime(TENANT);
	assert.equal(report.companyCount, 2);
	assert.equal(report.eliminationTotal, 10_000_000);
});

test("HRM: cham cong QR/GPS, khuon mat seam, ca gay + tang ca, phieu luong giai thich chenh lech", () => {
	const store = new InMemoryHrmPayrollStore();
	const hrm = new HrmPayrollService(store, {
		accounting: new AccountingService(new InMemoryAccountingStore(), {}),
	});
	const up26 = new HrmUp26Service(store, hrm);
	const employee = hrm.createEmployee(TENANT, {
		code: "NV-01",
		fullName: "Nguyen Van A",
	});
	hrm.createContract(TENANT, {
		employeeId: employee.id,
		type: "indefinite",
		baseSalary: 20_000_000,
	});
	const site = up26.registerSite(TENANT, {
		name: "Van phong",
		latitude: 10.7769,
		longitude: 106.7009,
		radiusMeters: 200,
	});
	const { token } = up26.issueQrToken(TENANT, site.id);
	const punched = up26.punch(TENANT, {
		employeeId: employee.id,
		date: "2026-12-10",
		direction: "check-in",
		method: "qr",
		siteId: site.id,
		qrToken: token,
	});
	assert.equal(punched.status, "recorded");
	assert.throws(() =>
		up26.punch(TENANT, {
			employeeId: employee.id,
			date: "2026-12-11",
			direction: "check-in",
			method: "gps",
			siteId: site.id,
			latitude: 21.0278,
			longitude: 105.8342,
		}),
	);
	const face = up26.punch(TENANT, {
		employeeId: employee.id,
		date: "2026-12-11",
		direction: "check-in",
		method: "face",
	});
	assert.equal(face.status, "awaiting-verification");
	assert.equal(
		hrm.listAttendance(TENANT, { employeeId: employee.id }).length,
		1,
	);
	up26.recordFaceResult(TENANT, face.punchId as string, { verified: true });
	assert.equal(
		hrm.listAttendance(TENANT, { employeeId: employee.id }).length,
		2,
	);
	const shift = up26.computeShiftDay({
		segments: [
			{ start: "06:00", end: "11:00" },
			{ start: "17:00", end: "22:30" },
		],
	});
	assert.equal(shift.isSplitShift, true);
	assert.equal(shift.workedMinutes, 630);
	assert.equal(shift.overtimeMinutes, 150);
	const run1 = hrm.createPayrollRun(TENANT, { period: "2026-11" });
	const run2 = hrm.createPayrollRun(TENANT, {
		period: "2026-12",
		adjustments: [{ employeeId: employee.id, overtimeHours: 10 }],
	} as never);
	const explanation = up26.payslipExplanation(TENANT, run2.id, employee.id);
	assert.equal(explanation.previousPeriod, "2026-11");
	assert.ok(explanation.reasons.some((r) => r.includes("Overtime")));
	const flow = up26.payrollFlow(TENANT, run1.id);
	assert.ok(flow.insurancePayable > 0);
	assert.equal(flow.nextStep, "post");
});

test("LOG: doi soat COD theo lo chi xu ly van don lech, lich doi soat, canh bao giao that bai", () => {
	const store = new InMemoryDeliveryCodStore();
	const delivery = new DeliveryCodService(store, {});
	const up26 = new DeliveryCodUp26Service(store, delivery);
	const make = (cod: number) =>
		delivery.createDelivery(TENANT, {
			sourceType: "pos-order",
			sourceId: "order-1",
			address: "123 Le Loi",
			shippingFee: 30000,
			codAmount: cod,
			shipperName: "Shipper A",
		});
	const ok = make(500_000);
	const short = make(300_000);
	const failed = make(200_000);
	for (const entry of [ok, short]) {
		delivery.markPicked(TENANT, entry.id);
		delivery.markDispatched(TENANT, entry.id);
		delivery.markDelivered(TENANT, entry.id, { receiverName: "Khach" });
	}
	delivery.markPicked(TENANT, failed.id);
	delivery.markDispatched(TENANT, failed.id);
	delivery.markFailed(TENANT, failed.id, {
		reason: "Khach khong nghe may",
	} as never);
	const result = up26.reconcileBatch(TENANT, {
		shipperName: "Shipper A",
		settleMatched: true,
		lines: [
			{ deliveryId: ok.id, collectedAmount: 500_000 },
			{ deliveryId: short.id, collectedAmount: 250_000 },
			{ deliveryId: "khong-ton-tai", collectedAmount: 1 },
		],
	});
	assert.equal(result.matchedCount, 1);
	assert.equal(result.exceptionCount, 2);
	assert.equal(result.exceptions[0]?.kind, "short");
	assert.equal(delivery.getDelivery(TENANT, ok.id).codStatus, "remitted");
	up26.setSettlementSchedule(TENANT, { weekday: 5, cutoffHour: 17 });
	const calendar = up26.settlementCalendar(TENANT, {
		shipperName: "Shipper A",
	});
	assert.equal(calendar.upcoming.length, 4);
	assert.equal(calendar.summary.outstanding, 300_000);
	const alerts = up26.failureAlerts(TENANT);
	assert.equal(alerts.failedCount, 1);
	assert.equal(alerts.codAtRisk, 200_000);
});

test("LOGF: so sanh phi/toc do nhieu hang, day van don + in nhan mot noi, du bao giao tre", () => {
	const store = new InMemoryLogisticsStore();
	const logistics = new LogisticsService(store, {});
	const up26 = new LogisticsUp26Service(store, logistics);
	const fast = logistics.createCarrier(TENANT, {
		code: "fast",
		name: "Fast",
	});
	const cheap = logistics.createCarrier(TENANT, {
		code: "cheap",
		name: "Cheap",
	});
	const fastService = logistics.createCarrierService(TENANT, fast.id, {
		code: "express",
		name: "Express",
		estimatedTransitHours: 12,
	});
	logistics.createCarrierService(TENANT, cheap.id, {
		code: "standard",
		name: "Standard",
		estimatedTransitHours: 72,
	});
	logistics.createRateTable(TENANT, {
		carrierId: fast.id,
		serviceId: fastService.id,
		zone: "HN",
		minDistanceKm: 0,
		maxDistanceKm: 50,
		baseFee: 50_000,
	});
	logistics.createRateTable(TENANT, {
		carrierId: cheap.id,
		zone: "HN",
		minDistanceKm: 0,
		maxDistanceKm: 50,
		baseFee: 20_000,
	});
	const comparison = up26.compareCarriers(TENANT, {
		zone: "HN",
		distanceKm: 10,
		weightGrams: 1000,
	});
	assert.equal(comparison.recommendation?.cheapest, "cheap");
	assert.equal(comparison.recommendation?.fastest, "fast");
	const shipment = logistics.createShipment(TENANT, {
		carrierId: fast.id,
		serviceId: fastService.id,
		zone: "HN",
		distanceKm: 10,
		weightGrams: 1000,
		address: "1 Hang Bai",
		lines: [{ sku: "SKU-1", quantity: 1 }],
	} as never);
	const dispatched = up26.dispatchAndLabel(TENANT, {
		shipmentIds: [shipment.id],
	});
	assert.equal(dispatched.dispatchedCount, 1);
	assert.equal(dispatched.labelBatch.labels.length, 1);
	const risk = up26.lateRisk(TENANT, {
		notify: true,
		at: Date.now() + 20 * 3600000,
	});
	assert.equal(risk.lateCount, 1);
	assert.equal(risk.noticesQueued, 1);
	assert.equal(risk.notices[0]?.status, "awaiting-messaging-provider");
	const again = up26.lateRisk(TENANT, {
		notify: true,
		at: Date.now() + 21 * 3600000,
	});
	assert.equal(again.noticesQueued, 0);
});

test("MKT: hanh trinh theo hanh vi, gui da kenh chong trung + consent, uu dai ca nhan hoa do doanh thu tang them", () => {
	const store = new InMemoryMarketingAutomationStore();
	const marketing = new MarketingAutomationService(store, {});
	const up26 = new MarketingUp26Service(store, marketing);
	up26.createJourney(TENANT, {
		name: "Bo gio hang",
		trigger: "cart-abandoned",
		steps: [
			{ delayHours: 1, channel: "email", template: "Ban quen gio hang" },
			{ delayHours: 24, channel: "sms", template: "Giam 10% hom nay" },
		],
	});
	const at = Date.now();
	const triggered = up26.triggerJourney(TENANT, {
		trigger: "cart-abandoned",
		customerId: "cust-1",
		consents: { email: true, sms: false },
		at,
	});
	assert.equal(triggered.enrolled, 1);
	assert.equal(
		up26.triggerJourney(TENANT, {
			trigger: "cart-abandoned",
			customerId: "cust-1",
			at,
		}).enrolled,
		0,
	);
	const first = up26.runDueSteps(TENANT, at + 2 * 3600000);
	assert.equal(first.queued, 1);
	const second = up26.runDueSteps(TENANT, at + 30 * 3600000);
	assert.equal(second.skippedNoConsent, 1);
	const dispatch = up26.dispatchMultiChannel(TENANT, {
		customerId: "cust-1",
		channels: ["email", "zalo"],
		content: "Khuyen mai",
		dedupeKey: "promo-1",
		consents: { email: true, zalo: true },
	});
	assert.ok(
		dispatch.messages.every(
			(m) => m.status === "awaiting-messaging-provider",
		),
	);
	const duplicate = up26.dispatchMultiChannel(TENANT, {
		customerId: "cust-1",
		channels: ["email"],
		content: "Khuyen mai",
		dedupeKey: "promo-1",
		consents: { email: true },
	});
	assert.equal(duplicate.messages[0]?.status, "duplicate");
	const { offer, voucher } = up26.createPersonalOffer(TENANT, {
		customerId: "cust-1",
		percentOff: 15,
		baselineRevenue: 1_000_000,
	});
	assert.equal(voucher.maxUses, 1);
	const report = up26.recordOfferRevenue(TENANT, offer.id, {
		orderRevenue: 1_600_000,
		discountGranted: 100_000,
	});
	assert.equal(report.incrementalRevenue, 600_000);
	assert.equal(report.netIncremental, 500_000);
});

test("MRP: dinh muc nhieu cap + thay the + gia thanh, ke hoach can bang nang luc, truy xuat lo", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{
			audit,
			outbox,
		},
	);
	const store = new InMemoryManufacturingQualityStore();
	const mrp = new ManufacturingQualityService(store, {
		audit,
		outbox,
		inventory,
	});
	const up26 = new ManufacturingUp26Service(store, mrp);
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	mrp.createBom(TENANT, {
		productSku: "DOUGH",
		lines: [{ sku: "FLOUR", quantity: 2 }],
	});
	const cake = mrp.createBom(TENANT, {
		productSku: "CAKE",
		lines: [
			{ sku: "DOUGH", quantity: 1 },
			{ sku: "SUGAR", quantity: 1 },
		],
	});
	const exploded = up26.explodeBom(TENANT, {
		productSku: "CAKE",
		quantity: 10,
		materialPrices: { FLOUR: 20_000, HONEY: 100_000 },
		substitutes: { SUGAR: { sku: "HONEY", factor: 0.8 } },
	});
	const flour = exploded.lines.find((line) => line.sku === "FLOUR");
	assert.equal(flour?.quantity, 20);
	assert.equal(exploded.unitMaterialCost, 120_000);
	const order = mrp.createOrder(TENANT, {
		bomId: cake.id,
		warehouseId: warehouse.id,
		plannedQuantity: 250,
	});
	const plan = up26.productionPlan(TENANT, {
		capacityPerDay: 100,
		startDate: "2026-12-14",
		dueDates: { [order.id]: "2026-12-15" },
	});
	assert.equal(plan.workingDaysNeeded, 3);
	assert.equal(plan.lateCount, 1);
	up26.registerLotTrace(TENANT, {
		finishedLot: "CAKE-20261214-01",
		productSku: "CAKE",
		productionOrderId: order.id,
		materials: [{ sku: "FLOUR", lot: "FLOUR-L9", quantity: 500 }],
	});
	assert.equal(
		up26.traceFinishedLot(TENANT, "CAKE-20261214-01").materials[0]?.lot,
		"FLOUR-L9",
	);
	assert.equal(up26.traceMaterialLot(TENANT, "FLOUR-L9").affectedCount, 1);
});
