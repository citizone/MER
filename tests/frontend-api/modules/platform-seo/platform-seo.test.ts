import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { PlatformSeoService } from "../../../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platformSeo.js");
const suffix = randomUUID().slice(0, 8);
const domain = `fe-seo-${suffix}.example.com`;
const state: Record<string, any> = {};
let dnsRecords: string[][] = [["wrong"]];

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	const service = api.get(PlatformSeoService) as any;
	service.options = {
		...service.options,
		dnsTxtResolver: async () => dnsRecords,
	};
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platformSeo.js");
});

after(async () => {
	await api.close();
});

test("settings, domain verification, metadata and rendering through frontend client", async () => {
	assert.equal(lib.platformSeoOrgId(), tenant);
	assert.ok(lib.SEO_PAGE_TYPES.includes("product"));
	await assert.rejects(
		() => lib.getSeoSettings(tenant),
		(err: any) => err.status === 404,
	);
	const settings = await lib.updateSeoSettings(tenant, {
		siteName: "FE SEO",
		defaultLocale: "vi",
		locales: ["vi", "en"],
		gateThresholds: {
			minHealthScore: 1,
			maxCriticalFindings: 100,
			maxCwvBreaches: 100,
		},
	});
	assert.equal(settings.siteName, "FE SEO");
	const added = await lib.addSeoDomain(tenant, {
		domain,
		primary: true,
		extraDisallow: ["/private/"],
	});
	assert.equal(added.domain, domain);
	assert.equal(added.isPrimary, true);
	assert.ok(added.verificationToken);
	await assert.rejects(
		() => lib.addSeoDomain(tenant, { domain }),
		(err: any) => err.status === 409,
	);
	await assert.rejects(
		() =>
			lib.resolveMetadata(tenant, {
				pageType: "page",
				path: "/",
				domain,
			}),
		(err: any) => err.status === 403 && err.code === "DOMAIN_NOT_VERIFIED",
	);
	await assert.rejects(
		() => lib.verifySeoDomain(tenant, domain, added.verificationToken),
		(err: any) => err.status >= 400 && err.status < 500,
	);
	const reissued = await lib.reissueSeoDomainVerificationToken(tenant, domain);
	assert.ok(reissued.verificationToken);
	assert.notEqual(reissued.verificationToken, added.verificationToken);
	dnsRecords = [[reissued.verificationToken!]];
	const verified = await lib.verifySeoDomain(tenant, domain);
	assert.equal(verified.verificationStatus, "verified");
	const loaded = await lib.getSeoSettings(tenant);
	assert.equal(loaded.domains[0]?.verificationStatus, "verified");
	assert.equal(loaded.domains[0]?.verificationToken, undefined);

	const templates = await lib.listMetadataTemplates(tenant);
	assert.ok(templates.some((t) => t.pageType === "product"));
	const template = await lib.upsertMetadataTemplate(tenant, "product", {
		titleTemplate: "{{name}} | FE",
		descriptionTemplate: "Buy {{name}}",
		ogType: "product",
		robots: "index,follow",
	});
	assert.equal(template.pageType, "product");
	await assert.rejects(
		() =>
			lib.upsertMetadataTemplate(tenant, "product", {
				titleTemplate: "x",
				descriptionTemplate: "y",
				ogType: "product",
				robots: "all" as any,
			}),
		(err: any) => err.status >= 400 && err.status < 500,
	);
	const rules = await lib.getRenderingRules(tenant);
	assert.ok(rules.rules.length > 0);
});

test("entities, slugs, redirects, sitemap, robots, schema, local, CWV and links", async () => {
	const entity = await lib.registerEntity(tenant, {
		module: "catalog",
		entityType: "product",
		entityId: `fe-p-${suffix}`,
		pageType: "product",
		path: `/products/fe-widget-${suffix}`,
		title: "FE Widget",
		description: "Frontend widget",
		imageUrl: `https://${domain}/widget.jpg`,
		vars: { name: "FE Widget" },
		schemaFields: {
			name: "FE Widget",
			image: `https://${domain}/widget.jpg`,
			offers: { "@type": "Offer", price: "100000", priceCurrency: "VND" },
		},
		linksTo: ["/", `/guides/fe-widget-${suffix}`],
	});
	state.entity = entity;
	await lib.registerEntity(tenant, {
		module: "content",
		entityType: "article",
		entityId: `fe-a-${suffix}`,
		pageType: "article",
		path: `/guides/fe-widget-${suffix}`,
		title: "FE guide",
		description: "Guide",
		vars: { name: "FE guide" },
		linksTo: [entity.path],
	});
	await lib.registerEntity(tenant, {
		module: "platform-seo",
		entityType: "page",
		entityId: "home",
		pageType: "home",
		path: "/",
		title: "Home",
		description: "Home",
		linksTo: [entity.path],
	});
	const entities = await lib.listEntities(tenant, 1, 10, { q: "fe-widget" });
	assert.ok(entities.items.some((e) => e.id === entity.id));
	const metadata = await lib.resolveMetadata(tenant, {
		pageType: "product",
		path: entity.path,
		domain,
		entityType: "product",
		entityId: entity.entityId,
		vars: { name: "FE Widget" },
	});
	assert.equal(metadata.canonicalUrl, `https://${domain}${entity.path}`);
	assert.match(metadata.title, /FE Widget/);
	const rendering = await lib.evaluateRendering(tenant, {
		path: entity.path,
		userAgent: "Googlebot/2.1",
	});
	assert.equal(rendering.statusCode, 200);
	assert.equal(rendering.prerender, true);

	const slug = await lib.registerSlug(tenant, {
		path: `/fe-landing-${suffix}`,
		entityType: "page",
		entityId: `fe-landing-${suffix}`,
		module: "content",
	});
	assert.equal(slug.path, `/fe-landing-${suffix}`);
	await assert.rejects(
		() =>
			lib.registerSlug(tenant, {
				path: `/fe-landing-${suffix}`,
				entityType: "page",
				entityId: "other",
				module: "content",
			}),
		(err: any) => err.status === 409,
	);
	assert.equal((await lib.listSlugs(tenant, 1, 10, { q: "fe-landing" })).total, 1);
	const redirect = await lib.createRedirect(tenant, {
		fromPath: `/fe-old-${suffix}`,
		toPath: entity.path,
		statusCode: 301,
		module: "catalog",
	});
	assert.ok((await lib.listRedirects(tenant, 1, 10, { q: "fe-old" })).total >= 1);
	const decision = await lib.resolvePath(tenant, `/fe-old-${suffix}`);
	assert.equal(decision.action, "redirect");
	assert.equal(decision.location, entity.path);
	assert.equal((await lib.deleteRedirect(tenant, redirect.id)).deleted, true);
	await lib.createRedirect(tenant, {
		fromPath: `/fe-old-${suffix}`,
		toPath: entity.path,
		statusCode: 301,
		module: "catalog",
	});
	assert.equal((await lib.markSlugGone(tenant, slug.path)).status, "gone");
	assert.equal((await lib.listSlugs(tenant, 1, 10, { status: "gone" })).total, 1);

	const provider = await lib.registerSitemapProvider(tenant, {
		module: "catalog",
		type: "products",
		urls: [{ path: entity.path }],
	});
	assert.equal(provider.type, "products");
	assert.ok(
		(await lib.listSitemapProviders(tenant)).some((p) => p.type === "products"),
	);
	const sitemap = await lib.getSitemapIndex(tenant, domain);
	assert.match(sitemap.indexXml, new RegExp(domain.replaceAll(".", "\\.")));
	assert.ok(sitemap.files.some((f) => f.xml.includes(entity.path)));
	const robots = await lib.getRobots(tenant, domain);
	assert.match(robots.robots, /Disallow: \/private\//);
	assert.match(robots.robots, /Sitemap:/);

	assert.ok((await lib.listSchemaRegistry(tenant)).some((t) => t.entityType === "product"));
	const schema = await lib.registerSchemaTemplate(tenant, {
		entityType: `fe-custom-${suffix}`,
		schemaType: "Thing",
		requiredFields: ["name"],
	});
	assert.equal(schema.schemaType, "Thing");
	assert.equal(
		(
			await lib.validateJsonLd(tenant, {
				entityType: "product",
				jsonLd: {
					"@context": "https://schema.org",
					"@type": "Product",
					name: "FE Widget",
					image: `https://${domain}/widget.jpg`,
					offers: { "@type": "Offer", price: "100000" },
				},
			})
		).valid,
		true,
	);
	assert.equal(
		(
			await lib.validateJsonLd(tenant, {
				entityType: "product",
				jsonLd: { "@type": "Product" },
			})
		).valid,
		false,
	);
	const rendered = await lib.renderJsonLd(tenant, {
		entityType: "product",
		entityId: entity.entityId,
		domain,
	});
	assert.match(JSON.stringify(rendered), /FE Widget/);

	await assert.rejects(
		() => lib.getLocalBusiness(tenant),
		(err: any) => err.status === 404,
	);
	const local = await lib.updateLocalBusiness(tenant, {
		name: "FE Store",
		address: { street: "1 Main", locality: "HCMC", country: "VN" },
		openingHours: ["Mo-Su 08:00-22:00"],
		sameAs: [`https://${domain}`],
	});
	assert.equal(local.name, "FE Store");
	assert.equal((await lib.getLocalBusiness(tenant)).name, "FE Store");

	assert.ok((await lib.listCwvBudgets(tenant)).length > 0);
	assert.equal(
		(await lib.updateCwvBudget(tenant, "product", { lcpMs: 2000, inpMs: 200, cls: 0.1 }))
			.lcpMs,
		2000,
	);
	const measurement: any = await lib.recordCwvMeasurement(tenant, {
		pageType: "product",
		path: entity.path,
		lcpMs: 4000,
		inpMs: 100,
		cls: 0.05,
	});
	assert.equal(measurement.status, "breach");
	assert.ok((await lib.listCwvBreaches(tenant)).some((b) => b.path === entity.path));
	const graph = await lib.getLinkGraph(tenant);
	assert.ok(graph.nodes.some((n) => n.path === entity.path));
	assert.ok(Array.isArray(await lib.getLinkSuggestions(tenant, entity.path, 5)));
	await assert.rejects(
		() => lib.getLinkSuggestions(tenant, "/missing", 5),
		(err: any) => err.status === 404,
	);
});

test("indexation, Search Console, audit/gate and health client", async () => {
	assert.ok((await lib.registerIndexUrl(tenant, { path: state.entity.path, module: "catalog" })).registered >= 0);
	assert.ok(
		(
			await lib.registerIndexUrls(tenant, [
				{ path: `/guides/fe-widget-${suffix}`, module: "content" },
			])
		).registered >= 0,
	);
	const urls = await lib.listIndexUrls(tenant, 1, 10, { q: "fe-widget" });
	assert.ok(urls.items.some((u) => u.path === state.entity.path));
	const crawl: any = await lib.runIndexationCrawl(tenant);
	assert.ok(crawl && typeof crawl === "object");

	const status = await lib.getSearchConsoleStatus(tenant);
	assert.ok(status.domains.some((d) => d.domain === domain && d.verified));
	assert.match(status.note, /mock|provider|seam/i);
	const synced = await lib.syncSearchConsole(tenant, {
		domain,
		fromDate: "2026-12-01",
		toDate: "2026-12-10",
	});
	assert.ok(synced.synced > 0);
	const metrics = await lib.listSearchMetrics(tenant, domain);
	assert.ok(metrics.length > 0);
	assert.ok(metrics[0]!.date >= metrics.at(-1)!.date);
	await assert.rejects(
		() =>
			lib.syncSearchConsole(tenant, {
				domain,
				fromDate: "2026-12-10",
				toDate: "2026-12-01",
			}),
		(err: any) => err.status >= 400 && err.status < 500,
	);

	const audit = await lib.runSeoAudit(tenant);
	assert.equal(typeof audit.healthScore, "number");
	assert.ok((await lib.listSeoAudits(tenant, 1, 10)).items.some((a) => a.id === audit.id));
	assert.equal((await lib.getSeoAudit(tenant, audit.id)).id, audit.id);
	await assert.rejects(
		() => lib.getSeoAudit(tenant, randomUUID()),
		(err: any) => err.status === 404,
	);
	const gate = await lib.getSeoGate(tenant, `fe-rel-${suffix}`);
	assert.equal(gate.releaseId, `fe-rel-${suffix}`);
	assert.equal(typeof gate.passed, "boolean");

	const health = await lib.getSeoPageHealth(tenant, 10);
	assert.ok(health.pageCount > 0);
	const t0 = Date.now() - 86_400_000;
	const baseline: any = await lib.importSearchSnapshot(tenant, {
		source: "fe-export",
		capturedAt: t0,
		rows: [{ path: state.entity.path, query: "widget", position: 3, indexed: true }],
	});
	assert.equal(baseline.imported, 1);
	const dropped: any = await lib.importSearchSnapshot(tenant, {
		source: "fe-export",
		capturedAt: t0 + 1000,
		rows: [{ path: state.entity.path, query: "widget", position: 20, indexed: false }],
	});
	assert.ok(dropped.alerts.length > 0);
	assert.ok((await lib.listSearchSnapshots(tenant, 1, 10, { path: state.entity.path })).total >= 2);
	const alerts = await lib.listSearchHealthAlerts(tenant, 1, 10, { status: "open" });
	assert.ok(alerts.total > 0);
	const ack: any = await lib.acknowledgeSearchHealthAlert(
		tenant,
		String(alerts.items[0]!.id),
	);
	assert.equal(ack.status, "acknowledged");
	const provisioned: any = await lib.provisionSeoPage(tenant, {
		module: "content",
		entityType: "page",
		entityId: `fe-provisioned-${suffix}`,
		pageType: "page",
		path: `/fe-provisioned-${suffix}`,
		previousPath: `/fe-provisioned-old-${suffix}`,
		title: "FE provisioned",
		description: "Provisioned",
		domain,
	});
	assert.equal(provisioned.entity.path, `/fe-provisioned-${suffix}`);
	assert.equal(provisioned.redirect.fromPath, `/fe-provisioned-old-${suffix}`);
});

test("visibility client: sitelinks, searchbox, branches/GBP, regions, clusters, SERP", async () => {
	const readiness = await lib.getSitelinksReadiness(tenant);
	assert.equal(readiness.domain, domain);
	assert.equal(typeof readiness.score, "number");
	assert.ok((await lib.getSearchboxConfig(tenant)).searchPath);
	const config = await lib.updateSearchboxConfig(tenant, {
		searchPath: "/search",
		queryParam: "q",
		targetTemplate: "/search?q={search_term_string}",
		enabled: true,
	});
	assert.equal(config.enabled, true);
	await assert.rejects(
		() => lib.updateSearchboxConfig(tenant, { targetTemplate: "/search?q=missing" }),
		(err: any) => err.status >= 400 && err.status < 500,
	);
	assert.match(JSON.stringify(await lib.getSearchboxSchema(tenant)), /SearchAction/);
	const validation: any = await lib.validateSearchbox(tenant);
	assert.ok(Array.isArray(validation.checks));

	const branch = await lib.createBranch(tenant, {
		branchEntityId: `fe-branch-${suffix}`,
		name: "FE Branch",
		category: "Store",
		address: { street: "2 Main", locality: "HCMC", country: "VN" },
		geo: { latitude: 10.77, longitude: 106.7 },
		openingHours: ["Mo-Su 08:00-22:00"],
		sameAs: [`https://${domain}`],
		path: `/stores/fe-branch-${suffix}`,
		regionCode: `fe-hcm-${suffix}`,
		status: "active",
	});
	assert.ok((await lib.listBranches(tenant, 1, 10, { q: "FE Branch" })).items.some((b) => b.id === branch.id));
	assert.equal((await lib.getBranch(tenant, branch.id)).id, branch.id);
	await assert.rejects(
		() => lib.getBranch(tenant, "missing"),
		(err: any) => err.status === 404,
	);
	assert.match(JSON.stringify(await lib.getBranchSchema(tenant, branch.id)), /FE Branch|LocalBusiness/);
	const sync = await lib.syncBranchGbp(tenant, branch.id);
	assert.match(sync.provider, /mock/i);
	assert.equal((await lib.syncBranchGbp(tenant, branch.id)).id, sync.id);
	assert.equal((await lib.getBranchGbp(tenant, branch.id)).id, sync.id);
	assert.equal((await lib.getBranchGbpStatus(tenant, branch.id)).record.id, sync.id);
	assert.ok((await lib.markGbpReviewHandled(tenant, branch.id)).reviewResponseHandledAt);
	assert.equal((await lib.getGbpConsistency(tenant) as any).mockData, true);
	assert.equal((await lib.exportGbp(tenant) as any).mockData, true);

	const region = await lib.createRegion(tenant, {
		regionCode: `fe-hcm-${suffix}`,
		name: "HCMC",
		path: `/regions/fe-hcm-${suffix}`,
		locale: "vi",
		title: "FE HCMC",
		description: "Regional page",
		sections: ["Unique frontend regional content for stores and delivery."],
		branchIds: [branch.id],
		featuredPaths: [state.entity.path],
		status: "active",
	});
	assert.equal(region.regionCode, `fe-hcm-${suffix}`);
	assert.ok((await lib.listRegions(tenant)).some((r) => r.regionCode === region.regionCode));
	assert.equal((await lib.getRegion(tenant, region.regionCode)).regionCode, region.regionCode);
	await assert.rejects(
		() => lib.getRegion(tenant, "missing"),
		(err: any) => err.status === 404,
	);
	assert.equal(
		(await lib.selectRegion(tenant, { visitorId: `fe-visitor-${suffix}`, regionCode: region.regionCode }))
			.regionCode,
		region.regionCode,
	);
	assert.equal(
		(await lib.getRegionSelection(tenant, `fe-visitor-${suffix}`)).regionCode,
		region.regionCode,
	);

	const cluster = await lib.createCluster(tenant, {
		name: `FE widget cluster ${suffix}`,
		pillarPath: state.entity.path,
		members: [
			{ path: state.entity.path, role: "pillar", intent: "buy widget" },
			{ path: `/guides/fe-widget-${suffix}`, role: "satellite", intent: "widget guide" },
		],
	});
	assert.ok((await lib.listClusters(tenant)).some((c) => c.id === cluster.id));
	const evaluated = await lib.evaluateCluster(tenant, cluster.id);
	assert.equal(evaluated.cluster.id, cluster.id);
	assert.ok(Array.isArray(evaluated.conflicts));
	await assert.rejects(
		() =>
			lib.createCluster(tenant, {
				name: "Bad",
				pillarPath: "/",
				members: [{ path: "/", role: "supporting" as any, intent: "x" }],
			}),
		(err: any) => err.status >= 400 && err.status < 500,
	);

	const serpSync: any = await lib.syncSerp(tenant, {
		domain,
		fromDate: "2026-12-01",
		toDate: "2026-12-10",
	});
	assert.equal(serpSync.mockData, true);
	assert.ok(serpSync.records > 0);
	const serp = await lib.listSerpRecords(tenant, { domain }, 1, 50);
	assert.ok(serp.items.length > 0);
	assert.ok(serp.items[0]!.date >= serp.items.at(-1)!.date);
	const trends = await lib.getSerpTrends(tenant, domain);
	assert.equal(trends.mockData, true);
	const alerts = await lib.evaluateSerpAlerts(tenant, "2026-12-06");
	assert.equal(alerts.splitDate, "2026-12-06");
	assert.ok(Array.isArray(alerts.alerts));

	await assert.rejects(
		() => lib.getSeoSettings(api.newTenant()),
		(err: any) => err.status === 403,
	);
});
