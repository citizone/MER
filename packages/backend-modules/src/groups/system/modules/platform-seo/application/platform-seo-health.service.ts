import { randomUUID } from "node:crypto";
import {
  ApiError,
  FieldValidator,
  assertNonEmptyString,
  assertNumber,
  createCorrelationId,
  paginate,
  parsePageQuery,
  type AuditStore,
  type PaginatedResult,
} from "@mer/backend-platform";
import type {
  EntitySeoData,
  JsonLdTemplate,
  RedirectRule,
} from "../domain/platform-seo";
import { isValidPublicPath } from "../domain/platform-seo";
import {
  buildBreadcrumbJsonLd,
  buildGenericJsonLd,
  validateJsonLd,
  type JsonLdObject,
  type JsonLdValidationResult,
} from "../domain/json-ld";
import type { ResolvedMetadata } from "../domain/metadata";
import {
  scorePageHealth,
  type PageHealth,
  type SearchHealthAlert,
  type SearchSnapshotRecord,
  type SeoFixTask,
} from "../domain/search-health";
import type { PlatformSeoStore } from "./platform-seo-store";
import type { PlatformSeoService } from "./platform-seo.service";

export interface PlatformSeoHealthServiceDeps {
  audit?: AuditStore;
}

export interface SearchSnapshotRowInput {
  path: string;
  query?: string;
  /** Average position; null/omitted = not ranking. */
  position?: number | null;
  indexed: boolean;
  impressions?: number;
  clicks?: number;
}

export interface ProvisionPageInput {
  entityType: string;
  entityId: string;
  module: string;
  pageType: string;
  path: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  images?: { url: string; alt?: string }[];
  vars?: Record<string, string>;
  schemaFields?: Record<string, unknown>;
  localePaths?: Record<string, string>;
  linksTo?: string[];
  indexable?: boolean;
  /** Old URL of this page; a 301 to the new path is created. */
  previousPath?: string;
  /** Sitemap provider type; defaults to the page type. */
  sitemapType?: string;
  domain?: string;
}

export interface ProvisionPageResult {
  entity: EntitySeoData;
  metadata: ResolvedMetadata | null;
  metadataError?: string;
  structuredData: {
    entityType: string;
    schemaType: string;
    jsonLd: JsonLdObject;
    validation: JsonLdValidationResult;
    breadcrumb?: JsonLdObject;
  };
  sitemap: { providerType: string; included: boolean; urlCount: number };
  redirect: RedirectRule | null;
  health: PageHealth;
}

/** Default schema template auto-registered per page type (PSEO-UP26). */
const PAGE_TYPE_SCHEMA: Record<
  string,
  { schemaType: string; requiredFields: string[] }
> = {
  home: { schemaType: "WebSite", requiredFields: ["name", "url"] },
  product: { schemaType: "Product", requiredFields: ["name", "image", "offers"] },
  category: { schemaType: "ItemList", requiredFields: ["itemListElement"] },
  tag: { schemaType: "ItemList", requiredFields: ["itemListElement"] },
  article: {
    schemaType: "Article",
    requiredFields: ["headline", "image", "datePublished", "author"],
  },
  service: { schemaType: "Service", requiredFields: ["name", "provider"] },
  landing: { schemaType: "WebPage", requiredFields: ["name", "url"] },
  job: {
    schemaType: "JobPosting",
    requiredFields: [
      "title",
      "description",
      "datePosted",
      "hiringOrganization",
      "jobLocation",
    ],
  },
  "store-location": {
    schemaType: "LocalBusiness",
    requiredFields: ["name", "address"],
  },
  faq: { schemaType: "FAQPage", requiredFields: ["mainEntity"] },
  event: {
    schemaType: "Event",
    requiredFields: ["name", "startDate", "location"],
  },
  page: { schemaType: "WebPage", requiredFields: ["name", "url"] },
};

function validationError(message: string): ApiError {
  return new ApiError("VALIDATION_FAILED", message, 422);
}

function assertRecord(value: unknown, field = "body"): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw validationError(`${field} must be an object`);
  return value as Record<string, unknown>;
}

function conflict(message: string): ApiError {
  return new ApiError("CONFLICT", message, 409);
}

function snapshotKey(path: string, query?: string): string {
  return `${path}\n${(query ?? "").trim().toLowerCase()}`;
}

/**
 * Search health (PSEO-UP26) on top of the platform-seo foundation:
 * per-page health scores with a prioritized fix queue, deindex /
 * rank-drop alerts from IMPORTED search snapshots, and one-call
 * page provisioning that generates structured data, the sitemap
 * entry and the old-URL redirect together.
 *
 * It shares the platform-seo store with PlatformSeoService — seed
 * through PlatformSeoService (settings, entities, ...) and this
 * service on the SAME store instance. External rank/index data is
 * a seam: snapshot rows are imported with their `source` named;
 * this service never fabricates search-engine numbers.
 */
export class PlatformSeoHealthService {
  constructor(
    private readonly platformSeo: PlatformSeoService,
    private readonly store: PlatformSeoStore,
    private readonly deps: PlatformSeoHealthServiceDeps = {},
  ) {}

  // ---------------------------------------------------------------
  // Per-page health + prioritized fixes
  // ---------------------------------------------------------------

  pageHealthReport(
    tenantId: string,
    input: { fixLimit?: number } = {},
  ): {
    generatedAt: number;
    siteScore: number;
    pageCount: number;
    gradeCounts: { good: number; needsWork: number; poor: number };
    pages: PageHealth[];
    fixQueue: SeoFixTask[];
  } {
    const fixLimit =
      input.fixLimit === undefined
        ? 50
        : assertNumber(input.fixLimit, "fixLimit", {
            integer: true,
            min: 1,
            max: 500,
          });
    const pages = this.computePageHealth(tenantId);
    const gradeCounts = { good: 0, needsWork: 0, poor: 0 };
    for (const page of pages) {
      if (page.grade === "good") gradeCounts.good += 1;
      else if (page.grade === "needs-work") gradeCounts.needsWork += 1;
      else gradeCounts.poor += 1;
    }
    const priorityWeight = { P0: 0, P1: 1, P2: 2 } as const;
    const fixQueue: SeoFixTask[] = pages
      .flatMap((page) =>
        page.issues.map((issue) => ({
          ...issue,
          path: page.path,
          module: page.module,
          pageScore: page.score,
        })),
      )
      .sort(
        (a, b) =>
          priorityWeight[a.priority] - priorityWeight[b.priority] ||
          b.deduction - a.deduction ||
          a.pageScore - b.pageScore ||
          a.path.localeCompare(b.path),
      )
      .slice(0, fixLimit);
    return {
      generatedAt: Date.now(),
      siteScore: pages.length
        ? Math.round(
            pages.reduce((sum, page) => sum + page.score, 0) / pages.length,
          )
        : 100,
      pageCount: pages.length,
      gradeCounts,
      pages,
      fixQueue,
    };
  }

  private computePageHealth(tenantId: string): PageHealth[] {
    const entities = this.store.listEntities(tenantId);
    const sitemapPaths = new Set(
      this.store
        .listProviders(tenantId)
        .flatMap((provider) => provider.urls.map((url) => url.path)),
    );
    const knownPaths = new Set<string>([
      ...entities.map((entity) => entity.path),
      ...this.store
        .listSlugs(tenantId)
        .filter((slug) => slug.status === "active")
        .map((slug) => slug.path),
    ]);
    const inbound = new Map<string, number>();
    for (const entity of entities)
      for (const target of entity.linksTo)
        inbound.set(target, (inbound.get(target) ?? 0) + 1);
    const urlByPath = new Map(
      this.store
        .listUrlRecords(tenantId)
        .map((record) => [record.path, record] as const),
    );
    const cwvByPath = new Map<string, number>();
    for (const breach of this.platformSeo.listCwvBreaches(tenantId).breaches)
      cwvByPath.set(breach.path, (cwvByPath.get(breach.path) ?? 0) + 1);
    const snapshotByPath = new Map<string, SearchSnapshotRecord>();
    for (const record of this.store.listSearchSnapshots(tenantId)) {
      const existing = snapshotByPath.get(record.path);
      // Prefer the newest page-level row; fall back to any row.
      const better =
        !existing ||
        (existing.query !== undefined && record.query === undefined) ||
        ((existing.query === undefined) === (record.query === undefined) &&
          record.capturedAt >= existing.capturedAt);
      if (better) snapshotByPath.set(record.path, record);
    }
    const registry = new Map(
      this.platformSeo
        .listSchemaRegistry(tenantId)
        .map((template) => [template.entityType, template] as const),
    );
    const pages = entities.map((entity) => {
      let metadata: { title: string; description?: string } | undefined;
      try {
        const resolved = this.platformSeo.resolveMetadataFor(tenantId, {
          pageType: entity.pageType,
          path: entity.path,
          entityType: entity.entityType,
          entityId: entity.entityId,
        });
        metadata = {
          title: resolved.title,
          description: resolved.description,
        };
      } catch {
        metadata = undefined;
      }
      const schemaRegistered = registry.has(entity.entityType);
      let schemaValid = false;
      if (schemaRegistered) {
        try {
          schemaValid = this.platformSeo.renderSchema(tenantId, {
            entityType: entity.entityType,
            entityId: entity.entityId,
          }).validation.valid;
        } catch {
          schemaValid = false;
        }
      }
      return scorePageHealth({
        entity,
        metadata,
        inSitemap: sitemapPaths.has(entity.path),
        inboundLinkCount: inbound.get(entity.path) ?? 0,
        schemaRegistered,
        schemaValid,
        cwvBreachCount: cwvByPath.get(entity.path) ?? 0,
        urlRecord: urlByPath.get(entity.path),
        latestSnapshot: snapshotByPath.get(entity.path),
        knownPaths,
      });
    });
    return pages.sort(
      (a, b) => a.score - b.score || a.path.localeCompare(b.path),
    );
  }

  // ---------------------------------------------------------------
  // Imported search snapshots + deindex / rank alerts
  // ---------------------------------------------------------------

  /**
   * Imports one snapshot batch from an external source (Search
   * Console export, rank tracker, manual check — `source` names
   * it) and raises alerts vs the previous row for the same
   * path+query: deindexed, rank lost, or rank dropped by at
   * least rankDropThreshold positions (default 5).
   */
  importSearchSnapshot(
    actorId: string | undefined,
    tenantId: string,
    input: {
      source: string;
      capturedAt?: number;
      rankDropThreshold?: number;
      rows: SearchSnapshotRowInput[];
    },
  ): {
    imported: number;
    source: string;
    capturedAt: number;
    alerts: SearchHealthAlert[];
  } {
    assertRecord(input);
    const source = assertNonEmptyString(input.source, "source", { maxLength: 100 });
    const capturedAt = input.capturedAt ?? Date.now();
    const rankDropThreshold = input.rankDropThreshold ?? 5;
    const validator = new FieldValidator();
    validator.check(() =>
      assertNumber(capturedAt, "capturedAt", { integer: true, min: 1 }),
    );
    validator.check(() =>
      assertNumber(rankDropThreshold, "rankDropThreshold", {
        min: 1,
        max: 100,
      }),
    );
    if (!Array.isArray(input.rows) || input.rows.length === 0 || input.rows.length > 10000)
      validator.add("rows", "REQUIRED", "rows is required and limited to 10000 rows");
    const rows = Array.isArray(input.rows) ? input.rows : [];
    rows.forEach((row, index) => {
      if (!row || !isValidPublicPath(row.path))
        validator.add(
          `rows[${index}].path`,
          "INVALID_PATH",
          `rows[${index}].path must be a public path starting with "/"`,
        );
      if (typeof row?.indexed !== "boolean")
        validator.add(
          `rows[${index}].indexed`,
          "REQUIRED",
          `rows[${index}].indexed is required (true/false)`,
        );
      if (
        row?.query !== undefined &&
        (typeof row.query !== "string" || row.query.trim().length > 500)
      )
        validator.add(`rows[${index}].query`, "INVALID", "query is invalid");
      if (row?.position !== undefined && row.position !== null)
        validator.check(() =>
          assertNumber(row.position, `rows[${index}].position`, {
            min: 1,
            max: 10000,
          }),
        );
      if (row?.impressions !== undefined)
        validator.check(() =>
          assertNumber(row.impressions, `rows[${index}].impressions`, {
            integer: true,
            min: 0,
          }),
        );
      if (row?.clicks !== undefined)
        validator.check(() =>
          assertNumber(row.clicks, `rows[${index}].clicks`, {
            integer: true,
            min: 0,
          }),
        );
    });
    validator.throwIfInvalid();

    // Last row wins per path+query inside one batch.
    const deduped = new Map<string, SearchSnapshotRowInput>();
    for (const row of rows) deduped.set(snapshotKey(row.path, row.query), row);

    const previousByKey = new Map<string, SearchSnapshotRecord>();
    for (const record of this.store.listSearchSnapshots(tenantId)) {
      const key = snapshotKey(record.path, record.query);
      const existing = previousByKey.get(key);
      if (!existing || record.capturedAt >= existing.capturedAt)
        previousByKey.set(key, record);
    }
    const existingAlertKeys = new Set(
      this.store
        .listSearchHealthAlerts(tenantId)
        .map(
          (alert) =>
            `${alert.type}:${snapshotKey(alert.path, alert.query)}:${alert.currentCapturedAt}`,
        ),
    );

    const now = Date.now();
    const records: SearchSnapshotRecord[] = [];
    const alerts: SearchHealthAlert[] = [];
    for (const row of deduped.values()) {
      const record: SearchSnapshotRecord = {
        id: randomUUID(),
        tenantId,
        source,
        capturedAt,
        path: row.path,
        query: row.query?.trim() ? row.query.trim() : undefined,
        position: row.position ?? null,
        indexed: row.indexed,
        impressions: row.impressions,
        clicks: row.clicks,
        importedAt: now,
      };
      records.push(record);
      const previous = previousByKey.get(snapshotKey(row.path, row.query));
      if (!previous || capturedAt <= previous.capturedAt) continue;
      const raise = (
        type: SearchHealthAlert["type"],
        severity: SearchHealthAlert["severity"],
        message: string,
      ) => {
        const key = `${type}:${snapshotKey(row.path, row.query)}:${capturedAt}`;
        if (existingAlertKeys.has(key)) return;
        existingAlertKeys.add(key);
        const alert: SearchHealthAlert = {
          id: randomUUID(),
          tenantId,
          type,
          severity,
          path: row.path,
          query: record.query,
          previousPosition: previous.position,
          currentPosition: record.position,
          previousCapturedAt: previous.capturedAt,
          currentCapturedAt: capturedAt,
          source,
          message,
          status: "open",
          createdAt: now,
        };
        this.store.insertSearchHealthAlert(alert);
        alerts.push(alert);
      };
      const label = record.query
        ? `${row.path} (query "${record.query}")`
        : row.path;
      if (previous.indexed && !record.indexed)
        raise(
          "deindexed",
          "critical",
          `${label} was indexed in the previous snapshot (${previous.source}) and is no longer indexed`,
        );
      else if (previous.position !== null && record.position === null)
        raise(
          "rank-lost",
          "major",
          `${label} dropped out of the tracked results (was position ${previous.position})`,
        );
      else if (
        previous.position !== null &&
        record.position !== null &&
        record.position - previous.position >= rankDropThreshold
      ) {
        const drop = record.position - previous.position;
        raise(
          "rank-drop",
          drop >= 10 || (previous.position <= 10 && record.position > 10)
            ? "major"
            : "minor",
          `${label} fell ${drop} positions (${previous.position} -> ${record.position})`,
        );
      }
    }
    this.store.insertSearchSnapshots(records);
    this.recordAudit(actorId, tenantId, "platform-seo.search-snapshot-imported", {
      source,
      capturedAt,
      imported: records.length,
      alerts: alerts.length,
    });
    return { imported: records.length, source, capturedAt, alerts };
  }

  listSearchSnapshots(
    tenantId: string,
    input: { path?: string; page?: unknown; pageSize?: unknown } = {},
  ): PaginatedResult<SearchSnapshotRecord> {
    const query = parsePageQuery(input);
    const matched = this.store
      .listSearchSnapshots(tenantId)
      .filter((record) => input.path === undefined || record.path === input.path)
      .sort((a, b) => b.capturedAt - a.capturedAt || b.importedAt - a.importedAt);
    const start = (query.page - 1) * query.pageSize;
    return paginate(
      matched.slice(start, start + query.pageSize),
      matched.length,
      query,
    );
  }

  listSearchHealthAlerts(
    tenantId: string,
    input: {
      status?: SearchHealthAlert["status"];
      type?: SearchHealthAlert["type"];
      page?: unknown;
      pageSize?: unknown;
    } = {},
  ): PaginatedResult<SearchHealthAlert> {
    if (input.status !== undefined && !["open", "acknowledged"].includes(input.status))
      throw validationError("status is invalid");
    if (
      input.type !== undefined &&
      !["deindexed", "rank-lost", "rank-drop"].includes(input.type)
    )
      throw validationError("type is invalid");
    const query = parsePageQuery(input);
    const matched = this.store
      .listSearchHealthAlerts(tenantId)
      .filter(
        (alert) =>
          (input.status === undefined || alert.status === input.status) &&
          (input.type === undefined || alert.type === input.type),
      );
    const start = (query.page - 1) * query.pageSize;
    return paginate(
      matched.slice(start, start + query.pageSize),
      matched.length,
      query,
    );
  }

  acknowledgeSearchHealthAlert(
    actorId: string | undefined,
    tenantId: string,
    alertId: string,
  ): SearchHealthAlert {
    const alert = this.store.findSearchHealthAlert(tenantId, alertId);
    if (!alert)
      throw new ApiError(
        "NOT_FOUND",
        `Search health alert ${alertId} does not exist`,
        404,
      );
    if (alert.status === "acknowledged") return alert;
    const updated: SearchHealthAlert = {
      ...alert,
      status: "acknowledged",
      acknowledgedAt: Date.now(),
    };
    this.store.updateSearchHealthAlert(updated);
    this.recordAudit(actorId, tenantId, "platform-seo.search-health-alert-acknowledged", {
      alertId,
      type: alert.type,
      path: alert.path,
    });
    return updated;
  }

  // ---------------------------------------------------------------
  // One-call page provisioning
  // ---------------------------------------------------------------

  /**
   * Adds a public page and generates everything search engines
   * need in the same call: entity projection + resolved metadata,
   * JSON-LD structured data (auto-registering the schema template
   * for the page type when missing, enriching fields from the
   * page itself, validating and reporting — never fabricating
   * required facts like dates or offers), the sitemap entry
   * (merged into the module's provider; removed when noindex),
   * a 301 from previousPath when the page moved, and indexation
   * tracking. Returns the page's health score after provisioning.
   */
  provisionPage(
    actorId: string | undefined,
    tenantId: string,
    input: ProvisionPageInput,
  ): ProvisionPageResult {
    assertRecord(input);
    if (
      input.sitemapType !== undefined &&
      (typeof input.sitemapType !== "string" || input.sitemapType.trim().length > 100)
    )
      throw validationError("sitemapType must be a string up to 100 characters");
    if (input.domain !== undefined && typeof input.domain !== "string")
      throw validationError("domain must be a string");
    // Pre-validate the redirect so a conflict cannot half-provision.
    let existingRedirect: RedirectRule | undefined;
    if (input.previousPath !== undefined) {
      if (!isValidPublicPath(input.previousPath))
        throw new ApiError(
          "VALIDATION_FAILED",
          'previousPath must be a public path starting with "/"',
          422,
        );
      if (input.previousPath === input.path)
        throw new ApiError(
          "VALIDATION_FAILED",
          "previousPath must differ from path",
          422,
        );
      existingRedirect = this.store.findRedirectBySource(
        tenantId,
        input.previousPath,
      );
      if (existingRedirect && existingRedirect.toPath !== input.path)
        throw conflict(
          `Path ${input.previousPath} already redirects to ${existingRedirect.toPath}`,
        );
      const slug = this.store.findSlug(tenantId, input.previousPath);
      if (slug && slug.status === "active" && !existingRedirect)
        throw conflict(
          `Path ${input.previousPath} is a live slug; retire the slug before redirecting it`,
        );
    }

    let entity = this.platformSeo.registerEntity(actorId, tenantId, input);
    const indexable = entity.indexable;

    let metadata: ResolvedMetadata | null = null;
    let metadataError: string | undefined;
    try {
      metadata = this.platformSeo.resolveMetadataFor(tenantId, {
        pageType: entity.pageType,
        path: entity.path,
        domain: input.domain,
        entityType: entity.entityType,
        entityId: entity.entityId,
      });
    } catch (error) {
      metadataError =
        error instanceof Error ? error.message : "Metadata resolution failed";
    }

    // Structured data: ensure a template, enrich, persist, validate.
    let template: JsonLdTemplate | undefined = this.platformSeo
      .listSchemaRegistry(tenantId)
      .find((entry) => entry.entityType === entity.entityType);
    if (!template) {
      const fallback = PAGE_TYPE_SCHEMA[entity.pageType] ?? {
        schemaType: "WebPage",
        requiredFields: ["name", "url"],
      };
      template = this.platformSeo.registerSchemaTemplate(actorId, tenantId, {
        entityType: entity.entityType,
        schemaType: fallback.schemaType,
        requiredFields: fallback.requiredFields,
      });
    }
    const domain = this.tryPrimaryDomain(tenantId, input.domain);
    const fields: Record<string, unknown> = { ...entity.schemaFields };
    const title = entity.title ?? entity.vars.name;
    if (fields.name === undefined && title) fields.name = title;
    if (fields.headline === undefined && title) fields.headline = title;
    if (fields.title === undefined && title) fields.title = title;
    if (fields.description === undefined && entity.description)
      fields.description = entity.description;
    const image = entity.imageUrl ?? entity.images[0]?.url;
    if (fields.image === undefined && image) fields.image = image;
    if (fields.url === undefined && domain)
      fields.url = `https://${domain}${entity.path === "/" ? "" : entity.path}`;
    const siteName = this.trySiteName(tenantId);
    if (fields.provider === undefined && template.schemaType === "Service" && siteName)
      fields.provider = { "@type": "Organization", name: siteName };
    if (
      fields.hiringOrganization === undefined &&
      template.schemaType === "JobPosting" &&
      siteName
    )
      fields.hiringOrganization = { "@type": "Organization", name: siteName };
    if (JSON.stringify(fields) !== JSON.stringify(entity.schemaFields)) {
      entity = this.platformSeo.registerEntity(actorId, tenantId, {
        ...input,
        schemaFields: fields,
      });
    }
    const jsonLd = buildGenericJsonLd(template, fields);
    const validation = validateJsonLd(template, jsonLd);
    const breadcrumb = domain
      ? buildBreadcrumbJsonLd({
          domain,
          path: entity.path,
          entityTitle: title ?? entity.entityId,
        })
      : undefined;

    // Sitemap entry merged into the module's provider.
    const providerType = (input.sitemapType ?? entity.pageType).toLowerCase();
    const existingProvider = this.store
      .listProviders(tenantId)
      .find(
        (provider) =>
          provider.module === entity.module && provider.type === providerType,
      );
    const urls = new Map(
      (existingProvider?.urls ?? []).map((url) => [url.path, url] as const),
    );
    if (indexable) {
      urls.set(entity.path, {
        path: entity.path,
        lastmod: Date.now(),
        images: entity.images.map((entry) => ({ url: entry.url })),
      });
    } else {
      urls.delete(entity.path);
    }
    const provider = this.platformSeo.registerSitemapProvider(
      actorId,
      tenantId,
      { module: entity.module, type: providerType, urls: [...urls.values()] },
    );

    // Redirect from the old URL + indexation tracking.
    let redirect: RedirectRule | null = existingRedirect ?? null;
    if (input.previousPath !== undefined && !redirect) {
      redirect = this.platformSeo.registerRedirect(actorId, tenantId, {
        fromPath: input.previousPath,
        toPath: entity.path,
        statusCode: 301,
        module: entity.module,
      });
    }
    this.platformSeo.registerUrls(actorId, tenantId, {
      urls: [{ path: entity.path, module: entity.module }],
    });

    const health =
      this.computePageHealth(tenantId).find(
        (page) => page.path === entity.path,
      ) ?? scoreFallback(entity);
    this.recordAudit(actorId, tenantId, "platform-seo.page-provisioned", {
      path: entity.path,
      entityType: entity.entityType,
      entityId: entity.entityId,
      schemaValid: validation.valid,
      sitemapIncluded: indexable,
      redirectFrom: redirect?.fromPath,
      healthScore: health.score,
    });
    return {
      entity,
      metadata,
      ...(metadataError ? { metadataError } : {}),
      structuredData: {
        entityType: entity.entityType,
        schemaType: template.schemaType,
        jsonLd,
        validation,
        ...(breadcrumb ? { breadcrumb } : {}),
      },
      sitemap: {
        providerType,
        included: indexable,
        urlCount: provider.urls.length,
      },
      redirect,
      health,
    };
  }

  private tryPrimaryDomain(
    tenantId: string,
    domain?: string,
  ): string | undefined {
    // JSON-LD URLs may only point at a verified tenant domain (or a
    // platform host); an unverified/foreign domain yields no URL
    // instead of minting structured data for someone else's host.
    try {
      return this.platformSeo.verifiedSeoDomain(tenantId, domain);
    } catch {
      return undefined;
    }
  }

  private trySiteName(tenantId: string): string | undefined {
    try {
      return this.platformSeo.getSettings(tenantId).siteName;
    } catch {
      return undefined;
    }
  }

  private recordAudit(
    actorId: string | undefined,
    tenantId: string,
    action: string,
    metadata: Record<string, unknown>,
    before?: Record<string, unknown>,
  ): void {
    this.deps.audit?.append({
      tenantId,
      actorId: actorId ?? "system",
      action,
      module: "platform-seo",
      result: "allowed",
      objectType: "platform-seo",
      objectId: tenantId,
      correlationId: createCorrelationId(),
      before,
      after: metadata,
      metadata,
      timestamp: Date.now(),
    });
  }
}

function scoreFallback(entity: EntitySeoData): PageHealth {
  return {
    path: entity.path,
    entityType: entity.entityType,
    entityId: entity.entityId,
    module: entity.module,
    pageType: entity.pageType,
    indexable: entity.indexable,
    score: 100,
    grade: "good",
    issues: [],
  };
}
