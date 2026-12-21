import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	matchesSearch as feMatchesSearch,
	normalizeSearchText as feNormalizeSearchText,
} from "../../frontend/src/lib/mer/text";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { ProductPimService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim.service";
import { InMemoryProductPimStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim-store";
import { IntegrationsInvoicingService } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing.service";
import { InMemoryIntegrationsInvoicingStore } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing-store";
import { DeliveryCodService } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod.service";
import { InMemoryDeliveryCodStore } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod-store";
import { FnbKitchenService } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen.service";
import { InMemoryFnbKitchenStore } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen-store";
import { DocumentsApprovalsService } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals.service";
import { InMemoryDocumentsApprovalsStore } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals-store";
import { ProjectsTasksService } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryProjectsTasksStore } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks-store";
import { ReportingAlertsService } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import { SocialLiveCommerceService } from "../../packages/backend-modules/src/groups/sales/modules/social-live-commerce/application/social-live-commerce.service";
import { InMemorySocialLiveCommerceStore } from "../../packages/backend-modules/src/groups/sales/modules/social-live-commerce/application/social-live-commerce-store";
import { LogisticsService } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics.service";
import { InMemoryLogisticsStore } from "../../packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/application/logistics-store";
import { AiCopilotService } from "../../packages/backend-modules/src/groups/system/modules/ai-copilot/application/ai-copilot.service";
import { InMemoryAiCopilotStore } from "../../packages/backend-modules/src/groups/system/modules/ai-copilot/application/ai-copilot-store";
import { GrowthAiService } from "../../packages/backend-modules/src/groups/system/modules/growth-ai/application/growth-ai.service";
import { InMemoryGrowthAiStore } from "../../packages/backend-modules/src/groups/system/modules/growth-ai/application/growth-ai-store";
import { PlatformSeoVisibilityService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-visibility.service";

const TENANT = "11111111-1111-4111-8111-111111111111";
// Diacritic / spacing / case / punctuation variants of one phrase.
const VARIANTS = [
	"  dien   thoai ",
	"Điện thoại",
	"DIEN THOAI",
	"dien-thoai",
	"ĐIỆN   THOẠI!",
];

test("frontend matchesSearch parity: variants, compact spacing, arrays", () => {
	for (const q of VARIANTS) {
		assert.equal(feMatchesSearch(q, "Điện thoại thông minh"), true, q);
		assert.equal(feMatchesSearch(q, "dien thoai thong minh"), true, q);
		assert.equal(feMatchesSearch("Điện thoại", q), true, q);
	}
	assert.equal(feMatchesSearch("0901 234 567", "0901234567"), true);
	assert.equal(feMatchesSearch("dien thoai", "dienthoai"), true);
	assert.equal(feMatchesSearch("dt 001", ["MT-001", "DT-001"]), true);
	assert.equal(feNormalizeSearchText({}), "");
	assert.equal(feMatchesSearch("may tinh", "Điện thoại"), false);
});

test("guard: no frontend client filter calls matchesSearch(haystack, q)", () => {
	const root = join(process.cwd(), "frontend/src/components/mer");
	const offenders: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name.endsWith(".tsx")) {
				const text = readFileSync(path, "utf8");
				if (
					/matchesSearch\([^)\n]*,\s*q\)/.test(text) ||
					text.includes("matchesSearch(haystack, needle)")
				)
					offenders.push(path);
			}
		}
	};
	walk(root);
	assert.deepEqual(offenders, []);
});

test("backend descriptive equality filters fold diacritics/spacing/case", () => {
	// F&B kitchen station (stored lowercased, filter was raw).
	const fnbStore = new InMemoryFnbKitchenStore();
	fnbStore.insertTicket({
		id: "t1",
		tenantId: TENANT,
		station: "bếp nóng",
		status: "queued",
		createdAt: 1,
	} as never);
	const fnb = new FnbKitchenService(fnbStore, {} as never);
	assert.equal(fnb.listTickets(TENANT, { station: "  BEP   NONG " }).total, 1);
	assert.equal(fnb.listTickets(TENANT, { station: "bếp lạnh" }).total, 0);

	// Project template workType (was lowercase-only).
	const projectsStore = new InMemoryProjectsTasksStore();
	projectsStore.insertTemplate({
		id: "tpl1",
		tenantId: TENANT,
		workType: "Điện thoại",
		createdAt: 1,
	} as never);
	const projects = new ProjectsTasksService(projectsStore);
	for (const q of VARIANTS)
		assert.equal(
			projects.listProjectTemplates(TENANT, { workType: q }).length,
			1,
			q,
		);

	// Reporting definition category.
	const reportingStore = new InMemoryReportingAlertsStore();
	reportingStore.insertDefinition({
		id: "d1",
		tenantId: TENANT,
		code: "DT",
		name: "Doanh thu",
		category: "Điện thoại",
		createdAt: 1,
	} as never);
	const reporting = new ReportingAlertsService(reportingStore);
	assert.equal(
		reporting.listDefinitions(TENANT, { category: " dien-thoai " }).total,
		1,
	);

	// Social conversation label.
	const socialStore = new InMemorySocialLiveCommerceStore();
	socialStore.insertConversation({
		id: "c1",
		tenantId: TENANT,
		labels: ["Khách VIP"],
		lastMessageAt: 1,
	} as never);
	const social = new SocialLiveCommerceService(socialStore);
	assert.equal(
		social.listConversations(TENANT, { label: "  khach   vip " }).total,
		1,
	);
	assert.equal(social.listConversations(TENANT, { label: "khach" }).total, 0);

	// Documents documentType (free string); sourceId stays exact.
	const docsStore = new InMemoryDocumentsApprovalsStore();
	docsStore.insertDocument({
		id: "doc1",
		tenantId: TENANT,
		documentType: "Hợp đồng",
		sourceId: "SRC-1",
		createdAt: 1,
	} as never);
	const docs = new DocumentsApprovalsService(docsStore);
	assert.equal(
		docs.listDocuments(TENANT, { documentType: " hop   dong " }).total,
		1,
	);
	assert.equal(docs.listDocuments(TENANT, { sourceId: "src-1" }).total, 0);

	// PIM channel + integrations provider (free-form keys).
	const pimStore = new InMemoryProductPimStore();
	pimStore.insertSkuMapping({
		id: "m1",
		tenantId: TENANT,
		channel: "Điện Thoại Shop",
		productId: "p1",
		createdAt: 1,
	} as never);
	const pim = new ProductPimService(pimStore);
	assert.equal(
		pim.listChannelSkuMappings(TENANT, { channel: "dien-thoai shop" }).total,
		1,
	);

	const intStore = new InMemoryIntegrationsInvoicingStore();
	intStore.insertTransaction({
		id: "pay1",
		tenantId: TENANT,
		provider: "Ví Điện Tử",
		createdAt: 1,
	} as never);
	const integrations = new IntegrationsInvoicingService(intStore);
	assert.equal(
		integrations.listPayments(TENANT, { provider: " vi   dien tu " }).total,
		1,
	);

	// Growth segment (descriptive label).
	const growthStore = new InMemoryGrowthAiStore();
	growthStore.replaceInsights(TENANT, [
		{ segment: "Khách doanh nghiệp", churnRisk: 0.5 } as never,
	]);
	const growth = new GrowthAiService(growthStore);
	assert.equal(
		growth.listInsights(TENANT, { segment: "khach doanh nghiep" }).total,
		1,
	);
});

test("delivery/logistics zone list + quote fold variants, wildcard kept", () => {
	const deliveryStore = new InMemoryDeliveryCodStore();
	deliveryStore.insertFeeTable({
		id: "fee1",
		tenantId: TENANT,
		zone: "Nội thành",
		active: true,
		minDistanceKm: 0,
		maxDistanceKm: 50,
		minOrderValue: 0,
		baseFee: 10000,
		perKmFee: 0,
		bulkySurcharge: 0,
	} as never);
	const delivery = new DeliveryCodService(deliveryStore);
	assert.equal(delivery.listFeeTables(TENANT, "  NOI   THANH ").length, 1);
	assert.equal(
		delivery.quoteFee(TENANT, {
			zone: "noi-thanh",
			distanceKm: 5,
			orderValue: 100000,
		})?.fee,
		10000,
	);
	assert.equal(
		delivery.quoteFee(TENANT, {
			zone: "ngoai thanh",
			distanceKm: 5,
			orderValue: 100000,
		}),
		undefined,
	);

	const logisticsStore = new InMemoryLogisticsStore();
	logisticsStore.insertRoutingRule({
		id: "r1",
		tenantId: TENANT,
		zone: "Điện thoại",
		distanceKm: 1,
		priority: 1,
	} as never);
	const logistics = new LogisticsService(logisticsStore);
	for (const q of VARIANTS)
		assert.equal(logistics.listRoutingRules(TENANT, q).length, 1, q);
});

test("catalog facet brand/attribute values fold variants; brandId exact", async () => {
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const product = await catalog.create(TENANT, {
		sku: "DT-001",
		name: "Điện thoại",
		brandName: "Thương Hiệu Việt",
		attributeValues: { mau: "Đỏ tươi" },
	});
	await catalog.createVariant(TENANT, product.id, {
		sku: "DT-001-A",
		price: 1000,
	});
	assert.equal(
		(await catalog.facetedSearch(TENANT, { brands: [" thuong   hieu viet "] }))
			.total,
		1,
	);
	assert.equal(
		(
			await catalog.facetedSearch(TENANT, {
				attributes: { mau: ["DO TUOI"] },
			})
		).total,
		1,
	);
	assert.equal(
		(await catalog.facetedSearch(TENANT, { brands: ["thuong"] })).total,
		0,
	);
});

test("platform-seo domain filter folds case/space/trailing dot only", () => {
	const service = new PlatformSeoVisibilityService(
		{} as never,
		{
			listSerpRecords: () => [
				{
					domain: "Shop.Example.com",
					feature: "organic",
					date: "2026-12-01",
					page: "/",
				},
			],
		} as never,
		{} as never,
		{} as never,
	);
	assert.equal(
		service.listSerpFeatures(TENANT, { domain: " shop.example.com. " }).total,
		1,
	);
	assert.equal(
		service.listSerpFeatures(TENANT, { domain: "shop example com" }).total,
		0,
	);
});

test("ai-copilot unaccented question/commitment extraction", () => {
	const ai = new AiCopilotService(new InMemoryAiCopilotStore(), {});
	const answer = ai.ask(TENANT, {
		question: "Ton kho hien tai con bao nhieu?",
		role: "sales",
	});
	assert.equal(answer.sources[0]?.module, "catalog-inventory");
	const summary = ai.summarizeConversation(TENANT, {
		messages: [
			{
				sender: "Khach",
				text: "Minh cam ket chuyen khoan 2,5 trieu ngay mai, ma don DH-1234 nhe",
			},
		],
	});
	assert.equal(summary.commitments.length, 1);
	assert.deepEqual(summary.amounts, [2500000]);
	assert.deepEqual(summary.orderCodes, ["DH-1234"]);
	assert.ok(summary.commitments[0]?.dueDate);
});
