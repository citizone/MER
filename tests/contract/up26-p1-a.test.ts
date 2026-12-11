import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { InMemoryAlertSink } from "../../packages/backend-platform/src/audit/audit-event";
import { MetricsRegistry } from "../../packages/backend-platform/src/observability/metrics";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { Up26OperationsService } from "../../packages/backend-modules/src/groups/system/modules/architecture-operations/application/up26-operations.service";
import { AssetsMaintenanceService } from "../../packages/backend-modules/src/groups/industry/modules/assets-maintenance/application/assets-maintenance.service";
import { InMemoryAssetsMaintenanceStore } from "../../packages/backend-modules/src/groups/industry/modules/assets-maintenance/application/assets-maintenance-store";
import { Up26AssetsService } from "../../packages/backend-modules/src/groups/industry/modules/assets-maintenance/application/up26-assets.service";
import { Up26AuditService } from "../../packages/backend-modules/src/groups/system/modules/audit-activity/application/up26-audit.service";
import { AutomationApiService } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api.service";
import { InMemoryAutomationApiStore } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api-store";
import { Up26AutomationService } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/up26-automation.service";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { BiBudgetingService } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting.service";
import { InMemoryBiBudgetingStore } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting-store";
import { Up26BiService } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/up26-bi.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { MockAccountMailer } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-mail";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { Up26AccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/up26-accounts.service";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";
import { B2bSalesService } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales.service";
import { InMemoryB2bSalesStore } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales-store";
import { LogisticsService } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics.service";
import { InMemoryLogisticsStore } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics-store";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { ServicesBookingService } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking.service";
import { InMemoryServicesBookingStore } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { CustomerSelfServiceService } from "../../packages/backend-modules/src/groups/sales/modules/customer-self-service/application/customer-self-service.service";
import { InMemoryCustomerSelfServiceStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-self-service/application/customer-self-service-store";
import { Up26SelfServiceService } from "../../packages/backend-modules/src/groups/sales/modules/customer-self-service/application/up26-self-service.service";
import { ReportingAlertsService } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import { Up26ReportingService } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/up26-reporting.service";

const T = "11111111-1111-4111-8111-111111111111";
const DAY = 86_400_000;

test("ARCH-UP26 offline batch dedupes by clientOpId, conflicts on changed payload, health + backup drill", () => {
	const metrics = new MetricsRegistry();
	metrics.increment("http_requests_total", { tenantId: T }, 100);
	metrics.increment("http_errors_total", { tenantId: T }, 20);
	const ops = new Up26OperationsService(metrics);
	const batch = {
		deviceId: "pos-1",
		operations: [
			{
				clientOpId: "op-1",
				module: "pos",
				operation: "sale",
				payload: { total: 100 },
			},
			{
				clientOpId: "op-2",
				module: "pos",
				operation: "sale",
				payload: { total: 200 },
			},
		],
	};
	assert.deepEqual(ops.submitOfflineBatch(T, batch).summary, {
		accepted: 2,
		duplicate: 0,
		conflict: 0,
	});
	const replay = ops.submitOfflineBatch(T, {
		deviceId: "pos-1",
		operations: [
			{
				clientOpId: "op-1",
				module: "pos",
				operation: "sale",
				payload: { total: 100 },
			},
			{
				clientOpId: "op-2",
				module: "pos",
				operation: "sale",
				payload: { total: 999 },
			},
		],
	});
	assert.deepEqual(replay.summary, {
		accepted: 0,
		duplicate: 1,
		conflict: 1,
	});
	assert.equal(ops.listOfflineOperations(T).operations.length, 2);
	ops.completeOfflineOperation(T, "op-1", {
		status: "applied",
		resultRef: "ord-1",
	});
	assert.equal(
		ops.completeOfflineOperation(T, "op-1", { status: "applied" }).status,
		"applied",
	);
	const health = ops.health(T);
	assert.ok(health.alerts.some((alert) => alert.code === "ERROR_RATE_HIGH"));
	assert.ok(health.score < 100);

	const schedule = ops.createBackupSchedule(T, {
		name: "nightly",
		frequencyDays: 1,
		nextRunAt: Date.now() - 1000,
	});
	const drills = ops.runDueBackupDrills(T);
	assert.equal(drills.length, 1);
	assert.equal(drills[0]!.status, "awaiting-evidence");
	assert.equal(ops.runDueBackupDrills(T).length, 0);
	const done = ops.completeBackupDrill(T, drills[0]!.id, {
		backupRef: "s3://backups/mer-2026-12-10.dump",
		checksumVerified: true,
		recordCount: 12345,
	});
	assert.equal(done.status, "passed");
	assert.ok(ops.listBackupSchedules(T)[0]!.nextRunAt > Date.now());
	assert.equal(schedule.name, "nightly");
});

test("AST-UP26 QR lookup, usage reminder, lifecycle cost, journal proposal, idle", () => {
	const store = new InMemoryAssetsMaintenanceStore();
	const assets = new AssetsMaintenanceService(store);
	const up26 = new Up26AssetsService(store, assets);
	const purchasedAt = Date.now() - 200 * DAY;
	const asset = assets.createAsset(T, {
		code: "AST-001",
		name: "Máy lạnh",
		category: "equipment",
		purchasedAt,
		purchasePrice: 12_000_000,
		depreciationMonths: 12,
	});
	assets.createSchedule(T, {
		assetId: asset.id,
		intervalMonths: 6,
		firstDueAt: Date.now() + 3 * DAY,
	});
	const ticket = assets.createTicket(T, {
		assetId: asset.id,
		title: "Vệ sinh",
	});
	assets.completeTicket(T, ticket.id, { cost: 500_000 });

	const qr = up26.qrPayload(T, asset.id);
	const detail = up26.lookupByQr(T, qr.payload);
	assert.equal(detail.asset.code, "AST-001");
	assert.equal(detail.ticketHistory.length, 1);
	assert.throws(() =>
		up26.lookupByQr(T, qr.payload.replace("AST-001", "AST-999")),
	);

	up26.setUsagePlan(T, asset.id, {
		intervalUsage: 1000,
		unit: "giờ",
		lastServiceUsage: 0,
	});
	up26.recordUsage(T, asset.id, { usageValue: 1100, unit: "giờ" });
	assert.throws(() =>
		up26.recordUsage(T, asset.id, { usageValue: 900, unit: "giờ" }),
	);
	const reminders = up26.maintenanceReminders(T, { withinDays: 30 });
	assert.ok(reminders.some((r) => r.reason === "date"));
	assert.ok(
		reminders.some((r) => r.reason === "usage" && r.severity === "overdue"),
	);

	const cost = up26.lifecycleCost(T, asset.id);
	assert.equal(cost.maintenanceCost, 500_000);
	assert.equal(cost.totalCostOfOwnership, 12_500_000);

	const period = new Date(purchasedAt + 40 * DAY).toISOString().slice(0, 7);
	const proposal = up26.depreciationJournalProposal(T, asset.id, { period });
	assert.equal(proposal.status, "proposed");
	assert.equal(proposal.amount, 1_000_000);
	assert.equal(proposal.lines[0]!.debit, proposal.lines[1]!.credit);
	assert.equal(
		up26.depreciationJournalProposal(T, asset.id, { period }).id,
		proposal.id,
	);

	const idleAsset = assets.createAsset(T, {
		code: "AST-002",
		name: "Máy cũ",
		category: "equipment",
		purchasedAt: Date.now() - 300 * DAY,
		purchasePrice: 6_000_000,
		depreciationMonths: 60,
	});
	// Backdate register activity to simulate a long-idle asset.
	store.updateAsset({ ...idleAsset, updatedAt: Date.now() - 200 * DAY });
	assert.ok(
		up26.idleAssets(T, { idleDays: 90 }).some((a) => a.code === "AST-002"),
	);
});

test("AUD-UP26 sensitive feed, trace package, anomaly thresholds", () => {
	const sink = new InMemoryAlertSink();
	const store = new AuditStore(sink);
	const up26 = new Up26AuditService(store, sink);
	const now = Date.now();
	for (let i = 0; i < 6; i += 1) {
		store.append({
			tenantId: T,
			actorId: "user-1",
			action: "auth.login_failed",
			objectType: "user-account",
			objectId: "acc-1",
			timestamp: now - i * 1000,
		});
	}
	store.append({
		tenantId: T,
		actorId: "user-2",
		action: "data.export",
		objectType: "report",
		objectId: "rpt-1",
		timestamp: now,
	});
	const feed = up26.sensitiveAlertFeed(T, { since: 0 });
	assert.equal(feed.alerts.length, 7);
	assert.ok(feed.cursor >= now - 5000);
	const pkg = up26.tracePackage(T, {
		objectType: "user-account",
		objectId: "acc-1",
	});
	assert.equal(pkg.totalEvents, 6);
	assert.equal(pkg.chainValid, true);
	assert.equal(pkg.summary.sensitiveCount, 6);
	const anomalies = up26.scanAnomalies(T, {
		windowMinutes: 60,
		failedLoginThreshold: 5,
		at: now + 1,
	});
	assert.ok(
		anomalies.some((a) => a.category === "failed-login" && a.count === 6),
	);
	assert.equal(up26.listAnomalies(T).length, anomalies.length);
});

test("AUT-UP26 templates instantiate paused, dry-run has no side effects, partner subscription", () => {
	const automation = new AutomationApiService(
		new InMemoryAutomationApiStore(),
	);
	const up26 = new Up26AutomationService(automation);
	assert.ok(up26.listTemplates().length >= 5);
	const tpl = up26.getTemplate("big-order-notify");
	assert.equal(tpl.nodes[0]!.kind, "trigger");
	const rule = up26.instantiateTemplate(T, "big-order-notify", {
		conditionValue: 1_000_000,
	});
	assert.equal(rule.status, "paused");
	assert.equal(rule.condition?.value, 1_000_000);

	const dry = up26.dryRun(T, {
		ruleId: rule.id,
		events: [
			{ type: "pos.order-completed", payload: { total: 2_000_000 } },
			{ type: "pos.order-completed", payload: { total: 10 } },
			{ type: "crm.customer-created", payload: {} },
		],
	});
	assert.equal(dry.wouldExecute, 1);
	assert.equal(dry.sideEffects, "none");
	assert.equal(automation.listExecutions(T).total, 0);

	const { partner } = up26.createPartnerSubscription(T, {
		partnerName: "Đối tác giao hàng",
		url: "https://partner.example/webhook",
		eventTypes: ["pos.order-completed"],
		secret: "s3cret-value",
		scopes: ["orders.read"],
	});
	assert.equal(partner.partnerName, "Đối tác giao hàng");
	assert.equal(up26.listPartnerSubscriptions(T)[0]!.deliveryStats.total, 0);
	assert.ok(
		up26.partnerEventCatalog().eventTypes.includes("pos.order-completed"),
	);
});

test("BI-UP26 three scenarios, org-unit variance alerts, KPI confidence drill-down", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const store = new InMemoryBiBudgetingStore();
	const bi = new BiBudgetingService(store, {
		audit,
		outbox,
		accounting,
		posSales: pos,
		inventory,
	});
	const up26 = new Up26BiService(store, bi, { accounting, posSales: pos });
	const period = new Date().toISOString().slice(0, 7);
	const budget = bi.createBudget(T, {
		name: "Kế hoạch",
		period,
		varianceThresholdPct: 10,
	});
	bi.addBudgetLine(T, budget.id, {
		accountCode: "511",
		amount: 100_000_000,
		branchId: "HN",
		departmentId: "sales",
	});
	bi.addBudgetLine(T, budget.id, {
		accountCode: "642",
		amount: 40_000_000,
		branchId: "HN",
		departmentId: "ops",
	});
	bi.addBudgetLine(T, budget.id, {
		accountCode: "642",
		amount: 10_000_000,
		branchId: "HCM",
		departmentId: "ops",
	});

	const forecast = up26.threeScenarioForecast(T, {
		budgetId: budget.id,
		months: 3,
		openingCash: 5_000_000,
	});
	assert.equal(forecast.scenarios.length, 3);
	const optimistic = forecast.scenarios.find((s) => s.name === "optimistic")!;
	const pessimistic = forecast.scenarios.find(
		(s) => s.name === "pessimistic",
	)!;
	assert.ok(optimistic.endingCash > pessimistic.endingCash);

	// Actual expense 642 = 75tr vs planned 50tr -> org units overrun.
	accounting.postEntry(T, {
		date: Date.now(),
		memo: "chi phí",
		lines: [
			{ accountCode: "642", debit: 75_000_000, credit: 0 },
			{ accountCode: "111", debit: 0, credit: 75_000_000 },
		],
	});
	const variance = up26.orgUnitVariance(T, budget.id);
	assert.ok(
		variance.units.some(
			(u) => u.branchId === "HN" && u.departmentId === "ops",
		),
	);
	assert.ok(variance.alerts.length >= 1);
	assert.equal(variance.units[0]!.actualBasis, "allocated-estimate");

	bi.createKpi(T, {
		key: "expense",
		name: "Chi phí",
		kind: "ledger.balance",
		accountCode: "642",
	});
	const confidence = up26.kpiConfidence(T, "expense", { period });
	assert.equal(confidence.value, 75_000_000);
	assert.ok(confidence.confidenceScore >= 85);
	assert.ok(confidence.drilldown.some((d) => d.type === "journal-entry"));
});

test("USR-UP26 data scope, templates, simulation, OTP login, passkey seam, device sessions", async () => {
	const store = new InMemoryAccountStore();
	const mailer = new MockAccountMailer();
	const accounts = new UserAccountsService(
		store,
		undefined,
		undefined,
		undefined,
		mailer,
	);
	const up26 = new Up26AccountsService(store, accounts, mailer);
	const registered = accounts.registerStaff(T, {
		email: "manager@mer.vn",
		displayName: "Quản lý",
		password: "MatKhau123!",
	});
	accounts.activate(T, registered.id);

	const scope = up26.setDataScope(T, registered.id, {
		branchIds: ["HN"],
		channelIds: ["pos"],
		recordIds: ["cus-1"],
	});
	assert.deepEqual(scope.branchIds, ["HN"]);
	assert.deepEqual(up26.getDataScope(T, registered.id).channelIds, ["pos"]);

	assert.ok(up26.listRoleTemplates().some((t) => t.id === "retail-cashier"));
	const applied = up26.applyRoleTemplate(T, registered.id, "retail-cashier");
	assert.ok(applied.account.jobRoles.includes("cashier"));

	const sim = up26.simulatePermissions({
		templateId: "retail-cashier",
		dataScope: { branchIds: ["HN"] },
		checks: [
			{ permission: "pos-sales.manage", branchId: "HN" },
			{ permission: "pos-sales.manage", branchId: "HCM" },
			{ permission: "accounting.manage", branchId: "HN" },
		],
	});
	assert.deepEqual(
		sim.checks.map((c) => c.allowed),
		[true, false, false],
	);

	up26.requestLoginOtp(T, "manager@mer.vn");
	const otpMail = mailer.sentOtp.find((m) => m.kind === "login-otp");
	assert.ok(otpMail?.otpCode);
	const loggedIn = await up26.verifyLoginOtp(T, {
		email: "manager@mer.vn",
		code: otpMail!.otpCode!,
		deviceLabel: "iPhone",
	});
	assert.equal(loggedIn.session.deviceLabel, "iPhone");
	await assert.rejects(() =>
		up26.verifyLoginOtp(T, {
			email: "manager@mer.vn",
			code: otpMail!.otpCode!,
			deviceLabel: "iPhone",
		}),
	);

	const challenge = up26.passkeyChallenge(T, registered.id);
	const passkey = up26.registerPasskey(T, registered.id, {
		challengeId: challenge.challengeId,
		credentialId: "cred-1",
		label: "Face ID",
	});
	assert.equal(passkey.status, "awaiting-verifier");
	assert.equal(up26.listPasskeys(T, registered.id).length, 1);

	accounts.createSession(T, registered.id, { deviceLabel: "iPhone" });
	accounts.createSession(T, registered.id, { deviceLabel: "Laptop" });
	const devices = up26.listDeviceSessions(T, registered.id);
	assert.ok(
		devices.some((d) => d.deviceLabel === "iPhone" && d.sessionCount >= 2),
	);
	assert.ok(
		up26.revokeDevice(T, registered.id, { deviceLabel: "iPhone" })
			.revoked >= 2,
	);

	up26.requestDeviceChange(T, registered.id, { newDeviceLabel: "Android" });
	const deviceMail = mailer.sentOtp.find(
		(m) => m.kind === "device-change-otp",
	);
	const changed = await up26.confirmDeviceChange(T, registered.id, {
		code: deviceMail!.otpCode!,
	});
	assert.equal(changed.session.deviceLabel, "Android");
});

test("CSS-UP26 portal summary, one-touch reorder, benefit wallet with idempotent use", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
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
		{
			audit,
			outbox,
			accounting,
		},
	);
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const omni = new OmnichannelService(new InMemoryOmnichannelStore(), {
		audit,
		outbox,
		inventory,
		accounting,
		crm,
		masterPrices: { resolveMasterPrice: async () => undefined },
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
		{
			audit,
			outbox,
			crm,
		},
	);
	const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
		audit,
		outbox,
		accounting,
	});
	const bookings = new ServicesBookingService(
		new InMemoryServicesBookingStore(),
		{
			audit,
			outbox,
			hrm,
			crm,
			accounting,
		},
	);
	const selfService = new CustomerSelfServiceService(
		new InMemoryCustomerSelfServiceStore(),
		{ audit, outbox, crm, pos, omni, b2b, logistics, support, bookings },
	);
	const up26 = new Up26SelfServiceService(selfService);

	const customer = crm.createCustomer(T, {
		type: "individual",
		name: "Nguyen Van A",
		phone: "0901000001",
	});
	selfService.createAccount(T, { userId: "user-a", customerId: customer.id });
	const warehouse = inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	const order = pos.recordCompletedOrder(T, {
		shiftId: "shift-1",
		customerId: customer.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-1", quantity: 2, unitPrice: 500_000 }],
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-1",
	});

	const summary = up26.portalSummary(T, "user-a");
	assert.equal(summary.totalOrders, 1);
	assert.equal(summary.recentOrders[0]!.id, order.id);

	const draft = up26.createReorder(T, "user-a", "pos", order.id);
	assert.equal(draft.estimatedTotal, order.total);
	assert.equal(
		up26.confirmReorder(T, "user-a", draft.id).status,
		"confirmed",
	);
	assert.equal(up26.listReorders(T, "user-a").length, 1);

	const prepaid = up26.issueBenefit(T, {
		customerId: customer.id,
		kind: "prepaid",
		label: "Thẻ trả trước",
		balanceAmount: 1_000_000,
	});
	const treatment = up26.issueBenefit(T, {
		customerId: customer.id,
		kind: "treatment",
		label: "Liệu trình 10 buổi",
		sessionsTotal: 10,
	});
	const used = up26.useBenefit(T, "user-a", prepaid.id, {
		amount: 300_000,
		idempotencyKey: "use-1",
	});
	assert.equal(used.balance.balanceAmount, 700_000);
	const replay = up26.useBenefit(T, "user-a", prepaid.id, {
		amount: 300_000,
		idempotencyKey: "use-1",
	});
	assert.equal(replay.balance.balanceAmount, 700_000);
	up26.useBenefit(T, "user-a", treatment.id, {
		sessions: 3,
		idempotencyKey: "use-2",
	});
	const wallet = up26.getWallet(T, "user-a");
	assert.equal(wallet.totalPrepaidBalance, 700_000);
	assert.equal(wallet.treatmentSessionsRemaining, 7);
	assert.throws(() =>
		up26.useBenefit(T, "user-a", prepaid.id, {
			amount: 999_999_999,
			idempotencyKey: "use-3",
		}),
	);
});

test("DATA-UP26 digest, alert task assignment, revenue root cause", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const store = new InMemoryReportingAlertsStore();
	const reporting = new ReportingAlertsService(store, {
		audit,
		outbox,
		posSales: pos,
		inventory,
		accounting,
	});
	const up26 = new Up26ReportingService(store, reporting, pos);

	const now = Date.now();
	const seed = (createdAt: number, warehouseId: string, total: number) => {
		// recordCompletedOrder stamps createdAt=now; backdate via store is not
		// exposed, so seed current-window orders only and compare vs empty
		// previous window for the root-cause direction.
		void createdAt;
		return pos.recordCompletedOrder(T, {
			shiftId: "shift-1",
			customerId: "customer-1",
			warehouseId,
			lines: [{ sku: "SKU-1", quantity: 1, unitPrice: total }],
			vatRate: 0,
			paymentMethod: "cash",
			correlationId: `corr-${warehouseId}-${total}`,
		});
	};
	seed(now, "WH-HN", 2_000_000);
	seed(now, "WH-HCM", 1_000_000);

	const digest = up26.runDigest(T, {
		windowDays: 1,
		channel: "email",
		recipients: ["boss@mer.vn"],
	});
	assert.equal(digest.deliveryStatus, "queued");
	// Digest lines carry the metric label key, never the raw metric.
	assert.ok(!digest.body.includes("sales.total"));
	assert.ok(digest.body.includes("Revenue"));
	assert.ok(
		digest.bodyLines.some(
			(line) => line.params.v0 === "mer.dashboard.metric.sales.total",
		),
	);
	assert.equal(up26.listDigests(T).length, 1);
	assert.equal(
		up26.runDigest(T, { windowDays: 1 }).deliveryStatus,
		"in-app-ready",
	);

	reporting.createRule(T, {
		name: "sales present",
		metric: "sales.orders",
		mode: "threshold",
		operator: "gte",
		threshold: 1,
		severity: "warning",
		channel: "in-app",
		recipients: [],
		cooldownMinutes: 0,
	});
	const evaluated = reporting.evaluateAlerts(T, {});
	assert.equal(evaluated.instances.length, 1);
	const { task, alert } = up26.assignAlertTask(
		T,
		evaluated.instances[0]!.id,
		{
			assigneeId: "user-9",
			dueAt: Date.now() + DAY,
		},
	);
	assert.equal(alert.assigneeId, "user-9");
	assert.equal(task.status, "open");
	assert.equal(up26.listAlertTasks(T, { assigneeId: "user-9" }).length, 1);
	up26.completeAlertTask(T, task.id);
	assert.equal(reporting.getInstance(T, alert.id).status, "resolved");

	const cause = up26.revenueRootCause(T, { windowDays: 7 });
	assert.equal(cause.current.revenue, 3_000_000);
	assert.equal(cause.direction, "up");
	assert.equal(
		cause.dimensions.find((d) => d.dimension === "warehouse")?.rows[0]?.key,
		"WH-HN",
	);
	assert.ok(cause.dimensions.some((d) => d.dimension === "sku"));
});
