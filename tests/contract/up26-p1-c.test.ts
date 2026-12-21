import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { TenantStatusRegistry } from "../../packages/backend-platform/src/tenant";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { PerformanceService } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";
import { InMemoryPerformanceStore } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance-store";
import { ProductPimService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim.service";
import { InMemoryProductPimStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim-store";
import { MockChannelPublisher } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/mock-channel-publisher";
import { ProjectsTasksService } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryProjectsTasksStore } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks-store";
import { PlatformSeoService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";
import { PlatformSeoHealthService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-health.service";
import { InMemoryPlatformSeoStore } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-store";
import { MockSearchProvider } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/search-provider";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { PurchasingPlanningService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-planning.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { ReleaseProgressService } from "../../packages/backend-modules/src/groups/operations/modules/release-progress/application/release-progress.service";
import { InMemoryReleaseProgressStore } from "../../packages/backend-modules/src/groups/operations/modules/release-progress/application/release-progress-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { B2bSalesService } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales.service";
import { InMemoryB2bSalesStore } from "../../packages/backend-modules/src/groups/sales/modules/b2b-sales/application/b2b-sales-store";

const T = "11111111-1111-4111-8111-111111111111";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

test("PADM-UP26: industry template provision, health, consent-gated support seam", () => {
	const audit = new AuditStore();
	const platform = new PlatformAdminService(
		new InMemoryPlatformTenantStore(),
		new UserAccountsService(new InMemoryAccountStore(), audit),
		{ audit, outbox: new OutboxStore(), statusRegistry: new TenantStatusRegistry() },
	);
	const actor = {
		actorId: "op-1",
		permissions: [
			"platform.tenants.read",
			"platform.tenants.manage",
			"platform.support.manage",
		],
	};
	assert.ok(platform.listIndustryTemplates(actor).length >= 7);
	const input = {
		templateId: "cafe-fnb",
		name: "Quan Cafe A",
		slug: "quan-cafe-a",
		ownerEmail: "owner@cafe.example",
		ownerName: "Owner",
		requestKey: "up26-padm-key-0001",
	};
	const result = platform.provisionFromTemplate(actor, input);
	assert.equal(result.replayed, false);
	assert.ok(result.checklist.some((c) => c.status === "pending"));
	assert.equal(platform.provisionFromTemplate(actor, input).replayed, true);
	throwsCode(
		() =>
			platform.provisionFromTemplate(actor, {
				...input,
				templateId: "fashion",
			}),
		"PROVISIONING_TEMPLATE_MISMATCH",
	);
	const tenantId = result.tenant.id;
	assert.equal(platform.getTenantHealth(actor, tenantId).healthScore, null);
	platform.recordUsageSnapshot(actor, tenantId, {
		source: "collector",
		activeUsers: 2,
		orders30d: 10,
	});
	assert.notEqual(platform.getTenantHealth(actor, tenantId).healthScore, null);
	const session = platform.requestSupportSession(actor, tenantId, {
		reason: "debug",
	});
	throwsCode(
		() => platform.startSupportSession(actor, tenantId, session.id),
		"SUPPORT_CONSENT_REQUIRED",
	);
	platform.grantSupportConsent(tenantId, session.id, { grantedBy: "owner" });
	const started = platform.startSupportSession(actor, tenantId, session.id);
	assert.equal(started.status, "consented-awaiting-provider");
	assert.equal(started.screenView.status, "provider-not-configured");
	assert.equal(started.screenView.joinUrl, null);
	assert.ok(started.events.length >= 3);
});

test("PERF-UP26: KPI summary, alerts, quick assessment, improvement plan", () => {
	const perf = new PerformanceService(new InMemoryPerformanceStore(), {});
	const review = (period: string, score: number) => {
		const cycle = perf.createCycle(T, { name: period, period });
		perf.openCycle(T, cycle.id);
		const r = perf.createReview(T, { cycleId: cycle.id, employeeId: "emp-1" });
		perf.submitManagerReview(T, r.id, { score });
		perf.completeReview(T, r.id);
	};
	review("2026-Q3", 95);
	review("2026-Q4", 60);
	const kpi = perf.getEmployeeKpiSummary(T, "emp-1", {});
	assert.equal(kpi.reviews.latestFinalScore, 60);
	assert.equal(kpi.reviews.scoreTrend, -35);
	const alerts = perf.getPerformanceAlerts(T, { type: "resignation-risk" });
	assert.ok(alerts.some((a) => a.employeeId === "emp-1"));
	perf.submitQuickAssessment(T, { employeeId: "emp-1", score: 40 });
	assert.equal(perf.listQuickAssessments(T, { employeeId: "emp-1" }).length, 1);
	const plan = perf.createImprovementPlan(T, {
		employeeId: "emp-1",
		title: "Cai thien",
		reason: "score drop",
		actions: [{ title: "Mentoring" }],
	});
	throwsCode(
		() => perf.completeImprovementPlan(T, plan.id),
		"IMPROVEMENT_PLAN_INCOMPLETE",
	);
	perf.addImprovementCheckIn(T, plan.id, {
		note: "done",
		progressPercent: 100,
		completedActionIds: [plan.actions[0]!.id],
	});
	assert.equal(perf.completeImprovementPlan(T, plan.id).status, "completed");
});

test("PIM-UP26: channel content, data quality, variant/combo sync + conversion", () => {
	const pim = new ProductPimService(new InMemoryProductPimStore(), {
		publisher: new MockChannelPublisher(),
	});
	const set = pim.createAttributeSet(T, {
		name: "Ao",
		attributes: [
			{ key: "material", label: "Chat lieu", type: "text", required: true },
		],
	});
	const profile = pim.upsertProfile(T, "prod-1", {
		attributeSetId: set.id,
		shortDescription: "Ao thun cotton thoang mat",
		longDescription: "Ao thun cotton 100% thoang mat, ben mau.",
		attributes: { material: "Cotton" },
		media: [{ kind: "image", url: "https://cdn.example/a.jpg", alt: "Ao thun" }],
	});
	pim.submitProfile(T, profile.id);
	pim.approveProfile(T, profile.id);
	const generated = pim.generateChannelContent(T, profile.id, {
		productName: "Ao thun",
		channels: [{ channel: "shopee", tone: "marketplace" }],
	});
	assert.ok(generated.items[0]!.title.includes("Ao thun"));
	pim.setChannelSkuMapping(T, {
		productId: "prod-1",
		channel: "shopee",
		channelSku: "SP-TEE-1",
	});
	const dq = pim.getDataQualityReport(T, profile.id, {});
	assert.ok(dq.score > 61, `score ${dq.score}`);
	assert.ok(dq.checks.length >= 6);
	const variant = pim.upsertProductVariant(T, {
		productId: "prod-1",
		sku: "TEE-BOX",
		name: "Thung ao",
		baseUnit: "chai",
		unitConversions: [{ unit: "thung", factorToBase: 12 }],
	});
	assert.equal(
		pim.convertVariantQuantity(T, variant.id, {
			quantity: 2,
			fromUnit: "thung",
			toUnit: "chai",
		}).convertedQuantity,
		24,
	);
	const sync = pim.syncVariantToChannels(T, variant.id, {
		channels: ["shopee"],
	});
	assert.equal(sync.syncs[0]!.status, "synced");
});

test("PRJ-UP26: template instantiate auto-assign, forecast, timer, profitability", () => {
	const prj = new ProjectsTasksService(new InMemoryProjectsTasksStore());
	const template = prj.createProjectTemplate(T, {
		code: "WEB",
		name: "Website",
		workType: "web",
		defaultBudget: 10_000_000,
		hourlyRate: 200_000,
		milestones: [{ name: "Go-live", dueOffsetDays: 14 }],
		tasks: [
			{
				title: "Design",
				estimatedMinutes: 480,
				dueOffsetDays: 7,
				milestoneIndex: 0,
				requiredSkill: "design",
			},
		],
	});
	const { project, tasks, assignments } = prj.instantiateProjectTemplate(
		T,
		template.id,
		{
			code: "P1",
			name: "Site A",
			contractValue: 20_000_000,
			candidates: [
				{ assigneeId: "u1", assigneeType: "user", skills: ["design"] },
				{ assigneeId: "u2", assigneeType: "user", skills: ["dev"] },
			],
		},
	);
	assert.equal(assignments[0]!.assigneeId, "u1");
	assert.ok(prj.getProjectForecast(T, project.id, {}).milestones.length >= 1);
	const timer = prj.startTaskTimer(T, tasks[0]!.id, {
		workerId: "u1",
		workerType: "user",
		startedAt: 1_000_000,
	});
	throwsCode(
		() =>
			prj.startTaskTimer(T, tasks[0]!.id, {
				workerId: "u1",
				workerType: "user",
			}),
		"TIMER_ALREADY_RUNNING",
	);
	const stopped = prj.stopTaskTimer(T, timer.id, {
		stoppedAt: 1_000_000 + 90 * 60_000,
	});
	assert.equal(stopped.timeLog.minutes, 90);
	const profit = prj.getProjectProfitability(T, project.id, {});
	assert.equal(profit.revenue, 20_000_000);
});

test("PSEO-UP26: page health, snapshot alerts, provision page artifacts", () => {
	const audit = new AuditStore();
	const store = new InMemoryPlatformSeoStore();
	const seo = new PlatformSeoService(
		store,
		audit,
		new OutboxStore(),
		new MockSearchProvider(),
	);
	const health = new PlatformSeoHealthService(seo, store, { audit });
	seo.updateSettings("admin", T, {
		siteName: "MER",
		domains: [{ domain: "mercms.shop", isPrimary: true }],
	});
	const provisioned = health.provisionPage("admin", T, {
		entityType: "product",
		entityId: "p1",
		module: "catalog",
		pageType: "product",
		path: "/san-pham/ao-thun",
		previousPath: "/ao-thun-cu",
		title: "Ao thun cotton",
		description: "Ao thun cotton thoang mat",
	});
	assert.ok(provisioned.structuredData.jsonLd);
	const report = health.pageHealthReport(T, {});
	assert.ok(report.pageCount >= 1);
	assert.ok(report.siteScore >= 0 && report.siteScore <= 100);
	health.importSearchSnapshot("admin", T, {
		source: "search-console-export",
		capturedAt: 1_000,
		rows: [{ path: "/san-pham/ao-thun", query: "ao thun", position: 3, indexed: true }],
	});
	const second = health.importSearchSnapshot("admin", T, {
		source: "search-console-export",
		capturedAt: 2_000,
		rows: [{ path: "/san-pham/ao-thun", query: "ao thun", position: null, indexed: false }],
	});
	assert.ok(second.alerts.some((a) => a.type === "deindexed"));
});

test("PUR-UP26: quotes compare/price alert, suggestions, three-way match", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(new InMemoryInventoryStore(), {
		audit,
		outbox,
	});
	const store = new InMemoryPurchasingStore();
	const purchasing = new PurchasingService(store, { audit, outbox, inventory });
	const planning = new PurchasingPlanningService(store, { audit, inventory });
	const warehouse = inventory.createWarehouse(T, { code: "MAIN", name: "Main" });
	const supplier = purchasing.createSupplier(T, {
		code: "SUP-1",
		name: "Supplier",
		leadTimeDays: 3,
	});
	planning.createQuote(T, { supplierId: supplier.id, sku: "SKU-1", unitCost: 40_000 });
	planning.createQuote(T, { supplierId: supplier.id, sku: "SKU-1", unitCost: 50_000 });
	const compare = planning.compareQuotes(T, { sku: "SKU-1", quantity: 10 });
	assert.equal(compare.rows[0]!.unitCost, 50_000);
	assert.ok(planning.priceAlerts(T, {}).alerts.length >= 1);
	const suggestions = planning.purchaseSuggestions(T, {
		warehouseId: warehouse.id,
		forecast: [{ sku: "SKU-1", warehouseId: warehouse.id, dailyDemand: 5 }],
	});
	assert.ok(suggestions.rows.length >= 1);
	const order = purchasing.createPurchaseOrder(T, {
		supplierId: supplier.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-1", quantity: 10, unitCost: 50_000, vatRate: 0.1 }],
	});
	purchasing.approvePurchaseOrder(T, order.id);
	purchasing.receiveGoods(T, order.id, {
		lines: [{ sku: "SKU-1", quantity: 10 }],
	});
	const { match } = planning.createInvoice(T, {
		supplierId: supplier.id,
		purchaseOrderId: order.id,
		invoiceNumber: "INV-1",
		lines: [{ sku: "SKU-1", quantity: 10, unitCost: 50_000, vatRate: 0.1 }],
	});
	assert.equal(match.status, "matched");
	assert.equal(match.autoMatched, true);
	const bad = planning.createInvoice(T, {
		supplierId: supplier.id,
		purchaseOrderId: order.id,
		invoiceNumber: "INV-2",
		lines: [{ sku: "SKU-1", quantity: 99, unitCost: 50_000, vatRate: 0.1 }],
	});
	assert.notEqual(bad.match.status, "matched");
});

test("REL-UP26: gate scorecard, canary rollback, per-module changelog", () => {
	const rel = new ReleaseProgressService(new InMemoryReleaseProgressStore(), {
		audit: new AuditStore(),
		outbox: new OutboxStore(),
	});
	const release = rel.createRelease(T, {
		version: "1.2.0",
		title: "Release",
		withStandardGates: true,
	});
	assert.notEqual(rel.getGateScorecard(T, release.id).verdict, "ready");
	throwsCode(
		() => rel.startCanary(T, release.id, { targetTenantId: "tenant-x" }),
		"RELEASE_GATES_OPEN",
	);
	for (const gate of rel.listGates(T, release.id)) {
		rel.signOffGate(
			T,
			release.id,
			gate.id,
			{ decision: "passed", evidenceRef: "ci://run/1" },
			{ actorId: "qa" },
		);
	}
	assert.equal(rel.getGateScorecard(T, release.id).verdict, "ready");
	rel.addReleaseChange(T, release.id, {
		moduleKey: "pos-sales",
		title: "POS nhanh hon",
	});
	rel.addReleaseChange(T, release.id, {
		moduleKey: "customer-crm",
		title: "CRM moi",
	});
	const changelog = rel.getChangelog(T, release.id, {
		moduleKeys: ["pos-sales"],
	});
	assert.ok(changelog.markdown.includes("POS nhanh hon"));
	assert.ok(!changelog.markdown.includes("CRM moi"));
	const canary = rel.startCanary(T, release.id, {
		targetTenantId: "tenant-x",
		percent: 10,
	});
	const rolled = rel.rollbackCanary(T, release.id, canary.id, {
		reason: "error rate",
	});
	assert.equal(rolled.status, "rolled-back");
	assert.equal(
		rel.rollbackCanary(T, release.id, canary.id, {}).status,
		"rolled-back",
	);
});

test("SAL-UP26: customer price, credit limit, signature seam, dealer order", () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(new InMemoryInventoryStore(), {
		audit,
		outbox,
	});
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
	const warehouse = inventory.createWarehouse(T, { code: "MAIN", name: "Main" });
	inventory.receiveStock(T, {
		warehouseId: warehouse.id,
		sku: "SKU-TEE",
		quantity: 100,
	});
	const customer = crm.createCustomer(T, {
		type: "business",
		name: "Dai ly A",
		taxCode: "0101234567",
	});
	b2b.setPriceListEntry(T, { sku: "SKU-TEE", unitPrice: 100_000 });
	b2b.setPriceListEntry(T, {
		customerId: customer.id,
		sku: "SKU-TEE",
		unitPrice: 80_000,
	});
	const catalog = b2b.getDealerCatalog(T, customer.id);
	assert.equal(catalog[0]!.unitPrice, 80_000);
	assert.equal(catalog[0]!.priceSource, "customer");
	b2b.setCreditTerms(T, customer.id, {
		creditLimit: 1_000_000,
		paymentTermDays: 15,
	});
	const order = b2b.createDealerOrder(T, {
		customerId: customer.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-TEE", quantity: 5 }],
		clientOrderId: "dealer-1",
	});
	assert.equal(
		b2b.createDealerOrder(T, {
			customerId: customer.id,
			warehouseId: warehouse.id,
			lines: [{ sku: "SKU-TEE", quantity: 5 }],
			clientOrderId: "dealer-1",
		}).id,
		order.id,
	);
	throwsCode(
		() =>
			b2b.createDealerOrder(T, {
				customerId: customer.id,
				warehouseId: warehouse.id,
				lines: [{ sku: "SKU-TEE", quantity: 100 }],
			}),
		"CREDIT_LIMIT_EXCEEDED",
	);
	const quotation = b2b.createQuotation(T, {
		customerId: customer.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-TEE", quantity: 1 }],
	});
	b2b.sendQuotation(T, quotation.id);
	const signed = b2b.requestQuotationSignature(T, quotation.id);
	assert.equal(signed.signature?.status, "awaiting-provider");
	assert.equal(signed.signature?.provider, null);
});
