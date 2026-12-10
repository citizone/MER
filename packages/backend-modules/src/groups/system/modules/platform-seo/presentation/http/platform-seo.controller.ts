import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { PlatformSeoService } from "../../application/platform-seo.service";
import { RequirePlatformSeoPermission } from "./permission";

interface ActorBody {
  actorId?: string;
}

/**
 * HTTP surface for the platform SEO foundation (ARCH-03): tenant /
 * domain settings, the shared metadata framework, rendering rules,
 * the slug + redirect registry, the aggregated sitemap index and
 * robots.txt, the JSON-LD registry, local SEO, Core Web Vitals
 * budgets, internal linking, crawl/indexation monitoring, Search
 * Console sync and the site-wide audit + SEO gate. Reads need
 * platform-seo.read; writes need platform-seo.manage.
 */
@Controller("orgs/:orgId/seo")
export class PlatformSeoController {
  constructor(@Inject(PlatformSeoService) private readonly seo: PlatformSeoService) {}

  // Settings (PSEO-01)
  @Get("settings")
  @RequirePlatformSeoPermission("platform-seo.read")
  getSettings(@Param("orgId") orgId: string) {
    return { data: this.seo.getSettings(orgId) };
  }

  @Put("settings")
  @RequirePlatformSeoPermission("platform-seo.manage")
  updateSettings(
    @Param("orgId") orgId: string,
    @Body() body: ActorBody & Record<string, unknown>,
  ) {
    return { data: this.seo.updateSettings(
      body?.actorId,
      orgId,
      (body ?? {}) as Parameters<PlatformSeoService["updateSettings"]>[2],
    ) };
  }

  @Post("settings/domains")
  @RequirePlatformSeoPermission("platform-seo.manage")
  addDomain(
    @Param("orgId") orgId: string,
    @Body() body: ActorBody & { domain: string; primary?: boolean },
  ) {
    return { data: this.seo.addDomain(body?.actorId, orgId, body ?? ({} as { domain: string })) };
  }

  // Ownership is proven by the DNS TXT record itself; the caller
  // presents no token. Body may be empty (actorId only).
  @Post("settings/domains/:domain/verify")
  @RequirePlatformSeoPermission("platform-seo.manage")
  async verifyDomain(
    @Param("orgId") orgId: string,
    @Param("domain") domain: string,
    @Body() body?: ActorBody,
  ) {
    return { data: await this.seo.verifyDomain(body?.actorId, orgId, domain) };
  }

  @Post("settings/domains/:domain/verification-token")
  @RequirePlatformSeoPermission("platform-seo.manage")
  reissueDomainVerificationToken(
    @Param("orgId") orgId: string,
    @Param("domain") domain: string,
    @Body() body?: ActorBody,
  ) {
    return { data: this.seo.reissueDomainVerificationToken(
      body?.actorId,
      orgId,
      domain,
    ) };
  }

  // Metadata framework (PSEO-02)
  @Get("metadata/templates")
  @RequirePlatformSeoPermission("platform-seo.read")
  listTemplates(@Param("orgId") orgId: string) {
    return { data: this.seo.listTemplates(orgId) };
  }

  @Put("metadata/templates/:pageType")
  @RequirePlatformSeoPermission("platform-seo.manage")
  upsertTemplate(
    @Param("orgId") orgId: string,
    @Param("pageType") pageType: string,
    @Body()
    body: ActorBody & {
      titleTemplate: string;
      descriptionTemplate: string;
      ogType?: string;
      robots?: "index,follow" | "noindex,follow" | "noindex,nofollow";
    },
  ) {
    return { data: this.seo.upsertTemplate(body?.actorId, orgId, pageType, body ?? ({} as { titleTemplate: string; descriptionTemplate: string })) };
  }

  @Post("metadata/resolve")
  @RequirePlatformSeoPermission("platform-seo.read")
  resolveMetadata(
    @Param("orgId") orgId: string,
    @Body()
    body: {
      pageType: string;
      path: string;
      domain?: string;
      locale?: string;
      entityType?: string;
      entityId?: string;
      vars?: Record<string, string>;
    },
  ) {
    return { data: this.seo.resolveMetadataFor(orgId, body ?? ({} as { pageType: string; path: string })) };
  }

  // Rendering + HTTP status (PSEO-03)
  @Get("rendering/rules")
  @RequirePlatformSeoPermission("platform-seo.read")
  renderingRules(@Param("orgId") orgId: string) {
    return { data: this.seo.renderingRules(orgId) };
  }

  @Post("rendering/evaluate")
  @RequirePlatformSeoPermission("platform-seo.read")
  evaluateRendering(
    @Param("orgId") orgId: string,
    @Body() body: { path: string; userAgent?: string },
  ) {
    return { data: this.seo.evaluateRendering(orgId, body ?? ({} as { path: string })) };
  }

  // Entity projections (NC02 feed)
  @Post("entities")
  @RequirePlatformSeoPermission("platform-seo.manage")
  registerEntity(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & Parameters<PlatformSeoService["registerEntity"]>[2],
  ) {
    return { data: this.seo.registerEntity(body?.actorId, orgId, body ?? ({} as Parameters<PlatformSeoService["registerEntity"]>[2])) };
  }

  @Get("entities")
  @RequirePlatformSeoPermission("platform-seo.read")
  listEntities(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return { data: this.seo.listEntities(orgId, {
      page: query.page,
      pageSize: query.pageSize,
      module: query.module,
      q: query.q,
    }) };
  }

  // Slugs (PSEO-03)
  @Post("slugs")
  @RequirePlatformSeoPermission("platform-seo.manage")
  registerSlug(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & {
      slug: string;
      entityType: string;
      entityId: string;
      module: string;
    },
  ) {
    return { data: this.seo.registerSlug(body?.actorId, orgId, body ?? ({} as { slug: string; entityType: string; entityId: string; module: string })) };
  }

  @Get("slugs")
  @RequirePlatformSeoPermission("platform-seo.read")
  listSlugs(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return { data: this.seo.listSlugs(orgId, {
      page: query.page,
      pageSize: query.pageSize,
      q: query.q,
      status: query.status,
    }) };
  }

  @Post("slugs/gone")
  @RequirePlatformSeoPermission("platform-seo.manage")
  markSlugGone(
    @Param("orgId") orgId: string,
    @Body() body: ActorBody & { path: string },
  ) {
    return { data: this.seo.markSlugGone(body?.actorId, orgId, body?.path) };
  }

  // Redirects (PSEO-04)
  @Post("redirects")
  @RequirePlatformSeoPermission("platform-seo.manage")
  registerRedirect(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & {
      fromPath: string;
      toPath: string;
      statusCode?: 301 | 410;
      module?: string;
    },
  ) {
    return { data: this.seo.registerRedirect(body?.actorId, orgId, body ?? ({} as { fromPath: string; toPath: string })) };
  }

  @Get("redirects")
  @RequirePlatformSeoPermission("platform-seo.read")
  listRedirects(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return { data: this.seo.listRedirects(orgId, {
      page: query.page,
      pageSize: query.pageSize,
      q: query.q,
    }) };
  }

  @Delete("redirects/:redirectId")
  @RequirePlatformSeoPermission("platform-seo.manage")
  deleteRedirect(
    @Param("orgId") orgId: string,
    @Param("redirectId") redirectId: string,
    @Body() body: ActorBody,
  ) {
    return { data: this.seo.deleteRedirect(body?.actorId, orgId, redirectId) };
  }

  @Get("redirects/resolve")
  @RequirePlatformSeoPermission("platform-seo.read")
  resolvePath(@Param("orgId") orgId: string, @Query("path") path: string) {
    return { data: this.seo.resolvePath(orgId, path) };
  }

  // Sitemaps + robots (PSEO-05/09)
  @Post("sitemaps/providers")
  @RequirePlatformSeoPermission("platform-seo.manage")
  registerProvider(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody &
      Parameters<PlatformSeoService["registerSitemapProvider"]>[2],
  ) {
    return { data: this.seo.registerSitemapProvider(body?.actorId, orgId, body ?? ({} as Parameters<PlatformSeoService["registerSitemapProvider"]>[2])) };
  }

  @Get("sitemaps/providers")
  @RequirePlatformSeoPermission("platform-seo.read")
  listProviders(@Param("orgId") orgId: string) {
    return { data: this.seo.listSitemapProviders(orgId) };
  }

  @Get("sitemaps/index")
  @RequirePlatformSeoPermission("platform-seo.read")
  sitemapIndex(
    @Param("orgId") orgId: string,
    @Query("domain") domain?: string,
  ) {
    return { data: this.seo.sitemapIndex(orgId, domain) };
  }

  @Get("sitemaps/robots")
  @RequirePlatformSeoPermission("platform-seo.read")
  robots(@Param("orgId") orgId: string, @Query("domain") domain?: string) {
    return { data: {
      contentType: "text/plain",
      body: this.seo.robotsTxt(orgId, domain),
    } };
  }

  // JSON-LD registry (PSEO-06)
  @Get("schema/registry")
  @RequirePlatformSeoPermission("platform-seo.read")
  schemaRegistry(@Param("orgId") orgId: string) {
    return { data: this.seo.listSchemaRegistry(orgId) };
  }

  @Post("schema/registry")
  @RequirePlatformSeoPermission("platform-seo.manage")
  registerSchema(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & {
      entityType: string;
      schemaType: string;
      requiredFields: string[];
    },
  ) {
    return { data: this.seo.registerSchemaTemplate(body?.actorId, orgId, body ?? ({} as { entityType: string; schemaType: string; requiredFields: string[] })) };
  }

  @Post("schema/validate")
  @RequirePlatformSeoPermission("platform-seo.read")
  validateSchema(
    @Param("orgId") orgId: string,
    @Body()
    body: { entityType: string; jsonLd: Record<string, unknown> },
  ) {
    return { data: this.seo.validateSchema(orgId, body?.entityType, body?.jsonLd) };
  }

  @Post("schema/render")
  @RequirePlatformSeoPermission("platform-seo.read")
  renderSchema(
    @Param("orgId") orgId: string,
    @Body()
    body: { entityType: string; entityId: string; domain?: string },
  ) {
    return { data: this.seo.renderSchema(orgId, body ?? ({} as { entityType: string; entityId: string })) };
  }

  // Local SEO (PSEO-08)
  @Get("local/business")
  @RequirePlatformSeoPermission("platform-seo.read")
  getLocalBusiness(@Param("orgId") orgId: string) {
    return { data: this.seo.getLocalBusiness(orgId) };
  }

  @Put("local/business")
  @RequirePlatformSeoPermission("platform-seo.manage")
  upsertLocalBusiness(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & Parameters<PlatformSeoService["upsertLocalBusiness"]>[2],
  ) {
    return { data: this.seo.upsertLocalBusiness(body?.actorId, orgId, body ?? ({} as Parameters<PlatformSeoService["upsertLocalBusiness"]>[2])) };
  }

  // Core Web Vitals (PSEO-11)
  @Get("cwv/budgets")
  @RequirePlatformSeoPermission("platform-seo.read")
  cwvBudgets(@Param("orgId") orgId: string) {
    return { data: this.seo.listCwvBudgets(orgId) };
  }

  @Put("cwv/budgets/:pageType")
  @RequirePlatformSeoPermission("platform-seo.manage")
  upsertCwvBudget(
    @Param("orgId") orgId: string,
    @Param("pageType") pageType: string,
    @Body()
    body: ActorBody & {
      lcpMs?: number;
      inpMs?: number;
      cls?: number;
    },
  ) {
    return { data: this.seo.upsertCwvBudget(body?.actorId, orgId, pageType, body ?? {}) };
  }

  @Post("cwv/measurements")
  @RequirePlatformSeoPermission("platform-seo.manage")
  recordMeasurement(
    @Param("orgId") orgId: string,
    @Body()
    body: {
      path: string;
      pageType: string;
      lcpMs: number;
      inpMs: number;
      cls: number;
      measuredAt?: number;
    },
  ) {
    return { data: this.seo.recordCwvMeasurement(orgId, body ?? ({} as { path: string; pageType: string; lcpMs: number; inpMs: number; cls: number })) };
  }

  @Get("cwv/breaches")
  @RequirePlatformSeoPermission("platform-seo.read")
  cwvBreaches(@Param("orgId") orgId: string) {
    return { data: this.seo.listCwvBreaches(orgId) };
  }

  // Internal linking (PSEO-12)
  @Get("links/suggestions")
  @RequirePlatformSeoPermission("platform-seo.read")
  linkSuggestions(
    @Param("orgId") orgId: string,
    @Query("targetPath") targetPath: string,
    @Query("limit") limit?: string,
  ) {
    return { data: this.seo.linkSuggestions(
      orgId,
      targetPath,
      limit ? Number(limit) : undefined,
    ) };
  }

  @Get("links/graph")
  @RequirePlatformSeoPermission("platform-seo.read")
  linkGraph(@Param("orgId") orgId: string) {
    return { data: this.seo.linkGraph(orgId) };
  }

  // Crawl + indexation (PSEO-13)
  @Post("indexation/urls")
  @RequirePlatformSeoPermission("platform-seo.manage")
  registerUrls(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & { urls: { path: string; module?: string }[] },
  ) {
    return { data: this.seo.registerUrls(body?.actorId, orgId, body ?? ({} as { urls: { path: string; module?: string }[] })) };
  }

  @Get("indexation/urls")
  @RequirePlatformSeoPermission("platform-seo.read")
  listUrls(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return { data: this.seo.listUrlRecords(orgId, {
      page: query.page,
      pageSize: query.pageSize,
      indexStatus: query.status,
      q: query.q,
    }) };
  }

  @Post("indexation/crawl")
  @RequirePlatformSeoPermission("platform-seo.manage")
  runCrawl(@Param("orgId") orgId: string, @Body() body: ActorBody) {
    return { data: this.seo.runCrawl(body?.actorId, orgId) };
  }

  // Search Console + GA4 (PSEO-14)
  @Get("search-console/status")
  @RequirePlatformSeoPermission("platform-seo.read")
  searchConsoleStatus(@Param("orgId") orgId: string) {
    return { data: this.seo.searchConsoleStatus(orgId) };
  }

  @Post("search-console/sync")
  @RequirePlatformSeoPermission("platform-seo.manage")
  syncSearch(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & { domain: string; fromDate: string; toDate: string },
  ) {
    return { data: this.seo.syncSearchMetrics(body?.actorId, orgId, body ?? ({} as { domain: string; fromDate: string; toDate: string })) };
  }

  @Get("search-console/metrics")
  @RequirePlatformSeoPermission("platform-seo.read")
  searchMetrics(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return { data: this.seo.listSearchMetrics(orgId, {
      page: query.page,
      pageSize: query.pageSize,
      domain: query.domain,
    }) };
  }

  // Audit + SEO gate (PSEO-15)
  @Post("audits/run")
  @RequirePlatformSeoPermission("platform-seo.manage")
  runAudit(@Param("orgId") orgId: string, @Body() body: ActorBody) {
    return { data: this.seo.runAudit(body?.actorId, orgId) };
  }

  @Get("audits")
  @RequirePlatformSeoPermission("platform-seo.read")
  listAudits(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return { data: this.seo.listAudits(orgId, {
      page: query.page,
      pageSize: query.pageSize,
      q: query.q,
    }) };
  }

  @Get("audits/:auditId")
  @RequirePlatformSeoPermission("platform-seo.read")
  getAudit(@Param("orgId") orgId: string, @Param("auditId") auditId: string) {
    return { data: this.seo.getAudit(orgId, auditId) };
  }

  @Get("gate")
  @RequirePlatformSeoPermission("platform-seo.read")
  gate(@Param("orgId") orgId: string, @Query("releaseId") releaseId?: string) {
    return { data: this.seo.seoGate(orgId, releaseId) };
  }
}
