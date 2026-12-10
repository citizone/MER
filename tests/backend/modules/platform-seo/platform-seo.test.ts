import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import { PlatformSeoService } from "../../../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";

let api: TestApi;
let tenant: string;
let otherTenant: string;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
const suffix = randomUUID().slice(0, 8);
const domain = `seo-${suffix}.example.com`;
const state: Record<string, any> = {};
let dnsRecords: string[][] = [["not-the-token"]];

const base = (org = tenant) => `/orgs/${org}/seo`;

async function req(
	method: string,
	path: string,
	options: {
		token?: string;
		body?: unknown;
		headers?: Record<string, string>;
		rawBody?: string;
	} = {},
) {
	const res = await api.request(method, path, options);
	assertEnvelope(res.body, `${method} ${path}`);
	return res;
}

function expectError(res: any, status: number, code?: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assert.equal(typeof res.body.error.code, "string");
	assert.equal(typeof res.body.error.message, "string");
	if (code) assert.equal(res.body.error.code, code);
}

function expectClientError(res: any) {
	assert.ok(
		res.status >= 400 && res.status < 500,
		`${res.status} ${JSON.stringify(res.body)}`,
	);
	assert.equal(typeof res.body.error.code, "string");
}

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	otherTenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(otherTenant, "owner");
	const service = api.get(PlatformSeoService) as any;
	service.options = {
		...service.options,
		dnsTxtResolver: async () => dnsRecords,
	};
});

after(async () => {
	await api.close();
});

test("route matrix: 77 routes, auth, tenant isolation, staff denial, owner never forbidden", async () => {
	const routes = await runRouteMatrix(api, "platform-seo", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 77);
});

test("settings/domain lifecycle, DNS verification and verified SEO outputs", async () => {
	expectError(
		await req("GET", `${base(otherTenant)}/settings`, { token: other.token }),
		404,
	);

	const configured = await req("PUT", `${base()}/settings`, {
		token: owner.token,
		headers: { "x-actor-id": other.accountId },
		body: {
			actorId: other.accountId,
			siteName: "MER SEO <script>alert(1)</script>",
			titleSeparator: "|",
			defaultLocale: "vi",
			locales: ["vi", "en"],
			gateThresholds: {
				minHealthScore: 1,
				maxCriticalFindings: 100,
				maxCwvBreaches: 100,
			},
			domains: [
				{
					domain,
					isPrimary: true,
					extraDisallow: ["/private/"],
				},
			],
		},
	});
	assert.equal(configured.status, 200, JSON.stringify(configured.body));
	assert.equal(configured.body.data.domains[0].domain, domain);
	assert.equal(configured.body.data.domains[0].verificationStatus, "pending");
	assert.ok(configured.body.data.domains[0].verificationToken);
	state.token = configured.body.data.domains[0].verificationToken;

	const settings = await req("GET", `${base()}/settings`, {
		token: owner.token,
	});
	assert.equal(settings.status, 200);
	assert.equal(settings.body.data.domains[0].verificationToken, undefined);
	assert.ok(!JSON.stringify(settings.body.data).includes(state.token));

	expectError(
		await req("POST", `${base()}/settings/domains`, {
			token: owner.token,
			body: { domain },
		}),
		409,
	);
	await req("PUT", `${base(otherTenant)}/settings`, {
		token: other.token,
		body: { siteName: "Other" },
	});
	expectError(
		await req("POST", `${base(otherTenant)}/settings/domains`, {
			token: other.token,
			body: { domain },
		}),
		409,
	);
	for (const body of [
		{ domain: "not a domain" },
		{ domain: `tenant-${suffix}.mercms.shop` },
		{ domain: null },
		{ domain: 42 },
		{},
	]) {
		expectClientError(
			await req("POST", `${base()}/settings/domains`, {
				token: owner.token,
				body,
			}),
		);
	}
	expectClientError(
		await req("PUT", `${base()}/settings`, {
			token: owner.token,
			body: {
				domains: [{ domain: `bad-${suffix}.example.com`, extraDisallow: ["/x\nDisallow: /"] }],
			},
		}),
	);
	expectClientError(
		await req("PUT", `${base()}/settings`, {
			token: owner.token,
			rawBody: "null",
		}),
	);

	// Unverified tenant domain cannot mint canonical/sitemap/robots/schema.
	for (const [method, path, body] of [
		["POST", `${base()}/metadata/resolve`, { pageType: "page", path: "/", domain }],
		["GET", `${base()}/sitemaps/index?domain=${domain}`, undefined],
		["GET", `${base()}/sitemaps/robots?domain=${domain}`, undefined],
	] as const) {
		expectError(
			await req(method, path, { token: owner.token, body }),
			403,
			"DOMAIN_NOT_VERIFIED",
		);
	}

	dnsRecords = [["wrong-token"]];
	expectClientError(
		await req("POST", `${base()}/settings/domains/${domain}/verify`, {
			token: owner.token,
			body: { presentedToken: state.token },
		}),
	);
	const reissued = await req(
		"POST",
		`${base()}/settings/domains/${domain}/verification-token`,
		{ token: owner.token, body: {} },
	);
	assert.equal(reissued.status, 201, JSON.stringify(reissued.body));
	assert.ok(reissued.body.data.verificationToken);
	assert.notEqual(reissued.body.data.verificationToken, state.token);
	state.token = reissued.body.data.verificationToken;
	dnsRecords = [[state.token]];
	const verified = await req(
		"POST",
		`${base()}/settings/domains/${domain}/verify`,
		{ token: owner.token, body: {} },
	);
	assert.equal(verified.status, 201, JSON.stringify(verified.body));
	assert.equal(verified.body.data.verificationStatus, "verified");
	assert.equal(verified.body.data.verificationToken, undefined);
});

test("metadata, rendering, entities, slugs and redirects", async () => {
	const templates = await req("GET", `${base()}/metadata/templates`, {
		token: owner.token,
	});
	assert.equal(templates.status, 200);
	assert.ok(Array.isArray(templates.body.data));
	assert.ok(templates.body.data.some((t: any) => t.pageType === "product"));

	const upserted = await req("PUT", `${base()}/metadata/templates/product`, {
		token: owner.token,
		body: {
			titleTemplate: "{{name}} | {{siteName}}",
			descriptionTemplate: "Buy {{name}}",
			ogType: "product",
			robots: "index,follow",
		},
	});
	assert.equal(upserted.status, 200, JSON.stringify(upserted.body));
	for (const [pageType, body] of [
		["unknown", { titleTemplate: "x", descriptionTemplate: "y" }],
		["product", { titleTemplate: "", descriptionTemplate: "y" }],
		["product", { titleTemplate: "x", descriptionTemplate: "y", robots: "all" }],
		["product", null],
	] as const) {
		expectClientError(
			await req("PUT", `${base()}/metadata/templates/${pageType}`, {
				token: owner.token,
				body: body ?? undefined,
				rawBody: body === null ? "null" : undefined,
			}),
		);
	}

	const entityBody = {
		module: "catalog",
		entityType: "product",
		entityId: `p-${suffix}`,
		pageType: "product",
		path: `/products/widget-${suffix}`,
		title: "Widget",
		description: "A useful widget",
		imageUrl: `https://${domain}/widget.jpg`,
		images: [{ url: `https://${domain}/widget.jpg`, alt: "Widget" }],
		vars: { name: "Widget" },
		schemaFields: {
			name: "Widget",
			image: `https://${domain}/widget.jpg`,
			offers: { "@type": "Offer", price: "100000", priceCurrency: "VND" },
		},
		localePaths: { en: `/en/products/widget-${suffix}` },
		linksTo: ["/", `/guides/widget-${suffix}`],
		indexable: true,
	};
	const entity = await req("POST", `${base()}/entities`, {
		token: owner.token,
		body: entityBody,
	});
	assert.equal(entity.status, 201, JSON.stringify(entity.body));
	state.entity = entity.body.data;

	const second = await req("POST", `${base()}/entities`, {
		token: owner.token,
		body: {
			module: "content",
			entityType: "article",
			entityId: `a-${suffix}`,
			pageType: "article",
			path: `/guides/widget-${suffix}`,
			title: "Widget guide",
			description: "Guide",
			vars: { name: "Widget guide" },
			linksTo: [entityBody.path],
		},
	});
	assert.equal(second.status, 201, JSON.stringify(second.body));
	const home = await req("POST", `${base()}/entities`, {
		token: owner.token,
		body: {
			module: "platform-seo",
			entityType: "page",
			entityId: "home",
			pageType: "home",
			path: "/",
			title: "Home",
			description: "Home page",
			linksTo: [entityBody.path],
		},
	});
	assert.equal(home.status, 201, JSON.stringify(home.body));

	const list = await req("GET", `${base()}/entities?page=1&pageSize=2&q=widget`, {
		token: owner.token,
	});
	assert.equal(list.status, 200);
	assert.equal(list.body.data.items.length, 2);
	assert.ok(list.body.data.total >= 2);
	assert.ok(
		list.body.data.items[0].updatedAt >= list.body.data.items[1].updatedAt,
	);
	const byModule = await req("GET", `${base()}/entities?module=catalog`, {
		token: owner.token,
	});
	assert.ok(byModule.body.data.items.every((e: any) => e.module === "catalog"));

	for (const body of [
		{},
		{ ...entityBody, path: "relative" },
		{ ...entityBody, entityId: "x", path: "/x", images: "no" },
		{ ...entityBody, entityId: "x", path: "/x", vars: [] },
		{ ...entityBody, entityId: "x", path: "/x", title: "x".repeat(501) },
		{ ...entityBody, entityId: "x", path: "/x", linksTo: ["/ok", 42] },
	]) {
		expectClientError(
			await req("POST", `${base()}/entities`, { token: owner.token, body }),
		);
	}

	const metadata = await req("POST", `${base()}/metadata/resolve`, {
		token: owner.token,
		body: {
			pageType: "product",
			path: entityBody.path,
			domain,
			locale: "en",
			entityType: "product",
			entityId: entityBody.entityId,
			vars: { name: "Widget" },
		},
	});
	assert.equal(metadata.status, 201, JSON.stringify(metadata.body));
	assert.equal(metadata.body.data.canonicalUrl, `https://${domain}${entityBody.path}`);
	assert.match(metadata.body.data.title, /Widget/);
	assert.ok(metadata.body.data.hreflang.some((h: any) => h.locale === "en"));
	expectClientError(
		await req("POST", `${base()}/metadata/resolve`, {
			token: owner.token,
			body: { pageType: "product", path: "/x", domain: "foreign.example.com" },
		}),
	);

	const rules = await req("GET", `${base()}/rendering/rules`, {
		token: owner.token,
	});
	assert.equal(rules.status, 200);
	assert.ok(rules.body.data.rules.length > 0);
	const bot = await req("POST", `${base()}/rendering/evaluate`, {
		token: owner.token,
		body: { path: entityBody.path, userAgent: "Googlebot/2.1" },
	});
	assert.equal(bot.body.data.statusCode, 200);
	assert.equal(bot.body.data.prerender, true);
	const browser = await req("POST", `${base()}/rendering/evaluate`, {
		token: owner.token,
		body: { path: entityBody.path, userAgent: "Mozilla/5.0" },
	});
	assert.equal(browser.body.data.prerender, false);

	const slug = await req("POST", `${base()}/slugs`, {
		token: owner.token,
		body: {
			slug: `landing-${suffix}`,
			entityType: "page",
			entityId: `landing-${suffix}`,
			module: "content",
		},
	});
	assert.equal(slug.status, 201, JSON.stringify(slug.body));
	expectError(
		await req("POST", `${base()}/slugs`, {
			token: owner.token,
			body: {
				slug: `landing-${suffix}`,
				entityType: "page",
				entityId: "other",
				module: "content",
			},
		}),
		409,
	);
	const slugs = await req("GET", `${base()}/slugs?q=landing-${suffix}`, {
		token: owner.token,
	});
	assert.equal(slugs.body.data.total, 1);

	const redirect = await req("POST", `${base()}/redirects`, {
		token: owner.token,
		body: {
			fromPath: `/old-widget-${suffix}`,
			toPath: entityBody.path,
			statusCode: 301,
			module: "catalog",
		},
	});
	assert.equal(redirect.status, 201, JSON.stringify(redirect.body));
	state.redirect = redirect.body.data;
	for (const body of [
		{ fromPath: entityBody.path, toPath: "/x", statusCode: 301 },
		{ fromPath: "/self", toPath: "/self", statusCode: 301 },
		{ fromPath: "/bad", toPath: "/x", statusCode: 302 },
		{ fromPath: "/bad path", toPath: "/x", statusCode: 301 },
		{ fromPath: `/old-widget-${suffix}`, toPath: "/", statusCode: 301 },
	]) {
		expectClientError(
			await req("POST", `${base()}/redirects`, { token: owner.token, body }),
		);
	}
	const resolved = await req(
		"GET",
		`${base()}/redirects/resolve?path=${encodeURIComponent(`/old-widget-${suffix}`)}`,
		{ token: owner.token },
	);
	assert.equal(resolved.body.data.action, "redirect");
	assert.equal(resolved.body.data.location, entityBody.path);
	const redirects = await req("GET", `${base()}/redirects?q=old-widget`, {
		token: owner.token,
	});
	assert.ok(redirects.body.data.total >= 1);

	const gone = await req("POST", `${base()}/slugs/gone`, {
		token: owner.token,
		body: { path: `/landing-${suffix}` },
	});
	assert.equal(gone.body.data.status, "gone");
	const goneDecision = await req(
		"GET",
		`${base()}/redirects/resolve?path=${encodeURIComponent(`/landing-${suffix}`)}`,
		{ token: owner.token },
	);
	assert.equal(goneDecision.body.data.statusCode, 410);
	const missingDecision = await req(
		"GET",
		`${base()}/redirects/resolve?path=${encodeURIComponent(`/missing-${suffix}`)}`,
		{ token: owner.token },
	);
	assert.equal(missingDecision.body.data.statusCode, 404);

	const deleted = await req("DELETE", `${base()}/redirects/${state.redirect.id}`, {
		token: owner.token,
		body: {},
	});
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
	expectError(
		await req("DELETE", `${base()}/redirects/${state.redirect.id}`, {
			token: owner.token,
			body: {},
		}),
		404,
	);
	// Restore for sitemap/rendering/audit coverage.
	await req("POST", `${base()}/redirects`, {
		token: owner.token,
		body: {
			fromPath: `/old-widget-${suffix}`,
			toPath: entityBody.path,
			statusCode: 301,
			module: "catalog",
		},
	});
});

test("sitemap, robots, schema, local business, CWV and links", async () => {
	const provider = await req("POST", `${base()}/sitemaps/providers`, {
		token: owner.token,
		body: {
			module: "catalog",
			type: "products",
			urls: [
				{ path: state.entity.path, lastmod: Date.now() },
				{ path: `/guides/widget-${suffix}` },
			],
		},
	});
	assert.equal(provider.status, 201, JSON.stringify(provider.body));
	const providers = await req("GET", `${base()}/sitemaps/providers`, {
		token: owner.token,
	});
	assert.ok(providers.body.data.providers.some((p: any) => p.type === "products"));
	assert.ok(providers.body.data.totalUrls >= 2);
	for (const body of [
		{ module: "x", type: "x", urls: "no" },
		{ module: "x", type: "x", urls: [null] },
		{ module: "x", type: "x", urls: [{ path: "relative" }] },
	]) {
		expectClientError(
			await req("POST", `${base()}/sitemaps/providers`, {
				token: owner.token,
				body,
			}),
		);
	}

	const sitemap = await req("GET", `${base()}/sitemaps/index?domain=${domain}`, {
		token: owner.token,
	});
	assert.equal(sitemap.status, 200, JSON.stringify(sitemap.body));
	assert.match(sitemap.body.data.indexXml, new RegExp(domain.replaceAll(".", "\\.")));
	assert.ok(
		sitemap.body.data.files.some((f: any) => f.xml.includes(state.entity.path)),
	);
	const robots = await req("GET", `${base()}/sitemaps/robots?domain=${domain}`, {
		token: owner.token,
	});
	assert.equal(robots.body.data.contentType, "text/plain");
	assert.match(robots.body.data.body, /Disallow: \/private\//);
	assert.match(robots.body.data.body, new RegExp(`Sitemap: https://${domain.replaceAll(".", "\\.")}`));

	const registry = await req("GET", `${base()}/schema/registry`, {
		token: owner.token,
	});
	assert.ok(Array.isArray(registry.body.data));
	const schema = await req("POST", `${base()}/schema/registry`, {
		token: owner.token,
		body: {
			entityType: `custom-${suffix}`,
			schemaType: "Thing",
			requiredFields: ["name"],
		},
	});
	assert.equal(schema.status, 201, JSON.stringify(schema.body));
	const valid = await req("POST", `${base()}/schema/validate`, {
		token: owner.token,
		body: {
			entityType: "product",
			jsonLd: {
				"@context": "https://schema.org",
				"@type": "Product",
				name: "Widget",
				image: `https://${domain}/widget.jpg`,
				offers: { "@type": "Offer", price: "100000" },
			},
		},
	});
	assert.equal(valid.body.data.valid, true, JSON.stringify(valid.body));
	const invalid = await req("POST", `${base()}/schema/validate`, {
		token: owner.token,
		body: { entityType: "product", jsonLd: { "@type": "Product" } },
	});
	assert.equal(invalid.body.data.valid, false);
	const rendered = await req("POST", `${base()}/schema/render`, {
		token: owner.token,
		body: { entityType: "product", entityId: state.entity.entityId, domain },
	});
	assert.equal(rendered.status, 201, JSON.stringify(rendered.body));
	assert.match(JSON.stringify(rendered.body.data), /Widget/);
	expectClientError(
		await req("POST", `${base()}/schema/render`, {
			token: owner.token,
			body: { entityType: "product", entityId: "missing", domain },
		}),
	);

	expectError(
		await req("GET", `${base(otherTenant)}/local/business`, { token: other.token }),
		404,
	);
	const local = await req("PUT", `${base()}/local/business`, {
		token: owner.token,
		body: {
			name: "MER Store",
			address: {
				street: "1 Main Street",
				locality: "Ho Chi Minh City",
				country: "VN",
			},
			geo: { latitude: 10.7769, longitude: 106.7009 },
			phone: "+84 900 000 000",
			openingHours: ["Mo-Su 08:00-22:00"],
			sameAs: [`https://${domain}`],
		},
	});
	assert.equal(local.status, 200, JSON.stringify(local.body));
	assert.equal(
		(await req("GET", `${base()}/local/business`, { token: owner.token })).body
			.data.name,
		"MER Store",
	);
	for (const body of [
		{ name: "x", address: null },
		{
			name: "x",
			address: { street: "s", locality: "l", country: "VN" },
			geo: { latitude: Number.NaN, longitude: 1 },
		},
		{
			name: "x",
			address: { street: "s", locality: "l", country: "VN" },
			openingHours: "always",
		},
	]) {
		expectClientError(
			await req("PUT", `${base()}/local/business`, { token: owner.token, body }),
		);
	}

	const budgets = await req("GET", `${base()}/cwv/budgets`, {
		token: owner.token,
	});
	assert.ok(Array.isArray(budgets.body.data));
	const budget = await req("PUT", `${base()}/cwv/budgets/product`, {
		token: owner.token,
		body: { lcpMs: 2000, inpMs: 200, cls: 0.1 },
	});
	assert.equal(budget.status, 200, JSON.stringify(budget.body));
	const measurement = await req("POST", `${base()}/cwv/measurements`, {
		token: owner.token,
		body: {
			pageType: "product",
			path: state.entity.path,
			lcpMs: 4000,
			inpMs: 100,
			cls: 0.05,
			measuredAt: Date.now(),
		},
	});
	assert.equal(measurement.status, 201, JSON.stringify(measurement.body));
	assert.equal(measurement.body.data.status, "breach");
	assert.ok(measurement.body.data.breaches.length > 0);
	const breaches = await req("GET", `${base()}/cwv/breaches`, {
		token: owner.token,
	});
	assert.ok(breaches.body.data.breaches.some((b: any) => b.path === state.entity.path));
	for (const body of [
		{ pageType: "product", path: "/x", lcpMs: -1, inpMs: 1, cls: 0 },
		{ pageType: "product", path: "/x", lcpMs: 1, inpMs: 1, cls: 0, measuredAt: -1 },
		{ pageType: "unknown", path: "/x", lcpMs: 1, inpMs: 1, cls: 0 },
	]) {
		expectClientError(
			await req("POST", `${base()}/cwv/measurements`, {
				token: owner.token,
				body,
			}),
		);
	}

	const graph = await req("GET", `${base()}/links/graph`, { token: owner.token });
	assert.ok(graph.body.data.nodes.some((n: any) => n.path === state.entity.path));
	const suggestions = await req(
		"GET",
		`${base()}/links/suggestions?targetPath=${encodeURIComponent(state.entity.path)}&limit=5`,
		{ token: owner.token },
	);
	assert.equal(suggestions.body.data.targetPath, state.entity.path);
	assert.ok(Array.isArray(suggestions.body.data.suggestions));
	expectClientError(
		await req(
			"GET",
			`${base()}/links/suggestions?targetPath=${encodeURIComponent("/missing")}&limit=5`,
			{ token: owner.token },
		),
	);
	expectClientError(
		await req(
			"GET",
			`${base()}/links/suggestions?targetPath=${encodeURIComponent(state.entity.path)}&limit=abc`,
			{ token: owner.token },
		),
	);
});

test("indexation, Search Console seam, audit and gate", async () => {
	const registered = await req("POST", `${base()}/indexation/urls`, {
		token: owner.token,
		body: {
			urls: [
				{ path: state.entity.path, module: "catalog" },
				{ path: state.entity.path, module: "catalog" },
				{ path: `/guides/widget-${suffix}`, module: "content" },
			],
		},
	});
	assert.equal(registered.status, 201, JSON.stringify(registered.body));
	assert.ok(registered.body.data.registered >= 1);
	const again = await req("POST", `${base()}/indexation/urls`, {
		token: owner.token,
		body: { urls: [{ path: state.entity.path, module: "catalog" }] },
	});
	assert.equal(again.status, 201);
	const urls = await req("GET", `${base()}/indexation/urls?q=widget&pageSize=10`, {
		token: owner.token,
	});
	assert.ok(urls.body.data.items.some((u: any) => u.path === state.entity.path));
	expectClientError(
		await req("GET", `${base()}/indexation/urls?status=bogus`, {
			token: owner.token,
		}),
	);
	for (const body of [{ urls: "no" }, { urls: [null] }, { urls: [{ path: "x" }] }]) {
		expectClientError(
			await req("POST", `${base()}/indexation/urls`, {
				token: owner.token,
				body,
			}),
		);
	}
	const crawl = await req("POST", `${base()}/indexation/crawl`, {
		token: owner.token,
		body: {},
	});
	assert.equal(crawl.status, 201, JSON.stringify(crawl.body));

	const status = await req("GET", `${base()}/search-console/status`, {
		token: owner.token,
	});
	assert.equal(status.status, 200);
	assert.ok(status.body.data.domains.some((d: any) => d.domain === domain && d.verified));
	assert.match(String(status.body.data.note), /mock|provider|seam/i);
	for (const body of [
		{ domain, fromDate: "2026-12-10", toDate: "2026-12-01" },
		{ domain, fromDate: "not-a-date", toDate: "2026-12-10" },
		{ domain: "missing.example.com", fromDate: "2026-12-01", toDate: "2026-12-10" },
	]) {
		expectClientError(
			await req("POST", `${base()}/search-console/sync`, {
				token: owner.token,
				body,
			}),
		);
	}
	const synced = await req("POST", `${base()}/search-console/sync`, {
		token: owner.token,
		body: { domain, fromDate: "2026-12-01", toDate: "2026-12-10" },
	});
	assert.equal(synced.status, 201, JSON.stringify(synced.body));
	assert.ok(synced.body.data.synced > 0);
	const metrics = await req(
		"GET",
		`${base()}/search-console/metrics?domain=${domain}&pageSize=50`,
		{ token: owner.token },
	);
	assert.ok(metrics.body.data.items.length > 0);
	assert.ok(metrics.body.data.items[0].date >= metrics.body.data.items.at(-1).date);

	const audit = await req("POST", `${base()}/audits/run`, {
		token: owner.token,
		body: {},
	});
	assert.equal(audit.status, 201, JSON.stringify(audit.body));
	assert.equal(typeof audit.body.data.healthScore, "number");
	assert.ok(Array.isArray(audit.body.data.findings));
	const audits = await req("GET", `${base()}/audits?q=${audit.body.data.id}`, {
		token: owner.token,
	});
	assert.equal(audits.body.data.total, 1);
	const gotAudit = await req("GET", `${base()}/audits/${audit.body.data.id}`, {
		token: owner.token,
	});
	assert.equal(gotAudit.body.data.id, audit.body.data.id);
	expectError(
		await req("GET", `${base()}/audits/${randomUUID()}`, { token: owner.token }),
		404,
	);
	const gate = await req("GET", `${base()}/gate?releaseId=rel-${suffix}`, {
		token: owner.token,
	});
	assert.equal(gate.status, 200);
	assert.equal(gate.body.data.releaseId, `rel-${suffix}`);
	assert.equal(typeof gate.body.data.passed, "boolean");
	assert.ok(Array.isArray(gate.body.data.reasons));
});

test("health snapshots, alerts, page health and provisioning", async () => {
	const health = await req("GET", `${base()}/health/pages?fixLimit=10`, {
		token: owner.token,
	});
	assert.equal(health.status, 200, JSON.stringify(health.body));
	assert.ok(health.body.data.pageCount > 0);
	assert.ok(Array.isArray(health.body.data.fixQueue));
	expectClientError(
		await req("GET", `${base()}/health/pages?fixLimit=abc`, {
			token: owner.token,
		}),
	);

	const t0 = Date.now() - 86_400_000;
	const baseline = await req("POST", `${base()}/health/snapshots/import`, {
		token: owner.token,
		body: {
			source: "manual-export",
			capturedAt: t0,
			rows: [
				{ path: state.entity.path, query: "widget", position: 3, indexed: true, impressions: 100, clicks: 10 },
				{ path: state.entity.path, query: "widget", position: 3, indexed: true, impressions: 100, clicks: 10 },
			],
		},
	});
	assert.equal(baseline.status, 201, JSON.stringify(baseline.body));
	assert.equal(baseline.body.data.imported, 1);
	const dropped = await req("POST", `${base()}/health/snapshots/import`, {
		token: owner.token,
		body: {
			source: "manual-export",
			capturedAt: t0 + 1000,
			rankDropThreshold: 5,
			rows: [
				{ path: state.entity.path, query: "widget", position: 20, indexed: false, impressions: 10, clicks: 0 },
			],
		},
	});
	assert.equal(dropped.status, 201, JSON.stringify(dropped.body));
	assert.ok(dropped.body.data.alerts.length > 0);
	const snapshots = await req(
		"GET",
		`${base()}/health/snapshots?path=${encodeURIComponent(state.entity.path)}`,
		{ token: owner.token },
	);
	assert.ok(snapshots.body.data.total >= 2);
	assert.ok(snapshots.body.data.items[0].capturedAt >= snapshots.body.data.items[1].capturedAt);
	const alerts = await req("GET", `${base()}/health/alerts?status=open`, {
		token: owner.token,
	});
	assert.ok(alerts.body.data.total > 0);
	const alertId = alerts.body.data.items[0].id;
	const ack = await req("POST", `${base()}/health/alerts/${alertId}/acknowledge`, {
		token: owner.token,
		body: {},
	});
	assert.equal(ack.body.data.status, "acknowledged");
	const ackAgain = await req(
		"POST",
		`${base()}/health/alerts/${alertId}/acknowledge`,
		{ token: owner.token, body: {} },
	);
	assert.equal(ackAgain.body.data.status, "acknowledged");
	expectClientError(
		await req("GET", `${base()}/health/alerts?status=bogus`, {
			token: owner.token,
		}),
	);
	for (const body of [
		{ source: "x", rows: "no" },
		{ source: "x", rows: [null] },
		{ source: "x", rows: [{ path: "/x", indexed: "yes" }] },
		{ source: "x".repeat(101), rows: [{ path: "/x", indexed: true }] },
	]) {
		expectClientError(
			await req("POST", `${base()}/health/snapshots/import`, {
				token: owner.token,
				body,
			}),
		);
	}

	const provisioned = await req("POST", `${base()}/pages/provision`, {
		token: owner.token,
		body: {
			module: "content",
			entityType: "page",
			entityId: `provisioned-${suffix}`,
			pageType: "page",
			path: `/provisioned-${suffix}`,
			previousPath: `/provisioned-old-${suffix}`,
			title: "Provisioned page",
			description: "Provisioned description",
			domain,
			sitemapType: "pages",
		},
	});
	assert.equal(provisioned.status, 201, JSON.stringify(provisioned.body));
	assert.equal(provisioned.body.data.entity.path, `/provisioned-${suffix}`);
	assert.equal(provisioned.body.data.redirect.fromPath, `/provisioned-old-${suffix}`);
	assert.equal(provisioned.body.data.sitemap.included, true);
	assert.ok(provisioned.body.data.structuredData.jsonLd);
	assert.ok(provisioned.body.data.health);
	expectClientError(
		await req("POST", `${base()}/pages/provision`, {
			token: owner.token,
			body: {
				module: "content",
				entityType: "page",
				entityId: `bad-${suffix}`,
				pageType: "page",
				path: `/bad-${suffix}`,
				previousPath: `/old-widget-${suffix}`,
			},
		}),
	);
	expectClientError(
		await req("POST", `${base()}/pages/provision`, {
			token: owner.token,
			rawBody: "null",
		}),
	);
});

test("visibility: sitelinks, searchbox, branches/GBP, regions, clusters and SERP seam", async () => {
	const readiness = await req("GET", `${base()}/sitelinks/readiness`, {
		token: owner.token,
	});
	assert.equal(readiness.status, 200, JSON.stringify(readiness.body));
	assert.equal(readiness.body.data.domain, domain);
	assert.equal(typeof readiness.body.data.score, "number");

	const config = await req("GET", `${base()}/searchbox/config`, {
		token: owner.token,
	});
	assert.equal(config.status, 200);
	const updatedConfig = await req("PUT", `${base()}/searchbox/config`, {
		token: owner.token,
		body: {
			searchPath: "/search",
			queryParam: "q",
			targetTemplate: "/search?q={search_term_string}",
			enabled: true,
		},
	});
	assert.equal(updatedConfig.status, 200, JSON.stringify(updatedConfig.body));
	for (const body of [
		{ enabled: "yes" },
		{ queryParam: "bad param", targetTemplate: "/search?bad param={search_term_string}" },
		{ targetTemplate: "/search?q=missing" },
	]) {
		expectClientError(
			await req("PUT", `${base()}/searchbox/config`, {
				token: owner.token,
				body,
			}),
		);
	}
	const searchboxSchema = await req("GET", `${base()}/searchbox/schema`, {
		token: owner.token,
	});
	assert.equal(searchboxSchema.status, 200, JSON.stringify(searchboxSchema.body));
	assert.match(JSON.stringify(searchboxSchema.body.data), /SearchAction/);
	const searchboxValidation = await req("POST", `${base()}/searchbox/validate`, {
		token: owner.token,
		body: {},
	});
	assert.equal(searchboxValidation.status, 201, JSON.stringify(searchboxValidation.body));
	assert.ok(Array.isArray(searchboxValidation.body.data.checks));

	const branchBody = {
		branchEntityId: `branch-${suffix}`,
		name: "MER Branch",
		category: "Store",
		address: {
			street: "2 Main Street",
			locality: "Ho Chi Minh City",
			country: "VN",
		},
		geo: { latitude: 10.77, longitude: 106.7 },
		phone: "+84 900 000 001",
		openingHours: ["Mo-Su 08:00-22:00"],
		sameAs: [`https://${domain}`],
		path: `/stores/branch-${suffix}`,
		regionCode: `hcm-${suffix}`,
		status: "active",
	};
	const branch = await req("POST", `${base()}/branches`, {
		token: owner.token,
		body: branchBody,
	});
	assert.equal(branch.status, 201, JSON.stringify(branch.body));
	state.branch = branch.body.data;
	const branches = await req("GET", `${base()}/branches?q=MER%20Branch`, {
		token: owner.token,
	});
	assert.ok(branches.body.data.items.some((b: any) => b.id === state.branch.id));
	assert.equal(
		(await req("GET", `${base()}/branches/${state.branch.id}`, { token: owner.token }))
			.body.data.id,
		state.branch.id,
	);
	expectError(
		await req("GET", `${base()}/branches/missing`, { token: owner.token }),
		404,
	);
	for (const body of [
		{ ...branchBody, branchEntityId: "bad1", address: null },
		{ ...branchBody, branchEntityId: "bad2", geo: { latitude: 999, longitude: 1 } },
		{ ...branchBody, branchEntityId: "bad3", openingHours: "always" },
		{ ...branchBody, branchEntityId: "bad4", status: "open" },
	]) {
		expectClientError(
			await req("POST", `${base()}/branches`, { token: owner.token, body }),
		);
	}
	const branchSchema = await req(
		"GET",
		`${base()}/branches/${state.branch.id}/schema`,
		{ token: owner.token },
	);
	assert.equal(branchSchema.status, 200, JSON.stringify(branchSchema.body));
	assert.match(JSON.stringify(branchSchema.body.data), /LocalBusiness|MER Branch/);

	const gbpSync = await req(
		"POST",
		`${base()}/branches/${state.branch.id}/gbp/sync`,
		{ token: owner.token, body: {} },
	);
	assert.equal(gbpSync.status, 201, JSON.stringify(gbpSync.body));
	assert.match(String(gbpSync.body.data.provider), /mock/i);
	const gbpSyncAgain = await req(
		"POST",
		`${base()}/branches/${state.branch.id}/gbp/sync`,
		{ token: owner.token, body: {} },
	);
	assert.equal(gbpSyncAgain.body.data.id, gbpSync.body.data.id);
	const gbp = await req("GET", `${base()}/branches/${state.branch.id}/gbp`, {
		token: owner.token,
	});
	assert.equal(gbp.body.data.record.id, gbpSync.body.data.id);
	assert.equal(gbp.body.data.drifted, false);
	const review = await req(
		"POST",
		`${base()}/branches/${state.branch.id}/gbp/review-response`,
		{ token: owner.token, body: {} },
	);
	assert.ok(review.body.data.reviewResponseHandledAt);
	const consistency = await req("GET", `${base()}/gbp/consistency`, {
		token: owner.token,
	});
	assert.equal(consistency.body.data.mockData, true);
	const exported = await req("GET", `${base()}/gbp/export`, {
		token: owner.token,
	});
	assert.equal(exported.body.data.mockData, true);
	assert.ok(exported.body.data.locations.length > 0);

	const region = await req("POST", `${base()}/regions`, {
		token: owner.token,
		body: {
			regionCode: `hcm-${suffix}`,
			name: "Ho Chi Minh City",
			path: `/regions/hcm-${suffix}`,
			locale: "vi",
			title: "MER in Ho Chi Minh City",
			description: "Regional landing page",
			sections: ["Unique regional content about delivery, stores and support in the city."],
			branchIds: [state.branch.id],
			featuredPaths: [state.entity.path],
			status: "active",
		},
	});
	assert.equal(region.status, 201, JSON.stringify(region.body));
	assert.equal(region.body.data.page.regionCode, `hcm-${suffix}`);
	const regions = await req("GET", `${base()}/regions`, { token: owner.token });
	assert.ok(regions.body.data.some((r: any) => r.page.regionCode === `hcm-${suffix}`));
	const gotRegion = await req("GET", `${base()}/regions/hcm-${suffix}`, {
		token: owner.token,
	});
	assert.equal(gotRegion.body.data.page.regionCode, `hcm-${suffix}`);
	assert.ok(Array.isArray(gotRegion.body.data.branches));
	for (const body of [
		{ regionCode: "bad", name: "x", path: "/x", title: "x", description: "x", sections: "no" },
		{ regionCode: "bad", name: "x", path: "/x", title: "x", description: "x", branchIds: ["missing"] },
		{ regionCode: "bad", name: "x", path: "/x", title: "x", description: "x", status: "published" },
		{ regionCode: "bad", name: "x", path: "/x", title: "x", description: "x", locale: "english" },
	]) {
		expectClientError(
			await req("POST", `${base()}/regions`, { token: owner.token, body }),
		);
	}
	const selection = await req("POST", `${base()}/regions/selection`, {
		token: owner.token,
		body: { visitorId: `visitor-${suffix}`, regionCode: `hcm-${suffix}` },
	});
	assert.equal(selection.status, 201, JSON.stringify(selection.body));
	assert.equal(
		(
			await req("GET", `${base()}/regions/selection/visitor-${suffix}`, {
				token: owner.token,
			})
		).body.data.regionCode,
		`hcm-${suffix}`,
	);

	const cluster = await req("POST", `${base()}/clusters`, {
		token: owner.token,
		body: {
			name: `Widget cluster ${suffix}`,
			pillarPath: state.entity.path,
			members: [
				{ path: state.entity.path, role: "pillar", intent: "buy widget" },
				{ path: `/guides/widget-${suffix}`, role: "satellite", intent: "widget guide" },
			],
		},
	});
	assert.equal(cluster.status, 201, JSON.stringify(cluster.body));
	const clusters = await req("GET", `${base()}/clusters`, { token: owner.token });
	assert.ok(clusters.body.data.some((c: any) => c.id === cluster.body.data.id));
	const evaluated = await req(
		"GET",
		`${base()}/clusters/${cluster.body.data.id}/evaluate`,
		{ token: owner.token },
	);
	assert.equal(evaluated.body.data.cluster.id, cluster.body.data.id);
	assert.ok(Array.isArray(evaluated.body.data.conflicts));
	assert.ok(Array.isArray(evaluated.body.data.suggestions));
	for (const body of [
		{ name: "!!!", pillarPath: "/", members: [{ path: "/", role: "pillar", intent: "x" }] },
		{ name: "Bad", pillarPath: "/", members: [null] },
		{ name: "Bad", pillarPath: "/", members: [{ path: "/", role: "supporting", intent: "x" }] },
		{ name: "Bad", pillarPath: "/", members: [] },
	]) {
		expectClientError(
			await req("POST", `${base()}/clusters`, { token: owner.token, body }),
		);
	}

	for (const body of [
		{ domain, fromDate: "2026-12-10", toDate: "2026-12-01" },
		{ domain, fromDate: "bad", toDate: "2026-12-10" },
	]) {
		expectClientError(
			await req("POST", `${base()}/search-console/serp/sync`, {
				token: owner.token,
				body,
			}),
		);
	}
	const serpSync = await req("POST", `${base()}/search-console/serp/sync`, {
		token: owner.token,
		body: { domain, fromDate: "2026-12-01", toDate: "2026-12-10" },
	});
	assert.equal(serpSync.status, 201, JSON.stringify(serpSync.body));
	assert.equal(serpSync.body.data.mockData, true);
	assert.ok(serpSync.body.data.records > 0);
	const serp = await req(
		"GET",
		`${base()}/search-console/serp?domain=${domain}&pageSize=50`,
		{ token: owner.token },
	);
	assert.equal(serp.body.data.mockData, true);
	assert.ok(serp.body.data.items.length > 0);
	assert.ok(serp.body.data.items[0].date >= serp.body.data.items.at(-1).date);
	const trends = await req(
		"GET",
		`${base()}/search-console/serp/trends?domain=${domain}`,
		{ token: owner.token },
	);
	assert.equal(trends.body.data.mockData, true);
	assert.ok(Array.isArray(trends.body.data.series));
	const serpAlerts = await req(
		"POST",
		`${base()}/search-console/serp/alerts/evaluate`,
		{ token: owner.token, body: { splitDate: "2026-12-06" } },
	);
	assert.equal(serpAlerts.status, 201, JSON.stringify(serpAlerts.body));
	assert.equal(serpAlerts.body.data.splitDate, "2026-12-06");
	assert.ok(Array.isArray(serpAlerts.body.data.alerts));
	expectClientError(
		await req("POST", `${base()}/search-console/serp/alerts/evaluate`, {
			token: owner.token,
			body: { splitDate: "bad" },
		}),
	);

	// Tenant isolation beyond the matrix: other tenant sees none of this data.
	const otherEntities = await req("GET", `${base(otherTenant)}/entities`, {
		token: other.token,
	});
	assert.equal(otherEntities.body.data.total, 0);
	const otherBranches = await req("GET", `${base(otherTenant)}/branches`, {
		token: other.token,
	});
	assert.equal(otherBranches.body.data.total, 0);
	expectError(
		await req("GET", `${base()}/settings`, { token: other.token }),
		403,
	);
	expectError(
		await req("GET", `${base()}/entities`, { token: staff.token }),
		403,
	);
});
